import type { OrderStatus } from "@prisma/client";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { prisma } from "../src/db.js";
import { createDrink, createUser, loginAs, resetDb } from "./helpers.js";

const app = createApp();

const FROM = "2026-12-01T00:00:00.000Z";
const TO = "2026-12-02T00:00:00.000Z";
const IN_PERIOD = new Date("2026-12-01T12:00:00.000Z");

/** Naročilo z danim statusom in časom zaključka; postavke imajo zaklenjeno ceno. */
async function createOrder(
  waiterId: string,
  items: { drinkId: string; quantity: number; unitPrice: number }[],
  { status = "COMPLETED", completedAt = IN_PERIOD }: { status?: OrderStatus; completedAt?: Date | null } = {},
) {
  return prisma.order.create({
    data: {
      waiterId,
      status,
      createdAt: completedAt ?? IN_PERIOD,
      completedAt: status === "COMPLETED" ? completedAt : null,
      items: { create: items },
    },
  });
}

async function managerSession() {
  const manager = await createUser({ role: "MANAGER" });
  return (await loginAs(app, manager)).agent;
}

const topDrinks = (agent: ReturnType<typeof request.agent>, from = FROM, to = TO) =>
  agent.get("/api/reports/top-drinks").query({ from, to });

describe("GET /api/reports/top-drinks", () => {
  beforeEach(resetDb);

  it("razvrsti pijače po prodani količini ter vrne prihodek, delež in vsote", async () => {
    const beer = await createDrink({ name: "Pivo", category: "Pivo" });
    const wine = await createDrink({ name: "Vino", category: "Vino" });
    const juice = await createDrink({ name: "Sok", category: "Brezalkoholno" });
    const waiter = await createUser();
    await createOrder(waiter.id, [
      { drinkId: beer.id, quantity: 3, unitPrice: 3.1 },
      { drinkId: wine.id, quantity: 2, unitPrice: 4.5 },
    ]);
    await createOrder(waiter.id, [
      { drinkId: beer.id, quantity: 1, unitPrice: 3.2 },
      { drinkId: juice.id, quantity: 1, unitPrice: 2 },
    ]);
    const agent = await managerSession();

    const res = await topDrinks(agent);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      from: FROM,
      to: TO,
      totalQuantity: 7,
      totalRevenue: "23.50",
      drinks: [
        { drinkId: beer.id, name: "Pivo", category: "Pivo", quantity: 4, revenue: "12.50", sharePercent: 57.14 },
        { drinkId: wine.id, name: "Vino", category: "Vino", quantity: 2, revenue: "9.00", sharePercent: 28.57 },
        { drinkId: juice.id, name: "Sok", category: "Brezalkoholno", quantity: 1, revenue: "2.00", sharePercent: 14.29 },
      ],
    });
  });

  it("ne upošteva odprtih in preklicanih naročil", async () => {
    const drink = await createDrink({ name: "Pivo" });
    const waiter = await createUser();
    await createOrder(waiter.id, [{ drinkId: drink.id, quantity: 1, unitPrice: 3 }]);
    await createOrder(waiter.id, [{ drinkId: drink.id, quantity: 5, unitPrice: 3 }], { status: "OPEN" });
    await createOrder(waiter.id, [{ drinkId: drink.id, quantity: 7, unitPrice: 3 }], { status: "CANCELLED" });
    const agent = await managerSession();

    const res = await topDrinks(agent);

    expect(res.body.totalQuantity).toBe(1);
    expect(res.body.totalRevenue).toBe("3.00");
    expect(res.body.drinks).toEqual([expect.objectContaining({ quantity: 1, revenue: "3.00", sharePercent: 100 })]);
  });

  it("naročilo uvrsti v obdobje [from, to) po času zaključka", async () => {
    const drink = await createDrink();
    const waiter = await createUser();
    const item = (quantity: number) => [{ drinkId: drink.id, quantity, unitPrice: 3 }];
    await createOrder(waiter.id, item(1), { completedAt: new Date(FROM) });
    await createOrder(waiter.id, item(10), { completedAt: new Date(TO) });
    await createOrder(waiter.id, item(100), { completedAt: new Date("2026-11-30T23:59:59.999Z") });
    // Ustvarjeno pred obdobjem, zaključeno v njem
    const order = await createOrder(waiter.id, item(1000));
    await prisma.order.update({ where: { id: order.id }, data: { createdAt: new Date("2026-11-30T20:00:00.000Z") } });
    const agent = await managerSession();

    const res = await topDrinks(agent);

    expect(res.body.totalQuantity).toBe(1001);
  });

  it("prihodek izračuna po zaklenjeni ceni postavke, ne po trenutni ceni pijače", async () => {
    const drink = await createDrink({ currentPrice: 3 });
    const waiter = await createUser();
    await createOrder(waiter.id, [{ drinkId: drink.id, quantity: 2, unitPrice: 2.85 }]);
    await prisma.drink.update({ where: { id: drink.id }, data: { currentPrice: 4.9 } });
    const agent = await managerSession();

    const res = await topDrinks(agent);

    expect(res.body.drinks[0].revenue).toBe("5.70");
    expect(res.body.totalRevenue).toBe("5.70");
  });

  it("pri enaki količini razvrsti po prihodku, nato po imenu", async () => {
    const cheap = await createDrink({ name: "A poceni" });
    const zebra = await createDrink({ name: "Zebra" });
    const apple = await createDrink({ name: "Jabolko" });
    const waiter = await createUser();
    await createOrder(waiter.id, [
      { drinkId: cheap.id, quantity: 2, unitPrice: 2 },
      { drinkId: zebra.id, quantity: 2, unitPrice: 4 },
      { drinkId: apple.id, quantity: 2, unitPrice: 4 },
    ]);
    const agent = await managerSession();

    const res = await topDrinks(agent);

    expect(res.body.drinks.map((d: { name: string }) => d.name)).toEqual(["Jabolko", "Zebra", "A poceni"]);
  });

  it("za obdobje brez prodaje vrne prazen seznam in ničelne vsote", async () => {
    const agent = await managerSession();

    const res = await topDrinks(agent);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ from: FROM, to: TO, totalQuantity: 0, totalRevenue: "0.00", drinks: [] });
  });

  it("vključi deaktivirano pijačo, ki je bila prodana v obdobju", async () => {
    const drink = await createDrink({ name: "Umaknjeno pivo", active: false });
    const waiter = await createUser();
    await createOrder(waiter.id, [{ drinkId: drink.id, quantity: 2, unitPrice: 3 }]);
    const agent = await managerSession();

    const res = await topDrinks(agent);

    expect(res.body.drinks).toEqual([expect.objectContaining({ drinkId: drink.id, name: "Umaknjeno pivo" })]);
  });

  it("gost dobi 401, natakar 403", async () => {
    expect((await request(app).get("/api/reports/top-drinks").query({ from: FROM, to: TO })).status).toBe(401);
    const { agent } = await loginAs(app, await createUser({ role: "WAITER" }));
    expect((await topDrinks(agent)).status).toBe(403);
  });

  it.each([
    ["brez from", { to: TO }],
    ["brez to", { from: FROM }],
    ["neveljaven datum", { from: "včeraj", to: TO }],
    ["to enak from", { from: FROM, to: FROM }],
    ["to pred from", { from: TO, to: FROM }],
    ["obdobje daljše od 366 dni", { from: "2025-01-01T00:00:00.000Z", to: "2026-01-03T00:00:00.000Z" }],
  ])("zavrne neveljavno obdobje (%s) s 400", async (_name, query) => {
    const agent = await managerSession();

    const res = await agent.get("/api/reports/top-drinks").query(query);

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("Neveljavni podatki");
    expect(res.body.details.length).toBeGreaterThan(0);
  });
});
