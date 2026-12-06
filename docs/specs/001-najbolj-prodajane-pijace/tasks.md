# 001 – Najbolj prodajane pijače: naloge

Načrt: [plan.md](plan.md). Vsaka naloga se konča z zelenim lintom in testi za spremenjeni del.

## Backend

- [x] **T1 – Testi za API (najprej padajo).** `backend/test/reports.test.ts` s testi za K1–K9 po tabeli v načrtu. Preveri, da padejo (404, ker pot še ne obstaja).
- [x] **T2 – Servis.** `backend/src/services/reports.ts`: `getTopDrinks({ from, to })` z agregacijo `$queryRaw`, vsotami in deležem.
- [x] **T3 – Router in registracija.** `backend/src/routes/reports.ts` (Zod `periodQuery`, `requireAuth`, `requireRole("MANAGER")`) in `app.use("/api/reports", …)` v `src/app.ts`.
- [x] **T4 – Preverjanje backenda.** `preveri.sh backend`: lint, typecheck, build, vsi testi zeleni.

## Frontend

- [x] **T5 – Obdobja in testi.** `frontend/src/lib/periods.ts` (`periodRange`) in `frontend/test/periods.test.ts`.
- [x] **T6 – Tipi.** `TopDrink`, `TopDrinksReport` v `frontend/src/lib/types.ts`.
- [x] **T7 – Stran.** `frontend/src/pages/TopDrinksPage.tsx`: izbira obdobja, povzetek, tabela, prazno stanje, napake.
- [x] **T8 – Navigacija.** Zavihek v `ManagerPage.tsx`, pot `prodaja` v `App.tsx`.
- [x] **T9 – Preverjanje frontenda.** `preveri.sh frontend`: lint, build, testi zeleni.

## Zaključek

- [x] **T10 – Dokumentacija.** Endpoint v `docs/04-…`, povezava pri US-10 v `docs/05-…`.
- [x] **T11 – Ročni pregled.** Backend in frontend lokalno, prijava kot upravitelj, preverjena stran `/upravljanje/prodaja` (Playwright MCP).
- [x] **T12 – Celotno preverjanje.** `preveri.sh` za oba dela.
