// Zakładka „Mapa”: gdzie są teraz aktywne vendingi Quattro – według ostatniego GREX-a, Dodatku B i rozkładu (nie GPS)
(function () {
  'use strict';
  const VM = window.VenMapa, NS = 'http://www.w3.org/2000/svg';
  const KOL = ['#ff6b6b', '#ffd23f', '#3ec9ff', '#7ee05f', '#ff8fd6', '#ffa040', '#a99bff', '#2fe0b5', '#f4f06a', '#6fa8ff'];
  // na mapie tylko główne miasta (i te, w których coś stoi)
  const MIASTA = ['Warszawa', 'Kraków', 'Łódź', 'Wrocław', 'Poznań', 'Gdynia', 'Szczecin', 'Lublin', 'Białystok', 'Katowice', 'Rzeszów', 'Olsztyn', 'Bochnia', 'Zakopane', 'Radom', 'Opole', 'Tarnobrzeg', 'Ustka', 'Zbąszynek', 'Giżycko', 'Chełm', 'Hel', 'Szklarska Poręba', 'Przemyśl', 'Suwałki', 'Kołobrzeg', 'Świnoujście', 'Zielona Góra', 'Kielce', 'Bielsko-Biała', 'Hrubieszów', 'Piła', 'Bydgoszcz', 'Toruń', 'Korsze', 'Braniewo', 'Terespol'];
  // miasta, których nie ma na liście stacji sieci: punkt na linii wyznaczony z położenia geograficznego (Bochnia: linia Kraków – Tarnów; 27.12.2026, życzenie użytkownika)
  const DODATKOWE = { 'Bochnia': [2588.5, 3255.8], 'Zakopane': [2403.5, 3685.7], 'Radom': [2856.8, 2358.1], 'Opole': [1577.3, 2827.4], 'Tarnobrzeg': [3088.9, 2869.6], 'Ustka': [1223.9, 349.2], 'Zbąszynek': [775.9, 1807.0], 'Giżycko': [3037.9, 685.8], 'Chełm': [3788.2, 2473.3], 'Hel': [1934.4, 340.4], 'Szklarska Poręba': [617.9, 2689.5], 'Przemyśl': [3547.2, 3344.6], 'Suwałki': [3468.0, 618.3], 'Kołobrzeg': [738.8, 580.3], 'Świnoujście': [245.6, 727.3], 'Zielona Góra': [649.5, 1987.4], 'Kielce': [2652.1, 2689.1], 'Bielsko-Biała': [2023.7, 3348.3], 'Hrubieszów': [3967.1, 2679.9], 'Piła': [1151.8, 1252.9], 'Bydgoszcz': [1624.6, 1268.4], 'Toruń': [1860.5, 1356.0], 'Korsze': [2796.9, 605.0], 'Braniewo': [2316.9, 483.7], 'Terespol': [3793.5, 1883.4] };   // Bochnia nie jest stacją sieci; pozostałe są – punkty tutaj, żeby były widoczne od razu, zanim plan mapy policzy się od nowa
  // punkt mapy → przybliżone położenie geograficzne (dopasowanie do 128 stacji, średni błąd ok. 6 km) – dla pogody w miastach spoza listy w pogoda.js
  const geoZ = (p) => [-8.79432e-06 * p[0] - 0.00157928 * p[1] + 55.1289, 0.00257204 * p[0] - 1.56838e-05 * p[1] + 13.8466];
  const PUNKT = { 'Warszawa': 'Warszawa Centralna', 'Kraków': 'Kraków Gł.', 'Łódź': 'Łódź Fabryczna', 'Wrocław': 'Wrocław Gł.', 'Poznań': 'Poznań Gł.', 'Gdynia': 'Gdynia Gł.', 'Gdańsk': 'Gdańsk Gł.', 'Szczecin': 'Szczecin Gł.', 'Bydgoszcz': 'Bydgoszcz Gł.', 'Lublin': 'Lublin Gł.', 'Olsztyn': 'Olsztyn Gł.', 'Opole': 'Opole Gł.', 'Toruń': 'Toruń Gł.' };
  let H = null, M = null, el = null, box = null, tv = true, sel = null, scale = 1, err = '', loading = null;
  let view = { k: 1, x: 0, y: 0 }, items = [], prevPos = new Map(), prevCol = new Map(), layoutAt = 0, sizeKey = '', timer = null, data = null;
  const $ = (s) => el.querySelector(s);
  const S = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const esc = (s) => H.esc(s);
  const nowAbs = () => { if (window.__mapaTeraz) return window.__mapaTeraz; if (H.teraz) return H.teraz(); const d = new Date(); return H.E.dayNumFromDate(d) * 1440 + d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60; };
  const clk = (a) => H.E.clock(a);
  const when = (a, now) => { const d = Math.floor(a / 1440), t = Math.floor(now / 1440); return (d === t ? '' : d === t + 1 ? 'jutro ' : H.E.dowLabel(d) + ' ' + H.E.dayLabel(d) + ' ') + clk(a); };
  // kostka na mapie: VEN, pod nim numer pociągu, pod numerem nazwa
  const nrP = (r) => r.tech ? 'techn.' : (/^\s*(\d+)/.exec(num(r)) || [0, num(r)])[1];
  const naz = (r) => r.tech ? '' : num(r).replace(/^\s*\d+[\s/\d]*/, '').trim();
  const num = (r) => r.nm !== undefined ? r.nm : nazwa(H.E, H.state.DB, r);
  const nazwa = (E, DB, r) => r.tech ? 'przejazd techniczny' : E.trainLabel(DB, r).replace(/\s*\([A-Z]{1,2}\d{1,3}\)\s*/gi, ' ').replace(/^(\d+) \d{2,3} (?=\D)/, '$1 ').trim() || 'przejazd techniczny';

  // które automaty pokazywać: q = Quattro, l = Ledatel, ql = razem; dla obu firm te same zasady i ten sam silnik
  const FIRMY = { q: ['Q', 'Quattro'], l: ['L', 'Ledatel'], ql: ['Q+L', 'Quattro + Ledatel'] };
  let firma = null; const jakie = () => { if (!firma) { firma = H.ls('firma'); if (!FIRMY[firma]) firma = 'q'; } return firma; };
  const lista = (DB, f) => f === 'q' ? H.E.allQuattroVens(DB) : f === 'l' ? H.E.allLedatelVens(DB) : H.E.allVens(DB, 'ql');
  const venT = (l) => { const q = l.filter(v => H.E.firmOf(v) === 'Q'), f = l.filter(v => H.E.firmOf(v) !== 'Q'); return (q.length ? 'VEN ' : '') + q.concat(f).join(' + '); };

  // ---------- dane: wszystkie automaty, liczone od nowa po każdym GREX-ie ----------
  function zbierz() {
    const DB = H.state.DB, day = Math.floor(nowAbs() / 1440), f = jakie();
    if (data && data.DB === DB && data.day === day && data.f === f) return data;
    if (H.plan) {
      const x = H.plan.dzien(day) || { n: [0, 0], akt: [] }, akt = x.akt.filter(a => f === 'ql' || H.E.firmOf(a.v) === (f === 'q' ? 'Q' : 'L')), q = f === 'l' ? 0 : x.n[0], l = f === 'q' ? 0 : x.n[1];
      data = { DB, day, f, all: q + l, allL: l, akt, nie: [] }; prevPos.clear(); layoutAt = 0; return data;
    }
    const all = lista(DB, f), akt = [], nie = [];
    for (const v of all) {
      let r = null; try { r = H.E.analyzeVen(DB, v, day); } catch (e) { console.warn('VEN ' + v, e); }
      if (r && r.status === 'jezdzi' && r.timeline.length) akt.push({ v, r, tl: r.timeline.filter(x => x.depAbs !== null && x.arrAbs !== null) }); else nie.push({ v, r });
    }
    data = { DB, day, f, all: all.length, allL: all.filter(v => H.E.firmOf(v) === 'L').length, akt, nie };
    prevPos.clear(); layoutAt = 0;
    return data;
  }
  const dodFor = (x) => { const DB = H.state.DB; return DB.prevLite && x.day < DB.prevS ? DB.prevLite.dod : DB.dod; };
  function miejsce(raw) { if (H.plan) return H.plan.miejsce(raw); const p = M.place(raw); return p ? VM.city(p) : null; }
  const punktM = (M, c) => { const i = M.st[PUNKT[c] || c]; return i === undefined ? DODATKOWE[c] || null : M.nd[i]; };
  function punkt(c) { const n = M.gotowe ? c : PUNKT[c] || c; const i = M.st[n]; return i === undefined ? DODATKOWE[c] || null : M.nd[i]; }

  // gdzie jest automat w chwili „now”: w pociągu na trasie albo stoi w mieście między kursami
  function gdzie(a, now) {
    let cur = null, prev = null, next = null;
    for (const x of a.tl) { if (x.depAbs <= now && x.arrAbs > now) cur = x; else if (x.arrAbs <= now) { if (!prev || x.arrAbs >= prev.arrAbs) prev = x; } else if (!next) next = x; }
    if (cur) {
      const T = H.plan ? cur.T : VM.trip(M, dodFor(cur), cur);
      if (T) {
        const B = H.plan ? cur.B : cur.__B && cur.__T === T ? cur.__B : VM.schedule(M, dodFor(cur), cur, T); if (!H.plan) try { Object.defineProperty(cur, '__B', { value: B, configurable: true }); Object.defineProperty(cur, '__T', { value: T, configurable: true }); } catch (e) { /* bez pamięci */ }
        const p = VM.posAt(T, B, now - cur.depAbs), q = VM.posAt(T, B, now - cur.depAbs + 3);
        const d = Math.hypot(q.x - p.x, q.y - p.y);
        return { t: 'j', run: cur, T, B, x: p.x, y: p.y, dir: d > .4 ? Math.atan2(q.y - p.y, q.x - p.x) : null, i: p.i };
      }
      prev = cur; next = null;
    }
    const at = prev ? prev.to : next ? next.from : null, c = at && miejsce(at);
    const P = c && punkt(c); if (!P) return null;
    return { t: 's', c, x: P[0], y: P[1], prev, next, dur: prev && next ? next.depAbs - prev.arrAbs : null };
  }

  function stan(now) {
    const D = zbierz(), jad = new Map(), stoi = new Map(); let nj = 0, ns = 0, np = 0; const bez = [];
    for (const a of D.akt) {
      const g = gdzie(a, now);
      if (!g) { bez.push(a.v); continue; }
      if (g.t === 'j') { nj++; const k = 'j' + g.run.key + '|' + Math.round(g.x) + '|' + Math.round(g.y); const o = jad.get(k); if (o) { o.vens.push(a.v); o.pr.push(!!g.run.predicted); } else jad.set(k, Object.assign({ id: 'j' + g.run.key + '-' + a.v, vens: [a.v], pr: [!!g.run.predicted] }, g)); }
      else { ns++; const w = g.prev || g.next; g.pr = !w || !!w.predicted; if (g.dur !== null && g.dur < 240) np++; const o = stoi.get(g.c); if (o) o.l.push(Object.assign({ v: a.v }, g)); else stoi.set(g.c, { id: 's' + g.c, t: 's', c: g.c, x: g.x, y: g.y, l: [Object.assign({ v: a.v }, g)] }); }
    }
    for (const o of stoi.values()) o.l.sort((p, q) => (p.next ? p.next.depAbs : 1e12) - (q.next ? q.next.depAbs : 1e12));
    return { D, nj, ns, np, bez, jad: [...jad.values()], stoi: [...stoi.values()].sort((a, b) => b.l.length - a.l.length || a.c.localeCompare(b.c, 'pl')) };
  }

  // ---------- szkielet ----------
  const PRZ = (l) => l.map(b => '<button type="button" data-m="' + b[0] + '"' + (b[0] === 'grex' ? ' class="wg"' : '') + ' title="' + b[2] + '" aria-label="' + b[2] + '">' + b[1] + '</button>').join('');
  const WYL = [['out2', 'Wyloguj', 'Wyloguj']];
  function szkielet() {
    box.innerHTML = '<div class="mp" id="mp"><div class="mp-map"><svg class="mp-svg" role="img" aria-label="Mapa Polski z aktywnymi vendingami"><g class="geo"></g></svg><svg class="mp-svg gora" aria-hidden="true"><g class="ov"></g></svg><p class="mp-zn"><i class="znk tak"></i>potwierdzony przyjazd<i class="znk nie"></i>prognoza systemu</p></div>' +
      '<aside class="mp-side"><div class="mp-clock"><b><u></u><s></s></b><span></span></div><div class="mp-count"></div><p class="mp-stary" role="status" hidden></p><div class="mp-pole"><section class="mp-ogl" aria-label="Ogłoszenia" aria-live="polite"></section><section class="mp-card hidden" aria-label="Wybrany pociąg albo miasto"></section></div><section class="mp-stat" aria-label="Statystyki"><div class="tr1"></div><button type="button" class="los" data-m="los" aria-label="Wylosuj ciekawostkę">' + kostka(5) + '</button></section>' +
      '<div class="mp-menu"><div class="rz">' + PRZ([['f-q', 'Q', 'Tylko Quattro'], ['f-l', 'L', 'Tylko Ledatel'], ['f-ql', 'Q+L', 'Quattro i Ledatel'], ['in', '+', 'Przybliż'], ['out', '−', 'Oddal'], ['fit', 'Polska', 'Cała Polska'], ['sm', 'A−', 'Mniejsze napisy'], ['lg', 'A+', 'Większe napisy']]) +
      '</div><div class="rz zr">' + PRZ([['r-jazz', 'Jazz', 'Radio RMF Smooth jazz'], ['r-zet', 'ZET', 'Radio ZET'], ['r-maxx', 'MAXX', 'Radio RMF MAXX'], ['r-pol', 'Polskie', 'Radio RMF Polskie przeboje'], ['r-vox', 'VOX', 'Radio VOX FM'], ['r-rap', 'Rap', 'Radio RMF Hip hop'], ['r-rappl', 'Rap PL', 'Radio RMF Polski hip hop']]) +
      '</div><div class="rz r3">' + PRZ([['muz', 'Muzyka', 'Włącz albo wyłącz muzykę'], ['cis', '♪−', 'Muzyka ciszej'], ['glo', '♪+', 'Muzyka głośniej']]) +
      '</div><div class="rz r3">' + PRZ([['mowa', 'Głos', 'Włącz albo wyłącz komunikaty głosowe'], ['mci', 'Głos −', 'Lektor ciszej'], ['mgl', 'Głos +', 'Lektor głośniej']]) +
      '</div><div class="rz r4">' + PRZ([['noc', 'Cisza 22–6', 'Cisza nocna: od 22:00 do 6:00 bez głosu i muzyki'], ['tv', 'Pełny ekran', 'Pełny ekran']].concat(H.wgrywa ? [['grex', 'Narzędzie', 'Przejdź do narzędzia']] : [], WYL)) + '</div></div><div class="mp-dol"><div class="mp-foot"></div><div class="mp-muz"></div></div></aside></div>';
    el = box.querySelector('.mp'); if (tv) el.classList.add('tv');
    const g = $('.geo');
    const pl = M.net.pl; let d = 'M'; for (let i = 0; i < pl.length; i += 2) d += pl[i] / 2 + ' ' + pl[i + 1] / 2 + 'L';
    S('path', { d: d.slice(0, -1) + 'Z', class: 'kraj' }, g);
    let a = '', b = ''; M.ed.forEach((e, i) => { const s = 'M' + M.pts[i].map(p => p[0] + ' ' + p[1]).join('L'); if (e[3] >= 95) a += s; else b += s; });
    S('path', { d: b, class: 'lin bo' }, g); S('path', { d: a, class: 'lin gl' }, g); S('path', { d: '', class: 'tr0' }, g); S('path', { d: '', class: 'tr' }, g);
    przyciski();
    gesty($('.mp-map'));
    $('.ov').addEventListener('click', e => { const t = e.target.closest('[data-id]'); if (t && !ruch.moved) wybierz(t.dataset.id); });
    $('.mp-card').addEventListener('click', e => { if (e.target.closest('[data-x]')) { sel = null; rysuj(true); return; }  });
    $('.mp-stat').addEventListener('click', (e) => { if (e.target.closest('[data-m]')) return; losO = null; statI++; odlicz(); statPokaz(); });
    sizeKey = ''; zegKl = ''; oglMin = ''; sekM = -1; statHtml = '';
    if (window.VenPogoda) window.VenPogoda.zmiana = () => { if (el) { bokKey = ''; rysuj(true); } };
  }
  // Przyciski: pilot telewizora potrafi zgubić zwykłe „kliknięcie”, więc na dużym ekranie działa już samo naciśnięcie,
  // także tuż obok przycisku (kursor pilota jest mało dokładny). Jedno naciśnięcie = jedno działanie.
  const dz = { n: 0, zd: [], dl: 0 };
  function przyciski() {
    const bok = el.querySelector('.mp-side'); let byl = -1e4, typ = '';   // jedno naciśnięcie wysyła kilka zdarzeń: liczy się pierwszy rodzaj, ten sam rodzaj ponownie = nowe naciśnięcie
    const traf = (e) => {
      const b = e.target && e.target.closest && e.target.closest('[data-m]'); if (b) return b; if (e.target && e.target.closest && e.target.closest('.mp-card,.mp-stat')) return null; const t = e.changedTouches ? e.changedTouches[0] : e; if (!t || t.clientX === undefined) return null;
      let naj = null, nd = 18; for (const q of bok.querySelectorAll('[data-m]')) { if (q.dataset.m === 'out2') continue; const c = q.getBoundingClientRect(); if (!c.width) continue; const d = Math.hypot(Math.max(c.left - t.clientX, 0, t.clientX - c.right), Math.max(c.top - t.clientY, 0, t.clientY - c.bottom)); if (d < nd) { nd = d; naj = q; } } return naj;
    };
    const f = (e) => {
      const teraz = performance.now(), w = e.type, b = traf(e); if (dz.zd.length < 40) dz.zd.push([w, Math.round(e.clientX || 0), Math.round(e.clientY || 0), b ? b.dataset.m : (e.target && e.target.className && String(e.target.className.baseVal || e.target.className).slice(0, 20)), e.pointerType || '', Math.round(teraz - e.timeStamp)]); slij();
      if (!b || b.disabled) return; const maly = window.innerWidth <= 760, pelny1 = b.dataset.m === 'tv';
      if (w !== 'click' && (maly || e.button > 0 || (pelny1 && w !== 'pointerup'))) return;
      if (w !== typ && teraz - byl < 900) return; if ((w === 'pointerup' || w === 'mouseup' || w === 'touchend') && !pelny1 && typ !== w && teraz - byl < 900) return;
      typ = w; byl = teraz; klik(b.dataset.m);
    };
    for (const t of ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'click']) bok.addEventListener(t, f, { passive: true });
    // strzałki pilota: przechodzenie między przyciskami, OK naciska
    if (!przyciski.kl) { przyciski.kl = true; for (const t of ['pointerdown', 'click', 'pointercancel']) window.addEventListener(t, (e) => { if (e.target && e.target.closest && e.target.closest('.mp-side')) return; if (dz.zd.length < 40) dz.zd.push(['poza ' + t, Math.round(e.clientX), Math.round(e.clientY), e.target && e.target.nodeName || '']); slij(); }, true); document.addEventListener('keydown', (e) => {
      if (/^(Arrow|Enter)/.test(e.key)) { if (dz.zd.length < 40) dz.zd.push([e.type, e.key]); slij(); } const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!k || !el || e.target.closest && e.target.closest('input')) return;
      const B = [...el.querySelectorAll('.mp-menu [data-m]')].filter(x => x.offsetWidth && !x.disabled), a = document.activeElement, i = B.indexOf(a); if (i < 0) { B[0].focus(); e.preventDefault(); return; }
      const c = a.getBoundingClientRect(), x = c.left + c.width / 2, y = c.top + c.height / 2; let naj = null, nd = 1e9; for (const q of B) { if (q === a) continue; const z = q.getBoundingClientRect(), dx = z.left + z.width / 2 - x, dy = z.top + z.height / 2 - y, w = dx * k[0] + dy * k[1]; if (w < 6 || (k[0] && Math.abs(dy) > 8)) continue; const d = w + 2 * Math.abs(k[0] ? dy : dx); if (d < nd) { nd = d; naj = q; } } if (naj) { naj.focus(); e.preventDefault(); }
    }); }
  }
  // techniczny dziennik ekranu (wersja, rozmiar, kliknięcia, czas liczenia) – żeby dało się znaleźć usterkę na odległość
  let sygnal = null, slijT = 0; function slij(od) { if (!H || !H.dziennik || slijT || dz.n > 60) return; slijT = setTimeout(() => { slijT = 0; dz.n++; H.dziennik({ zd: dz.zd.splice(0), okno: [window.innerWidth, window.innerHeight, window.devicePixelRatio], rys: Math.round(koszt1), klatka: Math.round(klatka), dl: Math.round(dz.dl), f: jakie(), glos: window.VenGlos && window.VenGlos.stan(), pelny: !!fsEl(), pam: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : null, od: Math.round(performance.now() / 6e4) }); dz.dl = 0; }, od || 2500); }
  try { new PerformanceObserver(l => { for (const x of l.getEntries()) dz.dl = Math.max(dz.dl, x.duration); }).observe({ entryTypes: ['longtask'] }); } catch (e) { /* bez pomiaru */ }
  function klik(m) {
    const b = $('[data-m="' + m + '"]'); b.classList.add('wc'); setTimeout(() => b.classList.remove('wc'), 220);
    if (m === 'in') zoom(1.1, undefined, undefined, false, true); else if (m === 'out') zoom(1 / 1.1, undefined, undefined, false, true); else if (m === 'fit') { view = { k: 1, x: 0, y: 0 }; potem(); }
    else if (m === 'sm' || m === 'lg') { scale = Math.min(2, Math.max(.6, scale * (m === 'lg' ? 1.04 : 1 / 1.04))); H.ls('mapa-napisy', String(scale)); potem(); }
    else if (m.slice(0, 2) === 'f-') { firma = m.slice(2); H.ls('firma', firma); sel = null; last = null; firmy(); potem(); } else if (m === 'tv') pelny(); else if (m === 'noc') { H.ls('noc', H.ls('noc') === '1' ? '0' : '1'); cisza(nowAbs()); } else if (m === 'los') losuj(); else if (m === 'mowa') window.VenGlos.przelacz(ogl[ogl.length - 1]); else if (m === 'mci' || m === 'mgl') window.VenGlos.glosnosc(m === 'mgl' ? .1 : -.1, ogl[ogl.length - 1]); else if (m === 'muz') window.VenMuzyka.przelacz(); else if (m.slice(0, 2) === 'r-') window.VenMuzyka.wybierz(m.slice(2)); else if (m === 'cis' || m === 'glo') window.VenMuzyka.glosnosc(m === 'glo' ? .1 : -.1); else if (m === 'grex') H.wgraj(); else if (m === 'out2') { const w = $('[data-m="out2"]'); if (w.dataset.pewne) H.wyloguj(); else { w.dataset.pewne = '1'; w.textContent = 'Na pewno?'; setTimeout(() => { delete w.dataset.pewne; w.textContent = 'Wyloguj'; }, 5000); } }
  }
  function firmy() { for (const f in FIRMY) $('[data-m="f-' + f + '"]').setAttribute('aria-pressed', String(f === jakie())); }
  // Cisza nocna (na każdym koncie, zapamiętana na danym urządzeniu): przycisk włącza tryb, w którym od 22:00 do 6:00 nie ma głosu ani muzyki. Mapa i napisy działają dalej.
  let nocKl = '';
  function cisza(now) {
    if (!el) return; const wl = H.ls('noc') === '1', g = Math.floor(now % 1440 / 60), jest = wl && (g >= 22 || g < 6), kl = wl + '|' + jest; if (kl === nocKl) return; nocKl = kl;
    if (window.VenGlos) window.VenGlos.cisza(jest); if (window.VenMuzyka) window.VenMuzyka.cisza(jest);
    const b = $('[data-m="noc"]'); b.setAttribute('aria-pressed', String(wl)); b.textContent = jest ? 'Cisza do 6' : 'Cisza 22–6'; muzyka();
  }
  function muzyka() {
    const z = window.VenMuzyka; if (!el || !z) return; const s = z.stan(), b = $('[data-m="muz"]');
    b.setAttribute('aria-pressed', String(s.gra)); b.textContent = s.gra && s.czeka ? 'Kliknij!' : s.gra ? 'Muzyka ' + Math.round(s.glos * 100) + '%' : 'Muzyka'; for (const k of ['cis', 'glo']) $('[data-m="' + k + '"]').disabled = !s.gra;
    for (const q of el.querySelectorAll('.zr [data-m]')) q.setAttribute('aria-pressed', String(s.gra && q.dataset.m === 'r-' + s.co));
    const f = $('.mp-muz'), t = s.noc ? 'Cisza nocna do 6:00. Głos i muzyka wrócą same.' : s.gra ? s.tytul + (s.laczy ? ' – łączę…' : '') + ' (' + Math.round(s.glos * 100) + '%)' : ''; if (f.textContent !== t) f.textContent = t;
  }
  function glos() {
    const z = window.VenGlos; if (!el || !z) return; const s = z.stan(), b = $('[data-m="mowa"]');
    b.setAttribute('aria-pressed', String(s.wl)); b.textContent = !s.wl ? 'Głos' : s.brak ? 'Brak głosu' : s.czeka ? 'Głos: kliknij!' : 'Głos ' + Math.round(s.moc * 100) + '%'; for (const k of ['mci', 'mgl']) $('[data-m="' + k + '"]').disabled = !s.wl || s.brak; b.title = s.brak ? 'To urządzenie nie ma polskiego głosu' : 'Włącz albo wyłącz komunikaty głosowe';
  }
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  function pelny() { const d = document.documentElement; try { const p = fsEl() ? (document.exitFullscreen || document.webkitExitFullscreen).call(document) : (d.requestFullscreen || d.webkitRequestFullscreen).call(d); if (p && p.catch) p.catch(() => {}); } catch (e) { /* bez pełnego ekranu */ } }
  document.addEventListener('fullscreenchange', () => { if (el) $('[data-m="tv"]').textContent = fsEl() ? 'Zmniejsz' : 'Pełny ekran'; });
  // mysz w trybie TV chowa się razem z przyciskami
  let idle = null;
  let ruszT = 0; function ruszaj() { const t = performance.now(); if (!el || t - ruszT < 700) return; ruszT = t; el.classList.remove('idle'); clearTimeout(idle); if (tv) idle = setTimeout(() => el && el.classList.add('idle'), 4000); }
  document.addEventListener('pointermove', ruszaj);

  // ---------- przybliżanie i przesuwanie ----------
  const ruch = { p: new Map(), moved: false };
  function gesty(m) {
    m.addEventListener('wheel', e => { if (!tv && !e.ctrlKey && view.k === 1 && e.deltaY > 0) return; e.preventDefault(); const r = m.getBoundingClientRect(); zoom(Math.exp(-Math.max(-60, Math.min(60, e.deltaY * (e.deltaMode ? 30 : 1))) * .001), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    m.addEventListener('pointerdown', e => { if (e.target.closest('button,.mp-card')) return; ruch.p.set(e.pointerId, [e.clientX, e.clientY]); if (ruch.p.size === 1) ruch.moved = false; });
    m.addEventListener('pointermove', e => {
      const o = ruch.p.get(e.pointerId); if (!o) return;
      const n = [e.clientX, e.clientY], r = m.getBoundingClientRect();
      if (ruch.p.size === 1) { if (!ruch.moved && Math.hypot(n[0] - o[0], n[1] - o[1]) < 5) return; ruch.moved = true; if (view.k > 1) { view.x += n[0] - o[0]; view.y += n[1] - o[1]; } }
      else { const q = [...ruch.p.entries()].find(z => z[0] !== e.pointerId)[1]; ruch.moved = true; const d0 = Math.hypot(o[0] - q[0], o[1] - q[1]), d1 = Math.hypot(n[0] - q[0], n[1] - q[1]); if (d0 > 5) zoom(d1 / d0, (n[0] + q[0]) / 2 - r.left, (n[1] + q[1]) / 2 - r.top, true); }
      ruch.p.set(e.pointerId, n); lekko();
    });
    for (const t of ['pointerup', 'pointercancel', 'pointerleave']) m.addEventListener(t, e => { if (ruch.p.delete(e.pointerId) && ruch.moved && !ruch.p.size) rysuj(true); });
  }
  let raf = 0; function lekko() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; rysuj(false); }); }
  function zoom(f, cx, cy, soft, pozniej) {
    const m = $('.mp-map'), W = m.clientWidth, Hh = m.clientHeight; if (cx === undefined) { cx = W / 2; cy = Hh / 2; }
    const k = Math.min(12, Math.max(1, view.k * f)), q = k / view.k; view = { k, x: cx - (cx - view.x) * q, y: cy - (cy - view.y) * q };
    if (k < 1.02) view = { k: 1, x: 0, y: 0 };
    if (soft) lekko(); else if (pozniej) potem(); else rysuj(true);
  }

  // ---------- rysowanie ----------
  const cv = document.createElement('canvas').getContext('2d'), mt = new Map();
  function szer(t, fs, w) { const k = w + '|' + t; let v = mt.get(k); if (v === undefined) { cv.font = w + ' 100px "IBM Plex Sans", "Segoe UI", system-ui, sans-serif'; v = cv.measureText(t).width / 100; mt.set(k, v); } return v * fs; }
  const nak = (a, b, m) => { const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) + m, h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) + m; return w > 0 && h > 0 ? w * h : 0; };
  function przeciecie(x1, y1, x2, y2, r) { let t0 = 0, t1 = 1; const dx = x2 - x1, dy = y2 - y1; for (const [p, q] of [[-dx, x1 - r.x], [dx, r.x + r.w - x1], [-dy, y1 - r.y], [dy, r.y + r.h - y1]]) { if (p === 0) { if (q < 0) return false; } else { const t = q / p; if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; } } } return true; }
  const krzyz = (a, b) => { const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return o(a[0], a[1], b[0]) * o(a[0], a[1], b[1]) < 0 && o(b[0], b[1], a[0]) * o(b[0], b[1], a[1]) < 0; };

  // ramka z numerami: tyle kolumn, żeby była możliwie najmniejsza i najbliższa kwadratu; każda kolumna ma własną szerokość
  function ramka(q, nums, fs) {
    const f = fs * .86, odst = f * .42, wier = f * 1.08, brz = f * .32, W = nums.map(v => szer(v, f, 600)); let naj = null;
    for (let k = 1; k <= nums.length; k++) {
      const kol = []; W.forEach((w, i) => { kol[i % k] = Math.max(kol[i % k] || 0, w); });
      const w = kol.reduce((a, b) => a + b, 0) + odst * (k - 1) + 2 * brz, h = Math.ceil(nums.length / k) * wier + brz * 1.1, oc = Math.max(w, h) + .15 * Math.min(w, h) + (w < h ? f * .3 : 0);
      if (!naj || oc < naj.oc) naj = { oc, k, kol, w, h };
    }
    let x = brz; q.sr = naj.kol.map(w => { const c = x + w / 2; x += w + odst; return c; });
    q.nums = nums; q.per = naj.k; q.fr = f; q.wier = wier; q.w = naj.w; q.h = naj.h; q.ram = true;
  }
  // gdzie na ekranie biegną linie kolejowe: suma od lewego górnego rogu, żeby szybko policzyć tory pod prostokątem
  const mk = document.createElement('canvas'), mx = mk.getContext('2d', { willReadFrequently: true });
  let toryKl = '', toryFn = null;
  function tory(W, Hh, ox, oy, k) { const kl = [W, Hh, ox.toFixed(1), oy.toFixed(1), k.toFixed(5)].join(); if (kl !== toryKl) { toryFn = toryLicz(W, Hh, ox, oy, k); toryKl = kl; } return toryFn; }
  function toryLicz(W, Hh, ox, oy, k) {
    const Z = 3, w = Math.ceil(W / Z) + 1, h = Math.ceil(Hh / Z) + 1; mk.width = w; mk.height = h; const sum = [];
    for (const gl of [true, false]) {
      mx.setTransform(1, 0, 0, 1, 0, 0); mx.clearRect(0, 0, w, h); mx.setTransform(k / Z, 0, 0, k / Z, ox / Z, oy / Z); mx.lineWidth = 1.2 * Z / k; mx.strokeStyle = '#000'; mx.beginPath();
      M.ed.forEach((e, i) => { if ((e[3] >= 95) !== gl) return; M.pts[i].forEach((p, j) => { if (j) mx.lineTo(p[0], p[1]); else mx.moveTo(p[0], p[1]); }); }); mx.stroke();
      const d = mx.getImageData(0, 0, w, h).data, t = new Float32Array((w + 1) * (h + 1));
      for (let y = 0; y < h; y++) { let a = 0; for (let x = 0; x < w; x++) { a += d[(y * w + x) * 4 + 3] / 255; t[(y + 1) * (w + 1) + x + 1] = t[y * (w + 1) + x + 1] + a; } }
      sum.push(t);
    }
    const g = (v, m) => Math.max(0, Math.min(m, Math.round(v / Z)));
    return (b) => { const x0 = g(b.x - 2, w), x1 = g(b.x + b.w + 2, w), y0 = g(b.y - 2, h), y1 = g(b.y + b.h + 2, h), n = w + 1; return sum.map(t => (t[y1 * n + x1] - t[y0 * n + x1] - t[y1 * n + x0] + t[y0 * n + x0]) * Z / 1.2); };
  }

  // napisy odsuwane od siebie, z kreską do kropki
  function rozloz(L, W, Hh, fs, miasta, OB, tor) {
    const KATY = []; for (let i = 0; i < 24; i++) KATY.push(i * Math.PI / 12);
    const R = [fs * 1.35, fs * 2, fs * 3, fs * 4.6, fs * 6.6, fs * 9, fs * 12, fs * 16, fs * 21];
    const RR = [1.05, 1.3, 1.6, 2, 2.5, 3.1, 3.8, 4.7, 5.8, 7.2, 9, 11].map(x => x * fs), KR = []; for (let i = 0; i < 24; i++) KR.push(i * Math.PI / 12);
    const kand = L.map(o => {
      const zx = (o.ram ? 11 : 21) * fs + o.w + 40, zy = (o.ram ? 11 : 21) * fs + o.h + 40, OBb = OB.filter(q => Math.abs(q.sx - o.sx) < zx && Math.abs(q.sy - o.sy) < zy), mb = miasta.filter(m => m.x < o.sx + zx && m.x + m.w > o.sx - zx && Math.abs(m.y - o.sy) < zy);
      const c = []; for (const r of o.ram ? RR : R) for (const a of o.ram ? KR : KATY) {
        const ux = Math.cos(a), uy = Math.sin(a), cx = o.sx + ux * (r + o.w / 2 * Math.abs(ux)), cy = o.sy + uy * (r + o.h / 2 * Math.abs(uy)) + (Math.abs(ux) > .9 ? 0 : 0);
        const b = { x: cx - o.w / 2, y: cy - o.h / 2, w: o.w, h: o.h, r };
        if (b.x < 4 || b.y < 4 || b.x + b.w > W - 4 || b.y + b.h > Hh - 4 - (0)) continue;
        b.ex = Math.min(b.x + b.w, Math.max(b.x, o.sx)); b.ey = Math.min(b.y + b.h, Math.max(b.y, o.sy));
        let s = r * .55 + (ux < -.3 ? 1.5 : 0);
        for (const q of OBb) { const z = q === o ? q.mr * .9 : q.mr + 3; if (q.sx > b.x - z && q.sx < b.x + b.w + z && q.sy > b.y - z && q.sy < b.y + b.h + z) s += o.ram ? 160 : 55; }
        for (const m of mb) { const n = nak(b, m, 1); if (n) s += (o.ram ? 45 : 6) + n * .05; }
        if (o.ram) { const t = tor(b); s += (t[0] * 9 + t[1] * 5) / Math.sqrt(fs) * 1.6 + (t[0] + t[1] > 1 ? 14 : 0); }
        const p = prevPos.get(o.id); if (p) { const dx = b.x - o.sx - p[0], dy = b.y - o.sy - p[1]; if (dx * dx + dy * dy < 9) s -= fs * 1.6; }
        b.s = s; c.push(b);
      }
      if (!c.length) c.push({ x: Math.max(4, Math.min(W - o.w - 4, o.sx + 10)), y: Math.max(4, Math.min(Hh - o.h - 4, o.sy - o.h / 2)), w: o.w, h: o.h, r: 0, s: 0, ex: o.sx, ey: o.sy });
      return c.sort((a, b) => a.s - b.s);
    });
    const poz = new Array(L.length).fill(null);
    const gest = L.map(o => L.reduce((n, q) => n + (Math.hypot(q.sx - o.sx, q.sy - o.sy) < fs * 9 ? 1 : 0), 0));
    const kol = L.map((_, i) => i).sort((a, b) => (L[b].h - L[a].h > fs ? 1 : L[a].h - L[b].h > fs ? -1 : 0) || gest[b] - gest[a]);
    const koszt = (i, b, best) => {
      let s = b.s; const o = L[i], l1 = [[o.sx, o.sy], [b.ex, b.ey]];
      for (let j = 0; j < L.length && s < best; j++) {
        const p = poz[j]; if (!p || j === i) continue;
        const n = nak(b, p, 3); if (n) s += 90 + n * .6;
        if (b.r > fs && przeciecie(o.sx, o.sy, b.ex, b.ey, p)) s += 45;
        if (p.r > fs && przeciecie(L[j].sx, L[j].sy, p.ex, p.ey, b)) s += 45;
        if (b.r > fs && p.r > fs && krzyz(l1, [[L[j].sx, L[j].sy], [p.ex, p.ey]])) s += 30;
      }
      return s;
    };
    for (let pass = 0; pass < 4; pass++) for (const i of kol) { let best = 1e9, bb = null; for (const b of kand[i]) { if (b.s >= best) break; const s = koszt(i, b, best); if (s < best) { best = s; bb = b; } } poz[i] = bb; }
    return poz;
  }
  // sąsiednie pociągi dostają wyraźnie różne kolory; kolor zostaje, dopóki nikt obok nie ma takiego samego
  function koloruj(L, fs) {
    const m = L.filter(o => o.t === 'j'), nei = (a, b) => Math.min(Math.hypot(a.sx - b.sx, a.sy - b.sy), Math.max(0, Math.max(a.lx, b.lx) - Math.min(a.lx + a.w, b.lx + b.w)) + Math.max(0, Math.max(a.ly, b.ly) - Math.min(a.ly + a.h, b.ly + b.h)));
    const done = [];
    for (const o of m.slice().sort((a, b) => (prevCol.has(b.id) ? 1 : 0) - (prevCol.has(a.id) ? 1 : 0))) {
      const w = KOL.map(() => 0); for (const q of done) { const d = nei(o, q); if (d < fs * 9) w[q.ci] += 1 + (fs * 9 - d) / fs * 2; else w[q.ci] += .05; }
      const p = prevCol.get(o.id); if (p !== undefined) w[p] -= 1.5;
      let c = 0; w.forEach((x, i) => { if (x < w[c]) c = i; }); o.ci = c; o.kol = KOL[c]; prevCol.set(o.id, c); done.push(o);
    }
  }

  const IKONA = {
    stoi: '<rect class="kw" x="-10" y="-10" width="20" height="20" rx="4"/>',
    jedzie: '<path d="M13 0L-8 -10.5L-3.6 0L-8 10.5Z"/>', stoiwtrasie: '<circle r="8.5"/>'
  };
  // znaczek w rogu napisu: ptaszek = potwierdzone, pytajnik = prognoza. Rysowany kreską, bez czcionki.
  const znak = (x, y, r, pr) => '<g class="znk ' + (pr ? 'nie' : 'tak') + '" transform="translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ') scale(' + (r / 10).toFixed(3) + ')"><circle r="10"/><path d="' + (pr ? 'M-3.4 -2.8C-3.4 -7 3.6 -7 3.4 -2.8C3.2 -.2 0 -.2 0 2.4M0 5.8V5.9' : 'M-4.8 .4L-1.4 3.8L4.8 -3.6') + '"/></g>';
  let last = null;
  // co kilka sekund tylko sprawdzenie, czy zmieniła się minuta (zegar, ogłoszenia); pełny rysunek rzadziej
  let minuta = -1; function tyknij() { const now = nowAbs(), m = Math.floor(now); if (m === minuta || !last) return; minuta = m; if (Math.floor(now / 1440) !== last.D.day) { rysuj(true); return; } bokZegar(now); ogloszenia(last, now); statystyki(last, now); }
  // przybliżenie i miejsce na mapie zapamiętane (niezależnie od wielkości okna), wracają po odświeżeniu
  function widokZapisz(W, Hh) { const t = view.k === 1 ? '' : [view.k, (W / 2 - view.x) / view.k / W, (Hh / 2 - view.y) / view.k / Hh].map(v => v.toFixed(4)).join(); if (t !== widokTxt) { widokTxt = t; H.ls('widok', t); } }
  function widokWczytaj(W, Hh) { widokTxt = H.ls('widok') || ''; const p = widokTxt.split(',').map(Number); if (p.length === 3 && p.every(isFinite) && p[0] > 1 && p[0] <= 12) view = { k: p[0], x: W / 2 - p[1] * p[0] * W, y: Hh / 2 - p[2] * p[0] * Hh }; }
  let widokTxt = null;
  let koszt1 = 0, ostatni = 0, klatka = 0;
  // karta w tle albo zgaszony ekran: przeglądarka wstrzymuje rysowanie, więc takiego pomiaru nie wolno brać (mapa stawała potem na wiele minut)
  let ukrycia = 0; document.addEventListener('visibilitychange', () => { ukrycia++; });
  function rysuj(full) { const t = performance.now(), l = layoutAt; rysuj1(full); ostatni = performance.now(); const u = ukrycia; requestAnimationFrame(() => setTimeout(() => { if (u === ukrycia && !document.hidden) klatka = klatka * .6 + Math.min(3000, performance.now() - t) * .4; }, 0)); if (layoutAt !== l) koszt1 = koszt1 ? koszt1 * .6 + (ostatni - t) * .4 : ostatni - t; }
  // najpierw przeglądarka pokazuje wciśnięty przycisk, potem liczy mapę; kilka szybkich kliknięć = jedno liczenie
  let zamow = 0; function potem() { if (zamow) return; zamow = 1; requestAnimationFrame(() => setTimeout(() => { zamow = 0; rysuj(true); }, 0)); }
  function rysuj1(full) {
    if (!el || !M || !H.state.DB) return;
    const m = $('.mp-map'), W = m.clientWidth, Hh = m.clientHeight; if (W < 50 || Hh < 50) return;
    if (widokTxt === null) widokWczytaj(W, Hh); else if (full && !ruch.p.size) widokZapisz(W, Hh);
    const sk = W + 'x' + Hh; if (sk !== sizeKey) { sizeKey = sk; full = true; prevPos.clear(); }
    const now = nowAbs();
    if (full || !last || performance.now() - layoutAt > Math.max(H.oszczednie ? 9e4 : 20000, koszt1 * 60, klatka * 60)) { full = true; }
    const st = full || !last || Math.abs(now - last.now) > .05 ? stan(now) : last; st.now = now; last = st;
    const dol = 0, pad = W > 700 ? 26 : 10, bb = [150, 200, 4055, 3835], k0 = Math.min((W - 2 * pad) / (bb[2] - bb[0]), (Hh - dol - 2 * pad) / (bb[3] - bb[1])), k = k0 * view.k;
    const ox = (W - (bb[2] - bb[0]) * k0) / 2, oy = (Hh - dol - (bb[3] - bb[1]) * k0) / 2;
    const X = (x) => (ox + (x - bb[0]) * k0) * view.k + view.x, Y = (y) => (oy + (y - bb[1]) * k0) * view.k + view.y;
    $('.geo').setAttribute('transform', 'translate(' + X(0) + ' ' + Y(0) + ') scale(' + k + ')');
    const fs = Math.max(W > 600 && window.devicePixelRatio > 1.3 ? 7 : 9.5, Math.min(W * .62, Hh) / 80) * scale;
    const ov = $('.ov'), malo = W < 620 && view.k < 2.4;   // telefon: na całej Polsce same numery, pełne napisy po przybliżeniu
    // miasta
    const wid = (x, y, z) => x > -z && y > -z && x < W + z && y < Hh + z;
    const cit = []; const cs = fs * 1.4, MM = malo ? ['Warszawa', 'Kraków', 'Wrocław', 'Poznań', 'Gdynia', 'Szczecin', 'Lublin', 'Białystok'] : [...new Set(st.stoi.map(o => o.c).concat(MIASTA))];
    // pogoda: temperatura przy każdym podpisanym mieście (pogoda.js); lista miast idzie do pytania o prognozę
    const PG = window.VenPogoda;
    if (PG) PG.potrzebne(MM.map(c => { const p = punkt(c); if (!p) return null; const g = PG.geo(c) || geoZ(p); return [c, g[0], g[1]]; }).filter(Boolean));
    for (const c of MM) { const p = punkt(c); if (!p) continue; const x = X(p[0]), y = Y(p[1]); if (!wid(x, y, 60)) continue; const tp = PG ? PG.daj(c) : null; const w = szer(c + (tp ? ' ' + tp.txt : ''), cs, 500); const zaj = st.stoi.some(o => o.c === c); const od = cs * (zaj ? 1.25 : .55), lewo = x + od + w > W - 2 && x - od - w > 2; /* podpis, który nie mieści się przy prawej krawędzi mapy (np. Hrubieszów), stoi po lewej stronie punktu */ cit.push({ c, tp, px: x, py: y, x: lewo ? x - od - w : x + od, y: y - cs * .62, w, h: cs * 1.2 }); }
    // elementy
    const L = [], ST = [];
    for (const o of st.jad) { const x = X(o.x), y = Y(o.y); if (!wid(x, y, 0)) continue; const a = malo ? o.vens.join(' + ') : venT(o.vens), b = malo ? '' : nrP(o.run), c = malo ? '' : naz(o.run), w = Math.max(szer(a, fs, 700), szer(b, fs, 600), szer(c, fs * .86, 500)) + fs * .7; L.push(Object.assign(o, { sx: x, sy: y, a, b, nz: c, w, h: fs * (malo ? 1.62 : c ? 3.65 : 2.6), mr: fs * (malo ? .55 : .8) })); }
    for (const o of st.stoi) {
      const x = X(o.x), y = Y(o.y); if (!wid(x, y, 0)) continue;
      const n = o.l.length, q = { id: o.id, t: 's', o, sx: x, sy: y, mr: fs * (malo ? .6 : .85) };
      q.n = n; ST.push(q);
      // mała ramka z numerami automatów, które tu stoją (na telefonie dopiero po przybliżeniu)
      if (!malo) { ramka(q, o.l.map(z => String(z.v)), fs); L.push(q); }
    }
    // pociąg ruszający albo wjeżdżający nie chowa się pod kwadratem miasta: strzałka stoi tuż obok, po stronie, w którą jedzie
    const wol = [];
    for (const o of L) {
      if (o.t !== 'j') continue; const q = ST.find(z => Math.hypot(z.sx - o.sx, z.sy - o.sy) < z.mr * 1.25 + o.mr); if (!q) { wol.push(o); continue; }
      const dx = o.sx - q.sx, dy = o.sy - q.sy, a0 = Math.hypot(dx, dy) > 2 ? Math.atan2(dy, dx) : o.dir === null ? -Math.PI / 2 : o.dir, R = q.mr * 1.3 + o.mr;
      let bx = 0, by = 0; for (const k of [0, 1, -1, 2, -2, 3, -3, 4]) { const a = a0 + k * Math.PI / 4.5; bx = q.sx + Math.cos(a) * R; by = q.sy + Math.sin(a) * R; if (!wol.some(z => Math.hypot(z.sx - bx, z.sy - by) < o.mr * 1.7)) break; }
      o.sx = bx; o.sy = by; wol.push(o);
    }
    if (full) {
      const poz = rozloz(L, W, Hh, fs, cit, [...new Set(L.concat(ST))], tory(W, Hh, X(0), Y(0), k)); prevPos.clear();
      L.forEach((o, i) => { o.lx = poz[i].x; o.ly = poz[i].y; prevPos.set(o.id, [poz[i].x - o.sx, poz[i].y - o.sy]); });
      layoutAt = performance.now();
    } else L.forEach(o => { const p = prevPos.get(o.id) || [fs, -o.h / 2]; o.lx = o.sx + p[0]; o.ly = o.sy + p[1]; });
    koloruj(L, fs);
    items = [...new Set(ST.concat(L))];
    let s = '<g class="mi" font-size="' + cs.toFixed(1) + '">';
    const zajete = new Set(st.stoi.map(o => o.c));
    for (const c of cit) { const n = zajete.has(c.c) ? '' : '<circle cx="' + c.px.toFixed(1) + '" cy="' + c.py.toFixed(1) + '" r="' + (cs * .2).toFixed(1) + '"/>'; s += n; s += '<text x="' + c.x.toFixed(1) + '" y="' + (c.y + cs).toFixed(1) + '">' + esc(c.c) + (c.tp ? '<tspan class="tp' + (c.tp.mroz ? ' zl' : '') + '" dx="' + (cs * .28).toFixed(1) + '">' + c.tp.txt + '</tspan>' : '') + '</text>'; }
    s += '</g><g class="kr">';
    for (const o of L) { const ex = Math.min(o.lx + o.w, Math.max(o.lx, o.sx)), ey = Math.min(o.ly + o.h, Math.max(o.ly, o.sy)); s += '<line x1="' + o.sx.toFixed(1) + '" y1="' + o.sy.toFixed(1) + '" x2="' + ex.toFixed(1) + '" y2="' + ey.toFixed(1) + '" stroke="' + (o.kol || '#dfe8ea') + '"/>'; }
    s += '</g>';
    for (const o of items) {
      const on = sel === o.id ? ' on' : '';
      if (o.t === 'j') {
        s += '<g class="it' + on + '" data-id="' + esc(o.id) + '" fill="' + o.kol + '" transform="translate(' + o.sx.toFixed(1) + ' ' + o.sy.toFixed(1) + ') scale(' + (o.mr / 10).toFixed(3) + ')' + (o.dir === null ? '' : ' rotate(' + (o.dir * 180 / Math.PI).toFixed(0) + ')') + '">' + IKONA[o.dir === null ? 'stoiwtrasie' : 'jedzie'] + '</g>';
      } else {
        const r = o.mr, b = r * 2;
        s += '<g class="it st' + on + '" data-id="' + esc(o.id) + '"><rect class="kw" x="' + (o.sx - r).toFixed(1) + '" y="' + (o.sy - r).toFixed(1) + '" width="' + b.toFixed(1) + '" height="' + b.toFixed(1) + '" rx="' + (r * .4).toFixed(1) + '"/><text class="kn" font-size="' + (r * 1.45).toFixed(1) + '" x="' + o.sx.toFixed(1) + '" y="' + (o.sy + r * .52).toFixed(1) + '">' + o.n + '</text></g>';
      }
    }
    for (const o of L) {
      const on = sel === o.id ? ' on' : '', x = o.lx, y = o.ly, F = fs.toFixed(1), rx = (fs * .3).toFixed(1);
      const tx = (k, cx, ty, t) => '<text class="' + k + ' sr" x="' + cx.toFixed(1) + '" y="' + ty.toFixed(1) + '">' + esc(t) + '</text>', R = fs * .3, hg = malo ? o.h : fs * 1.34;
      if (o.t === 'j') s += '<g class="lb' + on + '" data-id="' + esc(o.id) + '" font-size="' + F + '"><rect class="tl" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + o.w.toFixed(1) + '" height="' + o.h.toFixed(1) + '" rx="' + rx + '" stroke="' + o.kol + '"/>' +
        (malo ? '<rect fill="' + o.kol + '" x="' + x + '" y="' + y + '" width="' + o.w + '" height="' + o.h + '" rx="' + rx + '"/>' : '<path fill="' + o.kol + '" d="M' + x + ' ' + (y + hg) + 'v' + (R - hg) + 'a' + R + ' ' + R + ' 0 0 1 ' + R + ' -' + R + 'h' + (o.w - 2 * R) + 'a' + R + ' ' + R + ' 0 0 1 ' + R + ' ' + R + 'v' + (hg - R) + 'z"/>') +
        tx('v', x + o.w / 2, y + fs * (malo ? 1.13 : 1.04), o.a) + (malo ? '' : tx('p', x + o.w / 2, y + fs * 2.32, o.b) + (o.nz ? '<text class="p nz sr" font-size="' + (fs * .86).toFixed(1) + '" x="' + (x + o.w / 2).toFixed(1) + '" y="' + (y + fs * 3.3).toFixed(1) + '">' + esc(o.nz) + '</text>' : '')) + znak(x + o.w + fs * .12, y - fs * .1, fs * .44, o.pr.some(Boolean)) + '</g>';
      else s += '<g class="lb ra' + on + '" data-id="' + esc(o.id) + '" font-size="' + o.fr.toFixed(1) + '"><rect class="tl" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + o.w.toFixed(1) + '" height="' + o.h.toFixed(1) + '" rx="' + rx + '"/>' + o.nums.map((v, i) => tx(o.o.l[i].pr ? 'n pr' : 'n', x + o.sr[i % o.per], y + o.fr * .98 + Math.floor(i / o.per) * o.wier, v)).join('') + znak(x + o.w + fs * .12, y - fs * .1, fs * .38, o.o.l.some(z => z.pr)) + '</g>';
    }
    ov.innerHTML = s;
    trasa(); bok(st, now, full); ogloszenia(st, now); karta(now); statystyki(st, now);
  }
  // ---------- ogłoszenia: odjazdy i przyjazdy dokładnie wtedy, kiedy pokazuje je mapa ----------
  let oglD = null, ogl = [], oglDo = null, oglKey = '', oglHtml = '';
  // pełna nazwa stacji (skróty z Dodatku B i GREX-a rozwinięte)
  const stacja = (r) => {
    let t = H.E.prettyStation(r).replace(/^\([^)]*\)\s*/, '').replace(/\*+\)?/g, '').replace(/\bG[łl]\.\s*Tow\.?$/, 'Główna Towarowa').trim();
    const zen = /^(Gdynia|Bydgoszcz|Zielona Góra|Pi[łl]a|Bielsko.Biała|Warszawa)/.test(t), ni = /^(Opole|Kielce)/.test(t);
    for (const [a, b] of [[/ G[łl]\.?$/, zen ? ' Główna' : ni ? ' Główne' : ' Główny'], [/ Gł\. /, ' Główna '], [/ Wsch\.?$/, /^(Chełm|Zamość)/.test(t) ? ' Wschodni' : ' Wschodnia'], [/ Port Centr\.?$/, ' Port Centralny'], [/ Centr\.?$/, ' Centralna'], [/ Zach\.?$/, ' Zachodnia'], [/ Gda\.?$/, ' Gdańska'], [/ Groch\.?$/, ' Grochów'], [/ Posto?j?\.?$/, ' Postojowa'], [/ Pł\.?$/, ' Płaszów'], [/ Bak\.?$/, ' Bakończyce'], [/ Fabr\.?$/, ' Fabryczna'], [/ Grn\.?$/, ' Górna'], [/ Wlkp\.?$/, ' Wielkopolski'], [/ Tow\.?$/, ' Towarowe']]) t = t.replace(a, b);
    return t.replace(/ Towarowa$/, ' Towarowa').replace('Bielsko Biała', 'Bielsko-Biała');
  };
  const nazwaP = (x) => naz(x).replace(/\b\d+\b/g, ' ').replace(/\s*\/.*$/, '').replace(/\s+/g, ' ').trim();
  const jedzieW = (a, t) => { let c = null; for (const x of a.tl) if (x.depAbs <= t && x.arrAbs > t) c = x; return c; };
  const spis = (l) => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' i ' + l[l.length - 1];
  function zdarzenia(D, od, dok) {
    const m = new Map();
    for (const a of D.akt) for (const x of a.tl) for (const [p, t] of [[0, x.depAbs], [1, x.arrAbs]]) {
      if (!(t > od && t <= dok) || jedzieW(a, p ? t - .01 : t + .01) !== x || !miejsce(p ? x.to : x.from)) continue;
      const k = p + '|' + x.key + '|' + t + '|' + (p ? x.to : x.from), o = m.get(k); if (o) o.v.push(a.v); else m.set(k, { k, p, t, x, v: [a.v] });
    }
    return [...m.values()].sort((a, b) => a.t - b.t || b.p - a.p).map(o => {
      const q = o.v.filter(v => H.E.firmOf(v) === 'Q'), f = o.v.filter(v => H.E.firmOf(v) !== 'Q'), wiele = o.v.length > 1, s = stacja(o.p ? o.x.to : o.x.from), c = stacja(o.x.to);
const pn = nazwaP(o.x), pc = o.x.tech ? 'przejazd techniczny' : (nrP(o.x) + ' ' + naz(o.x)).trim(), sl = window.VenGlos ? window.VenGlos.slug : String;
      o.kto = venT(o.v); o.nap = (o.p ? (wiele ? 'dojechały' : 'dojechał') + ': ' + s : (wiele ? 'ruszają: ' : 'rusza: ') + s + ' → ' + c); o.poc = pc;
      // komunikat głosowy: numer VEN, stacja i sama nazwa pociągu, bez jego numeru
      o.mow = [q.length ? 'Wen ' + spis(q) : '', f.length ? 'Ledatel ' + spis(f.map(v => String(v).replace(/^F/, 'ef '))) : ''].filter(Boolean).join(' oraz ') + ' ' + (o.p ? (wiele ? 'dojechały' : 'dojechał') + ' do stacji ' + s : (wiele ? 'ruszają' : 'rusza') + ' ze stacji ' + s + ' do stacji ' + c) + '.' + (pn ? ' Pociąg ' + pn + '.' : '');
      o.cz = q.map((v, i) => (i ? 'i' : 'w') + v).concat(f.map((v, i) => (i ? 'il' : q.length ? 'ol' : 'l') + String(v).slice(1)), o.p ? [(wiele ? 'a2-' : 'a1-') + sl(s)] : [(wiele ? 'd2-' : 'd1-') + sl(s), 'k-' + sl(c)], pn ? ['t-' + sl(pn)] : []); return o;
    });
  }
  // wiersze, które się nie mieszczą, są ukrywane w całości
  let oglW = 0; function oglUtnij() { const b = $('.mp-ogl'); oglW = b.clientHeight; const d = b.getBoundingClientRect().bottom - 4; [...b.children].forEach((p, i) => { p.style.visibility = ''; if (i && p.getBoundingClientRect().bottom > d) p.style.visibility = 'hidden'; }); }
  let oglMin = '';
  function ogloszenia(st, now) {
    const km = Math.floor(now * 4) + '|' + st.D.f + '|' + $('.mp-ogl').clientHeight; if (km === oglMin && oglD === st.D) return; oglMin = km; oglD = st.D;
    const f = st.D.f; if (oglDo === null || oglKey !== f || now < oglDo - 5) { oglKey = f; ogl = zdarzenia(st.D, now - 90, now).slice(-6); }
    else if (now > oglDo) for (const o of zdarzenia(st.D, oglDo, now)) { if (ogl.some(q => q.p === o.p && q.x.key === o.x.key && q.kto === o.kto && Math.abs(q.t - o.t) < 120)) continue; ogl.push(o); if (now - o.t < 3 && window.VenGlos) window.VenGlos.powiedz(o); }
    oglDo = now; ogl = ogl.slice(-6);
    const h = ogl.length ? ogl.slice().reverse().map(o => '<p class="' + (o.p ? 'pr' : 'od') + '"><i>' + clk(o.t) + '</i> <b>' + esc(o.kto) + '</b> ' + esc(o.nap) + ' <em>' + esc(o.poc) + '</em></p>').join('') : '<p>Czekam na najbliższy odjazd albo przyjazd.</p>';
    if (h !== oglHtml || !$('.mp-ogl').firstChild) { oglHtml = h; $('.mp-ogl').innerHTML = h; oglUtnij(); } else if (oglW !== $('.mp-ogl').clientHeight) oglUtnij();
  }
  // zegar z sekundami i data pośrodku panelu
  let zegKl = '', czcionki = 0, sekM = -1;
  function zegar(g, d) {
    const c = $('.mp-clock'), a = c.firstChild, u = a.firstChild, b = c.lastChild; if (u.textContent !== g) u.textContent = g; if (b.textContent !== d) b.textContent = d;
    const kz = d + c.clientWidth + 'x' + window.innerHeight + '|' + czcionki; if (kz === zegKl) return; zegKl = kz;
    const W = c.clientWidth, Hs = Math.min(window.innerHeight, 3000), cs = getComputedStyle(a).fontFamily, sz = (t, w) => { cv.font = w + ' 100px ' + cs; return cv.measureText(t).width / 100; };
    a.style.fontSize = Math.floor(Math.min(W / (sz('00:00', 700) + sz('00', 700) * .42 + .08) * .96, Hs * .2)) + 'px'; b.style.fontSize = Math.floor(Math.min(W / sz(d, 600) * .99, Hs * .05)) + 'px';
    for (const x of c.children) if (x.scrollWidth > x.clientWidth) x.style.fontSize = Math.floor(parseFloat(x.style.fontSize) * x.clientWidth / x.scrollWidth * .98) + 'px';
  }
  // GREX starszy niż 36 godzin: żółty pasek w panelu (nie na mapie), znika sam po wgraniu nowego
  const STARY = 36 * 60;
  function stary(now) {
    const p = $('.mp-stary'), e = H.state.DB && H.state.DB.exportAbs, m = e === null || e === undefined ? 0 : now - e, t = m >= STARY ? 'GREX sprzed ' + (m < 2880 ? (m < 2520 || m >= 2700 ? Math.floor(m / 60) + ' godzin' : Math.floor(m / 60) + ' godziny') : Math.floor(m / 1440) + ' dni') + ' – wgraj nowy' : '';
    if (p.textContent !== t) { p.textContent = t; p.hidden = !t; }
  }
  // co sekundę zmieniają się tylko cyfry sekund; reszta panelu raz na minutę
  function sekundy() {
    if (!H || !el || !el.isConnected || H.state.tab !== 'mapa' || document.hidden) return; const n = nowAbs() + 1e-6, m = Math.floor(n), t = String(Math.floor((n - m) * 60)).padStart(2, '0'), x = $('.mp-clock s');
    if (m !== sekM) { sekM = m; bokZegar(n); } if (x.textContent !== t) x.textContent = t;
    if (Date.now() - statT >= 6000) { odlicz(); if (losO) losO = null; else statI++; statPokaz(); }   // po wylosowanej wracają zwykłe statystyki
  }

  // ---------- statystyki: liczone z planu raz na minutę, pokazywane po kolei ----------
  // cienki pasek na dole okna pokazuje, ile zostało do następnej statystyki; rysuje go sama przeglądarka (animacja w styl.css), tu tylko start od nowa
  function odlicz() { statT = Date.now(); const s = $('.mp-stat'), a = s.classList.contains('o1'); s.classList.toggle('o1', !a); s.classList.toggle('o2', a); }
  let statP = null, statI = 0, statT = 0, statK = '', statL = [], statHtml = '';
  const PTKM = 5.62, dlug = new WeakMap(), tys = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '\u00a0');
  // ile km trasy ma za sobą pociąg po „min” minutach od odjazdu
  function kmPo(x, min) {
    const T = x.T; let c = dlug.get(T); if (!c) { c = [0]; for (let i = 1; i < T.p.length; i++) c.push(c[i - 1] + Math.hypot(T.p[i][0] - T.p[i - 1][0], T.p[i][1] - T.p[i - 1][1]) / PTKM); dlug.set(T, c); }
    if (min >= x.arrAbs - x.depAbs) return c[c.length - 1]; if (min <= 0) return 0; const p = VM.posAt(T, x.B, min); return c[p.i] + Math.hypot(p.x - T.p[p.i][0], p.y - T.p[p.i][1]) / PTKM;
  }
  const odm = (n, a, b, c) => n === 1 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c;
  const MC = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
  // serwis (tylko Quattro): miasta z serwisantami i magazynem, a przy nich automaty, które dziś tam będą (v), i te, które mają tam dziś co najmniej 2,5 h postoju (o)
  function serwis(D) {
    const Z = H.plan && H.plan.fir; if (!Z || D.f === 'l' || !Z.pr.length) return null; const d0 = D.day * 1440, d1 = d0 + 1440, m = new Map(), daj = (c) => m.get(c) || m.set(c, { c, s: [], mag: Z.mag.indexOf(c) >= 0, v: [], o: [] }).get(c); let n = 0;
    for (const [os, c] of Z.pr) daj(c).s.push(os); for (const c of Z.mag) daj(c);
    for (const a of D.akt) {
      if (H.E.firmOf(a.v) !== 'Q') continue; n++;
      a.tl.forEach((x, i) => { const nx = a.tl[i + 1]; if (x.arrAbs >= d1 || (nx && nx.depAbs <= d0)) return; const c = miejsce(x.to); if (!c) return; const o = daj(c); if (o.v.indexOf(a.v) < 0) o.v.push(a.v); if (Math.min(d1, nx ? nx.depAbs : d1) - Math.max(d0, x.arrAbs) >= 150 && o.o.indexOf(a.v) < 0) o.o.push(a.v); });
    }
    const M = [...m.values()], ile = (f, p) => { const S = new Set(); for (const o of M) if (f(o)) o[p || 'v'].forEach(v => S.add(v)); return S.size; };
    return { Z, n, M, ile, na: M.filter(o => o.s.length && o.v.length).map(o => [o, o.v.length / o.s.length]).sort((a, b) => b[1] - a[1]) };
  }
  const STAN = [['j', 'Jeżdżą'], ['s', 'Stoją, brak wpisów'], ['n', 'W naprawie'], ['w', 'Wyłączone'], ['p', 'U producenta']], jedno = (x) => String(Math.round(x * 10) / 10).replace('.', ',');
  function statLicz(D, now) {
    const L = [], d0 = D.day * 1440, d1 = d0 + 1440, poc = new Map(), ruch = new Array(24).fill(0); const rek = [], stac = new Map(); let km = 0, kmD = 0;
    for (const a of D.akt) {
      let kv = 0;
      for (const x of a.tl) {
        if (x.arrAbs <= d0 || x.depAbs >= d1) continue;
        for (let h = 0; h < 24; h++) { const t = d0 + h * 60 + 30; if (x.depAbs <= t && x.arrAbs > t) ruch[h]++; }
        if (x.T) { const od = kmPo(x, d0 - x.depAbs), dz = kmPo(x, now - x.depAbs), k = kmPo(x, d1 - x.depAbs); kmD += k - od; if (dz > od) { km += dz - od; kv += dz - od; } }
        if (x.tech || x.depAbs < d0) continue;
        const k = num(x) + '|' + x.depAbs + '|' + x.from, o = poc.get(k); if (o) { o.v.push(a.v); continue; } poc.set(k, { x, v: [a.v], km: x.T ? kmPo(x, 1e9) : 0 });
      }
      // miasta, które automat dziś odwiedza (cały dzień, od teraz wg planu): nocowanie, postój i przystanek; w mieście liczony raz
      const tu = new Set(); a.tl.forEach((x, i) => { const nx = a.tl[i + 1], c = x.arrAbs < d1 && (!nx || nx.depAbs > d0) && miejsce(x.to); if (c) tu.add(c); });
      for (const c of tu) stac.set(c, (stac.get(c) || 0) + 1);
      if (kv >= 1) rek.push([esc(venT([a.v])), kv]);
    }
    const czas = (m) => Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + Math.round(m % 60) + ' min' : ''), P = [...poc.values()], dojech = P.filter(o => o.x.arrAbs <= now).length, jedzie = P.filter(o => o.x.depAbs <= now && o.x.arrAbs > now).length;
    const okr = (n) => tys(n >= 1000 ? Math.round(n / 100) * 100 : n >= 100 ? Math.round(n / 10) * 10 : n);
    // [tytuł, treść, dopisek, rodzaj]: l = lista z paskami, w = wykres, reszta = jedna duża liczba
    const lista = (l, n) => l.slice(0, n).map(q => '<div><span>' + q[0] + '</span><u><i style="width:' + (100 * q[1] / l[0][1]).toFixed(1) + '%"></i></u><b>' + okr(q[1]) + '</b></div>').join('');
    if (kmD) L.push(['Dziś przejechane razem', '<b>' + okr(km) + '</b> km', 'wszystkie automaty, do północy ok. ' + okr(kmD) + ' km']);
    rek.sort((a, b) => b[1] - a[1]); if (rek.length) L.push(['Najwięcej km dziś, od północy do teraz', lista(rek, 8), '', 'l']);
    const ms = H.plan.mies;
    if (ms) {
      const t3 = (D.f === 'q' ? ms.q : D.f === 'l' ? ms.l : ms.q.concat(ms.l)).slice().sort((a, b) => b[1] - a[1]).slice(0, 5), od = H.E.dayLabel(ms.od).split('.'), dw = H.E.dayLabel(ms.do).split('.');
      if (t3.length) L.push(['Top 5 ' + MC[dw[1] - 1] + ': najwięcej km (' + (od[1] === dw[1] ? +od[0] : +od[0] + '.' + od[1]) + '–' + +dw[0] + '.' + dw[1] + ')', t3.map(q => '<div><span>' + esc(venT([q[0]])) + '</span><p><u><i style="width:' + (100 * q[1] / t3[0][1]).toFixed(1) + '%"></i></u><small>na ' + q[2] + (q[2] === 1 ? ' pociągu' : ' pociągach') + '<em>, ' + q[3] + ' ' + odm(q[3], 'kurs', 'kursy', 'kursów') + '</em></small></p><b>' + okr(q[1]) + ' km</b></div>').join(''), '', 'l t3']);
    }
    // ta sama nazwa, inny numer = ten sam pociąg w drugą stronę: na liście raz, z dłuższą trasą
    const poc1 = (x) => nazwaP(x).toLowerCase() || num(x), byly = new Set(), tr = P.filter(o => o.km).sort((a, b) => b.km - a.km).filter(o => { const k = poc1(o.x); if (byly.has(k)) return false; byly.add(k); return true; }); if (tr.length) L.push(['Najdłuższe trasy dziś (km)', lista(tr.map(o => [esc(num(o.x)), o.km]), 8), esc(H.E.prettyCity(tr[0].x.from)) + ' ↔ ' + esc(H.E.prettyCity(tr[0].x.to)) + ', ' + esc(venT(tr[0].v)) + ', ' + czas(tr[0].x.arrAbs - tr[0].x.depAbs), 'l']);
    if (P.length) L.push(['Pociągi z automatem dziś', '<b>' + new Set(P.map(o => poc1(o.x))).size + '</b>', P.length + ' ' + odm(P.length, 'kurs', 'kursy', 'kursów') + ' w obie strony<br>dojechało ' + dojech + ' · jedzie ' + jedzie + ' · wyjedzie ' + (P.length - dojech - jedzie)]);
    const mx = Math.max(...ruch), hT = Math.floor((now - d0) / 60), hM = ruch.indexOf(mx);
    // wykres słupkowy od zera; oś pionowa: okrągłe liczby, najwyżej 5 podpisów; słupek „t” (teraz, dziś) jest żółty
    // zb = przybliżenie: gdy słupki są prawie równe (różnica poniżej 1/4), oś zaczyna się tuż pod najniższym słupkiem, a nie od zera;
    // skala dobiera się sama do wartości (liczymy w dziesiątych, żeby nie było ułamków w rodzaju 96,30000001). Zwraca też „dol” – od czego zaczyna się oś.
    const skala = (l, zb) => {
      const w = l.map(n => Math.round(n * 10)), hi = Math.max(...w), lo = Math.min(...w), r = hi - lo;
      if (zb && r > 0 && lo > 0 && r * 4 < hi) {
        const k = [1, 2, 5, 10, 20, 50, 100, 200, 250, 500, 1000].find(q => r * 1.5 <= q * 4) || 2000, d = Math.max(0, Math.floor((lo - r / 2) / k) * k), g = Math.ceil(hi / k) * k;
        if (d > 0) return { dol: d / 10, gora: g / 10, osie: Array.from({ length: Math.round((g - d) / k) + 1 }, (_, i) => (d + i * k) / 10), ulamek: k % 10 > 0 };
      }
      const m = Math.max(...l), krok = [1, 2, 5, 10, 20, 25, 50, 100].find(q => m <= q * 4) || 200, gora = Math.max(1, Math.ceil(m / krok)) * krok;
      return { dol: 0, gora, osie: Array.from({ length: gora / krok + 1 }, (_, i) => i * krok), ulamek: false };
    };
    const wykres = (l, t, os, nap, S) => {
      S = S || skala(l); const z = S.gora - S.dol, p = (n) => (100 * (n - S.dol) / z).toFixed(1), op = (n) => S.ulamek ? n.toFixed(1).replace('.', ',') : String(n), sz = Math.max(...S.osie.map(n => op(n).length)) >= 3;
      return '<div class="wy' + (sz ? ' o3' : '') + '"><div class="oy">' + S.osie.map(n => '<span style="bottom:' + p(n) + '%">' + op(n) + '</span>').join('') + '</div><div class="sl">' + S.osie.map(n => '<hr style="bottom:' + p(n) + '%">').join('') + l.map((n, h) => '<i' + (h === t ? ' class="t"' : '') + ' style="height:' + (n ? Math.max(1, 100 * (n - S.dol) / z) : 0).toFixed(1) + '%">' + (nap ? nap(n) : '') + '</i>').join('') + '</div></div>' + os;
    };
    if (mx) L.push(['Automaty w ruchu godzina po godzinie', wykres(ruch, hT, '<div class="os"><span>0</span><span>6</span><span>12</span><span>18</span><span>24</span></div>'), 'najwięcej ok. ' + hM + ':30, jedzie wtedy ' + mx, 'w']);
    // użycie w dni tygodnia: ile różnych automatów jeździ średnio danego dnia, z ostatnich 12 tygodni historii (liczy baza, przychodzi z planem)
    const td = H.plan.tydz;
    if (td && td.t.length === 7) {
      const w = td.t.map(q => D.f === 'q' ? q[2] : D.f === 'l' ? q[3] : q[2] + q[3]), dt = (new Date(D.day * 864e5).getUTCDay() + 6) % 7, j = (n) => Math.round(n * 10) / 10, KD = ['w poniedziałek', 'we wtorek', 'w środę', 'w czwartek', 'w piątek', 'w sobotę', 'w niedzielę'], hi = Math.max(...w.map(j)), lo = Math.min(...w.map(j)), kt = (v) => { const l = KD.filter((x, i) => j(w[i]) === v); return l.length > 2 ? l.length + ' dni' : l.map((x, i) => i ? x.replace(/^we? /, '') : x).join(' i '); };
      const SK = skala(w.map(j), true), od = SK.dol ? '; skala od ' + String(SK.dol).replace('.', ',') : '';
      if (hi > 0) L.push(['Ile automatów jeździ: dni tygodnia', wykres(w, dt, '<div class="os o7">' + ['pn', 'wt', 'śr', 'cz', 'pt', 'sb', 'nd'].map((x, i) => '<span' + (i === dt ? ' class="t"' : '') + '>' + x + '</span>').join('') + '</div>', (n) => '<b>' + Math.floor(j(n)) + '<small>,' + Math.round(j(n) * 10) % 10 + '</small></b>', SK), hi === lo ? 'codziennie tyle samo; średnia z ' + Math.round(td.dni / 7) + ' tyg.' : 'najwięcej ' + kt(hi) + ', najmniej ' + kt(lo) + ', różnica ' + (Math.round(100 * (hi - lo) / hi) || 'poniżej 1') + '%; średnia z ' + Math.round(td.dni / 7) + ' tyg.' + od, 'w']);
    }
    const S5 = [...stac].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pl'));
    if (S5.length) L.push(['Najwięcej automatów obsługuje dziś', lista(S5.map(q => [esc(q[0]), q[1]]), 5), 'nocowania, postoje i przystanki do północy', 'l']);
    // z listy pracowników i z GREX-a (29.12.2026, życzenie użytkownika)
    const SW = serwis(D), wier = (l) => l.map(q => '<div><span>' + q[0] + '</span><u><i style="width:' + (100 * q[1] / Math.max(...l.map(z => z[1]))).toFixed(1) + '%"></i></u><b>' + q[2] + '</b></div>').join('');
    if (SW && SW.na.length > 2) { const t = SW.na[0][0]; L.push(['Automaty dziś na jednego serwisanta', wier(SW.na.slice(0, 8).map(q => [esc(q[0].c), q[1], jedno(q[1])])), esc(t.c) + ': ' + t.v.length + ' ' + odm(t.v.length, 'automat', 'automaty', 'automatów') + ' i ' + t.s.length + ' ' + odm(t.s.length, 'serwisant', 'serwisanci', 'serwisantów'), 'l']); }
    const FL = H.plan.fir && D.f !== 'l' && H.plan.fir;
    if (FL && FL.fl.length) { const w = FL.g.reduce((a, b) => a + b, 0), l = STAN.map(([k, n]) => { const i = k === 'j' ? w - FL.fl.length : FL.fl.filter(q => q[1] === k).length; return [n, i, i]; }).filter(q => q[1]); L.push(['Wszystkie automaty Quattro: ' + w, wier(l), 'stan na dziś według GREX-a', 'l sz']); }
    return L;
  }
  function statystyki(st, now) {
    const k = Math.floor(now) + '|' + st.D.f + '|' + st.D.day; if (k === statK && statP === H.plan && statL.length) return; statP = H.plan; if (losO && k.split('|').slice(1).join() !== statK.split('|').slice(1).join()) losO = null; statK = k;
    try { statL = H.plan ? statLicz(st.D, now) : []; } catch (e) { console.error(e); statL = []; } statPokaz();
  }
  function statPokaz() {
    const n = statL.length, o = losO || (n ? statL[statI % n] : null); const h = o ? '<h3>' + o[0] + '</h3><div class="g' + (o[3] ? ' ' + o[3] : '') + '">' + o[1] + '</div>' + (o[2] ? '<p>' + o[2] + '</p>' : '') + '<div class="kr" aria-hidden="true">' + statL.map((q, i) => '<i' + (!losO && i === statI % n ? ' class="t"' : '') + '></i>').join('') + '</div>' : '<p>Statystyki pojawią się z gotowym planem mapy.</p>';
    if (h !== statHtml) { statHtml = h; $('.mp-stat .tr1').innerHTML = h; $('.mp-stat').classList.toggle('sr', !!o && !o[3]); } $('.mp-stat').classList.toggle('lo', !!losO);
  }

  // ---------- kostka: losowane ciekawostki (27.12.2026, życzenie użytkownika) ----------
  // Każde naciśnięcie = inna ciekawostka na 6 sekund, potem wracają zwykłe statystyki. Nowa ciekawostka = jeden wpis w ciekawe().
  // Zasady jak w statystykach: tylko aktywne automaty, cały dzień od północy do północy (od teraz wg planu), ta sama nazwa pociągu = ten sam pociąg, przystanki się liczą.
  let losO = null, losW = [], losK = '', losS = 5;
  const kostka = (n) => { const P = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }[n]; return '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="1" y="1" width="22" height="22" rx="5"/>' + P.map(i => '<circle cx="' + (6.5 + i % 3 * 5.5) + '" cy="' + (6.5 + Math.floor(i / 3) * 5.5) + '" r="2.1"/>').join('') + '</svg>'; };
  const traf = (l) => l[Math.floor(Math.random() * l.length)];
  function losuj() {
    odlicz(); const b = $('.los'); losS = traf([1, 2, 3, 4, 5, 6].filter(n => n !== losS)); b.innerHTML = kostka(losS);
    if (!H.plan || !statL.length) return; const K = ciekawe(zbierz(), nowAbs()), L = Object.keys(K); let o = null;
    // jak tasowanie kart: żadna nie wraca, dopóki nie pokażą się wszystkie
    for (let i = 0; i < L.length * 2 && !o; i++) {
      losW = losW.filter(k => K[k]); if (!losW.length) { losW = L.slice(); for (let j = losW.length - 1; j > 0; j--) { const q = Math.floor(Math.random() * (j + 1)); [losW[j], losW[q]] = [losW[q], losW[j]]; } if (losW[losW.length - 1] === losK) losW.unshift(losW.pop()); }
      const k = losW.pop(); try { o = K[k](); } catch (e) { console.error('ciekawostka ' + k, e); } if (o) losK = k;
    }
    if (o) { losO = o; statPokaz(); }
  }
  const MORZE = new Set(['Gdynia', 'Gdańsk', 'Sopot', 'Kołobrzeg', 'Świnoujście', 'Ustka', 'Łeba', 'Hel', 'Władysławowo', 'Darłowo']), GORY = new Set(['Zakopane', 'Nowy Targ', 'Bielsko-Biała', 'Żywiec', 'Wisła', 'Zwardoń', 'Jelenia Góra', 'Szklarska Poręba', 'Karpacz', 'Kudowa-Zdrój', 'Krynica-Zdrój', 'Nowy Sącz', 'Zagórz']);
  const MCN = ['styczeń', 'luty', 'marzec', 'kwiecień', 'maj', 'czerwiec', 'lipiec', 'sierpień', 'wrzesień', 'październik', 'listopad', 'grudzień'];
  const MCW = ['styczniu', 'lutym', 'marcu', 'kwietniu', 'maju', 'czerwcu', 'lipcu', 'sierpniu', 'wrześniu', 'październiku', 'listopadzie', 'grudniu'];
  function ciekawe(D, now) {
    const d0 = D.day * 1440, d1 = d0 + 1440, A = [], poc = new Map(), stac = new Map(), ruchM = new Map(), trM = new Map(), KM = PTKM;
    for (const a of D.akt) {
      const o = { v: a.v, tl: a.tl, jaz: 0, km: 0, kur: 0, noc: false, mia: [], g: gdzie(a, now) }; let kon = d0;
      for (const x of a.tl.slice().sort((p, q) => p.depAbs - q.depAbs)) {
        if (x.arrAbs <= d0 || x.depAbs >= d1) continue; const p = Math.max(kon, x.depAbs), k = Math.min(d1, x.arrAbs); if (k > p) { o.jaz += k - p; kon = k; } if (x.depAbs < d0 + 300) o.noc = true;
        if (x.T) o.km += kmPo(x, d1 - x.depAbs) - kmPo(x, d0 - x.depAbs); if (x.tech) continue;
        for (const [s, t] of [[x.from, x.depAbs], [x.to, x.arrAbs]]) { const c = t >= d0 && t < d1 && miejsce(s); if (c) ruchM.set(c, (ruchM.get(c) || 0) + 1); }
        if (x.depAbs < d0) continue; o.kur++; const kl = num(x) + '|' + x.depAbs + '|' + x.from, z = poc.get(kl); const nw = { x, v: [a.v], km: x.T ? kmPo(x, 1e9) : 0, min: x.arrAbs - x.depAbs }; if (!z) poc.set(kl, nw); else if (nw.min > z.min) poc.set(kl, Object.assign(nw, { v: z.v.concat(a.v) })); else z.v.push(a.v);   // dwa automaty w jednym pociągu, jeden może wysiąść wcześniej
        const ma = miejsce(x.from), mb = miejsce(x.to); if (ma && mb && ma !== mb) { const t = [ma, mb].sort((p, q) => p.localeCompare(q, 'pl')).join(' – '); trM.set(t, (trM.get(t) || 0) + 1); }
      }
      a.tl.forEach((x, i) => { const nx = a.tl[i + 1], c = x.arrAbs < d1 && (!nx || nx.depAbs > d0) && miejsce(x.to); if (c && o.mia.indexOf(c) < 0) o.mia.push(c); });
      for (const c of o.mia) stac.set(c, (stac.get(c) || 0) + 1); A.push(o);
    }
    if (!A.length) return {};
    const n = A.length, P = [...poc.values()], suma = (l, f) => l.reduce((s, q) => s + f(q), 0), pr = (a, b) => Math.round(100 * a / b) + '%', V = (l) => esc(venT(l)).replace('VEN ', 'VEN\u00a0'), m1 = (x) => H.E.prettyCity(x), ul = (x) => String(Math.round(x * 10) / 10).replace('.', ','), razy = (x) => ul(x) + (ul(x) === '1' ? ' raz' : ul(x).indexOf(',') > 0 ? ' raza' : ' razy');
    const okr = (x) => tys(x >= 1000 ? Math.round(x / 100) * 100 : x >= 100 ? Math.round(x / 10) * 10 : x), hm = (m) => { m = Math.round(m); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + m % 60 + ' min' : ''); }, aut = (k) => odm(k, 'automat', 'automaty', 'automatów');
    const klP = (x) => nazwaP(x).toLowerCase() || num(x), raz = (l) => { const S = new Set(); return l.filter(o => { const k = klP(o.x); if (S.has(k)) return false; S.add(k); return true; }); }, krP = (x) => esc(nazwaP(x) || num(x));
    // wiersze listy: [podpis, wartość, napis]; pasek liczony od największej wartości albo od „max”
    const li = (l, ile, max) => { l = l.slice(0, ile || 8); const m = max || Math.max(...l.map(q => q[1])); return l.map(q => '<div><span>' + q[0] + '</span><u><i style="width:' + (100 * q[1] / m).toFixed(1) + '%"></i></u><b>' + q[2] + '</b></div>').join(''); }, op = (l) => l.map(q => '<div><span>' + q[0] + '</span><b>' + q[1] + '</b></div>').join('');
    const mal = (f) => (a, b) => f(b) - f(a), jaz = suma(A, a => a.jaz), kmD = suma(A, a => a.km), stoi = A.filter(a => a.g && a.g.t === 's'), M5 = [...stac].sort((a, b) => b[1] - a[1]);
    const K = {
      malo_stoi: () => ['Dziś najmniej stoją (% doby w trasie)', li(A.slice().sort(mal(a => a.jaz)).map(a => [V([a.v]), a.jaz, pr(a.jaz, 1440)]), 8, 1440), 'przeciętny automat: ' + pr(jaz, n * 1440), 'l'],
      doba: () => ['Doba przeciętnego automatu', '<b>' + pr(jaz, n * 1440) + '</b> w trasie', hm(jaz / n) + ' jazdy i ' + hm(1440 - jaz / n) + ' postoju'],
      stoi_teraz: () => { const l = stoi.filter(a => a.g.prev && now > a.g.prev.arrAbs).map(a => [a, now - a.g.prev.arrAbs]).sort((a, b) => b[1] - a[1]); return l.length > 2 && ['Najdłużej stoją w tej chwili', li(l.map(q => [V([q[0].v]) + ' ' + esc(q[0].g.c), q[1], q[1] < 60 ? hm(q[1]) : Math.floor(q[1] / 60) + ' h']), 8), 'liczone od ostatniego przyjazdu', 'l sz']; },
      ile_stoi: () => { const m = new Map(); for (const a of stoi) m.set(a.g.c, (m.get(a.g.c) || 0) + 1); const t = [...m].sort((a, b) => b[1] - a[1])[0]; return t && ['Teraz stoi', '<b>' + pr(stoi.length, n) + '</b>', stoi.length + ' z ' + n + ' automatów, w ' + m.size + ' ' + (m.size === 1 ? 'mieście' : 'miastach') + '; najwięcej: ' + esc(t[0]) + ' (' + t[1] + ')']; },
      jeden_pociag: () => { const l = raz(P.slice().sort(mal(o => o.min))); return l.length > 2 && ['Najdłużej w jednym pociągu dziś', li(l.map(o => [V(o.v) + ' ' + krP(o.x), o.min, hm(o.min)]), 8), 'z postojami na stacjach po drodze', 'l sz']; },
      szybkie: () => { const l = raz(P.filter(o => o.km >= 100 && !o.x.timeUnknown && !o.x.estimated).map(o => Object.assign({ s: o.km / o.min * 60 }, o)).sort(mal(o => o.s))); return l.length > 4 && ['Najszybsze pociągi dziś (śr. km/h)', li(l.map(o => [krP(o.x), o.s, 'ok. ' + Math.round(o.s)]), 8), 'cała trasa razem z postojami na stacjach', 'l sz']; },
      wolne: () => { const l = raz(P.filter(o => o.km >= 100 && !o.x.timeUnknown && !o.x.estimated).map(o => Object.assign({ s: o.km / o.min * 60 }, o)).sort((a, b) => a.s - b.s)); return l.length > 4 && ['Najwolniejsze pociągi dziś (śr. km/h)', li(l.map(o => [krP(o.x), o.s, 'ok. ' + Math.round(o.s)]), 8), 'cała trasa razem z postojami na stacjach', 'l sz']; },
      kursy: () => ['Najwięcej kursów dziś', li(A.slice().sort((a, b) => b.kur - a.kur || b.km - a.km).map(a => [V([a.v]), a.kur, a.kur]), 8), 'średnio ' + ul(suma(A, a => a.kur) / n) + ' na automat', 'l'],
      noc: () => { const k = A.filter(a => a.noc).length; return ['Nocna zmiana', '<b>' + pr(k, n) + '</b>', k + ' z ' + n + ' automatów ' + (now < d0 + 300 ? 'jest' : 'było') + ' dziś w trasie między 0:00 a 5:00']; },
      para: () => { const l = P.filter(o => o.v.length > 1).sort(mal(o => o.v.length)), o = l.length && traf(l); return o && ['Po kilka automatów w pociągu', '<b>' + pr(l.length, P.length) + '</b> kursów', l.length + ' z ' + P.length + ' dziś, np. ' + V(o.v) + ' w pociągu ' + esc(num(o.x))]; },
      ile_miast: () => { const j = M5.filter(q => q[1] === 1).map(q => esc(q[0])); return ['Miasta z automatem dziś', '<b>' + stac.size + '</b>', j.length ? 'tylko jeden automat: ' + j.slice(0, 4).join(', ') + (j.length > 4 ? ' i ' + (j.length - 4) + ' inne' : '') : 'wszędzie więcej niż jeden automat']; },
      podroznik: () => { const l = A.slice().sort((a, b) => b.mia.length - a.mia.length || b.km - a.km); return ['Najwięcej miast dziś', li(l.map(a => [V([a.v]), a.mia.length, a.mia.length]), 8), V([l[0].v]) + ': ' + l[0].mia.map(esc).join(', '), 'l']; },
      procent_miasta: () => { const q = traf(M5.slice(0, 10)); return q && [esc(q[0]) + ': ile automatów dziś', '<b>' + pr(q[1], n) + '</b>', q[1] + ' z ' + n + ' automatów ma tam dziś przystanek, postój albo nocowanie']; },
      morze_gory: () => { const m = A.filter(a => a.mia.some(c => MORZE.has(c))), g = A.filter(a => a.mia.some(c => GORY.has(c))), o = m.filter(a => g.indexOf(a) >= 0); return (m.length || g.length) && ['Morze czy góry?', '<b>' + pr(m.length, n) + '</b> · <b>' + pr(g.length, n) + '</b>', 'nad morzem będzie dziś ' + m.length + ', w górach ' + g.length + (o.length ? '; tu i tu: ' + V(o.slice(0, 6).map(a => a.v)) + (o.length > 6 ? ' i ' + (o.length - 6) + ' inne' : '') : '')]; },
      krance: () => { const l = A.filter(a => a.g), w = (f) => l.reduce((b, a) => !b || f(a.g) > f(b.g) ? a : b, null), t = (a) => V([a.v]) + ', ' + (a.g.t === 's' ? esc(a.g.c) : 'pociąg ' + krP(a.g.run)); return l.length > 3 && ['Teraz najdalej na…', op([['północ', t(w(g => -g.y))], ['południe', t(w(g => g.y))], ['wschód', t(w(g => g.x))], ['zachód', t(w(g => -g.x))]]), '', 'l op']; },
      trasy: () => { const l = [...trM].sort((a, b) => b[1] - a[1]); return l.length > 3 && ['Najczęstsze trasy automatów dziś', li(l.map(q => [esc(q[0]), q[1], q[1]]), 8), 'przejazdy w obie strony razem', 'l sz']; },
      ziemia: () => kmD > 4000 && ['Dziś razem dookoła Ziemi', razy(kmD / 40075).replace(/^\S+/, '<b>$&</b>'), 'do północy wszystkie automaty zrobią ok. ' + okr(kmD) + ' km'],
      dlugie: () => { const l = P.filter(o => o.km), d = l.filter(o => o.km > 500).length; return l.length > 4 && ['Długie trasy', '<b>' + pr(d, l.length) + '</b> kursów', 'ma dziś ponad 500 km; średni kurs: ok. ' + okr(suma(l, o => o.km) / l.length) + ' km i ' + hm(suma(l, o => o.min) / l.length)]; },
      polnoc: () => { const l = raz(P.filter(o => o.x.arrAbs > d1 && !o.x.timeUnknown).sort((a, b) => b.x.arrAbs - a.x.arrAbs)); return l.length > 1 && ['Pociągi jadące dziś przez północ', '<b>' + l.length + '</b>', 'z automatem na pokładzie; najdłużej ' + krP(l[0].x) + ', do ' + clk(l[0].x.arrAbs)]; },
      okrezne: () => { const l = raz(P.filter(o => o.km && !o.x.timeUnknown && !o.x.estimated).map(o => { const T = o.x.T.p, a = T[0], b = T[T.length - 1], p = Math.hypot(a[0] - b[0], a[1] - b[1]) / KM; return Object.assign({ p, s: p > 100 ? 100 * (o.km / p - 1) : -1 }, o); }).filter(o => o.s > 0).sort(mal(o => o.s))); return l.length > 4 && ['Okrężne trasy: o ile dłużej niż prosto', li(l.map(o => [krP(o.x), o.s, '+' + Math.round(o.s) + '%']), 8), 'w porównaniu z linią prostą między miastami', 'l sz']; },
      ruch_miasta: () => { const l = [...ruchM].sort((a, b) => b[1] - a[1]); return l.length > 3 && ['Odjazdy i przyjazdy dziś', li(l.map(q => [esc(q[0]), q[1], q[1]]), 8), 'liczone automatami', 'l']; },
      srednio: () => { const l = A.filter(a => a.km >= 1).sort(mal(a => a.km)); return l.length > 2 && ['Średnio na jeden automat dziś', '<b>' + okr(kmD / n) + '</b> km', 'najwięcej ' + V([l[0].v]) + ' (' + okr(l[0].km) + '), najmniej ' + V([l[l.length - 1].v]) + ' (' + okr(l[l.length - 1].km) + ')']; },
    };
    if (D.f === 'ql') K.firmy = () => { const q = suma(A.filter(a => H.E.firmOf(a.v) === 'Q'), a => a.km); return kmD > 0 && ['Kilometry dziś: Quattro i Ledatel', '<b>' + pr(q, kmD) + '</b> · <b>' + (100 - Math.round(100 * q / kmD)) + '%</b>', 'Quattro ok. ' + okr(q) + ' km, Ledatel ok. ' + okr(kmD - q) + ' km']; };
    // miesiąc: podsumowania policzone razem z planem (plan.js: ciekawe)
    const ms = H.plan.mies, X = ms && ms.x, F = D.f, fi = (v) => F === 'ql' || (H.E.firmOf(v) === 'L') === (F === 'l'), wart = (q, i) => F === 'q' ? q[i] : F === 'l' ? q[i + 1] : q[i] + q[i + 1]; let W = [], wM = '', zak = '', nm = '', Mi = new Map();
    if (X) {
      const od = H.E.dayLabel(ms.od).split('.'), dw = H.E.dayLabel(ms.do).split('.'); W = X.w.filter(q => fi(q[0])).sort((a, b) => b[1] - a[1]); wM = (dw[1] === '09' ? 'we ' : 'w ') + MCW[dw[1] - 1]; nm = MC[dw[1] - 1]; zak = +od[0] + (od[1] === dw[1] ? '' : '.' + od[1]) + '–' + +dw[0] + '.' + dw[1]; Mi = new Map(X.c.map(q => [q[0], wart(q, 1)]));
      const kmM = suma(W, q => q[1]), nW = W.length, tyt = (s) => esc(s.replace(/(^|[\s.-])(\p{L})/gu, (a, b, c) => b + c.toUpperCase())), sr = (l, i) => l.map(q => [q, wart(q, i)]).filter(q => q[1] > 0).sort((a, b) => b[1] - a[1]);
      if (nW > 9 && kmM > 0) Object.assign(K, {
        m_ziemia: () => ['Razem ' + wM + ' (' + zak + ')', '<b>' + okr(kmM) + '</b> km', 'to ' + razy(kmM / 40075) + ' dookoła Ziemi'],
        m_ksiezyc: () => { const k = kmM / 384400; return ['Automatem na Księżyc', k < 1 ? '<b>' + Math.round(100 * k) + '%</b> drogi' : razy(k).replace(/^\S+/, '<b>$&</b>'), k < 1 ? 'tyle drogi na Księżyc zrobiły razem automaty ' + wM + ' (' + zak + ')' : 'tyle razy doleciałyby tam wszystkie razem za km z ' + nm + ' (' + zak + ')']; },
        m_miasta_ven: () => ['Najwięcej różnych miast ' + wM, li(W.slice().sort((a, b) => b[4] - a[4] || b[1] - a[1]).map(q => [V([q[0]]), q[4], q[4]]), 8), zak, 'l'],
        m_pociagi_ven: () => ['Na ilu pociągach ' + wM, li(W.slice().sort((a, b) => b[2] - a[2] || b[1] - a[1]).map(q => [V([q[0]]), q[2], q[2]]), 8), zak, 'l'],
        m_wierne: () => { const l = W.filter(q => q[3] >= 10 && q[2] === 1 && q[5]).sort((a, b) => b[3] - a[3]), o = l.length && traf(l.slice(0, 8)); return o && ['Wierne jednemu pociągowi', '<b>' + pr(l.length, nW) + '</b>', wM + ' ' + l.length + ' z ' + nW + ' automatów, np. ' + V([o[0]]) + ': tylko ' + tyt(o[5]) + ', ' + o[3] + ' ' + odm(o[3], 'kurs', 'kursy', 'kursów')]; },
        m_miasta: () => ['Najwięcej przyjazdów ' + wM, li(sr(X.c, 1).map(q => [esc(q[0][0]), q[1], tys(q[1])]), 8), zak, 'l'],
        m_rekord: () => { const l = X.r.filter(q => fi(q[0])).sort((a, b) => b[2] - a[2]); return l.length > 3 && ['Rekordowe dni ' + wM + ' (km)', li(l.map(q => [V([q[0]]) + ', ' + H.E.dayLabel(q[1]), q[2], okr(q[2])]), 8), 'kursy rozpoczęte danego dnia', 'l sz']; },
        m_dni: () => { const l = sr(X.d, 1); return l.length > 4 && ['Najpracowitsze dni ' + nm + ' (km)', li(l.map(q => [H.E.dowLabel(q[0][0]) + ' ' + H.E.dayLabel(q[0][0]), q[1], okr(q[1])]), 8), 'wszystkie automaty razem', 'l']; },
        m_zmiana: () => { const l = sr(X.t, 1); return l.length > 3 && ['Ile różnych automatów miał pociąg', li(l.map(q => [tyt(q[0][0]), q[1], q[1]]), 8), wM + ' (' + zak + ')', 'l sz']; },
        m_trasy: () => { const l = sr(X.s, 1); return l.length > 3 && ['Najczęstsze trasy ' + nm, li(l.map(q => [esc(q[0][0].split('|').join(' – ')), q[1], q[1]]), 8), 'przejazdy w obie strony razem, ' + zak, 'l sz']; },
        m_malo: () => { const l = W.filter(q => q[1] > 0).reverse(); return l.length > 5 && ['Najmniej km ' + wM, li(l.map(q => [V([q[0]]), q[1], okr(q[1])]), 8), zak + ', bez automatów, które nie ruszyły', 'l']; },
        m_prog: () => { const p = [2000, 5000, 10000, 15000, 20000, 30000, 40000].map(k => [k, W.filter(q => q[1] >= k).length]).filter(q => q[1]).sort((a, b) => Math.abs(a[1] / nW - .4) - Math.abs(b[1] / nW - .4))[0]; return p && ['Ponad ' + tys(p[0]) + ' km ' + wM, '<b>' + pr(p[1], nW) + '</b>', p[1] + ' z ' + nW + ' automatów, dane ' + zak]; },
        m_czolo: () => nW > 20 && ['10 najpracowitszych ' + wM, '<b>' + pr(suma(W.slice(0, 10), q => q[1]), kmM) + '</b> wszystkich km', 'zrobiło 10 z ' + nW + ' automatów, prowadzi ' + V([W[0][0]]) + ' (' + zak + ')'],
      });
    }
    // wylosowany automat i wylosowane miasto
    K.automat = () => {
      const a = traf(A.filter(q => q.g)); if (!a) return null; const g = a.g, i = W.findIndex(q => q[0] === a.v);
      return [V([a.v]) + ' – wylosowany automat', op([['teraz', g.t === 'j' ? 'jedzie, ' + krP(g.run) + ' → ' + esc(m1(g.run.to)) : 'stoi, ' + esc(g.c) + (g.next ? ', rusza ' + when(g.next.depAbs, now) : '')], ['dziś', 'ok. ' + okr(a.km) + ' km, ' + a.kur + ' ' + odm(a.kur, 'kurs', 'kursy', 'kursów')], ['w trasie', pr(a.jaz, 1440) + ' doby'], ['miasta', a.mia.map(esc).join(', ') || '–']].concat(i >= 0 ? [[MCN[MC.indexOf(nm)], okr(W[i][1]) + ' km, ' + (i + 1) + '. miejsce z ' + W.length]] : [])), '', 'l op'];
    };
    K.miasto = () => {
      const q = traf(M5.filter(z => z[1] > 1)); if (!q) return null; const c = q[0], tu = stoi.filter(a => a.g.c === c).map(a => a.v); let p = null, o = null;
      for (const a of A) for (const x of a.tl) { if (x.tech) continue; if (x.arrAbs > now && miejsce(x.to) === c && (!p || x.arrAbs < p[0].arrAbs)) p = [x, a.v]; if (x.depAbs > now && miejsce(x.from) === c && (!o || x.depAbs < o[0].depAbs)) o = [x, a.v]; }
      return [esc(c) + ' – wylosowane miasto', op([['dziś', q[1] + ' ' + aut(q[1]) + ' (' + pr(q[1], n) + ')'], ['teraz stoi', tu.length ? V(tu.slice(0, 4)) + (tu.length > 4 ? ' i ' + (tu.length - 4) + ' inne' : '') : 'żaden']].concat(p ? [['przyjedzie', when(p[0].arrAbs, now) + ' ' + V([p[1]]) + ', ' + krP(p[0])]] : [], o ? [['odjedzie', when(o[0].depAbs, now) + ' ' + V([o[1]]) + ' → ' + esc(m1(o[0].to))]] : []).concat(Mi.get(c) ? [[MCN[MC.indexOf(nm)], tys(Mi.get(c)) + ' ' + odm(Mi.get(c), 'przyjazd', 'przyjazdy', 'przyjazdów')]] : [])), '', 'l op'];
    };
    // firma: serwisanci, magazyny, cała flota i historia GREX-a (29.12.2026, życzenie użytkownika). Tylko Quattro; policzone razem z planem (plan.js: firma)
    const SW = serwis(D), Z = F !== 'l' && H.plan.fir;
    if (Z) {
      const tyt = (s) => esc(s.replace(/(^|[\s.-])(\p{L})/gu, (a, b, c) => b + c.toUpperCase())), AQ = A.filter(a => H.E.firmOf(a.v) === 'Q'), sQ = stoi.filter(a => H.E.firmOf(a.v) === 'Q'), sr = (k) => k + ' ' + odm(k, 'serwisant', 'serwisanci', 'serwisantów'), dR = (d) => H.E.dayLabel(d) + '.' + new Date(d * 864e5).getUTCFullYear(), il = (k) => k + ' ' + aut(k), ilB = (k) => '<b>' + k + '</b> ' + aut(k), wys = (l, ile) => l.slice(0, ile).map(esc).join(', ') + (l.length > ile ? ' i ' + (l.length - ile) + ' inne' : '');
      if (SW && AQ.length) {
        const zS = (o) => o.s.length > 0, zM = (o) => o.mag && zS(o), mS = new Set(SW.M.filter(zS).map(o => o.c)), ek = SW.M.filter(zS).sort((a, b) => b.s.length - a.s.length);
        Object.assign(K, {
          s_los: () => {
            const [os, c] = traf(Z.pr), o = SW.M.find(q => q.c === c), tu = sQ.filter(a => a.g.c === c).map(a => a.v); let p = null; for (const a of AQ) for (const x of a.tl) if (!x.tech && x.arrAbs > now && miejsce(x.to) === c && (!p || x.arrAbs < p[0].arrAbs)) p = [x, a.v];
            return ['Wylosowany serwisant', op([['kto', esc(os)], ['miasto', esc(c) + (o.mag ? ', jest magazyn' : '')], ['dziś tam', o.v.length ? il(o.v.length) + (o.s.length > 1 ? ' na ' + o.s.length + ' ' + odm(o.s.length, 'osobę', 'osoby', 'osób') : ', jest tam sam') : 'żaden automat'], ['teraz stoi', tu.length ? V(tu.slice(0, 4)) + (tu.length > 4 ? ' i ' + (tu.length - 4) + ' inne' : '') : 'żaden']].concat(p ? [['przyjedzie', when(p[0].arrAbs, now) + ' ' + V([p[1]]) + ', ' + krP(p[0])]] : [])), '', 'l op'];
          },
          s_zasieg: () => { const k = SW.ile(zS); return ['Serwisant na miejscu', '<b>' + pr(k, SW.n) + '</b>', k + ' z ' + SW.n + ' automatów będzie dziś w mieście, w którym mamy serwisanta']; },
          s_magazyn: () => { const k = SW.ile(zM, 'o'); return ['Dziś do naprawy z częściami', ilB(k), 'tyle ma dziś co najmniej 2,5 h postoju w mieście z magazynem i serwisantem']; },
          s_okna: () => { const l = SW.M.filter(o => zM(o) && o.o.length).sort((a, b) => b.o.length - a.o.length); return l.length > 2 && ['Dziś stoją min. 2,5 h przy magazynie', li(l.map(o => [esc(o.c), o.o.length, o.o.length]), 8), 'automaty w miastach z magazynem części', 'l']; },
          s_teraz: () => { const l = sQ.filter(a => mS.has(a.g.c)); return sQ.length > 0 && ['Pod ręką serwisanta', '<b>' + l.length + '</b> z ' + sQ.length, 'automatów, które teraz stoją, jest w mieście z serwisantem']; },
          s_bez: () => { const l = SW.M.filter(o => !zS(o) && o.v.length).sort((a, b) => b.v.length - a.v.length); return l.length > 2 && ['Bez serwisanta na miejscu', li(l.map(o => [esc(o.c), o.v.length, o.v.length]), 8), 'tyle automatów będzie dziś w mieście, do którego trzeba dojechać', 'l']; },
          s_ekipa: () => ['Ekipa serwisowa', '<b>' + sr(Z.pr.length).replace(' ', '</b> '), 'w ' + ek.length + ' miastach, najwięcej: ' + esc(ek[0].c) + ' (' + ek[0].s.length + '); ' + ul(Z.g.reduce((a, b) => a + b, 0) / Z.pr.length) + ' automatu na osobę'],
          s_miasta: () => ek.length > 3 && ['Ilu mamy serwisantów', li(ek.map(o => [esc(o.c), o.s.length, o.s.length]), 8), 'razem ' + sr(Z.pr.length) + ' w ' + ek.length + ' miastach', 'l'],
          s_sami: () => { const l = SW.M.filter(o => o.s.length === 1 && o.v.length).sort((a, b) => b.v.length - a.v.length); return l.length > 2 && ['Sami w swoim mieście', li(l.map(o => [esc(o.s[0]), o.v.length, esc(o.c) + ' ' + o.v.length]), 8), 'jedyny serwisant w mieście i ile automatów będzie tam dziś', 'l']; },
          s_imiona: () => { const m = new Map(); for (const [os] of Z.pr) { const i = os.split(' ')[0]; m.set(i, (m.get(i) || 0) + 1); } const l = [...m].filter(q => q[1] > 1).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pl')); return l.length > 2 && ['Najczęstsze imiona serwisantów', li(l.map(q => [esc(q[0]), q[1], q[1]]), 6), 'wśród ' + Z.pr.length + ' osób', 'l']; },
        });
      }
      const G = Z.h, wF = Z.g.reduce((a, b) => a + b, 0);
      Object.assign(K, {
        g_grupy: () => { const n = Z.g.map((w, i) => [['Pilotaż', 'REMTRAK', 'Rozszerzenie'][i], w, w - Z.fl.filter(q => window.VenPlan.grupa(q[0]) === i).length]).filter(q => q[1]); return n.length === 3 && ['Grupy automatów: ile dziś jeździ', li(n.map(q => [q[0], q[2] / q[1], q[2] + ' z ' + q[1]]).sort((a, b) => b[1] - a[1]), 3, 1), 'razem ' + (wF - Z.fl.length) + ' z ' + wF, 'l']; },
        g_dlugo: () => { const l = Z.fl.filter(q => q[1] !== 'p' && q[3] !== null && D.day - q[3] > 1).sort((a, b) => a[3] - b[3]); return l.length > 2 && ['Najdłużej bez wpisu w GREX-ie', li(l.map(q => [V([q[0]]) + (q[2] ? ', ' + esc(q[2]) : ''), D.day - q[3], (D.day - q[3]) + ' dni']), 8), 'ostatnie miejsce i ile dni temu był wpis', 'l sz']; },
      });
      if (Z.tr) K.g_traf = () => ['Trafność prognoz', '<b>' + Math.floor(100 * Z.tr[1] / Z.tr[0]) + '%</b>', 'pierwszy pociąg dnia trafiony ' + Z.tr[1] + ' razy na ' + Z.tr[0] + ', ostatnie 7 dni'];
      if (Z.pt && Z.pt[0] > 20) K.g_pt = () => ['Potwierdzone przyjazdy', '<b>' + (Math.floor(1000 * Z.pt[1] / Z.pt[0]) / 10).toLocaleString('pl-PL') + '%</b>', 'tyle się sprawdziło w ostatnich 14 dniach (' + Z.pt[1] + ' z ' + Z.pt[0] + ')'];
      if (G) {
        const odP = 'od ' + dR(G.od);
        Object.assign(K, {
          g_razem: () => ['Od pierwszego automatu', '<b>' + okr(G.n) + '</b> kursów', 'zrobiły automaty Quattro ' + odP + ', w ' + G.poc + ' różnych pociągach'],
          g_kursy: () => ['Najwięcej kursów od początku', li(G.k.map(q => [V([q[0]]), q[1], tys(q[1])]), 8), 'liczone od dnia odbioru automatu', 'l'],
          g_pilni: () => G.d.length > 2 && ['Najmniej wolnych dni od odbioru', li(G.d.map(q => [V([q[0]]), q[2] / q[3], pr(q[2], q[3])]), 8, 1), 'w ilu procentach dni automat był w trasie', 'l'],
          g_seria: () => G.s.length > 2 && ['Najdłużej bez dnia przerwy', li(G.s.map(q => [V([q[0]]), q[1], q[1] + ' dni']), 8), V([G.s[0][0]]) + ': ' + dR(G.s[0][2]) + (G.s[0][3] === G.do ? ' i jeździ dalej' : '–' + dR(G.s[0][3])), 'l'],
          g_poc: () => ['Najwięcej kursów z automatem', li(G.p.map(q => [tyt(q[0]), q[1], tys(q[1])]), 8), 'pociągi ' + odP + ', w obie strony razem', 'l'],
          g_poc_los: () => { const q = traf(G.p); return [tyt(q[0]) + ': ile różnych automatów', ilB(q[2]), 'tyle różnych jechało tym pociągiem ' + odP + ', razem ' + tys(q[1]) + ' ' + odm(q[1], 'kurs', 'kursy', 'kursów')]; },
          g_miasta: () => ['Najwięcej przyjazdów od początku', li(G.m.map(q => [esc(q[0]), q[1], tys(q[1])]), 8), 'automaty Quattro ' + odP, 'l'],
          g_rekord: () => ['Rekordowy dzień', ilB(G.r[1]), 'najwięcej Quattro w trasie jednego dnia: ' + H.E.dowLabel(G.r[0]) + ' ' + dR(G.r[0])],
        });
        if (G.pl) K.g_pliki = () => ['GREX w tym miesiącu', '<b>' + G.pl[0] + '</b> ' + odm(G.pl[0], 'plik', 'pliki', 'plików'), 'wgrywane od ' + H.E.dayLabel(G.pl[1]) + '; ostatni pobrany ' + H.E.dayLabel(Math.floor(H.state.DB.exportAbs / 1440)) + ' o ' + clk(H.state.DB.exportAbs)];
        if (G.rok.n > 0) K.g_rok = () => { const r = AQ.length - G.rok.n; return ['Rok temu, ' + dR(G.rok.d), ilB(G.rok.n), 'tyle Quattro było wtedy w trasie; dziś ' + AQ.length + (r ? ', czyli o ' + Math.abs(r) + (r > 0 ? ' więcej' : ' mniej') : ', tyle samo')]; };
        if (G.rok.l.length) K.g_rok_ven = () => { const q = traf(G.rok.l), a = AQ.find(z => z.v === q[0]), x = a && (a.g && a.g.t !== 's' ? krP(a.g.run) : a.g ? 'stoi, ' + esc(a.g.c) : ''); return ['Rok temu tego dnia', op([['automat', V([q[0]])], ['data', H.E.dowLabel(G.rok.d) + ' ' + dR(G.rok.d)], ['pociąg', tyt(q[1])], ['trasa', esc(q[2]) + ' → ' + esc(q[3])]].concat(x ? [['a teraz', x]] : [])), '', 'l op']; };
      }
    }
    return K;
  }
  function trasa() {
    const o = items.find(q => q.id === sel && q.t === 'j'), a = $('.tr0'), b = $('.tr');
    if (!o) { a.setAttribute('d', ''); b.setAttribute('d', ''); return; }
    const P = o.T.p, f = (q) => 'M' + q.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L');
    a.setAttribute('d', f(P.slice(0, o.i + 1).concat([[o.x, o.y]]))); b.setAttribute('d', f([[o.x, o.y]].concat(P.slice(o.i + 1)))); a.setAttribute('stroke', o.kol); b.setAttribute('stroke', o.kol);
  }
  // na stronie TV (pilot, nikt nie stoi przy ekranie) wybrany pociąg albo miasto zamyka się samo po 10 s (27.12.2026, życzenie użytkownika)
  let selT = 0;
  // pogoda w oknie miasta: teraz i najniższa temperatura z prognozy na 5 dni (czerwono poniżej −3°C)
  function pogodaOpis(c) {
    const t = window.VenPogoda ? window.VenPogoda.daj(c) : null; if (!t) return '';
    const d = t.km ? new Date(t.km) : null, kiedy = d && !isNaN(d) ? ' (' + ['nd', 'pn', 'wt', 'śr', 'cz', 'pt', 'sb'][d.getDay()] + ' ' + ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + ')' : '';
    return '<p class="pg' + (t.mroz ? ' zl' : '') + '">Teraz ' + t.txt + ', najniżej w 5 dni ' + t.minTxt + kiedy + '</p>';
  }
  function wybierz(id) { sel = sel === id ? null : id; clearTimeout(selT); if (sel && H.oszczednie) selT = setTimeout(() => { if (el && sel === id) { sel = null; rysuj(true); } }, 10000); rysuj(true); }
  // wybrany pociąg albo miasto: w panelu, na miejscu ogłoszeń, żeby niczego nie zasłaniać na mapie; ogłoszenia i głos działają pod spodem
  function karta(now) {
    const c = $('.mp-card'), o = items.find(q => q.id === sel); $('.mp-side').classList.toggle('wyb', !!o); if (!o) { c.classList.add('hidden'); return; }
    const vb = (v, pr) => '<b class="vb">' + esc(H.E.venLabel(H.state.DB, v)) + '<i class="znk ' + (pr ? 'nie' : 'tak') + '" role="img" aria-label="' + (pr ? 'prognoza systemu' : 'potwierdzony przyjazd') + '"></i></b>'; let h = '<button type="button" class="x" data-x aria-label="Zamknij">×</button>';
    if (o.t === 'j') {
      const x = o.run, P = o.T.p, names = o.T.stops.filter(s => s.n !== 'CMK' && (P[s.i][2] > 0)), t = (s) => x.depAbs + VM.timeAt(o.T, o.B, P[s.i][2]);
      const nx = names.find(s => t(s) > now);
      h += '<h4>' + esc(num(x)) + '</h4><div class="vv">' + o.vens.map((v, i) => vb(v, o.pr[i])).join('') + '</div><p><b>' + clk(x.depAbs) + '</b> ' + esc(H.E.prettyStation(x.from)) + '<br><b>' + clk(x.arrAbs) + '</b> ' + esc(H.E.prettyStation(x.to)) + '</p>' + (nx && nx !== names[names.length - 1] ? '<p>Następny punkt: ' + esc(nx.n) + ' ok. ' + clk(t(nx)) + '</p>' : '') + '<p class="s">' + (x.timeUnknown || (x.estimated && !x.tech) ? 'Godziny szacowane – pociągu albo stacji nie ma w Dodatku B. ' : '') + (x.predicted ? 'Według obiegówki i ostatnich dni – potwierdzi nowszy GREX.' : 'Przydział jest w GREX.') + '</p>';
    } else h += '<h4>' + esc(o.o.c) + '</h4>' + pogodaOpis(o.o.c) + o.o.l.map(z => '<div class="w">' + vb(z.v, z.pr) + '<span>' + opis(z, now) + '</span></div>').join('');
    const y = c.dataset.id === o.id ? c.scrollTop : 0; c.dataset.id = o.id; c.innerHTML = h; c.classList.remove('hidden'); c.scrollTop = y;
  }
  const rodz = (z) => z.dur === null ? 'stoi' : z.dur >= 240 ? 'nocowanie' : z.dur >= 150 ? 'postój' : 'przystanek';
  const opis = (z, now) => z.next ? '<b>' + when(z.next.depAbs, now) + '</b> ' + esc(num(z.next)) + ' <i>→ ' + esc(H.E.prettyCity(z.next.to)) + '</i>' : 'dalszy kurs nieznany';
  function bokZegar(now) {
    cisza(now);
    const d = new Date(Math.floor(now / 1440) * 864e5), DN = ['niedziela', 'poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota'];
    zegar(clk(Math.floor(now)), DN[d.getUTCDay()] + ' ' + H.E.dayLabel(Math.floor(now / 1440)) + '.' + d.getUTCFullYear());
  }
  let bokKey = '';
  function bok(st, now, full) {
    bokZegar(now); stary(now);
    const D = st.D, a = D.akt.length, n = D.all, aL = D.akt.filter(q => H.E.firmOf(q.v) === 'L').length, key = [D.f, a, n, st.nj, st.ns, Math.floor(now), st.D.DB.exportAbs, tv].join();
    if (key === bokKey && !full) return; bokKey = key;
    $('.mp-count').innerHTML = '<div class="wi"><p><b>' + a + '</b> z ' + n + ' ' + (D.f === 'q' ? 'aktywne' : D.f === 'l' ? 'Ledatel' : 'Q+L') + '</p><dl><div><dt>jedzie</dt><dd class="a">' + st.nj + '</dd></div><div><dt>stoi</dt><dd class="b">' + st.ns + '</dd></div><div><dt>nieaktywne</dt><dd class="c">' + (n - a) + '</dd></div></dl></div>' + (D.f === 'ql' ? '<p class="ql">Quattro <b>' + (a - aL) + '</b> z ' + (n - D.allL) + ' &nbsp; Ledatel <b>' + aL + '</b> z ' + D.allL + '</p>' : '') + '<div class="bar"><i style="width:' + (100 * st.nj / n).toFixed(1) + '%"></i><i class="b" style="width:' + (100 * st.ns / n).toFixed(1) + '%"></i></div>';
    const e = D.DB.exportAbs;
    $('.mp-foot').innerHTML = 'GREX z ' + H.E.dayLabel(Math.floor(e / 1440)) + ' ' + clk(e) + ', wg rozkładu, nie GPS.' + (window.VenPogoda && window.VenPogoda.jest() ? ' Pogoda: MET Norway.' : '') + (st.bez.length ? ' Bez miejsca na mapie: VEN ' + st.bez.map(esc).join(', ') + '.' : '');
  }

  async function wczytaj() {
    if (H.plan) { if (!M || !M.gotowe) { M = H.plan.M; el = null; } return true; } if (M && M.gotowe) { M = null; el = null; }
    if (M) return true; if (loading) return loading;
    loading = (async () => { try { M = VM.create(H.siec); err = ''; return true; } catch (e) { console.error(e); err = 'Nie udało się wczytać mapy linii. Odśwież stronę.'; return false; } finally { loading = null; } })();
    return loading;
  }
  let sekT = null;
  async function render(host, root) {
    H = host; box = root; const z = Number(H.ls('mapa-napisy')); if (z) scale = z;
    if (!M || !!M.gotowe !== !!H.plan) { if (!el) box.innerHTML = '<p class="empty">Wczytuję mapę linii…</p>'; if (!await wczytaj()) { box.innerHTML = '<p class="empty">' + err + '</p>'; return; } }
    if (H.state.tab !== 'mapa') return;
    if (!el || !box.contains(el)) { szkielet(); el.classList.toggle('wgr', !!H.wgrywa); nocKl = ''; cisza(nowAbs()); ruszaj(); firmy(); if (window.VenMuzyka) { window.VenMuzyka.zmiana = muzyka; window.VenMuzyka.start(); muzyka(); } if (window.VenGlos) { window.VenGlos.zmiana = glos; glos(); window.VenGlos.start(); } }
    rysuj(true); sekundy(); if (!sekT) { odlicz(); sekT = setInterval(sekundy, 250); } slij(15000); if (!sygnal) sygnal = setInterval(() => { dz.n = Math.min(dz.n, 40); slij(1000); }, 36e5);
    if (!timer) timer = setInterval(() => { if (H.state.tab !== 'mapa' || document.hidden || ruch.p.size || zamow) return; try { if (performance.now() - ostatni > Math.max(H.oszczednie ? 14000 : 3500, koszt1 * 12, klatka * 12)) rysuj(false); else tyknij(); } catch (e) { console.error(e); } }, 4000);
  }
  let rt = null; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (H && H.state.tab === 'mapa') rysuj(true); }, 120); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && H && H.state.tab === 'mapa' && el) rysuj(true); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { mt.clear(); czcionki++; if (H && el && H.state.tab === 'mapa') rysuj(true); });
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => { mt.clear(); czcionki++; if (H && el && H.state.tab === 'mapa') rysuj(true); });
  window.VenMapaWidok = { _ciekawe: () => ciekawe(zbierz(), nowAbs()), _los: (o) => { losO = o; statT = Date.now(); statPokaz(); }, MIASTA, punktM, nazwa: (DB, r) => nazwa(window.VenEngine, DB, r), _ramki: () => { const m = $('.mp-map'), t = $('.geo').getAttribute('transform').match(/-?\d[\d.]*(?:e-?\d+)?/g).map(Number), f = tory(m.clientWidth, m.clientHeight, t[0], t[1], t[2]); return items.filter(q => q.ram).map(q => ({ c: q.o.c, w: Math.round(q.w), h: Math.round(q.h), n: q.nums.length, t: f({ x: q.lx, y: q.ly, w: q.w, h: q.h }).map(Math.round) })); }, render, _stan: () => last, _items: () => items, _naz: nazwaP, _stacja: stacja, _rys: () => rysuj(true), _ogl: () => ogl, _zd: (a, b) => zdarzenia(last.D, a, b), _M: () => M };
})();
