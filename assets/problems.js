/* Problems on this device (owner 12 Dec 2026, like NSBudget's src/core/problems.ts): every error NSBiz meets on this device is kept here,
   grouped, so the person can see it and send it to Nivesh Sahayak. Nothing leaves the device without a tap on Send.
   Caught: script errors, unhandled promise failures, our own /assets files that did not load (also the ones the head's GUARD saw before
   this file ran: window.__nsLF), failed data home commands (store.js 'ns-store-fail'; a login or "no right" answer is expected, not kept)
   and a screen that stayed frozen (a long task over 10 s).
   Kept for each: kind, message (cut to 300 letters; GSTIN, PAN, phone, email, amounts and long numbers taken out), file and line, site,
   page path (no query), screen (only the first word of the # part), NSBiz version, browser + OS, times. Never field values or records.
   Grouped by kind + message + file:line + site: count, first and last time. Every group is kept (owner: no cap).
   Stored in the data home as meta 'problems' {groups, told, tell}; when the data home cannot be reached (or a login blocks it) the
   problems wait in localStorage 'ns-problems-wait' and move in later.
   A NEW group brings a small note at most once a day ("NSBiz hit a problem. Send it to us?"), never over an open screen or box.
   Each group keeps the NSBiz version (NS_CFG.v, the newest What's new date) of its first and last time. A published list of fixed
   problems, /problems-fixed.json (sites/_common/static, served by every site) = [{ "sig": "<signature>", "fixed": "YYYY-MM-DD", "note": "..." }],
   marks groups green "Fixed in the <date> update" (they stop counting for the note); a group not seen since NSBiz was updated is grey; either
   turns red again "Came back after the fix" when it happens on a newer version. Fixed and grey groups go by themselves after 30 days;
   open ones never. The signature of a line from a sent report: NSProblems.sigFromLine(line) (node: require('./engine/problems.js')).
   The pure part (NSProblems.clean/noise/sig/merge/state/prune/text) runs in node too: scripts/test_problems.js. */
