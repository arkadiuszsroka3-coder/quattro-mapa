// Gotowy plan dla mapy: na 10 dni naprzód, dla każdego automatu przejazdy z trasą i godzinami. Liczy go narzędzie (plan.html w tle), mapa tylko rysuje.
(function () {
  'use strict';
  const DAY = 1440, DNI = 10, WER = 1, STAT = 7, VM = window.VenMapa;   // STAT: podnieść, gdy zmieni się liczenie statystyk miesiąca (plan policzy się od nowa)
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
  // GREX miewa sprzeczne wpisy (automat w dwóch miejscach naraz). Z kursów automatu, dzień po dniu, zostają te, które tworzą ciągłą drogę:
  // przeskok między miastami kosztuje 1,5, pominięcie wpisu 1 – wpis odpada tylko wtedy, gdy bez niego droga się zgadza.
  const uklady = (n) => { const O = [[]], idz = (l) => { for (let i = 0; i < n; i++) if (l.indexOf(i) < 0) { const q = l.concat(i); O.push(q); idz(q); } }; if (n <= 5) idz([]); else O[0] = Array.from({ length: n }, (x, i) => i); return O; }, UK = {};
  function droga(dni) {
    let S = new Map([['', { c: 0, w: null }]]);
    for (const l of dni) {
      const N = new Map(), U = UK[l.length] || (UK[l.length] = uklady(l.length)), Q = U.map(u => { let c = l.length - u.length; for (let i = 1; i < u.length; i++) if (l[u[i - 1]].b !== l[u[i]].a) c += 1.5; return { u, c }; });
      for (const [m, s] of S) for (const q of Q) { const p = q.u.length ? l[q.u[0]] : null, c = s.c + q.c + (p && m && p.a !== m ? 1.5 : 0), k = p ? l[q.u[q.u.length - 1]].b : m, o = N.get(k); if (!o || c < o.c) N.set(k, { c, w: { w: s.w, l: q.u.map(i => l[i]) } }); }
      S = N;
    }
    let b = null; for (const s of S.values()) if (!b || s.c < b.c) b = s; const R = []; for (let w = b.w; w; w = w.w) R.push(...w.l); return R;
  }
  // same podsumowania do losowanych ciekawostek na mapie (kostka); par [Quattro, Ledatel] nie trzeba liczyć osobno dla Q, L i Q+L. C: [VEN, dzień, km, pociąg albo null (techniczny), skąd, dokąd]
  function ciekawe(C, L, firma) {
    const f = (v) => firma(v) === 'L' ? 1 : 0, W = new Map(), mi = new Map(), po = new Map(), tr = new Map(), dn = new Map(), vd = new Map(), zla = new Set(), ost = new Map(), dod = (m, k, i, n) => { const o = m.get(k) || [0, 0]; o[i] += n; m.set(k, o); };
    for (const [v, d, km, naz, a, b] of C) {
      if (ost.has(v) && ost.get(v) !== a) zla.add(v + '|' + d); ost.set(v, b);   // przeskok we wpisach GREX-a: taki dzień nie liczy się do rekordu
      const i = f(v), w = W.get(v) || W.set(v, { m: new Set(), n: new Map() }).get(v); dod(dn, d, i, km); vd.set(v + '|' + d, (vd.get(v + '|' + d) || 0) + km); w.m.add(a); w.m.add(b); if (naz === null) continue;
      dod(mi, b, i, 1); if (a !== b) dod(tr, [a, b].sort((p, q) => p.localeCompare(q, 'pl')).join('|'), i, 1); if (naz) { w.n.set(naz, (w.n.get(naz) || 0) + 1); const o = po.get(naz) || [new Set(), new Set()]; o[i].add(v); po.set(naz, o); }
    }
    const naj = (l) => { const S = new Set(); for (const g of [(q) => q[1], (q) => q[2], (q) => q[1] + q[2]]) l.slice().sort((a, b) => g(b) - g(a)).slice(0, 10).forEach(q => S.add(q)); return [...S]; }, par = (m) => [...m].map(([k, o]) => [k, o[0], o[1]]);
    const VD = [...vd].filter(q => !zla.has(q[0])).map(([k, km]) => { const [v, d] = k.split('|'); return [v, +d, Math.round(km)]; }).sort((a, b) => b[2] - a[2]).filter((q, i, l) => l.findIndex(z => z[0] === q[0]) === i);   // jeden, najlepszy dzień każdego automatu
    return {
      w: L.filter(q => W.has(q[0])).map(([v, km, p, k]) => { const w = W.get(v), t = [...w.n].sort((a, b) => b[1] - a[1])[0] || ['', 0]; return [v, km, p, k, w.m.size, t[0], t[1]]; }),   // VEN, km, pociągi, kursy, miasta, najczęstszy pociąg i ile razy
      c: par(mi), t: naj([...po].map(([k, o]) => [k, o[0].size, o[1].size])), s: naj(par(tr)), d: par(dn).map(q => [q[0], Math.round(q[1]), Math.round(q[2])]).sort((a, b) => a[0] - b[0]), r: [0, 1].flatMap(i => VD.filter(q => f(q[0]) === i).slice(0, 8)),
    };
  }
  // statystyki miesiąca z historii GREX-a: km i pociągi każdego automatu, tylko zakończone dni. Jazd próbnych i napraw nie liczymy (jak w narzędziu).
  function miesiac(D, M, DB, H) {
    if (!H || !H.e || !H.e.length) return null; const E = D.E, V = new Map(), od = Math.round(Date.parse(H.od) / 864e5);
    const pary = (s) => { const m = /^\s*(\d+)(?:\/(\d+))?/.exec(String(s)); if (!m) return []; const o = [m[1]]; if (m[2] && m[2].length < m[1].length) o.push(m[1].slice(0, -m[2].length) + m[2]); return o; };
    const kurs = H.r.map(([p, nr, z, a, b, tech, miasto]) => {
      const ca = E.cityOf(E.normSt(a)), cb = E.cityOf(E.normSt(b)), kon = ca + ' ' + cb; if (miasto || ca === cb) return null;
      const napr = /PR[OÓ]B|JAZDA PR|NAPRAW|REMTRAK|\bR\.\s*OP\b|BIA[ŁL]O[SŚ]LIW/i.test(z) || /idzikowice/.test(kon) || ((tech || !z) && /opole/.test(kon));
      // ta sama nazwa, inny numer = ten sam pociąg w drugą stronę
      return { a: ca, b: cb, napr, tech, naz: String(z).replace(/\d+/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase() || p, x: { key: p, keys: pary(nr), from: a, to: b, tech: !!tech }, km: {} };
    });
    const dlug = (k, day) => {
      const s = DB.prevLite && day < DB.prevS ? 0 : 1; if (k.km[s] !== undefined) return k.km[s]; const T = VM.trip(M, (s ? DB : DB.prevLite).dod, Object.assign({ day }, k.x)), pa = M.place(k.x.from), pb = M.place(k.x.to), p = pa && pb && M.path([pa, pb], 0);
      let km = T ? T.p[T.p.length - 1][3] : 0; if (p && (!km || (km > p.km * 1.8 && km > p.km + 100))) km = p.km; return k.km[s] = km;   // trasa okrężna przez błędną listę stacji: bierzemy drogę wprost
    };
    for (const [v, i, d] of H.e) if (kurs[i]) { const o = V.get(v) || V.set(v, new Map()).get(v); if (!o.has(d)) o.set(d, []); o.get(d).push(Object.assign({ d: od + d }, kurs[i], { o: kurs[i] })); }
    const mia = (s) => { if (!(s in MI)) { const p = M.place(s); MI[s] = (p && VM.city(p)) || E.prettyCity(s); } return MI[s]; }, MI = {}, C = [];
    const L = [], pom = []; for (const [v, dni] of V) { const l = [...dni].sort((a, b) => a[0] - b[0]).map(q => q[1]), R = droga(l); let km = 0, k = 0; const p = new Set(); for (const r of R) { if (r.napr) continue; const ile = dlug(r.o, r.d); km += ile; C.push([v, r.d, ile, r.tech ? null : r.naz === r.x.key ? '' : r.naz, mia(r.x.from), mia(r.x.to)]); if (!r.tech) { k++; p.add(r.naz); } } for (const q of l) for (const r of q) if (R.indexOf(r) < 0) pom.push([v, r.d, r.x.key, r.x.from, r.x.to]); L.push([v, Math.round(km), p.size, k]); }
    const top = (f) => L.filter(q => E.firmOf(q[0]) === f && q[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 5); miesiac.pom = pom; miesiac.wsz = L;
    return { od, do: Math.round(Date.parse(H.do) / 864e5), q: top('Q'), l: top('L'), x: ciekawe(C, L, E.firmOf) };
  }
  // firma: serwisanci, magazyny, cała flota Quattro i historia GREX-a do statystyk i ciekawostek na mapie. Mapa i telewizor dostają gotowe wyniki, same tych danych nie czytają.
  // Z: { hc: historia_ciekawe, prac: rejestr/osobowe_pracownicy, wyb: rejestr/serwisanci_wybor, lok: rejestr/wymiana_lokalizacje, nauka: nauka/podsumowanie, pt: nauka/ptaszki }, fl: [[VEN, stan, miasto, dzień ostatniego wpisu]]
  // wyb: w mieście z listą (Kraków: na liście pracowników jest cała produkcja) liczą się tylko wskazane osoby, w innych każdy aktywny serwisant. Wybór robi się w narzędziu: Statystyki → Magazyny i serwisanci.
  const grupa = (v) => { const n = +v; return n <= 15 ? 0 : n <= 29 || (n >= 75 && n <= 122) ? 1 : 2; };   // Pilotaż, REMTRAK, Rozszerzenie
  function firma(D, M, dzis, Z, fl) {
    if (!Z) return null; const E = D.E, dz = (s) => Math.round(Date.parse(String(s).slice(0, 10)) / 864e5), mia = (s) => { const p = M.place(s); return (p && VM.city(p)) || E.prettyCity(s); }, naj = (l, f, n) => l.slice().sort((a, b) => f(b) - f(a)).slice(0, n || 8), H = Z.hc, P = ((Z.prac && Z.prac.lista) || []).filter(p => p.aktywny);
    const g = [0, 0, 0], W = (Z.wyb && Z.wyb.miasta) || {}; for (const q of fl) g[grupa(q[0])]++;
    const o = { pr: P.filter(p => p.rola === 'serwisant' && (!Array.isArray(W[p.lokalizacja]) || W[p.lokalizacja].indexOf(p.id) >= 0)).map(p => [[p.imie, p.nazwisko].join(' ').trim(), p.lokalizacja]), mag: ((Z.lok && Z.lok.lista) || []).filter(l => l.magazyn).map(l => l.miasto), fl: fl.filter(q => q[1] !== 'j'), g };
    if (Z.nauka && Z.nauka.last7 && Z.nauka.last7.n) o.tr = [Z.nauka.last7.n, Z.nauka.last7.hit, Z.nauka.last7.plan];
    if (Z.pt && Z.pt.log) { const l = Z.pt.log.filter(q => q[0] > dzis - 14); o.pt = [l.reduce((s, q) => s + q[1], 0), l.reduce((s, q) => s + q[2], 0)]; }
    if (H && H.n) {
      const m = new Map(); for (const [s, n] of H.m) { const c = mia(s); m.set(c, (m.get(c) || 0) + n); } const V = H.v.map(q => [q[0], q[1], q[2], dz(H.do) - dz(q[3]) + 1]);   // VEN, kursy, dni w trasie, dni od odbioru
      o.h = { od: dz(H.od), do: dz(H.do), n: H.n, poc: H.poc, k: naj(V, q => q[1]), d: naj(V.filter(q => q[3] >= 100), q => q[2] / q[3]), s: H.s.map(q => [q[0], q[1], dz(q[2]), dz(q[3])]), p: H.p.map(q => [q[0].toLowerCase(), q[1], q[2]]), m: naj([...m], q => q[1]), r: [dz(H.r[0]), H.r[1]],
        rok: { d: dz(H.rok.d), n: H.rok.n, l: (H.rok.l || []).map(q => [q[0], q[1].toLowerCase(), mia(q[2]), mia(q[3])]).filter(q => q[2] !== q[3]) }, pl: H.pl && H.pl[0] ? [H.pl[0], dz(H.pl[1])] : null };
    }
    return o;
  }
  async function zrob(D, dzis, oddech, hist, firm) {
    const W = window.VenMapaWidok, M = VM.create(D.siec), E = D.E, S = [], Sm = new Map(), R = [], Rm = new Map(), miej = {}, dni = {}, etyk = {}; let exp = null, mies = null; const fl = [];
    for (let day = dzis; day < dzis + DNI; day++) {
      if (oddech) await oddech();
      const DB = D.przelicz(day), dl = { q: E.allQuattroVens(DB), l: E.allLedatelVens(DB) }, akt = []; if (exp === null) { exp = DB.exportAbs; try { mies = miesiac(D, M, DB, hist); } catch (e) { console.warn('statystyki miesiąca', e); } }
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
        if (day === dzis && E.firmOf(v) === 'Q') { const s = r && r.status, g = r && (r.gaps || []).find(q => q.open), wp = (DB.byVen[v] || []).filter(x => !x.predicted).concat((DB.repairByVen && DB.repairByVen[v]) || []).map(x => x.day); fl.push([v, s === 'jezdzi' ? 'j' : s === 'wylaczony' ? 'w' : s === 'stoi' ? (r.repair ? r.repair.producent ? 'p' : 'n' : 's') : 'b', g ? g.cityPretty : '', wp.length ? Math.max(...wp) : null]); }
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
    let fir = null; try { fir = firma(D, M, dzis, firm, fl); } catch (e) { console.warn('ciekawostki o firmie', e); }
    return { wer: WER, exp, mies, tydz: (hist && hist.tydz) || null, fir, dni, R, S, miej, etyk, pk, siec: { g, b, pl: D.siec.pl } };
  }
  // rozpakowanie na mapie: te same nazwy pól, jakich używa rysowanie
  function czytaj(o) {
    // trasy i kursy rozpakowywane pojedynczo, tylko dla dnia, który jest na ekranie (mało pamięci)
    let S = [], R = [], ost = null;
    const trasa = (n) => S[n] || (S[n] = ((s) => { const p = [], stops = []; for (let i = 0; i < s.p.length; i += 3) p.push([s.p[i], s.p[i + 1], s.p[i + 2], 0]); for (let i = 0; i < s.s.length; i += 3) stops.push({ n: s.s[i], i: s.s[i + 1], j: s.s[i + 2] }); return { p, stops }; })(o.S[n]));
    const kurs = (n) => R[n] || (R[n] = ((r) => { const B = []; if (r[8]) for (let i = 0; i < r[8].length; i += 2) B.push([r[8][i], r[8][i + 1]]); const x = { key: r[0], depAbs: r[1], arrAbs: r[2], from: r[3], to: r[4], nm: r[5], tech: !!(r[6] & 1), predicted: !!(r[6] & 2), timeUnknown: !!(r[6] & 4), estimated: !!(r[6] & 8), B }; Object.defineProperty(x, 'T', { get: () => r[7] < 0 ? null : trasa(r[7]) }); return x; })(o.R[n]));
    const D2 = (n) => new Date(n * 864e5), d2 = (n) => String(n).padStart(2, '0');
    const E = { clock: (m) => { const x = ((Math.round(m) % DAY) + DAY) % DAY; return d2(Math.floor(x / 60)) + ':' + d2(x % 60); }, dayLabel: (n) => d2(D2(n).getUTCDate()) + '.' + d2(D2(n).getUTCMonth() + 1), dowLabel: (n) => ['nd', 'pn', 'wt', 'śr', 'cz', 'pt', 'sb'][D2(n).getUTCDay()],
      firmOf: (v) => /^F/i.test(String(v)) ? 'L' : 'Q', venLabel: (d, v) => o.etyk[v] || 'VEN ' + v, prettyStation: (s) => s, prettyCity: (s) => o.etyk['#' + s] || s };
    const par = (a) => { const p = []; for (let i = 0; i < a.length; i += 2) p.push([a[i], a[i + 1]]); return p; }, st = {}, nd = []; for (const c in o.pk) { st[c] = nd.length; nd.push(o.pk[c]); }
    const M = { net: { pl: o.siec.pl }, nd, st, ed: o.siec.g.map(() => [0, 0, 0, 100]).concat(o.siec.b.map(() => [0, 0, 0, 0])), pts: o.siec.g.concat(o.siec.b).map(par), gotowe: true };
    return { E, M, miejsce: (n) => o.miej[n] || null, dzien: (d) => { if (d !== ost) { ost = d; S = []; R = []; } const x = o.dni[d]; return x && { n: x.n, akt: x.akt.map(a => ({ v: a[0], r: null, tl: a[1].map(kurs) })) }; }, exp: o.exp, mies: o.mies || null, tydz: o.tydz || null, fir: o.fir || null };
  }
  window.VenPlan = { zrob, czytaj, grupa, WER, DNI, STAT, _mies: miesiac };
})();
