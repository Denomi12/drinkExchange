import { api } from "./api";
import type { PublicDrink } from "./types";

/** Ime parametra v URL javnega cenika (`/?kategorija=Pivo`). */
export const CATEGORY_PARAM = "kategorija";

export interface PriceList {
  /** Kategorije aktivnih pijač po slovenski abecedi. */
  categories: string[];
  /** Kategorija, po kateri je cenik filtriran; null pomeni vse pijače. */
  category: string | null;
  drinks: PublicDrink[];
}

/** Izbrana kategorija, če je med kategorijami aktivnih pijač; sicer null (= Vse). */
export function resolveCategory(categories: string[], selected: string | null): string | null {
  return selected !== null && categories.includes(selected) ? selected : null;
}

/** Pot do cenika, po potrebi s parametrom `category`. */
export function drinksPath(category: string | null): string {
  return category === null ? "/drinks" : `/drinks?${new URLSearchParams({ category })}`;
}

/**
 * Naloži kategorije in nato pijače izbrane kategorije.
 * Neznana kategorija (npr. iz starega URL) naloži vse pijače, ne praznega cenika.
 */
export async function loadPriceList(selected: string | null): Promise<PriceList> {
  const categories = await api<string[]>("/drinks/categories");
  const category = resolveCategory(categories, selected);
  const drinks = await api<PublicDrink[]>(drinksPath(category));
  return { categories, category, drinks };
}