(function (root) {
  'use strict';
  var WA = '918054009300', MAIL = 'loveraimfd@gmail.com';

  /* ---------- the pure part ---------- */
  var NOISE = [/^script error\.?$/i, /resizeobserver loop/i, /chrome-extension|moz-extension|safari-(web-)?extension|extension:\/\//i,
    /aborterror|the (operation|user) (was )?abort|signal is aborted|request (was )?cancel+ed|^cancel+ed$/i,
    /failed to fetch|networkerror|network request failed|load failed|the internet connection|err_internet_disconnected|err_network_changed|net::err_/i,
    /err_blocked_by_client|adsbygoogle|googlesyndication|doubleclick|pagead|cloudflareinsights/i, /^undefined$|^null$|^\[object (event|object)\]$/i];
  /* a file outside NSBiz (an ad, a browser add-on, a page script of someone else) is not NSBiz's own problem */
  function ownFile(f) {
    if (!f) return true;
    if (/^(chrome|moz|safari-web)-extension:/i.test(f)) return false;
    try { var h = new URL(f, 'https://x.niveshsahayak.in/').hostname; return /(^|\.)niveshsahayak\.in$|^localhost$|^127\.0\.0\.1$/.test(h); } catch (e) { return false; }
  }
  function noise(r) {
    var m = String(r && r.msg || '').trim();
    if (!m) return true;
    if (r.file && !ownFile(r.file)) return true;
    if (/^script error\.?$/i.test(m) && !r.file) return true;
    return NOISE.some(function (re) { return re.test(m); });
  }
  /* no business data in a message: names in double quotes, GSTIN, PAN, emails, phones, amounts, long numbers */
  function clean(s) {
    return String(s == null ? '' : s).replace(/\s+/g, ' ').trim()
      .replace(/"[^"]{1,200}"/g, '"…"')
      .replace(/\b\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]\b/gi, '[GSTIN]')
      .replace(/\b[A-Z]{5}\d{4}[A-Z]\b/gi, '[PAN]')
      .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[email]')
      .replace(/(\+?91[\s-]?)?\b[6-9]\d{9}\b/g, '[phone]')
      .replace(/(₹|rs\.?|inr)\s?[\d,]+(\.\d+)?/gi, '[amount]')
      .replace(/\b\d{1,3}(,\d{2,3})+(\.\d+)?\b/g, '[amount]')
      .replace(/\b\d+\.\d{2}\b/g, '[amount]')
      .replace(/\d{5,}/g, '…')
      .slice(0, 300);
  }
  function fileOf(f) {   /* only the path of our own file, no address, no query */
    if (!f) return '';
    try { var u = new URL(f, 'https://x.niveshsahayak.in/'); return u.pathname.slice(0, 120); } catch (e) { return String(f).split('?')[0].slice(0, 120); }
  }
  function sig(r) { return [r.kind, r.msg, (r.file || '') + ':' + (r.line || 0), r.site].join('|'); }
  /* add problems to the grouped list; returns { groups, added: [new group signatures] } */
  function merge(groups, recs) {
    groups = (groups || []).slice(); var by = {}, added = [];
    groups.forEach(function (g, i) { by[g.sig] = i; });
    (recs || []).forEach(function (r) {
      if (!r || noise(r)) return;
      var k = r.sig || sig(r), i = by[k], n = r.n || 1, first = r.first || r.at, last = r.last || r.at;
      if (i == null) {
        by[k] = groups.length; added.push(k);
        groups.push({ sig: k, kind: r.kind, msg: r.msg, file: r.file || '', line: r.line || 0, site: r.site, path: r.path || '', screen: r.screen || '', ua: r.ua || '', n: n, first: first, last: last,
          vFirst: r.vFirst || r.v || '', vLast: r.vLast || r.v || '', back: !!r.back });
      } else {
        var g = groups[i] = Object.assign({}, groups[i]), rv = r.vLast || r.v || '';
        g.n += n; if (first < g.first) { g.first = first; if (r.vFirst || r.v) g.vFirst = r.vFirst || r.v; }
        /* seen again on a newer NSBiz than the last time: it had gone quiet after an update (or a fix) and came back */
        if (rv && g.vLast && rv > g.vLast) g.back = true;
        if (r.back) g.back = true;
        if (last > g.last) { g.last = last; g.path = r.path || g.path; g.screen = r.screen || g.screen; g.ua = r.ua || g.ua; }
        if (rv && rv > (g.vLast || '')) g.vLast = rv;
      }
    });
    return { groups: groups, added: added };
  }
  /* the state of a group: 'fixed' (in the published fixed list and not seen on a newer NSBiz), 'quiet' (not seen since NSBiz was
     updated), 'back' (seen again after a fix or a quiet spell), else 'open'. fixed = { sig: { fixed: 'YYYY-MM-DD', note } }, cur = this NSBiz's version */
  function state(g, fixed, cur) {
    var f = fixed && fixed[g.sig];
    if (f && f.fixed) return (g.vLast && g.vLast > f.fixed) ? 'back' : 'fixed';
    if (cur && g.vLast && g.vLast < cur) return 'quiet';
    return g.back ? 'back' : 'open';
  }
  /* fixed and quiet groups go by themselves after 30 days without coming back; open ones are never removed */
  function prune(groups, fixed, cur, now) {
    var cut = new Date((now ? new Date(now) : new Date()).getTime() - 30 * 86400000).toISOString();
    return (groups || []).filter(function (g) { var s = state(g, fixed, cur); return !(s === 'fixed' || s === 'quiet') || g.last >= cut; });
  }
  /* the open groups (these count for the note) */
  function open(groups, fixed, cur) { return (groups || []).filter(function (g) { var s = state(g, fixed, cur); return s === 'open' || s === 'back'; }); }
  /* the signature of a line of a sent report (for problems-fixed.json): "<time> [site screen] kind: message (file:line) ..." */
  function sigFromLine(l) {
    var m = String(l || '').match(/\[(\S+)[^\]]*\] (\w+): (.*?)(?: \(([^()]*):(\d+)\))?(?: v\S+)?(?: · .*)?$/);
    return m ? sig({ kind: m[2], msg: m[3], file: m[4] || '', line: +(m[5] || 0), site: m[1] }) : '';
  }
  function newestFirst(groups) { return (groups || []).slice().sort(function (a, b) { return a.last < b.last ? 1 : a.last > b.last ? -1 : 0; }); }
  function when(t) { return String(t || '').slice(0, 16).replace('T', ' '); }
  function line(g) {
    return when(g.last) + (g.n > 1 ? ' (x' + g.n + ', first ' + when(g.first) + ')' : '') + ' [' + g.site + (g.screen ? ' ' + g.screen : g.path && g.path !== '/' ? ' ' + g.path : '') + '] ' +
      g.kind + ': ' + g.msg + (g.file ? ' (' + g.file + ':' + (g.line || 0) + ')' : '') + (g.vLast ? ' v' + g.vLast : '') + (g.ua ? ' · ' + g.ua : '');
  }
  function text(groups, max) {
    var l = newestFirst(groups).slice(0, max || 15);
    return ['Hello, NSBiz had a problem on my device. Here is its problem list (no business data):', ''].concat(l.map(line)).join('\n');
  }
  var P = { clean: clean, noise: noise, sig: sig, merge: merge, state: state, prune: prune, open: open, sigFromLine: sigFromLine, text: text, line: line, newestFirst: newestFirst, ownFile: ownFile, fileOf: fileOf,
    waLink: function (t) { return 'https://wa.me/' + WA + '?text=' + encodeURIComponent(t); },
    mailLink: function (t) { return 'mailto:' + MAIL + '?subject=' + encodeURIComponent('NSBiz problem report') + '&body=' + encodeURIComponent(t); } };
  if (typeof module !== 'undefined' && module.exports) module.exports = P;
  root.NSProblems = P;
  if (typeof document === 'undefined' || !root.NS) return;

  /* ---------- in the page ---------- */
  var NS = root.NS, H = document.documentElement, TOP = root.self === root.top, cfg = root.NS_CFG || {};
  var KEY = 'problems', WAIT = 'ns-problems-wait', pending = [], timer = 0, busy = false;
  function t(k) { return NS.t('prb.' + k); }
  function osName() { var u = navigator.userAgent; return /Android/.test(u) ? 'Android' : /iPhone|iPad|iPod/.test(u) ? 'iOS' : /Windows/.test(u) ? 'Windows' : /Mac OS X/.test(u) ? 'macOS' : /CrOS/.test(u) ? 'ChromeOS' : /Linux/.test(u) ? 'Linux' : 'other'; }
  function ua() { var b = ''; try { b = NS.browserName ? NS.browserName() : ''; } catch (e) {} var m = navigator.userAgent.match(/(Chrome|Firefox|Version)\/(\d+)/); return (b || 'Browser') + (m ? ' ' + m[2] : '') + ' / ' + osName(); }
  function site() { var s = String(cfg.host || location.hostname).split('.')[0]; return cfg.inApp ? 'app/' + cfg.inApp : s; }
  function note(kind, msg, file, ln) {
    var r = { kind: kind, msg: clean(msg), file: fileOf(file), line: ln || 0, site: site(), path: location.pathname, screen: (location.hash || '').split(/[\/?&=]/)[0].slice(0, 20),
      v: cfg.v || '', ua: ua(), at: new Date().toISOString() };
    if (noise({ msg: msg, file: file })) return;
    pending.push(r); clearTimeout(timer); timer = setTimeout(flush, 1500);
  }
  P.note = note;
  function waitGet() { try { return JSON.parse(localStorage.getItem(WAIT) || '[]'); } catch (e) { return []; } }
  function waitPut(g) { try { if (g && g.length) localStorage.setItem(WAIT, JSON.stringify(g)); else localStorage.removeItem(WAIT); } catch (e) {} }
  function home() { return root.NSStore && NSStore.mode && NSStore.mode() === 'vault' ? NSStore : null; }
  /* everything noted so far (and anything waiting in this browser) goes into the data home's list */
  function flush() {
    if (busy) { clearTimeout(timer); timer = setTimeout(flush, 800); return; }
    var recs = pending.splice(0), wait = waitGet();
    if (!recs.length && !wait.length) return;
    var st = home();
    if (!st) { waitPut(merge(wait, recs).groups); return; }
    busy = true;
    Promise.all([st.meta(KEY), fixedList()]).then(function (x) {
      var cur = x[0] || {}, fx = x[1], v = cfg.v || '';
      var m = merge(merge(cur.groups, wait).groups, recs), was = {};
      open(cur.groups, fx, v).forEach(function (g) { was[g.sig] = 1; });
      var fresh = open(m.groups, fx, v).filter(function (g) { return !was[g.sig]; });   /* a new group, or one that came back after a fix or an update */
      var val = Object.assign({}, cur, { groups: prune(m.groups, fx, v) });
      return st.meta(KEY, val).then(function () { waitPut([]); if (fresh.length) nudge(val); document.dispatchEvent(new CustomEvent('ns-problems')); });
    }).catch(function () { waitPut(merge(wait, recs).groups); }).then(function () { busy = false; });
  }
  /* the published list of problems fixed in an update (/problems-fixed.json, kept in this browser for when it is offline) */
  var FIXED = null, FKEY = 'ns-problems-fixed';
  function fixedList() {
    if (FIXED) return Promise.resolve(FIXED);
    var keep = {}; try { keep = JSON.parse(localStorage.getItem(FKEY) || '{}'); } catch (e) {}
    return fetch('/problems-fixed.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (l) {
      var m = {}; (Array.isArray(l) ? l : []).forEach(function (x) { if (x && x.sig) m[x.sig] = { fixed: x.fixed, note: x.note || '' }; });
      try { localStorage.setItem(FKEY, JSON.stringify(m)); } catch (e) {}
      return (FIXED = m);
    }, function () { return (FIXED = keep); });
  }
  P.fixedList = fixedList;
  function load() {
    var st = home(), wait = waitGet();
    if (!st) return Promise.resolve({ groups: wait, local: true });
    return st.meta(KEY).then(function (cur) { cur = cur || {}; return Object.assign({}, cur, { groups: merge(cur.groups, wait).groups }); }, function () { return { groups: wait, local: true }; });
  }
  function save(val) { var st = home(); if (!st) { waitPut(val.groups); return Promise.resolve(); } return st.meta(KEY, val).then(function () { waitPut([]); }); }
  P.load = load; P.flush = flush;
  P.clear = function () { return load().then(function (v) { return save(Object.assign({}, v, { groups: [] })); }).then(function () { waitPut([]); document.dispatchEvent(new CustomEvent('ns-problems')); }); };
  P.setTell = function (on) { return load().then(function (v) { return save(Object.assign({}, v, { tell: !!on })); }); };

  /* ---------- the note: at most once a day, only for a new group, never over an open screen or box (entry screens, the login box) ---------- */
  var NOTE_KEY = 'ns-problems-told';
  function nudge(val) {
    if (!TOP || val.tell === false) return;
    var told = val.told || ''; try { told = told > (localStorage.getItem(NOTE_KEY) || '') ? told : localStorage.getItem(NOTE_KEY) || ''; } catch (e) {}
    if (told && Date.now() - Date.parse(told) < 20 * 3600 * 1000) return;
    var tries = 0;
    (function show() {
      if (document.querySelector('dialog[open], #np-note') || H.classList.contains('vs-on')) { if (++tries < 40) setTimeout(show, 15000); return; }
      var n = NS.el('div', { id: 'np-note', 'class': 'np-note', role: 'status' });
      n.innerHTML = '<span>' + NS.esc(t('nudge')) + '</span><button type="button" class="btn sm primary" data-np-send>' + NS.esc(t('send')) + '</button><button type="button" class="btn sm" data-np-later>' + NS.esc(t('later')) + '</button>';
      document.body.appendChild(n);
      var done = function () { var now = new Date().toISOString(); try { localStorage.setItem(NOTE_KEY, now); } catch (e) {} load().then(function (v) { return save(Object.assign({}, v, { told: now })); }).catch(function () {}); n.remove(); };
      n.querySelector('[data-np-later]').addEventListener('click', done);
      n.querySelector('[data-np-send]').addEventListener('click', function () { done(); load().then(function (v) { sendBox(v.groups); }); });
    })();
  }
  P.nudge = nudge;

  /* ---------- Send to us: WhatsApp, email or the Report it form, the list shown first; nothing goes without a tap ---------- */
  function sendBox(groups) {
    var txt = text(groups);
    var d = NS.el('dialog', { 'class': 'b2-dlg np-send', 'aria-labelledby': 'np-h' });
    d.innerHTML = '<div class="dlg-h"><h2 id="np-h">' + NS.esc(t('sendh')) + '</h2><button type="button" class="btn sm" data-np-x>' + NS.esc(NS.t('close')) + '</button></div>' +
      '<div class="dlg-b"><p class="hint">' + NS.esc(t('sendp')) + '</p><textarea rows="8" readonly spellcheck="false" aria-label="' + NS.esc(t('title')) + '"></textarea>' +
      '<p class="row"><a class="btn primary" data-np-wa target="_blank" rel="noopener">' + NS.esc(t('wa')) + '</a><a class="btn" data-np-mail>' + NS.esc(t('mail')) + '</a>' +
      '<button type="button" class="btn" data-np-form>' + NS.esc(t('form')) + '</button><button type="button" class="btn" data-np-copy>' + NS.esc(t('copy')) + '</button></p></div>';
    document.body.appendChild(d);
    d.querySelector('textarea').value = txt;
    d.querySelector('[data-np-wa]').href = P.waLink(txt);
    d.querySelector('[data-np-mail]').href = P.mailLink(txt);
    d.addEventListener('close', function () { d.remove(); });
    d.addEventListener('click', function (e) {
      if (e.target.closest('[data-np-x]')) d.close();
      else if (e.target.closest('[data-np-copy]')) copy(txt);
      else if (e.target.closest('[data-np-form]')) {
        d.close();
        var b = NS.el('button', { type: 'button', 'data-tell-open': '', hidden: '' }); document.body.appendChild(b); b.click(); b.remove();
        setTimeout(function () { var ta = document.querySelector('#ns-tell textarea'); if (ta && !ta.value) { ta.value = txt.slice(0, 1900); ta.dispatchEvent(new Event('input', { bubbles: true })); } }, 60);
      }
    });
    d.showModal();
    return d;
  }
  function copy(txt) { (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { NS.toast(t('copied')); }, function () { NS.toast(t('copyno'), 'bad'); }); }
  P.sendBox = sendBox; P.copy = copy;

  /* ---------- what is caught ---------- */
  root.addEventListener('error', function (e) {
    var el = e.target;
    if (el && el !== root && (el.tagName === 'SCRIPT' || el.tagName === 'LINK')) {   /* a file of ours that did not load */
      var u = el.src || el.href || '';
      if (u.indexOf('//' + location.host + '/assets/') > -1) note('load', 'Could not load ' + fileOf(u), u, 0);
      return;
    }
    if (!e.message && !e.error) return;
    note('error', e.message || String(e.error), e.filename, e.lineno);
  }, true);
  root.addEventListener('unhandledrejection', function (e) {
    var r = e.reason, m = r && r.message ? r.message : String(r), f = '', ln = 0;
    if (/^NSAUTH: (login|this browser|no right)/.test(m)) return;   /* logins: expected answers, the login box handles them */
    var st = r && r.stack && String(r.stack).match(/(https?:\/\/[^\s)]+?):(\d+):\d+/); if (st) { f = st[1]; ln = +st[2]; }
    note('promise', m, f, ln);
  });
  (root.__nsLF || []).forEach(function (u) { note('load', 'Could not load ' + fileOf(u), u, 0); });   /* seen by the head's GUARD before this file ran */
  document.addEventListener('ns-store-fail', function (e) { var d = e.detail || {}; note('data', (d.op || '') + ': ' + (d.msg || ''), '', 0); });
  try {
    if (root.PerformanceObserver && PerformanceObserver.supportedEntryTypes && PerformanceObserver.supportedEntryTypes.indexOf('longtask') > -1)
      new PerformanceObserver(function (l) { l.getEntries().forEach(function (x) { if (x.duration > 10000) note('frozen', 'The screen did not answer for ' + Math.round(x.duration / 1000) + ' s', '', 0); }); }).observe({ type: 'longtask', buffered: true });
  } catch (e) {}
  /* problems that waited in this browser move into the data home once it answers */
  function later() { if (waitGet().length && home()) flush(); }
  document.addEventListener('ns-data', later);
  if (document.readyState === 'complete') setTimeout(later, 3000); else root.addEventListener('load', function () { setTimeout(later, 3000); });
})(typeof window !== 'undefined' ? window : globalThis);
