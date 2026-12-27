// Historia przejazdów do statystyk: po każdym wgraniu GREX-a dni z pliku trafiają do tabeli „historia” (tylko fakty z GREX-a, bez prognoz). Na mapie widać z niej tylko podsumowania (plan.js: miesiac).
(function () {
  'use strict';
  const V = window.VenBaza, DAY = 864e5, iso = (d) => new Date(d * DAY).toISOString().slice(0, 10);
  const eksport = (n) => { const m = /(20\d\d-\d\d-\d\d)_(\d\d)(\d\d)(\d\d)/.exec(n || ''); return m ? m[1] + 'T' + m[2] + ':' + m[3] + ':' + m[4] : null; };
  function wiersze(runs) {
    const byl = new Set(), W = [];
    for (const r of runs) {
      if (r.predicted || !r.vend) continue; const q = /quattro/i.test(r.model) && /^\d+$/.test(r.vend), l = !q && /ledatel/i.test(r.model) && /\d/.test(r.vend); if (!q && !l) continue;
      const v = q ? String(+r.vend) : 'F' + r.vend.replace(/\D/g, ''), k = [v, r.wagon, r.day, r.key, r.fromN, r.toN].join('|'); if (byl.has(k)) continue; byl.add(k);
      W.push({ d: iso(r.day), f: q ? 'Q' : 'L', v, p: String(r.key || r.nrT || r.name || '?'), n: r.nrT, z: String(r.name || '').replace(/\s*\([A-Z]{1,2}\d{1,3}\)\s*$/i, ''), a: r.from, b: r.to, w: r.wagon, s: r.seria, t: r.tech ? 1 : 0, m: r.inCity ? 1 : 0, o: r.ord });
    }
    return W.sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0);
  }
  async function zapisz(runs, plik) {
    const W = wiersze(runs), e = eksport(plik); let i = 0;
    // długi plik w porcjach po ok. 4000 kursów, zawsze całymi dniami, od najnowszych (gdyby ktoś zamknął stronę w połowie, zabraknie najstarszych)
    const P = []; while (i < W.length) { let j = Math.min(W.length, i + 4000); while (j < W.length && W[j].d === W[j - 1].d) j++; P.unshift([i, j]); i = j; }
    for (const [i, j] of P) { let r; for (let n = 0; n < 4; n++) { if (n) await V.spij(4000 * n); r = await V.sb.rpc('zapisz_historie', { p_plik: plik, p_eksport: e, p_wiersze: W.slice(i, j) }); if (!r.error) break; } if (r.error) throw r.error; }
  }
  // wywoływane przez narzędzie zaraz po wgraniu GREX-a: cały plik, zanim narzędzie przytnie go do 14 dni
  let praca = Promise.resolve();
  window.VenHistoria = (all, plik) => { const kopia = wiersze(all).length ? all.map(r => Object.assign({}, r)) : []; praca = praca.then(() => zapisz(kopia, plik)).catch(e => console.warn('historia', e)); return praca; };
  // po otwarciu narzędzia: gdy ostatniego GREX-a nie ma jeszcze w historii (np. zerwane połączenie), uzupełnij z zapisanych danych
  V.historiaNadrob = () => { praca = praca.then(async () => {
    const s = await V.db.doc('pliki/grex').get(); if (!s.exists) return; const m = s.data().meta || {}, l = m.last || { name: m.name, from: m.from, to: m.to };
    const r = await V.sb.from('historia_pliki').select('plik').eq('plik', l.name).limit(1); if (r.error) throw r.error; if (r.data.length) return;
    const c = await V.sb.from('historia_pliki').select('plik').limit(1); if (c.error) throw c.error;
    const od = c.data.length ? l.from : m.to - 13, g = await V.plik('pliki/grex'); await zapisz(JSON.parse(g.json).filter(x => x.day >= od && x.day <= m.to), l.name);
  }).catch(e => console.warn('historia', e)); return praca; };
  V._hist = { wiersze, eksport };
})();
