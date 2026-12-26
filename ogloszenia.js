// Ogłoszenia na mapie: komunikat głosowy polskim głosem przeglądarki; muzyka na ten czas jest trochę ciszej
(function () {
  'use strict';
  const S = window.speechSynthesis, ls = (k, v) => { try { if (v === undefined) return localStorage.getItem('mapa-' + k); localStorage.setItem('mapa-' + k, v); } catch (e) { /* bez pamięci */ } return null; };
  const TLO = .5;          // głośność muzyki podczas komunikatu (część tego, co ustawione)
  let wl = ls('mowa') !== '0', kol = [], mowi = null, czeka = false, straz = 0; const zle = new Set();
  const zm = () => { if (O.zmiana) O.zmiana(); };
  // najlepszy polski głos w tym urządzeniu: naturalne i ulepszone, potem Google, potem zwykłe
  const glosy = () => (S ? S.getVoices() : []).filter(v => /^pl\b/i.test(v.lang.replace('_', '-')) && !zle.has(v.voiceURI)).map(v => [(/natural|premium|enhanced|ulepsz|rozszerz/i.test(v.name) ? 3 : /google/i.test(v.name) ? 2 : 1), v]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
  function koniec(u) { if (mowi !== u) return; mowi = null; clearTimeout(straz); if (kol.length) setTimeout(dalej, 350); else if (window.VenMuzyka) window.VenMuzyka.przycisz(1); }
  function dalej() {
    if (!S || mowi || czeka || !wl) return; const teraz = Date.now(); kol = kol.filter(k => teraz - k.t < 18e4); if (!kol.length) { if (window.VenMuzyka) window.VenMuzyka.przycisz(1); return; }
    const g = glosy()[0]; if (!g) { zm(); return; }
    const k = kol.shift(), u = new SpeechSynthesisUtterance(k.txt); u.voice = g; u.lang = 'pl-PL'; u.volume = 1; u.rate = .95; mowi = u;
    u.onend = () => koniec(u);
    u.onerror = (e) => { if (mowi !== u) return; if (e.error === 'not-allowed') { czeka = true; kol = [k]; } else if (/network|voice-unavailable|synthesis/.test(e.error)) { zle.add(g.voiceURI); kol.unshift(k); } koniec(u); zm(); };
    // niektóre przeglądarki gubią koniec komunikatu – po 25 s idziemy dalej
    straz = setTimeout(() => { S.cancel(); koniec(u); }, 25000);
    if (window.VenMuzyka) window.VenMuzyka.przycisz(TLO); setTimeout(() => { if (mowi === u) S.speak(u); }, 500);
  }
  // dźwięk wolno włączyć dopiero po kliknięciu na stronie
  for (const t of ['pointerdown', 'keydown']) document.addEventListener(t, () => { if (czeka) { czeka = false; zm(); setTimeout(dalej, 50); } }, true);
  if (S && S.addEventListener) S.addEventListener('voiceschanged', () => { zm(); dalej(); });
  const O = window.VenGlos = {
    zmiana: null, stan: () => ({ wl, czeka, brak: !S || !glosy().length }),
    powiedz(txt) { if (!wl) return; kol.push({ txt, t: Date.now() }); if (kol.length > 6) kol.shift(); dalej(); },
    przelacz(proba) { if (wl && czeka) { czeka = false; zm(); dalej(); return; } wl = !wl; ls('mowa', wl ? '1' : '0'); kol = []; if (!wl) { const u = mowi; if (S) S.cancel(); if (u) koniec(u); } else if (proba) O.powiedz(proba); zm(); }
  };
})();
