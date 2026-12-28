// Strona serwisantów (telefony). Tylko pokazuje gotowe zestawienie z bazy (funkcja serwis_dane): niczego nie liczy, nie zna GREX-a ani Dodatków.
// Pisana celowo starym językiem (ES5, XMLHttpRequest, bez bibliotek), żeby działała także na wieloletnich telefonach.
(function () {
  'use strict';
  var BAZA = 'https://lrmipgtpgasjyschkddk.supabase.co', KEY = 'sb_publishable_calm_gTbnEuJBAVjJOg2yA_PhukQdtE', DOM = '@mapa.vending', DAY = 1440, COL = 4, NOC = 120, WERSJA = 59;
  var $ = function (i) { return document.getElementById(i); };
  var DNI = ['nd', 'pn', 'wt', 'śr', 'cz', 'pt', 'sb'], RODZ = ['Przystanek', 'Postój', 'Nocowanie', 'Stoi', 'W naprawie', 'Postój', 'U producenta'], KLASA = ['prz', 'pos', 'noc', 'zle', 'zle', 'pos', 'zle'];
  var pam = {};   // gdy przeglądarka nie pozwala zapamiętywać (tryb prywatny), wszystko działa do zamknięcia strony
  function ls(k, v) { k = 'serwis-' + k; try { if (v === undefined) { var x = localStorage.getItem(k); return x === null ? (pam[k] || null) : x; } if (v === null) { delete pam[k]; localStorage.removeItem(k); } else { pam[k] = v; localStorage.setItem(k, v); } } catch (e) { if (v === undefined) return pam[k] || null; if (v === null) delete pam[k]; else pam[k] = v; } return null; }
  function json(t) { try { return JSON.parse(t); } catch (e) { return null; } }
  function esc(s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fold(s) { return String(s || '').toLowerCase().replace(/[ąćęłńóśźż]/g, function (c) { return { 'ą': 'a', 'ć': 'c', 'ę': 'e', 'ł': 'l', 'ń': 'n', 'ó': 'o', 'ś': 's', 'ź': 'z', 'ż': 'z' }[c]; }).replace(/[^a-z0-9]+/g, ' ').replace(/^ | $/g, ''); }
  function d2(n) { return (n < 10 ? '0' : '') + n; }

  // ---------- czas: polski, z serwera (telefony miewają zły zegar i strefę) ----------
  var zegar = +(ls('zegar') || 0);
  function letni(ms) { var r = new Date(ms).getUTCFullYear(), n = function (m) { var d = new Date(Date.UTC(r, m + 1, 0, 1)); return d.getTime() - d.getUTCDay() * 864e5; }; return ms >= n(2) && ms < n(9); }   // ostatnia niedziela marca i października, 1:00 UTC
  function pl(ms) { return Math.floor(ms / 6e4) + (letni(ms) ? 120 : 60); }   // minuty czasu polskiego
  function teraz() { return pl(new Date().getTime() + zegar); }
  function dzis() { return Math.floor(teraz() / DAY); }
  function dt(n) { return new Date(n * 864e5); }
  function data(n) { var x = dt(n); return d2(x.getUTCDate()) + '.' + d2(x.getUTCMonth() + 1) + (Math.abs(n - dzis()) > 180 ? '.' + x.getUTCFullYear() : ''); }
  function dow(n) { return DNI[dt(n).getUTCDay()]; }
  function godz(m) { var x = ((m % DAY) + DAY) % DAY; return d2(Math.floor(x / 60)) + ':' + d2(x % 60); }
  function dzienTxt(n) { return dow(n) + ' ' + data(n); }
  function kiedy(m) { var d = Math.floor(m / DAY); return (d === dzis() ? '' : dzienTxt(d) + ', ') + godz(m); }
  function ile(m) { if (m >= 1800) { var d = Math.floor(m / 1440), g = Math.round((m - d * 1440) / 60); if (g === 24) { d++; g = 0; } return d + (d === 1 ? ' dzień' : ' dni') + (g ? ' ' + g + ' h' : ''); } var h = Math.floor(m / 60), r = m % 60; return (h ? h + ' h ' : '') + (h ? d2(r) : r) + ' min'; }
  function serwDzien(m) { var d = Math.floor(m / DAY); return m - d * DAY <= NOC ? d - 1 : d; }   // przyjazd do 02:00 liczy się do poprzedniego dnia

  // ---------- łączność z bazą ----------
  var ses = json(ls('sesja'));
  function http(met, url, cialo, token, f) {
    var x = new XMLHttpRequest(), byl = false, k = function (s) { if (byl) return; byl = true; f(s, json(x.responseText)); };
    x.open(met, BAZA + url, true); x.timeout = 30000; x.setRequestHeader('apikey', KEY); x.setRequestHeader('Content-Type', 'application/json'); if (token) x.setRequestHeader('Authorization', 'Bearer ' + token);
    x.onload = function () { k(x.status); }; x.onerror = x.ontimeout = x.onabort = function () { k(0); }; x.send(cialo ? JSON.stringify(cialo) : null);
  }
  function zapiszSesje(o) { ses = { a: o.access_token, r: o.refresh_token, e: new Date().getTime() + (o.expires_in || 3600) * 1000 }; ls('sesja', JSON.stringify(ses)); }
  var odnawiam = null;
  function token(f) {
    if (!ses) return f(null); if (ses.e - new Date().getTime() > 9e4) return f(ses.a);
    if (odnawiam) { odnawiam.push(f); return; } odnawiam = [f];
    http('POST', '/auth/v1/token?grant_type=refresh_token', { refresh_token: ses.r }, null, function (s, o) {
      var l = odnawiam, i; odnawiam = null; if (s === 200 && o && o.access_token) zapiszSesje(o); else if (s >= 400 && s < 500 && s !== 429 && s !== 408) { ses = null; ls('sesja', null); }
      for (i = 0; i < l.length; i++) l[i](s === 200 && ses ? ses.a : null, s);
    });
  }
  function rpc(n, p, f) { token(function (t, s) { if (!t) return f(ses ? 0 : 401, null); http('POST', '/rest/v1/rpc/' + n, p, t, f); }); }
  // klucz telefonu: losowy, zostaje w telefonie; biuro zezwala właśnie na niego
  function klucz() { var k = ls('klucz'), a, i; if (k) return k; k = ''; try { a = new Uint8Array(32); (window.crypto || window.msCrypto).getRandomValues(a); for (i = 0; i < 32; i++) k += (a[i] < 16 ? '0' : '') + a[i].toString(16); } catch (e) { for (k = ''; k.length < 64;) k += Math.random().toString(16).slice(2); } ls('klucz', k); return k; }
  var opisT = '';
  (function () {   // model i system telefonu – widać je w narzędziu przy zgodzie
    var u = navigator.userAgent, m, wer = (/(?:CriOS|SamsungBrowser|Chrome|Firefox|FxiOS)\/(\d+)/.exec(u) || [])[1] || '', prz = /SamsungBrowser/.test(u) ? 'Samsung Internet ' + wer : /CriOS|Chrome/.test(u) ? 'Chrome ' + wer : /Firefox|FxiOS/.test(u) ? 'Firefox ' + wer : /Safari/.test(u) ? 'Safari' : '';
    if ((m = /(iPhone|iPad).*? OS (\d+[_\d]*)/.exec(u))) opisT = m[1] + ', iOS ' + m[2].replace(/_/g, '.'); else if ((m = /Android ([\d.]+);? ?([^;)]*)/.exec(u))) opisT = (m[2] && m[2] !== 'K' ? m[2].replace(/ Build.*/, '') + ', ' : '') + 'Android ' + m[1]; else opisT = /Macintosh/.test(u) ? 'komputer Mac' : /Windows/.test(u) ? 'komputer Windows' : 'inne urządzenie';
    opisT += prz ? ', ' + prz : '';
    try { if (navigator.userAgentData && navigator.userAgentData.getHighEntropyValues) navigator.userAgentData.getHighEntropyValues(['model', 'platformVersion']).then(function (h) { if (h.model) opisT = h.model + ', Android ' + String(h.platformVersion || '').split('.')[0] + (prz ? ', ' + prz : ''); }, function () {}); } catch (e) { /* zostaje opis z nazwy przeglądarki */ }
  })();

  // ---------- stan ----------
  var zap = json(ls('dane')), S = { d: zap && zap.dane, ver: zap && zap.ver, ogl: (zap && zap.ogl) || [], zak: 'ven', ven: +(ls('ven') || 0) || null, miasto: ls('miasto') || null, prz: ls('przystanki') === '1', off: 0, dzien: null, nowe: {}, lista: false, ekran: '' };
  if (S.d && S.d.w !== 1) { S.d = null; S.ver = null; }
  function ekran(n) { if (S.ekran === n) return; S.ekran = n; var l = ['info', 'log', 'kto', 'czeka', 'app'], i; for (i = 0; i < l.length; i++) $(l[i]).hidden = l[i] !== n; window.scrollTo(0, 0); }
  function info(t) { $('info-t').innerHTML = esc(t); $('info-w').hidden = true; ekran('info'); }
  function wyczysc() { S.d = null; S.ver = null; S.ogl = []; ls('dane', null); }
  function wyloguj() { ses = null; ls('sesja', null); wyczysc(); ls('ven', null); ls('miasto', null); S.ven = S.miasto = null; $('haslo').value = ''; ekran('log'); }

  // ---------- pobieranie: raz na minutę, gdy strona jest na ekranie ----------
  var trwa = false, nast = 0;
  function pobierz() {
    if (trwa || !ses) return; trwa = true;
    rpc('serwis_dane', { p_klucz: klucz(), p_ver: S.ver || null }, function (s, o) {
      trwa = false; if (!ses) { wyczysc(); $('log-e').innerHTML = 'Zaloguj się ponownie.'; ekran('log'); return; }
      if (s !== 200 || !o) { siec(true); if (S.d) pokaz(); else info(s ? 'Chwilowy błąd. Próbuję ponownie…' : 'Brak internetu. Próbuję ponownie…'); plan(s ? 20 : 8); return; }
      siec(false); zegar = o.czas - new Date().getTime(); ls('zegar', String(Math.round(zegar)));
      if (o.stan === 'nowy') { wyczysc(); ekran('kto'); return; }
      if (o.stan === 'czeka') { wyczysc(); $('czeka-o').innerHTML = esc(o.osoba); ekran('czeka'); plan(8); return; }
      if (o.stan !== 'ok') { wyczysc(); info('To konto nie ma jeszcze dostępu. Sprawdzam ponownie co kilka sekund.'); $('info-w').hidden = false; plan(10); return; }
      if (o.dane && o.dane.w === 1) { S.d = o.dane; S.ver = o.ver; } S.ogl = o.ogl || [];
      ls('dane', JSON.stringify({ ver: S.ver, dane: S.d, ogl: S.ogl })); pokaz(); plan(60);
    });
  }
  function plan(sek) { clearTimeout(nast); nast = setTimeout(function () { if (document.hidden) plan(30); else pobierz(); }, sek * 1000); }
  function siec(zle) { var e = $('siec'); e.hidden = !zle; if (zle) e.innerHTML = 'Brak internetu. Pokazuję ostatnio pobrane dane.'; }

  // ---------- dane ----------
  function T(i) { return i >= 0 ? S.d.s[i] : ''; }
  // g: 0 miasto, 1 stacja, 2 od, 3 do (0 = nie wiadomo), 4 rodzaj, 5 znaczniki (1 nieznany przyjazd, 2 nieznany odjazd, 4 około, 8 kilka dni), 6 czym przyjechał, 7 skąd, 8 czym odjedzie, 9 dokąd, 10 albo
  function automat(n) { var i, v = S.d.v; for (i = 0; i < v.length; i++) if (v[i][0] === n) return v[i]; return null; }
  function nazwaV(v) { return 'VEN ' + v[0] + (v[1] ? ' (' + v[1] + ')' : ''); }
  function trwaG(g, t) { return g[2] <= t && (!g[3] || g[3] > t); }
  function terazG(v, t) { var i; for (i = 0; i < v[3].length; i++) if (trwaG(v[3][i], t)) return v[3][i]; return null; }
  function wDniu(g, d, t) {
    if (g[4] === 6) return true; var s = serwDzien(g[2]); if (g[5] & 1 && g[4] === 4 && !g[3]) s = Math.floor(g[2] / DAY);
    if (s === d) return true; if (!g[3] && g[4] !== 5) return d > s; if (d === dzis() && s < d && trwaG(g, t)) return true;
    return !!g[3] && g[2] < d * DAY && g[3] >= (d + 1) * DAY;
  }
  function widac(g) { return g[4] !== 0 || S.prz; }
  function gdzie(g) { return '<b>' + esc(T(g[0])) + '</b>' + (g[1] >= 0 ? ' (' + esc(T(g[1])) + ')' : ''); }
  function odjazdTxt(g) { return esc(T(g[8]) || 'kurs') + (g[9] >= 0 ? ' → ' + esc(T(g[9])) : ''); }

  // ---------- karta postoju ----------
  function karta(g, d, v, t) {
    var k = g[4], kl = KLASA[k], nag = k === 1 && g[5] & 8 ? 'Dłuższy postój' : k === 2 && g[5] & 8 ? 'Dłuższy postój' : RODZ[k], ds = Math.floor(g[2] / DAY), de = Math.floor(g[3] / DAY), ok = g[5] & 4 ? '~' : '', h, przeszlo = g[3] && g[3] <= t;
    h = '<div class="k ' + kl + '"><div class="kg">' + (v ? '<button type="button" class="w" data-ven="' + v[0] + '">' + esc(nazwaV(v)) + '</button>' : '<span class="w">' + esc(T(g[0])) + '</span>') + '<span>' + nag + '</span></div><div class="kt">';
    if (k === 6) return h + '<p>' + gdzie(g) + '</p><p>Automat jeszcze nie jeździ.</p></div></div>';
    if (k === 4 && !g[3]) h += '<p>od ' + esc(dzienTxt(ds)) + '</p>';
    else {
      h += '<div class="godz"><span><small>przyjazd' + (ds !== d ? ' · ' + dzienTxt(ds) : '') + '</small>' + (g[5] & 1 ? '?' : ok + godz(g[2])) + '</span>';
      h += g[3] ? '<span class="s">→</span><span><small>odjazd' + (de !== d ? ' · ' + dzienTxt(de) : '') + '</small>' + (g[5] & 2 ? '?' : ok + godz(g[3])) + '</span></div>' : '</div>';
      if (g[3] && !(g[5] & 3)) h += '<p class="ile">stoi <b>' + ile(g[3] - g[2]) + '</b></p>'; else if (!g[3]) h += '<p class="ile">' + (k === 5 ? 'dalszy kurs nieznany' : 'bez planowanego odjazdu') + '</p>';
    }
    if (g[1] >= 0) h += '<p>' + esc(T(g[1])) + '</p>';
    if (g[6] >= 0 || g[8] >= 0) {
      h += '<div class="czym">'; if (g[6] >= 0) h += '<p><small>' + (k === 4 ? 'ostatni kurs' : 'przyjechał') + ':</small> <b>' + esc(T(g[6])) + '</b>' + (g[7] >= 0 ? ' <small>z:</small> ' + esc(T(g[7])) : '') + '</p>';
      if (g[8] >= 0) h += '<p><small>' + (przeszlo ? 'odjechał' : 'odjedzie') + ':</small> <b>' + esc(T(g[8])) + '</b>' + (g[9] >= 0 ? ' <small>do:</small> ' + esc(T(g[9])) : '') + (g[10] >= 0 && !przeszlo ? '<br><small>albo:</small> <b>' + esc(T(g[10])) + '</b>' : '') + '</p>';
      h += '</div>';
    }
    return h + '</div></div>';
  }

  // ---------- kalendarzyk ----------
  function maxOff() { return Math.max(0, Math.min(7, S.d.do - dzis() - 2)); }
  function kalendarz(listy, opis, pusto) {   // listy: dzień → karty (html), opis: dzień → podpis pod datą
    var t = dzis(), p = t - 1 + S.off, i, d, n, h, w = '', od = S.dzien === null ? t : S.dzien; if (od < p) od = p; if (od > p + COL - 1) od = p + COL - 1;
    var nazwa = function (x) { return x === t ? 'Dziś' : x === t + 1 ? 'Jutro' : x === t + 2 ? 'Pojutrze' : x === t - 1 ? 'Wczoraj' : dow(x); };
    var lewo = S.off > 0 || od > p, prawo = S.off < maxOff() || od < p + COL - 1;
    h = '<div class="pas"><button type="button" class="str" data-dz="-1" aria-label="Poprzedni dzień"' + (lewo ? '' : ' disabled') + '>‹</button>';
    for (i = 0; i < COL; i++) {
      d = p + i; n = nazwa(d); h += '<button type="button" data-d="' + d + '" class="' + (d === t ? 'dzis' : '') + '" aria-pressed="' + (d === od) + '"><b>' + n + '</b><span>' + (n.length > 2 ? dow(d) + ' ' : '') + data(d) + '</span><span class="mi">' + opis(d) + '</span></button>';
      w += '<div class="dzien' + (d === od ? ' wyb' : '') + '"><div class="dz' + (d === t ? ' dzis' : '') + '">' + (i === 0 && S.off > 0 ? '<button type="button" class="str" data-kol="-1" aria-label="Przesuń w lewo">‹</button>' : '') + '<b>' + (n.length > 2 ? n : '') + '</b> ' + dzienTxt(d) + (i === COL - 1 && S.off < maxOff() ? '<button type="button" class="str" data-kol="1" aria-label="Przesuń w prawo">›</button>' : '') + '</div><div class="karty">' + (listy(d) || '<p class="pusto">' + pusto + '</p>') + '</div></div>';
    }
    return h + '<button type="button" class="str" data-dz="1" aria-label="Następny dzień"' + (prawo ? '' : ' disabled') + '>›</button></div><div class="dni">' + w + '</div>';
  }

  // ---------- widok VEN ----------
  function rysujVen() {
    if (!S.ven) return '<p class="pusto">Wpisz numer automatu i naciśnij Pokaż.</p>'; var v = automat(S.ven), t = teraz(), i;
    if (!v) return '<p class="pusto">Nie ma automatu VEN ' + S.ven + '.</p>';
    var m = /^(.*?)(\d{3})(-\d)$/.exec(v[2]), h = '<div class="gl"><h2>VEN ' + v[0] + '</h2> <span class="w">' + (v[1] ? '<b>' + esc(v[1]) + '</b>' : m ? esc(m[1]) + '<b>' + m[2] + '</b>' + esc(m[3]) : esc(v[2])) + '</span></div>', g = terazG(v, t), r = null;
    for (i = 0; !g && i < v[4].length; i++) if (v[4][i][0] <= t && v[4][i][1] > t) { r = v[4][i]; break; }
    h += '<div class="teraz"><span class="t">Teraz (' + godz(t) + ')</span> ';
    if (r) h += 'Jedzie: <b>' + esc(T(r[2])) + '</b>, ' + esc(T(r[3])) + ' → ' + esc(T(r[4])) + '<span class="d">Przyjazd <b>' + (r[5] ? '~' : '') + kiedy(r[1]) + '</b></span>';
    else if (!g) h += 'Brak informacji, gdzie jest.';
    else if (g[4] === 6) h += 'U producenta: ' + gdzie(g) + '. Jeszcze nie jeździ.';
    else if (g[4] === 4 && !g[3]) h += 'W naprawie: ' + gdzie(g) + '<span class="d">od ' + dzienTxt(Math.floor(g[2] / DAY)) + '</span>';
    else h += 'Stoi: ' + gdzie(g) + ' od ' + (g[5] & 1 ? dzienTxt(Math.floor(g[2] / DAY)) : kiedy(g[2])) + '<span class="d">' + (g[3] ? 'Odjazd <b>' + (g[5] & 4 ? '~' : '') + kiedy(g[3]) + '</b> · ' + odjazdTxt(g) : g[4] === 5 ? 'Dalszy kurs nieznany.' : 'Bez planowanego odjazdu.') + '</span>';
    h += '</div>';
    var naDzien = function (d) { return v[3].filter(function (x) { return widac(x) && wDniu(x, d, t); }); };
    return h + kalendarz(function (d) { return naDzien(d).map(function (x) { return karta(x, d, null, t); }).join(''); }, function (d) { var l = naDzien(d); return l.length ? esc(T(l[l.length - 1][0])) + (l.length > 1 ? ' +' + (l.length - 1) : '') : '–'; }, 'W tym dniu nie ma postoju ani nocowania' + (S.prz ? '.' : ' (przystanki są wyłączone).'));
  }

  // ---------- widok LOKALIZACJA ----------
  function miasta() {
    var o = {}, l = [], i, j, g, m; for (i = 0; i < S.d.m.length; i++) o[S.d.m[i]] = 1;
    for (i = 0; i < S.d.v.length; i++) for (j = 0; j < S.d.v[i][3].length; j++) { g = S.d.v[i][3][j]; o[T(g[0])] = 1; }
    for (m in o) if (o.hasOwnProperty(m)) l.push(m); return l.sort(function (a, b) { return a.localeCompare(b, 'pl'); });
  }
  function rysujMiasto() {
    if (!S.miasto) return '<p class="pusto">Wpisz miasto albo wybierz je z listy.</p>'; var t = teraz(), i, tu = [], stoi = [], W = [], nr = S.d.s.indexOf(S.miasto);
    S.d.v.forEach(function (v) {
      var c = terazG(v, t); if (c && c[0] === nr && c[3]) tu.push([v, c]);
      v[3].forEach(function (g) { if (g[0] !== nr) return; if (!g[3] && g[4] !== 5) stoi.push([v, g]); else if (widac(g)) W.push([v, g]); });
    });
    tu.sort(function (a, b) { return a[1][3] - b[1][3]; }); stoi.sort(function (a, b) { return a[1][2] - b[1][2]; });
    var h = '<div class="gl"><h2>' + esc(S.miasto) + '</h2></div><div class="teraz zet"><span class="t">Teraz (' + godz(t) + ')</span> ';
    h += tu.length ? 'stoją tu:<br>' + tu.map(function (x) { return '<button type="button" data-ven="' + x[0][0] + '"><b>' + esc(nazwaV(x[0])) + '</b> · odj. ' + (x[1][5] & 4 ? '~' : '') + kiedy(x[1][3]) + '</button>'; }).join('') : 'nic tu nie stoi.';
    if (stoi.length) h += '<span class="d">Bez planowanego odjazdu:</span>' + stoi.map(function (x) { return '<button type="button" data-ven="' + x[0][0] + '"><b>' + esc(nazwaV(x[0])) + '</b> · ' + (x[1][4] === 6 ? 'u producenta' : (x[1][4] === 4 ? 'w naprawie od ' : 'od ') + dzienTxt(Math.floor(x[1][2] / DAY))) + '</button>'; }).join('');
    h += '</div>'; var P = {}, naDzien = function (d) { return P[d] || (P[d] = W.filter(function (x) { return wDniu(x[1], d, t); }).sort(function (a, b) { return a[1][2] - b[1][2]; })); };
    return h + kalendarz(function (d) { return naDzien(d).map(function (x) { return karta(x[1], d, x[0], t); }).join(''); }, function (d) { return String(naDzien(d).length); }, 'W tym dniu żaden automat nie ma tu postoju ani nocowania' + (S.prz ? '.' : ' (przystanki są wyłączone).'));
  }

  // ---------- ogłoszenia ----------
  function dzienIso(s) { var m = /^(\d{4})-(\d\d)-(\d\d)/.exec(s || ''); return m ? Date.UTC(+m[1], m[2] - 1, +m[3]) / 864e5 : null; }
  function wazne() { return S.ogl.filter(function (o) { var u = dzienIso(o.until); return o.text && (u === null || u >= dzis()); }); }
  function czytane() { return json(ls('czytane')) || {}; }
  function nieczytane() { var c = czytane(); return wazne().filter(function (o) { return c[o.id] !== o.ver; }); }
  function rysujOgl() {
    var l = wazne(), n = nieczytane(), c = {}, i; for (i = 0; i < n.length; i++) S.nowe[n[i].id] = n[i].ver;
    for (i = 0; i < l.length; i++) c[l[i].id] = l[i].ver; ls('czytane', JSON.stringify(c));   // otwarcie zakładki = przeczytane
    if (!l.length) return '<p class="pusto">Brak ogłoszeń.</p>';
    return l.map(function (o) { var a = dzienIso(o.created), u = dzienIso(o.until), z = S.nowe[o.id] === o.ver; return '<div class="og' + (z ? ' nowe' : '') + '">' + (z ? '<span class="n">NOWE</span>' : '') + '<p>' + esc(o.text) + '</p><small>' + [a === null ? '' : 'dodano ' + dzienTxt(a), u === null ? '' : 'ważne do ' + dzienTxt(u)].filter(Boolean).join(' · ') + '</small></div>'; }).join('');
  }

  // ---------- rysowanie ----------
  var ost = '';
  // cztery kolumny obok siebie tylko wtedy, gdy się mieszczą przy wielkości tekstu ustawionej w telefonie; inaczej pasek dni i jeden dzień
  function szerokosc() { var w = $('app').offsetWidth, m = $('miara').offsetWidth; if (w && m) $('app').className = w > 4.6 * m ? 'szeroki' : w < 1.25 * m ? 'duzy' : ''; }
  function pokaz() {
    ekran('app'); szerokosc(); var i, b, h, z, a = S.d ? pl(S.d.akt) : 0, x = dt(Math.floor(a / DAY)); $('akt').innerHTML = S.d ? d2(x.getUTCDate()) + '.' + d2(x.getUTCMonth() + 1) + '.' + x.getUTCFullYear() + ', ' + godz(a) : '–';
    if (S.zak !== 'ogl') S.nowe = {}; $('f-ven').hidden = S.zak !== 'ven'; $('f-miasto').hidden = S.zak !== 'miasto'; $('lista').hidden = !(S.zak === 'miasto' && S.lista && S.d);
    if (S.zak === 'ogl') h = rysujOgl(); else if (!S.d) h = '<p class="pusto">Dane są przygotowywane. Pokażą się tu same.</p>'; else if (dzis() > S.d.do - 2 || dzis() < S.d.od) h = '<p class="pusto">Dane są nieaktualne. Daj znać do biura.</p>'; else h = S.zak === 'ven' ? rysujVen() : rysujMiasto();
    if (h !== ost) { ost = h; $('out').innerHTML = h; }
    b = document.querySelectorAll('[data-zak]'); for (i = 0; i < b.length; i++) b[i].setAttribute('aria-selected', String(b[i].getAttribute('data-zak') === S.zak));
    z = nieczytane().length; $('kropka').className = 'kropka' + (z ? ' nowe' : ''); b[2].setAttribute('aria-label', 'Ogłoszenia' + (z ? ', nieprzeczytane: ' + z : ''));
    b = document.querySelectorAll('[data-prz]'); for (i = 0; i < b.length; i++) b[i].checked = S.prz;
    if (document.activeElement !== $('ven')) $('ven').value = S.ven || ''; if (document.activeElement !== $('miasto')) $('miasto').value = S.miasto || '';
  }
  function rysujListe(q) { var f = fold(q), l = miasta(), a, b; if (f) { a = l.filter(function (m) { return fold(m).indexOf(f) === 0; }); b = l.filter(function (m) { return fold(m).indexOf(f) > 0; }); l = a.concat(b); } $('lista').innerHTML = l.length ? l.map(function (m) { return '<button type="button" data-m="' + esc(m) + '">' + esc(m) + '</button>'; }).join('') : '<p class="pusto">Nie ma takiego miasta.</p>'; return l; }

  // adres strony pamięta widok, więc działa przycisk „wstecz” w telefonie
  function idz(z) { var h = '#' + z + (z === 'ven' && S.ven ? '/' + S.ven : z === 'miasto' && S.miasto ? '/' + encodeURIComponent(S.miasto) : ''); if (location.hash !== h) location.hash = h; else zAdresu(); }
  function zAdresu() {
    var m = /^#(ven|miasto|ogl)(?:\/(.+))?$/.exec(location.hash), v = m && m[2]; if (m) S.zak = m[1]; try { v = v && decodeURIComponent(v); } catch (e) { v = null; }
    if (v && S.zak === 'ven' && +v) { S.ven = +v; ls('ven', String(S.ven)); } if (v && S.zak === 'miasto') { S.miasto = v; ls('miasto', v); } S.lista = false; if (S.ekran === 'app') pokaz();
  }
  function otworzVen(n) { S.ven = n; ls('ven', String(n)); idz('ven'); }
  function otworzMiasto(m) { S.miasto = m; S.lista = false; ls('miasto', m); $('miasto').blur(); idz('miasto'); }

  // ---------- klawisze i dotyk ----------
  function cel(e, a) { var x = e.target; while (x && x !== document && x.getAttribute) { if (x.getAttribute(a) !== null) return x; x = x.parentNode; } return null; }
  document.addEventListener('click', function (e) {
    var x, i, l, p;
    if ((x = cel(e, 'data-zak'))) { S.off = 0; S.dzien = null; idz(x.getAttribute('data-zak')); }
    else if ((x = cel(e, 'data-wyloguj'))) wyloguj();
    else if ((x = cel(e, 'data-ven'))) { otworzVen(+x.getAttribute('data-ven')); window.scrollTo(0, 0); }
    else if ((x = cel(e, 'data-m'))) otworzMiasto(x.getAttribute('data-m'));
    else if ((x = cel(e, 'data-krok'))) { if (!S.d) return; l = S.d.v.map(function (v) { return v[0]; }); i = l.indexOf(S.ven); p = +x.getAttribute('data-krok'); if (i < 0) { for (i = 0; i < l.length && l[i] < (S.ven || 0);) i++; if (p > 0) i--; } otworzVen(l[(i + p + l.length) % l.length]); }
    else if ((x = cel(e, 'data-d'))) { S.dzien = +x.getAttribute('data-d'); pokaz(); }
    else if ((x = cel(e, 'data-dz'))) { p = +x.getAttribute('data-dz'); l = dzis() - 1; i = (S.dzien === null ? dzis() : S.dzien) + p; i = Math.max(l, Math.min(l + maxOff() + COL - 1, i)); if (i > l + S.off + COL - 1) S.off = i - l - COL + 1; if (i < l + S.off) S.off = i - l; S.dzien = i; pokaz(); }
    else if ((x = cel(e, 'data-kol'))) { S.off = Math.max(0, Math.min(maxOff(), S.off + (+x.getAttribute('data-kol')))); pokaz(); }
    else if (e.target && e.target.id === 'lista-b') { S.lista = !S.lista; if (S.lista && S.d) rysujListe(''); pokaz(); }
  });
  document.addEventListener('change', function (e) { if (e.target && e.target.getAttribute && e.target.getAttribute('data-prz') !== null) { S.prz = e.target.checked; ls('przystanki', S.prz ? '1' : '0'); pokaz(); } });
  $('f-ven').addEventListener('submit', function (e) { e.preventDefault(); var n = parseInt($('ven').value.replace(/\D/g, ''), 10); if (!n) return; $('ven').blur(); otworzVen(n); });
  $('f-miasto').addEventListener('submit', function (e) { e.preventDefault(); if (!S.d) return; var l = rysujListe($('miasto').value); if (l.length) otworzMiasto(l[0]); });
  $('miasto').addEventListener('input', function () { if (!S.d) return; rysujListe($('miasto').value); if (!S.lista) { S.lista = true; $('lista').hidden = false; } });
  ['ven', 'miasto'].forEach(function (i) { var x = $(i); x.addEventListener('focus', function () { x.parentNode.className += ' fokus'; setTimeout(function () { try { x.select(); } catch (e) { /* trudno */ } }, 30); if (i === 'miasto' && S.d) { rysujListe(''); S.lista = true; $('lista').hidden = false; } }); x.addEventListener('blur', function () { x.parentNode.className = x.parentNode.className.replace(' fokus', ''); }); });
  $('pokaz').addEventListener('change', function () { $('haslo').type = this.checked ? 'text' : 'password'; });
  $('log').addEventListener('submit', function (e) {
    e.preventDefault(); var l = $('login').value.replace(/\s/g, '').toLowerCase(), h = $('haslo').value; if (!l || !h) { $('log-e').innerHTML = 'Wpisz login i hasło.'; return; } $('log-b').disabled = true; $('log-e').innerHTML = '';
    http('POST', '/auth/v1/token?grant_type=password', { email: l.indexOf('@') < 0 ? l + DOM : l, password: h }, null, function (s, o) { $('log-b').disabled = false; if (s === 200 && o && o.access_token) { zapiszSesje(o); $('haslo').value = ''; info('Wczytuję…'); pobierz(); } else $('log-e').innerHTML = s === 0 ? 'Brak połączenia z internetem.' : s === 429 ? 'Za dużo prób. Odczekaj minutę.' : s === 400 ? 'Zły login lub hasło.' : 'Nie udało się. Spróbuj ponownie.'; });
  });
  $('kto').addEventListener('submit', function (e) {
    e.preventDefault(); var o = $('osoba').value.replace(/\s+/g, ' ').replace(/^ | $/g, ''); if (!/\S{2,} \S{2,}/.test(o)) { $('kto-e').innerHTML = 'Wpisz imię i nazwisko.'; return; } $('kto-b').disabled = true; $('kto-e').innerHTML = '';
    rpc('serwis_zglos', { p_klucz: klucz(), p_osoba: o, p_opis: opisT }, function (s) { $('kto-b').disabled = false; if (s === 200) pobierz(); else if (!ses) ekran('log'); else $('kto-e').innerHTML = s ? 'Nie udało się. Spróbuj ponownie.' : 'Brak połączenia z internetem.'; });
  });
  window.addEventListener('hashchange', zAdresu);
  window.addEventListener('resize', szerokosc); window.addEventListener('orientationchange', function () { setTimeout(szerokosc, 300); }); window.addEventListener('load', szerokosc);

  // nowa wersja strony: telefon z ikoną na ekranie nie przeładowuje się sam, więc przy powrocie sprawdza numer
  var spr = new Date().getTime();
  function nowaWersja() { if (new Date().getTime() - spr < 6e5) return; spr = new Date().getTime(); var x = new XMLHttpRequest(); x.open('GET', 'index.html?' + spr, true); x.onload = function () { var m = /serwis\.js\?v=(\d+)/.exec(x.responseText); if (x.status === 200 && m && +m[1] > WERSJA) location.reload(); }; x.send(); }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { if (ses && S.ekran !== 'kto') pobierz(); nowaWersja(); } });
  setInterval(function () { if (!document.hidden && S.ekran === 'app') pokaz(); }, 20000);

  zAdresu(); if (!ses) ekran('log'); else { if (S.d) pokaz(); pobierz(); }
})();
