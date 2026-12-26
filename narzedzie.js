// Główna strona: po zalogowaniu wczytuje narzędzie „Postoje i nocowania” z bazy i podaje mu wspólne dane.
(function () {
  'use strict';
  const V = window.VenBaza, $ = (i) => document.getElementById(i);
  // plan dla mapy (telewizora): liczony tutaj, w tle, po każdym nowym GREX-ie, Dodatku i raz na dobę
  let ramka = null, planCzas = 0, planKl = '', planOd = 0;
  function planMapy() {
    const g = V.znana('pliki/grex'); if (!g || ramka) { if (ramka && Date.now() - planCzas > 24e4) { ramka.remove(); ramka = null; } return; }
    const z = ['grex', 'dodatek', 'pamiec'].map(n => (V.znana('pliki/' + n) || {}).ver || '-').join('|'), p = V.znana('pliki/plan'), m = p && p.dane.meta, dz = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Warsaw' }).format(new Date()), d = Date.parse(dz) / 864e5;
    if (m && m.zrodla.join('|') === z && m.od === d) return; const kl = z + d; if (kl !== planKl) { planKl = kl; planOd = Date.now(); return; } if (Date.now() - planOd < 10000 || Date.now() - planCzas < 6e4) return;
    planCzas = Date.now(); ramka = document.createElement('iframe'); ramka.style.cssText = 'position:absolute;width:0;height:0;border:0;visibility:hidden'; ramka.setAttribute('aria-hidden', 'true'); ramka.tabIndex = -1; ramka.src = 'plan.html?v=' + Date.now().toString(36); document.body.appendChild(ramka);
  }
  function planGotowy(e) { if (e.origin === location.origin && e.data && e.data.venPlan && ramka) { ramka.remove(); ramka = null; V.sprawdz(); } }
  async function otworz(k) {
    if (k.ekran === 'mapa') { location.replace('mapa.html'); return; }
    const w = await V.wersje(); if (!w.narzedzie || location.hash === '#aktualizacja') { if (k.admin) { V.ekran('start'); return; } if (!w.narzedzie) { V.info('Narzędzie nie jest jeszcze gotowe.', true); return; } }
    const html = await V.zasob('narzedzie', w.narzedzie), stare = window.fetch.bind(window);
    // wbudowane pliki narzędzia (dodatki/…) są w bazie, za logowaniem
    window.fetch = async (u, o) => { const m = /^dodatki\/([\w.]+)/.exec(typeof u === 'string' ? u : ''); if (!m) return stare(u, o); try { return new Response(await V.zasob('dodatki/' + m[1], w['dodatki/' + m[1]])); } catch (e) { return new Response('', { status: 404 }); } };
    window.claude = { use: async (n) => n === 'db' ? V.db : n === 'user' ? { canEdit: async () => k.wgrywa } : null };
    document.open(); document.write(html); document.close();
    window.addEventListener('message', planGotowy);
    if (k.wgrywa) { setTimeout(V.historiaNadrob, 8000); setInterval(V.historiaNadrob, 9e5); setInterval(planMapy, 15000); }
  }
  $('start-p').addEventListener('change', async (ev) => {
    const f = ev.target.files[0]; ev.target.value = ''; if (!f) return; const st = (t) => { $('start-s').textContent = t; }; $('start-e').textContent = '';
    try {
      st('Czytam plik…'); const p = JSON.parse(await f.text()); if (!p || p.typ !== 'ven-start') throw new Error('To nie jest plik startowy narzędzia.');
      // danych, które już są (GREX, nauka), plik nigdy nie nadpisuje
      const jest = (await V.db.doc('pliki/grex').get()).exists, D = jest ? [] : Object.entries(p.dokumenty), Z = Object.entries(p.zasoby), n = D.length + Z.length; let i = 0;
      D.sort((a, b) => (a[0].startsWith('pliki/') ? 1 : 0) - (b[0].startsWith('pliki/') ? 1 : 0)); Z.sort((a, b) => (a[0] === 'narzedzie' ? 1 : 0) - (b[0] === 'narzedzie' ? 1 : 0));
      for (const [s, d] of D) { st('Zapisuję ' + ++i + ' z ' + n + '…'); await V.db.doc(s).set(d); }
      for (const [s, z] of Z) { st('Zapisuję ' + ++i + ' z ' + n + '…'); await V.zasobZapisz(s, z); }
      st('Gotowe. Otwieram narzędzie…'); location.hash = ''; location.reload();
    } catch (e) { console.error(e); st(''); $('start-e').textContent = 'Nie udało się: ' + V.blad(e) + ' Wybierz plik jeszcze raz.'; }
  });
  V.start(otworz);
})();
