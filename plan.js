// Gotowy plan dla mapy: na 10 dni naprzód, dla każdego automatu przejazdy z trasą i godzinami. Liczy go narzędzie (plan.html w tle), mapa tylko rysuje.
(function () {
  'use strict';
  const DAY = 1440, DNI = 10, WER = 1, VM = window.VenMapa;
  // mniej punktów: pomijany jest punkt, jeśli bez niego pociąg w żadnej chwili nie przesunie się o więcej niż tol
  function uprosc(P, tol, stale, czas) {
    const zost = new Uint8Array(P.length); zost[0] = zost[P.length - 1] = 1; for (const i of stale) zost[i] = 1;
    const st = []; let p = 0; for (let i = 1; i < P.length; i++) if (zost[i]) { st.push([p, i]); p = i; }
    while (st.length) {
      const [a, b] = st.pop(); if (b - a < 2) continue; const A = P[a], B = P[b], dx = B[0] - A[0], dy = B[1] - A[1], L = dx * dx + dy * dy; let nd = tol, ni = -1;
      for (let i = a + 1; i < b; i++) { let q; if (czas) { const dt = B[2] - A[2]; q = dt > 1e-9 ? (P[i][2] - A[2]) / dt : 0; } else q = L ? Math.max(0, Math.min(1, ((P[i][0] - A[0]) * dx + (P[i][1] - A[1]) * dy) / L)) : 0; const d = Math.hypot(P[i][0] - A[0] - q * dx, P[i][1] - A[1] - q * dy); if (d > nd) { nd = d; ni = i; } }
      if (ni > 0) { zost[ni] = 1; st.push([a, ni], [ni, b]); }
    }
    const I = []; for (let i = 0; i < P.length; i++) if (zost[i]) I.push(i); return I;
  }
  const z1 = (x) => Math.round(x * 10) / 10, z4 = (x) => Math.round(x * 1e4) / 1e4, z7 = (x) => Math.round(x * 1e7) / 1e7;
  async function zrob(D, dzis, oddech) {
    const W = window.VenMapaWidok, M = VM.create(D.siec), E = D.E, S = [], Sm = new Map(), R = [], Rm = new Map(), miej = {}, dni = {}, etyk = {}; let exp = null;
    for (let day = dzis; day < dzis + DNI; day++) {
      if (oddech) await oddech();
      const DB = D.przelicz(day), dl = { q: E.allQuattroVens(DB), l: E.allLedatelVens(DB) }, akt = []; if (exp === null) exp = DB.exportAbs;
      const dodFor = (x) => DB.prevLite && x.day < DB.prevS ? DB.prevLite.dod : DB.dod;
      const kurs = (x) => {
        const T = VM.trip(M, dodFor(x), x); let s = -1;
        if (T) { s = Sm.get(T); if (s === undefined) { const I = uprosc(T.p, 1.8, T.stops.flatMap(q => [q.i, q.j]), true), gd = new Map(I.map((v, i) => [v, i])), o = { p: I.flatMap(i => [z1(T.p[i][0]), z1(T.p[i][1]), z4(T.p[i][2])]), s: T.stops.flatMap(q => [q.n, gd.get(q.i), gd.get(q.j)]) }, k = JSON.stringify(o); s = Sm.get(k); if (s === undefined) { s = S.push(o) - 1; Sm.set(k, s); } Sm.set(T, s); } }
        const a = E.prettyStation(x.from), b = E.prettyStation(x.to); for (const [r, n] of [[x.from, a], [x.to, b]]) if (!(n in miej)) { const p = M.place(r); miej[n] = p ? VM.city(p) : null; if (!(('#' + n) in etyk)) etyk['#' + n] = E.prettyCity(r); }
        const o = [x.key, x.depAbs, x.arrAbs, a, b, W.nazwa(DB, x), (x.tech ? 1 : 0) + (x.predicted ? 2 : 0) + (x.timeUnknown ? 4 : 0) + (x.estimated ? 8 : 0), s, T ? VM.schedule(M, dodFor(x), x, T).flatMap(q => [z7(q[0]), z7(q[1])]) : null], k = JSON.stringify(o);
        let i = Rm.get(k); if (i === undefined) { i = R.push(o) - 1; Rm.set(k, i); } return i;
      };
      for (const v of dl.q.concat(dl.l)) {
        let r = null; try { r = E.analyzeVen(DB, v, day); } catch (e) { console.warn('VEN ' + v, e); } etyk[v] = E.venLabel(DB, v);
        if (!(r && r.status === 'jezdzi' && r.timeline.length)) continue;
        const tl = r.timeline.filter(x => x.depAbs !== null && x.arrAbs !== null), od = day * DAY - 90, dok = (day + 1) * DAY + 5; if (!tl.length) { akt.push([v, []]); continue; }
        // tylko to, co potrzebne tego dnia: bieżące, ostatni przed i pierwszy po
        const I = []; let p = -1; tl.forEach((x, i) => { if (x.arrAbs > od && x.depAbs < dok) I.push(i); if (x.arrAbs <= od && (p < 0 || x.arrAbs >= tl[p].arrAbs)) p = i; }); if (p >= 0) I.push(p); const n = tl.findIndex(x => x.depAbs >= dok); if (n >= 0) I.push(n);
        akt.push([v, [...new Set(I)].sort((a, b) => a - b).map(i => kurs(tl[i]))]);
      }
      dni[day] = { n: [dl.q.length, dl.l.length], akt };
    }
    // lekka sieć do narysowania: te same linie z mniejszą liczbą punktów
    const g = [], b = []; M.ed.forEach((e, i) => { const P = M.pts[i]; (e[3] >= 95 ? g : b).push(uprosc(P, 1.2, [], false).flatMap(q => [z1(P[q][0]), z1(P[q][1])])); });
    const pk = {}; for (const c of new Set(W.MIASTA.concat(Object.values(miej).filter(Boolean)))) { const p = W.punktM(M, c); if (p) pk[c] = [z1(p[0]), z1(p[1])]; }
    return { wer: WER, exp, dni, R, S, miej, etyk, pk, siec: { g, b, pl: D.siec.pl } };
  }
  // rozpakowanie na mapie: te same nazwy pól, jakich używa rysowanie
  function czytaj(o) {
    // trasy i kursy rozpakowywane pojedynczo, tylko dla dnia, który jest na ekranie (mało pamięci na telewizorze)
    let S = [], R = [], ost = null;
    const trasa = (n) => S[n] || (S[n] = ((s) => { const p = [], stops = []; for (let i = 0; i < s.p.length; i += 3) p.push([s.p[i], s.p[i + 1], s.p[i + 2], 0]); for (let i = 0; i < s.s.length; i += 3) stops.push({ n: s.s[i], i: s.s[i + 1], j: s.s[i + 2] }); return { p, stops }; })(o.S[n]));
    const kurs = (n) => R[n] || (R[n] = ((r) => { const B = []; if (r[8]) for (let i = 0; i < r[8].length; i += 2) B.push([r[8][i], r[8][i + 1]]); const x = { key: r[0], depAbs: r[1], arrAbs: r[2], from: r[3], to: r[4], nm: r[5], tech: !!(r[6] & 1), predicted: !!(r[6] & 2), timeUnknown: !!(r[6] & 4), estimated: !!(r[6] & 8), B }; Object.defineProperty(x, 'T', { get: () => r[7] < 0 ? null : trasa(r[7]) }); return x; })(o.R[n]));
    const D2 = (n) => new Date(n * 864e5), d2 = (n) => String(n).padStart(2, '0');
    const E = { clock: (m) => { const x = ((Math.round(m) % DAY) + DAY) % DAY; return d2(Math.floor(x / 60)) + ':' + d2(x % 60); }, dayLabel: (n) => d2(D2(n).getUTCDate()) + '.' + d2(D2(n).getUTCMonth() + 1), dowLabel: (n) => ['nd', 'pn', 'wt', 'śr', 'cz', 'pt', 'sb'][D2(n).getUTCDay()],
      firmOf: (v) => /^F/i.test(String(v)) ? 'L' : 'Q', venLabel: (d, v) => o.etyk[v] || 'VEN ' + v, prettyStation: (s) => s, prettyCity: (s) => o.etyk['#' + s] || s };
    const par = (a) => { const p = []; for (let i = 0; i < a.length; i += 2) p.push([a[i], a[i + 1]]); return p; }, st = {}, nd = []; for (const c in o.pk) { st[c] = nd.length; nd.push(o.pk[c]); }
    const M = { net: { pl: o.siec.pl }, nd, st, ed: o.siec.g.map(() => [0, 0, 0, 100]).concat(o.siec.b.map(() => [0, 0, 0, 0])), pts: o.siec.g.concat(o.siec.b).map(par), gotowe: true };
    return { E, M, miejsce: (n) => o.miej[n] || null, dzien: (d) => { if (d !== ost) { ost = d; S = []; R = []; } const x = o.dni[d]; return x && { n: x.n, akt: x.akt.map(a => ({ v: a[0], r: null, tl: a[1].map(kurs) })) }; }, exp: o.exp };
  }
  window.VenPlan = { zrob, czytaj, WER, DNI };
})();
