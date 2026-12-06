# 002 – Filtriranje cenika po kategorijah

- **Uporabniška zgodba:** [US-12](../../05-uporabniske-zgodbe.md#us-12--filtriranje-cenika-po-kategorijah)
- **Funkcionalnost:** #10 – Filtriranje ponudbe po kategorijah ([02 – Funkcionalnosti in obseg](../../02-funkcionalnosti-in-obseg.md))
- **Status:** implementirano

## Zgodba

**Kot** gost **želim** filtrirati pijače po kategoriji, **da** hitreje najdem, kar me zanima.

## Zakaj

Javni cenik prikaže vse aktivne pijače v eni mreži. Ko je pijač veliko, gost na telefonu dolgo išče, npr. samo brezalkoholne pijače ali koktajle. Filter po kategoriji skrajša seznam na tisto, kar ga zanima, in ostane izbran, medtem ko se cene osvežujejo.

## Zahteve

### Funkcionalne

1. Nad mrežo pijač na javnem ceniku (`/`) je vrstica gumbov s kategorijami: najprej **Vse**, nato kategorije aktivnih pijač po abecedi (slovenska razvrstitev).
2. Klik na kategorijo prikaže samo pijače te kategorije; klik na **Vse** prikaže vse aktivne pijače. Filtrira strežnik: cenik pošlje izbrano kategorijo kot parameter `category` v `GET /api/drinks`.
3. Izbrani gumb je označen (slog zavihkov `.tabs button.active`) in ima `aria-pressed="true"`.
4. Izbira je shranjena v URL kot `?kategorija=<ime>` (npr. `/?kategorija=Koktajli`). Ohrani se ob samodejnem osveževanju cenika, ob ponovnem nalaganju strani in ob vrnitvi s strani pijače (gumb *Nazaj*); povezavo s filtrom je mogoče deliti.
5. Če izbrane kategorije med aktivnimi pijačami ni (neznana vrednost v URL ali upravitelj je deaktiviral vse pijače te kategorije), cenik prikaže vse pijače in je označen gumb **Vse**. Ko se kategorija spet pojavi, je spet izbrana (vrednost v URL ostane).
6. Če je aktivna samo ena kategorija ali nobena, se vrstica s filtrom ne prikaže.

### Poslovna pravila

- Kategorije v filtru izhajajo samo iz **aktivnih** pijač; kategorija, ki ima samo deaktivirane pijače, ni prikazana.
- Kategorija se primerja natančno (velike in male črke se razlikujejo). Strežnik kategorijo že ob vnosu obreže (`trim`), enako obreže tudi parameter filtra.
- Filtriranje ne spremeni vrstnega reda pijač: ostane razvrstitev po kategoriji in imenu.
- Filtriran odgovor ima enako obliko in enak izračun spremembe cene kot nefiltriran.
- Filter je samo prikaz; ničesar ne spreminja in ne vpliva na izračun cen.

### Dostop in varnost

- Obe poti sta javni (gost brez prijave), samo `GET`.
- Parameter `category` se validira z Zod (niz, 1–50 znakov po obrezovanju, en sam); poizvedba uporablja Prisma `where`, ne sestavljenega SQL.
- Vrednost iz URL se na frontendu izriše samo kot besedilo (React jo ubeži).

### Izven obsega

- Izbira več kategorij hkrati, iskanje po imenu, filter na strani za naročila natakarja.
- Upravljanje seznama kategorij (kategorija ostane prosto besedilo pri pijači).

## API

### `GET /api/drinks?category=<kategorija>` (razširitev, javno)

| Parameter | Obvezen | Pravilo |
|---|---|---|
| `category` | ne | niz, po obrezovanju 1–50 znakov, podan največ enkrat |

Brez parametra vrne vse aktivne pijače (kot doslej). S parametrom vrne samo aktivne pijače te kategorije, razvrščene po imenu; za kategorijo brez aktivnih pijač vrne `[]`. Oblika elementa je nespremenjena (`PublicDrink`).

Napake: `400` z `{ error, details }` za prazen, predolg ali večkrat podan `category`.

### `GET /api/drinks/categories` (nova, javno)

Vrne različne kategorije aktivnih pijač, razvrščene po slovenski abecedi:

```json
["Brezalkoholne", "Čaji", "Koktajli", "Pivo"]
```

## Kriteriji sprejemljivosti

| # | Kriterij |
|---|---|
| K1 | `GET /api/drinks/categories` vrne vsako kategorijo aktivnih pijač enkrat, po slovenski abecedi (*Brezalkoholne*, *Čaji*, *Koktajli*, *Pivo*). |
| K2 | Kategorija, ki ima samo deaktivirane pijače, ni v `/categories`; deaktivirana pijača ni v filtriranem `/drinks`. |
| K3 | `GET /api/drinks?category=X` vrne samo aktivne pijače kategorije X po imenu, z enakim DTO kot brez filtra; brez parametra vrne vse aktivne pijače. |
| K4 | Neznana kategorija ali kategorija z drugačnimi velikimi črkami vrne `200` in `[]`; vrednost se pred primerjavo obreže. |
| K5 | Prazen, predolg (> 50 znakov) ali večkrat podan `category` vrne `400` z neprazno tabelo `details`. |
| K6 | Obe poti delujeta brez prijave. |
| K7 | Frontend: izbira je v URL (`?kategorija=`), pošlje se kot `category` in ostane izbrana po samodejnem osveževanju in ponovnem nalaganju strani. |
| K8 | Frontend: neznana kategorija v URL ali kategorija brez aktivnih pijač pomeni **Vse** (zahteva brez `category`, označen gumb *Vse*). |
| K9 | Frontend: pri eni ali nobeni aktivni kategoriji filter ni prikazan. |
