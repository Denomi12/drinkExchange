import { describe, expect, it } from "vitest";
import { periodRange, toDateInput } from "../src/lib/periods";

// Meje so lokalne polnoči, zato jih primerjamo z lokalnimi datumi, ne s fiksnimi UTC nizi.
const local = (y: number, m: number, d: number) => new Date(y, m - 1, d).toISOString();
const NOW = new Date(2026, 11, 6, 15, 30);

describe("periodRange", () => {
  it("danes: od polnoči danes do polnoči jutri", () => {
    expect(periodRange("today", NOW)).toEqual({ from: local(2026, 12, 6), to: local(2026, 12, 7) });
  });

  it("zadnjih 7 dni: danes in 6 dni pred tem", () => {
    expect(periodRange("week", NOW)).toEqual({ from: local(2026, 11, 30), to: local(2026, 12, 7) });
  });

  it("poljubno: vključi zadnji izbrani dan", () => {
    expect(periodRange("custom", NOW, { from: "2026-12-01", to: "2026-12-03" })).toEqual({
      from: local(2026, 12, 1),
      to: local(2026, 12, 4),
    });
  });

  it("poljubno: isti dan od in do je en dan", () => {
    expect(periodRange("custom", NOW, { from: "2026-12-31", to: "2026-12-31" })).toEqual({
      from: local(2026, 12, 31),
      to: local(2027, 1, 1),
    });
  });

  it("poljubno: vrne null za manjkajoč datum ali konec pred začetkom", () => {
    expect(periodRange("custom", NOW, { from: "", to: "2026-12-03" })).toBeNull();
    expect(periodRange("custom", NOW, { from: "2026-12-05", to: "2026-12-03" })).toBeNull();
    expect(periodRange("custom", NOW)).toBeNull();
  });
});

describe("toDateInput", () => {
  it("vrne lokalni datum v obliki YYYY-MM-DD", () => {
    expect(toDateInput(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });
});
