# 001 – Najbolj prodajane pijače: tehnični načrt

Specifikacija: [spec.md](spec.md).

## Pregled

Nova končna točka `GET /api/reports/top-drinks` v novem routerju `reports` in servisu `reports`, ki z eno agregacijsko poizvedbo izračuna prodajo po pijačah. Na frontendu nov zavihek v razdelku *Upravljanje* in čista funkcija za pretvorbo izbranega obdobja v `[from, to)`.

Brez spremembe sheme baze in brez novih odvisnosti. Obstoječi indeks `orders(status, completed_at)` pokrije filter po statusu in času zaključka.

## Backend

### `src/routes/reports.ts` (nov)

- `reportsRouter.use(requireAuth, requireRole("MANAGER"))` – gost 401, natakar 403.
- Zod shema poizvedbe:
  ```ts
  const periodQuery = z
    .object({ from: z.coerce.date(), to: z.coerce.date() })
    .refine((p) => p.to > p.from, { message: "Konec obdobja mora biti po začetku", path: ["to"] })
    .refine((p) => p.to.getTime() - p.from.getTime() <= MAX_PERIOD_MS, {
      message: "Obdobje je lahko dolgo največ 366 dni", path: ["to"],
    });
  ```
  `z.coerce.date()` za manjkajoč parameter (`undefined`) vrne neveljaven datum, zato Zod vrže napako → `middleware/error.ts` vrne 400 z `details`.
- `GET /top-drinks` → `getTopDrinks(periodQuery.parse(req.query))`.

### `src/services/reports.ts` (nov)

```ts
export async function getTopDrinks({ from, to }: { from: Date; to: Date })
```

1. Agregacija s `prisma.$queryRaw` (tagged template, vezani parametri):
   ```sql
   SELECT d.id AS "drinkId", d.name, d.category,
          SUM(oi.quantity)::int AS quantity,
          SUM(oi.quantity * oi.unit_price) AS revenue
   FROM order_items oi
   JOIN orders o ON o.id = oi.order_id
   JOIN drinks d ON d.id = oi.drink_id
   WHERE o.status = 'COMPLETED'
     AND o.completed_at >= ${from} AND o.completed_at < ${to}
   GROUP BY d.id, d.name, d.category
   ORDER BY quantity DESC, revenue DESC, d.name ASC
   ```
   - `::int` pri `SUM` celih števil (sicer `BigInt`, ki ga JSON ne zna serializirati).
   - `SUM(numeric)` Prisma vrne kot `Prisma.Decimal` → `money()`.
   - `status` je PostgreSQL enum `"OrderStatus"`; primerjava z literalom `'COMPLETED'` deluje brez pretvorbe.
   - Filter na `drinks.active` namenoma ni (K7).
2. V kodi: `totalQuantity` = vsota količin, `totalRevenue` = vsota `Money`; `sharePercent` = `quantity / totalQuantity × 100`, zaokroženo na 2 decimalki (`Money.toDecimalPlaces(2).toNumber()`, kot `changePercent` v `services/drinks.ts`).
3. DTO po specifikaciji; `from`/`to` kot ISO nizi.

### `src/app.ts`

`app.use("/api/reports", reportsRouter);`

### Testi: `test/reports.test.ts` (nov)

Po skillu `pisanje-testov`. Podatke pripravi pomožna funkcija v testu, ki neposredno prek `prisma` ustvari naročilo z danim statusom, `completedAt` in postavkami (API ne zna ustvariti preteklega `completedAt`).

| Test | Kriterij |
|---|---|
| razvrsti pijače po količini, izračuna prihodek in delež | K1, K5 |
| ne upošteva odprtih in preklicanih naročil | K2 |
| upošteva `completed_at` v `[from, to)` (meji, naročilo ustvarjeno pred obdobjem) | K3 |
| prihodek po zaklenjeni ceni, ne po trenutni | K4 |
| pri enaki količini odloča prihodek, nato ime | K1 |
| prazno obdobje → `[]`, `0`, `"0.00"` | K6 |
| vključi deaktivirano pijačo | K7 |
| gost 401, natakar 403 | K8 |
| `it.each`: brez `from`, brez `to`, neveljaven datum, `to = from`, `to < from`, > 366 dni → 400 z `details` | K9 |

## Frontend

### `src/lib/periods.ts` (nov)

Čista funkcija brez `Date.now()` (trenutni čas dobi kot argument), da jo je mogoče testirati brez DOM-a:

```ts
export type Period = "today" | "week" | "custom";
export function periodRange(period: Period, today: Date, custom?: { from: string; to: string }):
  { from: string; to: string } | null
```

- `today`: polnoč lokalnega dne → polnoč naslednjega dne;
- `week`: polnoč pred 6 dnevi → polnoč naslednjega dne;
- `custom`: `from` (YYYY-MM-DD) ob polnoči → dan po `to` ob polnoči; `null`, če datum manjka ali je `to < from`.

Dneve prišteva s `setDate`, da so prehodi na poletni čas pravilni (enako kot `dayRange` v `OrdersAdminPage`).

### `src/lib/types.ts`

Vmesnika `TopDrink` in `TopDrinksReport` po DTO-ju.

### `src/pages/TopDrinksPage.tsx` (nov)

- Stanje: `period`, `custom` (`from`, `to`), `report`, `error`.
- Trenutni datum: `useState(() => new Date())` (brez nečistega klica med izrisom).
- `range = useMemo(() => periodRange(...))`; `useEffect` ob spremembi `range` kliče `api<TopDrinksReport>("/reports/top-drinks?…").then(setReport, setError)` (brez sinhronega `setState` v effectu).
- Gumbi obdobij v slogu obstoječih zavihkov (`.tabs button.active`), pri *Poljubno* dva `input type="date"`.
- Povzetek, tabela (`.card .table-wrap`, `td.num`, `formatEur`), prazno stanje, `FieldErrors`.

### `src/pages/ManagerPage.tsx`, `src/App.tsx`

Nov zavihek *Najbolj prodajane* → `/upravljanje/prodaja` (pod obstoječim `RequireRole roles={["MANAGER"]}`).

### Testi: `frontend/test/periods.test.ts` (nov)

`today`, `week`, `custom` (vključno z zadnjim dnem), `null` za manjkajoč datum in `to < from`. Ker so meje odvisne od časovnega pasu, test primerja z `new Date(y, m, d).toISOString()`, ne s fiksnim nizom.

## Dokumentacija

- `docs/04-arhitektura-in-tehnoloski-sklad.md`: v *Osnutek API* dodaj `GET /api/reports/top-drinks`.
- `docs/05-uporabniske-zgodbe.md`: pri US-10 povezava na to specifikacijo.

## Tveganja

- **Časovni pas:** obdobje določi brskalnik (lokalni dan), strežnik pa dobi samo UTC meje – strežnik ne ugiba časovnega pasu.
- **Velika obdobja:** agregacija poteka v bazi, odgovor ima največ toliko vrstic, kot je pijač; omejitev 366 dni prepreči nesmiselne poizvedbe.

## Preverjanje

`.claude/skills/preveri/preveri.sh` (lint, typecheck, build in testi za backend in frontend) ter ročni pregled strani v brskalniku (Playwright MCP).
