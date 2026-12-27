// Muzyka w tle mapy: stacje radiowe do wyboru w panelu (publiczne strumienie nadawców).
(function () {
  'use strict';
  // kilka adresów tej samej stacji – gdy jeden nie odpowiada, próbujemy następnego
  const RMF = (x) => ['rs6-krk2', 'rs9-krk2', 'rs101-krk'].map(s => 'https://' + s + '.rmfstream.pl/' + x);
  const RADIO = {
    jazz: { n: 'RMF Smooth jazz', u: RMF('rmf_smooth_jazz') },
    zet: { n: 'Radio ZET', u: ['https://r.dcs.redcdn.pl/sc/o2/Eurozet/live/audio.livx'] },
    maxx: { n: 'RMF MAXX', u: RMF('rmf_maxxx') },
    pol: { n: 'RMF Polskie przeboje', u: RMF('rmf_polskie_przeboje') },
    vox: { n: 'VOX FM', u: ['https://ic1.smcdn.pl/3990-1.mp3', 'https://ic2.smcdn.pl/3990-1.mp3', 'https://waw.ic.smcdn.pl/3990-1.mp3'] },
    rap: { n: 'RMF Hip hop', u: RMF('rmf_hip_hop') },
    rappl: { n: 'RMF Polski hip hop', u: RMF('rmf_ziom') }
  };
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem('mapa-' + k); localStorage.setItem('mapa-' + k, v); } catch (e) { /* bez pamięci */ } return null; };
  let a = null, gra = false, czeka = false, bledy = 0, glos = Math.min(1, Math.max(.05, parseFloat(ls('glos')) || .35)), tlo = 1, cel = 1, sciem = 0, noc = false;
  let co = ls('zrodlo') || 'jazz', nr = 0, laczy = false, poz = -1, stoi = 0; if (!RADIO[co]) co = 'jazz';
  const ustaw = () => { if (a) a.volume = Math.max(0, Math.min(1, glos * tlo)); };
  function plynnie() { clearInterval(sciem); sciem = setInterval(() => { const d = cel - tlo; if (Math.abs(d) < .06) { tlo = cel; clearInterval(sciem); if (noc && a) a.pause(); } else tlo += Math.sign(d) * .06; ustaw(); }, 50); }
  const zm = () => { if (M.zmiana) M.zmiana(); };
  function utworz() {
    a = new Audio(); a.preload = 'auto'; ustaw();
    a.addEventListener('ended', () => setTimeout(() => { if (gra) polacz(); }, 1500)); a.addEventListener('playing', () => { bledy = 0; czeka = laczy = false; zm(); });
    a.addEventListener('error', () => { if (gra) setTimeout(() => { if (gra) polacz(); }, Math.min(60000, 2000 * ++bledy)); });
  }
  function odtworz() { if (noc) return; const p = a.play(); if (p && p.catch) p.catch(e => { if (e && e.name === 'NotAllowedError') { czeka = true; zm(); } }); }
  // zawsze od nowa, na żywo (także po przerwie)
  function polacz() { if (noc) return; if (!a) utworz(); const r = RADIO[co]; laczy = true; poz = -1; stoi = 0; a.src = r.u[(nr + bledy) % r.u.length]; odtworz(); zm(); }
  // radio potrafi stanąć bez zgłoszenia błędu: jeśli przez ok. 20 s nic nie gra, łączymy się od nowa
  setInterval(() => { if (!gra || noc || czeka || !a) return; if (a.currentTime !== poz) { poz = a.currentTime; stoi = 0; } else if (++stoi >= 2) { nr++; polacz(); } }, 10000);
  // przeglądarka pozwala włączyć dźwięk dopiero po kliknięciu – po odświeżeniu strony wystarczy kliknąć gdziekolwiek
  for (const t of ['pointerdown', 'keydown']) document.addEventListener(t, (e) => { if (gra && czeka && !(e.target.closest && e.target.closest('[data-m="muz"]'))) { czeka = false; odtworz(); } }, true);
  const M = window.VenMuzyka = {
    zmiana: null,
    stan: () => ({ gra, noc, co, laczy: laczy && !czeka, czeka: czeka && !noc, glos, tytul: gra ? RADIO[co].n : '' }),
    start() { if (ls('muzyka') === '1' && !gra) { gra = true; polacz(); } },
    przelacz() { if (gra && czeka) { czeka = false; odtworz(); return; } gra = !gra; ls('muzyka', gra ? '1' : '0'); if (gra) polacz(); else if (a) { a.pause(); a.removeAttribute('src'); } zm(); },
    // wybór stacji od razu włącza muzykę i jest pamiętany na tym urządzeniu
    wybierz(x) { if (!RADIO[x]) return; const to = x === co; co = x; ls('zrodlo', x); if (to && gra) { if (czeka) { czeka = false; odtworz(); } return; } nr = bledy = 0; gra = true; ls('muzyka', '1'); czeka = false; if (noc) zm(); else polacz(); },
    // cisza nocna: muzyka cichnie i staje, rano gra dalej (jeśli była włączona)
    cisza(x) { if (x === noc) return; noc = x; cel = x ? 0 : 1; if (!x && gra) polacz(); plynnie(); zm(); },
    przycisz(x) { if (!noc && x !== cel) { cel = x; plynnie(); } },
    _glos: () => a ? a.volume : null, _stoi: () => !a || a.paused,
    glosnosc(o) { glos = Math.min(1, Math.max(.05, Math.round((glos + o) * 100) / 100)); ustaw(); ls('glos', String(glos)); zm(); }
  };
})();
