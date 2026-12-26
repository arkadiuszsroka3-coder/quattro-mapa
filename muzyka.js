// Muzyka w tle mapy: jazz albo radio internetowe (do wyboru w panelu).
// Jazz z rytmem (bossa, samba, lounge). Kevin MacLeod (incompetech.com), CC BY 3.0, z Wikimedia Commons; Dmitriy Samoylenko, CC BY-SA 3.0, z Internet Archive.
(function () {
  'use strict';
  const B = 'https://upload.wikimedia.org/wikipedia/commons/', U = [
    ['Bossa Antigua', '6/60', 1700069], ['Samba Isobel', '1/13', 1700071], ['Jazz Brunch', '9/9b', 1700074], ['Apero Hour', '9/94', 1700070], ['Backbay Lounge', 'e/e2', 1700068], ['Zazie', '8/88', 1700062],
    ['Hep Cats', '7/7b', 1500022], ['Lobby Time', 'e/e9', 1600054], ['Airport Lounge', '0/05', 1100806], ['Local Forecast', '6/60', 1300010], ['Sidewalk Shade', '7/7b', 1200103], ['Groove Grove', '7/73', 1200054],
    ['Awesome Call', 'a/ae', 1100317], ['Opportunity Walks', 'b/b7', 1100123], ['Dispersion Relation', '8/88', 1100258], ['Semi-Funk', '9/94', 1100083],
    ['Good Morning!', 'A', '01.Good Morning!'], ["Let's Go Traveling!", 'A', '04.Let%27s Go Traveling!'], ['The Power', 'A', '07.The Power'], ['Sunny Side of Life (Sax Version)', 'A', '09.Sunny Side of Life (Sax Version)'],
    ['Holding Together', 'B', '01.Holding Together'], ['EWI Fun', 'B', '07.EWI Fun']];
  const IA = { A: 'dmitriy-samoylenko-apple-juice-in-my-mixer', B: 'dmitriy-samoylenko-life-we-dance' };
  // stacje: kilka adresów tej samej stacji – gdy jeden nie odpowiada, próbujemy następnego
  const RADIO = {
    zet: { n: 'Radio ZET', u: ['https://r.dcs.redcdn.pl/sc/o2/Eurozet/live/audio.livx'] },
    maxx: { n: 'RMF MAXX', u: ['https://rs6-krk2.rmfstream.pl/rmf_maxxx', 'https://rs9-krk2.rmfstream.pl/rmf_maxxx', 'https://rs101-krk.rmfstream.pl/rmf_maxxx'] },
    pol: { n: 'RMF Polskie przeboje', u: ['https://rs6-krk2.rmfstream.pl/rmf_polskie_przeboje', 'https://rs9-krk2.rmfstream.pl/rmf_polskie_przeboje', 'https://rs101-krk.rmfstream.pl/rmf_polskie_przeboje'] },
    rap: { n: 'RMF Hip hop', u: ['https://rs6-krk2.rmfstream.pl/rmf_hip_hop', 'https://rs9-krk2.rmfstream.pl/rmf_hip_hop', 'https://rs101-krk.rmfstream.pl/rmf_hip_hop'] },
    vox: { n: 'VOX FM', u: ['https://ic1.smcdn.pl/3990-1.mp3', 'https://ic2.smcdn.pl/3990-1.mp3', 'https://waw.ic.smcdn.pl/3990-1.mp3'] }
  };
  const autor = (u) => IA[u[1]] ? 'Dmitriy Samoylenko (archive.org), CC BY-SA 3.0' : 'Kevin MacLeod (incompetech.com), CC BY 3.0';
  const adres = (u) => IA[u[1]] ? 'https://archive.org/download/' + IA[u[1]] + '/' + encodeURIComponent(u[2]) + '.mp3' : B + u[1] + '/' + u[0].replace(/ /g, '_') + '_%28ISRC_USUAN' + u[2] + '%29.mp3';
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem('mapa-' + k); localStorage.setItem('mapa-' + k, v); } catch (e) { /* bez pamięci */ } return null; };
  // utwory odrzucone przyciskiem „Nie graj” – pamiętane na tym urządzeniu
  let zle = []; try { zle = JSON.parse(ls('zle') || '[]'); } catch (e) { zle = []; }
  let a = null, gra = false, czeka = false, kol = [], teraz = null, bledy = 0, glos = Math.min(1, Math.max(.05, parseFloat(ls('glos')) || .35)), tlo = 1, cel = 1, sciem = 0, noc = false;
  let co = ls('zrodlo') || 'jazz', nr = 0, laczy = false, poz = -1, stoi = 0; if (co !== 'jazz' && !RADIO[co]) co = 'jazz';
  const ustaw = () => { if (a) a.volume = Math.max(0, Math.min(1, glos * tlo)); };
  function plynnie() { clearInterval(sciem); sciem = setInterval(() => { const d = cel - tlo; if (Math.abs(d) < .06) { tlo = cel; clearInterval(sciem); if (noc && a) a.pause(); } else tlo += Math.sign(d) * .06; ustaw(); }, 50); }
  const zm = () => { if (M.zmiana) M.zmiana(); };
  // wszystkie utwory w losowej kolejności, dopiero potem nowe losowanie; bez tego samego dwa razy z rzędu
  function wez() { if (!kol.length) { kol = U.filter(u => zle.indexOf(u[0]) < 0); if (kol.length < 2) { zle = []; ls('zle', '[]'); kol = U.slice(); } for (let i = kol.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [kol[i], kol[j]] = [kol[j], kol[i]]; } if (kol[0] === teraz) kol.push(kol.shift()); } return kol.shift(); }
  function utworz() {
    a = new Audio(); a.preload = 'auto'; ustaw();
    a.addEventListener('ended', () => { if (co === 'jazz') dalej(); else setTimeout(() => { if (gra && co !== 'jazz') dalej(); }, 1500); }); a.addEventListener('playing', () => { bledy = 0; czeka = laczy = false; zm(); });
    a.addEventListener('error', () => { if (gra) setTimeout(() => { if (gra) dalej(); }, Math.min(60000, 2000 * ++bledy)); });
  }
  function odtworz() { if (noc) return; const p = a.play(); if (p && p.catch) p.catch(e => { if (e && e.name === 'NotAllowedError') { czeka = true; zm(); } }); }
  function dalej() { if (noc) return; if (!a) utworz(); if (co === 'jazz') { laczy = false; teraz = wez(); a.src = adres(teraz); } else { const r = RADIO[co]; laczy = true; teraz = null; poz = -1; stoi = 0; a.src = r.u[(nr + bledy) % r.u.length]; } odtworz(); zm(); }
  // radio na żywo potrafi stanąć bez zgłoszenia błędu: jeśli przez ok. 20 s nic nie gra, łączymy się od nowa
  setInterval(() => { if (!gra || noc || czeka || co === 'jazz' || !a) return; if (a.currentTime !== poz) { poz = a.currentTime; stoi = 0; } else if (++stoi >= 2) { nr++; dalej(); } }, 10000);
  // po przerwie radio łączy się od nowa (na żywo), a utwór gra dalej od miejsca, w którym stanął
  const wznow = () => { if (a && teraz) odtworz(); else dalej(); };
  // przeglądarka pozwala włączyć dźwięk dopiero po kliknięciu – po odświeżeniu strony wystarczy kliknąć gdziekolwiek
  for (const t of ['pointerdown', 'keydown']) document.addEventListener(t, (e) => { if (gra && czeka && !(e.target.closest && e.target.closest('[data-m="muz"]'))) { czeka = false; odtworz(); } }, true);
  const M = window.VenMuzyka = {
    zmiana: null, lista: U.map(adres), stacje: RADIO,
    stan: () => ({ gra, noc, co, laczy: laczy && !czeka, czeka: czeka && !noc, glos, tytul: !gra ? '' : co !== 'jazz' ? RADIO[co].n : teraz ? teraz[0] : '', autor: teraz ? autor(teraz) : '' }),
    start() { if (ls('muzyka') === '1' && !gra) { gra = true; dalej(); } },
    przelacz() { if (gra && czeka) { czeka = false; odtworz(); return; } gra = !gra; ls('muzyka', gra ? '1' : '0'); if (gra) wznow(); else if (a) { a.pause(); if (co !== 'jazz') a.removeAttribute('src'); } zm(); },
    // jazz albo stacja; wybór od razu włącza muzykę i jest pamiętany na tym urządzeniu
    wybierz(x) { if (x !== 'jazz' && !RADIO[x]) return; const to = x === co; co = x; ls('zrodlo', x); if (to && gra) { if (czeka) { czeka = false; odtworz(); } return; } nr = bledy = 0; teraz = null; gra = true; ls('muzyka', '1'); czeka = false; if (noc) zm(); else dalej(); },
    nieGraj() { if (!gra || !teraz) return; zle.push(teraz[0]); ls('zle', JSON.stringify(zle)); dalej(); },
    nastepny() { if (gra && co === 'jazz') dalej(); },
    // cisza nocna: muzyka cichnie i staje, rano gra dalej (jeśli była włączona)
    cisza(x) { if (x === noc) return; noc = x; cel = x ? 0 : 1; if (!x && gra) wznow(); plynnie(); zm(); },
    przycisz(x) { if (!noc && x !== cel) { cel = x; plynnie(); } },
    _glos: () => a ? a.volume : null, _stoi: () => !a || a.paused,
    glosnosc(o) { glos = Math.min(1, Math.max(.05, Math.round((glos + o) * 100) / 100)); ustaw(); ls('glos', String(glos)); zm(); }
  };
})();
