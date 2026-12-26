// Mapa: ten sam silnik i te same dane co narzędzie (silnik jest wyjmowany z programu narzędzia w bazie, nie ma osobnej kopii).
(function () {
  'use strict';
  const V = window.VenBaza, $ = (i) => document.getElementById(i), DAY = 1440;
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem('mapa-' + k); localStorage.setItem('mapa-' + k, v); } catch (e) { /* bez pamięci */ } return null; };
  const esc = (s) => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let E = null, W = {}, wbud = null, P = {}, zegar = 0, dzien = null, cykl = null, busy = false, licz = 0;
  const host = { state: { DB: null, tab: 'mapa' }, E: null, esc, ls, siec: null, wgrywa: false, teraz, wgraj: () => { location.href = './'; }, wyloguj: V.wyloguj, openVen() {}, dziennik: (d) => { V.sb.from('diagnostyka').insert({ dane: Object.assign({ v: moja }, d) }).then(() => {}, () => {}); } };

  // czas zawsze polski i z serwera (telewizory miewają zły zegar i strefę)
  const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Warsaw', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' });
  function teraz() { const o = {}; for (const p of fmt.formatToParts(new Date(Date.now() + zegar))) o[p.type] = +p.value; return Date.UTC(o.year, o.month - 1, o.day) / 864e5 * DAY + (o.hour % 24) * 60 + o.minute + o.second / 60; }
  async function ustawZegar() { const t0 = Date.now(), r = await V.sb.rpc('czas'); if (!r.error && r.data) { const s = Date.parse(r.data); if (s) zegar = s - (t0 + Date.now()) / 2; } }

  async function silnik() {
    W = await V.wersje(); if (!W.narzedzie) throw new Error('Narzędzie nie jest jeszcze gotowe.');
    const html = await V.zasob('narzedzie', W.narzedzie), S = html.split('<script>').slice(1).map(x => x.split('</script>')[0]);
    for (const s of S.slice(0, 2)) (0, eval)(s);
    E = host.E = window.VenEngine; const b = JSON.parse(/const BUILT = (\{.*\});/.exec(html)[1]), get = async (x) => { const n = x.file.split('?')[0]; return JSON.parse(await V.zasob(n, W[n])); };
    wbud = { ts: b.ts, dod: [], wyt: b.wyt ? await get(b.wyt) : null }; for (const x of [b.cur, b.next]) if (x) { const d = await get(x); E.healDodatek(d); wbud.dod.push(d); }
    host.siec = JSON.parse(await V.zasob('siec', W.siec));
  }
  async function pliki() {
    // jedno małe zapytanie o wersje; same pliki pobierane tylko wtedy, gdy ktoś coś wgrał
    const r = await V.sb.from('dokumenty').select('sciezka,ver').like('sciezka', 'pliki/%'); if (r.error) throw r.error;
    let zm = false; for (const x of r.data) { const n = x.sciezka.slice(6); if (['dodatek', 'grex', 'pamiec'].indexOf(n) < 0 || (P[n] && P[n].wer === x.ver)) continue; const p = await V.plik(x.sciezka); if (!p) continue; p.wer = x.ver; if (n === 'dodatek') { P.dod = JSON.parse(p.json); E.healDodatek(P.dod); } P[n] = p; zm = true; } return zm;
  }
  // wybór Dodatku i przeliczenie jak w narzędziu (pickDods, rebuild)
  function przelicz() {
    const day = Math.floor(teraz() / DAY), m = new Map(); for (const c of wbud.dod.map(d => ({ d, ts: wbud.ts })).concat(P.dod ? [{ d: P.dod, ts: P.dodatek.uploadedAt || 0 }] : [])) { c.s = E.dodatekStart(c.d); const x = m.get(c.s); if (!x || c.ts > x.ts) m.set(c.s, c); }
    let cur = null, prev = null, next = null; for (const c of [...m.values()].sort((a, b) => (a.s === null ? -1 : a.s) - (b.s === null ? -1 : b.s))) { if (c.s === null || c.s <= day) { prev = cur; cur = c; } else if (!next) next = c; } if (!cur) { cur = next; next = null; }
    const memo = P.pamiec ? JSON.parse(P.pamiec.json) : null, g = P.grex.meta, nm = g.exportName || (g.last && g.last.name) || g.name, runs = () => JSON.parse(P.grex.json), dop = (D) => { D.memo = memo; if (nm) E.setExportFromName(D, nm); return D; }, wy = (S) => wbud.wyt && wbud.wyt.S === S ? wbud.wyt : null;
    const DB = dop(E.prepare(cur.d, runs(), prev && cur.s !== null ? { prevDod: prev.d, prevS: cur.s } : null));
    if (next && day >= next.s - 4) { const n = dop(E.prepare(next.d, runs(), { prevDod: cur.d, prevS: next.s })); n.switchS = next.s; n.wyt = wy(next.s); n.prevDB = DB; DB.next = { DB: n, S: next.s }; }
    if (prev && cur.s !== null && day < cur.s + 14) { const p = dop(E.prepare(prev.d, runs())); DB.switchS = cur.s; DB.wyt = wy(cur.s); DB.prevDB = p; p.next = { DB, S: cur.s }; }
    window.VenMapa.clear(); host.state.DB = DB; dzien = day;
  }
  async function pokaz() { V.ekran('mapa'); await window.VenMapaWidok.render(host, $('mapa')); }
  async function tik() {
    if (busy || !host.state.DB) return; busy = true;
    try { if (++licz % 120 === 0) { await ustawZegar(); const w = await V.wersje(); if (w.narzedzie !== W.narzedzie || w.siec !== W.siec) { location.reload(); return; } } if (await pliki() || Math.floor(teraz() / DAY) !== dzien) { przelicz(); await pokaz(); } } catch (e) { console.warn('odświeżanie', e); }
    try { if (!(await V.sb.auth.getSession()).data.session) location.reload(); } catch (e) { /* za chwilę */ }
    busy = false;
  }
  // nowa wersja strony na serwerze: mapa odświeża się sama (ustawienia są zapamiętane), najwyżej raz na 10 minut
  const moja = +((/[?&]v=(\d+)/.exec((document.querySelector('script[src*="mapa-app.js"]') || {}).src || '') || [])[1] || 0);
  async function nowaStrona() {
    try { const r = await fetch('mapa.html', { cache: 'no-store' }); if (!r.ok) return; const v = +((/mapa-app\.js\?v=(\d+)/.exec(await r.text()) || [])[1] || 0), o = +(ls('odsw') || 0);
      if (moja && v > moja && Date.now() - o > 6e5) { ls('odsw', String(Date.now())); location.reload(); } } catch (e) { /* za chwilę */ }
  }
  if (window.__testSb) window.__host = host;
  V.start(async (k) => {
    host.wgrywa = k.ekran !== 'mapa'; await ustawZegar(); if (!E) await silnik(); await pliki(); if (!P.grex) throw new Error('Nie ma jeszcze wgranego GREX-a.');
    przelicz(); await pokaz(); if (k.wgrywa) setTimeout(V.historiaNadrob, 6000); if (!cykl) { if (k.wgrywa) setInterval(V.historiaNadrob, 9e5); cykl = setInterval(tik, 15000); setInterval(nowaStrona, 3e5); document.addEventListener('visibilitychange', () => { if (!document.hidden) tik(); }); }
  });
})();
