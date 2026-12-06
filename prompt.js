(async function () {
  'use strict';
  const G = window.OblonGate, f = document.getElementById('f'), t = document.getElementById('t'),
        b = document.getElementById('b'), e = document.getElementById('e');
  const cfg = await (await fetch('gate.json', { cache: 'no-store' })).json();
  const back = location.hash.slice(1);
  f.addEventListener('submit', async ev => {
    ev.preventDefault(); e.textContent = ''; b.disabled = true; b.textContent = 'Checking…';
    try {
      const bits = await G.deriveBits(t.value, cfg);
      t.value = '';
      const keys = await G.keysFromBits(bits);
      if (!(await G.checkKeys(keys, cfg))) { e.textContent = 'Wrong token.'; return; }
      sessionStorage.setItem('oblonKey', G.b64(bits));   // the derived key, never the token
      sessionStorage.setItem('oblonSalt', cfg.salt);
      location.replace('view.html' + (back ? '#' + back : ''));
    } catch (x) { e.textContent = 'Could not check the token in this browser.'; }
    finally { b.disabled = false; b.textContent = 'Open'; }
  });
  t.focus();
})();
