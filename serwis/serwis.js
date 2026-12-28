try { for (var i = localStorage.length - 1; i >= 0; i--) { var k = localStorage.key(i); if (k && k.indexOf('serwis-') === 0) localStorage.removeItem(k); } } catch (e) {}
