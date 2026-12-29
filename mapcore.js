// Silnik mapy: sieć linii (z mapy PKP PLK), trasy pociągów i położenie wagonu w czasie
(function (R) {
  'use strict';
  const PTKM = 5.62;            // punktów mapy na 1 km linii
  const fold = (s) => String(s || '').toLowerCase().replace(/[ąćęłńóśźż]/g, c => ({ 'ą': 'a', 'ć': 'c', 'ę': 'e', 'ł': 'l', 'ń': 'n', 'ó': 'o', 'ś': 's', 'ź': 'z', 'ż': 'z' }[c])).replace(/[^a-z0-9]+/g, ' ').trim();
  // nazwa z Dodatku / GREX-a → punkt na mapie (najpierw całe wyrażenie, potem miasto)
  const ALIAS = [
    [/^krak(ow)?( pra| prb| prokocim| plaszow| pl\b)/, 'Kraków Płaszów'], [/^krak/, 'Kraków Gł.'],
    [/^warszaw\w* (gda)/, 'Warszawa Gdańska'], [/^warszaw\w* wsch/, 'Warszawa Wschodnia'], [/^warszaw\w* (centr|srod)/, 'Warszawa Centralna'], [/^centr/, 'Warszawa Centralna'],
    [/^warszaw\w* zach/, 'Warszawa Zachodnia'], [/^warszaw\w* groch/, 'Warszawa Grochów'], [/^warszaw\w* (gl|tow)/, 'Warszawa Gł.'], [/^warszaw\w* sluz/, 'Warszawa Służewiec'], [/^warszaw/, 'Warszawa Centralna'],
    [/^cmk/, 'CMK'], [/^szczecin port/, 'Szczecin Port Centralny'], [/^szczecin dabie/, 'Szczecin Dąbie'], [/^szczecin( |$)/, 'Szczecin Gł.'], [/^gdynia post/, 'Gdynia Postojowa'], [/^gdynia/, 'Gdynia Gł.'], [/^gdansk/, 'Gdańsk Gł.'],
    [/^lodz widz/, 'Łódź Widzew'], [/^lodz fabr/, 'Łódź Fabryczna'], [/^lodz choj/, 'Łódź Chojny'], [/^lodz/, 'Łódź Kaliska'], [/^poznan/, 'Poznań Gł.'], [/^wroclaw/, 'Wrocław Gł.'], [/^bydg/, 'Bydgoszcz Gł.'], [/^torun/, 'Toruń Gł.'],
    [/^ostrow w/, 'Ostrów Wlkp.'], [/^ostrow maz/, 'Ostrów Maz.'], [/^ostrowiec sw/, 'Ostrowiec Św.'], [/^inowroclaw/, 'Inowrocław'], [/^zielona/, 'Zielona Góra'], [/^gorzow/, 'Gorzów Wlkp.'], [/^bielsko|^b b /, 'Bielsko-Biała'], [/^czestochowa str/, 'Częstochowa Stradom'], [/^czestochowa/, 'Częstochowa'],
    [/^sosnowiec dan/, 'Sosnowiec Dańdówka'], [/^sosnowiec/, 'Sosnowiec Gł.'], [/^katowice/, 'Katowice'], [/^opoczno/, 'Opoczno Płd.'], [/^opole/, 'Opole Gł.'], [/^olsztyn( |$)/, 'Olsztyn Gł.'], [/^lublin( |$)/, 'Lublin Gł.'], [/^przemysl bak/, 'Przemyśl Bakończyce'], [/^przemysl/, 'Przemyśl'], [/^mostiska/, 'Przemyśl'],
    [/^stalowa/, 'Stalowa Wola Rozwadów'], [/^wloszczowa p/, 'Włoszczowa Płn.'], [/^wloszczowa/, 'Włoszczowa'], [/^kalwaria/, 'Kalwaria Zebrz.'], [/^sucha/, 'Sucha Beskidzka'], [/^kedzierzyn/, 'Kędzierzyn-Koźle'], [/^piotrk?ow/, 'Piotrków Tryb.'], [/^tomaszow maz/, 'Tomaszów Maz.'],
    [/^skarzysko/, 'Skarżysko-Kam.'], [/^chelm wsch/, 'Chełm Wschodni'], [/^chelm/, 'Chełm'], [/^walbrzych g/, 'Wałbrzych Gł.'], [/^walbrzych/, 'Wałbrzych Miasto'], [/^jaworzyna/, 'Jaworzyna Śl.'], [/^klodzko/, 'Kłodzko Miasto'], [/^kamieniec/, 'Kamieniec Ząbk.'], [/^krynica/, 'Krynica-Zdrój'], [/^jablonowo/, 'Jabłonowo Pom.'], [/^runowo/, 'Runowo Pom.'],
    [/^dabrowa g/, 'Dąbrowa Górnicza'], [/^czechowice/, 'Czechowice-Dziedzice'], [/^nowy dwor/, 'Nowy Dwór Maz.'], [/^grodzisk maz/, 'Grodzisk Maz.'], [/^slup[cs]k/, 'Słupsk'], [/^elk$/, 'Ełk'], [/^frankfurt/, 'Rzepin'], [/^nowy sacz/, 'Nowy Sącz'], [/^nowy targ/, 'Nowy Targ'], [/^mock/, 'Mockava'], [/^pulawy/, 'Puławy']
  ];
  function create(net) {
    const nd = net.nd, ed = net.ed, adj = nd.map(() => []);
    ed.forEach((e, i) => { adj[e[0]].push(i); adj[e[1]].push(i); });
    const pts = ed.map(e => { const p = [nd[e[0]]]; for (let i = 0; i < e[6].length; i += 2) p.push([e[6][i] / 2, e[6][i + 1] / 2]); p.push(nd[e[1]]); return p; });
    const ang = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]);
    // kierunek wyjazdu z węzła a / wjazdu do węzła b – do kary za ostry skręt (pociąg nie zawraca na rozjeździe)
    const far = (P, rev) => { const Q = rev ? P[P.length - 1] : P[0]; let k = 1, r = null; for (; k < P.length; k++) { r = rev ? P[P.length - 1 - k] : P[k]; if (Math.hypot(r[0] - Q[0], r[1] - Q[1]) > 2) break; } return ang(Q, r); };
    const out0 = pts.map(P => far(P, false)), out1 = pts.map(P => far(P, true));
    const st = {}; for (const [n, i] of net.st) st[n] = i;
    const byF = {}; for (const n in st) byF[fold(n)] = n;
    const names = Object.keys(st).map(n => [fold(n), n]);
    function place(raw) {
      const f = fold(String(raw || '').replace(/\b(SPB|KGA|KGB)\b/g, ''));
      if (!f) return null;
      for (const [re, n] of ALIAS) if (re.test(f) && st[n] !== undefined) return n;
      if (byF[f]) return byF[f];
      // po samym pierwszym słowie tylko wtedy, gdy drugie nie mówi czego innego (Nowy Tomyśl to nie Nowy Targ, a „Ostrowiec” między Mońkami i Grajewem to literówka: Osowiec)
      if (/^ostrowiec/.test(f)) return null;
      const [w, w2] = f.split(' '), zg = (q) => !q || !w2 || q.startsWith(w2) || w2.startsWith(q) || (q === 'wlkp' && /^wielkop/.test(w2)) || /^(gl|gr|gt|tow|miasto|wsch|zach|pol)/.test(w2);
      const hit = names.find(x => f.startsWith(x[0] + ' ')) || (w.length >= 4 && names.find(x => { const q = x[0].split(' '); return q[0] === w && zg(q[1]); }));
      return hit ? hit[1] : null;
    }
    // Dijkstra po krawędziach (stan = krawędź + kierunek), koszt = czas jazdy [min]
    const memo = new Map();
    function leg(a, b) {
      const key = a + '>' + b; if (memo.has(key)) return memo.get(key);
      if (a === b) return [];
      const D = new Float64Array(ed.length * 2).fill(Infinity), prev = new Int32Array(ed.length * 2).fill(-1), done = new Uint8Array(ed.length * 2);
      const H = []; const push = (c, s) => { H.push([c, s]); let i = H.length - 1; while (i) { const p = (i - 1) >> 1; if (H[p][0] <= H[i][0]) break; [H[p], H[i]] = [H[i], H[p]]; i = p; } };
      const pop = () => { const t = H[0], l = H.pop(); if (H.length) { H[0] = l; let i = 0; for (;;) { let m = i, x = 2 * i + 1; if (x < H.length && H[x][0] < H[m][0]) m = x; if (x + 1 < H.length && H[x + 1][0] < H[m][0]) m = x + 1; if (m === i) break; [H[m], H[i]] = [H[i], H[m]]; i = m; } } return t; };
      const cost = (i) => ed[i][2] / PTKM / ed[i][3] * 60 + .02;
      for (const i of adj[a]) { const s = i * 2 + (ed[i][0] === a ? 0 : 1); D[s] = cost(i); push(D[s], s); }
      let end = -1;
      while (H.length) {
        const [c, s] = pop(); if (done[s]) continue; done[s] = 1;
        const i = s >> 1, r = s & 1, v = r ? ed[i][0] : ed[i][1];
        if (v === b) { end = s; break; }
        const inA = (r ? out0[i] : out1[i]) + Math.PI;
        for (const j of adj[v]) {
          if (j === i) continue;
          const q = ed[j][0] === v ? 0 : 1; const t = j * 2 + q; if (done[t]) continue;
          let d = Math.abs(((q ? out1[j] : out0[j]) - inA) % (2 * Math.PI)); if (d > Math.PI) d = 2 * Math.PI - d;
          const k = c + cost(j) + (d > 1.9 ? 25 : d > 1.2 ? 3 : 0);
          if (k < D[t]) { D[t] = k; prev[t] = s; push(k, t); }
        }
      }
      let res = null;
      if (end >= 0) { res = []; for (let s = end; s >= 0; s = prev[s]) res.push(s); res.reverse(); }
      memo.set(key, res); return res;
    }
    // tędy pociągi jeżdżą naprawdę, choć najszybsza droga po mapie wypada inaczej (a stacji po drodze nie ma w rozkładzie): Opole – Częstochowa przez Lubliniec, nie przez Strzelce Opolskie (29.12.2026)
    const przez = {}; for (const [a, b, c] of [['Opole Gł.', 'Częstochowa Stradom', 'Lubliniec'], ['Opole Gł.', 'Częstochowa', 'Lubliniec']]) if ([a, b, c].every(n => st[n] !== undefined)) { przez[st[a] + '>' + st[b]] = st[c]; przez[st[b] + '>' + st[a]] = st[c]; }
    const odcinek = (a, b) => { const c = przez[a + '>' + b]; if (c === undefined) return leg(a, b); const x = leg(a, c), y = leg(c, b); return x && y ? x.concat(y) : leg(a, b); };
    // trasa przez listę punktów → { p: [[x,y,min,km]…], stops: [{n,i}] }  (min = czas jazdy bez skalowania)
    function path(list, dwell) {
      const P = [], stops = []; let t = 0, km = 0;
      const add = (x, y, v) => { const l = P[P.length - 1]; if (l) { const d = Math.hypot(x - l[0], y - l[1]) / PTKM; if (d < 1e-6) return; km += d; t += d / v * 60; } P.push([x, y, t, km]); };
      for (let k = 0; k < list.length; k++) {
        const n = st[list[k]];
        if (k) {
          const L = odcinek(st[list[k - 1]], n); if (!L) return null;
          for (const s of L) { const i = s >> 1, Q = s & 1 ? pts[i].slice().reverse() : pts[i]; for (const q of Q) add(q[0], q[1], ed[i][3]); }
        } else add(nd[n][0], nd[n][1], 60);
        const i0 = P.length - 1;
        const dw = k && k < list.length - 1 && list[k] !== 'CMK' ? (dwell === undefined ? 4 : dwell) : 0;
        if (dw) { t += dw; const l = P[i0]; P.push([l[0], l[1], t, km]); }
        stops.push({ n: list[k], i: i0, j: P.length - 1 });
      }
      return { p: P, stops, km };
    }
    return { net, nd, ed, pts, st, place, leg, path, fold };
  }
  // stacje pośrednie z zestawień Dodatku B („Krzyż - Poznań Gł. - Konin – …”)
  function viaIndex(dod) {
    if (!dod || dod.__via) return dod && dod.__via || new Map();
    const V = new Map();
    try {
      const sh = dod.src && dod.src.sheets.find(s => /^zestawienia$/i.test(String(s.n).trim()));
      const rows = new Map(); if (sh) for (const r of sh.r) rows.set(r[0], r);
      const seen = new Set();
      for (const k in dod.zest) for (const e of dod.zest[k]) {
        if (seen.has(e) || !e.row) continue; seen.add(e);
        const toks = [];
        for (let r = e.row; r < e.row + 9; r++) {
          const row = rows.get(r); if (!row) continue;
          const cells = []; for (let i = 1; i + 1 < row.length; i += 2) if (row[i] < 19 && typeof row[i + 1] === 'string') cells.push(row[i + 1].trim());
          if (/^poci[aą]g kursuje/i.test(cells[0] || '')) break;
          for (const c of cells) toks.push(c);
        }
        const list = [];
        for (const c of toks) for (const p of c.split(/\s+-\s*|\s*-\s+/)) {
          const x = p.replace(/\*+\)?/g, ' ').replace(/\d{1,2}:\d{2}/g, ' ').trim(); if (!/[A-Za-zŁŚŻ]{2}/.test(x)) continue;
          list.push(x.split(/\s*\/\s*/)[0].trim());
        }
        V.set(e, list);
      }
    } catch (err) { console.warn('stacje pośrednie', err); }
    Object.defineProperty(dod, '__via', { value: V, enumerable: false, configurable: true });
    return V;
  }
  const OBJAZD_DO = Math.floor(Date.UTC(2027, 0, 17) / 86400000);   // do 16.I.2027 pociągi jadą przez Warszawę Centralną zamiast Gdańskiej
  // Błąd w samym rozkładzie: stacje pośrednie zapisane od tyłu (Kraków – Puławy – Radom – Kielce – Miechów – Lublin) albo stacja z innej części Polski.
  // Sprawdzane tylko wtedy, gdy trasa jest dużo dłuższa od najkrótszej; zwykłe objazdy (Warszawa – Hajnówka – Białystok) zostają (29.12.2026).
  const popMemo = new Map();
  function popraw(M, l) {
    const key = l.join('|'); if (popMemo.has(key)) return popMemo.get(key);
    const km = (q) => { const p = M.path(q, 0); return p ? p.km : Infinity; }; let d = l.length > 2 ? km(l) : 0;
    if (d && d < Infinity && d > 1.3 * km([l[0], l[l.length - 1]])) {
      const r = [l[0]].concat(l.slice(1, -1).reverse(), [l[l.length - 1]]), dr = km(r); if (dr < .7 * d) { l = r; d = dr; }
      for (let k = 1; k < l.length - 1; k++) { const o = l.slice(0, k).concat(l.slice(k + 1)), x = km(o); if (d - x > 200) { l = o; d = x; k--; } }
    }
    popMemo.set(key, l); return l;
  }
  function routeList(M, dod, run) {
    const V = viaIndex(dod);
    const a = M.place(run.from), b = M.place(run.to);
    let es = []; for (const k of run.keys || []) for (const e of (dod.zest[k] || [])) if (es.indexOf(e) < 0) es.push(e);
    let best = null;
    for (const e of es) {
      const raw = (V.get(e) || []).length ? V.get(e) : e.stops.map(s => s.st);
      const obj = run.day < OBJAZD_DO && e.notes.some(n => /do 16\.I/.test(n.t) && /centr/i.test(n.t));
      let l = raw.map(M.place).filter(Boolean).map(n => n === 'Warszawa Gdańska' && obj ? 'Warszawa Centralna' : n);
      l = l.filter((n, i) => i === 0 || n !== l[i - 1]);
      if (l.length < 2) continue;
      if (!best || l.length > best.length) best = l;
    }
    if (!best) { for (const k of run.keys || []) for (const o of (dod.byKey && dod.byKey[k] || [])) { const l = dod.obiegi[o.oi].trains[o.ti].stops.map(s => M.place(s.st)).filter(Boolean); if (l.length >= 2 && (!best || l.length > best.length)) best = l; } }
    return { a, b, full: best && popraw(M, best) };
  }
  const city = (n) => n ? n.replace(/ (Gł\.|Płaszów|Gdańska|Wschodnia|Centralna|Zachodnia|Grochów|Służewiec|Port Centralny|Postojowa|Widzew|Fabryczna|Kaliska|Chojny|Bakończyce|Dąbie)$/, '') : n;
  // miasto wraca na listę po innych miastach (Wrocław – Jelenia Góra – Wrocław – Opole…): w rozkładzie zapisano razem dwie relacje pociągu, wagon tej pętli nie robi (29.12.2026)
  const bezPetli = (l) => { const o = []; for (const n of l) { const c = city(n), k = o.findIndex(q => city(q) === c); if (k >= 0 && o.slice(k).some(q => city(q) !== c)) o.length = k; o.push(n); } return o; };
  const tripMemo = new Map();
  function trip(M, dod, run) {
    const key = run.key + '|' + run.from + '|' + run.to + '|' + (run.day < OBJAZD_DO ? 1 : 0) + '|' + (dod.title || '');
    if (tripMemo.has(key)) return tripMemo.get(key);
    const { a, b, full } = routeList(M, dod, run);
    let T = null;
    if (a && b) {
      let l = null;
      if (full && !run.tech) {
        const i = full.findIndex(n => city(n) === city(a));
        let j = -1; for (let k = full.length - 1; k >= 0; k--) if (city(full[k]) === city(b)) { j = k; break; }
        if (i >= 0 && j > i) l = [a].concat(full.slice(i, j + 1), [b]);
        else {
          // wagon jedzie tylko część trasy i jego stacji nie ma na liście – szukaj jej na przebiegu pociągu
          const F = M.path(full, 0);
          if (F) {
            const pos = (n) => { const q = M.nd[M.st[n]]; let bd = 1e9, bi = -1; F.p.forEach((p, k) => { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < bd) { bd = d; bi = k; } }); return bd < 25 ? bi : -1; };
            const pa = i >= 0 ? F.stops[i].i : pos(a), pb = j >= 0 ? F.stops[j].i : pos(b);
            // jeden koniec poza trasą pociągu: przez najbliższą mu stację z listy (Lublin – Chełm, choć pociąg jedzie z Lublina do Szczecina)
            const blisko = (L, n) => { let bd = Infinity, bk = -1; L.forEach((s, k) => { const p = M.path([s, n], 0); if (p && p.km < bd) { bd = p.km; bk = k; } }); return bk; };
            if (pa >= 0 && pb < 0 && j < 0) { const L = full.slice(Math.max(0, i >= 0 ? i : F.stops.findIndex(s => s.i > pa))); l = [a].concat(L.slice(0, blisko(L, b) + 1), [b]); }
            else if (pb >= 0 && pa < 0 && i < 0) { const L = F.stops.filter(s => s.i < pb).map(s => s.n); l = [a].concat(L.slice(Math.max(0, blisko(L, a))), [b]); }
            else if (pa >= 0 && pb > pa) l = [a].concat(F.stops.filter(s => s.i > pa && s.i < pb).map(s => s.n), [b]);
          }
        }
      }
      if (l && city(a) !== city(b)) l = [a].concat(bezPetli(l.slice(1, -1)), [b]);
      if (!l) l = [a, b];
      l = l.filter((n, i) => i === 0 || n !== l[i - 1]);
      // stacja postojowa tuż obok (np. Kraków Płaszów – Kraków Gł.) może być już na trasie: bez zawracania
      if (l.length > 2 && city(l[0]) === city(l[1]) && l[1] === l[0]) l.shift();
      T = M.path(l);
      if (!T) T = M.path([a, b]);
      if (T) T.list = l;
    }
    tripMemo.set(key, T); return T;
  }
  // Godziny na trasie: pewne są odjazd i przyjazd wagonu oraz stacje z godziną w Dodatku (obiegówka, zestawienie);
  // między nimi czas dzielony wg prędkości linii i postojów. Długi zapas przy stacji postojowej to stanie na głównej stacji.
  function schedule(M, dod, run, T) {
    const P = T.p, tot = run.arrAbs - run.depAbs, DAY = 1440, src = [];
    for (const k of run.keys || []) {
      for (const o of (dod.byKey && dod.byKey[k] || [])) src.push(dod.obiegi[o.oi].trains[o.ti].stops);
      for (const e of (dod.zest[k] || [])) src.push(e.stops);
    }
    const A = [];   // [indeks punktu trasy, min od odjazdu]
    const add = (i, t) => { const r = ((t - run.depAbs) % DAY + DAY) % DAY; if (i > 0 && i < P.length - 1 && r > 0 && r < tot) A.push([i, r]); };
    if (!run.tech && !run.timeUnknown) {
      for (let q = 1; q < T.stops.length - 1; q++) {
        const s = T.stops[q];
        for (const L of src) { const x = L.find(x => M.place(x.st) === s.n && x.t !== null && x.t !== undefined); if (x) { add(s.j, x.t); break; } }
      }
      const gd = M.net.gd || {};
      for (const n in gd) {
        const k = (run.keys || []).find(k => gd[n][k] !== undefined); if (!k) continue;
        const st = T.stops.find(s => s.n === n); let i = st ? st.j : -1;
        if (i < 0) { const c = M.nd[M.st[n]]; let bd = 4; P.forEach((p, j) => { const d = Math.hypot(p[0] - c[0], p[1] - c[1]); if (d < bd) { bd = d; i = j; } }); }
        if (i >= 0 && !A.some(a => a[0] === i)) add(i, gd[n][k]);
      }
      A.sort((a, b) => a[0] - b[0]);
    }
    A.unshift([0, 0]); A.push([P.length - 1, tot]);
    // godziny nierealne (inna trasa, błąd w rozkładzie) – pomijane: za szybko (> 175 km/h) albo wstecz
    for (let again = true; again;) {
      again = false;
      for (let i = 1; i < A.length; i++) {
        const dk = P[A[i][0]][3] - P[A[i - 1][0]][3], dt = A[i][1] - A[i - 1][1];
        if (dt < 0 || dk / Math.max(dt, 2) * 60 > 175) {
          const c = [i - 1, i].filter(x => x > 0 && x < A.length - 1); if (!c.length) break;
          const bad = (x) => { const a = A[x - 1], b = A[x + 1], f = (P[A[x][0]][2] - P[a[0]][2]) / ((P[b[0]][2] - P[a[0]][2]) || 1); return Math.abs(a[1] + f * (b[1] - a[1]) - A[x][1]); };
          c.sort((x, y) => bad(y) - bad(x)); A.splice(c[0], 1); again = true; break;
        }
      }
    }
    const B = [[0, 0]];   // [min modelu, min od odjazdu]
    const nameAt = (i) => { const s = T.stops.find(s => s.i <= i && i <= s.j); return s ? city(s.n) : null; };
    for (let i = 1; i < A.length; i++) {
      const [qa, ta] = A[i - 1], [qb, tb] = A[i], ma = P[qa][2], mb = P[qb][2], mm = mb - ma, dt = tb - ta;
      if (dt > mm * 1.4 + 6 && nameAt(qa) && nameAt(qa) === nameAt(qb)) {
        // stacja postojowa – stacja główna: zapas czasu to stanie na głównej stacji
        const go = mm * 1.4 + 2;
        if (i === 1) B.push([mb - 1e-6, ta + go]); else B.push([ma + 1e-6, tb - go]);
      }
      B.push([mb, tb]);
    }
    return B;
  }
  function posAt(T, B, rel) {
    let i = 1; while (i < B.length - 1 && B[i][1] < rel) i++;
    const a = B[i - 1], b = B[i], q = b[1] > a[1] ? Math.min(1, Math.max(0, (rel - a[1]) / (b[1] - a[1]))) : 1;
    return at(T, (a[0] + (b[0] - a[0]) * q) / (T.p[T.p.length - 1][2] || 1));
  }
  // godzina (min od odjazdu) na i-tym punkcie trasy
  function timeAt(T, B, m) { for (let i = 1; i < B.length; i++) if (m <= B[i][0] + 1e-9) { const a = B[i - 1], b = B[i], d = b[0] - a[0]; return a[1] + (d > 0 ? (m - a[0]) / d : 0) * (b[1] - a[1]); } return B[B.length - 1][1]; }
  // miejsce na trasie po ułamku czasu f (0…1)
  function at(T, f) {
    const P = T.p, tt = P[P.length - 1][2] * Math.min(1, Math.max(0, f));
    let lo = 0, hi = P.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P[m][2] <= tt) lo = m; else hi = m; }
    const A = P[lo], B = P[hi] || A, d = B[2] - A[2], q = d > 1e-9 ? (tt - A[2]) / d : 0;
    return { x: A[0] + (B[0] - A[0]) * q, y: A[1] + (B[1] - A[1]) * q, i: lo, km: A[3] + (B[3] - A[3]) * q };
  }
  R.VenMapa = { create, viaIndex, trip, at, schedule, posAt, timeAt, city, fold, routeList, clear: () => tripMemo.clear() };
})(typeof window !== 'undefined' ? window : globalThis);
