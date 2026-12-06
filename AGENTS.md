# AGENTS.md – navodila za AI agente

DrinkExchange je spletna aplikacija za bar, v katerem se cene pijač spreminjajo kot borzni tečaji. Gost spremlja javni cenik, natakar evidentira naročila po zaklenjeni ceni, upravitelj upravlja ponudbo, cenovne omejitve in račune.

## Ukazi

Predpogoji: Node.js 20.19+, npm, Docker z Docker Compose.

```bash
# Podatkovna baza (PostgreSQL na localhost:5434, bazi drinkexchange in drinkexchange_test)
docker compose up -d

# Backend – namestitev in zagon (http://localhost:3000)
cd backend
npm install
cp .env.example .env          # samo prvič
npx prisma migrate dev        # uveljavi obstoječe migracije
npm run seed                  # vzorčne pijače
npm run create-manager -- --email upravitelj@bar.si --name "Upravitelj" --password "upravitelj123"
npm run dev

# Backend – preverjanje
npm run lint
npm run typecheck
npm run build
npm test                      # Vitest + Supertest, baza drinkexchange_test (.env.test)

# Frontend – namestitev in zagon (http://localhost:5173, /api preusmeri na backend)
cd frontend
npm install
npm run dev

# Frontend – preverjanje
npm run lint
npm run build                 # tsc --noEmit + vite build
npm test
```

## Struktura projekta

```text
.
├── backend/
│   ├── prisma/               # schema.prisma, migrations/, seed.ts
│   ├── src/routes/           # Express routerji: Zod validacija, avtorizacija
│   ├── src/services/         # poslovna logika in dostop do baze
│   ├── src/pricing/          # izračun cen (dvig ob prodaji, ohlajanje, periodično opravilo)
│   ├── src/middleware/       # auth, csrf, obravnava napak
│   ├── src/lib/              # denar, validacija, gesla, HttpError
│   └── test/                 # testi (*.test.ts) in helpers.ts
├── frontend/src/
│   ├── pages/                # strani (React Router)
│   ├── components/           # skupne komponente
│   └── lib/                  # api.ts, auth, tipi, oznake
├── docs/                     # dokumentacija
├── .claude/                  # skills/ (preveri, pisanje-testov), hooks/, settings.json
├── .github/workflows/        # CI/CD (lint, build, test, deploy)
└── docker-compose.yml        # PostgreSQL za razvoj in teste
```

## Dokumentacija: kje je in kdaj jo prebrati

| Dokument                                                                                 | Kdaj ga preberi                                                                                                   |
| ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| [docs/02-funkcionalnosti-in-obseg.md](docs/02-funkcionalnosti-in-obseg.md)               | Pred vsako novo funkcionalnostjo: vloge, pravice, obseg, pravila cen.                                             |
| [docs/05-uporabniske-zgodbe.md](docs/05-uporabniske-zgodbe.md)                           | Pred implementacijo: kriteriji sprejemljivosti so osnova za teste.                                                |
| [docs/03-podatkovni-model.md](docs/03-podatkovni-model.md)                               | Pred delom z bazo ali pisanjem poizvedb.                                                                          |
| [docs/04-arhitektura-in-tehnoloski-sklad.md](docs/04-arhitektura-in-tehnoloski-sklad.md) | Pred dodajanjem knjižnice ali spremembo arhitekture.                                                              |
| [docs/adr/](docs/adr/)                                                                   | Pred spremembo cenovnega algoritma, sej, avtorizacije ali komunikacije. Upoštevaj samo ADR s statusom »sprejeto«. |
| [docs/specs/](docs/specs/)                                                               | Pred spremembo obstoječe funkcionalnosti, ki ima specifikacijo.                                                   |

Nova funkcionalnost dobi mapo `docs/specs/NNN-<ime>/` s `spec.md`, `plan.md` in `tasks.md`. Nova arhitekturna odločitev dobi nov ADR po predlogi `docs/adr/adr-template.md`.

