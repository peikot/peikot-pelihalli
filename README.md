# Pelihalli

Vuoreksen Peikkojen minipelit. Jokainen peli on yksi HTML-tiedosto, ja kuka tahansa voi ehdottaa omaansa.

Pelit: https://peikot.github.io/peikot-pelihalli/

## Oman pelin tekeminen

1. Kopioi [malli.html](malli.html) pohjaksi ja tee siitä oma pelisi. Jos teet pelin tekoälyllä, anna sille koko
   malli.html ja kerro, millaisen pelin haluat: säännöt ovat tiedoston alussa.
2. Kokeile: avaa [pelisivu](https://peikot.github.io/peikot-pelihalli/) ja valitse **Kokeile omaa peliä**. Tiedosto ajetaan
   vain omassa selaimessasi, se ei lähde minnekään.
3. Ehdota peliä (ks. alla).

### Mitä pelin pitää täyttää

- **Yksi tiedosto.** Tyylit, koodi, kuvat ja äänet ovat kaikki samassa HTML-tiedostossa (kuvat `data:`-osoitteina tai
  piirrettynä koodilla). Koko enintään noin 300 kt.
- **Ei verkkoa.** Peli ajetaan suljetussa kehyksessä: se ei voi hakea mitään verkosta, ei lukea eikä tallentaa mitään
  laitteelle eikä avata linkkejä. Ulkoiset kirjastot, fontit ja kuvat eivät siis lataudu. Peli ei saa muutenkaan
  ottaa yhteyttä minnekään.
- **Ei kysy mitään.** Peli ei pyydä pelaajalta nimeä, tunnuksia eikä muita tietoja.
- **Luettavaa koodia.** Jokainen peli luetaan läpi ennen hyväksymistä, joten ei pakattua eikä sekoitettua koodia.
- **Toimii puhelimella.** Ohjaus napautuksella (`pointerdown`), ja peli täyttää koko kehyksen, oli se pysty tai vaaka.
  Näppäimistö on mukava lisä.
- **Tulos on kokonaisluku**, ja isompi on parempi.
- **Sopii kaikille.** Ei mainoksia, ei toisten tekijänoikeuden alaista aineistoa.

### Pelin ja sivun välinen yhteys

Peli ja sivu puhuvat `postMessage`-viesteillä, joissa on aina `peikkopeli: 1`.

Peli lähettää sivulle (`parent.postMessage(viesti, '*')`):

| Viesti | Milloin |
| --- | --- |
| `{ peikkopeli: 1, tyyppi: 'valmis' }` | kerran, kun peli on latautunut |
| `{ peikkopeli: 1, tyyppi: 'pisteet', n: 0 }` | kierros alkaa |
| `{ peikkopeli: 1, tyyppi: 'pisteet', n: 7 }` | tulos muuttui kesken kierroksen |
| `{ peikkopeli: 1, tyyppi: 'loppu', n: 7 }` | kierros päättyi |

Sivu vastaa `valmis`-viestiin:

```js
{ peikkopeli: 1, tyyppi: 'peikko',
  kuvat: { perus: '<svg…>', harmi: '<svg…>', tuuletus: '<svg…>' },   // pelaajan peikko kolmessa asennossa
  ennatys: 12 }                                                      // pelaajan oma ennätys tässä pelissä
```

Peikon kuvat ovat SVG-merkkijonoja, koko 348 x 280, jalat 95 % korkeudella. `harmi` sopii epäonnistumiseen ja
`tuuletus` uuteen ennätykseen. Peli ei saa tietää pelaajan nimeä.

Sivu näyttää itse ennätyslistan, lopputuloksen, ohjetekstin ja koko ruudun napin, joten pelin ei tarvitse piirtää niitä.
Vasen yläkulma ja vasen alakulma kannattaa jättää vapaaksi: niissä ovat sivun ennätyslaatta ja koko ruudun nappi.

## Pelin ehdottaminen

Peliin kuuluu kolme asiaa: tiedosto `pelit/<tunnus>.html`, kuva `pelit/<tunnus>.png` ja rivi tiedostossa
[pelit.json](pelit.json). Kuva näkyy pelilistassa: vaakakuva suhteessa 16:9 (esimerkiksi 480 x 270), vaikkapa
kuvakaappaus pelistä. Ilman kuvaa pelin kohdalla on tyhjä pohja.

```json
{ "id": "tunnus", "nimi": "Pelin nimi", "tekija": "Etunimi", "ohje": "Napauta ja hyppää esteiden yli.", "katto": 9999 }
```

| Kenttä | Sisältö |
| --- | --- |
| `id` | tunnus, sama kuin tiedoston nimi: pienet kirjaimet a-z, numerot ja väliviiva, enintään 24 merkkiä |
| `nimi` | pelin nimi, enintään 40 merkkiä |
| `tekija` | tekijän etunimi tai nimimerkki, saa olla tyhjä |
| `ohje` | yksi lause, joka näkyy ennen peliä, enintään 80 merkkiä |
| `katto` | suurin tulos, jonka pelissä voi järkevästi saada; sitä isompia ei kirjata |

Tee näistä pull request. Helpoiten se käy GitHubin sivulla: avaa kansio `pelit`, valitse **Add file → Upload files** ja
seuraa ohjeita. Jos sinulla ei ole GitHub-tunnusta, lähetä pelitiedosto seuralle
([yhteystiedot](https://vuoreksenpeikot.fi)).

Muutos olemassa olevaan peliin tehdään samoin: muuta tiedostoa `pelit/<tunnus>.html` ja tee siitä pull request.

Peli luetaan läpi ja kokeillaan puhelimella ennen hyväksymistä.

## Lisenssi

Pelien ja sivun koodi: [MIT](LICENSE). Peikkohahmot (kansio `peikko` ja sivun peleille antamat kuvat) ovat Vuoreksen
Peikot ry:n, eikä MIT-lisenssi koske niitä.
