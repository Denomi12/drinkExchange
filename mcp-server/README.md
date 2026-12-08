# DrinkExchange MCP strežnik

MCP strežnik (TypeScript, uradni SDK [`@modelcontextprotocol/sdk`](https://github.com/modelcontextprotocol/typescript-sdk)), prek katerega kodirni agent uporablja DrinkExchange. Teče lokalno: agent ga zažene sam in z njim komunicira prek stdio. Strežnik kliče obstoječi REST API backenda, lokalnega ali tistega na Railwayu.

Vsa koda je v [index.ts](index.ts).

## Poverilnice

Agent ima ločen račun z vlogo **natakar**. Upravitelj ga ustvari v aplikaciji na `/upravljanje/uporabniki`. Strežnik se z njim prijavi prek `POST /api/auth/login` in nato pošilja sejni piškotek in CSRF žeton. Ko seja poteče, se znova prijavi.

Poverilnice se preberejo iz okoljskih spremenljivk in niso v repozitoriju:

| Spremenljivka v lupini | Spremenljivka strežnika | Pomen |
|---|---|---|
| `DRINKEXCHANGE_BACKEND_URL` | `BACKEND_URL` | Naslov backenda, privzeto `http://localhost:3000`. Za Railway uporabi HTTPS naslov. |
| `DRINKEXCHANGE_AGENT_EMAIL` | `AGENT_EMAIL` | E-pošta agentovega računa. |
| `DRINKEXCHANGE_AGENT_PASSWORD` | `AGENT_PASSWORD` | Geslo agentovega računa. |

## Zagon

```bash
cd mcp-server && npm install && cd ..

export DRINKEXCHANGE_AGENT_EMAIL=agent@bar.si
export DRINKEXCHANGE_AGENT_PASSWORD=<geslo>
claude
```

Strežnik je v korenskem [`.mcp.json`](../.mcp.json):

```json
"drinkexchange": {
  "command": "npm",
  "args": ["--prefix", "mcp-server", "--silent", "start"],
  "env": {
    "BACKEND_URL": "${DRINKEXCHANGE_BACKEND_URL:-http://localhost:3000}",
    "AGENT_EMAIL": "${DRINKEXCHANGE_AGENT_EMAIL}",
    "AGENT_PASSWORD": "${DRINKEXCHANGE_AGENT_PASSWORD}"
  }
}
```

Claude Code ob zagonu vpraša za odobritev strežnika. Z `/mcp` preveriš, da je povezan.

## Orodja

| Orodje | Vrsta | Argumenti | API |
|---|---|---|---|
| `list_drinks` | branje | `category?` (1–50 znakov) | `GET /api/drinks` |
| `get_price_history` | branje | `drinkId` (UUID) | `GET /api/drinks/:id/history` |
| `create_order` | pisanje | `items` (1–20 × `{ drinkId: UUID, quantity: 1–100 }`), `complete` (privzeto `false`) | `POST /api/orders`, `POST /api/orders/:id/items`, `PATCH /api/orders/:id/status` |

SDK neveljavne argumente zavrne, preden pridejo do backenda. Napake backenda agent dobi kot `isError`, npr. `Napaka backenda (404): Pijača ne obstaja`.

## Vir

| URI | Vsebina |
|---|---|
| `drinkexchange://docs/data-model` | Entitete in polja, povezave, stanja naročila in pravila cen (povzetek [docs/03-podatkovni-model.md](../docs/03-podatkovni-model.md)). |

## Primer uporabe z agentom

> Naroči 3 kose najcenejšega piva, naročilo zaključi in povej, za koliko se je cena zvišala.

1. `list_drinks` `{ "category": "Pivo" }` → najcenejše je *Pivo Union 0,5 l* po 2,45 €.
2. `create_order` `{ "items": [{ "drinkId": "<id>", "quantity": 3 }], "complete": true }` → naročilo `COMPLETED`, skupaj 7,35 €.
3. `get_price_history` `{ "drinkId": "<id>" }` → `oldPrice 2.45 → price 2.52`, `unitsSold: 3`.

Odgovor: cena se je zvišala z 2,45 € na 2,52 €, po pravilu `1 + 0,02 × ln(1 + 3) ≈ +2,8 %` iz vira `data-model`. Vrednosti so iz zagona tega zaporedja klicev proti lokalnemu backendu z vzorčnimi podatki.
