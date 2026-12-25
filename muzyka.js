// Spokojny jazz w tle mapy. Utwory: Kevin MacLeod (incompetech.com), licencja CC BY 3.0, pliki z Wikimedia Commons.
(function () {
  'use strict';
  const B = 'https://upload.wikimedia.org/wikipedia/commons/', U = [
    ['Smooth Lovin', '9/99', 1700077], ['Jazz Brunch', '9/9b', 1700074], ['Crinoline Dreams', 'a/ae', 1700073], ['Apero Hour', '9/94', 1700070], ['Bossa Antigua', '6/60', 1700069],
    ['Backbay Lounge', 'e/e2', 1700068], ['Lobby Time', 'e/e9', 1600054], ['In Your Arms', '3/38', 1500042], ['Ultralounge', '8/8d', 1500017], ['George Street Shuffle', 'd/df', 1300035],
    ['Local Forecast - Slower', '0/04', 1300011], ['Local Forecast - Elevator', '9/9f', 1300012], ['Sidewalk Shade - slower', 'e/e8', 1200104], ['Cool Vibes', '6/68', 1100863], ['Airport Lounge', '0/05', 1100806],
    ['Deuces', '7/77', 1700075], ['I Knew a Guy', '2/27', 1100199], ['Just As Soon', '7/73', 1100185], ['Long Stroll', '9/9f', 1100174], ['Night on the Docks - Sax', '7/7c', 1100137],
    ['Night on the Docks - Piano', 'd/d7', 1100135], ['Shades of Spring', '1/13', 1100080], ['Walking Along', 'c/c8', 1100020], ['No Good Layabout', '5/56', 1100131]];
  const adres = (u) => B + u[1] + '/' + u[0].replace(/ /g, '_') + '_%28ISRC_USUAN' + u[2] + '%29.mp3';
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem('mapa-' + k); localStorage.setItem('mapa-' + k, v); } catch (e) { /* bez pamięci */ } return null; };
  let a = null, gra = false, czeka = false, kol = [], teraz = null, bledy = 0, glos = Math.min(1, Math.max(.05, parseFloat(ls('glos')) || .35));
  const zm = () => { if (M.zmiana) M.zmiana(); };
  // wszystkie utwory w losowej kolejności, dopiero potem nowe losowanie; bez tego samego dwa razy z rzędu
  function wez() { if (!kol.length) { kol = U.slice(); for (let i = kol.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [kol[i], kol[j]] = [kol[j], kol[i]]; } if (kol[0] === teraz) kol.push(kol.shift()); } return kol.shift(); }
  function utworz() {
    a = new Audio(); a.preload = 'auto'; a.volume = glos;
    a.addEventListener('ended', dalej); a.addEventListener('playing', () => { bledy = 0; czeka = false; zm(); });
    a.addEventListener('error', () => { if (gra) setTimeout(() => { if (gra) dalej(); }, Math.min(60000, 2000 * ++bledy)); });
  }
  function odtworz() { const p = a.play(); if (p && p.catch) p.catch(e => { if (e && e.name === 'NotAllowedError') { czeka = true; zm(); } }); }
  function dalej() { if (!a) utworz(); teraz = wez(); a.src = adres(teraz); odtworz(); zm(); }
  // przeglądarka pozwala włączyć dźwięk dopiero po kliknięciu – po odświeżeniu strony wystarczy kliknąć gdziekolwiek
  for (const t of ['pointerdown', 'keydown']) document.addEventListener(t, (e) => { if (gra && czeka && !(e.target.closest && e.target.closest('[data-m="muz"]'))) { czeka = false; odtworz(); } }, true);
  const M = window.VenMuzyka = {
    zmiana: null, lista: U.map(adres),
    stan: () => ({ gra, czeka, glos, tytul: gra && teraz ? teraz[0] : '' }),
    start() { if (ls('muzyka') === '1' && !gra) { gra = true; dalej(); } },
    przelacz() { if (gra && czeka) { czeka = false; odtworz(); return; } gra = !gra; ls('muzyka', gra ? '1' : '0'); if (gra) { if (teraz && a) odtworz(); else dalej(); } else a.pause(); zm(); },
    nastepny() { if (gra) dalej(); },
    glosnosc(o) { glos = Math.min(1, Math.max(.05, Math.round((glos + o) * 100) / 100)); if (a) a.volume = glos; ls('glos', String(glos)); zm(); }
  };
})();
