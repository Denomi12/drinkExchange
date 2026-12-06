import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { prisma } from "../src/db.js";
import { createDrink, resetDb } from "./helpers.js";

const app = createApp();
const ago = (minutes: number) => new Date(Date.now() - minutes * 60 * 1000);

describe("GET /api/drinks", () => {
  beforeEach(resetDb);

  it("pijače razvrsti po kategoriji in imenu", async () => {
    await createDrink({ name: "Union", category: "Pivo" });
    await createDrink({ name: "Laško", category: "Pivo" });
    await createDrink({ name: "Cola", category: "Brezalkoholne" });

    const res = await request(app).get("/api/drinks");

    expect(res.body.map((d: { name: string }) => d.name)).toEqual([
      "Cola",
      "Laško",
      "Union",
    ]);
  });

  it("vrne samo aktivne pijače", async () => {
    await createDrink({ name: "Pivo" });
    await createDrink({ name: "Skrita", active: false });

    const res = await request(app).get("/api/drinks");

    expect(res.status).toBe(200);
    expect(res.body.map((d: { name: string }) => d.name)).toEqual(["Pivo"]);
  });

  it("vrne trenutno in osnovno ceno ter ničelno spremembo brez zgodovine", async () => {
    await createDrink({ name: "Pivo", category: "Pivo", basePrice: 3.5 });

    const [drink] = (await request(app).get("/api/drinks")).body;

    expect(drink).toMatchObject({
      name: "Pivo",
      category: "Pivo",
      currentPrice: "3.50",
      basePrice: "3.50",
      change: "0.00",
      changePercent: 0,
    });
  });

  it("izračuna spremembo glede na ceno pred 5 minutami", async () => {
    const drink = await createDrink({ basePrice: 4, currentPrice: 4.2 });
    await prisma.priceHistory.createMany({
      data: [
        {
          drinkId: drink.id,
          changedAt: ago(10),
          oldPrice: 3.8,
          newPrice: 4,
          unitsSold: 6,
        },
        {
          drinkId: drink.id,
          changedAt: ago(2),
          oldPrice: 4,
          newPrice: 4.1,
          unitsSold: 2,
        },
        {
          drinkId: drink.id,
          changedAt: ago(1),
          oldPrice: 4.1,
          newPrice: 4.2,
          unitsSold: 5,
        },
      ],
    });

    const [result] = (await request(app).get("/api/drinks")).body;

    expect(result).toMatchObject({
      currentPrice: "4.20",
      previousPrice: "4.00",
      change: "0.20",
      changePercent: 5,
    });
  });

  it("pri padcu cene vrne negativno spremembo", async () => {
    const drink = await createDrink({ basePrice: 4, currentPrice: 3.8 });
    await prisma.priceHistory.create({
      data: {
        drinkId: drink.id,
        changedAt: ago(1),
        oldPrice: 4,
        newPrice: 3.8,
        unitsSold: 0,
      },
    });

    const [result] = (await request(app).get("/api/drinks")).body;

    expect(result).toMatchObject({ change: "-0.20", changePercent: -5 });
  });

  it("spremembe, starejše od 5 minut, ne štejejo v trend", async () => {
    const drink = await createDrink({ basePrice: 4, currentPrice: 4.2 });
    await prisma.priceHistory.create({
      data: {
        drinkId: drink.id,
        changedAt: ago(6),
        oldPrice: 4,
        newPrice: 4.2,
        unitsSold: 5,
      },
    });

    const [result] = (await request(app).get("/api/drinks")).body;

    expect(result).toMatchObject({
      previousPrice: "4.20",
      change: "0.00",
      changePercent: 0,
    });
  });
});

const names = (body: { name: string }[]) => body.map((d) => d.name);

describe("GET /api/drinks?category=", () => {
  beforeEach(resetDb);

  async function seedMenu() {
    await createDrink({ name: "Union", category: "Pivo" });
    await createDrink({ name: "Laško", category: "Pivo" });
    await createDrink({ name: "Skrito pivo", category: "Pivo", active: false });
    await createDrink({ name: "Mojito", category: "Koktajli" });
    await createDrink({ name: "Cola", category: "Brezalkoholne" });
  }

  it("vrne samo aktivne pijače izbrane kategorije, razvrščene po imenu", async () => {
    await seedMenu();

    const res = await request(app).get("/api/drinks").query({ category: "Pivo" });

    expect(res.status).toBe(200);
    expect(names(res.body)).toEqual(["Laško", "Union"]);
  });

  it("filtrirana pijača ima enak DTO kot v nefiltriranem ceniku", async () => {
    await seedMenu();
    const drink = await prisma.drink.findFirstOrThrow({ where: { name: "Mojito" } });
    await prisma.priceHistory.create({
      data: { drinkId: drink.id, changedAt: ago(1), oldPrice: 2.9, newPrice: 3, unitsSold: 2 },
    });

    const all = (await request(app).get("/api/drinks")).body;
    const filtered = (await request(app).get("/api/drinks").query({ category: "Koktajli" })).body;

    expect(filtered).toEqual(all.filter((d: { name: string }) => d.name === "Mojito"));
    expect(filtered[0]).toMatchObject({ category: "Koktajli", previousPrice: "2.90", change: "0.10" });
  });

  it("brez parametra vrne vse aktivne pijače", async () => {
    await seedMenu();

    const res = await request(app).get("/api/drinks");

    expect(names(res.body)).toEqual(["Cola", "Mojito", "Laško", "Union"]);
  });

  it.each([
    ["neznana kategorija", "Vino"],
    ["drugačne velike črke", "pivo"],
  ])("%s vrne prazen seznam", async (_case, category) => {
    await seedMenu();

    const res = await request(app).get("/api/drinks").query({ category });

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it("kategorijo pred primerjavo obreže", async () => {
    await seedMenu();

    const res = await request(app).get("/api/drinks").query({ category: "  Pivo " });

    expect(names(res.body)).toEqual(["Laško", "Union"]);
  });

  it.each([
    ["prazna kategorija", "category="],
    ["samo presledki", "category=%20%20"],
    ["predolga kategorija", `category=${"a".repeat(51)}`],
    ["dvakrat podana kategorija", "category=Pivo&category=Koktajli"],
  ])("%s vrne 400 s podrobnostmi", async (_case, query) => {
    const res = await request(app).get(`/api/drinks?${query}`);

    expect(res.status).toBe(400);
    expect(res.body.details.length).toBeGreaterThan(0);
  });
});

describe("GET /api/drinks/categories", () => {
  beforeEach(resetDb);

  it("vrne vsako kategorijo aktivnih pijač enkrat, po slovenski abecedi", async () => {
    await createDrink({ name: "Union", category: "Pivo" });
    await createDrink({ name: "Laško", category: "Pivo" });
    await createDrink({ name: "Kamilica", category: "Čaji" });
    await createDrink({ name: "Mojito", category: "Koktajli" });
    await createDrink({ name: "Cola", category: "Brezalkoholne" });

    const res = await request(app).get("/api/drinks/categories");

    expect(res.status).toBe(200);
    expect(res.body).toEqual(["Brezalkoholne", "Čaji", "Koktajli", "Pivo"]);
  });

  it("ne vrne kategorij, ki imajo samo deaktivirane pijače", async () => {
    await createDrink({ name: "Laško", category: "Pivo" });
    await createDrink({ name: "Merlot", category: "Vino", active: false });

    const res = await request(app).get("/api/drinks/categories");

    expect(res.body).toEqual(["Pivo"]);
  });

  it("brez pijač vrne prazen seznam", async () => {
    const res = await request(app).get("/api/drinks/categories");

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });
});
