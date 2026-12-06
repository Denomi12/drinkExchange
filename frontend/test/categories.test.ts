import { afterEach, describe, expect, it, vi } from "vitest";
import { drinksPath, loadPriceList, resolveCategory } from "../src/lib/categories";

const CATEGORIES = ["Brezalkoholne", "Koktajli", "Pivo"];

const jsonResponse = (body: unknown) =>
  new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });

/** Lažni fetch: /drinks/categories vrne kategorije, /drinks* prazen seznam. */
function stubApi(categories: string[]) {
  const fetchMock = vi.fn((url: string) =>
    Promise.resolve(jsonResponse(url === "/api/drinks/categories" ? categories : [])),
  );
  vi.stubGlobal("fetch", fetchMock);
  return () => fetchMock.mock.calls.map(([url]) => url);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("resolveCategory", () => {
  it("obdrži kategorijo, ki je med kategorijami aktivnih pijač", () => {
    expect(resolveCategory(CATEGORIES, "Koktajli")).toBe("Koktajli");
  });

  it.each([
    ["neznana kategorija", "Vino"],
    ["drugačne velike črke", "pivo"],
    ["prazna vrednost", ""],
    ["brez izbire", null],
  ])("%s pomeni vse pijače", (_case, selected) => {
    expect(resolveCategory(CATEGORIES, selected)).toBeNull();
  });
});

describe("drinksPath", () => {
  it("brez kategorije vrne pot do celotnega cenika", () => {
    expect(drinksPath(null)).toBe("/drinks");
  });

  it("kategorijo kodira v parameter category", () => {
    expect(drinksPath("Čaji in kava")).toBe("/drinks?category=%C4%8Caji+in+kava");
  });
});

describe("loadPriceList", () => {
  it("za znano kategorijo naloži samo njene pijače", async () => {
    const urls = stubApi(CATEGORIES);

    const result = await loadPriceList("Pivo");

    expect(urls()).toEqual(["/api/drinks/categories", "/api/drinks?category=Pivo"]);
    expect(result).toEqual({ categories: CATEGORIES, category: "Pivo", drinks: [] });
  });

  it("za neznano kategorijo naloži vse pijače", async () => {
    const urls = stubApi(CATEGORIES);

    const result = await loadPriceList("Vino");

    expect(urls()).toEqual(["/api/drinks/categories", "/api/drinks"]);
    expect(result.category).toBeNull();
  });

  it("brez izbire naloži vse pijače", async () => {
    const urls = stubApi(CATEGORIES);

    await loadPriceList(null);

    expect(urls()).toEqual(["/api/drinks/categories", "/api/drinks"]);
  });
});
