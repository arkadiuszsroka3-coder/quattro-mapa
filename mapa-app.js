// Mapa: tylko rysuje gotowy plan zapisany w bazie przez narzędzie. Nie pobiera GREX-a, Dodatków ani programu.
// Awaryjnie, gdy planu nie ma, liczy sama tym samym silnikiem (dane.js).
(function () {
  'use strict';
  const V = window.VenBaza, D = window.VenDane, $ = (i) => document.getElementById(i), DAY = 1440;
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem('mapa-' + k); localStorage.setItem('mapa-' + k, v); } catch (e) { /* bez pamięci */ } return null; };
  const esc = (s) => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const moja = +((/[?&]v=(\d+)/.exec((document.querySelector('script[src*="mapa-app.js"]') || {}).src || '') || [])[1] || 0);
  let planW = null, planM = null, cykl = null, busy = false, licz = 0, starszy = 0, wers = {};
  const host = { state: { DB: null, tab: 'mapa' }, E: null, plan: null, esc, ls, siec: null, wgrywa: true, oszczednie: false, teraz: D.teraz, wgraj: () => { location.href = './'; }, wyloguj: V.wyloguj, openVen() {}, dziennik: (d) => { V.sb.from('diagnostyka').insert({ dane: Object.assign({ v: moja, plan: !!host.plan }, d) }).then(() => {}, () => {}); } };
  const dzis = () => Math.floor(D.teraz() / DAY);
  // jedno małe zapytanie: czy ktoś coś wgrał
  async function wersje() { const r = await V.sb.from('dokumenty').select('sciezka,ver').like('sciezka', 'pliki/%'); if (r.error) throw r.error; wers = {}; for (const x of r.data) wers[x.sciezka.slice(6)] = x.ver; }
  async function wezPlan() {
    if (!wers.plan) return false; if (planW === wers.plan) return host.plan && dzis() <= planM.do ? 'ten sam' : false;
    let p = null, o = null; for (let i = 0; i < 3 && !o; i++) { if (i) await V.spij(1500); try { p = await V.plik('pliki/plan'); o = p && JSON.parse(p.json); } catch (e) { if (/fetch|network|load failed/i.test(String(e && e.message))) throw e; } }
    // nowy plan nie do odczytania: zostaje poprzedni, a gdy go nie ma – liczenie awaryjne
    if (!o && host.plan && dzis() <= planM.do) return 'ten sam'; if (!o || o.wer !== window.VenPlan.WER || dzis() < p.meta.od || dzis() > p.meta.do) return false;
    const x = window.VenPlan.czytaj(o); planW = wers.plan; planM = p.meta; host.plan = x; host.E = x.E; host.state.DB = { exportAbs: x.exp }; return 'nowy';
  }
  // plan z poprzedniego GREX-a: po 3 minutach czekania na nowy mapa liczy sama
  function zaStary() { const z = V.zrodla(wers).join(); if (z === planM.zrodla.join()) { starszy = 0; return false; } if (!starszy) starszy = Date.now(); return Date.now() - starszy > 18e4; }
  async function sam() { if (!D.E) await D.silnik(); const zm = await D.pliki(); if (!D.P.grex) throw new Error('Nie ma jeszcze wgranego GREX-a.'); if (!zm && !host.plan && D.dzien === dzis()) return false; host.plan = null; planW = null; host.E = D.E; host.siec = D.siec; host.state.DB = D.przelicz(dzis()); return true; }
  async function dane() { await wersje(); const p = await wezPlan(); if (p && !zaStary()) return p === 'nowy'; return sam(); }
  // Plan liczy narzędzie. Gdy ktoś zamknie je za wcześnie albo go nie otworzy, dokańcza to mapa otwarta na koncie, które może wgrywać – w tle, tą samą stroną plan.html.
  let ramka = null, brakOd = 0, proba = 0, zle = 0;
  function dokoncz() {
    if (!V.konto || !V.konto.wgrywa || !wers.grex) return;
    if (ramka) { if (Date.now() - proba > 24e4) koniec('blad: za długo'); return; }
    const inne = !planM || V.zrodla(wers).join() !== planM.zrodla.join(), dzien = !!planM && (planM.od !== dzis() || planM.stat !== window.VenPlan.STAT);
    if (!inne && !dzien) { brakOd = 0; zle = 0; return; } if (!brakOd) brakOd = Date.now();
    // nowy GREX: najpierw 90 s dla narzędzia, które właśnie go wgrało
    if (Date.now() - brakOd < (inne ? 9e4 : 1e4) || Date.now() - proba < Math.min(6e5, 6e4 * zle)) return;
    proba = Date.now(); ramka = document.createElement('iframe'); ramka.style.cssText = 'position:absolute;width:0;height:0;border:0;visibility:hidden'; ramka.setAttribute('aria-hidden', 'true'); ramka.tabIndex = -1; ramka.src = 'plan.html?v=' + Date.now().toString(36); document.body.appendChild(ramka);
  }
  function koniec(w) { if (ramka) ramka.remove(); ramka = null; if (w !== 'ok' && w !== 'jest') { zle++; console.warn('plan mapy', w); } else tik(); }
  window.addEventListener('message', (e) => { if (e.origin === location.origin && e.data && e.data.venPlan && ramka && e.source === ramka.contentWindow) koniec(e.data.venPlan); });
  async function pokaz() { V.ekran('mapa'); await window.VenMapaWidok.render(host, $('mapa')); }
  async function tik() {
    if (busy || !host.state.DB) return; busy = true;
    try { if (++licz % 30 === 0) await D.ustawZegar(); if (await dane()) await pokaz(); dokoncz(); } catch (e) { console.warn('odświeżanie', e); }
    if (await V.wylogowano()) location.reload();
    busy = false;
  }
  // nowa wersja strony na serwerze: mapa odświeża się sama (ustawienia są zapamiętane), najwyżej raz na 10 minut
  async function nowaStrona() {
    try { const r = await fetch('mapa.html', { cache: 'no-store' }); if (!r.ok) return; const v = +((/mapa-app\.js\?v=(\d+)/.exec(await r.text()) || [])[1] || 0), o = +(ls('odsw') || 0);
      if (moja && v > moja && Date.now() - o > 6e5) { ls('odsw', String(Date.now())); location.reload(); } } catch (e) { /* za chwilę */ }
  }
  if (window.__testSb !== undefined) window.__host = host;
  V.start(async () => {
    await D.ustawZegar(); await dane(); await pokaz();
    if (!cykl) { cykl = setInterval(tik, 15000); setInterval(nowaStrona, 3e5); document.addEventListener('visibilitychange', () => { if (!document.hidden) tik(); }); }
  });
})();
