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
| Testiranje      | Vitest, Supertest                           |
| Razvojno okolje | Docker Compose, npm, Git                    |

## Struktura repozitorija

```text
.
├── AGENTS.md            # navodila za AI agente (konvencije, ukazi, potek dela)
├── CLAUDE.md            # za Claude Code: uvozi AGENTS.md
├── .mcp.json            # MCP strežnik Playwright (brez skrivnosti)
├── .claude/             # skills/ (preveri, pisanje-testov), hooks/, settings.json
├── frontend/            # React + Vite aplikacija
├── backend/             # Express API, cenovno opravilo, Prisma
│   ├── prisma/          # shema, migracije, seed
│   ├── src/
│   └── test/            # Vitest + Supertest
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

## CI/CD cevovod

Cevovod je definiran v [.github/workflows/ci-cd.yml](.github/workflows/ci-cd.yml) in se zažene ob vsakem pull requestu na `main` in ob vsakem pushu na `main`.

| Faza     | Kaj naredi                                                                                                    |
| -------- | ------------------------------------------------------------------------------------------------------------- |
| `lint`   | Z ESLintom preveri kodo backenda in frontenda.                                                                |
| `build`  | Prevede backend (TypeScript) in zgradi frontend (Vite); rezultata shrani kot artefakta.                       |
| `test`   | Ob servisu PostgreSQL zažene teste backenda in frontenda (Vitest) s poročilom o pokritosti kode.              |
| `deploy` | Le ob pushu na `main` in ko `lint`, `build` in `test` uspejo: backend namesti na Railway, frontend na Vercel. |

Faze `lint`, `build` in `test` tečejo vzporedno in so v zaščiti veje `main` nastavljene kot obvezne preverbe, zato pull requesta s padajočim cevovodom ni mogoče združiti.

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
