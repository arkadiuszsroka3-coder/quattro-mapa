// Główna strona: po zalogowaniu wczytuje narzędzie „Postoje i nocowania” z bazy i podaje mu wspólne dane.
(function () {
  'use strict';
  const V = window.VenBaza, $ = (i) => document.getElementById(i);
  const moja = +((/[?&]v=(\d+)/.exec((document.querySelector('script[src*="narzedzie.js"]') || {}).src || '') || [])[1] || 0);
  // mały pasek z informacją na dole narzędzia
  let pasek = null, pasekT = 0;
  function info(t, sek, przycisk, wazne) {
    if (pasek) pasek.remove(); pasek = null; clearTimeout(pasekT); if (!t) return;
    pasek = document.createElement('div'); pasek.setAttribute('role', 'status'); pasek.style.cssText = 'position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:99999;max-width:calc(100vw - 24px);display:flex;gap:12px;align-items:center;background:#0f2a30;color:#eef6f5;font:600 14px/1.35 system-ui,sans-serif;padding:10px 16px;border-radius:10px;box-shadow:0 4px 18px rgba(0,0,0,.35)';
    if (wazne) pasek.style.cssText += ';background:#ffd23f;color:#1c1600;font-size:18px;padding:14px 22px';
    const s = document.createElement('span'); s.textContent = t; pasek.appendChild(s);
    if (przycisk) { const b = document.createElement('button'); b.textContent = przycisk[0]; b.style.cssText = 'font:600 14px system-ui,sans-serif;height:34px;padding:0 14px;border:0;border-radius:7px;background:#ffd23f;color:#1c1600;cursor:pointer'; b.onclick = przycisk[1]; pasek.appendChild(b); }
    document.body.appendChild(pasek); if (sek) pasekT = setTimeout(() => info(''), sek * 1000);
  }
  // Plan dla mapy: liczony tutaj, w tle, po każdym nowym GREX-ie, Dodatku i raz na dobę.
  let ramka = null, planCzas = 0, planKl = '', planOd = 0, planZle = 0, planPokaz = false, wgrane = 0;
  const CZEKAJ = 'Nie wyłączaj strony przez 2 minuty. Przygotowuję mapę.';
  // wybrany plik GREX albo Dodatek: komunikat od razu, zanim narzędzie skończy czytać
  function wgrywanie(e) {
    const f = e.type === 'drop' ? e.dataTransfer && e.dataTransfer.files : /^f-(dane|dod)$/.test(e.target.id || '') ? e.target.files : null; if (!f || ![...f].some(x => /\.xlsx$/i.test(x.name))) return;
    // karta ze starym programem (albo wersja próbna) nie wgrywa plików: starszy program mógłby zapisać dane po staremu
    if (stary || proba) { e.stopImmediatePropagation(); e.preventDefault(); if (e.type === 'change') e.target.value = ''; info(proba ? 'Wersja próbna: wgrywanie plików jest wyłączone.' : 'Ta karta ma starą wersję narzędzia. Odśwież stronę i wgraj plik jeszcze raz.', 0, proba ? null : ['Odśwież', () => location.reload()], true); return; }
    wgrane = Date.now(); planPokaz = true; info(CZEKAJ, 0, null, true);
  }
  // Program narzędzia jest w bazie i zmienia się także bez nowego numeru strony (?v=). Karta pamięta, z którą wersją programu się otworzyła.
  let progNazwa = 'narzedzie', progVer = null, stary = false, progKiedy = 0, proba = false;
  async function nowyProgram() {
    if (stary || !progVer || Date.now() - progKiedy < 5000) return stary; progKiedy = Date.now();
    try { const w = await V.wersje(); if (w[progNazwa] && w[progNazwa] !== progVer) stary = true; } catch (e) { /* za chwilę */ }
    return stary;
  }
  const PLAN_STAT = 7;   // ta sama liczba co STAT w plan.js
  function planStan() {
    const g = V.wczytane && V.znana('pliki/grex'); if (!g) return null;   // dopiero gdy wczytane są wszystkie dane
    const w = {}; for (const n of ['grex', 'dodatek', 'pamiec', 'dodatek_a']) w[n] = (V.znana('pliki/' + n) || {}).ver; const z = V.zrodla(w).join('|'), p = V.znana('pliki/plan'), m = p && p.dane.meta, wyb = String((V.znana('rejestr/serwisanci_wybor') || {}).ver || ''), st = !!m && (m.stat !== PLAN_STAT || (m.wyb || '') !== wyb), d = Date.parse(new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Warsaw' }).format(new Date())) / 864e5;
    return { kl: z + '|' + d + '|' + wyb, nowe: !m || m.zrodla.join('|') !== z, dzien: st || (!!m && m.od !== d), stat: st };
  }
  function planMapy() {
    // wgranie się nie udało (błąd pliku): komunikat znika
    if (planPokaz && !ramka && wgrane && Date.now() - wgrane > 4000) { const w = (i) => { const x = document.getElementById(i); return !!x && !x.classList.contains('hidden'); }, s = planStan(); if (!w('loading') && s && !s.nowe && (w('error') || Date.now() - wgrane > 6e4)) { planPokaz = false; info(''); } }
    if (ramka) { if (Date.now() - planCzas > 24e4) planKoniec('blad: za długo'); return; }
    const s = planStan(); if (!s) return;
    if (!s.nowe && !s.dzien) { if (planPokaz && !wgrane) { planPokaz = false; info(''); } return; }   // policzył już ktoś inny: komunikat znika
    if (s.kl !== planKl) { planKl = s.kl; planOd = Date.now(); planZle = 0; if (s.nowe || s.stat) { planPokaz = true; info(CZEKAJ, 0, null, true); } return; }
    if (Date.now() - planOd < 8000 || Date.now() - planCzas < Math.min(6e5, 3e4 * (planZle + 1))) return;
    planCzas = Date.now(); ramka = document.createElement('iframe'); ramka.style.cssText = 'position:absolute;width:0;height:0;border:0;visibility:hidden'; ramka.setAttribute('aria-hidden', 'true'); ramka.tabIndex = -1; ramka.src = 'plan.html?v=' + Date.now().toString(36); document.body.appendChild(ramka);
  }
  function planKoniec(w) { if (ramka) ramka.remove(); ramka = null; const ok = w === 'ok' || w === 'jest'; if (!ok) planZle++; if (planPokaz) { info(ok ? 'Gotowe. Możesz zamknąć stronę.' : planZle > 2 ? 'Nie udało się przygotować mapy. Próbuję dalej, mapa pokazuje poprzedni plan.' : CZEKAJ, ok ? 10 : 0, null, !ok && planZle <= 2); if (ok) planPokaz = false; } V.sprawdz(); }
  function planGotowy(e) { if (e.origin === location.origin && e.data && e.data.venPlan && ramka && e.source === ramka.contentWindow) planKoniec(e.data.venPlan); }
  // nowa wersja narzędzia: odświeża się sama, gdy nikt z niej nie korzysta; inaczej pokazuje przycisk
  let ruch = Date.now(), nowaJest = false;
  async function nowaWersja() {
    try {
      if (!nowaJest && await nowyProgram()) nowaJest = true;
      if (!nowaJest) { const r = await fetch('index.html', { cache: 'no-store' }); if (!r.ok) return; const v = +((/narzedzie\.js\?v=(\d+)/.exec(await r.text()) || [])[1] || 0); if (!moja || v <= moja) return; nowaJest = true; }
      let o = 0; try { o = +sessionStorage.getItem('ven-odsw') || 0; } catch (e) { /* bez pamięci */ } if (Date.now() - o < 6e5) return;
      const l = document.getElementById('loading'), zajete = ramka || planPokaz || (l && !l.classList.contains('hidden'));
      if (!zajete && (document.hidden || Date.now() - ruch > 3e5)) { try { sessionStorage.setItem('ven-odsw', String(Date.now())); } catch (e) { /* bez pamięci */ } location.reload(); } else if (!zajete) info('Jest nowa wersja narzędzia.', 0, ['Odśwież', () => location.reload()]);
    } catch (e) { /* za chwilę */ }
  }
  // zakładka „Zgody”: telefony wspólnego konta serwisantów (tabela telefony; dane dostaje tylko telefon ze zgodą – pilnuje tego baza)
  const tel = async (f) => { const r = await f(V.sb.from('telefony')); if (r.error) throw r.error; return r.data; }, bezProby = () => { if (proba) throw new Error('Wersja próbna niczego nie zapisuje.'); };
  const telefony = {
    lista: async () => { const d = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Warsaw' }).format(new Date()); return (await tel(t => t.select('id,osoba,opis,zgoda,zgloszony,ostatnio,dzien,dzis').order('zgloszony', { ascending: false }).limit(1000))).map(x => Object.assign({}, x, x.zgoda && x.dzis ? { opis: [x.opis, 'zapytań dziś: ' + (x.dzien === d ? x.dzis : 0)].filter(Boolean).join(' · ') } : {})); },
    haslo: async () => { bezProby(); const r = await V.sb.rpc('serwis_haslo'); if (r.error) throw r.error; return r.data; },
    zgoda: async (id, tak) => { bezProby(); return tel(t => t.update({ zgoda: tak }).eq('id', id)); },
    usun: async (id) => { bezProby(); return tel(t => t.delete().eq('id', id)); }
  };
  async function otworz(k) {
    const w = await V.wersje(); if (!w.narzedzie || location.hash === '#aktualizacja') { if (k.admin) { V.ekran('start'); return; } if (!w.narzedzie) { V.info('Narzędzie nie jest jeszcze gotowe.', true); return; } }
    // wersja próbna programu (tylko admin, adres z ?proba=1): do sprawdzenia zmiany, zanim trafi do wszystkich. Niczego nie zapisuje i nie wgrywa.
    progNazwa = k.admin && /[?&]proba=1\b/.test(location.search) && w.narzedzie_kopia_proba ? 'narzedzie_kopia_proba' : 'narzedzie'; progVer = w[progNazwa]; proba = progNazwa !== 'narzedzie';
    const html = await V.zasob(progNazwa, progVer), stare = window.fetch.bind(window);
    // wbudowane pliki narzędzia (dodatki/…) są w bazie, za logowaniem
    window.fetch = async (u, o) => { const m = /^dodatki\/([\w.]+)/.exec(typeof u === 'string' ? u : ''); if (!m) return stare(u, o); try { return new Response(await V.zasob('dodatki/' + m[1], w['dodatki/' + m[1]])); } catch (e) { return new Response('', { status: 404 }); } };
    window.claude = { use: async (n) => n === 'db' ? V.db : n === 'user' ? { canEdit: async () => k.wgrywa && !proba, canAnn: async () => k.ogloszenia && !proba } : n === 'pytania' ? V.pytania : n === 'downloads' ? V.pobierz : n === 'telefony' && k.wgrywa ? (k.admin ? telefony : Object.assign({}, telefony, { haslo: null })) : null };
    // wygląd: arkusz z numerem wersji i motyw (ciemny / jasny) ustawiony od razu, bez mignięcia
    const motyw = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark', strona = html.replace('href="narzedzie.css"', 'href="narzedzie.css?v=' + moja + '"').replace('<html lang="pl">', '<html lang="pl" data-theme="' + motyw + '">');
    document.open(); document.write(strona); document.close();
    window.addEventListener('message', planGotowy); for (const t of ['pointerdown', 'keydown', 'scroll']) window.addEventListener(t, () => { ruch = Date.now(); }, { passive: true, capture: true });
    setInterval(nowaWersja, 3e5); document.addEventListener('visibilitychange', nowaWersja);
    // zmiana programu w bazie: sprawdzana co minutę oraz tuż przed wgraniem pliku (kliknięcie pola pliku, przeciąganie pliku nad stronę)
    setInterval(async () => { if (!stary && await nowyProgram()) nowaWersja(); }, 6e4);
    if (proba) info('WERSJA PRÓBNA narzędzia – do sprawdzenia zmian. Niczego nie zapisuje.', 0, null, true);
    if (k.wgrywa) {
      for (const t of ['pointerdown', 'dragenter']) document.addEventListener(t, (e) => { if (t === 'dragenter' || (e.target && e.target.closest && e.target.closest('label, input[type=file]'))) nowyProgram(); }, true);
      for (const t of ['change', 'drop']) document.addEventListener(t, wgrywanie, true);
      if (!proba) {
        setTimeout(V.historiaNadrob, 8000); setInterval(V.historiaNadrob, 9e5); setInterval(planMapy, 5000);
        window.addEventListener('beforeunload', (e) => { if (planPokaz && !nowaJest) { e.preventDefault(); e.returnValue = ''; } });
      }
    }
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
