/* Pelihalli (#pelihalli, #pelihalli/<peli>): jäsenten tekemät minipelit omalla peikolla ja ennätyslistat.

   Pelit ovat julkisessa repossa (config.json pelihalli.osoite): pelit.json on lista ja pelit/<id>.html yksi peli.
   Pelitiedosto on vierasta koodia, joten se ajetaan suljetussa kehyksessä (kehys):
   - sandbox="allow-scripts" ilman allow-same-origin: ei pääsyä tähän sivuun, kirjautumiseen eikä laitteen muistiin
   - srcdoc ja sivun lisäämä CSP: ei hakuja verkosta (fetch, kuvat, skriptit, websocket, lomakkeet)
   - toinen lataus tarkoittaa, että peli siirsi kehyksen muualle: kehys puretaan
   Eristys suojaa sivun, tunnuksen ja laitteen. Se EI estä peliä lähettämästä ulos sitä, mitä pelillä itsellään on
   (peikon kuvat, oma ennätys, kehykseen kirjoitettu teksti): WebRTC ohittaa CSP:n, ja peli voi ohjata oman kehyksensä
   muualle (kokeiltu Chromella 17.12.2026). Siksi jokainen peli luetaan ennen hyväksymistä, eikä peli saa nimeä eikä tunnistetta.
   Peli ja sivu puhuvat viesteillä { peikkopeli: 1, tyyppi, ... }:
     peli → sivu   valmis | pisteet (n, kierros alkaa nollasta) | loppu (n)
     sivu → peli   peikko { kuvat: { perus, harmi, tuuletus } SVG-merkkijonoina, ennatys }
   Peli ei saa pelaajan nimeä eikä tunnistetta. Tulos kelpaa vain kokonaislukuna pelin katon alla (kelpaaTulos).

   - Puhtaat funktiot (kelpaaPeli, kelpaaTulos, srcdoc, jarjesta, top3, oma, kirjaa): test/pelihalli.test.mjs.
   - luettelo() on pelilista, nakyma() pelinäkymä: kehys, kolmen parhaan laatta, kortti ja koko ruutu.
   omat.js antaa pelaajan, peikon kuvat, ennätykset (hontsyt/pelihalli) ja kirjauksen. */
