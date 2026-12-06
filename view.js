/* Viewer: fetch the encrypted page named in the URL hash, decrypt, rewrite links and images, render. [A1] */
(async function () {
  'use strict';
  const G = window.OblonGate;
  const cfg = await (await fetch('gate.json', { cache: 'no-store' })).json();
  const kb = sessionStorage.getItem('oblonKey');
  if (!kb || sessionStorage.getItem('oblonSalt') !== cfg.salt) {   // no key, or the site was re-encrypted
    sessionStorage.removeItem('oblonKey');
    location.replace('index.html' + location.hash); return;
  }
  const keys = await G.keysFromBits(G.unb64(kb));
  if (!(await G.checkKeys(keys, cfg))) { sessionStorage.removeItem('oblonKey'); location.replace('index.html' + location.hash); return; }
  let urls = [], observer = null;

  function fmt(rel, anchor) { return '#' + encodeURIComponent(rel).replace(/!/g, '%21').replace(/%2F/g, '/') + (anchor ? '!' + encodeURIComponent(anchor) : ''); }
  function current() {
    const h = location.hash.slice(1), i = h.indexOf('!');
    const dec = s => { try { return decodeURIComponent(s); } catch (e) { return s; } };
    return { rel: dec(i < 0 ? h : h.slice(0, i)) || 'index.html', anchor: i < 0 ? '' : dec(h.slice(i + 1)) };
  }
  async function fetchPlain(rel) {
    const r = await fetch('e/' + (await G.blobName(keys, rel)) + '.enc');
    if (!r.ok) throw new Error('not on this site');
    return G.decrypt(keys, await r.arrayBuffer(), rel);
  }
  function blobUrl(bytes, rel) { const u = URL.createObjectURL(new Blob([bytes], { type: G.MIME[G.ext(rel)] || 'application/octet-stream' })); urls.push(u); return u; }
  function reset() { urls.forEach(u => URL.revokeObjectURL(u)); urls = []; if (observer) observer.disconnect(); }
  async function loadImg(img) {
    const rel = img.dataset.enc; delete img.dataset.enc;
    try { img.src = blobUrl(await fetchPlain(rel), rel); } catch (e) { img.alt = (img.alt || '') + ' (image could not be loaded)'; }
  }
  function message(text) { document.title = 'OblonVet developer docs'; document.body.innerHTML = ''; const d = document.createElement('div'); d.className = 'gate-msg'; d.textContent = text; document.body.appendChild(d); }
  function bar(rel) {
    const d = document.createElement('div'); d.className = 'gate-bar';
    const a = document.createElement('a'); a.href = fmt('index.html', ''); a.textContent = '← OblonVet dev docs'; d.appendChild(a);
    d.appendChild(document.createTextNode(' · ' + rel)); return d;
  }

  async function render() {
    reset();
    const { rel, anchor } = current();
    lastRel = rel;
    let bytes;
    try { bytes = await fetchPlain(rel); } catch (e) { message('This page is not on the site: ' + rel); return; }
    const ext = G.ext(rel);
    if (ext === 'html') {
      const doc = new DOMParser().parseFromString(G.td.decode(bytes), 'text/html');
      document.title = doc.title || 'OblonVet developer docs';
      doc.querySelectorAll('script').forEach(s => s.remove());
      doc.querySelectorAll('a[href]').forEach(a => {
        const r = G.resolveRel(rel, a.getAttribute('href'));
        if (r === null) { a.target = '_blank'; a.rel = 'noopener noreferrer'; return; }
        if (r.outside) { a.removeAttribute('href'); return; }
        a.setAttribute('href', fmt(r.rel, r.anchor));
      });
      doc.querySelectorAll('img[src]').forEach(img => {
        const r = G.resolveRel(rel, img.getAttribute('src'));
        if (r === null || r.outside) return;
        img.dataset.enc = r.rel; img.removeAttribute('src');
      });
      document.body.innerHTML = '';
      doc.head.querySelectorAll('style').forEach(s => document.body.appendChild(document.adoptNode(s)));
      Array.from(doc.body.childNodes).forEach(n => document.body.appendChild(document.adoptNode(n)));
      const imgs = document.querySelectorAll('img[data-enc]');
      if ('IntersectionObserver' in window) {
        observer = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { observer.unobserve(en.target); loadImg(en.target); } }), { rootMargin: '800px' });
        imgs.forEach(i => observer.observe(i));
      } else imgs.forEach(loadImg);
      const t = anchor && document.getElementById(anchor);
      if (t) t.scrollIntoView(); else window.scrollTo(0, 0);
      return;
    }
    document.title = rel.split('/').pop() + ' · OblonVet developer docs';
    document.body.innerHTML = ''; document.body.appendChild(bar(rel));
    if (/^(png|webp|jpe?g|gif)$/.test(ext)) {
      const img = document.createElement('img'); img.className = 'gate-full'; img.alt = rel; img.src = blobUrl(bytes, rel); document.body.appendChild(img);
    } else if (/^(md|csv|json|log|txt|sql)$/.test(ext)) {
      const pre = document.createElement('pre'); pre.className = 'gate-file'; pre.textContent = G.td.decode(bytes); document.body.appendChild(pre);
    } else {
      const a = document.createElement('a'); a.href = blobUrl(bytes, rel); a.download = rel.split('/').pop(); a.textContent = 'Download ' + a.download;
      const p = document.createElement('p'); p.style.margin = '16px'; p.appendChild(a); document.body.appendChild(p);
    }
    window.scrollTo(0, 0);
  }
  let lastRel = null;
  window.addEventListener('hashchange', () => {
    const { rel, anchor } = current();
    if (rel === lastRel && anchor) { const t = document.getElementById(anchor); if (t) { t.scrollIntoView(); return; } }
    render();
  });
  render();
})();