Specifikacijski tok (vzorec: [docs/specs/001-najbolj-prodajane-pijace/](docs/specs/001-najbolj-prodajane-pijace/)):

1. `spec.md`: zgodba, zahteve, poslovna pravila, API in oštevilčeni kriteriji sprejemljivosti (K1, K2 …).
2. `plan.md`: datoteke, ki se dodajo ali spremenijo, poizvedbe in tabela »test → kriterij«. Pred implementacijo ga da agent uporabniku v pregled.
3. `tasks.md`: majhne naloge s potrditvenimi polji; najprej testi, ki padejo, nato koda; vsak del se konča z `preveri.sh`.
4. Na koncu: nova pot v *Osnutek API* v `docs/04-…`, povezava na specifikacijo pri zgodbi v `docs/05-…` in ročni pregled strani prek Playwright MCP.

## Konvencije kodiranja in poimenovanja

- **Jezik:** uporabniški vmesnik, sporočila napak API-ja, komentarji, imena testov in dokumentacija so v slovenščini; identifikatorji v kodi so v angleščini.
- **Datoteke:**
  - backend `kebab-case.ts` (`drink-admin.ts`);
  - React komponente in strani `PascalCase.tsx`, strani s končnico `Page` (`OrdersAdminPage.tsx`);
  - hooki `useXxx.ts`;
  - testi `<ime>.test.ts`.
- **Poti:** API pod `/api/<vir>` v angleščini (`/api/orders`), poti frontenda v slovenščini (`/upravljanje/narocila`).
- **Baza:** modeli Prisma v `PascalCase`, tabele in stolpci v `snake_case` prek `@@map`/`@map`.
- **Backend:**
  - router samo validira vhod z Zod (`schema.parse`) in kliče servis;
  - `middleware/error.ts` pretvori napake v `{ error, details }`.
- **Avtorizacija:**
  - vedno na strežniku z `requireAuth` (401) in `requireRole(...)` (403);
  - zahteve, ki spreminjajo podatke, zahtevajo `X-CSRF-Token`.
- **Denar:**
  - v kodi `Money` (`Prisma.Decimal`), v JSON niz z dvema decimalkama (`money()`);
  - nikoli `float` za seštevanje zneskov.
- **Poslovna pravila:**
  - poročila uporabljajo zaklenjeno ceno postavke `unit_price` (ADR-0003);
  - na prodajo vplivajo samo naročila `COMPLETED` po `completed_at`;
  - obdobja so polodprta `[from, to)` v UTC.
- **Surovi SQL:** samo s tagged template `prisma.$queryRaw` (vezani parametri); `SUM` celih števil pretvori z `::int`.
- **Frontend:**
  - klici prek `api<T>()` iz `lib/api.ts`, tipi v `lib/types.ts`, zneski s `formatEur()`, napake s `FieldErrors`;
  - brez nečistih klicev (`Date.now()`) med izrisom in brez sinhronega `setState` v `useEffect` (ESLint `react-hooks`);
  - logiko (obdobja, izračuni, formatiranje) daj v čiste funkcije v `lib/`, ki trenutni čas dobijo kot argument; frontend testi tečejo brez DOM-a in testirajo samo te funkcije;
  - besedila s številom ne sklanjaj ob številu (»Prodanih 3 kosov« je narobe); uporabi obliko »Prodanih kosov: 3«.
- **Testi:**
  - vsak `describe` začne z `beforeEach(resetDb)`;
  - vsak kriterij sprejemljivosti ima test, vključno z 401/403 in 400.
- **Git:**
  - veje `<tip>/<kratek-opis>` (`docs/readme-cicd`, `ci/lint`);
  - commiti v obliki `<tip>: opis v slovenščini` (`feat`, `fix`, `docs`, `test`, `ci`).

## Pred oddajo spremembe

