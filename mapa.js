// Zakładka „Mapa”: gdzie są teraz aktywne vendingi Quattro – według ostatniego GREX-a, Dodatku B i rozkładu (nie GPS)
(function () {
  'use strict';
  const VM = window.VenMapa, NS = 'http://www.w3.org/2000/svg';
  const KOL = ['#ff6b6b', '#ffd23f', '#3ec9ff', '#7ee05f', '#ff8fd6', '#ffa040', '#a99bff', '#2fe0b5', '#f4f06a', '#6fa8ff'];
  // na mapie tylko główne miasta (i te, w których coś stoi)
  const MIASTA = ['Warszawa', 'Kraków', 'Łódź', 'Wrocław', 'Poznań', 'Gdynia', 'Szczecin', 'Lublin', 'Białystok', 'Katowice', 'Rzeszów', 'Olsztyn'];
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
  const punktM = (M, c) => { const i = M.st[PUNKT[c] || c]; return i === undefined ? null : M.nd[i]; };
  function punkt(c) { const n = M.gotowe ? c : PUNKT[c] || c; const i = M.st[n]; return i === undefined ? null : M.nd[i]; }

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
      if (g.t === 'j') { nj++; const k = 'j' + g.run.key + '|' + Math.round(g.x) + '|' + Math.round(g.y); const o = jad.get(k); if (o) o.vens.push(a.v); else jad.set(k, Object.assign({ id: 'j' + g.run.key + '-' + a.v, vens: [a.v] }, g)); }
      else { ns++; if (g.dur !== null && g.dur < 240) np++; const o = stoi.get(g.c); if (o) o.l.push(Object.assign({ v: a.v }, g)); else stoi.set(g.c, { id: 's' + g.c, t: 's', c: g.c, x: g.x, y: g.y, l: [Object.assign({ v: a.v }, g)] }); }
    }
    for (const o of stoi.values()) o.l.sort((p, q) => (p.next ? p.next.depAbs : 1e12) - (q.next ? q.next.depAbs : 1e12));
    return { D, nj, ns, np, bez, jad: [...jad.values()], stoi: [...stoi.values()].sort((a, b) => b.l.length - a.l.length || a.c.localeCompare(b.c, 'pl')) };
  }

  // ---------- szkielet ----------
  const PRZ = (l) => l.map(b => '<button type="button" data-m="' + b[0] + '"' + (b[0] === 'grex' ? ' class="wg"' : '') + ' title="' + b[2] + '" aria-label="' + b[2] + '">' + b[1] + '</button>').join('');
  const WYL = [['out2', 'Wyloguj', 'Wyloguj']];
  function szkielet() {
    box.innerHTML = '<div class="mp" id="mp"><div class="mp-map"><svg class="mp-svg" role="img" aria-label="Mapa Polski z aktywnymi vendingami"><g class="geo"></g></svg><svg class="mp-svg gora" aria-hidden="true"><g class="ov"></g></svg></div>' +
      '<aside class="mp-side"><div class="mp-clock"><b><u></u><s></s></b><span></span></div><div class="mp-count"></div><p class="mp-stary" role="status" hidden></p><div class="mp-pole"><section class="mp-ogl" aria-label="Ogłoszenia" aria-live="polite"></section><section class="mp-card hidden" aria-label="Wybrany pociąg albo miasto"></section></div><section class="mp-stat" aria-label="Statystyki"></section>' +
      '<div class="mp-menu"><div class="rz">' + PRZ([['f-q', 'Q', 'Tylko Quattro'], ['f-l', 'L', 'Tylko Ledatel'], ['f-ql', 'Q+L', 'Quattro i Ledatel'], ['in', '+', 'Przybliż'], ['out', '−', 'Oddal'], ['fit', 'Polska', 'Cała Polska'], ['sm', 'A−', 'Mniejsze napisy'], ['lg', 'A+', 'Większe napisy']]) +
      '</div><div class="rz zr">' + PRZ([['r-jazz', 'Jazz', 'Radio RMF Smooth jazz'], ['r-zet', 'ZET', 'Radio ZET'], ['r-maxx', 'MAXX', 'Radio RMF MAXX'], ['r-pol', 'Polskie', 'Radio RMF Polskie przeboje'], ['r-vox', 'VOX', 'Radio VOX FM'], ['r-rap', 'Rap', 'Radio RMF Hip hop']]) +
      '</div><div class="rz r3">' + PRZ([['muz', '♪ Muzyka', 'Włącz albo wyłącz muzykę'], ['cis', '♪−', 'Muzyka ciszej'], ['glo', '♪+', 'Muzyka głośniej']]) +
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
    $('.mp-stat').addEventListener('click', () => { statI++; odlicz(); statPokaz(); });
    sizeKey = ''; zegKl = ''; oglMin = ''; sekM = -1; statHtml = '';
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
    else if (m.slice(0, 2) === 'f-') { firma = m.slice(2); H.ls('firma', firma); sel = null; last = null; firmy(); potem(); } else if (m === 'tv') pelny(); else if (m === 'noc') { H.ls('noc', H.ls('noc') === '1' ? '0' : '1'); cisza(nowAbs()); } else if (m === 'mowa') window.VenGlos.przelacz(ogl[ogl.length - 1]); else if (m === 'mci' || m === 'mgl') window.VenGlos.glosnosc(m === 'mgl' ? .1 : -.1, ogl[ogl.length - 1]); else if (m === 'muz') window.VenMuzyka.przelacz(); else if (m.slice(0, 2) === 'r-') window.VenMuzyka.wybierz(m.slice(2)); else if (m === 'cis' || m === 'glo') window.VenMuzyka.glosnosc(m === 'glo' ? .1 : -.1); else if (m === 'grex') H.wgraj(); else if (m === 'out2') { const w = $('[data-m="out2"]'); if (w.dataset.pewne) H.wyloguj(); else { w.dataset.pewne = '1'; w.textContent = 'Na pewno?'; setTimeout(() => { delete w.dataset.pewne; w.textContent = 'Wyloguj'; }, 5000); } }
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
    b.setAttribute('aria-pressed', String(s.gra)); b.textContent = s.gra && s.czeka ? '♪ Kliknij!' : '♪ Muzyka'; for (const k of ['cis', 'glo']) $('[data-m="' + k + '"]').disabled = !s.gra;
    for (const q of el.querySelectorAll('.zr [data-m]')) q.setAttribute('aria-pressed', String(s.gra && q.dataset.m === 'r-' + s.co));
    const f = $('.mp-muz'), t = s.noc ? 'Cisza nocna do 6:00. Głos i muzyka wrócą same.' : s.gra ? '♪ ' + s.tytul + (s.laczy ? ' – łączę…' : '') + ' (' + Math.round(s.glos * 100) + '%)' : ''; if (f.textContent !== t) f.textContent = t;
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
    const cit = []; const cs = fs * 1.02, MM = malo ? ['Warszawa', 'Kraków', 'Wrocław', 'Poznań', 'Gdynia', 'Szczecin', 'Lublin', 'Białystok'] : [...new Set(st.stoi.map(o => o.c).concat(MIASTA))];
    for (const c of MM) { const p = punkt(c); if (!p) continue; const x = X(p[0]), y = Y(p[1]); if (!wid(x, y, 60)) continue; const w = szer(c, cs, 500); const zaj = st.stoi.some(o => o.c === c); cit.push({ c, px: x, py: y, x: x + cs * (zaj ? 1.25 : .55), y: y - cs * .62, w, h: cs * 1.2 }); }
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
    for (const c of cit) { const n = zajete.has(c.c) ? '' : '<circle cx="' + c.px.toFixed(1) + '" cy="' + c.py.toFixed(1) + '" r="' + (cs * .2).toFixed(1) + '"/>'; s += n; s += '<text x="' + c.x.toFixed(1) + '" y="' + (c.y + cs).toFixed(1) + '">' + esc(c.c) + '</text>'; }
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
        tx('v', x + o.w / 2, y + fs * (malo ? 1.13 : 1.04), o.a) + (malo ? '' : tx('p', x + o.w / 2, y + fs * 2.32, o.b) + (o.nz ? '<text class="p nz sr" font-size="' + (fs * .86).toFixed(1) + '" x="' + (x + o.w / 2).toFixed(1) + '" y="' + (y + fs * 3.3).toFixed(1) + '">' + esc(o.nz) + '</text>' : '')) + '</g>';
      else s += '<g class="lb ra' + on + '" data-id="' + esc(o.id) + '" font-size="' + o.fr.toFixed(1) + '"><rect class="tl" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + o.w.toFixed(1) + '" height="' + o.h.toFixed(1) + '" rx="' + rx + '"/>' + o.nums.map((v, i) => tx('n', x + o.sr[i % o.per], y + o.fr * .98 + Math.floor(i / o.per) * o.wier, v)).join('') + '</g>';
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
    if (Date.now() - statT >= 6000) { odlicz(); statI++; statPokaz(); }
  }

  // ---------- statystyki: liczone z planu raz na minutę, pokazywane po kolei ----------
  // cienki pasek na dole okna pokazuje, ile zostało do następnej statystyki; rysuje go sama przeglądarka (animacja w styl.css), tu tylko start od nowa
  function odlicz() { statT = Date.now(); const s = $('.mp-stat'), a = s.classList.contains('o1'); s.classList.toggle('o1', !a); s.classList.toggle('o2', a); }
  let statI = 0, statT = 0, statK = '', statL = [], statHtml = '';
  const PTKM = 5.62, dlug = new WeakMap(), tys = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '\u00a0');
  // ile km trasy ma za sobą pociąg po „min” minutach od odjazdu
  function kmPo(x, min) {
    const T = x.T; let c = dlug.get(T); if (!c) { c = [0]; for (let i = 1; i < T.p.length; i++) c.push(c[i - 1] + Math.hypot(T.p[i][0] - T.p[i - 1][0], T.p[i][1] - T.p[i - 1][1]) / PTKM); dlug.set(T, c); }
    if (min >= x.arrAbs - x.depAbs) return c[c.length - 1]; if (min <= 0) return 0; const p = VM.posAt(T, x.B, min); return c[p.i] + Math.hypot(p.x - T.p[p.i][0], p.y - T.p[p.i][1]) / PTKM;
  }
  const odm = (n, a, b, c) => n === 1 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c;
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
    const ms = H.plan.mies, MC = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
    if (ms) {
      const t3 = (D.f === 'q' ? ms.q : D.f === 'l' ? ms.l : ms.q.concat(ms.l)).slice().sort((a, b) => b[1] - a[1]).slice(0, 5), od = H.E.dayLabel(ms.od).split('.'), dw = H.E.dayLabel(ms.do).split('.');
      if (t3.length) L.push(['Top 5 ' + MC[dw[1] - 1] + ': najwięcej km (' + (od[1] === dw[1] ? +od[0] : +od[0] + '.' + od[1]) + '–' + +dw[0] + '.' + dw[1] + ')', t3.map(q => '<div><span>' + esc(venT([q[0]])) + '</span><p><u><i style="width:' + (100 * q[1] / t3[0][1]).toFixed(1) + '%"></i></u><small>na ' + q[2] + (q[2] === 1 ? ' pociągu' : ' pociągach') + '<em>, ' + q[3] + ' ' + odm(q[3], 'kurs', 'kursy', 'kursów') + '</em></small></p><b>' + okr(q[1]) + ' km</b></div>').join(''), '', 'l t3']);
    }
    // ta sama nazwa, inny numer = ten sam pociąg w drugą stronę: na liście raz, z dłuższą trasą
    const poc1 = (x) => nazwaP(x).toLowerCase() || num(x), byly = new Set(), tr = P.filter(o => o.km).sort((a, b) => b.km - a.km).filter(o => { const k = poc1(o.x); if (byly.has(k)) return false; byly.add(k); return true; }); if (tr.length) L.push(['Najdłuższe trasy dziś (km)', lista(tr.map(o => [esc(num(o.x)), o.km]), 8), esc(H.E.prettyCity(tr[0].x.from)) + ' ↔ ' + esc(H.E.prettyCity(tr[0].x.to)) + ', ' + esc(venT(tr[0].v)) + ', ' + czas(tr[0].x.arrAbs - tr[0].x.depAbs), 'l']);
    if (P.length) L.push(['Pociągi z automatem dziś', '<b>' + new Set(P.map(o => poc1(o.x))).size + '</b>', P.length + ' ' + odm(P.length, 'kurs', 'kursy', 'kursów') + ' w obie strony<br>dojechało ' + dojech + ' · jedzie ' + jedzie + ' · wyjedzie ' + (P.length - dojech - jedzie)]);
    const mx = Math.max(...ruch), hT = Math.floor((now - d0) / 60), hM = ruch.indexOf(mx);
    // oś pionowa: okrągłe liczby, najwyżej 5 podpisów
    const krok = [1, 2, 5, 10, 20, 25, 50, 100].find(k => mx <= k * 4) || 200, gora = Math.max(1, Math.ceil(mx / krok)) * krok, osie = Array.from({ length: gora / krok + 1 }, (_, i) => i * krok);
    if (mx) L.push(['Automaty w ruchu, godzina po godzinie', '<div class="wy"><div class="oy">' + osie.map(n => '<span style="bottom:' + (100 * n / gora).toFixed(1) + '%">' + n + '</span>').join('') + '</div><div class="sl">' + osie.map(n => '<hr style="bottom:' + (100 * n / gora).toFixed(1) + '%">').join('') + ruch.map((n, h) => '<i' + (h === hT ? ' class="t"' : '') + ' style="height:' + (n ? Math.max(1, 100 * n / gora) : 0).toFixed(1) + '%"></i>').join('') + '</div></div><div class="os"><span>0</span><span>6</span><span>12</span><span>18</span><span>24</span></div>', 'najwięcej ok. ' + hM + ':30, jedzie wtedy ' + mx, 'w']);
    const S5 = [...stac].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pl'));
    if (S5.length) L.push(['Najwięcej automatów obsługuje dziś', lista(S5.map(q => [esc(q[0]), q[1]]), 5), 'nocowania, postoje i przystanki do północy', 'l']);
    return L;
  }
  function statystyki(st, now) {
    const k = Math.floor(now) + '|' + st.D.f + '|' + st.D.day; if (k === statK && statL.length) return; statK = k;
    try { statL = H.plan ? statLicz(st.D, now) : []; } catch (e) { console.error(e); statL = []; } statPokaz();
  }
  function statPokaz() {
    const n = statL.length, o = n ? statL[statI % n] : null; const h = o ? '<h3>' + o[0] + '</h3><div class="g' + (o[3] ? ' ' + o[3] : '') + '">' + o[1] + '</div>' + (o[2] ? '<p>' + o[2] + '</p>' : '') + '<div class="kr" aria-hidden="true">' + statL.map((q, i) => '<i' + (i === statI % n ? ' class="t"' : '') + '></i>').join('') + '</div>' : '<p>Statystyki pojawią się z gotowym planem mapy.</p>';
    if (h !== statHtml) { statHtml = h; $('.mp-stat').innerHTML = h; $('.mp-stat').classList.toggle('sr', !!o && !o[3]); }
  }
  function trasa() {
    const o = items.find(q => q.id === sel && q.t === 'j'), a = $('.tr0'), b = $('.tr');
    if (!o) { a.setAttribute('d', ''); b.setAttribute('d', ''); return; }
    const P = o.T.p, f = (q) => 'M' + q.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L');
    a.setAttribute('d', f(P.slice(0, o.i + 1).concat([[o.x, o.y]]))); b.setAttribute('d', f([[o.x, o.y]].concat(P.slice(o.i + 1)))); a.setAttribute('stroke', o.kol); b.setAttribute('stroke', o.kol);
  }
  function wybierz(id) { sel = sel === id ? null : id; rysuj(true); }
  // wybrany pociąg albo miasto: w panelu, na miejscu ogłoszeń, żeby niczego nie zasłaniać na mapie; ogłoszenia i głos działają pod spodem
  function karta(now) {
    const c = $('.mp-card'), o = items.find(q => q.id === sel); $('.mp-side').classList.toggle('wyb', !!o); if (!o) { c.classList.add('hidden'); return; }
    const vb = (v) => '<b class="vb">' + esc(H.E.venLabel(H.state.DB, v)) + '</b>'; let h = '<button type="button" class="x" data-x aria-label="Zamknij">×</button>';
    if (o.t === 'j') {
      const x = o.run, P = o.T.p, names = o.T.stops.filter(s => s.n !== 'CMK' && (P[s.i][2] > 0)), t = (s) => x.depAbs + VM.timeAt(o.T, o.B, P[s.i][2]);
      const nx = names.find(s => t(s) > now);
      h += '<h4>' + esc(num(x)) + '</h4><div class="vv">' + o.vens.map(vb).join('') + '</div><p><b>' + clk(x.depAbs) + '</b> ' + esc(H.E.prettyStation(x.from)) + '<br><b>' + clk(x.arrAbs) + '</b> ' + esc(H.E.prettyStation(x.to)) + '</p>' + (nx && nx !== names[names.length - 1] ? '<p>Następny punkt: ' + esc(nx.n) + ' ok. ' + clk(t(nx)) + '</p>' : '') + '<p class="s">' + (x.timeUnknown || (x.estimated && !x.tech) ? 'Godziny szacowane – pociągu albo stacji nie ma w Dodatku B. ' : '') + (x.predicted ? 'Według obiegówki i ostatnich dni – potwierdzi nowszy GREX.' : 'Przydział jest w GREX.') + '</p>';
    } else h += '<h4>' + esc(o.o.c) + '</h4>' + o.o.l.map(z => '<div class="w">' + vb(z.v) + '<span>' + opis(z, now) + '</span></div>').join('');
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
    $('.mp-foot').innerHTML = 'GREX z ' + H.E.dayLabel(Math.floor(e / 1440)) + ' ' + clk(e) + ', wg rozkładu, nie GPS.' + (st.bez.length ? ' Bez miejsca na mapie: VEN ' + st.bez.map(esc).join(', ') + '.' : '');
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
  window.VenMapaWidok = { MIASTA, punktM, nazwa: (DB, r) => nazwa(window.VenEngine, DB, r), _ramki: () => { const m = $('.mp-map'), t = $('.geo').getAttribute('transform').match(/-?\d[\d.]*(?:e-?\d+)?/g).map(Number), f = tory(m.clientWidth, m.clientHeight, t[0], t[1], t[2]); return items.filter(q => q.ram).map(q => ({ c: q.o.c, w: Math.round(q.w), h: Math.round(q.h), n: q.nums.length, t: f({ x: q.lx, y: q.ly, w: q.w, h: q.h }).map(Math.round) })); }, render, _stan: () => last, _items: () => items, _naz: nazwaP, _stacja: stacja, _rys: () => rysuj(true), _ogl: () => ogl, _zd: (a, b) => zdarzenia(last.D, a, b), _M: () => M };
})();
