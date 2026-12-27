// Pełne wyliczenie z GREX-a, Dodatku B i silnika narzędzia (silnik wyjmowany z programu w bazie, nie ma osobnej kopii).
// Używa go narzędzie do zrobienia gotowego planu dla mapy (plan.html), a mapa tylko awaryjnie, gdy planu nie ma.
(function () {
  'use strict';
  const V = window.VenBaza, DAY = 1440;
  const D = window.VenDane = { E: null, W: {}, P: {}, DB: null, dzien: null, siec: null }; let wbud = null;
  D.silnik = async () => {
    const W = D.W = await V.wersje(); if (!W.narzedzie) throw new Error('Narzędzie nie jest jeszcze gotowe.');
    const html = await V.zasob('narzedzie', W.narzedzie), S = html.split('<script>').slice(1).map(x => x.split('</script>')[0]);
    for (const s of S.slice(0, 2)) (0, eval)(s);
    const E = D.E = window.VenEngine, b = JSON.parse(/const BUILT = (\{.*\});/.exec(html)[1]), get = async (x) => { const n = x.file.split('?')[0]; return JSON.parse(await V.zasob(n, W[n])); };
    wbud = { ts: b.ts, dod: [], wyt: b.wyt ? await get(b.wyt) : null }; for (const x of [b.cur, b.next]) if (x) { const d = await get(x); E.healDodatek(d); wbud.dod.push(d); }
    D.siec = JSON.parse(await V.zasob('siec', W.siec));
  };
  D.pliki = async () => {
    // jedno małe zapytanie o wersje; same pliki pobierane tylko wtedy, gdy ktoś coś wgrał
    const P = D.P, r = await V.sb.from('dokumenty').select('sciezka,ver').like('sciezka', 'pliki/%'); if (r.error) throw r.error;
    let zm = false; for (const x of r.data) { const n = x.sciezka.slice(6); if (['dodatek', 'dodatek_a', 'grex', 'pamiec'].indexOf(n) < 0 || (P[n] && P[n].wer === x.ver)) continue; const p = await V.plik(x.sciezka); if (!p) continue; p.wer = x.ver; if (n === 'dodatek') { P.dod = JSON.parse(p.json); D.E.healDodatek(P.dod); } else if (n === 'dodatek_a') P.dodA = JSON.parse(p.json); P[n] = p; zm = true; } return zm;
  };
  // wybór Dodatku i przeliczenie jak w narzędziu (pickDods, rebuild)
  D.przelicz = (day) => {
    const P = D.P, E = D.E, m = new Map(); for (const c of wbud.dod.map(d => ({ d, ts: wbud.ts })).concat(P.dod ? [{ d: P.dod, ts: P.dodatek.uploadedAt || 0 }] : [])) { if (P.dodA && E.zDodatkiemA) c.d = E.zDodatkiemA(c.d, P.dodA); c.s = E.dodatekStart(c.d); const x = m.get(c.s); if (!x || c.ts > x.ts) m.set(c.s, c); }
    let cur = null, prev = null, next = null; for (const c of [...m.values()].sort((a, b) => (a.s === null ? -1 : a.s) - (b.s === null ? -1 : b.s))) { if (c.s === null || c.s <= day) { prev = cur; cur = c; } else if (!next) next = c; } if (!cur) { cur = next; next = null; }
    const memo = P.pamiec ? JSON.parse(P.pamiec.json) : null, g = P.grex.meta, nm = g.exportName || (g.last && g.last.name) || g.name, runs = () => JSON.parse(P.grex.json), dop = (B) => { B.memo = memo; if (nm) E.setExportFromName(B, nm); return B; }, wy = (S) => wbud.wyt && wbud.wyt.S === S ? wbud.wyt : null;
    const DB = dop(E.prepare(cur.d, runs(), prev && cur.s !== null ? { prevDod: prev.d, prevS: cur.s } : null));
    if (next && day >= next.s - 4) { const n = dop(E.prepare(next.d, runs(), { prevDod: cur.d, prevS: next.s })); n.switchS = next.s; n.wyt = wy(next.s); n.prevDB = DB; DB.next = { DB: n, S: next.s }; }
    if (prev && cur.s !== null && day < cur.s + 14) { const p = dop(E.prepare(prev.d, runs())); DB.switchS = cur.s; DB.wyt = wy(cur.s); DB.prevDB = p; p.next = { DB, S: cur.s }; }
    window.VenMapa.clear(); D.dzien = day; return D.DB = DB;
  };

  // czas zawsze polski i z serwera (komputery miewają zły zegar i strefę)
  let zegar = 0; const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Warsaw', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' });
  D.teraz = () => { const o = {}; for (const p of fmt.formatToParts(new Date(Date.now() + zegar))) o[p.type] = +p.value; return Date.UTC(o.year, o.month - 1, o.day) / 864e5 * DAY + (o.hour % 24) * 60 + o.minute + o.second / 60; };
  D.ustawZegar = async () => { const t0 = Date.now(), r = await V.sb.rpc('czas'); if (!r.error && r.data) { const s = Date.parse(r.data); if (s) zegar = s - (t0 + Date.now()) / 2; } };
})();
