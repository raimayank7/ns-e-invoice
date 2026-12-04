/* NSBiz install ID and owner keys (owner 4 Dec 2026).
   - Every install makes its own ID once (NSB-XXXX-XXXX-XXXX), kept in the data home (meta 'install'), so the App, every tool
     site and the Windows program share one ID. It is never sent anywhere: people read it out to Nivesh Sahayak when they ask.
   - A key made by the owner for ONE install ID (private Key Maker, signed with his ECDSA P-256 key) switches:
       s = no sponsor cards, u = no "Support us" asks, b = branding (the business name, and its saved logo, beside NSBiz).
     Keys are free; the software stays free. The credit "Designed & Developed by: Nivesh Sahayak" always stays.
   - Checked here, offline, with the public key below. Key text: NSK1.<payload base64url>.<signature base64url>,
     payload {i: install ID, f: 'sub', bn: name, e: 'YYYY-MM-DD' (optional end), n: note}.
   - The checked flags are kept in localStorage 'ns-lic' so the first paint (build.py CRITICAL) already hides sponsor cards. */
(function () {
  'use strict';
  if (!window.NS) return;
  var PUB = { kty: 'EC', crv: 'P-256', x: 'vSUOLO5pwdVeqfezyVIo3Rp7mTvDOIJ1br417S82Es8', y: 'IbECqqo5xzHrOXuODdcsatCdW3YKzKl9SPOU0zd4qD4' };
  var ABC = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ', FLAGS = { s: 1, u: 1, b: 1 };
  function newId() {
    var a = new Uint8Array(12); crypto.getRandomValues(a);
    var s = ''; for (var i = 0; i < 12; i++) s += ABC[a[i] % 32];
    return 'NSB-' + s.slice(0, 4) + '-' + s.slice(4, 8) + '-' + s.slice(8);
  }
  function bytes(b64) {
    var s = String(b64).replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '=';
    var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u;
  }
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function store() { return window.NSStore && NSStore.ready ? NSStore.ready() : Promise.reject(new Error('no data home')); }

  /* the install ID: made once, the same for every NSBiz site in this browser or Windows program */
  var idP = null;
  function id() {
    if (!idP) idP = store().then(function () { return NSStore.meta('install'); }).then(function (m) {
      if (m && /^NSB-[2-9A-Z]{4}-[2-9A-Z]{4}-[2-9A-Z]{4}$/.test(m.id || '')) return m.id;
      var v = newId();
      return NSStore.meta('install', { id: v, made: new Date().toISOString() }).then(function () { return v; });
    }).catch(function (e) { idP = null; throw e; });
    return idP;
  }

  /* check a key: resolves {ok:true, p: payload} or {ok:false, why: 'form'|'id'|'sign'|'old'} */
  function check(key, forId) {
    var m = /^NSK1\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)$/.exec(String(key || '').replace(/\s+/g, ''));
    if (!m) return Promise.resolve({ ok: false, why: 'form' });
    var p; try { p = JSON.parse(new TextDecoder().decode(bytes(m[1]))); } catch (e) { return Promise.resolve({ ok: false, why: 'form' }); }
    if (!p || p.i !== forId) return Promise.resolve({ ok: false, why: 'id', p: p });
    if (!crypto.subtle) return Promise.resolve({ ok: false, why: 'sign' });
    return crypto.subtle.importKey('jwk', PUB, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']).then(function (k) {
      return crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, k, bytes(m[2]), new TextEncoder().encode(m[1]));
    }).then(function (good) {
      if (!good) return { ok: false, why: 'sign' };
      if (p.e && p.e < today()) return { ok: false, why: 'old', p: p };
      return { ok: true, p: p };
    }).catch(function () { return { ok: false, why: 'sign' }; });
  }

  /* switch the page to what a good key allows (or back to normal) */
  function apply(p) {
    var d = document.documentElement, f = p ? String(p.f || '').split('').filter(function (x) { return FLAGS[x]; }) : [];
    Object.keys(FLAGS).forEach(function (x) { d.classList.toggle('lic-' + x, f.indexOf(x) >= 0); });
    try { if (f.length) localStorage.setItem('ns-lic', JSON.stringify({ f: f, e: p.e || '', bn: p.bn || '' })); else localStorage.removeItem('ns-lic'); } catch (e) {}
    if (f.indexOf('s') >= 0) [].forEach.call(document.querySelectorAll('[data-sponsor], .sponsor-slot'), function (x) { x.innerHTML = ''; });
    brand(f.indexOf('b') >= 0 ? (p.bn || '') : '');
  }
  function brand(name) {
    [].forEach.call(document.querySelectorAll('.lic-bn'), function (x) { x.remove(); });
    if (!name) return;
    var put = function (logo) {
      [].forEach.call(document.querySelectorAll('header.hd .brand'), function (b) {
        var s = document.createElement('span'); s.className = 'lic-bn'; s.setAttribute('aria-label', name);
        s.innerHTML = (logo ? '<img src="' + NS.esc(logo) + '" alt="">' : '') + '<b>' + NS.esc(name) + '</b>';
        b.appendChild(s);
      });
    };
    store().then(function () { return NSStore.list('biz'); }).then(function (l) {
      var k = String(name).trim().toLowerCase(), hit = (l || []).filter(function (b) { return String(b.name || '').trim().toLowerCase() === k; })[0];
      put(hit && hit.logo || '');
    }).catch(function () { put(''); });
  }

  function load() {
    return Promise.all([id(), NSStore.meta('nskey')]).then(function (x) {
      var k = x[1] && x[1].key; if (!k) { apply(null); return { id: x[0] }; }
      return check(k, x[0]).then(function (r) { apply(r.ok ? r.p : null); return { id: x[0], key: k, res: r }; });
    });
  }
  function activate(key) {
    return id().then(function (me) { return check(key, me).then(function (r) {
      if (!r.ok) return r;
      return NSStore.meta('nskey', { key: String(key).replace(/\s+/g, ''), at: new Date().toISOString() }).then(function () { apply(r.p); return r; });
    }); });
  }
  function remove() { return NSStore.meta('nskey', null).then(function () { apply(null); }); }

  NS.nskey = { id: id, check: check, load: load, activate: activate, remove: remove, flags: function () {
    return ['s', 'u', 'b'].filter(function (x) { return document.documentElement.classList.contains('lic-' + x); });
  } };
  var go = function () { load().catch(function () {}); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
