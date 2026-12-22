# DrinkExchange – borza pijač

[![CI/CD](https://github.com/Denomi12/drinkExchange/actions/workflows/ci-cd.yml/badge.svg?branch=main)](https://github.com/Denomi12/drinkExchange/actions/workflows/ci-cd.yml)

**Nameščena aplikacija:** [https://drink-exchange-pi.vercel.app/](https://drink-exchange-pi.vercel.app/)

DrinkExchange je spletna aplikacija za bar, v katerem se cene pijač spreminjajo glede na povpraševanje, podobno kot borzni tečaji. Gostje na javnem ceniku spremljajo trenutne cene, trend in zgodovino cen, natakarji evidentirajo naročila po trenutno veljavni (zaklenjeni) ceni, upravitelj pa določa ponudbo in dovoljeni cenovni razpon. Cena pijače se zviša takoj ob vsakem zaključenem naročilu, brez prodaje pa se postopoma ohlaja nazaj proti osnovni ceni in počasi pod njo, vedno znotraj dovoljenega razpona.

## Tehnologije

| Del             | Tehnologije                                 |
| --------------- | ------------------------------------------- |
| Frontend        | React, Vite, TypeScript, Recharts           |
| Backend         | Node.js, Express, TypeScript, node-cron     |
| Podatkovna baza | PostgreSQL, Prisma ORM                      |
| Avtentikacija   | express-session (strežniške seje), Argon2id |
| Testiranje      | Vitest, Supertest, Playwright (E2E)         |
| Razvojno okolje | Docker Compose, npm, Git                    |

## Struktura repozitorija

```text
.
├── AGENTS.md            # navodila za AI agente (konvencije, ukazi, potek dela)
├── CLAUDE.md            # za Claude Code: uvozi AGENTS.md
├── .mcp.json            # MCP strežnika Playwright in DrinkExchange (brez skrivnosti)
├── .claude/             # skills/ (preveri, pisanje-testov), hooks/, settings.json
├── frontend/            # React + Vite aplikacija
├── backend/             # Express API, cenovno opravilo, Prisma
│   ├── prisma/          # shema, migracije, seed
│   ├── src/
│   └── test/            # Vitest + Supertest
├── e2e/                 # E2E testi (Playwright): glavni uporabniški tokovi v brskalniku
├── mcp-server/          # MCP strežnik za agente (kliče REST API backenda)
├── docker/              # inicializacija baze
├── docker-compose.yml   # PostgreSQL za lokalni razvoj
└── docs/
    ├── *.md             # projektna dokumentacija
    ├── wireframes/      # slike wireframov
    ├── adr/             # arhitekturne odločitve
    └── specs/           # specifikacije funkcionalnosti (spec.md, plan.md, tasks.md)
```

## Lokalni zagon

### Predpogoji

- Node.js 20.19+ (preizkušeno z Node 26) in npm
- Docker z Docker Compose

### 1. Podatkovna baza

```bash
docker compose up -d
```

PostgreSQL teče na `localhost:5434` (drug port nastaviš z `DB_PORT=5440 docker compose up -d` in ustrezno popraviš `DATABASE_URL`). Ob prvem zagonu se ustvarita bazi `drinkexchange` in `drinkexchange_test`.

### 2. Backend (http://localhost:3000)

```bash
cd backend
cp .env.example .env      # po želji nastavi SESSION_SECRET
npm install
npx prisma migrate dev    # ustvari tabele
npm run seed              # vzorčne pijače
npm run create-manager -- --email upravitelj@bar.si --name "Upravitelj" --password "upravitelj123"
npm run dev
```

### 3. Frontend (http://localhost:5173)

```bash
cd frontend
npm install
npm run dev
```

Cena pijače se zviša takoj ob zaključku naročila, med prodajami pa jo opravilo vsakih 5 sekund ohlaja nazaj proti osnovni ceni. Za ročni zagon ohlajanja zaženi `npm run pricing`.

Prijava zaposlenih je na `/prijava`. Prvega upravitelja ustvari skript `create-manager` (javne registracije ni); upravitelj nato v aplikaciji doda natakarje.

Vite preusmeri zahteve na `/api` na backend (`http://localhost:3000`, spremeniš z `API_URL`).

### Testi in preverjanje kode

```bash
cd backend
npm test          # uporablja bazo drinkexchange_test (.env.test)
npm run lint
npm run typecheck
cd ../frontend && npm run lint && npm run build
```

### E2E testi (Playwright)

V mapi [e2e/](e2e/) je 5 testov, ki v brskalniku preverijo glavne tokove: gost filtrira cenik in odpre pijačo, natakar sestavi naročilo z zaklenjenimi cenami, zaključek naročila dvigne ceno, upravitelj doda in deaktivira pijačo, upravitelj ustvari natakarja in prodajo najde med naročili in v poročilu.

```bash
docker compose up -d
cd e2e
npm install
npx playwright install chromium
npm test
npm run report
```

Testi uporabljajo bazo `drinkexchange_test` (drugo nastaviš z `E2E_DATABASE_URL`), zato jih ne poganjaj hkrati z `npm test` v backendu. `globalSetup` napolni pijače (seed) ter ustvari upravitelja in natakarja, pred vsakim testom pa se baza vrne v to začetno stanje.

## CI/CD cevovod

Cevovod je definiran v [.github/workflows/ci-cd.yml](.github/workflows/ci-cd.yml) in se zažene ob vsakem pull requestu na `main` in ob vsakem pushu na `main`.

| Faza     | Kaj naredi                                                                                                                                                                                                                                                                                               |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lint`   | Z ESLintom preveri kodo backenda in frontenda.                                                                                                                                                                                                                                                           |
| `build`  | Prevede backend (TypeScript) in zgradi frontend (Vite); rezultata shrani kot artefakta.                                                                                                                                                                                                                  |
| `test`   | Ob servisu PostgreSQL zažene teste backenda in frontenda (Vitest) s poročilom o pokritosti kode.                                                                                                                                                                                                         |
| `e2e`    | Ob servisu PostgreSQL zažene E2E teste (Playwright, Chromium). Ob padcu naloži videoposnetke padlih testov kot artefakt `e2e-videos` in na PR doda komentar s povezavo nanj. |
| `megalinter` | Le ob pull requestu v `main`. MegaLinter ([.mega-linter.yml](.mega-linter.yml)) pregleda samo spremenjene datoteke: ESLint (backend in frontend, skupna pravila v [eslint-quality.mjs](eslint-quality.mjs), vključno s preverjanji za bližnjice agentov: prazen catch, nedokončana implementacija, `test.only`/`test.skip`), jscpd za podvojeno kodo (prag 3 %, [.jscpd.json](.jscpd.json)), Semgrep z varnostnimi pravili ter Trivy za ranljivosti v odvisnostih ([trivy.yaml](trivy.yaml)). Rezultate doda kot komentar k PR in jih naloži kot artefakt `megalinter-reports`. |
| `deploy` | Le ob pushu na `main` in ko `lint`, `build`, `test` in `e2e` uspejo: backend namesti na Railway, frontend na Vercel.                                                                                                                                                                                     |

Faze `lint`, `build`, `test` in `e2e` tečejo vzporedno; `lint`, `build`, `test` in `MegaLinter` so v zaščiti veje `main` nastavljene kot obvezne preverbe, zato pull requesta s padajočim cevovodom ni mogoče združiti.

## Agentno programiranje

### Orodje

Projekt je pripravljen za **[Claude Code](https://claude.com/claude-code)** (Anthropic), uporabljen z modelom **Claude Opus 5.5**. Navodila so v `AGENTS.md`, zato jih lahko uporabijo tudi drugi agenti, ki to datoteko berejo.

### Zagon na projektu

```bash
# 1. Namestitev (enkrat; potrebuje Node.js 18+)
npm install -g @anthropic-ai/claude-code

# 2. Pripravi okolje, kot je opisano v »Lokalni zagon« (baza, npm install, .env)
docker compose up -d

# 3. Zagon v korenu repozitorija
cd drinkExchange
claude
```

Claude Code lahko zaženemo tudi kot razširitev za VS Code ali JetBrains; vedno ga odpremo v korenu repozitorija, da prebere `CLAUDE.md` in `.claude/`.

- Ob prvem zagonu agent ponudi odobritev MCP strežnika Playwright iz `.mcp.json` (v `.claude/settings.json` je že odobren).
- Strežnik `drinkexchange` iz `.mcp.json` pred zagonom potrebuje okoljski spremenljivki `DRINKEXCHANGE_AGENT_EMAIL` in `DRINKEXCHANGE_AGENT_PASSWORD` (glej [mcp-server/README.md](mcp-server/README.md#zagon)).
- Model izberemo z `/model`, skille zaženemo z `/preveri` in `/pisanje-testov` (agent jih uporabi tudi sam, ko naloga ustreza opisu).
- Nova funkcionalnost gre po specifikacijskem toku: `spec.md` → `plan.md` (pregleda človek) → `tasks.md` → implementacija s testi → `preveri.sh` → PR. Vzorec je [docs/specs/001-najbolj-prodajane-pijace/](docs/specs/001-najbolj-prodajane-pijace/).

### Datoteke za agenta

| Datoteka / mapa                                                  | Kaj vsebuje                                                                                                                                                                   |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [AGENTS.md](AGENTS.md)                                           | Glavna navodila: ukazi, struktura, kje je dokumentacija, konvencije kodiranja, specifikacijski tok, kaj se ne sme spreminjati brez potrditve.                                 |
| [CLAUDE.md](CLAUDE.md)                                           | Vstopna točka za Claude Code; z `@AGENTS.md` uvozi skupna navodila.                                                                                                           |
| [.claude/settings.json](.claude/settings.json)                   | Dovoljenja (`allow`/`ask`/`deny` za ukaze in datoteke), odobren MCP strežnik in hook `PostToolUse`.                                                                           |
| [.claude/hooks/lint.sh](.claude/hooks/lint.sh)                   | Po vsakem urejanju `.ts`/`.tsx` zažene `eslint --fix` za to datoteko in agentu vrne preostale napake.                                                                         |
| [.claude/skills/preveri/](.claude/skills/preveri/)               | Skill `preveri` in skript `preveri.sh`: lint, typecheck, build in testi kot v CI, z navodili za pogoste napake.                                                               |
| [.claude/skills/pisanje-testov/](.claude/skills/pisanje-testov/) | Skill `pisanje-testov`: konvencije backend (Vitest + Supertest) in frontend testov, primer in pasti.                                                                          |
| [.mcp.json](.mcp.json)                                           | MCP strežnik Playwright za preverjanje vmesnika v brskalniku (izhod v `.playwright-mcp/`, ni v gitu) in MCP strežnik `drinkexchange` (poverilnice iz okoljskih spremenljivk). |
| [mcp-server/](mcp-server/)                                       | Lasten MCP strežnik: 3 orodja (cenik, zgodovina cen, naročilo) in vir s podatkovnim modelom; zagon in primer v [mcp-server/README.md](mcp-server/README.md).                  |
| [docs/specs/](docs/specs/)                                       | Specifikacije funkcionalnosti (`spec.md`, `plan.md`, `tasks.md`).                                                                                                             |
| [docs/adr/](docs/adr/)                                           | Arhitekturne odločitve; agent upošteva samo ADR s statusom »sprejeto«.                                                                                                        |

## Dokumentacija

- [01 – Zasnova rešitve](docs/01-zasnova-resitve.md)
- [02 – Funkcionalnosti in obseg](docs/02-funkcionalnosti-in-obseg.md)
- [03 – Podatkovni model](docs/03-podatkovni-model.md)
- [04 – Arhitektura in tehnološki sklad](docs/04-arhitektura-in-tehnoloski-sklad.md)
- [05 – Uporabniške zgodbe](docs/05-uporabniske-zgodbe.md)
- [06 – Wireframes](docs/06-wireframes.md)
- [07 – Pregled projekta](docs/07-pregled-projekta.md)

### Specifikacije funkcionalnosti

Vsaka nova funkcionalnost dobi mapo `docs/specs/NNN-<ime>/` s `spec.md` (kaj in zakaj), `plan.md` (tehnični načrt) in `tasks.md` (naloge).

### Arhitekturne odločitve (ADR)

Odločitve so zapisane po predlogi [MADR](https://adr.github.io/madr/) ([predloga](docs/adr/adr-template.md)). Nova pomembna odločitev dobi nov ADR; če se sprejeta odločitev spremeni, nov ADR v glavi navede, katerega nadomešča, staremu pa se status spremeni v »nadomeščeno«.

| #                                                                          | Odločitev                                                         | Status             |
| -------------------------------------------------------------------------- | ----------------------------------------------------------------- | ------------------ |
| [0001](docs/adr/0001-locen-react-frontend-in-rest-api.md)                  | Ločen React frontend in REST API na strežniku                     | sprejeto           |
| [0002](docs/adr/0002-relacijska-baza-postgresql.md)                        | Relacijska podatkovna baza PostgreSQL s Prisma ORM                | sprejeto           |
| [0003](docs/adr/0003-zaklenjena-cena-postavke.md)                          | Zaklepanje cene na postavki naročila                              | sprejeto           |
| [0004](docs/adr/0004-strezniski-izracun-cen-s-periodicnim-opravilom.md)    | Strežniški izračun cen s periodičnim opravilom na 30 minut        | nadomeščeno z 0008 |
| [0005](docs/adr/0005-seje-v-piskotkih-in-rbac.md)                          | Strežniške seje v piškotkih in preverjanje vlog na strežniku      | sprejeto           |
| [0006](docs/adr/0006-ena-instanca-backenda-v-mvp.md)                       | Ena instanca backenda z vgrajenim cenovnim opravilom v MVP        | sprejeto           |
| [0007](docs/adr/0007-periodicno-osvezevanje-cenika.md)                     | Periodično osveževanje javnega cenika namesto sprotnih povezav    | sprejeto           |
| [0008](docs/adr/0008-kratka-obdobja-in-zvezno-cenovno-pravilo.md)          | 30-sekundna obdobja in zvezno cenovno pravilo s padajočim donosom | nadomeščeno z 0009 |
| [0009](docs/adr/0009-takojsen-dvig-ob-prodaji-in-eksponentno-ohlajanje.md) | Takojšen dvig cene ob prodaji in eksponentno ohlajanje            | sprejeto           |
