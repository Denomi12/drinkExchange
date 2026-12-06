# 002 – Filtriranje cenika po kategorijah: naloge

Načrt: [plan.md](plan.md). Vsaka naloga se konča z zelenim lintom in testi za spremenjeni del.

## Backend

- [x] **T1 – Testi za API (najprej padajo).** V `backend/test/drinks.test.ts` testi za K1–K6 po tabeli v načrtu. Preveri, da padejo (`/categories` vrne 404, `?category` se ignorira).
- [x] **T2 – Servis.** `listPublicDrinks({ category })` in `listCategories()` v `backend/src/services/drinks.ts`.
- [x] **T3 – Router.** Zod `listQuery` in pot `GET /categories` v `backend/src/routes/drinks.ts`.
- [x] **T4 – Preverjanje backenda.** `preveri.sh backend`.

## Frontend

- [x] **T5 – Testi (najprej padajo).** `frontend/test/categories.test.ts` za K7, K8 po tabeli v načrtu.
- [x] **T6 – Logika.** `frontend/src/lib/categories.ts`: `CATEGORY_PARAM`, `resolveCategory`, `drinksPath`, `loadPriceList`.
- [x] **T7 – Stran.** `PriceListPage.tsx`: vrstica filtra, izbira v URL (`useSearchParams`, `replace`), nalaganje z `loadPriceList`.
- [x] **T8 – Preverjanje frontenda.** `preveri.sh frontend`.

## Zaključek

- [x] **T9 – Dokumentacija.** API v `docs/04-…`, povezava pri US-12 v `docs/05-…`.
- [x] **T10 – Ročni pregled.** Backend in frontend lokalno, stran `/` (Playwright MCP): izbira kategorije, osveževanje (`browser_network_requests`: `?category=` vsaki 2 s), ponovno nalaganje, `?kategorija=Neobstaja`, klik *Vse*. Dostop brez prijave preverjen s `curl` brez piškotka (brskalnik je imel sejo upravitelja).
- [x] **T11 – Celotno preverjanje.** `preveri.sh` za oba dela.