(function (juuri) {
  'use strict';

  var KATTO_MAX = 999999;   // sama katto kuin säännöissä
  var CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; form-action 'none'; base-uri 'none'";

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }

  // ── Pelilistan rivi (pelit.json): tunnus menee osoitteeseen ja kannan avaimeksi, joten muoto tarkistetaan ──
  function teksti(s, max) { return typeof s === 'string' ? s.slice(0, max) : ''; }
  function kelpaaPeli(p) {
    if (!p || typeof p.id !== 'string' || !/^[a-z0-9-]{1,24}$/.test(p.id) || !teksti(p.nimi, 40)) { return null; }
    var katto = Math.floor(+p.katto);
    return { id: p.id, nimi: teksti(p.nimi, 40), tekija: teksti(p.tekija, 40), ohje: teksti(p.ohje, 80),
      katto: katto >= 1 && katto <= KATTO_MAX ? katto : KATTO_MAX };
  }
  function kelpaaTulos(n, katto) { return typeof n === 'number' && n % 1 === 0 && n >= 0 && n <= Math.min(katto || KATTO_MAX, KATTO_MAX); }

  // CSP ensimmäiseksi; pelin oma doctype pois, ettei niitä ole kaksi
  function srcdoc(lahde) {
    return '<!doctype html><meta http-equiv="Content-Security-Policy" content="' + CSP + '">' + String(lahde).replace(/^\s*<!doctype[^>]*>/i, '');
  }

  // ── Ennätykset: [{ id, nimi, paras, ts }], yksi rivi pelaajaa kohden ──
  function jarjesta(lista) { return lista.slice().sort(function (a, b) { return b.paras - a.paras || a.ts - b.ts; }); }
  function top3(lista) { return jarjesta(lista).slice(0, 3); }
  function oma(lista, id) { return lista.filter(function (r) { return r.id === id; })[0] || null; }
  // Palauttaa uuden listan; oma ennätys vain paranee (tasatulos ei)
  function kirjaa(lista, id, nimi, tulos, ts) {
    var o = oma(lista, id);
    if (tulos <= 0 || (o && o.paras >= tulos)) { return lista; }
    return lista.filter(function (r) { return r !== o; }).concat({ id: id, nimi: nimi, paras: tulos, ts: ts });
  }
  function rivi(r, nr, omaId, luokka) {
    return '<li class="' + (r.id === omaId ? 'oma ' : '') + (luokka || '') + '"><i>' + nr + '</i><span>' + esc(r.nimi) + '</span><b>' + (+r.paras || 0) + '</b></li>';
  }
  // Kolme parasta ja oma rivi erikseen, jos se ei ole kolmen joukossa
  function rivit(lista, omaId) {
    var top = top3(lista), o = omaId && oma(lista, omaId);
    return top.map(function (r, n) { return rivi(r, n + 1, omaId); }).join('') + (o && top.indexOf(o) < 0 ? rivi(o, '', omaId, 'ph-omarivi') : '');
  }

  // ── Pelilista kuvalaattoina. listaOf(peliId) palauttaa pelin ennätykset, osoite on pelirepon juuri. ──
  // Pelin kuva on pelit/<id>.png; jos sitä ei ole, laatassa on tyhjä vaalea pohja.
  function laatta(p, osoite, lista) {
    return '<a class="ph-peli" href="#pelihalli/' + p.id + '"><img class="ph-kuva" src="' + esc(osoite + 'pelit/' + p.id + '.png') + '" alt="" loading="lazy">' +
      '<span class="ph-nimi">' + esc(p.nimi) + '</span>' + (p.tekija ? '<span class="ph-tekija">Tekijä: ' + esc(p.tekija) + '</span>' : '') +
      (lista ? '<ol class="ph-lista">' + lista + '</ol>' : '') + '</a>';
  }
  function luettelo(pelit, listaOf, omaId, osoite) {
    return '<div class="omat-head"><a class="takaisin" href="#">‹ Höntsyt</a></div><h2 class="omat-otsikko">Pelihalli</h2>' +
      (pelit.length ? '<div class="ph-pelit">' + pelit.map(function (p) { return laatta(p, osoite, rivit(listaOf(p.id), omaId)); }).join('') + '</div>'
        : '<p class="muted">Pelejä ei saatu haettua.</p>');
  }

  // ── Kehys: pelitiedosto suljettuun kehykseen ──
  // a = { nimi, katto, kuvat, ennatys(), pisteet(n), loppu(n) }
  function kehys(lava, lahde, a) {
    var f = document.createElement('iframe'), lataukset = 0;
    f.setAttribute('sandbox', 'allow-scripts');
    f.setAttribute('title', a.nimi);
    f.srcdoc = srcdoc(lahde);
    f.addEventListener('load', function () { if (++lataukset > 1) { sulje(); } else { f.focus(); } });

    function viesti(e) {
      var d = e.data;
      if (e.source !== f.contentWindow || !d || d.peikkopeli !== 1) { return; }
      if (d.tyyppi === 'valmis') {
        f.contentWindow.postMessage({ peikkopeli: 1, tyyppi: 'peikko', kuvat: a.kuvat, ennatys: a.ennatys() }, '*');   // '*': kehyksellä ei ole originia
        return;
      }
      if (!kelpaaTulos(d.n, a.katto)) { return; }
      if (d.tyyppi === 'pisteet') { a.pisteet(d.n); }
      if (d.tyyppi === 'loppu') { a.loppu(d.n); }
    }
    function sulje() { window.removeEventListener('message', viesti); f.remove(); }

    window.addEventListener('message', viesti);
    lava.insertBefore(f, lava.firstChild);
    return { sulje: sulje };
  }

  var KOKO_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    '<path class="off" d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/><path class="on" d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/></svg>';

  // ── Pelinäkymä ──
  // a = { peli, lahde, pelaaja: { id, nimi, kuvat } | null, lista, kirjaa(n) }.
  // Ilman pelaajaa näkymä näyttää vain ennätykset ja kehotteen omaan peikkoon (#omat): peliä ei ladata.
  function nakyma(el, a) {
    var peli = a.peli, P = a.pelaaja, lista = a.lista || [], tulos = null, kesken = false, k = null, korttiNyt = null;
    el.innerHTML = '<div class="omat-head"><a class="takaisin" href="#pelihalli">‹ Pelihalli</a></div>' +
      '<h2 class="omat-otsikko ph-otsikko">' + esc(peli.nimi) + '</h2>' +
      '<div class="ph-lava"' + (P ? ' role="group" aria-label="' + esc(peli.nimi + ': ' + peli.ohje) + '"' : '') + '>' +
      '<div class="ph-top" hidden aria-hidden="true"></div>' +
      (P ? '<button type="button" class="ph-koko" aria-label="Koko ruutu" title="Koko ruutu" aria-pressed="false">' + KOKO_SVG + '</button>' : '') +
      '<div class="ph-kortti" aria-live="polite"></div></div>';
    var lava = el.querySelector('.ph-lava'), laatta = el.querySelector('.ph-top'), kortti = el.querySelector('.ph-kortti'), koko = el.querySelector('.ph-koko');
    var omaId = P && P.id;

    function ennatykset() {
      return '<b class="ph-ots">Ennätykset</b>' + (lista.length ? '<ol>' + rivit(lista, omaId) + '</ol>' : '<p class="ph-tyhja">Ei vielä ennätyksiä.</p>');
    }
    function parasOma() { var o = omaId && oma(lista, omaId); return o ? o.paras : 0; }
    function naytaKortti() {
      var h = '';
      if (!P) { h = ennatykset() + '<a class="ph-linkki" href="#omat">Pelaa omalla peikolla ›</a>'; }
      else if (!a.lahde) { h = '<p class="ph-ohje">Peliä ei saatu haettua.</p>'; }
      else {
        if (tulos) {
          h = '<p class="ph-tulos"><b>' + tulos.n + '</b>' + (tulos.uusi ? '<span class="uusi">Uusi oma ennätys</span>' :
            tulos.vanha ? '<span>Oma ennätys ' + tulos.vanha + '</span>' : '') + '</p>';
        }
        h += ennatykset() + '<p class="ph-ohje">' + esc(tulos ? 'Napauta ja yritä uudestaan.' : peli.ohje) + '</p>';
      }
      if (h !== korttiNyt) { kortti.innerHTML = korttiNyt = h; }   // sama sisältö ei laukaise ruudunlukijaa uudelleen
      kortti.hidden = false; laatta.hidden = true;
    }
    // Kierroksen ajan kortin tilalla pieni laatta: oma tulos nousee listalla sitä mukaa kuin pisteitä tulee
    function pisteet(n) {
      kesken = true; kortti.hidden = true;
      laatta.innerHTML = '<b>Ennätykset</b><ol>' + rivit(kirjaa(lista, P.id, P.nimi, n, Date.now()), omaId) + '</ol>';
      laatta.hidden = false;
    }
    function loppu(n) {
      var vanha = parasOma();
      kesken = false; tulos = { n: n, uusi: n > vanha, vanha: vanha };
      lista = kirjaa(lista, P.id, P.nimi, n, Date.now());
      naytaKortti();
      if (tulos.uusi) { a.kirjaa(n); }
    }

    if (P && a.lahde) {
      koko.addEventListener('click', function () {
        var on = !lava.classList.contains('koko');
        lava.classList.toggle('koko', on); koko.setAttribute('aria-pressed', on);
      });
      k = kehys(lava, a.lahde, { nimi: peli.nimi, katto: peli.katto, kuvat: P.kuvat, ennatys: parasOma, pisteet: pisteet, loppu: loppu });
    }
    naytaKortti();

    return {
      kesken: function () { return kesken; },
      // Uusi luettu lista: oma juuri pelattu tulos pysyy, vaikka kanta ei olisi vielä ehtinyt mukaan
      lista: function (l) {
        var o = omaId && oma(lista, omaId);
        lista = o ? kirjaa(l, o.id, o.nimi, o.paras, o.ts) : l;
        if (!kesken) { naytaKortti(); }
      },
      sulje: function () { if (k) { k.sulje(); } }
    };
  }

  var api = { kelpaaPeli: kelpaaPeli, kelpaaTulos: kelpaaTulos, srcdoc: srcdoc, jarjesta: jarjesta, top3: top3, oma: oma, kirjaa: kirjaa,
    rivit: rivit, laatta: laatta, luettelo: luettelo, kehys: kehys, nakyma: nakyma, KATTO_MAX: KATTO_MAX };
  juuri.Pelihalli = api;
  if (typeof module === 'object' && module.exports) { module.exports = api; }
})(typeof window !== 'undefined' ? window : globalThis);
