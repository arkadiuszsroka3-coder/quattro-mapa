// Jazz z rytmem w tle mapy (bossa, samba, lounge). Kevin MacLeod (incompetech.com), CC BY 3.0, z Wikimedia Commons; Dmitriy Samoylenko, CC BY-SA 3.0, z Internet Archive.
(function () {
  'use strict';
  const B = 'https://upload.wikimedia.org/wikipedia/commons/', U = [
    ['Bossa Antigua', '6/60', 1700069], ['Samba Isobel', '1/13', 1700071], ['Jazz Brunch', '9/9b', 1700074], ['Apero Hour', '9/94', 1700070], ['Backbay Lounge', 'e/e2', 1700068], ['Zazie', '8/88', 1700062],
    ['Hep Cats', '7/7b', 1500022], ['Lobby Time', 'e/e9', 1600054], ['Airport Lounge', '0/05', 1100806], ['Local Forecast', '6/60', 1300010], ['Sidewalk Shade', '7/7b', 1200103], ['Groove Grove', '7/73', 1200054],
    ['Awesome Call', 'a/ae', 1100317], ['Opportunity Walks', 'b/b7', 1100123], ['Dispersion Relation', '8/88', 1100258], ['Semi-Funk', '9/94', 1100083],
    ['Good Morning!', 'A', '01.Good Morning!'], ["Let's Go Traveling!", 'A', '04.Let%27s Go Traveling!'], ['The Power', 'A', '07.The Power'], ['Sunny Side of Life (Sax Version)', 'A', '09.Sunny Side of Life (Sax Version)'],
    ['Holding Together', 'B', '01.Holding Together'], ['EWI Fun', 'B', '07.EWI Fun']];
  const IA = { A: 'dmitriy-samoylenko-apple-juice-in-my-mixer', B: 'dmitriy-samoylenko-life-we-dance' };
  const autor = (u) => IA[u[1]] ? 'Dmitriy Samoylenko (archive.org), CC BY-SA 3.0' : 'Kevin MacLeod (incompetech.com), CC BY 3.0';
  const adres = (u) => IA[u[1]] ? 'https://archive.org/download/' + IA[u[1]] + '/' + encodeURIComponent(u[2]) + '.mp3' : B + u[1] + '/' + u[0].replace(/ /g, '_') + '_%28ISRC_USUAN' + u[2] + '%29.mp3';
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem('mapa-' + k); localStorage.setItem('mapa-' + k, v); } catch (e) { /* bez pamięci */ } return null; };
  // utwory odrzucone przyciskiem „Nie graj” – pamiętane na tym urządzeniu
  let zle = []; try { zle = JSON.parse(ls('zle') || '[]'); } catch (e) { zle = []; }
  let a = null, gra = false, czeka = false, kol = [], teraz = null, bledy = 0, glos = Math.min(1, Math.max(.05, parseFloat(ls('glos')) || .35)), tlo = 1, cel = 1, sciem = 0, noc = false;
  const ustaw = () => { if (a) a.volume = Math.max(0, Math.min(1, glos * tlo)); };
  function plynnie() { clearInterval(sciem); sciem = setInterval(() => { const d = cel - tlo; if (Math.abs(d) < .06) { tlo = cel; clearInterval(sciem); if (noc && a) a.pause(); } else tlo += Math.sign(d) * .06; ustaw(); }, 50); }
  const zm = () => { if (M.zmiana) M.zmiana(); };
  // wszystkie utwory w losowej kolejności, dopiero potem nowe losowanie; bez tego samego dwa razy z rzędu
  function wez() { if (!kol.length) { kol = U.filter(u => zle.indexOf(u[0]) < 0); if (kol.length < 2) { zle = []; ls('zle', '[]'); kol = U.slice(); } for (let i = kol.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [kol[i], kol[j]] = [kol[j], kol[i]]; } if (kol[0] === teraz) kol.push(kol.shift()); } return kol.shift(); }
  function utworz() {
    a = new Audio(); a.preload = 'auto'; ustaw();
    a.addEventListener('ended', dalej); a.addEventListener('playing', () => { bledy = 0; czeka = false; zm(); });
    a.addEventListener('error', () => { if (gra) setTimeout(() => { if (gra) dalej(); }, Math.min(60000, 2000 * ++bledy)); });
  }
  function odtworz() { if (noc) return; const p = a.play(); if (p && p.catch) p.catch(e => { if (e && e.name === 'NotAllowedError') { czeka = true; zm(); } }); }
  function dalej() { if (noc) return; if (!a) utworz(); teraz = wez(); a.src = adres(teraz); odtworz(); zm(); }
  // przeglądarka pozwala włączyć dźwięk dopiero po kliknięciu – po odświeżeniu strony wystarczy kliknąć gdziekolwiek
  for (const t of ['pointerdown', 'keydown']) document.addEventListener(t, (e) => { if (gra && czeka && !(e.target.closest && e.target.closest('[data-m="muz"]'))) { czeka = false; odtworz(); } }, true);
  const M = window.VenMuzyka = {
    zmiana: null, lista: U.map(adres),
    stan: () => ({ gra, noc, czeka: czeka && !noc, glos, tytul: gra && teraz ? teraz[0] : '', autor: teraz ? autor(teraz) : '' }),
    start() { if (ls('muzyka') === '1' && !gra) { gra = true; dalej(); } },
    przelacz() { if (gra && czeka) { czeka = false; odtworz(); return; } gra = !gra; ls('muzyka', gra ? '1' : '0'); if (gra) { if (teraz && a) odtworz(); else dalej(); } else if (a) a.pause(); zm(); },
    nieGraj() { if (!gra || !teraz) return; zle.push(teraz[0]); ls('zle', JSON.stringify(zle)); dalej(); },
    nastepny() { if (gra) dalej(); },
    // cisza nocna: muzyka cichnie i staje, rano gra dalej (jeśli była włączona)
    cisza(x) { if (x === noc) return; noc = x; cel = x ? 0 : 1; if (!x && gra) { if (a && teraz) odtworz(); else dalej(); } plynnie(); zm(); },
    przycisz(x) { if (!noc && x !== cel) { cel = x; plynnie(); } },
    _glos: () => a ? a.volume : null, _stoi: () => !a || a.paused,
    glosnosc(o) { glos = Math.min(1, Math.max(.05, Math.round((glos + o) * 100) / 100)); ustaw(); ls('glos', String(glos)); zm(); }
  };
})();
