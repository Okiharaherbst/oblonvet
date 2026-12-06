/* OblonVet docs gate: crypto core shared by the prompt, the viewer and the node test. [A1]
   AES-256-GCM per file (12-byte IV prefix, AAD = site-relative path), key from PBKDF2-SHA256.
   The 64 derived bytes are split: 0..31 AES key, 32..63 HMAC key for blob names. */
(function (root) {
  'use strict';
  const C = root.crypto;
  const te = new TextEncoder(), td = new TextDecoder();
  function b64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
  function unb64(s) { return Uint8Array.from(atob(s), c => c.charCodeAt(0)); }
  async function deriveBits(token, cfg) {
    const base = await C.subtle.importKey('raw', te.encode(token), 'PBKDF2', false, ['deriveBits']);
    const bits = await C.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unb64(cfg.salt), iterations: cfg.iter }, base, 512);
    return new Uint8Array(bits);
  }
  async function keysFromBits(bits) {
    const aes = await C.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['decrypt']);
    const mac = await C.subtle.importKey('raw', bits.slice(32, 64), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    return { aes, mac };
  }
  async function blobName(keys, rel) {
    const s = new Uint8Array(await C.subtle.sign('HMAC', keys.mac, te.encode('path:' + rel)));
    return Array.from(s.slice(0, 16), b => b.toString(16).padStart(2, '0')).join('');
  }
  async function decrypt(keys, data, aad) {
    const u = new Uint8Array(data);
    const pt = await C.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12), additionalData: te.encode(aad) }, keys.aes, u.slice(12));
    return new Uint8Array(pt);
  }
  async function checkKeys(keys, cfg) {
    try { return td.decode(await decrypt(keys, unb64(cfg.check), 'check')) === 'oblonvet-docs-ok'; }
    catch (e) { return false; }
  }
  /* Resolve an href/src found in page `baseRel` to a site-relative path. null = external. */
  function resolveRel(baseRel, href) {
    if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('//')) return null;
    const h = href.indexOf('#');
    let p = h < 0 ? href : href.slice(0, h);
    const anchor = h < 0 ? '' : href.slice(h + 1);
    p = p.split('?')[0];
    if (p === '') return { rel: baseRel, anchor };
    const parts = (p.startsWith('/') ? [] : baseRel.split('/').slice(0, -1)).concat(p.split('/'));
    const out = [];
    for (const s of parts) {
      if (s === '' || s === '.') continue;
      if (s === '..') { if (!out.length) return { rel: '', anchor, outside: true }; out.pop(); }
      else { let d = s; try { d = decodeURIComponent(s); } catch (e) {} out.push(d); }
    }
    return { rel: out.join('/'), anchor };
  }
  const MIME = { png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', svg: 'image/svg+xml',
    html: 'text/html', md: 'text/plain', csv: 'text/plain', json: 'application/json', log: 'text/plain', txt: 'text/plain', sql: 'text/plain' };
  function ext(rel) { const m = /\.([a-z0-9]+)$/i.exec(rel); return m ? m[1].toLowerCase() : ''; }
  const G = { b64, unb64, deriveBits, keysFromBits, blobName, decrypt, checkKeys, resolveRel, MIME, ext, td };
  if (typeof module !== 'undefined' && module.exports) module.exports = G; else root.OblonGate = G;
})(typeof globalThis !== 'undefined' ? globalThis : this);
