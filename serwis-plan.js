// Gotowe zestawienie dla telefonów serwisantów (strona serwis/): postoje, nocowania i kursy automatów Quattro od wczoraj do 9 dni naprzód.
// Liczy je narzędzie razem z planem mapy (plan-tlo.js), tym samym silnikiem co zakładki VEN i Lokalizacje. Telefon tylko pokazuje.
// Celowo nie ma tu: Ledatela, źródeł informacji, trafności, obiegów ani niczego z plików PKP poza samymi godzinami i pociągami.
(function () {
  'use strict';
  const DAY = 1440, WER = 1, PRZOD = 9;
  // miasta z serwisantem – są na liście zawsze, także gdy akurat nic w nich nie stoi (jak w narzędziu)
  const MIASTA = ['Kraków', 'Warszawa', 'Łódź', 'Wrocław', 'Gdynia', 'Hel', 'Szczecin', 'Świnoujście', 'Kołobrzeg', 'Olsztyn', 'Białystok', 'Suwałki', 'Zielona Góra', 'Poznań', 'Lublin', 'Przemyśl', 'Piła', 'Bydgoszcz'];
  // jednostki, które od dawna stoją u producenta, a ostatni wpis mają gdzie indziej (VEN 150: decyzja użytkownika z 27.12.2026); znika samo po pierwszym nowym kursie
  const PRODUCENT = { 150: { po: '2026-12-28', miasto: 'Bydgoszcz', stacja: 'zakład PESA' } };
  const poc = (s) => String(s || '').replace(/\s*\(p[a-z]?\d{1,3}\)/gi, '').trim();   // „(px55)” – oznaczenie grupy, serwisantowi niepotrzebne
  function zrob(D, dz) {
    const E = D.E, DB = D.przelicz(dz), S = [], M = new Map(), T = (s) => { if (s === null || s === undefined || s === '') return -1; let i = M.get(s); if (i === undefined) { i = S.push(s) - 1; M.set(s, i); } return i; };
    const od = (dz - 2) * DAY, dok = (dz + PRZOD + 1) * DAY + 120, W = {}, ile = {};
    for (const x of E.WYKAZ_TAB) W[x.ven] = x;
    const vens = E.allQuattroVens(DB), wsz = [...new Set(vens.concat(Object.keys(W)))].sort((a, b) => a - b), V = [];
    for (const v of wsz) {
      const ma = vens.indexOf(v) >= 0, r = ma ? E.analyzeVen(DB, v, dz + PRZOD - 2) : null, ed = /\((ED-\d+)\)/.exec(E.venLabel(DB, v)), G = [], K = [];
      let nr = ''; if (ma) for (const x of DB.byVen[v]) if (x.wagon && !x.predicted) nr = x.wagon; if (!nr && W[v] && W[v].typ === 'COMBO') nr = W[v].nr;
      if (r) {
        const pr = PRODUCENT[v];
        if (pr && !DB.byVen[v].some(x => !x.predicted && x.day >= Date.parse(pr.po) / 864e5)) G.push([T(pr.miasto), T(pr.stacja), 0, 0, 6, 1, -1, -1, -1, -1, -1]);
        else for (const g of r.gaps) {
          if (!g.open && g.end <= od) continue; if (g.start >= dok) continue;
          const dlugo = !g.open && g.dur >= 30 * 60, kind = g.repair && (g.open || dlugo) ? 4 : g.open ? (g.unknownNext ? 5 : 3) : { przystanek: 0, postoj: 1, nocowanie: 2 }[g.kind];
          let start = g.start, fl = (g.startUnknown ? 1 : 0) + (g.endUnknown ? 2 : 0) + (g.estimated || g.depEstimated ? 4 : 0) + (dlugo ? 8 : 0);
          if (g.repair && g.open) { start = g.repair.since * DAY; fl |= 1; }
          const prz = r.timeline.find(x => x.arrAbs === g.start && !x.tech), bezp = !g.viaTech && !g.repair && !g.unrecorded;
          let arr = poc(g.arrivedWith), dep = '';
          if (arr && !g.repair) { if (g.unrecorded) arr += ' (do: ' + g.unrecorded.to + '), potem przejazd techniczny'; else if (g.viaTech) arr += (g.techFrom ? ' (do: ' + g.techFrom + ')' : '') + ', potem przejazd techniczny'; }
          if (!g.open) { if (g.depTech) dep = 'przejazd techniczny do: ' + g.depTech + ', potem '; else if (g.techMove) dep = 'przejazd do: ' + g.techMove + ', potem '; dep += poc(g.depWith) || 'kurs'; }
          const alt = g.depAlt && !g.depConfirmed && g.depWith ? poc(g.depAlt.label) + ' → ' + g.depAlt.to : '', st = (g.repair && g.repair.remtrak) || g.remtrak ? 'REMTRAK' : g.station && g.station !== g.cityPretty ? g.station : '';
          G.push([T(g.cityPretty), T(st), start, g.open ? 0 : g.end, kind, fl, T(arr), bezp && prz ? T(E.prettyCity(prz.from)) : -1, T(dep), g.open ? -1 : T(g.depTo), T(alt)]);
        }
        for (const x of r.timeline) if (x.depAbs !== null && x.arrAbs !== null && x.arrAbs > od && x.depAbs < dok) K.push([x.depAbs, x.arrAbs, T(x.tech ? 'przejazd techniczny' : poc(E.trainLabel(DB, x)) || 'kurs'), T(E.prettyCity(x.from)), T(E.prettyCity(x.to)), x.estimated ? 1 : 0]);
      }
      V.push([+v, ed ? ed[1] : '', String(nr).replace(/\s+/g, ' ').trim().replace(/^50\s*51\s*/, ''), G, K]);
    }
    return { w: WER, akt: D.P.grex.uploadedAt, dz, od: dz - 1, do: dz + PRZOD, s: S, v: V, m: MIASTA };
  }
  window.VenSerwis = { zrob, WER };
})();
