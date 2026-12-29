// Strona w tle narzędzia: liczy plan dla mapy i zapisuje go w bazie. Nic nie pokazuje.
(async function () {
  'use strict';
  const V = window.VenBaza, D = window.VenDane; let w = 'blad';
  const aktualny = async (z, dz) => { const p = await V.db.doc('pliki/plan').get(), m = p.exists && p.data().meta; return !!m && m.wer === window.VenPlan.WER && m.zrodla.join('|') === z.join('|') && m.od === dz && m.stat === window.VenPlan.STAT; };
  // historia do statystyk: bieżący miesiąc (przez pierwsze 3 dni miesiąca cały poprzedni) i użycie w dni tygodnia z 12 tygodni.
  // Czeka, aż ostatni GREX trafi do historii w całości: długi plik zapisuje się porcjami, więc musi być jego pierwszy i ostatni dzień (albo od 15 s nic już nie przybywa).
  async function historia(dz) {
    try {
      const g = D.P.grex.meta, l = g.last || g, pl = l.name, dt = (n) => new Date(n * 864e5).toISOString().slice(0, 10); let ile = 0, bez = 0;
      for (let i = 0; pl && i < 48; i++) {
        const r = await V.sb.from('historia_pliki').select('od,do').eq('plik', pl).limit(1000); if (r.error) break; const q = r.data.filter(x => x.od);
        if (q.some(x => x.od <= dt(l.from)) && q.some(x => x.do >= dt(l.to))) break; if (r.data.length && r.data.length === ile) { if (++bez >= 3) break; } else bez = 0; ile = r.data.length; if (!ile && i >= 12) break; await V.spij(5000);
      }
      const d = new Date(dz * 864e5), p = d.getUTCDate() <= 3 ? 1 : 0, iso = (m, n) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + m, n)).toISOString().slice(0, 10);
      const r = await V.sb.rpc('historia_okres', { p_od: iso(-p, 1), p_do: iso(1 - p, 0) }); if (r.error) throw r.error;
      const t = await V.sb.rpc('historia_dni_tygodnia', { p_tygodni: 12 }); if (t.error) console.warn('dni tygodnia', t.error); return Object.assign({}, r.data, { tydz: t.error ? null : t.data });
    } catch (e) { console.warn('historia do statystyk', e); return null; }
  }
  // dane do ciekawostek o firmie: historia GREX-a (każdy automat od dnia odbioru z Wykazu), pracownicy, magazyny, trafność. Czego nie uda się pobrać, tego na mapie po prostu nie ma.
  async function firma(dz) {
    const d = async (p) => { try { const x = await V.db.doc(p).get(); return x.exists ? x.data() : null; } catch (e) { console.warn(p, e); return null; } }, odb = {};
    for (const w of D.E.WYKAZ_TAB || []) { const m = /^(\d\d)\.(\d\d)\.(\d{4})/.exec(w.data || ''); if (m) odb[w.ven] = m[3] + '-' + m[2] + '-' + m[1]; }
    const h = async () => { try { const r = await V.sb.rpc('historia_ciekawe', { p_odbior: odb, p_dzis: new Date(dz * 864e5).toISOString().slice(0, 10) }); if (r.error) throw r.error; return r.data; } catch (e) { console.warn('historia do ciekawostek', e); return null; } };
    const [hc, prac, lok, nauka, pt] = await Promise.all([h(), d('rejestr/osobowe_pracownicy'), d('rejestr/wymiana_lokalizacje'), d('nauka/podsumowanie'), d('nauka/ptaszki')]); return { hc, prac, lok, nauka, pt };
  }
  const zrodla = async () => { const r = await V.sb.from('dokumenty').select('sciezka,ver').like('sciezka', 'pliki/%'); if (r.error) throw r.error; const w = {}; for (const x of r.data) w[x.sciezka.slice(6)] = x.ver; return V.zrodla(w); };
  async function licz() {
    await D.ustawZegar(); const dz = Math.floor(D.teraz() / 1440);
    if (await aktualny(await zrodla(), dz)) return 'jest';   // ktoś inny już policzył
    await D.silnik(); await D.pliki(); if (!D.P.grex) throw new Error('brak GREX-a');
    const w = {}; for (const n of ['grex', 'dodatek', 'pamiec', 'dodatek_a']) w[n] = D.P[n] && D.P[n].wer; const z = V.zrodla(w);
    // krótka przerwa między dniami, żeby narzędzie się nie zacinało
    const o = await window.VenPlan.zrob(D, dz, () => V.spij(60), await historia(dz), await firma(dz)), b64 = V.gz(JSON.stringify(o));
    if (await aktualny(z, dz)) return 'jest';
    // zestawienie dla telefonów serwisantów, przed planem: gdy plan jest aktualny, ono też
    try { await V.db.doc('czesci/serwis').set(window.VenSerwis.zrob(D, dz)); } catch (e) { console.warn('zestawienie dla serwisantów', e); }
    const ver = Date.now().toString(36) + Math.random().toString(36).slice(2, 6), N = 180000, n = Math.ceil(b64.length / N);
    for (let i = 0; i < n; i++) await V.db.doc('czesci/plan_' + ver + '_' + i).set({ d: b64.slice(i * N, (i + 1) * N) });
    await V.db.doc('pliki/plan').set({ ver, parts: n, uploadedAt: Date.now(), meta: { wer: window.VenPlan.WER, stat: window.VenPlan.STAT, zrodla: z, od: dz, do: dz + window.VenPlan.DNI - 1, bajty: b64.length } });
    // kasowane tylko części starsze niż 15 minut: świeże może właśnie zapisywać druga osoba albo czytać mapa
    const c = await V.sb.rpc('czas'); if (!c.error) await V.sb.from('dokumenty').delete().like('sciezka', 'czesci/plan_%').not('sciezka', 'like', 'czesci/plan_' + ver + '_%').lt('kiedy', new Date(Date.parse(c.data) - 9e5).toISOString());
    return 'ok';
  }
  // w jednej przeglądarce (kilka kart) liczy tylko jedna
  try { w = navigator.locks ? await navigator.locks.request('ven-plan', licz) : await licz(); } catch (e) { console.warn('plan mapy', e); w = 'blad: ' + (e && e.message || e); }
  parent.postMessage({ venPlan: w }, location.origin);
})();
