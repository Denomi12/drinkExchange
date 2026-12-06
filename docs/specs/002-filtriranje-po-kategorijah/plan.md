# 002 – Filtriranje cenika po kategorijah: tehnični načrt

Specifikacija: [spec.md](spec.md).

## Pregled

Javni cenik dobi vrstico gumbov s kategorijami. Izbrana kategorija je v URL (`?kategorija=`), zato jo osveževanje podatkov ne ponastavi. Filtrira strežnik: obstoječa pot `GET /api/drinks` dobi neobvezen parameter `category`, nova javna pot `GET /api/drinks/categories` pa vrne seznam kategorij aktivnih pijač za gumbe.

Brez spremembe sheme baze in brez novih odvisnosti. Obstoječi klici `GET /api/drinks` brez parametra (cenik, naročilo natakarja) delujejo kot doslej.

## Backend

### `src/services/drinks.ts`

- `listPublicDrinks(filter: { category?: string } = {}, now = new Date())`: v `where` doda `category`, če je podan (`{ active: true, ...(category && { category }) }`). Razvrstitev in `include` za trend ostaneta enaka, zato je DTO enak (K3). Klicateljev s parametrom `now` ni (preverjeno z `grep`).
- `listCategories()`: nova funkcija.
  ```ts
  const rows = await prisma.drink.findMany({
    where: { active: true }, distinct: ["category"], select: { category: true },
  });
  return rows.map((r) => r.category).sort((a, b) => a.localeCompare(b, "sl"));
  ```
  Razvrstitev v JS z `localeCompare("sl")`, ker razvrstitev v PostgreSQL ni nujno slovenska (*Č* za *C*, K1).

### `src/routes/drinks.ts`

- Zod shema poizvedbe:
  ```ts
  const listQuery = z.object({
    category: z.string().trim()
      .min(1, "Kategorija ne sme biti prazna")
      .max(50, "Kategorija je lahko dolga največ 50 znakov")
      .optional(),
  });
  ```
  Ponovljen parameter Express (`query parser: simple`) vrne tabelo, zato `z.string()` vrže napako → 400 (K5).
- `GET /` → `listPublicDrinks(listQuery.parse(req.query))`.
- `GET /categories` → `listCategories()`. Ne trči z `/:id/history` (ta ima dva segmenta).

### Testi: `test/drinks.test.ts` (dopolnitev)

| Test | Kriterij |
|---|---|
| `/categories`: vsaka kategorija enkrat, slovenska abeceda | K1 |
| `/categories`: brez kategorij, ki imajo samo deaktivirane pijače; prazna baza → `[]` | K1, K2 |
| `?category=Pivo`: samo pijače te kategorije po imenu, brez deaktivirane | K2, K3 |
| `?category=Pivo`: element enak kot v nefiltriranem odgovoru (`toEqual`) | K3 |
| neznana kategorija, `pivo` namesto `Pivo` → `[]`; `%20Pivo%20` se obreže | K4 |
| `it.each`: prazen, presledki, 51 znakov, dvakrat podan → 400 z `details` | K5 |
| obe poti brez prijave → 200 (testi uporabljajo `request(app)` brez seje) | K6 |

## Frontend

### `src/lib/categories.ts` (nov)

```ts
export const CATEGORY_PARAM = "kategorija";

/** Izbrana kategorija, če je med kategorijami aktivnih pijač; sicer null (= Vse). */
export function resolveCategory(categories: string[], selected: string | null): string | null

/** Pot za cenik: /drinks ali /drinks?category=… (kodirano z URLSearchParams). */
export function drinksPath(category: string | null): string

export interface PriceList { categories: string[]; category: string | null; drinks: PublicDrink[] }

/** Naloži kategorije, razreši izbiro (K8) in nato pijače izbrane kategorije. */
export async function loadPriceList(selected: string | null): Promise<PriceList>
```

`loadPriceList` najprej naloži `/drinks/categories`, nato `drinksPath(resolveCategory(...))`. Tako neznana kategorija v URL nikoli ne vrne praznega cenika (K8). Vrednost v URL ostane nespremenjena, zato se kategorija spet izbere, ko se pojavi.

### `src/pages/PriceListPage.tsx`

- `const [searchParams, setSearchParams] = useSearchParams(); const selected = searchParams.get(CATEGORY_PARAM);`
- `const load = useCallback(() => loadPriceList(selected), [selected]);` → `usePolling(load, REFRESH_MS)`. Sprememba izbire spremeni `load`, zato `usePolling` takoj naloži znova (K7); osveževanje izbire ne spremeni.
- Označen gumb: `resolveCategory(data.categories, selected)`, izpeljano med izrisom, brez `setState` v `useEffect`.
- Izbira: `setSearchParams(category ? { [CATEGORY_PARAM]: category } : {}, { replace: true })`; `replace`, da klikanje po filtrih ne napolni zgodovine brskalnika.
- Vrstica filtra (`<div className="row tabs" role="group" aria-label="Kategorije">`) samo pri `categories.length > 1` (K9); gumbi s `className="active"` in `aria-pressed`.
- Do prihoda novega odgovora po kliku ostane prikazan prejšnji seznam (enako kot pri osveževanju, brez utripanja »Nalaganje …«).

### `src/lib/types.ts`

Brez sprememb (`PublicDrink` ostane).

### Testi: `frontend/test/categories.test.ts` (nov)

| Test | Kriterij |
|---|---|
| `resolveCategory`: obstoječa kategorija se ohrani | K7 |
| `resolveCategory`: neznana, prazna, `null` ali drugačne velike črke → `null` | K8 |
| `drinksPath`: `null` → `/drinks`; kategorija s presledkom in šumnikom je kodirana | K7 |
| `loadPriceList` (`vi.stubGlobal("fetch")`): pošlje `category` za znano kategorijo | K7 |
| `loadPriceList`: neznana kategorija → zahteva brez `category`, `category: null` | K8 |

K7 (ohranitev ob osveževanju in ponovnem nalaganju) in K9 (skrita vrstica) se preverita še ročno v brskalniku (Playwright MCP), ker frontend testi nimajo DOM-a.

## Dokumentacija

- `docs/04-arhitektura-in-tehnoloski-sklad.md`: v *Osnutek API* parameter `category` pri `GET /api/drinks` in nova pot `GET /api/drinks/categories`.
- `docs/05-uporabniske-zgodbe.md`: pri US-12 povezava na to specifikacijo.

## Tveganja

- **Različno zapisane kategorije** (*pivo* in *Pivo*) sta dve kategoriji. To je stvar vnosa pri upravitelju; poenotenje kategorij je izven obsega.
- **Dve zahtevi na osvežitev** (kategorije, nato pijače) vsaki 2 s: obe sta majhni in indeksirani poizvedbi nad nekaj deset vrsticami; za en bar zanemarljivo.
- **Kategorija izgine med ogledom:** filter preklopi na *Vse* (K8) brez sporočila; ko se kategorija vrne, je spet izbrana.

## Preverjanje

`.claude/skills/preveri/preveri.sh` (oba dela) ter ročni pregled strani `/` brez prijave (Playwright MCP): izbira kategorije, osveževanje, ponovno nalaganje, `?kategorija=Neobstaja`.
