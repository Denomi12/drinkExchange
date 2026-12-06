---
name: pisanje-testov
description: Napiše backend teste za DrinkExchange po konvencijah projekta (Vitest + Supertest proti testni bazi). Uporabi, ko dodajaš ali spreminjaš API končno točko ali poslovno pravilo ali ko uporabnik reče "napiši teste".
---

# Pisanje testov

Datoteka: `backend/test/<vir>.test.ts`. Zaženi z `npm test -- <vir>` v `backend/`.

## Pravila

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

Na koncu uporabi skill `preveri`.
