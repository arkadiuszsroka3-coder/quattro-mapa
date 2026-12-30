// Wspólna część narzędzia i mapy: logowanie, odczyt i zapis wspólnych danych (Supabase). W repozytorium jest tylko kod, bez danych.
(function () {
  'use strict';
  const URL_ = 'https://lrmipgtpgasjyschkddk.supabase.co', KEY = 'sb_publishable_calm_gTbnEuJBAVjJOg2yA_PhukQdtE', DOM = '@mapa.vending';
  const $ = (i) => document.getElementById(i), spij = (ms) => new Promise(r => setTimeout(r, ms));
  const sb = window.__testSb || window.supabase.createClient(URL_, KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'quattro-ven' } });
  const V = window.VenBaza = { sb, konto: null };
  const ok = (r) => { if (r.error) throw r.error; return r.data; };
  // Brak sesji znaczy „wylogowano” tylko wtedy, gdy zniknęła też z pamięci przeglądarki. Przy braku internetu zapis zostaje – wtedy czekamy, bez przeładowania strony.
  const zapisana = () => { try { return !!localStorage.getItem('quattro-ven'); } catch (e) { return true; } };
  V.wylogowano = async () => { try { return !(await sb.auth.getSession()).data.session && !zapisana(); } catch (e) { return false; } };
  V.blad = (e) => { const m = String(e && e.message || e || ''); return /fetch|network|load failed/i.test(m) ? 'Brak połączenia z internetem.' : m; };
  V.gz = (txt) => { const u = pako.gzip(txt); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  V.ungz = (b64) => { const b = atob(b64), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return pako.ungzip(u, { to: 'string' }); };

  // ---------- pamięć przeglądarki na duże pliki stałe (kasowana przy wylogowaniu) ----------
  const idb = (tryb, f) => new Promise((res) => {
    try {
      const o = indexedDB.open('ven-zasoby', 1); o.onupgradeneeded = () => o.result.createObjectStore('kv'); o.onerror = () => res(null);
      o.onsuccess = () => { try { const t = o.result.transaction('kv', tryb), q = f(t.objectStore('kv')); t.oncomplete = () => { o.result.close(); res(q && q.result || null); }; t.onerror = t.onabort = () => { o.result.close(); res(null); }; } catch (e) { res(null); } };
    } catch (e) { res(null); }
  });

  // ---------- pliki stałe: program narzędzia, wbudowane Dodatki, wytyczne, sieć kolejowa ----------
  V.wersje = async () => { const o = {}; for (const x of ok(await sb.from('zasoby').select('nazwa,ver'))) o[x.nazwa] = x.ver; return o; };
  V.zasob = async (nazwa, ver) => {
    const z = ver && await idb('readonly', s => s.get(nazwa)); if (z && z.ver === ver) return z.t;
    const d = ok(await sb.from('zasoby').select('tresc,gz,ver').eq('nazwa', nazwa).maybeSingle()); if (!d) throw new Error('Brak pliku ' + nazwa + ' w bazie.');
    const t = d.gz ? V.ungz(d.tresc) : d.tresc; await idb('readwrite', s => s.put({ ver: d.ver, t }, nazwa)); return t;
  };
  V.zasobZapisz = async (nazwa, x) => ok(await sb.from('zasoby').upsert({ nazwa, tresc: x.tresc, gz: x.gz }, { onConflict: 'nazwa' }));

  // ---------- wspólne zapisy w takiej postaci, jakiej używa narzędzie (doc / collection / onSnapshot) ----------
  const T = () => sb.from('dokumenty'), znane = new Map(), sluch = new Set(); let petla = null, wToku = false;
  const snap = (id, r) => ({ id, exists: !!r, data: () => r ? JSON.parse(JSON.stringify(r.dane)) : undefined, metadata: { fromCache: false } });
  const idOf = (p) => p.slice(p.indexOf('/') + 1);
  const losowe = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  async function sprawdz() {
    if (wToku || !sluch.size) return; wToku = true;
    try {
      if (await V.wylogowano()) { location.reload(); return; }
      const lista = ok(await T().select('sciezka,ver').not('sciezka', 'like', 'czesci/%').not('sciezka', 'like', 'nauka/%').limit(1000)), teraz = new Map(lista.map(x => [x.sciezka, x.ver]));
      for (const [p, v] of teraz) { const z = znane.get(p); if (!z || z.ver !== v) { const d = ok(await T().select('dane,ver').eq('sciezka', p).maybeSingle()); if (d) znane.set(p, d); } }
      for (const p of [...znane.keys()]) if (!teraz.has(p)) znane.delete(p);
      V.wczytane = true; for (const s of [...sluch]) s.daj();
    } catch (e) { console.warn('wspólne dane', e); for (const s of [...sluch]) if (!s.byl && s.err) s.err(e); }
    wToku = false;
  }
  V.sprawdz = sprawdz; V.znana = (p) => znane.get(p);
  function sluchaj(s) { sluch.add(s); if (!petla) petla = setInterval(sprawdz, 20000); setTimeout(sprawdz, 0); return () => sluch.delete(s); }
  const docRef = (p) => ({
    id: idOf(p),
    async get() { const d = ok(await T().select('dane,ver').eq('sciezka', p).maybeSingle()); return snap(idOf(p), d); },
    async set(dane) { ok(await T().upsert({ sciezka: p, dane }, { onConflict: 'sciezka' })); setTimeout(sprawdz, 0); },
    async delete() { ok(await T().delete().eq('sciezka', p)); setTimeout(sprawdz, 0); },
    onSnapshot(f, err) { const s = { byl: false, v: null, err, daj() { const d = znane.get(p), v = d ? d.ver : ''; if (s.byl && s.v === v) return; s.byl = true; s.v = v; f(snap(idOf(p), d)); } }; return sluchaj(s); }
  });
  const colRef = (c, o) => ({
    orderBy: (pole, kier) => colRef(c, Object.assign({}, o, { pole, kier })), limit: (n) => colRef(c, Object.assign({}, o, { n })), doc: (id) => docRef(c + '/' + (id || losowe())),
    async add(dane) { const r = docRef(c + '/' + losowe()); await r.set(dane); return r; },
    onSnapshot(f, err) {
      const s = { byl: false, v: null, err, daj() {
        let L = [...znane].filter(x => x[0].startsWith(c + '/')); const v = L.map(x => x[1].ver).sort().join(); if (s.byl && s.v === v) return; s.byl = true; s.v = v;
        if (o.pole) L.sort((a, b) => { const x = a[1].dane[o.pole], y = b[1].dane[o.pole]; return (x < y ? -1 : x > y ? 1 : 0) * (o.kier === 'desc' ? -1 : 1); });
        if (o.n) L = L.slice(0, o.n); f({ docs: L.map(x => snap(idOf(x[0]), x[1])) });
      } }; return sluchaj(s);
    }
  });
  V.db = { doc: docRef, collection: (c) => colRef(c, {}) };
  // cały wspólny plik (GREX, Dodatek B, pamięć nauki) złożony z części
  V.plik = async (p) => { const kind = { dodatek: 'dod', dodatek_a: 'doda', grex: 'dane', pamiec: 'pamiec', plan: 'plan' }[idOf(p)], s = await docRef(p).get(); if (!s.exists) return null; const d = s.data(); let b = '';
    for (let i = 0; i < d.parts; i++) { const c = await docRef('czesci/' + kind + '_' + d.ver + '_' + i).get(); if (!c.exists) throw new Error('Plik właśnie się zmienia'); b += c.data().d; } return { ver: d.ver, meta: d.meta || {}, uploadedAt: d.uploadedAt, json: V.ungz(b) }; };

  // wersje danych, z których liczy się plan mapy: jedno małe zapytanie. Wybór serwisantów (rejestr/serwisanci_wybor) zmienia same statystyki, dlatego nie ma go w V.zrodla.
  V.wersjeDanych = async () => { const o = {}; for (const x of ok(await T().select('sciezka,ver').in('sciezka', ['pliki/grex', 'pliki/dodatek', 'pliki/dodatek_a', 'pliki/pamiec', 'pliki/plan', 'rejestr/serwisanci_wybor']))) o[idOf(x.sciezka)] = x.ver; return o; };
  // z czego policzony jest plan mapy: GREX, Dodatek B, pamięć i (gdy jest wgrany) Dodatek A; w = nazwa → wersja
  V.zrodla = (w) => ['grex', 'dodatek', 'pamiec'].map(n => w[n] || '-').concat(w.dodatek_a ? [w.dodatek_a] : []);

  // ---------- ekrany i logowanie ----------
  V.ekran = (n) => { for (const x of ['log', 'info', 'mapa', 'start']) if ($(x)) $(x).hidden = x !== n; };
  V.info = (t, przycisk) => { $('info-t').textContent = t; $('info-b').hidden = !przycisk; V.ekran('info'); };
  V.wyloguj = async () => { try { await sb.auth.signOut({ scope: 'local' }); } catch (e) { /* i tak czyścimy */ } for (const n of ['ven-zasoby', 'ven-postoje']) try { indexedDB.deleteDatabase(n); } catch (e) { /* trudno */ } location.reload(); };
  V.start = (dalej) => {
    let proba = 0;
    const idz = async () => {
      const s = (await sb.auth.getSession()).data.session; if (!s && zapisana()) { V.info('Brak połączenia z internetem. Próbuję ponownie…', true); setTimeout(idz, Math.min(30000, 5000 * ++proba)); return; } if (!s) { V.ekran('log'); $('login').focus(); return; }
      V.info('Wczytuję…');
      try {
        const k = ok(await sb.from('konta').select('wgrywa,admin,serwis,ogloszenia,ekran').eq('user_id', s.user.id).maybeSingle()); if (!k) { V.info('To konto nie ma jeszcze dostępu.', true); return; }
        // wspólne konto serwisantów ma osobną aplikację na telefon – tu nic by nie zobaczyło (prawa w bazie)
        if (k.serwis) { try { await sb.auth.signOut({ scope: 'local' }); } catch (e) { localStorage.removeItem('quattro-ven'); } V.info('To konto działa tylko w aplikacji na telefon. O adres zapytaj w biurze.', true); return; }
        // konto telewizora czyta tylko gotowy plan mapy i ma własną stronę: przechodzi tam razem z logowaniem, więc hasła nie wpisuje się drugi raz
        if (k.ekran) { V.info('Otwieram mapę…'); try { const z = localStorage.getItem('quattro-ven'); if (z) { localStorage.setItem('ekran-tv', z); localStorage.removeItem('quattro-ven'); } } catch (e) { /* zaloguje się tam od nowa */ } location.replace('/tv/'); return; }
        V.konto = k; await dalej(k);
      } catch (e) { console.error(e); V.info(V.blad(e) + ' Próbuję ponownie…', true); setTimeout(idz, Math.min(60000, 5000 * ++proba)); }
    };
    $('info-b').addEventListener('click', V.wyloguj);
    $('pokaz').addEventListener('click', () => { const t = $('haslo').type === 'password'; $('haslo').type = t ? 'text' : 'password'; $('pokaz').textContent = t ? 'Ukryj' : 'Pokaż'; $('pokaz').setAttribute('aria-pressed', String(t)); });
    $('log-f').addEventListener('submit', async (ev) => {
      ev.preventDefault(); const l = $('login').value.trim().toLowerCase(), h = $('haslo').value; if (!l || !h) { $('log-e').textContent = 'Wpisz login i hasło.'; return; }
      $('log-b').disabled = true; $('log-e').textContent = '';
      try { const r = await sb.auth.signInWithPassword({ email: l.includes('@') ? l : l + DOM, password: h }); if (r.error) $('log-e').textContent = /invalid login/i.test(r.error.message) ? 'Zły login lub hasło.' : V.blad(r.error); else { $('haslo').value = ''; await idz(); } } catch (e) { if ($('log-e')) $('log-e').textContent = V.blad(e); }
      if ($('log-b')) $('log-b').disabled = false;
    });
    idz();
  };
  V.spij = spij;
})();
