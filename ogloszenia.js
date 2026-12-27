// Ogłoszenia na mapie: nagrany polski lektor (katalog lektor/, złożony z krótkich nagrań); muzyka na ten czas jest trochę ciszej.
// Głos (od v42): syntetyczny lektor Supertonic 3, spokojny głos kobiecy nr 5 (Supertone Inc., model na licencji OpenRAIL-M). Nie naśladuje żadnej prawdziwej osoby.
// Gdy brakuje nagrania, mówi polski głos przeglądarki, jeśli jest.
(function () {
  'use strict';
  const S = window.speechSynthesis, AC = window.AudioContext || window.webkitAudioContext, W = (/[?&]v=(\d+)/.exec((document.currentScript || {}).src || '') || [])[1] || '0';
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem('mapa-' + k); localStorage.setItem('mapa-' + k, v); } catch (e) { /* bez pamięci */ } return null; };
  const slug = (s) => String(s).toLowerCase().replace(/[ąćęłńóśźżíšěáý]/g, c => ({ 'ą': 'a', 'ć': 'c', 'ę': 'e', 'ł': 'l', 'ń': 'n', 'ó': 'o', 'ś': 's', 'ź': 'z', 'ż': 'z', 'í': 'i', 'š': 's', 'ě': 'e', 'á': 'a', 'ý': 'y' }[c])).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const TLO = .5;          // głośność muzyki podczas komunikatu (część tego, co ustawione)
  let wl = ls('mowa') !== '0', kol = [], mowi = null, straz = 0, ctx = null, zablok = false, spis = null, graj = null, noc = false, moc = Math.min(2, Math.max(.1, parseFloat(ls('lektor')) || 1)), wyj = null; const buf = new Map();
  const zm = () => { if (O.zmiana) O.zmiana(); }, cisza = (x) => { if (window.VenMuzyka) window.VenMuzyka.przycisz(x); };
  const glosPl = () => (S ? S.getVoices() : []).filter(v => /^pl\b/i.test(v.lang.replace('_', '-')))[0];
  async function lista() { if (!spis) { try { const r = await fetch('lektor/spis.json?v=' + W); if (r.ok) spis = new Set(await r.json()); } catch (e) { /* następnym razem */ } } return spis || new Set(); }
  function dekoduj(b) { return new Promise((a, z) => { const p = ctx.decodeAudioData(b, a, z); if (p && p.catch) p.catch(z); }); }
  async function nagranie(n) {
    if (buf.has(n)) { const b = buf.get(n); buf.delete(n); buf.set(n, b); return b; }
    const r = await fetch('lektor/' + n + '.mp3?v=' + W); if (!r.ok) throw new Error('brak nagrania ' + n); const b = await dekoduj(await r.arrayBuffer());
    // cisza na początku i końcu pliku obcięta, żeby zdanie było płynne
    const d = b.getChannelData(0); let i = 0, j = d.length - 1; while (i < j && Math.abs(d[i]) < .004) i++; while (j > i && Math.abs(d[j]) < .004) j--;
    const x = { b, od: Math.max(0, i / b.sampleRate - .02), ile: (j - i) / b.sampleRate + .06 }; buf.set(n, x); if (buf.size > 24) buf.delete(buf.keys().next().value); return x;
  }
  function kontekst() { if (!ctx && AC) { try { ctx = new AC({ sampleRate: 22050 }); } catch (e) { ctx = new AC(); } ctx.onstatechange = () => { if (ctx.state === 'running' && zablok) { zablok = false; zm(); dalej(); } }; } return ctx; }
  // głośność lektora: 10–200% nagrania; ogranicznik pilnuje, żeby przy dużej głośności nie trzeszczało
  function wyjscie() { if (!wyj) { wyj = ctx.createGain(); wyj.gain.value = moc; const o = ctx.createDynamicsCompressor(); o.threshold.value = -3; o.knee.value = 0; o.ratio.value = 20; o.attack.value = .002; o.release.value = .1; wyj.connect(o); o.connect(ctx.destination); } return wyj; }
  // dźwięk wolno włączyć dopiero po kliknięciu na stronie
  async function gotowy() { const c = kontekst(); if (!c) return false; if (c.state !== 'running') { try { await Promise.race([c.resume(), new Promise(r => setTimeout(r, 700))]); } catch (e) { /* czekamy na kliknięcie */ } } const z = c.state !== 'running'; if (z !== zablok) { zablok = z; zm(); } return !z; }
  function koniec(k) { if (mowi !== k) return; mowi = null; graj = null; clearTimeout(straz); if (kol.length) setTimeout(dalej, 500); else cisza(1); }
  async function dalej() {
    if (mowi || !wl || noc) return; const t = Date.now(); kol = kol.filter(k => t - k.t < 18e4); if (!kol.length) { cisza(1); return; }
    const k = mowi = kol.shift(); straz = setTimeout(() => koniec(k), 30000);
    if (!await gotowy()) { if (mowi === k) { mowi = null; clearTimeout(straz); if (!kol.length) kol = [k]; } return; }
    try {
      const L = await lista(), cz = k.cz.filter(n => L.has(n) || n.slice(0, 2) !== 't-'); if (!cz.every(n => L.has(n))) throw new Error('brak nagrania');
      const N = await Promise.all(cz.map(nagranie)); if (mowi !== k) return; cisza(TLO);
      let o = ctx.currentTime + .6; graj = []; N.forEach((x, i) => { const z = ctx.createBufferSource(); z.buffer = x.b; z.connect(wyjscie()); if (cz[i].slice(0, 2) === "t-") o += .2; z.start(o, x.od, x.ile); graj.push(z); o += x.ile + .03; });
      O._ost = cz; graj[graj.length - 1].onended = () => koniec(k);
    } catch (e) {
      const g = glosPl(); if (!g || mowi !== k) { koniec(k); return; } cisza(TLO); const u = new SpeechSynthesisUtterance(k.mow); u.voice = g; u.lang = 'pl-PL'; u.rate = .95; u.volume = Math.min(1, moc); u.onend = u.onerror = () => koniec(k); O._ost = [k.mow]; S.speak(u);
    }
  }
  for (const t of ['pointerup', 'click', 'keydown', 'touchend']) document.addEventListener(t, () => { if (wl && kontekst() && ctx.state !== 'running') ctx.resume(); }, true);
  const O = window.VenGlos = {
    zmiana: null, slug, _ost: null, _moc: () => wyj && wyj.gain.value, stan: () => ({ wl, moc, czeka: zablok, brak: !AC }), start: () => { if (wl) gotowy(); },
    // cisza nocna: zaczęty komunikat kończy się, nowych nie ma
    cisza(x) { if (x === noc) return; noc = x; if (x) kol = []; zm(); },
    powiedz(o) { if (!wl || !o || noc) return; kol.push({ cz: o.cz, mow: o.mow, t: Date.now() }); if (kol.length > 6) kol.shift(); dalej(); },
    // zmiana słychać od razu: w trwającym komunikacie albo w powtórzonym ostatnim ogłoszeniu
    glosnosc(o, proba) { if (!wl) return; moc = Math.min(2, Math.max(.1, Math.round((moc + o) * 10) / 10)); ls('lektor', String(moc)); if (wyj) wyj.gain.setTargetAtTime(moc, ctx.currentTime, .03); if (!mowi && !kol.length) O.powiedz(proba); zm(); },
    przelacz(proba) { if (wl && zablok) { zablok = false; kol = []; zm(); gotowy().then(() => O.powiedz(proba)); return; } wl = !wl; ls('mowa', wl ? '1' : '0'); kol = []; if (!wl) { const k = mowi; if (graj) graj.forEach(z => { z.onended = null; try { z.stop(); } catch (e) { /* już skończone */ } }); if (S) S.cancel(); if (k) koniec(k); } else O.powiedz(proba); zm(); }
  };
})();
