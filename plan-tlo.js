// Strona w tle narzędzia: liczy plan dla mapy i zapisuje go w bazie. Nic nie pokazuje.
(async function () {
  'use strict';
  const V = window.VenBaza, D = window.VenDane; let w = 'blad';
  const aktualny = async (z, dz) => { const p = await V.db.doc('pliki/plan').get(), m = p.exists && p.data().meta; return !!m && m.wer === window.VenPlan.WER && m.zrodla.join('|') === z.join('|') && m.od === dz; };
  const zrodla = async () => { const r = await V.sb.from('dokumenty').select('sciezka,ver').like('sciezka', 'pliki/%'); if (r.error) throw r.error; return ['grex', 'dodatek', 'pamiec'].map(n => (r.data.find(x => x.sciezka === 'pliki/' + n) || {}).ver || '-'); };
  async function licz() {
    await D.ustawZegar(); const dz = Math.floor(D.teraz() / 1440);
    if (await aktualny(await zrodla(), dz)) return 'jest';   // ktoś inny już policzył
    await D.silnik(); await D.pliki(); if (!D.P.grex) throw new Error('brak GREX-a');
    const z = ['grex', 'dodatek', 'pamiec'].map(n => D.P[n] ? D.P[n].wer : '-');
    // krótka przerwa między dniami, żeby narzędzie się nie zacinało
    const o = await window.VenPlan.zrob(D, dz, () => V.spij(60)), b64 = V.gz(JSON.stringify(o));
    if (await aktualny(z, dz)) return 'jest';
    const ver = Date.now().toString(36) + Math.random().toString(36).slice(2, 6), N = 180000, n = Math.ceil(b64.length / N);
    for (let i = 0; i < n; i++) await V.db.doc('czesci/plan_' + ver + '_' + i).set({ d: b64.slice(i * N, (i + 1) * N) });
    await V.db.doc('pliki/plan').set({ ver, parts: n, uploadedAt: Date.now(), meta: { wer: window.VenPlan.WER, zrodla: z, od: dz, do: dz + window.VenPlan.DNI - 1, bajty: b64.length } });
    // kasowane tylko części starsze niż 15 minut: świeże może właśnie zapisywać druga osoba albo czytać mapa
    const c = await V.sb.rpc('czas'); if (!c.error) await V.sb.from('dokumenty').delete().like('sciezka', 'czesci/plan_%').not('sciezka', 'like', 'czesci/plan_' + ver + '_%').lt('kiedy', new Date(Date.parse(c.data) - 9e5).toISOString());
    return 'ok';
  }
  // w jednej przeglądarce (kilka kart) liczy tylko jedna
  try { w = navigator.locks ? await navigator.locks.request('ven-plan', licz) : await licz(); } catch (e) { console.warn('plan mapy', e); w = 'blad: ' + (e && e.message || e); }
  parent.postMessage({ venPlan: w }, location.origin);
})();
