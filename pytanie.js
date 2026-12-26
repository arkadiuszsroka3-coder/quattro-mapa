// Zakładka „Pytanie”: wysyła pytanie na serwer i podaje mu dane, o które prosi. Niczego nie zapisuje ani nie zmienia.
(function () {
  'use strict';
  const V = window.VenBaza, ADRES = 'https://lrmipgtpgasjyschkddk.supabase.co/functions/v1/pytanie';
  async function wyslij(cialo, signal) {
    const s = (await V.sb.auth.getSession()).data.session; if (!s) throw { code: 'sesja' };
    let r; try { r = await fetch(ADRES, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + s.access_token, apikey: V.sb.supabaseKey }, body: JSON.stringify(cialo), signal }); } catch (e) { throw { code: e && e.name === 'AbortError' ? 'stop' : 'siec' }; }
    let d; try { d = JSON.parse(await r.text()); } catch (e) { throw { code: signal && signal.aborted ? 'stop' : r.status === 401 ? 'sesja' : 'siec' }; }
    if (d.blad || !r.ok) throw { code: d.blad || (r.status === 401 ? 'sesja' : 'blad') }; return d;
  }
  V.pytania = {
    stan: () => wyslij({ typ: 'stan' }),
    // łączne zużycie wszystkich w bieżącym okresie: { koszt, kwota, pytan, odnowienie }
    zuzycie: async () => { const r = await V.sb.rpc('pytania_zuzycie_razem'); if (r.error) throw r.error; return r.data; },
    // dane: { pytanie, stan, lista, dane, rozmowa, dokladniej }; czytaj(nazwa, parametry) zwraca tekst z zakładki narzędzia
    async zapytaj(dane, czytaj, signal) {
      let r = await wyslij(Object.assign({ typ: 'pytanie' }, dane), signal);
      while (r.narzedzia) {
        const wyniki = [];
        for (const n of r.narzedzia) {
          if (signal.aborted) throw { code: 'stop' };
          try { wyniki.push({ id: n.id, tresc: String(await czytaj(n.nazwa, n.dane) || '') }); } catch (e) { wyniki.push({ id: n.id, tresc: String(e && e.message || 'Nie udało się odczytać.'), blad: true }); }
          await V.spij(0);
        }
        r = await wyslij({ typ: 'wyniki', rozmowa: r.rozmowa, wyniki }, signal);
      }
      return r;
    }
  };
  V.pobierz = { async save(x) { const a = document.createElement('a'), u = URL.createObjectURL(new Blob([x.data], { type: 'text/plain;charset=utf-8' })); a.href = u; a.download = x.filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); } };
})();
