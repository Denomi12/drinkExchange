---
name: pisanje-testov
description: Napiše teste za DrinkExchange po konvencijah projekta (backend Vitest + Supertest proti testni bazi, frontend Vitest za čiste funkcije v src/lib). Uporabi, ko dodajaš ali spreminjaš API končno točko, poslovno pravilo ali frontend logiko ali ko uporabnik reče "napiši teste".
---

# Pisanje testov

Backend: datoteka `backend/test/<vir>.test.ts`. Zaženi z `npm test -- <vir>` v `backend/`. Za frontend glej razdelek *Frontend* spodaj.

## Pravila (backend)

- Vsak `describe` začne z `beforeEach(resetDb)`.
- Podatke pripravi s pomožnimi funkcijami iz `test/helpers.ts` (`createDrink`, `createUser`, `loginAs`). Stanja, ki jih API ne zna ustvariti (npr. pretekli `completedAt`), zapiši neposredno prek `prisma`.
- Za POST, PATCH in DELETE pošlji glavo `X-CSRF-Token` s `csrf` iz `loginAs`.
- Imena testov so v slovenščini in opisujejo pričakovano obnašanje (»ne šteje preklicanih naročil«).
- Odgovor preveri natančno s `toEqual`. Zneski so nizi (`"6.30"`), datumi ISO nizi.
- Za vsak kriterij sprejemljivosti napiši vsaj en test, poleg tega pa vedno še:
  - **401** brez seje in **403** za napačno vlogo;
  - **400** za neveljaven vhod, z neprazno tabelo `details`.
- Najprej napiši test in preveri, da pade, šele nato kodo.

## Primer

```ts
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { createUser, loginAs, resetDb } from "./helpers.js";

const app = createApp();

describe("GET /api/<vir>", () => {
  beforeEach(resetDb);

  it("vrne <pričakovano>", async () => {
    const { agent } = await loginAs(app, await createUser({ role: "MANAGER" }));
    const res = await agent.get("/api/<vir>");
    expect(res.status).toBe(200);
    expect(res.body).toEqual(/* natančen DTO */);
  });

  it("gost dobi 401, natakar 403", async () => {
    expect((await request(app).get("/api/<vir>")).status).toBe(401);
    const { agent } = await loginAs(app, await createUser({ role: "WAITER" }));
    expect((await agent.get("/api/<vir>")).status).toBe(403);
  });
});
```

## Pasti

- **Obdobja:** preveri obe meji `[from, to)`: zapis točno ob `from` je vključen, točno ob `to` ni. Naročilo, ustvarjeno pred obdobjem in zaključeno v njem, je vključeno (šteje `completed_at`).
- **Zneski iz poročil:** pripravi postavke z drugačnim `unitPrice` od trenutne cene pijače in po tem cene spremeni, da test dokaže, da se uporablja zaklenjena cena.
- **Zod `z.coerce.date()`:** manjkajoč parameter (`undefined`) postane neveljaven datum, zato vrne 400; to preveri v `it.each`.

## Frontend

Datoteka: `frontend/test/<ime>.test.ts`. Testi tečejo v Node brez DOM-a (ni jsdom ali Testing Library, novih paketov ne dodajaj), zato testiraj čiste funkcije iz `src/lib/`, ne komponent.

- Trenutni čas podaj kot argument (`periodRange("today", new Date(2026, 11, 6))`), ne kliči `Date.now()` v funkciji.
- Meje lokalnih dni primerjaj z `new Date(y, m - 1, d).toISOString()`, ne s fiksnim UTC nizom, ker je rezultat odvisen od časovnega pasu računalnika ali CI.
- Klic API-ja testiraj z `vi.stubGlobal("fetch", …)` (glej `test/api-client.test.ts`).

Na koncu uporabi skill `preveri`.