Agent mora lint in teste zagnati **sam**, z ukazi iz razdelka *Ukazi* (ne prepušča tega uporabniku ali CI). Pred oddajo vsake spremembe požene lint in teste za del, ki ga je spremenil, in mora dobiti uspešen rezultat:

1. `backend`: `npm run lint`, `npm run typecheck`, `npm test`
2. `frontend`: `npm run lint`, `npm run build`, `npm test`

CI ([.github/workflows/ci-cd.yml](.github/workflows/ci-cd.yml)) ima te faze kot obvezne. Napak ne skrivaj z izklopom pravil ESLint ali z `@ts-ignore`. Če kaj pade, to jasno sporoči. Uporabi skill `preveri`.

## Brez izrecne potrditve uporabnika ne spreminjaj

- `backend/prisma/migrations/`: obstoječih migracij nikoli ne urejaj; nova migracija ali sprememba `schema.prisma` samo s potrditvijo.
- `.github/workflows/`: CI/CD cevovod in deploy na Railway/Vercel.
- Konfiguracije okolja:
  - `.env*` (`backend/.env`, `.env.example`, `.env.test`);
  - `docker-compose.yml`, `docker/`;
  - `backend/src/config.ts`.
- `package.json` odvisnosti in `package-lock.json`: brez dodajanja ali nadgradnje paketov.
- Konfiguracije orodij: `eslint.config.js`, `tsconfig*.json`, `vite.config.ts`, `vitest.config.ts`.
- `docs/adr/`: sprejetih ADR ne urejaj; nadomesti jih z novim ADR.
- Varnostna koda: `src/middleware/auth.ts`, `src/middleware/csrf.ts`, `src/session.ts`, `src/lib/password.ts`.

Nikoli ne spreminjaj zaklenjenih cen postavk zaključenih naročil in ne briši zgodovine cen. Ne dodajaj skrivnosti v repozitorij.

## Hooki, MCP in varnostne omejitve (Claude Code)

Nastavljeno v [.claude/settings.json](.claude/settings.json):

- **Hook `PostToolUse` (`Edit|Write`):** [.claude/hooks/lint.sh](.claude/hooks/lint.sh) po vsakem urejanju `.ts/.tsx` v `backend/` ali `frontend/` zažene `eslint --fix` samo za to datoteko. Preostale napake vrne agentu, ki jih mora popraviti.
- **MCP:** [.mcp.json](.mcp.json) definira Playwright (`@playwright/mcp`, odobren v `enabledMcpjsonServers`). Uporabi ga za preverjanje vmesnika v brskalniku (`browser_navigate`, `browser_snapshot`, `browser_console_messages`); izhod gre v `.playwright-mcp/` (v `.gitignore`). Strežnik ne potrebuje skrivnosti; morebitne nove strežnike z žetoni nastavi prek okoljskih spremenljivk (`${GITHUB_TOKEN}`), nikoli z vrednostjo v datoteki.
- **Prepovedano (`deny`):**
  - branje in urejanje `.env`, `.env.local`, `.env.production`;
  - branje zasebnih ključev (`*.pem`, `*.key`, `id_rsa*`, `id_ed25519*`, `~/.ssh/`, `~/.aws/`);
  - ukazi `rm -rf`, `sudo`, `git push --force`/`-f`, `git reset --hard`, `git clean -f`, `prisma migrate reset`, `docker compose down -v`.
- **Zahteva potrditev (`ask`):**
  - urejanje migracij, `schema.prisma`, `.github/workflows/`, `.env.example`, `.env.test`, `docker-compose.yml`, `docker/`, `package.json` in `package-lock.json`;
  - ukazi `git push`, `npm install`, `prisma migrate`.
- **Dovoljeno brez vprašanja (`allow`):** `npm run lint`, `npm run typecheck`, `npm run build`, `npm test` in `.claude/skills/preveri/preveri.sh`.

Omejitev ne obhajaj z drugimi ukazi (npr. branje `.env` prek `grep` ali `node`). Če jih naloga zahteva, vprašaj uporabnika.
