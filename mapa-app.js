// Mapa: tylko rysuje gotowy plan zapisany w bazie przez narzędzie. Nie pobiera GREX-a, Dodatków ani programu.
// Awaryjnie, gdy planu nie ma, liczy sama tym samym silnikiem (dane.js).
(function () {
  'use strict';
  const V = window.VenBaza, D = window.VenDane, $ = (i) => document.getElementById(i), DAY = 1440;
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem('mapa-' + k); localStorage.setItem('mapa-' + k, v); } catch (e) { /* bez pamięci */ } return null; };
  const esc = (s) => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const moja = +((/[?&]v=(\d+)/.exec((document.querySelector('script[src*="mapa-app.js"]') || {}).src || '') || [])[1] || 0);
  let tylkoTv = false, planW = null, planM = null, cykl = null, busy = false, licz = 0, starszy = 0, wers = {};
  const host = { state: { DB: null, tab: 'mapa' }, E: null, plan: null, esc, ls, siec: null, wgrywa: false, oszczednie: false, teraz: D.teraz, wgraj: () => { location.href = './'; }, wyloguj: V.wyloguj, openVen() {}, dziennik: (d) => { V.sb.from('diagnostyka').insert({ dane: Object.assign({ v: moja, plan: !!host.plan }, d) }).then(() => {}, () => {}); } };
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
  // plan z poprzedniego GREX-a: telewizor czeka na nowy, komputer po 3 minutach liczy sam
  function zaStary() { if (tylkoTv) return false; const z = ['grex', 'dodatek', 'pamiec'].map(n => wers[n] || '-').join(); if (z === planM.zrodla.join()) { starszy = 0; return false; } if (!starszy) starszy = Date.now(); return Date.now() - starszy > 18e4; }
  async function sam() { if (!D.E) await D.silnik(); const zm = await D.pliki(); if (!D.P.grex) throw new Error('Nie ma jeszcze wgranego GREX-a.'); if (!zm && !host.plan && D.dzien === dzis()) return false; host.plan = null; planW = null; host.E = D.E; host.siec = D.siec; host.state.DB = D.przelicz(dzis()); return true; }
  async function dane() { await wersje(); const p = await wezPlan(); if (p && !zaStary()) return p === 'nowy'; return sam(); }
  async function pokaz() { V.ekran('mapa'); await window.VenMapaWidok.render(host, $('mapa')); }
  async function tik() {
    if (busy || !host.state.DB) return; busy = true;
    try { if (++licz % 30 === 0) await D.ustawZegar(); if (await dane()) await pokaz(); } catch (e) { console.warn('odświeżanie', e); }
    if (await V.wylogowano()) location.reload();
    busy = false;
  }
  // nowa wersja strony na serwerze: mapa odświeża się sama (ustawienia są zapamiętane), najwyżej raz na 10 minut
  async function nowaStrona() {
    try { const r = await fetch('mapa.html', { cache: 'no-store' }); if (!r.ok) return; const v = +((/mapa-app\.js\?v=(\d+)/.exec(await r.text()) || [])[1] || 0), o = +(ls('odsw') || 0);
      if (moja && v > moja && Date.now() - o > 6e5) { ls('odsw', String(Date.now())); location.reload(); } } catch (e) { /* za chwilę */ }
  }
  // konto tv: komputer nie gasi ekranu, dopóki mapa jest otwarta (przeglądarka zwalnia blokadę po schowaniu karty, więc bierzemy ją ponownie)
  let blokada = null; async function nieGas() { if (!tylkoTv || document.hidden || !navigator.wakeLock || (blokada && !blokada.released)) return; try { blokada = await navigator.wakeLock.request('screen'); } catch (e) { /* system nie pozwala */ } }
  if (window.__testSb !== undefined) window.__host = host;
  V.start(async (k) => {
    tylkoTv = host.oszczednie = k.ekran === 'mapa'; host.wgrywa = !tylkoTv; await D.ustawZegar(); await dane(); await pokaz();
    if (!cykl) { cykl = setInterval(tik, tylkoTv ? 30000 : 15000); setInterval(nowaStrona, 3e5); document.addEventListener('visibilitychange', () => { if (!document.hidden) { nieGas(); tik(); } }); setInterval(nieGas, 6e4); }
    nieGas();
  });
})();
