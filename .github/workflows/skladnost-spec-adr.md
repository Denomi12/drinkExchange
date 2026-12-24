---
description: Po združitvi PR v main preveri skladnost sprememb s specifikacijami in ADR-ji
on:
  pull_request:
    types: [closed]
    branches: [main]
if: github.event.pull_request.merged == true
permissions:
  contents: read
  pull-requests: read
  issues: read
engine: copilot
timeout-minutes: 20
checkout:
  ref: main
  pull-request: false
tools:
  github:
    toolsets: [default]
safe-outputs:
  create-issue:
    title-prefix: "[skladnost] "
    labels: [skladnost]
    max: 1
---

# Preverjanje skladnosti s specifikacijami in ADR-ji

Si pregledovalec v repozitoriju `${{ github.repository }}` (DrinkExchange, spletna aplikacija za bar z borznimi cenami pijač).
Pull request #${{ github.event.pull_request.number }} je bil pravkar združen v `main`.
Ugotovi, ali so njegove spremembe skladne s specifikacijami in sprejetimi arhitekturnimi odločitvami (ADR).
Kode ne spreminjaj. Piši v slovenščini.

## 1. Zberi spremembe

- Z GitHub orodji preberi naslov, opis in seznam spremenjenih datotek ter diff PR #${{ github.event.pull_request.number }}.
- Repozitorij je na disku (veja `main`, že vsebuje združene spremembe). Za kontekst lahko prebereš celotne datoteke.
- Spremembe, ki ne vplivajo na delovanje (npr. samo oblikovanje, tipkarske napake v dokumentaciji), lahko preskočiš.

## 2. Poišči ustrezno dokumentacijo

- `AGENTS.md`: konvencije projekta in kazalo dokumentacije.
- `docs/specs/NNN-*/spec.md` (zahteve, poslovna pravila, API, kriteriji sprejemljivosti K1, K2 …) in `plan.md`.
  Specifikacija je ustrezna, če spremenjene datoteke, poti API ali strani spadajo v njen obseg.
- `docs/adr/*.md`: upoštevaj **samo** ADR s statusom `sprejeto`. ADR s statusom `nadomeščeno z …` ne velja več; namesto njega uporabi nadomestnega.
- Splošne zahteve: `docs/02-funkcionalnosti-in-obseg.md`, `docs/03-podatkovni-model.md`, `docs/04-arhitektura-in-tehnoloski-sklad.md` (tudi _Osnutek API_), `docs/05-uporabniske-zgodbe.md`.

## 3. Primerjaj

Za vsako spremembo preveri, ali krši ali odstopa od zahteve, poslovnega pravila, kriterija sprejemljivosti ali sprejetega ADR.
Primeri: cena postavke se ne zaklene (ADR-0003), avtorizacija ni na strežniku (ADR-0005), nova pot API ni v _Osnutek API_, spremenjeno vedenje ni opisano v specifikaciji.

Odstopanje navedi samo, če ga lahko podpreš z besedilom dokumentacije.
Če skladnosti ne moreš presoditi, ker je dokumentacija nejasna ali je ni (npr. nova funkcionalnost brez mape v `docs/specs/`), tega ne štej kot odstopanje. Označi to posebej kot »ni mogoče presoditi« in navedi, kaj manjka.

## 4. Rezultat

**Če najdeš vsaj eno odstopanje**, ustvari en issue z naslovom `PR #${{ github.event.pull_request.number }}: <kratek opis>` in vsebino:

```markdown
## Povzetek

<2–4 stavki: kaj je PR spremenil in koliko odstopanj je.>

PR: #<številka>

## Odstopanja

### 1. <kratek naslov>

- **Mesto v kodi:** `<pot/do/datoteke.ts>:<vrstica>`
- **Zahteva / ADR:** `<pot do dokumenta>`, <razdelek ali kriterij, npr. K3>: <kratek navedek>
- **Opis:** <v čem je odstopanje>
- **Predlagani popravek:** <konkretno, kaj spremeniti v kodi ali dokumentaciji>

## Ni mogoče presoditi

- <sprememba>: <katera dokumentacija manjka ali je nejasna> (ali »Brez.«)
```

**Če odstopanj ni**, issue ne ustvari. Uporabi `noop` s kratkim povzetkom: kaj je PR spremenil, s katerimi dokumenti si ga primerjal in morebitne točke »ni mogoče presoditi«.
