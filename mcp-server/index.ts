import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Manjka okoljska spremenljivka ${name}`);
  return value;
}

const backendUrl = env("BACKEND_URL").replace(/\/+$/, "");
const email = env("AGENT_EMAIL");
const password = env("AGENT_PASSWORD");

let cookie = "";
let csrfToken = "";

async function login() {
  const res = await fetch(`${backendUrl}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json().catch(() => undefined);
  if (!res.ok) throw new Error(`Prijava agenta ni uspela: ${data?.error ?? res.status}`);
  cookie = res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  csrfToken = data.csrfToken;
}

async function api(method: string, path: string, body?: unknown, retry = true): Promise<unknown> {
  if (!cookie) await login();
  const res = await fetch(backendUrl + path, {
    method,
    headers: { "Content-Type": "application/json", Cookie: cookie, "X-CSRF-Token": csrfToken },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.status === 401 && retry) {
    cookie = "";
    return api(method, path, body, false);
  }
  const data = await res.json().catch(() => undefined);
  if (!res.ok) throw new Error(`Napaka backenda (${res.status}): ${data?.error ?? res.statusText}`);
  return data;
}

const result = (data: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] });
const drinkId = z.uuid("ID pijače mora biti UUID").describe("UUID pijače iz list_drinks");

const server = new McpServer({ name: "drinkexchange", version: "1.0.0" });

server.registerTool(
  "list_drinks",
  {
    title: "Trenutni cenik",
    description:
      "Vrne aktivne pijače s cenika: id, ime, kategorijo, trenutno in osnovno ceno ter spremembo v zadnjih 5 minutah. " +
      "Zneski so nizi v EUR. Uporabi ga, da dobiš ID pijače pred ustvarjanjem naročila.",
    inputSchema: {
      category: z
        .string()
        .trim()
        .min(1, "Kategorija ne sme biti prazna")
        .max(50, "Kategorija je lahko dolga največ 50 znakov")
        .optional()
        .describe("Neobvezno: samo pijače te kategorije, npr. Pivo"),
    },
    annotations: { readOnlyHint: true },
  },
  async ({ category }) =>
    result(await api("GET", category ? `/api/drinks?category=${encodeURIComponent(category)}` : "/api/drinks")),
);

server.registerTool(
  "get_price_history",
  {
    title: "Zgodovina cene pijače",
    description:
      "Vrne trenutno stanje pijače in spremembe njene cene v zadnji uri (changedAt, oldPrice, price, unitsSold). " +
      "unitsSold > 0 pomeni dvig zaradi prodaje, 0 pa ohlajanje.",
    inputSchema: { drinkId },
    annotations: { readOnlyHint: true },
  },
  async ({ drinkId }) => result(await api("GET", `/api/drinks/${drinkId}/history`)),
);

server.registerTool(
  "create_order",
  {
    title: "Ustvari naročilo",
    description:
      "Ustvari naročilo z danimi postavkami; cena postavke se zaklene na trenutno ceno pijače. " +
      "S complete=true naročilo takoj zaključi, kar zviša cene prodanih pijač na javnem ceniku. " +
      "Vrne naročilo z ID-jem, postavkami in skupnim zneskom.",
    inputSchema: {
      items: z
        .array(
          z.object({
            drinkId,
            quantity: z.number().int().min(1).max(100, "Količina je lahko največ 100").describe("Število enot (1–100)"),
          }),
        )
        .min(1, "Naročilo potrebuje vsaj eno postavko")
        .max(20),
      complete: z.boolean().default(false).describe("true: naročilo takoj zaključi"),
    },
    annotations: { readOnlyHint: false, destructiveHint: false },
  },
  async ({ items, complete }) => {
    const order = (await api("POST", "/api/orders")) as { id: string };
    let data: unknown = order;
    for (const item of items) data = await api("POST", `/api/orders/${order.id}/items`, item);
    if (complete) data = await api("PATCH", `/api/orders/${order.id}/status`, { status: "COMPLETED" });
    return result(data);
  },
);

const DATA_MODEL = `# DrinkExchange – podatkovni model

Bar, v katerem se cene pijač spreminjajo kot borzni tečaji. ID-ji so UUID, časi ISO 8601 v UTC,
zneski so v API-ju nizi v EUR z dvema decimalkama (npr. "3.40").

| Entiteta | Polja | Opomba |
|---|---|---|
| User | id, name, email, role (WAITER, MANAGER), active | Agent ima svoj račun z vlogo WAITER. |
| Drink | id, name, category, basePrice, currentPrice, minPrice, maxPrice, active | currentPrice je vedno v [minPrice, maxPrice]. |
| Order | id, waiter, status (OPEN, COMPLETED, CANCELLED), createdAt, completedAt | Naročilo natakarja. |
| OrderItem | id, drinkId, quantity (1–100), unitPrice | unitPrice se zaklene ob dodajanju postavke. |
| PriceHistory | changedAt, oldPrice, price, unitsSold | unitsSold > 0: dvig zaradi prodaje; 0: ohlajanje. |

Povezave: User 1:N Order, Order 1:N OrderItem, Drink 1:N OrderItem, Drink 1:N PriceHistory.

## Pravila

- Naročilo je OPEN, nato nepovratno COMPLETED ali CANCELLED; postavke se dodajajo samo odprtemu.
- Zaključek naročila z n enotami pijače njeno ceno takoj pomnoži z 1 + min(0,02 × ln(1 + n), 0,06).
- Brez prodaje se cena ohlaja proti osnovni ceni; vedno ostane v [minPrice, maxPrice].
- Agent (WAITER) ne more spreminjati pijač, cen ali uporabnikov.
`;

server.registerResource(
  "data-model",
  "drinkexchange://docs/data-model",
  {
    title: "Podatkovni model",
    description: "Entitete, povezave, stanja naročila in pravila cen.",
    mimeType: "text/markdown",
  },
  (uri) => ({ contents: [{ uri: uri.href, mimeType: "text/markdown", text: DATA_MODEL }] }),
);

await server.connect(new StdioServerTransport());
