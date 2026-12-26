// Strona w tle narzędzia: liczy plan dla mapy i zapisuje go w bazie. Nic nie pokazuje.
(async function () {
  'use strict';
  const V = window.VenBaza, D = window.VenDane; let w = 'blad';
  try {
    const k = new URLSearchParams(location.search).get('k'); await D.ustawZegar(); await D.silnik(); await D.pliki(); if (!D.P.grex) throw new Error('brak GREX-a');
    const z = ['grex', 'dodatek', 'pamiec'].map(n => D.P[n] ? D.P[n].wer : '-'), dz = Math.floor(D.teraz() / 1440), klucz = [z.join('|'), D.W.narzedzie, D.W.siec, window.VenPlan.WER, dz].join('|');
    const b64 = V.gz(JSON.stringify(window.VenPlan.zrob(D, dz))), ver = Date.now().toString(36) + Math.random().toString(36).slice(2, 6), N = 180000, n = Math.ceil(b64.length / N);
    for (let i = 0; i < n; i++) await V.db.doc('czesci/plan_' + ver + '_' + i).set({ d: b64.slice(i * N, (i + 1) * N) });
    await V.db.doc('pliki/plan').set({ ver, parts: n, uploadedAt: Date.now(), meta: { klucz, zrodla: z, od: dz, do: dz + window.VenPlan.DNI - 1, bajty: b64.length } });
    await V.sb.from('dokumenty').delete().like('sciezka', 'czesci/plan_%').not('sciezka', 'like', 'czesci/plan_' + ver + '_%'); w = 'ok';
  } catch (e) { console.warn('plan mapy', e); w = 'blad: ' + (e && e.message || e); }
  parent.postMessage({ venPlan: w }, location.origin);
})();
