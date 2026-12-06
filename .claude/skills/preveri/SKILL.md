---
name: preveri
description: Zažene vse preverbe, ki jih izvaja CI za DrinkExchange (lint, typecheck, build in testi za backend in frontend), in odpravi napake. Uporabi pred oddajo vsake spremembe kode (pred commitom ali PR), po implementaciji naloge iz tasks.md, ali ko uporabnik reče "preveri", "zaženi teste", "ali gre CI skozi".
---

# Preveri kot CI

Cevovod `.github/workflows/ci-cd.yml` ima obvezne faze `lint`, `build` in `test`. Pull requesta s padajočo fazo ni mogoče združiti, zato morajo vse uspeti že lokalno.

## 1. Zaženi skript

Iz korena repozitorija:

```bash
.claude/skills/preveri/preveri.sh            # backend in frontend
.claude/skills/preveri/preveri.sh backend    # samo backend
.claude/skills/preveri/preveri.sh frontend   # samo frontend
```

Pri preverjanju backenda skript zažene PostgreSQL (`docker compose up -d --wait db`) in počaka, da je baza pripravljena. Nato po vrsti zažene:

| Del | Ukazi |
|---|---|
| backend | `npm run lint`, `npm run typecheck`, `npm run build`, `npm test` |
| frontend | `npm run lint`, `npm run build` (tsc + vite), `npm test` |

Skript ne preneha ob prvi napaki. Na koncu izpiše `Vse preverbe so uspele.` ali seznam faz z oznako `PADLO` in vrne izhodno kodo 1, če je kaj padlo.

Če spreminjaš samo en del, je dovolj, da preveriš samo tega. Pred PR-jem zaženi oba.

## 2. Odpravi napake

Napako popravi v kodi. Pravila ESLint ne izklapljaj, ne uporabljaj `// @ts-ignore` in ne briši ali preskakuj testov (`it.skip`).

| Simptom | Vzrok in rešitev |
|---|---|
| `react-hooks/purity` "Cannot call impure function during render" | `Date.now()`, `Math.random()` premakni v `useState(() => …)` ali neposredno v `onClick`. |
| `react-hooks/set-state-in-effect` | V `useEffect` ne kliči `setState` sinhrono; uporabi `api(...).then(set...)`. |
| `ECONNREFUSED 127.0.0.1:5434` | Docker ne teče ali je port zaseden (`DB_PORT=… docker compose up -d` in popravi `.env.test`, samo s potrditvijo uporabnika). |
| `Do not know how to serialize a BigInt` | V SQL `SUM(...)`/`COUNT(...)` dodaj `::int`. |
| Test pade samo skupaj z drugimi | Manjka `beforeEach(resetDb)` ali test ustvari uporabnika z enakim e-naslovom. |
| Opozorilo Vite "chunks are larger than 500 kB" | Znano, ne blokira CI; ne popravljaj. |

Po popravku ponovno zaženi skript (ali samo prizadeti del).

## 3. Poročaj

Uporabniku sporoči povzetek iz skripta: katere faze so uspele in koliko testov je šlo skozi (npr. »backend 99/99, frontend 5/5«). Če kaj še pada, prikaži bistveni del izpisa napake. Padle faze ne prikazuj kot uspešne.
