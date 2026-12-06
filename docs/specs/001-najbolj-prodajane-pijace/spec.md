# 001 – Najbolj prodajane pijače

- **Uporabniška zgodba:** [US-10](../../05-uporabniske-zgodbe.md#us-10--najbolj-prodajane-pijače)
- **Funkcionalnost:** #8 – Pregled najbolj prodajanih pijač ([02 – Funkcionalnosti in obseg](../../02-funkcionalnosti-in-obseg.md))
- **Status:** implementirano

## Zgodba

**Kot** upravitelj **želim** videti razvrstitev pijač po prodani količini v izbranem obdobju, **da** vem, kaj je najbolj priljubljeno.

## Zakaj

Upravitelj danes vidi samo seznam posameznih naročil. Iz njega ne more hitro razbrati, katere pijače se prodajajo največ, koliko prihodka prinesejo in kakšen je njihov delež. Ta podatek potrebuje za odločitve o ponudbi in cenovnih omejitvah (npr. višji `max_price` za najbolj priljubljene pijače).

## Zahteve

### Funkcionalne

1. Upravitelj v razdelku *Upravljanje* odpre zavihek **Najbolj prodajane** (`/upravljanje/prodaja`).
2. Izbere obdobje:
   - **Danes** – od začetka današnjega dne do začetka jutrišnjega (lokalni čas brskalnika);
   - **Zadnjih 7 dni** – danes in 6 dni pred tem;
   - **Poljubno** – datum *od* in datum *do* (oba dneva vključena).
3. Za izbrano obdobje vidi tabelo pijač, razvrščeno po prodani količini (padajoče), s stolpci:
   - zaporedna številka (rang), ime pijače, kategorija;
   - prodana količina;
   - prihodek (vsota `quantity × unit_price`);
   - delež prodaje (delež količine v skupni prodani količini obdobja, v %).
4. Nad tabelo je povzetek: skupna prodana količina in skupni prihodek obdobja.
5. Če v obdobju ni prodaje, je prikazano sporočilo »V izbranem obdobju ni prodaje.«

### Poslovna pravila

- Upoštevana so **samo zaključena naročila** (`COMPLETED`); odprta in preklicana ne.
- Naročilo spada v obdobje po času zaključka `completed_at`, ne po času ustvarjanja.
- Obdobje je polodprto `[from, to)` v UTC.
- Prihodek se izračuna iz zaklenjene cene postavke `unit_price` (ADR-0003), ne iz trenutne cene pijače.
- Prikazane so tudi pijače, ki so danes deaktivirane, če so bile v obdobju prodane.
- Pri enaki količini odloča višji prihodek, nato ime pijače (abecedno).
- Delež se zaokroži na dve decimalki; seštevanje zneskov poteka z decimalnimi števili, ne s `float`.

### Dostop in varnost

- Pregled je na voljo samo upravitelju. Gost dobi **401**, natakar **403**.
- Preverjanje vloge poteka na strežniku; frontend zavihek prikaže samo upravitelju.
- Pregled ničesar ne spreminja (samo `GET`).

### Izven obsega

- Izvoz v CSV (US-14), grafi, primerjava z drugim obdobjem, razčlenitev po natakarjih.

## API

`GET /api/reports/top-drinks?from=<ISO čas>&to=<ISO čas>` – samo upravitelj.

| Parameter | Obvezen | Pravilo |
|---|---|---|
| `from` | da | veljaven datum/čas (ISO 8601) |
| `to` | da | veljaven datum/čas, `to > from` |

Obdobje je lahko dolgo največ 366 dni.

Odgovor `200`:

```json
{
  "from": "2026-12-05T23:00:00.000Z",
  "to": "2026-12-06T23:00:00.000Z",
  "totalQuantity": 7,
  "totalRevenue": "21.50",
  "drinks": [
    {
      "drinkId": "…",
      "name": "Pivo",
      "category": "Pivo",
      "quantity": 4,
      "revenue": "12.40",
      "sharePercent": 57.14
    }
  ]
}
```

Napake: `400` z `{ error, details }` za manjkajoč ali neveljaven `from`/`to`, `to ≤ from` ali predolgo obdobje; `401` brez seje; `403` za natakarja.

## Kriteriji sprejemljivosti

| # | Kriterij |
|---|---|
| K1 | Upravitelj dobi pijače, razvrščene po prodani količini padajoče, s količino, prihodkom in deležem. |
| K2 | Upoštevana so samo zaključena naročila; odprta in preklicana ne vplivajo na količino ali prihodek. |
| K3 | Naročilo se upošteva po `completed_at` v obdobju `[from, to)`: zaključeno točno ob `from` je vključeno, točno ob `to` ne. |
| K4 | Prihodek uporablja zaklenjeno ceno postavke; kasnejša sprememba cene pijače ga ne spremeni. |
| K5 | Odgovor vsebuje skupno količino in skupni prihodek; deleži so zaokroženi na dve decimalki. |
| K6 | Brez prodaje v obdobju je seznam prazen, vsote so `0` in `"0.00"`. |
| K7 | Deaktivirana pijača, prodana v obdobju, je vključena. |
| K8 | Gost dobi 401, natakar 403. |
| K9 | Manjkajoč ali neveljaven `from`/`to`, `to ≤ from` ali obdobje, daljše od 366 dni, vrne 400 z neprazno tabelo `details`. |
| K10 | Frontend ponudi obdobja *Danes*, *Zadnjih 7 dni* in *Poljubno* ter jih pretvori v pravilen `[from, to)`. |
