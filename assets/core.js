/* NS core: shared helpers for every Nivesh Sahayak document site. */
(function () {
  'use strict';
  var NS = window.NS = window.NS || {};
  NS.startQuery = location.search;   /* the page's address as it opened (makers clear ?open=… right after reading it) */

  /* ---------- small DOM helpers ---------- */
  NS.$ = function (s, r) { return (r || document).querySelector(s); };
  NS.$$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  NS.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  NS.el = function (tag, attrs, html) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { if (attrs[k] != null) e.setAttribute(k, attrs[k]); });
    if (html != null) e.innerHTML = html;
    return e;
  };

  /* ---------- India: states with GST codes ---------- */
  NS.STATES = [
    ['01', 'Jammu and Kashmir'], ['02', 'Himachal Pradesh'], ['03', 'Punjab'], ['04', 'Chandigarh'], ['05', 'Uttarakhand'],
    ['06', 'Haryana'], ['07', 'Delhi'], ['08', 'Rajasthan'], ['09', 'Uttar Pradesh'], ['10', 'Bihar'], ['11', 'Sikkim'],
    ['12', 'Arunachal Pradesh'], ['13', 'Nagaland'], ['14', 'Manipur'], ['15', 'Mizoram'], ['16', 'Tripura'], ['17', 'Meghalaya'],
    ['18', 'Assam'], ['19', 'West Bengal'], ['20', 'Jharkhand'], ['21', 'Odisha'], ['22', 'Chhattisgarh'], ['23', 'Madhya Pradesh'],
    ['24', 'Gujarat'], ['26', 'Dadra and Nagar Haveli and Daman and Diu'], ['27', 'Maharashtra'], ['29', 'Karnataka'], ['30', 'Goa'],
    ['31', 'Lakshadweep'], ['32', 'Kerala'], ['33', 'Tamil Nadu'], ['34', 'Puducherry'], ['35', 'Andaman and Nicobar Islands'],
    ['36', 'Telangana'], ['37', 'Andhra Pradesh'], ['38', 'Ladakh'], ['97', 'Other Territory'], ['96', 'Outside India (export)']
  ];
  NS.stateName = function (code) { var s = NS.STATES.filter(function (x) { return x[0] === code; })[0]; return s ? s[1] : ''; };
  /* the state's name in the screen language (pickers and messages); printed documents keep NS.stateName, in English (round C) */
  NS.stateLoc = function (code) { var k = 'st.' + code, v = NS.t ? NS.t(k) : k; return v && v !== k ? v : NS.stateName(code); };

  /* GSTIN: 15 characters, last one is a check character (mod 36) */
  NS.gstinCheck = function (g) {
    g = String(g || '').toUpperCase().replace(/\s/g, '');
    if (!g) return { ok: true, empty: true };
    if (!/^[0-9]{2}[A-Z0-9]{10}[0-9A-Z]Z[0-9A-Z]$/.test(g) && !/^[0-9]{2}[A-Z0-9]{13}$/.test(g)) return { ok: false, msg: NS.t('gst.len') };
    var C = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', sum = 0;
    for (var i = 0; i < 14; i++) {
      var v = C.indexOf(g[i]) * (i % 2 ? 2 : 1);
      sum += Math.floor(v / 36) + (v % 36);
    }
    var chk = C[(36 - (sum % 36)) % 36];
    if (chk !== g[14]) return { ok: false, msg: NS.t('gst.chk') };
    var st = g.slice(0, 2);
    return { ok: true, state: NS.stateName(st) ? st : '', pan: g.slice(2, 12) };
  };

  /* A business saved without a GSTIN (for example one brought in from other software, which gives no GSTIN of its own): the return
     screens ask for it right where it is needed, save it on the business and draw again (owner, 2 Dec 2026). host: an element to fill,
     biz: the saved business record (or null), done(): called after saving. */
  NS.gstinAsk = function (host, biz, done) {
    if (!host) return;
    if (!biz || !biz.id || String(biz.gstin || '').trim()) { host.hidden = true; host.innerHTML = ''; return; }
    if (host.getAttribute('data-for') === biz.id && !host.hidden) return;
    host.setAttribute('data-for', biz.id); host.hidden = false; host.className = 'gst-ask';
    host.innerHTML = '<p><b>' + NS.esc(NS.t('gs.ng_h', { b: biz.name || '' })) + '</b> ' + NS.esc(NS.t('gs.ng_p')) + '</p>' +
      '<div class="row"><label class="sr" for="gst-ask-in">GSTIN</label><input id="gst-ask-in" maxlength="15" autocomplete="off" spellcheck="false" placeholder="03ABCDE1234F1Z5">' +
      '<button type="button" class="btn primary" data-gst-ask>' + NS.esc(NS.t('gs.ng_save')) + '</button></div><p class="gst-ask-msg" role="alert"></p>';
    var inp = host.querySelector('input'), msg = host.querySelector('.gst-ask-msg');
    function go() {
      var g = String(inp.value || '').toUpperCase().replace(/\s/g, ''), c = NS.gstinCheck(g);
      if (!g || !c.ok) { msg.textContent = g ? c.msg || NS.t('gs.ng_bad') : NS.t('gs.ng_bad'); inp.focus(); return; }
      var rec = Object.assign({}, biz, { gstin: g }); if (!rec.state && c.state) rec.state = c.state;
      NSStore.put('biz', rec).then(function () { host.hidden = true; NS.toast(NS.t('gs.ng_ok', { b: biz.name || '' })); if (done) done(); },
        function (e) { msg.textContent = String(e && e.message || e); });
    }
    host.querySelector('[data-gst-ask]').addEventListener('click', go);
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); go(); } });
  };

  /* ---------- numbers and money ---------- */
  NS.num = function (v) { var n = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(n) ? n : 0; };
  NS.r2 = function (n) { if (typeof n !== 'number') n = NS.num(n); return Math.round((+n + Number.EPSILON) * 100) / 100; };   /* audit 3 Dec: a rate saved as text ('4999.75') was glued to EPSILON as text and showed NaN / 0.00 */
  NS.money = function (n, sym) { var v = NS.r2(n); return (v < 0 ? '-' : '') + (sym === false ? '' : '₹') + Math.abs(v).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };   /* -₹1,500.00, never ₹-1,500.00 (round C) */
  NS.qty = function (n) { return (Math.round((NS.num(n) + Number.EPSILON) * 1000) / 1000).toLocaleString('en-IN', { maximumFractionDigits: 3 }); };

  var ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  var TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  function two(n) { return n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ONES[n % 10] : ''); }
  function three(n) { return (n >= 100 ? ONES[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' ' : '') : '') + (n % 100 ? two(n % 100) : ''); }
  function indian(n) {
    if (n === 0) return 'Zero';
    var parts = [], crore = Math.floor(n / 1e7); n %= 1e7;
    if (crore) parts.push((crore > 999 ? indian(crore) : three(crore)) + ' Crore');
    var lakh = Math.floor(n / 1e5); n %= 1e5; if (lakh) parts.push(two(lakh) + ' Lakh');
    var th = Math.floor(n / 1000); n %= 1000; if (th) parts.push(two(th) + ' Thousand');
    if (n) parts.push(three(n));
    return parts.join(' ');
  }
  NS.inWords = function (amount) {
    amount = NS.r2(Math.abs(amount));
    var rs = Math.floor(amount), p = Math.round((amount - rs) * 100);
    return 'Rupees ' + indian(rs) + (p ? ' and ' + two(p) + ' Paise' : '') + ' Only';
  };

  NS.today = function () { var d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
  NS.fmtDate = function (iso) {
    if (!iso) return '';
    var p = iso.split('-'); if (p.length !== 3) return iso;
    return p[2] + '-' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+p[1] - 1] + '-' + p[0];
  };
  /* Indian financial year of a date, e.g. "2026-27" */
  NS.fy = function (iso) {
    var d = iso ? new Date(iso + 'T00:00:00') : new Date(), y = d.getFullYear();
    var start = d.getMonth() >= 3 ? y : y - 1;
    return start + '-' + String(start + 1).slice(2);
  };

  /* ---------- one working period for every report (ERP review R-3 / C-5, like Tally's Alt+F2) ----------
     NS.period() = { from, to } kept in localStorage 'ns-period' (copied to the data home prefs like other tool settings, so the
     App, the stock and profit-loss screens and every device follow it); default = this financial year to today.
     NS.periodSet(from, to) saves it and fires 'ns-period'. NS.periodPresets(today) = the one list of presets every report offers. */
  NS.periodPresets = function (today) {
    today = today || NS.today();
    var y = +today.slice(0, 4), m = +today.slice(5, 7), fs = NS.fy(today).slice(0, 4) + '-04-01', fy = +fs.slice(0, 4);
    var last = function (yy, mm) { return yy + '-' + String(mm).padStart(2, '0') + '-' + String(new Date(yy, mm, 0).getDate()).padStart(2, '0'); };
    var ly = m === 1 ? y - 1 : y, lm = m === 1 ? 12 : m - 1, qs = m >= 10 ? 10 : m >= 7 ? 7 : m >= 4 ? 4 : 1, lqy = qs === 1 ? y - 1 : y, lqs = qs === 1 ? 10 : qs - 3;
    return { today: [today, today], month: [today.slice(0, 8) + '01', today], lmonth: [ly + '-' + String(lm).padStart(2, '0') + '-01', last(ly, lm)],
      quarter: [y + '-' + String(qs).padStart(2, '0') + '-01', today], lquarter: [lqy + '-' + String(lqs).padStart(2, '0') + '-01', last(lqy, lqs + 2)],
      fy: [fs, today], lfy: [(fy - 1) + '-04-01', fy + '-03-31'] };
  };
  NS.period = function () {
    var p = null; try { p = JSON.parse(localStorage.getItem('ns-period') || 'null'); } catch (e) {}
    var to = p && /^\d{4}-\d{2}-\d{2}$/.test(p.to || '') ? p.to : NS.today(), from = p && /^\d{4}-\d{2}-\d{2}$/.test(p.from || '') ? p.from : NS.fy(to).slice(0, 4) + '-04-01';
    /* a preset follows the calendar: "This month" saved last week still means this month today */
    if (p && p.pre && p.pre !== 'custom') { var q = NS.periodPresets()[p.pre]; if (q) { from = q[0]; to = q[1]; } }
    return { from: from, to: to, pre: p && p.pre || '' };
  };
  NS.periodSet = function (from, to, pre) {
    var o = NS.period(); from = from || o.from; to = to || o.to;
    if (from > to) { var x = from; from = to; to = x; }
    if (pre === undefined) { var P = NS.periodPresets(); pre = ['fy', 'quarter', 'month', 'today', 'lfy', 'lquarter', 'lmonth'].filter(function (k) { return P[k][0] === from && P[k][1] === to; })[0] || 'custom'; }
    try { localStorage.setItem('ns-period', JSON.stringify({ from: from, to: to, pre: pre })); } catch (e) {}
    try { window.dispatchEvent(new CustomEvent('ns-period', { detail: { from: from, to: to } })); } catch (e) {}
    return [from, to];
  };
  /* the preset that matches a range, or 'custom' */
  NS.periodPre = function (from, to) { var P = NS.periodPresets(); return Object.keys(P).filter(function (k) { return P[k][0] === from && P[k][1] === to; })[0] || 'custom'; };

  /* ---------- toast ---------- */
  NS.toast = function (msg, kind) {
    var t = NS.$('#ns-toast');
    if (!t) { t = NS.el('div', { id: 'ns-toast', role: 'status', 'aria-live': 'polite' }); document.body.appendChild(t); }
    /* over an open form (a modal dialog sits in the top layer) the message must show above it, not hide behind it (round C:
       "Save did nothing"): it goes to the top layer too, as a popover */
    var top = !!document.querySelector('dialog[open]') && !!t.showPopover;
    try { if (top) { t.setAttribute('popover', 'manual'); if (!t.matches(':popover-open')) t.showPopover(); } else if (t.hasAttribute('popover')) t.removeAttribute('popover'); } catch (e) {}
    t.textContent = msg; t.className = 'show' + (kind ? ' ' + kind : '');
    clearTimeout(t._h); t._h = setTimeout(function () { t.className = ''; setTimeout(function () { try { if (!t.className && t.matches(':popover-open')) t.hidePopover(); } catch (e) {} }, 300); }, 3200);
  };

  /* ---------- theme: system / light / dark ---------- */
  function applyTheme(v) {
    var root = document.documentElement;
    if (v === 'light' || v === 'dark') root.setAttribute('data-theme', v); else root.removeAttribute('data-theme');
    NS.$$('[data-theme-btn]').forEach(function (b) {
      b.setAttribute('aria-label', NS.t ? NS.t('theme') : 'Colour theme');
      b.title = NS.t ? NS.t('theme') : 'Colour theme';
    });
  }
  NS.initTheme = function () {
    var v; try { v = localStorage.getItem('ns-theme'); } catch (e) {}
    applyTheme(v);
    /* the button's name follows the language, which arrives after the first paint (round C: "Colour theme" in English) */
    document.addEventListener('ns-lang', function () { var w; try { w = localStorage.getItem('ns-theme'); } catch (e) {} applyTheme(w); });
    NS.$$('[data-theme-btn]').forEach(function (b) {
      b.addEventListener('click', function () {
        var cur; try { cur = localStorage.getItem('ns-theme'); } catch (e) {}
        var dark = cur ? cur === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
        var next = dark ? 'light' : 'dark';
        try { localStorage.setItem('ns-theme', next); } catch (e) {}
        applyTheme(next);
      });
    });
  };

  /* ---------- suggestions from saved masters (never fills by itself) ---------- */
  var dlSeq = 0;
  NS.suggest = function (input, getList, label, onPick) {
    var dl = NS.el('datalist', { id: 'ns-dl-' + (++dlSeq) });
    input.setAttribute('list', dl.id);
    input.setAttribute('autocomplete', 'off');
    input.parentNode.appendChild(dl);
    var cache = [];
    function refresh() {
      return Promise.resolve(getList()).then(function (list) {
        cache = list || [];
        dl.innerHTML = cache.map(function (x) { return '<option value="' + NS.esc(label(x)) + '"></option>'; }).join('');
      });
    }
    input.addEventListener('focus', refresh);
    input.addEventListener('input', function () {
      var v = input.value.trim().toLowerCase();
      if (!v) return;
      var hit = cache.filter(function (x) { return label(x).toLowerCase() === v; })[0];
      if (hit && input._picked !== hit.id) { input._picked = hit.id; onPick(hit); }
    });
    /* a party or item field: a name that is not saved yet can be added from here (NS.quickAdd) */
    var src = String(getList), qa = /["']item["']/.test(src) ? 'item' : /["']party["']/.test(src) && input.id !== 's-name' ? 'party' : '';
    if (qa) input._qa = { kind: qa, known: function (v) { v = String(v || '').trim().toLowerCase(); return !v || cache.some(function (x) { return label(x).toLowerCase() === v; }); },
      done: function (rec) { refresh().then(function () { input.value = label(rec); input._picked = rec.id; onPick(rec); input.dispatchEvent(new Event('change', { bubbles: true })); }); } };
    refresh();
    return { refresh: refresh };
  };

  /* ---------- add a new party or item from inside a voucher (a small box; F2 in the field) ---------- */
  var QA_LIST = { 'dl-party': 'party', 'dl-item': 'item' };
  function qaOf(inp) {
    if (!inp || inp.tagName !== 'INPUT') return null;
    if (inp._qa) return inp._qa;
    var k = QA_LIST[inp.getAttribute('list') || ''] || inp.getAttribute('data-qa'); if (!k) return null;
    return { kind: k, known: function (v) { v = String(v || '').trim().toLowerCase(); var dl = document.getElementById(inp.getAttribute('list') || ''); return !v || !dl || [].some.call(dl.options, function (o) { return o.value.toLowerCase() === v; }); },
      done: function (rec) { var dl = document.getElementById(inp.getAttribute('list') || ''); if (dl) dl.appendChild(NS.el('option', { value: k === 'item' ? rec.desc : rec.name })); document.dispatchEvent(new CustomEvent('ns-qa', { detail: { kind: k, rec: rec, inp: inp } })); inp.value = k === 'item' ? rec.desc : rec.name; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); } };
  }
  function qaChip(inp, q) {
    var c = inp._qaChip, v = inp.value.trim();
    if (!v || q.known(v)) { if (c) c.hidden = true; return; }
    if (!c) {
      c = inp._qaChip = NS.el('div', { 'class': 'qa-new' });
      inp.insertAdjacentElement('afterend', c);
      c.addEventListener('mousedown', function (e) { e.preventDefault(); });
      c.addEventListener('click', function (e) { if (e.target.closest('button')) NS.quickAdd(inp); });
    }
    c.innerHTML = '<span>' + NS.esc(NS.t(q.kind === 'item' ? 'qa.newitem' : 'qa.newparty', { n: v })) + '</span> <button type="button" class="btn sm">' + NS.esc(NS.t(q.kind === 'item' ? 'qa.additem' : 'qa.addparty')) + '</button> <kbd>F2</kbd>';
    c.hidden = false;
  }
  document.addEventListener('focusout', function (e) { var q = qaOf(e.target); if (q) setTimeout(function () { qaChip(e.target, q); }, 150); }, true);
  document.addEventListener('input', function (e) { var q = qaOf(e.target); if (q && e.target._qaChip && !e.target._qaChip.hidden) qaChip(e.target, q); }, true);
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'F2' || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;   /* F2 is free everywhere; Alt+C stays Challan */
    var q = qaOf(document.activeElement); if (!q) return;
    e.preventDefault(); e.stopPropagation(); NS.quickAdd(document.activeElement);
  }, true);
  function qaSide() { var k = (document.querySelector('dialog[open][data-kind]') || { getAttribute: function () { return ''; } }).getAttribute('data-kind'); if (k) return /^(mout|pbill|pret|exp|po)$/.test(k) ? 'supplier' : 'customer'; return /^(purchase|purchase-order|voucher|debit-note|self-invoice)\./i.test(location.host) ? 'supplier' : 'customer'; }
  /* the same box without a voucher behind it (Dashboard shortcuts New party / New item) */
  NS.quickAddNew = function (kind) {
    var it = kind === 'item', i = NS.el('input', { 'data-qa': it ? 'item' : 'party' });
    /* no datalist behind this box: check the name against the saved records instead, and redraw the App after saving */
    return NSStore.list(it ? 'item' : 'party').then(function (L) {
      var have = {}; (L || []).forEach(function (r) { have[String((it ? r.desc : r.name) || '').trim().toLowerCase()] = 1; });
      i._qa = { kind: it ? 'item' : 'party', known: function (v) { return !!have[String(v || '').trim().toLowerCase()]; }, done: function () { if (window.NSApp && NSApp.show) NSApp.show(); } };
      NS.quickAdd(i);
    });
  };
  /* the box itself (sections: Basics, GST and tax, Addresses, Credit and prices, Bank, Opening and more) lives in pmforms.js, loaded when first needed */
  NS.quickAdd = function (inp) {
    var q = qaOf(inp); if (!q) return;
    var go = function () { return window.NSPM.quick(inp, q, qaSide()); };
    if (window.NSPM) return go();
    var L = (window.NS_CFG && NS_CFG.lazy) || {};
    return NS.loadJs(L['pmforms.js'] || '/assets/pmforms.js').then(go, function () { NS.toast('Could not open the form. Check the internet connection and try again.', 'bad'); });
  };


  /* ---------- First / Back / Next / Last, Find by number and List on every document maker (owner 20 Nov: "necessary in
     any voucher"), like the App's own entry screens (vtools.js). o = { mine(d): this kind and business, current(): id on
     screen, open(rec), list(): the Saved list with its search }. Oldest first; drawn again at every save, open and new. ---------- */
  NS.docNav = function (root, o) {
    if (!root || !window.NSStore) return;
    var all = function () { return NSStore.list('doc').then(function (a) { return a.filter(function (d) { return d && d.id && o.mine(d); })
      .sort(function (x, y) { return String(x.date || '').localeCompare(String(y.date || '')) || String(x.no || '').localeCompare(String(y.no || ''), undefined, { numeric: true }) || (x.created || 0) - (y.created || 0); }); }); };
    var bar = root.querySelector('#dn-nav');
    if (!bar) {
      bar = document.createElement('div'); bar.id = 'dn-nav'; bar.className = 'dn-nav'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Saved documents');
      var top = root.querySelector('.tool-top'); if (top && top.parentNode) top.parentNode.insertBefore(bar, top.nextSibling); else root.insertBefore(bar, root.firstChild);
      bar.addEventListener('click', function (e) {
        var b = e.target.closest('[data-dnav]'); if (!b || b.disabled) return;
        var w = b.getAttribute('data-dnav'); if (w === 'list') { bar._o.list(); return; }
        all().then(function (L) {
          var at = L.map(function (d) { return d.id; }).indexOf(bar._o.current()); if (at < 0) at = L.length;
          var i = w === 'first' ? 0 : w === 'last' ? L.length - 1 : w === 'back' ? at - 1 : at + 1;
          if (i >= 0 && i < L.length) bar._o.open(L[i]);
        });
      });
      bar.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' || !e.target.classList.contains('vt-find')) return;
        e.preventDefault(); var v = String(e.target.value || '').trim().toLowerCase(); if (!v) return;
        all().then(function (L) {
          var hit = L.filter(function (d) { return String(d.no || '').toLowerCase() === v; })[0] || L.filter(function (d) { return String(d.no || '').toLowerCase().indexOf(v) >= 0; }).slice(-1)[0];
          if (hit) { e.target.value = ''; bar._o.open(hit); } else NS.toast('Nothing saved with number ' + e.target.value, 'bad');
        });
      });
    }
    bar._o = o; NS.mkNav = o;   /* makerux.js: example, copy last, ready strip */
    all().then(function (L) {
      var at = L.map(function (d) { return d.id; }).indexOf(o.current()), n = L.length, cur = at >= 0;
      bar.hidden = !n;   /* makers-better: First / Back / Next / Find mean nothing until one is saved */
      document.dispatchEvent(new CustomEvent('ns-mknav', { detail: { n: n, at: at } }));
      var btn = function (k, label, title, off) { return '<button type="button" class="btn sm" data-dnav="' + k + '" title="' + NS.esc(title) + '" aria-label="' + NS.esc(title) + '"' + (off ? ' disabled' : '') + '>' + label + '</button>'; };
      var f = bar.querySelector('.vt-find'), typed = f ? f.value : '', had = f && document.activeElement === f;
      var W = function (k, x) { return NS.t('dnv.' + k, x); };   /* phone test 21 Nov: these were English on every language */
      bar.innerHTML = btn('first', '|◀', W('first'), !n || at === 0) + btn('back', '◀', W('back'), !n || at === 0) +
        '<span class="vt-pos soft">' + (cur ? W('pos', { a: at + 1, n: n }) : W('new', { n: n })) + '</span>' +
        btn('next', '▶', W('next'), !cur || at >= n - 1) + btn('last', '▶|', W('last'), !n || at === n - 1) +
        '<input class="vt-find" type="search" placeholder="' + NS.esc(W('find')) + '" aria-label="' + NS.esc(W('findh')) + '" autocomplete="off">' +
        btn('list', NS.esc(W('list')), W('listh'));
      var nf = bar.querySelector('.vt-find'); if (typed) nf.value = typed; if (had) nf.focus();
    }, function () {});
  };

  /* ---------- camera barcode / QR reading for every screen (owner 20 Nov) ----------
     The browser's own BarcodeDetector where it has one (phones, Mac, ChromeOS); otherwise zxing-wasm 3.1.6 (MIT), a copy of which
     is kept in /assets/vendor/ so it works offline (Windows Chrome and the Windows program have no BarcodeDetector).
     NS.codeReader() -> Promise of { read(video) -> Promise of text or '' }. NS.scanCode(title) opens the camera in a box and
     resolves with the first code read ('' when closed). A USB / Bluetooth scanner needs none of this: it types into the box. */
  var ZXJS = '/assets/vendor/zxing-reader-3.1.6.js', ZXWASM = '/assets/vendor/zxing_reader-3.1.6.wasm';
  var FMTS = ['code_128', 'ean_13', 'ean_8', 'upc_a', 'upc_e', 'qr_code', 'code_39', 'itf', 'data_matrix'];
  NS.codeReader = function () {
    if ('BarcodeDetector' in window) {
      return window.BarcodeDetector.getSupportedFormats().then(function (f) {
        var use = f.filter(function (x) { return FMTS.indexOf(x) >= 0; }); if (!use.length) throw new Error('none');
        var det = new window.BarcodeDetector({ formats: use });
        return { read: function (v) { return det.detect(v).then(function (r) { return r && r[0] ? r[0].rawValue : ''; }, function () { return ''; }); } };
      }).catch(function () { return zx(); });
    }
    return zx();
    function zx() {
      return NS.loadJs(ZXJS).then(function () {
        var Z = window.ZXingWASM; if (!Z) throw new Error('load');
        Z.prepareZXingModule({ overrides: { locateFile: function (p, pre) { return /\.wasm$/.test(p) ? ZXWASM : pre + p; } }, fireImmediately: true });
        var cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
        return { read: function (v) {
          if (!v.videoWidth) return Promise.resolve('');
          var w = Math.min(v.videoWidth, 1280), h = Math.round(v.videoHeight * w / v.videoWidth); cv.width = w; cv.height = h; cx.drawImage(v, 0, 0, w, h);
          return Z.readBarcodes(cx.getImageData(0, 0, w, h), { tryHarder: true, maxNumberOfSymbols: 1 }).then(function (r) { return r && r[0] && r[0].isValid ? r[0].text : ''; }, function () { return ''; });
        } };
      });
    }
  };
  NS.scanCode = function (title) {
    return new Promise(function (resolve) {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { NS.toast('This browser cannot use the camera. A USB barcode scanner works: it types into the box.', 'bad'); resolve(''); return; }
      var d = document.createElement('dialog'); d.className = 'b2-dlg ns-scan';
      d.innerHTML = '<h3>' + NS.esc(title || 'Scan a barcode or QR code') + '</h3><div class="ns-scan-v"><video playsinline muted></video><span class="ns-scan-line"></span></div><p class="soft ns-scan-msg">Starting the camera…</p><div class="row" style="display:flex;justify-content:flex-end;gap:8px"><button type="button" class="btn" data-x>Close</button></div>';
      document.body.appendChild(d); d.showModal();
      var v = d.querySelector('video'), msg = d.querySelector('.ns-scan-msg'), stream = null, done = false, timer = 0;
      var end = function (val) { if (done) return; done = true; clearTimeout(timer); try { if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} if (d.open) d.close(); d.remove(); resolve(val || ''); };
      d.querySelector('[data-x]').addEventListener('click', function () { end(''); });
      d.addEventListener('cancel', function (e) { e.preventDefault(); end(''); });
      navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false }).then(function (s) {
        stream = s; v.srcObject = s; return v.play();
      }).then(function () { msg.textContent = 'Hold the code inside the box.'; return NS.codeReader(); }).then(function (R) {
        var loop = function () { if (done) return; R.read(v).then(function (txt) { if (txt) { if (navigator.vibrate) navigator.vibrate(60); end(txt); } else timer = setTimeout(loop, 180); }); };
        loop();
      }).catch(function (e) { msg.textContent = e && e.name === 'NotAllowedError' ? 'Camera permission was refused. Allow the camera for this site and try again.' : 'The camera could not be started on this device.'; });
    });
  };

  /* ---------- receipt printer (thermal, ESC/POS) without the print box (owner 20 Nov) ----------
     The work is in rpcore.js (NSRp), loaded with its libraries (/assets/vendor/, MIT) only when someone prints to the receipt
     printer or opens its settings. Settings are kept per device (localStorage 'ns-rp'). */
  var RPGO = null;
  function rpLoad() {
    var L = (window.NS_CFG && NS_CFG.lazy) || {};
    return NS.loadJs(L['rpcore.js'] || '/assets/rpcore.js').then(function () { return Promise.all(NSRp.LIB.map(function (u) { return NS.loadJs(u); })); }).then(function () { return window.NSRp; });
  }
  function rpOpts() { try { return JSON.parse(localStorage.getItem('ns-rp') || 'null') || {}; } catch (e) { return {}; } }
  NS.rpCan = function () { return 'usb' in navigator || 'serial' in navigator || !!NS.helperUp; };   /* NS.helperUp: Windows printers through the NSBiz Helper program */
  NS.rpReady = function () { var o = rpOpts(); return NS.rpCan() && !!o.dev && o.direct !== false; };   /* Print on a thermal bill goes straight to the printer */
  NS.rpSetup = function (opt) { return rpLoad().then(function (R) { return R.setup(opt); }); };
  NS.rpForget = function () { if (window.NSRp) NSRp.forget(); else try { localStorage.removeItem('ns-rp'); } catch (e) {} };
  /* what: function(encoder, opts) adding the lines (docs.js), or the thermal sheet on screen (kit.js; copied at once, so the screen
     may change while the printer library loads). fallback(): the normal print box, used when the browser cannot reach a printer or
     the printer does not answer. Resolves true when the bill went to the printer. */
  NS.rpPrint = function (what, fallback) {
    fallback = fallback || function () {};
    if (!NS.rpCan()) { NS.toast(NS.t('tpr.nobrowser'), 'bad'); fallback(); return Promise.resolve(false); }
    if (what && what.nodeType) {   /* a still copy of the sheet, out of sight, so its styles still apply */
      var box = document.createElement('div');
      box.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none;z-index:-1;width:' + (what.offsetWidth || 320) + 'px';
      box.setAttribute('aria-hidden', 'true'); box.innerHTML = what.innerHTML; document.body.appendChild(box); what = box;
    }
    var keep = what;
    return rpLoad().then(function (R) {
      var plan = keep && keep.nodeType ? R.fromSheets(keep) : null;
      if (keep && keep.nodeType) keep.remove();
      var go = function () { return plan ? R.printPlans(plan) : R.printWith(keep); };
      if (!R.has()) return R.setup({ thenClose: true }).then(function (ok) { return ok ? go().then(function () { return true; }) : false; });
      return go().then(function () { return true; });
    }).then(function (ok) { if (ok) NS.toast(NS.t('tpr.sent')); return ok; }, function () {
      if (keep && keep.nodeType && keep.parentNode) keep.remove();
      NS.toast(NS.t('tpr.noans2'), 'bad'); fallback(); return false;
    });
  };
  /* "Receipt printer" and "Printer settings" beside every Print button, shown with the thermal paper sizes only. go(): print the bill. */
  NS.rpButtons = function (thermal, go) {
    RPGO = go;
    NS.$$('[data-do="print"]').forEach(function (p) {
      var b = p.parentNode.querySelector('[data-do="rprint"]'), g = p.parentNode.querySelector('[data-do="rpset"]');
      if (!b) {
        b = document.createElement('button'); b.type = 'button'; b.className = p.className.replace(/\bprimary\b/, ''); b.setAttribute('data-do', 'rprint'); b.setAttribute('data-ic', 'print');
        b.setAttribute('data-i18n', 'tpr.btn'); b.textContent = NS.t('tpr.btn'); b.addEventListener('click', function () { if (RPGO) RPGO(); });
        g = document.createElement('button'); g.type = 'button'; g.className = b.className; g.setAttribute('data-do', 'rpset');
        g.setAttribute('data-i18n', 'tpr.set'); g.textContent = NS.t('tpr.set'); g.addEventListener('click', function () { NS.rpSetup(); });
        p.insertAdjacentElement('afterend', b); b.insertAdjacentElement('afterend', g);
        g.setAttribute('data-ic', 'gear');
        if (window.matchMedia && matchMedia('(max-width:600px)').matches && p.closest('.actions')) {   /* makers-better: a phone's bottom bar had 7 buttons, 3 with a printer: settings become a gear */
          g.removeAttribute('data-i18n'); g.setAttribute('data-i18n-label', 'tpr.set'); g.setAttribute('data-i18n-title', 'tpr.set');
          g.setAttribute('aria-label', NS.t('tpr.set')); g.title = NS.t('tpr.set'); g.textContent = ''; g.classList.add('rp-gear');
        }
      }
      b.hidden = !thermal; if (g) g.hidden = !thermal;
    });
  };

  /* ---------- draw a signature with finger, pen or mouse (owner 20 Nov) ----------
     signature_pad 5.1.4 (Szymon Nowak, MIT), a copy in /assets/vendor/ so it works offline. NS.drawSign(title) opens a box and
     resolves with a PNG picture (data URL, transparent, trimmed to the ink) or '' when closed. */
  var SPLIB = '/assets/vendor/signature_pad-5.1.4.min.js';
  function signTrim(cv) {
    var w = cv.width, h = cv.height, d = cv.getContext('2d').getImageData(0, 0, w, h).data, x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return '';
    var p = 6, o = document.createElement('canvas'); x0 = Math.max(0, x0 - p); y0 = Math.max(0, y0 - p); x1 = Math.min(w - 1, x1 + p); y1 = Math.min(h - 1, y1 + p);
    o.width = x1 - x0 + 1; o.height = y1 - y0 + 1; o.getContext('2d').drawImage(cv, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
    return o.toDataURL('image/png');
  }
  NS.drawSign = function (title) {
    return NS.loadJs(SPLIB).then(function () {
      return new Promise(function (resolve) {
        var d = document.createElement('dialog'); d.className = 'b2-dlg ns-sign';
        d.innerHTML = '<h3>' + NS.esc(title || 'Draw your signature') + '</h3><p class="soft">Sign inside the box with your finger, a pen or the mouse.</p><div class="ns-sign-box"><canvas></canvas><span class="ns-sign-ln"></span></div>' +
          '<div class="row" style="display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;margin-top:10px"><button type="button" class="btn" data-k="undo">Undo</button><button type="button" class="btn" data-k="clear">Clear</button><button type="button" class="btn" data-k="x">Cancel</button><button type="button" class="btn primary" data-k="ok">Use this signature</button></div>';
        document.body.appendChild(d); d.showModal();
        var cv = d.querySelector('canvas'), r = Math.max(window.devicePixelRatio || 1, 1), box = d.querySelector('.ns-sign-box');
        cv.width = box.clientWidth * r; cv.height = box.clientHeight * r; cv.getContext('2d').scale(r, r);
        var pad = new window.SignaturePad(cv, { penColor: '#0b2a6f', minWidth: 0.8, maxWidth: 2.6 });
        var end = function (v) { try { pad.off(); } catch (e) {} if (d.open) d.close(); d.remove(); resolve(v || ''); };
        d.addEventListener('cancel', function (e) { e.preventDefault(); end(''); });
        d.addEventListener('click', function (e) {
          var b = e.target.closest('button[data-k]'); if (!b) return; var k = b.getAttribute('data-k');
          if (k === 'x') end('');
          else if (k === 'clear') pad.clear();
          else if (k === 'undo') { var dt = pad.toData(); if (dt.length) { dt.pop(); pad.fromData(dt); } }
          else if (k === 'ok') { if (pad.isEmpty()) { NS.toast('Draw the signature first', 'bad'); return; } end(signTrim(cv)); }
        });
      });
    }, function () { NS.toast('The signature box could not load. Upload a picture of the signature instead.', 'bad'); return ''; });
  };

  /* ---------- inside the App / Windows program (html.embed): software screens, not a website ----------
     Every tool page drops its website parts (heading, intro, guides, FAQ). A maker with a form and a printed sheet (invoice-type
     makers, slips, trade kits: .grid2 with .ed-col/.pv-col; the declarations maker: .dc-grid) shows the form full width and gets
     Preview in its bottom bar: the sheet full screen, Edit (or Esc) back to the form. */
  function appDoc() {
    var H = document.documentElement; if (!H.classList.contains('embed') || H.classList.contains('appdoc')) return;
    /* the first tool the App shows: a bring-your-own-file panel that html.in-app hides (Excel to Tally on tally.) must not be
       the one kept, or the whole screen is empty (owner 17 Dec 2026) */
    var shown = function (sel) { return [].filter.call(document.querySelectorAll(sel), function (x) { return getComputedStyle(x).display !== 'none'; })[0] || null; };
    var tool = shown('#tool.tool') || shown('section.tool') || shown('.tool');
    /* the part of the page that is the tool (makers' .tool, GST-style tools' .gt card, kits' .hub, a #...-tool box): kept; the
       website parts around it are hidden. A page where none is found keeps everything except its heading and guides. */
    var root = tool || document.querySelector('.gt') || document.querySelector('[id$="-tool"]') || document.querySelector('.hub'), main = document.querySelector('main');
    if (root && main) { var k = root; while (k.parentNode && k.parentNode !== main) k = k.parentNode; if (k.parentNode === main) { k.classList.add('appdoc-keep'); H.classList.add('appdoc-cut'); } }
    H.classList.add('appdoc');
    /* a reading page (What's new, help articles, legal pages) has no tool: its text is the screen, so the "hide the website
       parts" rule must not hide it (owner 21 Nov: What's new opened blank) */
    if (!root && main && !main.querySelector('.hero') && main.querySelector(':scope>article.prose, :scope>.prose, :scope>.rd-shell .prose, :scope>.ab-shell .prose')) { H.classList.add('appdoc-page'); return; }
    /* a tool that draws its printed sheet into one box (the price list): Preview shows only that box */
    if (!tool) {
      if (!root) return;
      var look = function () { var sh = root.querySelector('[data-prl-sheet]'); if (sh) { mo.disconnect(); sheetMode(root, sh); } };
      var mo = new MutationObserver(look); mo.observe(root, { childList: true, subtree: true }); look(); setTimeout(function () { mo.disconnect(); }, 15000);
      return;
    }
    var grid = tool.querySelector('.grid2'), dc = tool.querySelector('.dc-grid'); if (!grid && !dc) return;
    H.classList.add('appdoc-pv');
    var bar = tool.querySelector('.actions');
    if (!bar) { bar = document.createElement('div'); bar.className = 'actions appdoc-bar'; tool.appendChild(bar); }
    var pv = document.createElement('button'); pv.type = 'button'; pv.className = 'btn appdoc-pvb'; pv.setAttribute('data-ic', 'eye');
    var save = bar.querySelector('[data-do="save"]'); save ? save.parentNode.insertBefore(pv, save.nextSibling) : bar.insertBefore(pv, bar.firstChild);
    if (dc) {   /* the declaration's own Print button also in the bar */
      var pr = tool.querySelector('[data-dc="print"]');
      if (pr) { var p2 = document.createElement('button'); p2.type = 'button'; p2.className = 'btn primary'; p2.setAttribute('data-ic', 'print'); p2.textContent = pr.textContent; p2.addEventListener('click', function () { pr.click(); }); bar.insertBefore(p2, pv.nextSibling); }
      /* its own bar for phones (decl.js .mk-dcbar) is hidden inside the App, so its Share comes here too (owner 1 Dec 2026: two sets of buttons) */
      var sr = document.createElement('button'); sr.type = 'button'; sr.className = 'btn'; sr.setAttribute('data-ic', 'share'); sr.textContent = NS.t('b.share');
      sr.addEventListener('click', function () { var s0 = tool.querySelector('[data-dc="share"]'); if (s0) s0.click(); });
      document.addEventListener('ns-lang', function () { sr.textContent = NS.t('b.share'); }); bar.appendChild(sr);
    }
    var on = function () { return dc ? dc.classList.contains('pv-on') : tool.getAttribute('data-tab') === 'preview'; };
    var label = function () { pv.textContent = NS.t(on() ? 'tab.edit' : 'tab.preview'); pv.setAttribute('data-ic', on() ? 'edit' : 'eye'); pv.setAttribute('aria-pressed', String(on())); };
    var show = function (p) {
      if (dc) dc.classList.toggle('pv-on', p);
      else { var b = tool.querySelector('[data-tab-btn="' + (p ? 'preview' : 'edit') + '"]'); if (b) b.click(); else tool.setAttribute('data-tab', p ? 'preview' : 'edit'); }
      label(); window.scrollTo(0, 0);
    };
    if (!dc && tool.getAttribute('data-tab') !== 'edit') show(false);
    pv.addEventListener('click', function () { show(!on()); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && on() && !document.querySelector('dialog[open]')) { e.preventDefault(); e.stopImmediatePropagation(); show(false); } }, true);
    document.addEventListener('ns-lang', label); label();
  }
  /* the tool redraws its own box, so the bar sits outside it and Preview is one class on the box: base.css then shows only the
     sheet ([data-prl-sheet]) and the elements that hold it */
  function sheetMode(root, sheet) {
    var H = document.documentElement; H.classList.add('appdoc-pv');
    var bar = document.createElement('div'); bar.className = 'actions appdoc-bar appdoc-keep'; root.parentNode.insertBefore(bar, root.nextSibling);
    var pv = document.createElement('button'); pv.type = 'button'; pv.className = 'btn appdoc-pvb'; bar.appendChild(pv);
    var p2 = document.createElement('button'); p2.type = 'button'; p2.className = 'btn primary'; p2.setAttribute('data-ic', 'print'); p2.textContent = NS.t('b.print');
    p2.addEventListener('click', function () { var pr = root.querySelector('[data-prl-print]'); if (pr) pr.click(); }); bar.appendChild(p2);
    var on = function () { return root.classList.contains('pv-sheet'); };   /* its own class: a plain pv-on rule also hid the declarations sheet */
    var label = function () { pv.textContent = NS.t(on() ? 'tab.edit' : 'tab.preview'); pv.setAttribute('data-ic', on() ? 'edit' : 'eye'); pv.setAttribute('aria-pressed', String(on())); };
    var show = function (p) { root.classList.toggle('pv-sheet', p); label(); window.scrollTo(0, 0); };
    pv.addEventListener('click', function () { show(!on()); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && on() && !document.querySelector('dialog[open]')) { e.preventDefault(); e.stopImmediatePropagation(); show(false); } }, true);
    document.addEventListener('ns-lang', label); label();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(appDoc, 0); }); else setTimeout(appDoc, 0);
  /* a box that takes typed text (Esc first leaves it); tick boxes, radios and buttons do not count (owner 21 Nov: Esc did nothing on Barcode) */
  NS.typingIn = function (x) { return !!x && (x.isContentEditable || x.tagName === 'TEXTAREA' || (x.tagName === 'INPUT' && !/^(checkbox|radio|button|submit|reset|range|file|color|image)$/i.test(x.type))); };
  /* Esc inside the App when this page is shown from its own site (another address than the App, so inapp.js cannot reach the
     App's Back): the first Esc leaves the box being typed in, the next asks the App to go back (owner 20 Nov: Esc did nothing) */
  window.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || window.parent === window || document.querySelector('dialog[open]')) return;
    var same = false; try { same = !!window.parent.document; } catch (er) {} if (same) return;   /* same address: inapp.js does it */
    var t = e.target; if (NS.typingIn(t)) { if (!(t.list && t.value)) t.blur(); return; }   /* a tick box, drop-down or button is not typing: Esc goes back at once */
    e.preventDefault(); try { window.parent.postMessage({ nsEsc: 1 }, '*'); } catch (er) {}
  });

  /* ---------- backup, restore, reminder, auto-save folder ---------- */
  var BACKUP_NAME = 'nivesh-sahayak-backup';
  NS.backupData = function () {
    return NSStore.exportAll().then(function (data) {
      return { app: 'Nivesh Sahayak', kind: 'backup', version: 1, saved: new Date().toISOString(), data: data };
    });
  };
  NS.downloadBackup = function () {
    return NS.backupData().then(function (b) {
      /* every file NSBiz saves for itself ends in .nsbiz (owner, 2 Dec 2026); one business: its short name, e.g. "SRSI backup 2026-12-02.nsbiz" */
      var bl = (b.data && b.data.biz) || [], nm = (bl.length === 1 ? NS.bizShort(bl[0], bl) : 'NSBiz') + ' backup ' + NS.today() + '.nsbiz';
      var blob = new Blob([JSON.stringify(b, null, 1)], { type: 'application/json' });
      var a = NS.el('a', { href: URL.createObjectURL(blob), download: nm });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
      return NSStore.meta('lastBackup', Date.now());
    }).then(function () { NS.toast(NS.t('bk.saved')); hideReminder(); });
  };
  NS.restoreFromFile = function (file) {
    return file.text().then(function (txt) {
      var b = JSON.parse(txt);
      if (!b || b.app !== 'Nivesh Sahayak' || !b.data) throw new Error(NS.t('bk.notours'));
      if (b.part === 'company') return NS.importCompany(b.data, { file: file.name || '' });   /* one business: added beside the others, nothing of theirs replaced */
      return NSStore.importAll(b.data, false, { file: file.name || '' });
    }).then(function (n) { NS.toast(n ? NS.t('bk.restored', { n: n }) : NS.t('bk.nothing')); return n; },
      function (e) { NS.toast(e instanceof SyntaxError ? NS.t('bk.unread') : (e.message || NS.t('bk.unread')), 'bad'); throw e; });
  };
  function hideReminder() { var r = NS.$('#ns-remind'); if (r) r.hidden = true; }
  NS.checkReminder = function () {
    var stat = NSStore.docStat ? NSStore.docStat() : NSStore.list('doc').then(function (l) { return { n: l.length, oldest: l.length ? Math.min.apply(null, l.map(function (d) { return d.created || Date.now(); })) : 0 }; });   /* SQLite Stage 3: counted, not read */
    return Promise.all([NSStore.meta('lastBackup'), stat, NSStore.meta('settings'), NSStore.meta('remindLater')]).then(function (r) {
      var last = r[0] || 0, docs = r[1].n, every = r[2] && r[2].remindDays != null ? +r[2].remindDays : 7;
      if (!docs || !every || Date.now() < (r[3] || 0)) return;
      /* no backup yet: wait until there is something worth losing (3 documents, or work older than a day) */
      var oldest = r[1].oldest || Date.now();
      if (!last && docs < 3 && Date.now() - oldest < 864e5) return;
      var days = (Date.now() - last) / 864e5;
      if (days < every) return;
      var bar = NS.$('#ns-remind');
      if (!bar) return;
      NS.$('[data-remind-text]', bar).textContent = last ? NS.t('rm.ago', { n: Math.floor(days) }) : NS.t('rm.none', { n: docs });
      bar.hidden = false;
    }).catch(function () {});
  };

  /* ---------- one auto save for all tools (desktop Chrome/Edge) ----------
     Rewritten 15 Nov 2026 (owner: "it doesn't work in the App and keeps asking again"). Chrome lets a page choose a folder, and give
     its OK again after a restart, only in a top-level page of the site that keeps the folder. So the folder is chosen and the full
     backup file is written by a top-level page: the App (app.niveshsahayak.in; also its /do/ makers, same page) or My data
     (my.niveshsahayak.in, for whoever chose there before). Saves made on any other site or tab reach the open App through the data
     home ('chg', vault.js), and the App writes the file. Other sites show where it is on and open the App to turn it on.
     The data home keeps a note {name, last, host} (meta 'autosave') so every site can say "on in the App, last saved ...". */
  var FOLDER_DB = 'ns-folder';
  function folderDb() {
    return new Promise(function (res, rej) {
      var r = indexedDB.open(FOLDER_DB, 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('h'); };
      r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); };
    });
  }
  function fdbGet(k) {
    return folderDb().then(function (d) { return new Promise(function (res) { var q = d.transaction('h').objectStore('h').get(k); q.onsuccess = function () { res(q.result); }; q.onerror = function () { res(null); }; }); });
  }
  function fdbSet(k, v) {
    return folderDb().then(function (d) { return new Promise(function (res) { var t = d.transaction('h', 'readwrite'); v == null ? t.objectStore('h').delete(k) : t.objectStore('h').put(v, k); t.oncomplete = res; t.onerror = res; }); });
  }
  function folderGet() { return fdbGet('dir'); }
  function folderSet(h) { return fdbSet('dir', h); }
  var HOME = new URL('/', (window.NS_CFG || {}).vault || 'https://my.niveshsahayak.in/vault.html', location.href);
  var APPURL = (function () { var t = ((window.NS_CFG || {}).tools || []); return /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? null : 'https://app.niveshsahayak.in/'; })();
  /* the App page itself (NS_CFG.inapp is given only to the App's own page) or a maker opened inside it (/do/, same origin) */
  function appTop() { try { return window.top.NS_CFG && !!window.top.NS_CFG.inapp && window.top.location.origin === location.origin; } catch (e) { return false; } }
  /* this page may choose the folder and write the file: the App, or the My data site, as a page of its own (not in someone's frame) */
  NS.folderHere = function () { return appTop() || (location.origin === HOME.origin && window.top === window); };
  /* auto save into a folder: computers, and Android phones and tablets whose browser has the folder picker (owner 5 Dec 2026: "just like
     NSBudget, let Android users save their data automatically on their phone"; until then computers only). iPhone and iPad browsers
     have no folder picker: they keep "Save a backup file" and the daily download. */
  NS.folderSupported = function () { return 'showDirectoryPicker' in window && !/iPhone|iPad|iPod/i.test(navigator.userAgent); };
  /* the office shared folder (several PCs on one data folder) stays a computer thing */
  NS.folderPc = function () {
    return 'showDirectoryPicker' in window && !/Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(navigator.userAgent) &&
      !(window.matchMedia && matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches);
  };
  var AF_OPEN = /[?&]autosave=1/.test(location.search);   /* read now: the page may tidy its address later */
  /* elsewhere: open the App (on this computer's test copy, the App's local address) on its auto save part */
  NS.folderHome = function () {
    var u = APPURL; if (!u) { var a = document.querySelector('#ns-side a[data-ic=app]'); u = a ? a.href : 'https://app.niveshsahayak.in/'; }
    window.open(u + (u.indexOf('?') < 0 ? '?' : '&') + 'autosave=1', '_blank', 'noopener');
  };
  /* the NSBiz folder inside the folder the customer chose (or that folder itself when it is already named NSBiz):
     Data (the auto-save file), Backups (a dated copy a day, the last 30), GST Templates, GST Returns/<GSTIN>/<period> */
  var NSB = 'NSBiz', KEEP_DAYS = 30;
  function nsDir(h, path) {
    var start = h.name === NSB ? Promise.resolve(h) : h.getDirectoryHandle(NSB, { create: true });
    return (path || []).reduce(function (p, n) { return p.then(function (d) { return d.getDirectoryHandle(String(n).replace(/[\\\/:*?"<>|]+/g, '-'), { create: true }); }); }, start);
  }
  function nsPlace(h) { return h.name === NSB ? NSB : h.name + ' › ' + NSB; }
  function putFile(dir, name, body) { return dir.getFileHandle(name, { create: true }).then(function (fh) { return fh.createWritable(); }).then(function (w) { return w.write(body).then(function () { return w.close(); }); }); }
  function names(dir) {   /* the file names in a folder */
    var it = dir.entries(), out = [];
    var step = function () { return it.next().then(function (r) { if (r.done) return out; if (r.value[1].kind === 'file') out.push(r.value[0]); return step(); }); };
    return step();
  }
  /* one dated copy a day in Backups (the day's latest), and only the newest KEEP_DAYS kept */
  function dailyCopy(h, text) {
    return nsDir(h, ['Backups']).then(function (d) {
      return putFile(d, BACKUP_NAME + '-' + NS.today() + '.json', text).then(function () { return names(d); }).then(function (L) {
        var old = L.filter(function (n) { return n.indexOf(BACKUP_NAME + '-') === 0 && /\.json$/.test(n); }).sort().reverse().slice(KEEP_DAYS);
        return Promise.all(old.map(function (n) { return d.removeEntry(n).catch(function () {}); }));
      });
    }).catch(function () {});
  }
  NS.nsFolder = { dir: nsDir, place: nsPlace };

  /* ---------- the readable copy split by business and financial year (owner, 2 Dec 2026) ----------
     NSBiz › Data › <short name> › "<short name> 2024-25.nsbiz": the bills and vouchers of one business in one year; "NSBiz Masters.nsbiz":
     businesses, parties, items, settings and the recycle bin; "NSBiz History.nsbiz": the edit history and earlier versions. Each is the
     same readable JSON as a full backup (app, kind 'backup', data), so "Bring back from a file" takes any of them, one or several at
     once, and merges by id. Only a file whose records changed is written again: a closed or imported year is written once. Before
     this, one file held every business and year and was rewritten as a whole (74 MB at 90,000 bills). */
  var SKIPW = /^(and|&|of|the|m\/s|ms)$/i;
  /* the short name of a business for file names: its own "short" field, the code of the software it came from (ZEEFA's SRSI),
     else the first letters of its words (Shree Radha Steel Industries -> SRSI); a second business with the same letters gets a number */
  NS.bizShort = function (b, list) {
    var own = function (x) {
      x = x || {}; var s = String(x.short || x.src && x.src.co || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
      if (s) return s;
      var w = String(x.name || '').replace(/[^A-Za-z0-9 ]+/g, ' ').split(/\s+/).filter(function (v) { return v && !SKIPW.test(v); });
      s = w.length > 1 ? w.map(function (v) { return v.charAt(0); }).join('') : (w[0] || 'NSBIZ').slice(0, 4);
      return s.toUpperCase().slice(0, 8) || 'NSBIZ';
    };
    var mine = own(b), seen = 1;
    (list || []).some(function (x) { if (!x || x.id === (b && b.id)) return true; if (own(x) === mine) seen++; return false; });
    return seen > 1 ? mine + seen : mine;
  };
  function partSig(rows) { var n = 0, s = 0; rows.forEach(function (r) { n++; s = (s + (+r.updated || +r.created || +r.at || 0) % 1000000007 + String(r.id || '').length * 7) % 2147483647; }); return n + ':' + s; }
  /* ---------- one business on its own (owner, 3 Dec 2026: "what if a user wants to share a single company's data?") ----------
     NS.bizSet(data, bizId, years) = only that business: its own record, its bills of the chosen years (all when years is empty), the
     parties and items it uses or that are kept for it alone, and from the settings only its own part; the other businesses' details,
     parties, settings and bank accounts never go with it. Meta rows are cut down to: settings (shared values + this business), the
     party and item groups its records use, its bank accounts, the transporters and vehicles on its bills, and the own expense heads. */
  function kk(s) { return String(s || '').trim().toLowerCase().replace(/\s+/g, ' '); }
  function docBiz(d, byId, byName) { return byId[d.bizId] || byId[d.biz] || byName[kk(d.seller && d.seller.name)] || null; }
  NS.bizSet = function (data, bizId, years) {
    var biz = data.biz || [], b = biz.filter(function (x) { return x.id === bizId; })[0]; if (!b) return null;
    var byId = {}, byName = {}; biz.forEach(function (x) { byId[x.id] = x; byName[kk(x.name)] = x; });
    var yr = years && years.length ? years.reduce(function (o, y) { o[y] = 1; return o; }, {}) : null;
    var docs = (data.doc || []).filter(function (d) { var x = docBiz(d, byId, byName); if (!x || x.id !== bizId) return false; return !yr || yr[/^\d{4}-\d{2}-\d{2}/.test(d.date || '') ? NS.fy(d.date.slice(0, 10)) : 'No date']; });
    var allDocs = (data.doc || []).filter(function (d) { var x = docBiz(d, byId, byName); return x && x.id === bizId; });
    var pn = {}, inm = {}, trn = {}, veh = {};
    allDocs.forEach(function (d) {
      [d.buyer, d.party, d.supplier].forEach(function (x) { if (x && x.name) pn[kk(x.name)] = 1; }); if (d.name) pn[kk(d.name)] = 1;
      (d.items || d.lines || []).forEach(function (it) { if (it && (it.desc || it.item)) inm[kk(it.desc || it.item)] = 1; });
      [d.disp, d.tr, d.einv].forEach(function (x) { if (x && x.tname) trn[kk(x.tname)] = 1; if (x && x.veh) veh[String(x.veh).toUpperCase().replace(/[\s.\-]/g, '')] = 1; });
    });
    var party = (data.party || []).filter(function (x) { return x.biz ? x.biz === bizId : !!pn[kk(x.name)]; });
    var item = (data.item || []).filter(function (x) { return x.biz ? x.biz === bizId : !!inm[kk(x.desc)]; });
    var meta = [];
    (data.meta || []).forEach(function (m) {
      if (!m || !m.v) return; var v = m.v, o = null;
      if (m.id === 'settings') { o = {}; Object.keys(v).forEach(function (k) { if (k !== 'byBiz' && k !== 'defBiz') o[k] = v[k]; }); if (v.byBiz && v.byBiz[bizId]) o.byBiz = { }, o.byBiz[bizId] = v.byBiz[bizId]; o.defBiz = bizId; }
      else if (m.id === 'banks') { if (v[bizId]) { o = {}; o[bizId] = v[bizId]; } }
      else if (m.id === 'groups') {
        var want = {}; party.concat(item).forEach(function (x) { if (x.group) want[x.group] = 1; if (x.cat) want[kk(x.cat)] = 1; });
        o = {}; ['party', 'item'].forEach(function (s) { var L = Array.isArray(v[s]) ? v[s] : [], keep = {}, more = true;
          L.forEach(function (g) { if (want[g.id] || want[kk(g.name)]) keep[g.id] = 1; });
          while (more) { more = false; L.forEach(function (g) { if (keep[g.id] && g.under && !keep[g.under] && L.some(function (z) { return z.id === g.under; })) { keep[g.under] = 1; more = true; } }); }
          o[s] = L.filter(function (g) { return keep[g.id]; }); });
      }
      else if (m.id === 'dispatch') o = { tr: (v.tr || []).filter(function (x) { return trn[kk(x.name)]; }), veh: (v.veh || []).filter(function (x) { return veh[String(x.no || '').toUpperCase().replace(/[\s.\-]/g, '')]; }) };
      else if (m.id === 'heads') o = v;
      if (o) meta.push({ id: m.id, v: o, updated: m.updated || Date.now() });
    });
    return { biz: [b], party: party, item: item, doc: docs, meta: meta };
  };
  /* the years a business has bills in, oldest first */
  NS.bizYears = function (data, bizId) {
    var s = NS.bizSet(data, bizId); if (!s) return [];
    var y = {}; s.doc.forEach(function (d) { y[/^\d{4}-\d{2}-\d{2}/.test(d.date || '') ? NS.fy(d.date.slice(0, 10)) : 'No date'] = 1; });
    return Object.keys(y).sort();
  };
  /* "Share this business": one .nsbiz file of that business alone, all years or the chosen ones */
  NS.shareBusiness = function (bizId, years) {
    return NSStore.exportAll().then(function (data) {
      var set = NS.bizSet(data, bizId, years); if (!set) throw new Error('This business was not found.');
      var b = set.biz[0], sh = NS.bizShort(b, data.biz || []), ys = years && years.length ? years.slice().sort() : NS.bizYears(data, bizId).filter(function (y) { return y !== 'No date'; });
      var name = sh + (ys.length ? ' ' + ys[0] + (ys.length > 1 ? ' to ' + ys[ys.length - 1] : '') : '') + '.nsbiz';
      var txt = JSON.stringify({ app: 'Nivesh Sahayak', kind: 'backup', part: 'company', version: 1, saved: new Date().toISOString(), business: { id: b.id, name: b.name, short: sh }, years: years && years.length ? ys : 'all', data: set });
      var blob = new Blob([txt], { type: 'application/json' }), a = NS.el('a', { href: URL.createObjectURL(blob), download: name });
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
      return { name: name, docs: set.doc.length, parties: set.party.length, items: set.item.length };
    });
  };
  /* bringing one business in: its records merge by id like any backup, but its settings, groups, bank accounts and transporters are
     ADDED to this computer's own (never replacing them), so the other businesses here keep everything */
  NS.importCompany = function (data, info) {
    var meta = data.meta || [], rest = {}; Object.keys(data).forEach(function (k) { if (k !== 'meta') rest[k] = data[k]; });
    return NSStore.importAll(rest, false, info).then(function (n) {
      var bid = (data.biz && data.biz[0] && data.biz[0].id) || '';
      return meta.reduce(function (q, m) {
        return q.then(function () {
          return NSStore.meta(m.id).then(function (cur) {
            var v = m.v || {}, out = cur && typeof cur === 'object' ? JSON.parse(JSON.stringify(cur)) : null;
            if (m.id === 'settings') { out = out || {}; Object.keys(v).forEach(function (k) { if (k !== 'byBiz' && k !== 'defBiz' && out[k] == null) out[k] = v[k]; }); if (v.byBiz && v.byBiz[bid]) { out.byBiz = out.byBiz || {}; if (!out.byBiz[bid]) out.byBiz[bid] = v.byBiz[bid]; } if (!out.defBiz) out.defBiz = bid; }
            else if (m.id === 'banks') { out = out || {}; Object.keys(v).forEach(function (k) { var L = out[k] = Array.isArray(out[k]) ? out[k] : []; (v[k] || []).forEach(function (x) { if (!L.some(function (y) { return kk(y.name) === kk(x.name); })) L.push(x); }); }); }
            else if (m.id === 'groups') { out = out || {}; ['party', 'item'].forEach(function (s) { var L = out[s] = Array.isArray(out[s]) ? out[s] : []; (v[s] || []).forEach(function (g) { if (!L.some(function (y) { return y.id === g.id; })) L.push(g); }); }); }
            else if (m.id === 'dispatch') { out = out || { tr: [], veh: [] }; out.tr = out.tr || []; out.veh = out.veh || []; (v.tr || []).forEach(function (x) { if (!out.tr.some(function (y) { return kk(y.name) === kk(x.name); })) out.tr.push(x); }); (v.veh || []).forEach(function (x) { if (!out.veh.some(function (y) { return String(y.no) === String(x.no); })) out.veh.push(x); }); }
            else if (m.id === 'heads') { out = out || {}; var H = out.custom = Array.isArray(out.custom) ? out.custom : []; (v.custom || []).forEach(function (x) { if (!H.some(function (y) { return kk(y.name) === kk(x.name); })) H.push(x); }); }
            else return;
            return NSStore.meta(m.id, out);
          });
        });
      }, Promise.resolve()).then(function () { return n; });
    });
  };
  function yearParts(data) {
    var biz = data.biz || [], byId = {}, byName = {}, P = {}, key = function (s) { return String(s || '').trim().toLowerCase().replace(/\s+/g, ' '); };
    biz.forEach(function (b) { byId[b.id] = b; byName[key(b.name)] = b; });
    (data.doc || []).forEach(function (d) {
      var b = byId[d.bizId] || byId[d.biz] || byName[key(d.seller && d.seller.name)], sh = b ? NS.bizShort(b, biz) : 'Other', fy = /^\d{4}-\d{2}-\d{2}/.test(d.date || '') ? NS.fy(d.date.slice(0, 10)) : 'No date';
      var k = sh + '|' + fy, x = P[k] || (P[k] = { dir: [sh], name: sh + ' ' + fy + '.nsbiz', biz: b ? { id: b.id, name: b.name, short: sh } : null, fy: fy, data: { doc: [] } });
      x.data.doc.push(d);
    });
    var out = Object.keys(P).map(function (k) { return P[k]; });
    /* each company folder is complete on its own (owner, 3 Dec 2026): "<short> Masters.nsbiz" holds that business alone, so one folder can be shared */
    biz.forEach(function (b) { var st = NS.bizSet({ biz: biz, party: data.party, item: data.item, meta: data.meta, doc: data.doc }, b.id); if (!st) return; var sh = NS.bizShort(b, biz);
      out.push({ dir: [sh], name: sh + ' Masters.nsbiz', biz: { id: b.id, name: b.name, short: sh }, cm: 1, data: { biz: st.biz, party: st.party, item: st.item, meta: st.meta } }); });
    out.push({ dir: [], name: 'NSBiz Masters.nsbiz', data: { biz: biz, party: data.party || [], item: data.item || [], meta: data.meta || [], bin: data.bin || [] } });
    out.push({ dir: [], name: 'NSBiz History.nsbiz', data: { log: data.log || [], ver: data.ver || [] } });
    /* the backup's own bookkeeping (when it last ran) changes at every save and must not make the masters file count as changed */
    var BOOK = { lastBackup: 1, autosave: 1 };
    out.forEach(function (x) { x.path = x.dir.concat(x.name).join('/'); x.sig = Object.keys(x.data).map(function (s) { var rows = s === 'meta' ? x.data[s].filter(function (m) { return !(m && BOOK[m.id]); }) : x.data[s]; return s + '=' + partSig(rows); }).join(','); });
    return out;
  }
  function partText(x, big) { return JSON.stringify({ app: 'Nivesh Sahayak', kind: 'backup', part: x.fy ? 'year' : x.cm ? 'company' : x.name.indexOf('History') >= 0 ? 'history' : 'masters', version: 1, saved: new Date().toISOString(), business: x.biz || undefined, fy: x.fy || undefined, data: x.data }, null, big ? 0 : 1); }
  /* writes the changed parts into Data, and once a day every part into Backups › <date> (the newest KEEP_DAYS days kept) */
  function writeParts(h, data, big) {
    var parts = yearParts(data);
    return Promise.all([fdbGet('parts'), fdbGet('partsDay')]).then(function (r) {
      var was = r[0] || {}, now = {}, today = NS.today();
      parts.forEach(function (x) { now[x.path] = x.sig; });
      var chain = Promise.resolve(), wrote = 0;
      parts.forEach(function (x) {
        if (was[x.path] === x.sig) return;
        chain = chain.then(function () { return nsDir(h, ['Data'].concat(x.dir)).then(function (d) { return putFile(d, x.name, partText(x, big)); }).then(function () { wrote++; }); });
      });
      return chain.then(function () { return fdbSet('parts', now); }).then(function () {
        /* the old single file is replaced by these parts: removed once, so nobody brings back a stale whole copy by mistake */
        if (!r[0]) nsDir(h, ['Data']).then(function (d) { return d.removeEntry(BACKUP_NAME + '.json'); }).catch(function () {});
        if (r[1] === today) return;
        var c2 = Promise.resolve();
        parts.forEach(function (x) { c2 = c2.then(function () { return nsDir(h, ['Backups', today].concat(x.dir)).then(function (d) { return putFile(d, x.name, partText(x, true)); }); }); });
        return c2.then(function () { return fdbSet('partsDay', today); }).then(function () {
          return nsDir(h, ['Backups']).then(function (d) {
            var it = d.entries(), dirs = [], step = function () { return it.next().then(function (q) { if (q.done) return dirs; if (q.value[1].kind === 'directory' && /^\d{4}-\d{2}-\d{2}$/.test(q.value[0])) dirs.push(q.value[0]); return step(); }); };
            return step().then(function (L) { return Promise.all(L.sort().reverse().slice(KEEP_DAYS).map(function (n) { return d.removeEntry(n, { recursive: true }).catch(function () {}); })); });
          });
        });
      }).then(function () { return wrote; });
    });
  }
  NS.backupParts = yearParts;

  /* ---------- Stage 4: copies of the data files, NSBiz › Backup › Mon … Sun (like Tally and Evershine) ----------
     Each day of the week has its own folder, so the last seven days are always there; next week's Monday replaces this one.
     The files are copied exactly as they are (still locked once logins are on), with backup-info.json listing each file, its
     size and SHA-256, so a damaged or half-written copy is refused when it is brought back. A copy at most every 2 minutes;
     files unchanged since this day's copy are skipped (closed years never change). The Windows program makes its own copies
     (in Public Documents\NSBiz\Backup) and the snapshot answers { desk: true } there.
     A whole set also goes into one file, NSBiz-backup-<date>.nsbiz: 'NSBIZBK1', a 4-byte header length, the header (JSON), then
     the files one after the other. */
  var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], INFO = 'backup-info.json', FC = { last: 0, t: 0, run: null }, FC_GAP = 120000, MAGIC = 'NSBIZBK1';
  function hexOf(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
  function sha256(u8) { return crypto.subtle.digest('SHA-256', u8).then(hexOf); }
  function readJson(dir, name) { return dir.getFileHandle(name).then(function (fh) { return fh.getFile(); }).then(function (f) { return f.text(); }).then(JSON.parse).catch(function () { return null; }); }
  function partsOf(name) { return String(name).split('/').filter(Boolean); }
  function dirAt(dir, parts, create) { return parts.reduce(function (p, n) { return p.then(function (d) { return d.getDirectoryHandle(n, { create: !!create }); }); }, Promise.resolve(dir)); }
  function writeAt(dir, name, bytes) { var p = partsOf(name); return dirAt(dir, p.slice(0, -1), true).then(function (d) { return putFile(d, p[p.length - 1], bytes); }); }
  function readAt(dir, name) { var p = partsOf(name); return dirAt(dir, p.slice(0, -1)).then(function (d) { return d.getFileHandle(p[p.length - 1]); }).then(function (fh) { return fh.getFile(); }).then(function (f) { return f.arrayBuffer(); }).then(function (b) { return new Uint8Array(b); }); }
  /* every file under a folder, as '/NSBiz01/2026-27.sqlite' */
  function allFiles(dir, pre) {
    var it = dir.entries(), out = [];
    var step = function () {
      return it.next().then(function (r) {
        if (r.done) return out;
        var n = r.value[0], h = r.value[1];
        if (h.kind === 'file') { out.push((pre || '') + '/' + n); return step(); }
        return allFiles(h, (pre || '') + '/' + n).then(function (l) { out = out.concat(l); return step(); });
      });
    };
    return step();
  }
  function removeAt(dir, name) { var p = partsOf(name); return dirAt(dir, p.slice(0, -1)).then(function (d) { return d.removeEntry(p[p.length - 1]); }).catch(function () {}); }
  /* one copy into Backup/<folder>; force = now, whatever the time since the last one; full = every file again */
  function copyInto(h, folder, full) {
    return nsDir(h, ['Backup', folder]).then(function (dir) {
      return readJson(dir, INFO).then(function (old) {
        var today = NS.today(), have = {}, was = {};
        if (old && !full && old.date === today) (old.files || []).forEach(function (f) { have[f.name] = f.stamp; was[f.name] = f; });
        return NSStore.snapshot(have, true).then(function (snap) {
          if (!snap || snap.desk || !snap.files) return snap && snap.desk ? 'desk' : 'none';
          var list = [];
          return snap.files.reduce(function (p, f) {
            return p.then(function () {
              if (f.same && was[f.name]) { list.push(was[f.name]); return; }
              return sha256(f.bytes).then(function (s) { return writeAt(dir, f.name, f.bytes).then(function () { list.push({ name: f.name, stamp: f.stamp || '', size: f.bytes.length, sha256: s }); }); });
            });
          }, Promise.resolve()).then(function () {
            var keep = {}; list.forEach(function (f) { keep[f.name] = 1; }); keep['/' + INFO] = 1;
            return allFiles(dir).then(function (L) { return Promise.all(L.filter(function (n) { return !keep[n]; }).map(function (n) { return removeAt(dir, n); })); });
          }).then(function () {
            var head = { app: 'NSBiz', kind: 'nsbiz-files', version: 1, saved: new Date(snap.at).toISOString(), at: snap.at, date: today, folder: folder, logins: !!snap.logins, cipher: !!snap.cipher, files: list };
            return putFile(dir, INFO, JSON.stringify(head, null, 1)).then(function () { return 'ok'; });   /* written last: a half-written copy has no new list */
          });
        });
      });
    });
  }
  function fileCopy(h, force) {
    if (!window.NSStore || !NSStore.snapshot) return Promise.resolve('none');
    var wait = FC_GAP - (Date.now() - FC.last);
    if (!force && wait > 0) {   /* a copy was made a moment ago: one more after the gap, with whatever changed meanwhile */
      clearTimeout(FC.t); FC.t = setTimeout(function () { fileCopy(h, true).catch(function () {}); }, wait);
      return Promise.resolve('wait');
    }
    if (FC.run) return FC.run;
    FC.run = copyInto(h, DAYS[new Date().getDay()], false).then(function (st) { FC.last = Date.now(); FC.run = null; return st; }, function (e) { FC.run = null; throw e; });
    return FC.run;
  }
  /* a set read back (from a day folder or a .nsbiz file) is checked file by file against its list */
  function verify(head, files) {
    if (!head || head.kind !== 'nsbiz-files' || !Array.isArray(head.files)) return Promise.reject(new Error(NS.t('fb.e_notns')));
    return files.reduce(function (p, f, i) {
      return p.then(function () {
        var want = head.files[i];
        if (!f.bytes || f.bytes.length !== want.size) throw new Error(NS.t('fb.e_damaged', { f: want.name }));
        return sha256(f.bytes).then(function (s) { if (s !== want.sha256) throw new Error(NS.t('fb.e_mismatch', { f: want.name })); });
      });
    }, Promise.resolve()).then(function () { return { head: head, files: files }; });
  }
  NS.fileBackup = {
    days: DAYS,
    /* a copy now (into today's folder), or into a named folder ('Before restore') with every file */
    copy: function (folder) { return folderGet().then(function (h) { if (!h) return 'off'; return h.queryPermission({ mode: 'readwrite' }).then(function (p) { if (p !== 'granted') return 'ask'; return folder ? copyInto(h, folder, true) : fileCopy(h, true); }); }); },
    /* the copies in the folder: [{ folder, date, at, logins, size, n }] */
    list: function () {
      return folderGet().then(function (h) {
        if (!h) return null;
        return h.queryPermission({ mode: 'readwrite' }).then(function (p) {
          if (p !== 'granted') return null;
          return Promise.all(DAYS.concat(['Before restore']).map(function (d) {
            return nsDir(h, ['Backup']).then(function (b) { return b.getDirectoryHandle(d); }).then(function (dir) { return readJson(dir, INFO); }).then(function (x) {
              return x && x.kind === 'nsbiz-files' ? { folder: d, date: x.date, at: x.at, logins: x.logins, n: x.files.length, size: x.files.reduce(function (s, f) { return s + (f.size || 0); }, 0) } : null;
            }).catch(function () { return null; });
          }));
        });
      }).then(function (l) { return l && l.filter(Boolean).sort(function (a, b) { return b.at - a.at; }); });
    },
    /* read a copy back: from Backup/<folder> of the chosen folder, or from a folder the person picks (a copy on a pen drive) */
    readFolder: function (folder, dirHandle) {
      var get = dirHandle ? Promise.resolve(dirHandle) : folderGet().then(function (h) { return nsDir(h, ['Backup', folder]); });
      return get.then(function (dir) {
        return readJson(dir, INFO).then(function (head) {
          if (!head || head.kind !== 'nsbiz-files') throw new Error(NS.t('fb.e_nofolder'));
          return Promise.all(head.files.map(function (f) { return readAt(dir, f.name).then(function (b) { return { name: f.name, bytes: b }; }, function () { return { name: f.name, bytes: null }; }); }))
            .then(function (files) { return verify(head, files); });
        });
      });
    },
    /* one .nsbiz file of the whole data (every file, still locked when logins are on) */
    pack: function () {
      return NSStore.snapshot({}, false).then(function (snap) {
        if (!snap || !snap.files) throw new Error(NS.t('fb.e_notdata'));
        return Promise.all(snap.files.map(function (f) { return sha256(f.bytes); })).then(function (shas) {
          var head = { app: 'NSBiz', kind: 'nsbiz-files', version: 1, saved: new Date(snap.at).toISOString(), at: snap.at, date: NS.today(), logins: !!snap.logins, cipher: !!snap.cipher,
            files: snap.files.map(function (f, i) { return { name: f.name, stamp: f.stamp || '', size: f.bytes.length, sha256: shas[i] }; }) };
          var hb = new TextEncoder().encode(JSON.stringify(head)), len = new Uint8Array(4);
          new DataView(len.buffer).setUint32(0, hb.length, true);
          return new Blob([MAGIC, len, hb].concat(snap.files.map(function (f) { return f.bytes; })), { type: 'application/octet-stream' });
        });
      });
    },
    unpack: function (file) {
      return file.arrayBuffer().then(function (buf) {
        var u = new Uint8Array(buf);
        if (u.length < 12 || new TextDecoder().decode(u.subarray(0, 8)) !== MAGIC) throw new Error(NS.t('fb.e_notfile'));
        var n = new DataView(buf, 8, 4).getUint32(0, true), head;
        try { head = JSON.parse(new TextDecoder().decode(u.subarray(12, 12 + n))); } catch (e) { throw new Error(NS.t('fb.e_filedamaged')); }
        var at = 12 + n;
        var files = (head.files || []).map(function (f) { var b = u.subarray(at, at + f.size); at += f.size; return { name: f.name, bytes: b.length === f.size ? b.slice() : null }; });
        return verify(head, files);
      });
    },
    /* bring a set back: the current data is saved first (into Backup › Before restore, or as a downloaded file), then replaced */
    restore: function (set, note) {
      /* the Windows program saves Backup › Before restore by itself when it brings a copy back */
      var desk = NSStore.deskBackup ? NSStore.deskBackup('bkDays').catch(function () { return null; }) : Promise.resolve(null);
      var save = desk.then(function (d) { return d ? 'desk' : NS.fileBackup.copy('Before restore'); }).then(function (st) {
        if (st === 'ok' || st === 'desk') return st;
        /* the NSBiz Helper add-on: into Downloads › NSBiz › Before restore */
        if (NS.addon.here()) return NS.fileBackup.pack().then(function (blob) { return blob.arrayBuffer(); }).then(function (b) { return addonCall('before', { pack: b }, [b]); }).then(function () { return 'addon'; });
        return NS.fileBackup.pack().then(function (blob) {
          var a = NS.el('a', { href: URL.createObjectURL(blob), download: 'NSBiz-before-restore-' + NS.today() + '.nsbiz' });
          document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
          return 'download';
        });
      });
      return save.then(function (how) { return NSStore.restoreFiles(set.files, note).then(function (r) { r.saved = how; return r; }); });
    }
  };
  /* ---------- NSBiz Helper, the add-on for Firefox, Edge and Chrome (owner 21 Nov 2026) ----------
     The add-on marks the page <html data-nsbiz-addon="version"> and, when asked, puts a hidden frame of its own (the bridge) into
     the page. The App (or My data) then hands it the backups, because the add-on cannot read the App's data by itself:
     Downloads › NSBiz › Data (the backup file, after every change, at most every 30 s), Backups (one copy for each day of the month, day-01 … day-31, replaced a month later),
     Backup (one .nsbiz copy for each day of the week, at most every 10 minutes), and its own safe copy of the newest .nsbiz,
     which survives "clear site data". With a folder chosen (Chrome/Edge) the folder is used and the add-on only keeps its copy.
     Database copy for Excel (Downloads › NSBiz › Database) when switched on in the add-on's own window. */
  var ADD = { ver: document.documentElement.getAttribute('data-nsbiz-addon') || '', origin: '', frame: null, wait: {}, n: 0, ready: null, last: 0, day: 0, dated: 0, db: 0, t: 0 };
  function addonReady() {
    if (ADD.ready) return ADD.ready;
    ADD.ready = new Promise(function (res, rej) {
      var t = setTimeout(function () { window.removeEventListener('message', h); ADD.ready = null; rej(new Error('addon')); }, 8000);
      function h(e) {
        if (e.source !== window || !e.data || e.data.nsbizAddon !== 'ready' || !/^(chrome|moz|ms-browser)-extension:\/\//.test(e.data.origin || '')) return;
        window.removeEventListener('message', h); clearTimeout(t);
        ADD.origin = e.data.origin; ADD.frame = document.getElementById('nsbiz-addon-bridge');
        ADD.frame ? res() : rej(new Error('addon'));
      }
      window.addEventListener('message', h);
      window.postMessage({ nsbizAddon: 'bridge' }, location.origin);
    });
    return ADD.ready;
  }
  window.addEventListener('message', function (e) {
    var m = e.data;
    if (!ADD.origin || e.origin !== ADD.origin || !m || !m.nsbizRes || !ADD.wait[m.nsbizRes]) return;
    var w = ADD.wait[m.nsbizRes]; delete ADD.wait[m.nsbizRes]; clearTimeout(w.t);
    m.err ? w.rej(new Error(m.err)) : w.res(m.res);
  });
  function addonCall(op, arg, transfer) {
    return addonReady().then(function () {
      return new Promise(function (res, rej) {
        var id = 'x' + (++ADD.n) + '-' + Date.now();
        ADD.wait[id] = { res: res, rej: rej, t: setTimeout(function () { delete ADD.wait[id]; rej(new Error('addon')); }, 10 * 60000) };
        ADD.frame.contentWindow.postMessage({ nsbizReq: id, op: op, arg: arg || {} }, ADD.origin, transfer || []);
      });
    });
  }
  /* what the Windows program's "database copy" reads from the App: every record + the account postings (books.js) */
  function addonPayload() {
    return NSStore.exportAll().then(function (data) {
      var B = window.NSBooks, docs = data.doc || [], out = { data: data, ledger: [], totals: {} };
      if (!B) return out;
      (data.biz || []).forEach(function (b) {
        var rows = []; try { rows = B.inBooks(docs, b.name); } catch (e) { rows = []; }
        rows.forEach(function (d) {
          var L = []; try { L = B.postings(d); } catch (e) {}
          var party = B.partyName ? B.partyName(d) : '';
          L.forEach(function (l) { out.ledger.push({ biz: b.name, date: d.date || '', id: d.id || '', type: d.virt || d.type || '', no: d.no || '', party: party, a: l.a, dr: l.dr || 0, cr: l.cr || 0 }); });
        });
      });
      docs.forEach(function (d) { if (d.items && B.itemTotals) { try { out.totals[d.id] = B.itemTotals(d); } catch (e) {} } });
      return out;
    });
  }
  /* the summary for the add-on's toolbar, search and reminders (home.js, the App only); nothing but "locked" once logins are on */
  function addonDigest(locked) {
    var d = null;
    if (locked) d = { locked: true };
    else if (window.NSHomeUI && NSHomeUI.digest) { try { d = NSHomeUI.digest(); } catch (e) { d = null; } }
    if (!d || (!d.locked && !d.biz)) return Promise.resolve();   /* no business picked yet (start, just after a restore): keep the last one */
    d.app = location.origin + location.pathname;
    return addonCall('digest', d).catch(function () {});
  }
  /* settings follow you (the add-on's switch, off by default): the tool settings (meta 'prefs') through the browser's own sync.
     Look-ups of other people's GSTINs and profit and loss drafts stay on this device. */
  var SYNC_SKIP = /^ns-(gstin-recent|pl-draft-)/;
  function addonSync(hi, pull) {
    if (!hi || !hi.prefs || !hi.prefs.sync) return Promise.resolve();
    return NSStore.meta('prefs').then(function (all) {
      all = all || {};
      if (pull) return addonCall('syncGet').then(function (remote) {
        var got = 0;
        Object.keys(remote || {}).forEach(function (k) { var r = remote[k]; if (SYNC_SKIP.test(k) || !r) return; if (!all[k] || (all[k].t || 0) < (r.t || 0)) { all[k] = r; got++; } });
        return got ? NSStore.meta('prefs', all).then(function () { if (NS.prefPull) NS.prefPull(); }) : null;
      });
      var out = {}; Object.keys(all).forEach(function (k) { if (!SYNC_SKIP.test(k)) out[k] = all[k]; });
      return addonCall('syncPut', { prefs: out });
    }).catch(function () {});
  }
  /* the NSBiz Helper program on the PC, reached through the add-on (phase 9): Excel GST tools, printers, DSC signing.
     NS.helperUp turns true once the helper answered (event ns-helper). */
  NS.helperUp = false;
  NS.helper = function (op, a) {
    var x = NS.addonAny && NS.addonAny();
    if (!x) return Promise.reject(new Error('The NSBiz Helper add-on is not in this browser'));
    return x.call('helper', Object.assign({ op: op }, a || {}));
  };
  NS.helperCheck = function () {
    var x = NS.addonAny && NS.addonAny(); if (!x) return Promise.resolve(false);
    return x.status().then(function (s) { return s && s.helper ? NS.helper('hello') : null; }).then(function (h) {
      var up = !!(h && h.ok); if (up !== NS.helperUp) { NS.helperUp = up; NS.helperInfo = h || null; document.dispatchEvent(new CustomEvent('ns-helper')); }
      return up;
    }, function () { return false; });
  };
  /* ---------- My data › NSBiz Helper (owner 23 Nov: "a way to know that the NSBiz Helper add-on and program are installed,
     and then what we can do"): three checks in order (add-on in this browser, its helper switch, the helper program answering),
     each with what to do next, and what works now. A tab after Shared folder. ---------- */
  var HX_SETUP = 'https://github.com/raimayank7/ns-desktop-releases/releases/download/helper-v1.3.5/NSBiz-Helper-Setup.exe';
  function verGte(a, b) { a = String(a || '0').split('.'); b = String(b).split('.'); for (var i = 0; i < 3; i++) { var x = +a[i] || 0, y = +b[i] || 0; if (x !== y) return x > y; } return true; }
  /* { addon, ver, sw, prog, info, err } */
  NS.helperState = function () {
    var x = NS.addonAny && NS.addonAny();
    if (!x) return Promise.resolve({ addon: false });
    var st = { addon: true, ver: x.version || '' };
    return x.status().then(function (s) {
      st.sw = !!(s && s.helper); if (!st.sw) return st;
      return NS.helper('hello').then(function (h) { st.prog = !!(h && h.ok); st.info = h || null; return st; }, function (e) { st.prog = false; st.err = String(e && e.message || e); return st; });
    }, function (e) { st.err = String(e && e.message || e); return st; }).then(function (r) {
      var up = !!r.prog; if (up !== NS.helperUp) { NS.helperUp = up; NS.helperInfo = r.info || null; document.dispatchEvent(new CustomEvent('ns-helper')); }
      return r;
    });
  };
  function hxHtml(st) {
    var T = NS.t, E = NS.esc, on = '<i class="md-dot on"></i>', off = '<i class="md-dot"></i>', warn = '<i class="md-dot warn"></i>';
    var b = NS.browserName ? NS.browserName() : '', store = NS.addonStores && NS.addonStores[b];
    var h = '<p class="soft">' + E(T('hx.intro')) + '</p>';
    /* 1. the add-on */
    h += NS.mdRow('1. ' + T('hx.add'), st.addon ? on + E(T('hx.add_on')) : off + E(T('hx.add_off')), T('hx.add_tip'),
      st.addon ? '' : store ? '<a class="btn sm primary" href="' + E(store) + '" target="_blank" rel="noopener">' + E(T('hx.add_get', { b: b })) + ' ↗</a>' : '');
    if (!st.addon && !store) h += '<p class="note">' + E(T(NS.onComputer && NS.onComputer() ? 'hx.add_soon' : 'hx.add_pc', { b: b || T('oa.thisbr') })) + '</p>';
    /* 2. the switch inside the add-on */
    if (st.addon) {
      var canOpen = verGte(st.ver, '1.0.2');
      h += NS.mdRow('2. ' + T('hx.sw'), st.sw ? on + E(T('hx.sw_on')) : warn + E(T('hx.sw_off')), T('hx.sw_how'),
        st.sw ? '' : canOpen ? '<button type="button" class="btn sm primary" data-hx="open">' + E(T('hx.sw_open')) + '</button>' : '');
      if (!st.sw) h += '<p class="note">' + E(T('hx.sw_how')) + '</p>';
    }
    /* 3. the program on this PC */
    if (st.addon && st.sw) {
      var i = st.info || {};
      h += NS.mdRow('3. ' + T('hx.prog'), st.prog ? on + E(T('hx.prog_on')) + E(T(i.excel ? 'hx.prog_xl' : 'hx.prog_noxl')) + (i.folder ? '<br>' + E(T('hx.prog_dir', { f: i.folder })) : '')
        : warn + E(T('hx.prog_off')), T('hx.prog_tip'), st.prog ? '' : '<a class="btn sm primary" href="' + HX_SETUP + '" rel="nofollow" download>' + E(T('hx.prog_get')) + '</a>');
      if (!st.prog && st.err) h += '<p class="soft">' + E(T('hx.err', { e: st.err })) + '</p>';
      if (!st.prog) h += '<p class="note">' + E(T('hx.prog_after')) + '</p>';
    } else if (st.addon) h += NS.mdRow('3. ' + T('hx.prog'), off + E(T('hx.prog_wait')), T('hx.prog_tip'), '');
    /* what works now */
    var L = [];
    if (st.addon) L.push('hx.c1', 'hx.c2', 'hx.c3', 'hx.c4');
    if (st.prog) L.push('hx.c5', 'hx.c6', 'hx.c7', 'hx.c8');
    h += '<h3>' + E(T('hx.can')) + '</h3>' + (L.length ? '<ul class="hx-list">' + L.map(function (k) { return '<li>' + E(T(k)) + '</li>'; }).join('') + '</ul>' : '<p class="soft">' + E(T('hx.none')) + '</p>');
    if (st.addon && !st.prog) h += '<p class="soft">' + E(T('hx.later')) + '</p>';
    h += '<div class="md-bar"><button type="button" class="btn sm" data-hx="again" data-ic="refresh">' + E(T('hx.again')) + '</button></div>';
    return h;
  }
  function hxDraw(p) {
    if (!p) return;
    p.innerHTML = '<p class="soft">' + NS.esc(NS.t('hx.checking')) + '</p>';
    NS.helperState().then(function (st) { p.innerHTML = hxHtml(st); }, function () { p.innerHTML = hxHtml({ addon: false }); });
  }
  NS.mdExt = (NS.mdExt || []).concat([function (body) {
    /* placed after the other parts' tabs (Shared folder adds its own in the same pass) */
    Promise.resolve().then(function () {
      var nav = NS.$('.md-nav', body), panes = NS.$('.md-panes', body); if (!nav || !panes || NS.$('#md-t-hx', body)) return;
      var cur = NS._mdTab === 'hx';
      var b = NS.el('button', { type: 'button', role: 'tab', id: 'md-t-hx', 'aria-controls': 'md-p-hx', 'aria-selected': String(cur), tabindex: cur ? '0' : '-1', 'data-md-tab': 'hx', 'data-ic': 'tool' });
      b.textContent = NS.t('hx.tab'); nav.appendChild(b);
      var p = NS.el('section', { 'class': 'md-pane', role: 'tabpanel', id: 'md-p-hx', 'aria-labelledby': 'md-t-hx', 'data-md-pane': 'hx' }); if (!cur) p.hidden = true;
      panes.appendChild(p);
      if (cur) {
        NS.$$('[data-md-tab]', body).forEach(function (x) { if (x !== b) { x.setAttribute('aria-selected', 'false'); x.tabIndex = -1; } });
        NS.$$('.md-pane', body).forEach(function (x) { if (x !== p) x.hidden = true; });
        hxDraw(p);
      }
      b.addEventListener('click', function () { hxDraw(p); });
    });
  }]);
  /* "See the NSBiz Helper status" anywhere (Sign with DSC, printers, GST Excel tools) and the tab's own buttons */
  NS.openHelperStatus = function () { NS._mdTab = 'hx'; var top = window.top !== window && window.top.NS && window.top.NS.openHelperStatus; try { if (top && window.top.location.origin === location.origin) return top(); } catch (e) {} NS.openMyData(); };
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-hx], [data-hx-status]'); if (!t) return;
    if (t.hasAttribute('data-hx-status')) { e.preventDefault(); NS.openHelperStatus(); return; }
    var a = t.getAttribute('data-hx'), p = t.closest('[data-md-pane="hx"]');
    if (a === 'again') hxDraw(p);
    else if (a === 'open') { var x = NS.addonAny && NS.addonAny(); if (x) x.call('openWindow', { part: 'hlp' }).then(function () { NS.toast(NS.t('hx.opened')); }, function () { NS.toast(NS.t('hx.sw_how'), 'bad'); }); }
  });
  /* back on this tab after turning the switch on in the add-on's window: check again by itself */
  window.addEventListener('focus', function () { var p = NS.$('#md-p-hx'); if (p && !p.hidden && p.closest('dialog[open]')) hxDraw(p); });
  function u8b64(u8) { var s = ''; for (var i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
  function b64u8(b) { var t = atob(b), u = new Uint8Array(t.length); for (var i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); return u; }
  NS.u8b64 = u8b64; NS.b64u8 = b64u8;
  /* the same answer shape as the Windows program's NSDesktopXL.fill: { ok, written, errors, bytes } or { ok: false, noexcel, errors } */
  NS.helperXL = {
    fill: function (bytes, ext, spec) {
      return NS.helper('xlFill', { b64: u8b64(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)), ext: ext, spec: spec }).then(function (r) {
        return { ok: true, written: r.written, errors: r.errors || [], bytes: b64u8(r.b64 || '') };
      }, function (e) { var m = String(e && e.message || e); return { ok: false, noexcel: /Excel is not installed/i.test(m), errors: [m] }; });
    }
  };
  NS.addonStart = function () {
    setTimeout(function () { NS.helperCheck(); }, 2000);
    return addonCall('hello').then(function (hi) {
      return NSStore.auth('authStatus').then(function (s) { return !!(s && s.on); }, function () { return false; }).then(function (locked) {
        return Promise.all([addonDigest(locked), locked ? null : addonSync(hi, true)]);
      });
    }).catch(function () {});
  };
  /* one run; folder = a folder is chosen too (then only the safe copy goes to the add-on) */
  function addonBackup(folder, force) {
    var now = Date.now();
    if (!force && now - ADD.last < 30000) {   /* saves in quick succession: one run a little later with all of them */
      clearTimeout(ADD.t); ADD.t = setTimeout(function () { afWrite(); }, 30000 - (now - ADD.last));
      return Promise.resolve('wait');
    }
    ADD.last = now;
    return addonCall('hello').then(function (hi) {
      return NSStore.auth('authStatus').then(function (s) { return !!(s && s.on); }, function () { return false; }).then(function (locked) {
        addonDigest(locked); if (!locked) addonSync(hi, false);
        var dayDue = force || now - ADD.day > 600000, datedDue = force || now - ADD.dated > 3600000;
        var json = folder || locked ? Promise.resolve(null) : NS.backupData().then(function (b) { return JSON.stringify(b, null, 1); });
        var pack = dayDue && NSStore.snapshot ? NS.fileBackup.pack().then(function (b) { return b.arrayBuffer(); }, function () { return null; }) : Promise.resolve(null);
        return Promise.all([json, pack]).then(function (r) {
          if (!r[0] && !r[1]) return 'none';
          return addonCall('backup', { json: r[0], pack: r[1], dated: datedDue, day: dayDue && !folder }, r[1] ? [r[1]] : []).then(function () {
            if (r[1]) ADD.day = now; if (r[0] && datedDue) ADD.dated = now;
            /* the database copy, when switched on in the add-on (at most every 2 minutes; not once logins lock the data) */
            if (hi && hi.prefs && hi.prefs.dbcopy && !locked && (force || now - ADD.db > 120000)) {
              ADD.db = now;
              return addonPayload().then(function (p) { return addonCall('dbcopy', { payload: p }); }).catch(function () {}).then(function () { return 'ok'; });
            }
            return 'ok';
          });
        });
      });
    }).catch(function () { return 'fail'; });
  }
  /* the add-on for this page: its own, or (a tool opened inside the App, same address) the App page's */
  NS.addonAny = function () {
    if (NS.addon && NS.addon.on) return NS.addon;
    try { var T = window.top !== window && window.top.location.origin === location.origin && window.top.NS && window.top.NS.addon; return T && T.on ? T : null; } catch (e) { return null; }
  };
  NS.addon = {
    on: !!ADD.ver, version: ADD.ver, call: addonCall,
    here: function () { return !!ADD.ver && NS.folderHere(); },
    /* the add-on's own copy: { at, head, bytes (ArrayBuffer) } or null */
    kept: function () { return addonCall('keptData'); },
    status: function () { return addonCall('status'); },
    show: function () { return addonCall('show'); },
    now: function () { return afWrite(true); },
    error: function () { return AF.err ? String(AF.err && AF.err.stack || AF.err) : ''; }
  };
  /* "Bring back the add-on's copy" (My data › Auto-save): the current data is saved first, as for any copy brought back */
  NS.addonRestore = function () {
    return addonCall('keptData').then(function (k) {
      if (!k || !k.bytes) throw new Error(NS.t('ax.none'));
      return NS.fileBackup.unpack(new Blob([k.bytes])).then(function (set) {
        var when = new Date(k.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
        return (NS.ask ? NS.ask(NS.t('ax.ask', { when: when }), { ok: NS.t('ax.restore'), danger: true }) : Promise.resolve(window.confirm(NS.t('ax.ask', { when: when })))).then(function (yes) {
          if (!yes) return null;
          return NS.fileBackup.restore(set, 'add-on copy ' + when).then(function (r) { NS.toast(NS.t('ax.back')); document.dispatchEvent(new CustomEvent('ns-data')); return r; });
        });
      });
    }).catch(function (e) { NS.toast(e && e.message && e.message !== 'addon' ? e.message : NS.t('ax.fail'), 'bad'); throw e; });
  };

  /* Android phones and tablets (owner 5 Dec 2026: "Folder, ask once a day"): Chrome on Android takes back the right to write into the
     chosen folder about 20 seconds after Allow (seen on the test phone, Chrome 158), so the folder cannot be written silently. There
     NSBiz asks once a day, on the first tap of the day, writes the data files and the day's copy, and stays quiet the rest of the day
     (the records are always kept inside NSBiz on the phone as well). ns-af-day = the day of the last good write. */
  var DAYMODE = /Android/i.test(navigator.userAgent);
  function dayDone() { try { return localStorage.getItem('ns-af-day') === NS.today(); } catch (e) { return false; } }
  function dayMark() { try { localStorage.setItem('ns-af-day', NS.today()); } catch (e) {} }
  NS.folderDaily = function () { return DAYMODE; };
  /* the writer: the full backup file, the same as "Back up everything" */
  var AF = { t: 0, st: '', note: null };
  function afNote(v) { return window.NSStore ? NSStore.meta('autosave', v).catch(function () {}) : Promise.resolve(); }
  function afWrite(force) {
    force = force === true;
    var go = function () {
      return folderGet().then(function (h) {
        if (!h || !NS.folderSupported()) {
          /* no folder (or a browser that can't keep one, e.g. Firefox): the NSBiz Helper add-on saves into Downloads › NSBiz */
          if (!NS.addon.here()) return 'off';
          return addonBackup(false, force).then(function (st) {
            if (st !== 'ok') return st;
            var now = Date.now();
            return NSStore.meta('lastBackup', now).then(function () { return afNote({ name: NS.t('ax.name'), last: now, host: location.hostname, addon: true }); }).then(function () { return 'ok'; });
          });
        }
        if (NS.addon.here()) addonBackup(true, force).catch(function () {});   /* the folder does the files; the add-on keeps its safe copy */
        return h.queryPermission({ mode: 'readwrite' }).then(function (p) {
          if (p !== 'granted') return 'ask';
          /* Stage 4: once logins are on no readable file is written (anyone could open it); the locked data files are copied instead */
          return NSStore.auth('authStatus').then(function (s) { return !!(s && s.on); }, function () { return false; }).then(function (locked) {
            if (locked) return null;
            /* Speed (27 Nov 2026): the whole business as one readable file was 74 MB at 90,000 bills and was rewritten after every save. A big business writes it at most
               every 10 minutes (and always when asked to save now); the copies of the data files below are made every time and are the real backup. */
            return (NSStore.docStat ? NSStore.docStat().catch(function () { return null; }) : Promise.resolve(null)).then(function (ds) {
              var big = ds && ds.n > 5000, t0 = Date.now();
              if (!force && big && AF.jsonAt && t0 - AF.jsonAt < 120000) return null;   /* split by year (2 Dec 2026): only changed files are written, so every 2 minutes is enough */
              AF.jsonAt = t0;
              return NSStore.exportAll().then(function (data) { return writeParts(h, data, big); });
            });
          }).then(function () { return fileCopy(h).catch(function () {}); }).then(function () {
            var now = Date.now();
            return fdbSet('last', now).then(function () { return NSStore.meta('lastBackup', now); })
              .then(function () { return afNote({ name: nsPlace(h) + ' › Data', last: now, host: location.hostname }); }).then(function () { return 'ok'; });
          });
        });
      }).catch(function (e) { AF.err = e; return 'fail'; });   /* AF.err: the last reason, for NS.autosaveError() */
    };
    return (navigator.locks && navigator.locks.request ? navigator.locks.request('ns-af-top', go) : go()).then(function (st) {
      if (DAYMODE) { AF.st = st; if (st === 'ok') { dayMark(); hideReminder(); } if (st === 'ask' && !dayDone()) armAsk(); return st; }
      AF.st = st; afBar(st === 'ask' ? 'oa.paused' : null); if (st === 'ok') hideReminder();
      if (st === 'ask') armAsk();
      if (st === 'ask' && window.NSStore) NSStore.meta('autosave').then(function (n) { if (n && n.name && !n.paused) afNote(Object.assign({}, n, { paused: true })); }).catch(function () {});
      return st;
    });
  }
  /* after a browser restart the OK is gone: the browser may ask only after a click or key, so the first one in the page asks
     (not a click on Later or on the auto save buttons themselves, which ask on their own) */
  var asked = false;
  function armAsk() {
    if (asked === (DAYMODE ? NS.today() : true) || !NS.folderHere()) return; asked = DAYMODE ? NS.today() : true;   /* Android: once a day */
    var h = function (e) {
      if (e.target && e.target.closest && e.target.closest('[data-act^="folder"],[data-act="af-later"]')) return;
      document.removeEventListener('pointerdown', h, true); document.removeEventListener('keydown', h, true);
      if (!afBar.later) NS.folderAllow();
    };
    document.addEventListener('pointerdown', h, true); document.addEventListener('keydown', h, true);
  }
  NS.browserName = function () {
    var u = navigator.userAgent;
    if (/Edg(e|A|iOS)?\//.test(u)) return 'Edge';
    if (/OPR\/|Opera/.test(u)) return 'Opera';
    if (navigator.brave) return 'Brave';
    if (/Vivaldi\//.test(u)) return 'Vivaldi';
    if (/SamsungBrowser\//.test(u)) return 'Samsung Internet';
    if (/Firefox\/|FxiOS\//.test(u)) return 'Firefox';
    if (/Chrome\/|CriOS\//.test(u)) return 'Chrome';
    if (/Safari\//.test(u)) return 'Safari';
    return '';
  };
  /* a computer (add-ons cannot be added on phones and tablets) */
  NS.onComputer = function () { return !/Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(navigator.userAgent); };
  /* the NSBiz Helper add-on's store pages, by NS.browserName(); Edge users add the Chrome Web Store one (no Edge listing) */
  NS.addonStores = { Chrome: 'https://chromewebstore.google.com/detail/cgfkgeplflfadejffmomnnhcopjkknpm', Edge: 'https://chromewebstore.google.com/detail/cgfkgeplflfadejffmomnnhcopjkknpm', Firefox: 'https://addons.mozilla.org/en-US/firefox/addon/nsbiz-helper/' };
  NS.isInstalled = function () { return !!(window.matchMedia && matchMedia('(display-mode: standalone), (display-mode: window-controls-overlay)').matches) || navigator.standalone === true; };
  function afSoon(ms) {
    if (!NS.folderHere() || !(NS.folderSupported() || NS.addon.on)) return;
    clearTimeout(AF.t); AF.t = setTimeout(function () {
      /* Speed (27 Nov 2026): never copy the data in the middle of typing a bill; wait until the keys have been quiet for two seconds */
      if (Date.now() - LASTKEY < 2000) return afSoon(2500);
      afWrite();
    }, ms == null ? 1500 : ms);
  }
  var LASTKEY = 0; document.addEventListener('keydown', function () { LASTKEY = Date.now(); }, true);
  function folderOn(name) {
    NS.toast(NS.t('oa.done', { name: name })); hideReminder(); afBar(null);
  }
  NS.folderPick = function () {
    if (!NS.folderHere()) { NS.folderHome(); return Promise.reject(new Error('elsewhere')); }
    return window.showDirectoryPicker({ id: 'ns-backup', mode: 'readwrite', startIn: 'documents' }).then(function (h) {
      /* the picker gave read and write: the file is written at once, so the person sees it is working */
      /* what was written into the last folder says nothing about this one */
      return fdbSet('parts', null).then(function () { return fdbSet('partsDay', null); }).then(function () { return folderSet(h); }).then(afWrite).then(function (st) {
        if (st === 'ok') { folderOn(nsPlace(h) + ' › Data'); return h.name; }
        NS.toast(NS.t('oa.fail'), 'bad'); throw new Error(st);
      });
    });
  };
  NS.folderAllow = function () {
    if (!NS.folderHere()) { NS.folderHome(); return Promise.resolve(false); }
    return folderGet().then(function (h) {
      if (!h) return false;
      return h.requestPermission({ mode: 'readwrite' }).then(function (q) {
        if (q !== 'granted') return false;
        return afWrite().then(function (st) { if (st === 'ok') folderOn(nsPlace(h) + ' › Data'); return st === 'ok'; });
      });
    }).catch(function () { return false; });
  };
  NS.folderOff = function () {
    return folderSet(null).then(function () { return fdbSet('last', null); }).then(function () { return afNote(null); })
      .then(function () { return window.NSStore ? NSStore.autosave('afOff').catch(function () {}) : null; })
      .then(function () { NS.toast(NS.t('oa.offt')); afBar(null); });
  };
  /* {supported, on, name, file, allowed, last, here}; on other sites: {on, name, last, host, elsewhere} from the data home's note */
  NS.folderStatus = function () {
    /* the add-on saves here when no folder is chosen: { addon: true, ... } */
    if (NS.addon.here() && window.NSStore) {
      var mine = function () {
        return NSStore.meta('lastBackup').then(function (last) {
          return { supported: true, on: true, here: true, addon: true, allowed: true, name: NS.t('ax.name'), file: BACKUP_NAME + '.json', last: last || 0, canFolder: NS.folderSupported() };
        });
      };
      if (!NS.folderSupported()) return mine().catch(function () { return { supported: true, on: false, here: true }; });
      return folderGet().then(function (h) { return h ? null : mine(); }).catch(function () { return null; }).then(function (r) { return r || folderStatus0(); });
    }
    return folderStatus0();
  };
  function folderStatus0() {
    if (!NS.folderSupported()) return window.NSStore ? NSStore.meta('autodl').then(function (v) { return { supported: false, autodl: !!v }; }, function () { return { supported: false }; }) : Promise.resolve({ supported: false });
    if (!window.NSStore) return Promise.resolve({ supported: true, on: false, home: false });   /* pages with no saved data (view.) */
    if (NS.folderHere()) {
      return Promise.all([folderGet(), fdbGet('last')]).then(function (r) {
        var h = r[0];
        if (!h) return NSStore.meta('autosave').then(function (n) { return { supported: true, on: false, here: true, other: n && n.host !== location.hostname ? n : null }; });
        return h.queryPermission({ mode: 'readwrite' }).then(function (p) {
          return { supported: true, on: true, here: true, name: nsPlace(h) + ' › Data', file: 'NSBiz Masters.nsbiz', allowed: p === 'granted' || DAYMODE && dayDone(), daily: DAYMODE, last: r[1] || 0 };
        });
      }).catch(function () { return { supported: true, on: false, here: true }; });
    }
    return NSStore.meta('autosave').then(function (n) {
      return n && n.name ? { supported: true, on: true, elsewhere: true, allowed: !n.paused, name: n.name, file: 'NSBiz Masters.nsbiz', last: n.last || 0, host: n.host || '' } : { supported: true, on: false };
    }, function () { return { supported: true, on: false, home: false }; });
  }
  /* other files in the NSBiz folder (GST templates, filled returns): the page that keeps the folder (the App, or My data) does the
     writing; the GST screens open inside the App are pages of other sites, so they ask it by message.
     NS.folderFile(op, path, name, data): 'put' (data = Blob) -> true | false; 'find' (data = pattern text) -> { name, blob } | null */
  function fileHere(op, path, name, data) {
    if (!NS.folderSupported()) return Promise.resolve(op === 'put' ? false : null);
    return folderGet().then(function (h) {
      if (!h) return op === 'put' ? false : null;
      return h.queryPermission({ mode: 'readwrite' }).then(function (p) {
        if (p !== 'granted') return op === 'put' ? false : null;
        return nsDir(h, path).then(function (d) {
          if (op === 'put') return putFile(d, name, data).then(function () { return true; });
          var re = new RegExp(data, 'i');
          return names(d).then(function (L) {
            var hit = L.filter(function (n) { return re.test(n); }).sort().pop();
            return hit ? d.getFileHandle(hit).then(function (fh) { return fh.getFile(); }).then(function (f) { return { name: hit, blob: f }; }) : null;
          });
        });
      });
    }).catch(function () { return op === 'put' ? false : null; });
  }
  var FF = { n: 0, wait: {} };
  NS.folderFile = function (op, path, name, data) {
    if (NS.folderHere()) return fileHere(op, path, name, data);
    if (window.top === window) return Promise.resolve(op === 'put' ? false : null);
    return new Promise(function (res) {
      var id = 'f' + (++FF.n) + '-' + Date.now(), t = setTimeout(function () { delete FF.wait[id]; res(op === 'put' ? false : null); }, 6000);
      FF.wait[id] = function (v) { clearTimeout(t); res(v); };
      try { window.top.postMessage({ nsf: op, id: id, path: path, name: name, data: data }, '*'); } catch (e) { clearTimeout(t); res(op === 'put' ? false : null); }
    });
  };
  window.addEventListener('message', function (e) {
    var m = e.data; if (!m || typeof m !== 'object') return;
    if (m.nsfr && FF.wait[m.nsfr]) { var f = FF.wait[m.nsfr]; delete FF.wait[m.nsfr]; f(m.res); return; }
    if (!m.nsf || !m.id || !NS.folderHere() || !e.source) return;
    var host = ''; try { host = new URL(e.origin).hostname; } catch (x) { return; }
    if (!/(^|\.)niveshsahayak\.in$|^localhost$|^127\.0\.0\.1$/.test(host) || !/^(put|find)$/.test(m.nsf) || !Array.isArray(m.path)) return;
    fileHere(m.nsf, m.path.slice(0, 4), String(m.name || ''), m.data).then(function (r) { e.source.postMessage({ nsfr: m.id, res: r }, e.origin); });
  });
  /* after a save: the App or My data writes the file a moment later */
  NS.folderWrite = function () { afSoon(); return Promise.resolve(true); };

  /* "Auto save paused" (the browser wants its OK again, e.g. after a restart): one slim bar, only on the page that can give it */
  function afBar(key) {
    var bar = NS.$('#ns-afbar');
    if (!key) { if (bar) bar.remove(); return; }
    if (bar || !document.body || afBar.later || window.top !== window) return;
    bar = NS.el('div', { id: 'ns-afbar', class: 'remind', role: 'status' });
    bar.innerHTML = '<div class="wrap"><span></span><button type="button" class="btn" data-act="folder-allow"></button><button type="button" class="btn" data-act="af-later"></button></div>';
    NS.$('span', bar).textContent = NS.t(key);
    NS.$('[data-act="folder-allow"]', bar).textContent = NS.t('oa.resume');
    NS.$('[data-act="af-later"]', bar).textContent = NS.t('later');
    var at = NS.$('#main') || document.body;
    at.insertBefore(bar, at.firstChild);
  }
  /* a change in this tab (store.js 'ns-saved') or anywhere else (the data home's 'chg'): write the file a moment later */
  document.addEventListener('ns-saved', function () { afSoon(); });
  document.addEventListener('ns-autosave', function (e) { if (e.detail === 'chg') afSoon(); });
  /* start: the App and My data write once (changes made while they were closed), and open the auto save part when asked to */
  function folderStart() {
    if (window.top !== window || !window.NSStore) return;
    if (NS.addon.here()) NSStore.ready().then(function () { NS.addonStart(); afSoon(800); }).catch(function () {});   /* the add-on: summary + settings, then one run */
    if (!NS.folderSupported()) { if (AF_OPEN && NS.folderHere() && NS.openMyData) { NS._mdTab = 'af'; NS.openMyData(); } return; }
    if (!NS.folderHere()) {
      /* an older version kept a folder on each site: those can't be used any more, forget them quietly */
      if (location.origin !== HOME.origin) folderGet().then(function (h) { if (h) folderSet(null); }).catch(function () {});
      return;
    }
    NSStore.ready().then(function () {
      return folderGet().then(function (h) { if (h) afSoon(200); });
    }).then(function () {
      if (AF_OPEN && NS.openMyData) { NS._mdTab = 'af'; NS.openMyData(); }
    }).catch(function () {});
  }
  if (document.readyState === 'complete') setTimeout(folderStart, 1500); else window.addEventListener('load', function () { setTimeout(folderStart, 1500); });
  /* browsers that cannot keep a folder: if the person switched it on, a backup file goes to Downloads once a day (App or My data open) */
  function autoDl(now) {
    if (NS.folderSupported() || !NS.folderHere() || !window.NSStore || NS.addon.on) return;   /* the add-on saves by itself */
    Promise.all([NSStore.meta('autodl'), NSStore.meta('lastBackup'), NSStore.list('doc'), NSStore.list('party')]).then(function (r) {
      if (!r[0] || (!r[2].length && !r[3].length)) return;
      if (!now && Date.now() - (r[1] || 0) < 20 * 36e5) return;
      return NS.downloadBackup();
    }).catch(function () {});
  }
  if (window.top === window) { setTimeout(function () { autoDl(); }, 6000); setInterval(function () { autoDl(); }, 36e5); }
  /* Safari and every browser on an iPhone or iPad (all use Safari's engine) keep a separate store of data for each website address,
     so billing., quotation. and my. do not see each other's records there. Inside the App all tools share one store: say so, once. */
  NS.splitStore = function () { var ua = navigator.userAgent; return /AppleWebKit/.test(ua) && !/Chrome\/|Chromium\/|Edg\//.test(ua); };
  function splitNote() {
    if (!NS.splitStore() || window.top !== window || appTop() || !window.NSStore || NS.$('#ns-wknote')) return;
    try { if (localStorage.getItem('ns-wk-note')) return; } catch (e) { return; }
    var a = NS.$('#ns-side a[data-ic=app]'), base = a ? a.href : 'https://app.niveshsahayak.in/', site = location.hostname.split('.')[0];
    var go = location.origin === HOME.origin || !/niveshsahayak\.in$/.test(location.hostname) ? base : base.replace(/\/?$/, '/') + '#do/' + site + '/';
    var bar = NS.el('div', { id: 'ns-wknote', class: 'remind', role: 'note' });
    bar.innerHTML = '<div class="wrap"><span></span><a class="btn primary" data-ic="app"></a><button type="button" class="btn" data-wk-ok data-ic="check"></button></div>';
    NS.$('span', bar).textContent = NS.t('wk.note'); var l = NS.$('a', bar); l.href = go; l.textContent = NS.t('wk.open');
    NS.$('[data-wk-ok]', bar).textContent = NS.t('wk.ok');
    NS.$('[data-wk-ok]', bar).onclick = function () { try { localStorage.setItem('ns-wk-note', '1'); } catch (e) {} bar.remove(); };
    var at = NS.$('#main') || document.body; at.insertBefore(bar, at.firstChild);
  }
  if (document.readyState === 'complete') setTimeout(splitNote, 1200); else window.addEventListener('load', function () { setTimeout(splitNote, 1200); });

  /* ---------- backup first (owner 17 Dec 2026): books must survive "clear browsing data" or a lost phone.
     Two moments, both on the App's own page only and never blocking anything:
     1) once, as soon as a business exists and before its first entry: choose a folder for the daily auto save;
     2) after real entries are saved while nothing protects them: a reminder bar at most once a day
        (once a week in browsers that cannot keep a folder, where it offers a backup file instead).
     Nothing is asked with sample data, when a folder or the add-on already saves, or when a backup was made in the last 7 days
     (a restored backup counts). Uses the same folder setting and backup as My data › Backup; only remembers when it asked. ---------- */
  var BS_APP = !!(window.NS_CFG && NS_CFG.inapp) && window.top === window, bsBusy = false, bsT = 0;
  function bsDay() { return NS.today(); }
  function bsCheck() {
    if (!BS_APP || bsBusy || !window.NSStore || document.hidden) return;
    if (document.querySelector('dialog[open]') || NS.$('#ns-bsbar')) return;   /* never over a box or form that is open */
    bsBusy = true;
    var done = function () { bsBusy = false; };
    NSStore.ready().then(function () {
      return Promise.all([NSStore.list('biz'), NSStore.meta('bkNudge'), NSStore.meta('lastBackup'), NS.folderStatus()]);
    }).then(function (r) {
      var biz = r[0] || [], nd = r[1] || {}, last = r[2] || 0, f = r[3] || {};
      if (!biz.length) return;
      if (biz.some(function (b) { return b.sample || / \(sample\)$/.test(String(b.name || '')); })) return;
      if (f.on || f.addon || (f.supported === false && f.autodl)) return;
      if (last && Date.now() - last < 7 * 864e5) return;
      var cnt = NSStore.docStat ? NSStore.docStat().then(function (st) { return st ? st.n : null; }) : Promise.resolve(null);
      return cnt.then(function (n) {
        if (n == null) return NSStore.list('doc').then(function (l) { return l.length; });
        return n;
      }).then(function (n) {
        var can = f.supported !== false;
        if (!nd.first) return bsStep(can, nd);                 /* moment 1: once, the business is there */
        if (!n) return;
        var gap = can ? 0 : 6;                                  /* folder browsers: once a day; others: once a week */
        if (nd.day && (Date.parse(bsDay()) - Date.parse(nd.day)) / 864e5 <= gap) return;
        return bsBar(can, nd);                                  /* moment 2 */
      });
    }).then(done, done);
  }
  function bsSave(nd, k) { nd[k] = k === 'first' ? Date.now() : bsDay(); return NSStore.meta('bkNudge', nd).catch(function () {}); }
  function bsAct(can) {
    var re = function () { if (NS.deskStatus) NS.deskStatus(); };
    if (can) return NS.folderPick().then(re, function () {});   /* shows "Auto-save is on" and saves the first copy at once */
    return NS.downloadBackup().then(function () { return NSStore.meta('autodl', true); }).then(function () { NS.toast(NS.t('bs.dlon')); re(); }, function () {});
  }
  function bsStep(can, nd) {
    return bsSave(nd, 'first').then(function () {
      if (!NS.ask) return bsBar(can, nd);
      return NS.ask(NS.t(can ? 'bs.step' : 'bs.stepdl'), { ok: NS.t(can ? 'bs.pick' : 'bs.dl'), no: NS.t('bs.later') }).then(function (yes) {
        if (yes) return bsAct(can);
        return bsSave(nd, 'day');                              /* "later" also means: no reminder bar today */
      });
    });
  }
  function bsBar(can, nd) {
    return bsSave(nd, 'day').then(function () {
      var bar = NS.el('div', { id: 'ns-bsbar', class: 'remind', role: 'note' });
      bar.innerHTML = '<div class="wrap"><span></span><button type="button" class="btn primary" data-bs-go></button><button type="button" class="btn" data-bs-no></button></div>';
      NS.$('span', bar).textContent = NS.t(can ? 'bs.nudge' : 'bs.nudgedl');
      var go = NS.$('[data-bs-go]', bar), no = NS.$('[data-bs-no]', bar);
      go.textContent = NS.t(can ? 'bs.pick' : 'bs.dl'); no.textContent = NS.t('bs.later');
      go.onclick = function () { bar.remove(); bsAct(can); };
      no.onclick = function () { bar.remove(); };
      var at = NS.$('#main') || document.body; at.insertBefore(bar, at.firstChild);
    });
  }
  function bsSoon(ms) { clearTimeout(bsT); bsT = setTimeout(bsCheck, ms == null ? 2500 : ms); }
  if (BS_APP) {
    document.addEventListener('ns-saved', function () { bsSoon(); });
    document.addEventListener('ns-data', function () { bsSoon(); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) bsSoon(); });
    if (document.readyState === 'complete') bsSoon(5000); else window.addEventListener('load', function () { bsSoon(5000); });
  }

  /* ---------- tool settings live in the data home too ----------
     Tools keep a few settings in this site's localStorage (turnover band, Tally ledger names, price list and barcode label layouts,
     GST calendar, profit and loss drafts, HSN band, stock report choices, recent GSTIN look-ups, last return period picked).
     Each change is also copied into the data home (meta 'prefs' = {key: {v, t}}), so it is in "Back up everything", the one auto save
     and on every site and device the backup is restored to. On load the newer side wins; values only on this site are carried in.
     Not copied: look and place (theme, language, side menu, chosen business, last screen) and unsaved drafts of a document. */
  var PREF = /^ns-(aato|tally-led|prl|bc-set|gstcal|gstcal-told|gstcal-note|pl-draft-.+|hsn-band|stock-(sv|lv|mv)|gstin-recent|c8|g1|g3|td|dash|qe|period|ageing|tb-style|lg-view|rep-col|rep-smby|pack|dens|tsize)$/;   /* ERP C-13: report choices (trial balance style, party ledger view, columnar, summary by) follow the data home too */
  var lsSet = Storage.prototype.setItem, lsDel = Storage.prototype.removeItem, prefDue = {}, prefT = 0;
  function prefStamps(v) {
    if (v) { try { lsSet.call(localStorage, 'ns-prefs-t', JSON.stringify(v)); } catch (e) {} return v; }
    try { return JSON.parse(localStorage.getItem('ns-prefs-t') || '{}') || {}; } catch (e) { return {}; }
  }
  function prefPush() {
    var due = prefDue; prefDue = {};
    if (!Object.keys(due).length || !window.NSStore) return;
    NSStore.ready().then(function (m) {
      if (m !== 'vault') { Object.assign(prefDue, due); return; }   /* the data home is not reachable: next time */
      return NSStore.meta('prefs').then(function (all) {
        all = all || {};
        Object.keys(due).forEach(function (k) { if (!all[k] || (all[k].t || 0) <= due[k].t) all[k] = due[k]; });
        return NSStore.meta('prefs', all);
      });
    }).catch(function () {});
  }
  function prefMark(k, v) {
    var t = Date.now(), st = prefStamps(); st[k] = t; prefStamps(st);
    prefDue[k] = { v: v, t: t };
    clearTimeout(prefT); prefT = setTimeout(prefPush, 800);
  }
  try {
    Storage.prototype.setItem = function (k, v) { lsSet.call(this, k, v); if (this === window.localStorage && PREF.test(k)) prefMark(k, String(v)); };
    Storage.prototype.removeItem = function (k) { lsDel.call(this, k); if (this === window.localStorage && PREF.test(k)) prefMark(k, null); };
  } catch (e) {}
  function prefPull() {
    if (!window.NSStore) return;
    NSStore.ready().then(function (m) {
      if (m !== 'vault') return;
      return NSStore.meta('prefs').then(function (all) {
        all = all || {};
        var st = prefStamps(), mine = {}, got = 0;
        for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (PREF.test(k)) mine[k] = 1; }
        Object.keys(all).forEach(function (k) {
          var r = all[k];
          if (!PREF.test(k) || !r || (st[k] || 0) >= (r.t || 0)) return;
          try { if (r.v == null) lsDel.call(localStorage, k); else lsSet.call(localStorage, k, r.v); } catch (e) { return; }
          st[k] = r.t; got++;
        });
        /* settings made here before (or while the data home was away) that it doesn't have yet: carry them in */
        Object.keys(mine).forEach(function (k) {
          if (all[k] && (all[k].t || 0) >= (st[k] || 0)) return;
          prefDue[k] = { v: localStorage.getItem(k), t: st[k] || Date.now() };
        });
        prefStamps(st);
        if (Object.keys(prefDue).length) prefPush();
        if (got) document.dispatchEvent(new CustomEvent('ns-prefs', { detail: got }));
      });
    }).catch(function () {});
  }
  NS.prefPull = prefPull;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', prefPull); else setTimeout(prefPull, 0);


  /* ---------- "My data" dialog (same on every site): a settings window with a side list of parts, each part = rows
     (name + one status line + "?" for the long help + small buttons on the right). Other files add rows/parts through NS.mdExt
     (safe.js: password backup, send to accountant, Drive sync), using NS.mdRow and the panes [data-md-pane=ov|bk|af|ac]. ---------- */
  var mdTip = 0;
  NS.mdRow = function (label, status, tip, btns) {
    var E = NS.esc, id = tip ? 'md-tip-' + (++mdTip) : '';
    return '<div class="md-row"><div class="md-rl"><b>' + E(label) + '</b>' +
      (tip ? '<button type="button" class="hp-q" data-md-tip aria-expanded="false" aria-controls="' + id + '" aria-label="' + E(NS.t('hp.btn', { what: label })) + '" title="' + E(NS.t('hp.btn', { what: label })) + '">?</button>' : '') +
      (status ? '<span class="md-st">' + status + '</span>' : '') +
      (tip ? '<p class="hp-tip" id="' + id + '" hidden>' + E(tip) + '</p>' : '') + '</div>' +
      (btns ? '<div class="md-rb">' + btns + '</div>' : '') + '</div>';
  };
  NS.openMyData = function () {
    var dlg = NS.$('#ns-mydata');
    if (!dlg) return;
    var body = NS.$('[data-mydata-body]', dlg);
    dlg.classList.add('md-dlg');
    if (!dlg.open) {
      body.innerHTML = '<p class="soft">' + NS.esc(NS.t('md.loading')) + '</p>';
      /* still waiting after 8 s: say so and offer a reload (another tab holding the data home, a stuck connection) */
      clearTimeout(NS._mdSlow); NS._mdSlow = setTimeout(function () {
        if (!dlg.open || !/md-loading|^<p class="soft">/.test(body.innerHTML) || NS.$('.md-wrap', body)) return;
        body.innerHTML = '<p class="note">' + NS.esc(NS.t('md.slow')) + '</p><div class="md-bar"><button type="button" class="btn sm primary" data-md-reload>' + NS.esc(NS.t('md.reload')) + '</button></div>';
        var rb = NS.$('[data-md-reload]', body); if (rb) rb.addEventListener('click', function () { location.reload(); });
      }, 8000);
      if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    }
    Promise.all(['biz', 'party', 'item', 'doc'].map(function (s) { return NSStore.list(s); })).then(function (r) {
      return Promise.all([NS.folderStatus(), NSStore.meta('lastBackup')]).then(function (x) { return [r, x[0], x[1]]; });
    }).then(function (all) {
      var r = all[0], f = all[1], last = all[2];
      var shared = NSStore.mode() === 'vault';
      var T = NS.t, E = NS.esc, B = function (act, key, pri) { return '<button type="button" class="btn sm' + (pri ? ' primary' : '') + '" data-act="' + act + '">' + E(T(key)) + '</button>'; };
      var lastTxt = last ? new Date(last).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : T('md.never');
      var on = '<i class="md-dot on"></i>', off = '<i class="md-dot"></i>', warn = '<i class="md-dot warn"></i>';
      var fTxt = !f.supported ? '' : f.home === false ? warn + E(T('oa.nohome')) : f.on ? (f.allowed ? on + E(T('md2.on')) : warn + E(T('md2.ask'))) + ' · <bdi class="mono">' + E(f.name) + '</bdi>' +
        (f.elsewhere && f.host ? ' · ' + E(T('oa.by', { host: f.host })) : '') : off + E(T('md2.off'));
      /* the one auto save: chosen and written by the App (or My data); elsewhere the buttons open the App in a new tab (↗) */
      var here = NS.folderHere(), away = here ? '' : ' ↗';
      var FB = function (act, key, pri) { return '<button type="button" class="btn sm' + (pri ? ' primary' : '') + '" data-act="' + act + '">' + E(T(key)) + away + '</button>'; };
      /* phones and tablets: the part is still there, saying auto save is for computers (the button "Auto-save and storage" opens it) */
      var dlRow = '<label class="md-chk"><input type="checkbox" data-autodl' + (f.autodl ? ' checked' : '') + '> <b>' + E(T('oa.dl')) + '</b></label><p class="soft">' + E(T('oa.dlp')) + '</p>';
      var instTip = f.supported && f.on && here && !NS.isInstalled() ? '<p class="note">' + E(T('oa.inst2', { b: NS.browserName() || T('oa.thisbr') })) + ' <button type="button" class="btn sm" data-desk-install>' + E(T('desk.install')) + '</button></p>' : '';
      var when = function (t) { return new Date(t).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }); };
      var addPane = f.addon ? NS.mdRow(T('ax.t'), on + E(T('md2.on')) + ' · <bdi class="mono">' + E(f.name) + '</bdi>' + (f.last ? '<br>' + E(T('md.last')) + ' ' + E(when(f.last)) : ''),
          T('ax.tip'), B('addon-show', 'ax.open', 1) + B('addon-now', 'ax.now') + B('addon-restore', 'ax.restore')) +
        (f.canFolder ? '<p class="soft">' + E(T('ax.folder')) + '</p><div class="md-bar">' + FB('folder-pick', 'md.choose') + '</div>' : '') : '';
      /* no add-on yet: offer it where its store listing is live (NS.addonStores, by browser name) */
      var store = !f.addon && NS.onComputer() && NS.addonStores[NS.browserName()];
      var getPane = store ? '<p class="note">' + E(T('ax.get', { b: NS.browserName() })) + ' <a class="btn sm" href="' + store + '" target="_blank" rel="noopener">' + E(T('ax.getbtn', { b: NS.browserName() })) + ' ↗</a></p>' : '';
      var afPane = f.addon ? addPane : !f.supported ? '<p>' + off + E(T('ux.af.pc')) + '</p><div class="md-bar">' + B('backup', 'md.save', 1) + '</div>' + dlRow : instTip + NS.mdRow(T('oa.t'), fTxt + (f.on && f.last ? '<br>' + E(T('md.last')) + ' ' + E(new Date(f.last).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })) : ''),
          (f.on ? T('oa.on', { file: f.file || BACKUP_NAME + '.json', name: f.name }) + (f.daily ? ' ' + T('oa.daily') : '') + (f.allowed ? '' : ' ' + T('oa.ask')) : T('oa.off')),
          f.home === false ? '' : f.elsewhere ? FB('folder-pick', 'oa.open', 1) : f.on ? (f.allowed ? '' : FB('folder-allow', 'md.allow', 1)) + B('folder-off', 'md.turnoff') : FB('folder-pick', 'md.choose', 1)) +
        (f.other ? '<p class="note">' + E(T('oa.other', { host: f.other.host || '' })) + '</p>' : '') +
        '<p class="soft">' + E(T('oa.all')) + ' ' + E(T(here ? 'oa.here' : 'oa.away2')) + '</p>';
      afPane = getPane + afPane;
      var restore = '<label class="btn sm">' + E(T('md.restore')) + '<input type="file" accept=".nsbiz,.json,application/json" data-act="restore" multiple hidden></label>';
      var inApp = !!(window.NSApp && NSApp.openUrl), hub = location.origin === HOME.origin ? '' : '<a class="btn sm" href="' + (inApp ? '#do/my/" data-close-box' : 'https://my.niveshsahayak.in/" target="_blank" rel="noopener"') + '>' + E(T('md2.open')) + (inApp ? '' : ' ↗') + '</a>';   /* in the App: the Data Manager opens on an App screen (owner 2026-11-18) */   /* not on the full data page itself */
      var tabs = [['ov', 'md2.ov'], ['bk', 'md2.bk'], ['af', 'md2.folder'], ['ac', 'b3.ac.t']];
      var cur = NS._mdTab && tabs.some(function (t) { return t[0] === NS._mdTab; }) ? NS._mdTab : 'ov';
      var pane = function (k, html) { return '<section class="md-pane" role="tabpanel" id="md-p-' + k + '" aria-labelledby="md-t-' + k + '" data-md-pane="' + k + '"' + (k === cur ? '' : ' hidden') + '>' + html + '</section>'; };
      body.innerHTML =
        '<div class="md-wrap"><div class="md-nav" role="tablist" aria-orientation="vertical">' + tabs.map(function (t) {
          return '<button type="button" role="tab" id="md-t-' + t[0] + '" aria-controls="md-p-' + t[0] + '" aria-selected="' + (t[0] === cur) + '" tabindex="' + (t[0] === cur ? 0 : -1) + '" data-md-tab="' + t[0] + '" data-ic="' + { ov: 'home', bk: 'data', af: 'save', ac: 'send' }[t[0]] + '">' + E(T(t[1])) + '</button>';
        }).join('') + '</div><div class="md-panes">' +
        pane('ov',
          '<table class="md-counts"><tr>' + [[r[0], 'md.biz'], [r[1], 'md.party'], [r[2], 'md.item'], [r[3], 'md.doc']].map(function (c) {
            return '<td><b>' + c[0].length + '</b><span>' + E(T(c[1])) + '</span></td>';
          }).join('') + '</tr></table>' +
          '<dl class="md-stat"><div><dt>' + E(T('md2.where')) + '</dt><dd>' + (shared ? on : warn) + E(T(shared ? 'desk.shared' : 'desk.local')) +
            '<button type="button" class="hp-q" data-md-tip aria-expanded="false" aria-controls="md-tip-w" aria-label="' + E(T('hp.btn', { what: T('md2.where') })) + '">?</button></dd></div>' +
          '<div><dt>' + E(T('md.last').replace(/[:：]\s*$/, '')) + '</dt><dd>' + (last ? on : warn) + E(lastTxt) + '</dd></div>' +
          (f.supported ? '<div><dt>' + E(T('md2.folder')) + '</dt><dd>' + fTxt + '</dd></div>' : '') + '</dl>' +
          '<p class="hp-tip" id="md-tip-w" hidden>' + E(T(shared ? 'md.shared' : 'md.local')) + '</p>' +
          '<div class="md-bar">' + B('backup', 'md.save', 1) + restore + hub + '</div>') +
        pane('bk', NS.mdRow(T('md2.file'), (last ? on : warn) + E(T('md.last')) + ' ' + E(lastTxt), T('md.move'), B('backup', 'md.save', 1) + restore)) +
        pane('af', afPane) +
        pane('ac', '') +
        '</div></div>';
      (NS.mdExt || []).forEach(function (f) { try { f(body); } catch (e) {} });   /* extra parts from other files (safe.js) */
    }).catch(function () { body.innerHTML = '<p class="note bad">' + NS.esc(NS.t('md.err')) + '</p>'; });
  };
  function mdTab(b, focus) {
    var box = b.closest('.md-wrap'), k = b.getAttribute('data-md-tab');
    NS._mdTab = k;
    NS.$$('[data-md-tab]', box).forEach(function (x) { var s = x === b; x.setAttribute('aria-selected', s); x.tabIndex = s ? 0 : -1; });
    NS.$$('.md-pane', box).forEach(function (p) { p.hidden = p.getAttribute('data-md-pane') !== k; });
    if (focus) b.focus();
  }
  document.addEventListener('keydown', function (e) {
    var b = e.target.closest && e.target.closest('[data-md-tab]');
    if (!b || !/^(Arrow(Up|Down|Left|Right)|Home|End)$/.test(e.key)) return;
    var all = NS.$$('[data-md-tab]', b.parentNode), i = all.indexOf(b), n = all.length;
    var back = e.key === 'ArrowUp' || e.key === (document.documentElement.dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft');
    i = e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : back ? (i - 1 + n) % n : (i + 1) % n;
    e.preventDefault(); mdTab(all[i], true);
  });
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-act]');
    var tb = e.target.closest && e.target.closest('[data-md-tab],[data-md-tip]');
    if (tb && tb.hasAttribute('data-md-tab')) mdTab(tb);
    else if (tb) { var tp = document.getElementById(tb.getAttribute('aria-controls')), sh = tp.hidden; tp.hidden = !sh; tb.setAttribute('aria-expanded', sh); }
    if (!t) return;
    var a = t.getAttribute('data-act');
    /* on the My data page itself, redraw it ("Last backup" changes); elsewhere open the My data box */
    if (a === 'backup') NS.downloadBackup().then(function () { if (document.getElementById('my-app')) document.dispatchEvent(new CustomEvent('ns-data')); else NS.openMyData(); });
    else if (a === 'folder-pick') NS.folderPick().then(mdAgain, function () {});
    else if (a === 'folder-allow') NS.folderAllow().then(mdAgain);
    else if (a === 'folder-off') NS.folderOff().then(mdAgain);
    else if (a === 'af-later') { afBar.later = true; afBar(null); }
    else if (a === 'addon-show') NS.addon.show().catch(function () { NS.toast(NS.t('ax.fail'), 'bad'); });
    else if (a === 'addon-now') { t.disabled = true; NS.addon.now().then(function (st) { NS.toast(NS.t(st === 'ok' ? 'ax.saved' : 'ax.fail'), st === 'ok' ? '' : 'bad'); mdAgain(); }); }
    else if (a === 'addon-restore') NS.addonRestore().then(mdAgain, function () {});
    else if (a === 'my-data') { NS._mdTab = t.getAttribute('data-tab') || 'ov'; NS.openMyData(); }
    else if (a === 'remind-later') { var r = NS.$('#ns-remind'); if (r) r.hidden = true; NSStore.meta('remindLater', Date.now() + 3 * 864e5); }
  });
  function mdAgain() { if (NS.$('#ns-mydata[open]')) NS.openMyData(); }
  document.addEventListener('change', function (e) {
    if (!e.target.matches || !e.target.matches('[data-autodl]')) return;
    var on = e.target.checked;
    NSStore.meta('autodl', on ? true : null).then(function () { NS.toast(NS.t(on ? 'oa.dlon' : 'oa.dloff')); if (on) autoDl(true); });
  });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.getAttribute && t.getAttribute('data-act') === 'restore' && t.files && t.files[0]) {
      /* on the My data page itself the page shows the result; the My data box opens only on other pages (round C) */
      var fl = [].slice.call(t.files);   /* several year files at once: each is merged by id */
      fl.slice(1).reduce(function (q, f) { return q.then(function () { return NS.restoreFromFile(f); }); }, NS.restoreFromFile(fl[0])).then(function () { if (NS.onRestore) NS.onRestore(); if (!document.getElementById('my-app')) NS.openMyData(); }, function () {});
      t.value = '';
    }
  });

  /* the maker's button bar stays under the header on computers (doc.css): keep --hd-h = the header's height, and mark the
     bar .stuck once it has reached the top so it gets a line under it */
  (function () {
    function hdH() {
      var hd = document.querySelector('header.hd'), h = hd && hd.getClientRects().length && /sticky|fixed/.test(getComputedStyle(hd).position) ? hd.offsetHeight : 0;
      document.documentElement.style.setProperty('--hd-h', h + 'px');
      /* software round 2: the maker's toolbar at the top (computers, own site): the preview keeps clear of it */
      var tb = document.querySelector('html.sw2:not(.embed) #tool>.actions');
      if (tb && getComputedStyle(tb).position === 'sticky') document.documentElement.style.setProperty('--tb-h', tb.offsetHeight + 'px');
    }
    function stuck() {
      var bar = document.querySelector('.tool-top');
      if (!bar) return;
      var top = parseFloat(getComputedStyle(bar).top) || 0, on = getComputedStyle(bar).position === 'sticky';
      if (on) document.documentElement.style.setProperty('--bar-h', bar.offsetHeight + 'px');
      bar.classList.toggle('stuck', on && window.scrollY > 0 && bar.getBoundingClientRect().top <= top + 16);
    }
    /* phones: the bottom bar (.actions) also gets New and Saved; a copy (.act-x) that presses the real button and follows its words */
    function bottomBar() {
      var acts = document.querySelector('#tool .actions'), top = document.querySelector('#tool .tool-top');
      if (!acts || !top || acts.querySelector('.act-x')) return;
      ['history', 'new'].forEach(function (k) {
        var orig = top.querySelector('[data-do="' + k + '"]');
        if (!orig) return;
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'btn act-x'; b.setAttribute('data-noic', ''); b.setAttribute('data-act', k);
        var copy = function () { b.innerHTML = orig.innerHTML; };
        copy(); new MutationObserver(copy).observe(orig, { childList: true, subtree: true, characterData: true });
        b.addEventListener('click', function () { orig.click(); });
        acts.insertBefore(b, acts.firstChild);
      });
    }
    function go() { hdH(); stuck(); bottomBar(); }
    window.addEventListener('scroll', stuck, { passive: true });
    window.addEventListener('resize', go);
    if (window.ResizeObserver) document.addEventListener('DOMContentLoaded', function () { var hd = document.querySelector('header.hd'); if (hd) new ResizeObserver(go).observe(hd); });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  })();

  /* the business a new document starts with: the default chosen in Settings, or the only one saved (a first visitor who
     added one business should not have to pick it) */
  NS.defaultBiz = function (cfg) {
    /* the App's copy of a maker (or a link with ?biz=<id>) starts with the business chosen in the App, not the default */
    var want = new URLSearchParams(location.search).get('biz') || ((window.NS_CFG || {}).inApp ? NS.curBiz() : '');
    var pick = want ? NSStore.get('biz', want).catch(function () {}) : Promise.resolve();
    return pick.then(function (b) {
      if (b) return b;
      if (cfg && cfg.defBiz) return NSStore.get('biz', cfg.defBiz).catch(function () {});
      return NSStore.list('biz').then(function (l) { return l && l.length === 1 ? l[0] : undefined; }, function () {});
    });
  };
  /* the business the App works in, kept PER TAB (sessionStorage; frames of the App share it): switching business in one tab
     must never move another tab's entries to that business. localStorage only gives a new tab its starting choice. */
  NS.curBiz = function () {
    var v = '';
    try { v = sessionStorage.getItem('ns-app-biz') || ''; } catch (e) {}
    if (!v) try { v = localStorage.getItem('ns-app-biz') || ''; if (v) sessionStorage.setItem('ns-app-biz', v); } catch (e) {}
    return v;
  };
  NS.setCurBiz = function (id) {
    try { if (id) { sessionStorage.setItem('ns-app-biz', id); localStorage.setItem('ns-app-biz', id); } else { sessionStorage.removeItem('ns-app-biz'); localStorage.removeItem('ns-app-biz'); } } catch (e) {}
  };
  /* a kept draft that points at a saved record which is gone (deleted, or removed with the sample data): null = start fresh */
  NS.liveDraft = function (dr) {
    if (!dr || !dr.id) return Promise.resolve(dr);
    return NSStore.get('doc', dr.id).then(function (r) { return r ? dr : null; }, function () { return dr; });
  };
  /* a new document's business must be a saved one: a seller no longer saved (deleted) gives way to the default.
     Resolves to the business to use instead, or null to keep the seller (nothing saved yet, or the seller is saved). */
  /* isNew: a new document, which starts with the App's business (inside the App) or ?biz=<id> when there is one */
  /* ---------- settings per business (owner, 2026-11-06): meta 'settings' keeps the shared values (the fallback, and what a new
     business starts with) plus byBiz { <business id>: { invoice, <document type>, tf, stockValue, godowns, salesmen, lockBefore, ... } }.
     Global keys stay shared: the default business, backup reminder, PIN, closed years (kept by business name), feature switches
     (kept by business id). The first time settings are read with businesses saved, each business gets a copy of the shared values
     (bizSplit), so nobody loses a number series. Read: NS.cfgFor(S, business id | seller | business) = one merged copy.
     Write: NS.cfgSave(S, business id, view) puts a view's business keys back under byBiz; NS.cfgEdit(id, fn) reads, edits, saves. ---------- */
  var CFG_GLOBAL = { defBiz: 1, remindDays: 1, features: 1, byBiz: 1, bizSplit: 1, pin: 1, closed: 1, prefs: 1 };
  NS.CFG_GLOBAL = CFG_GLOBAL;
  NS.bizCache = [];
  function cfgCopy(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
  /* the business id of an id, a business record or a document's seller copy (by id when it is still saved, else by name) */
  NS.bizIdOf = function (who, list) {
    if (!who) return '';
    list = list || NS.bizCache || [];
    if (typeof who === 'string') return who;
    if (who.id && list.some(function (b) { return b.id === who.id; })) return who.id;
    var nm = String(who.name || '').trim().toLowerCase();
    var b = nm && list.filter(function (x) { return String(x.name || '').trim().toLowerCase() === nm; })[0];
    return b ? b.id : '';
  };
  NS.cfgFor = function (S, who, list) {
    S = S || {};
    var id = NS.bizIdOf(who, list), own = id && S.byBiz && S.byBiz[id] || {}, o = cfgCopy(S) || {};
    Object.keys(own).forEach(function (k) { if (!CFG_GLOBAL[k]) o[k] = cfgCopy(own[k]); });
    delete o.byBiz; delete o.bizSplit;
    Object.defineProperty(o, '_biz', { value: id, enumerable: false });
    return o;
  };
  NS.cfgSave = function (S, id, view) {
    Object.keys(view || {}).forEach(function (k) {
      if (k === 'byBiz' || k === 'bizSplit' || k.charAt(0) === '_') return;
      if (CFG_GLOBAL[k] || !id) S[k] = cfgCopy(view[k]);
      else { S.byBiz = S.byBiz || {}; (S.byBiz[id] = S.byBiz[id] || {})[k] = cfgCopy(view[k]); }
    });
    return S;
  };
  /* one-time copy of the shared values into every saved business (true when something changed) */
  NS.cfgSplit = function (S, list) {
    if (!S || S.bizSplit || !list || !list.length) return false;
    S.byBiz = S.byBiz || {};
    list.forEach(function (b) {
      if (!b || !b.id) return;
      var own = S.byBiz[b.id] = S.byBiz[b.id] || {};
      Object.keys(S).forEach(function (k) { if (!CFG_GLOBAL[k] && k.charAt(0) !== '_' && !(k in own)) own[k] = cfgCopy(S[k]); });
    });
    S.bizSplit = 1;
    return true;
  };
  /* settings for the pages: reads them with the saved businesses (kept in NS.bizCache), splits once, gives the stored record */
  NS.loadCfg = function () {
    return Promise.all([NSStore.meta('settings'), NSStore.list('biz')]).then(function (r) {
      var S = r[0] || {}; NS.bizCache = r[1] || [];
      if (NS.cfgSplit(S, NS.bizCache)) return NSStore.meta('settings', S).then(function () { return S; }, function () { return S; });
      return S;
    });
  };
  /* ---------- A-15 (ERP Round 2, r2-billwise): credit limit and overdue bills, checked before every credit sale ----------
     party record: climit, cdays, cgrace (days after the due date before a bill counts as late), cpolicy 'warn' (ask) | 'block' (refuse).
     NS.creditAsk(business name, party name, amount added, date, id of the record being changed) -> Promise (rejects Error('cancel'));
     NS.creditAskDoc(record, id being changed): the same for any sale record, the amount = what the record puts on the party's account. */
  NS.creditAsk = function (biz, party, addAmt, date, excludeId) {
    var Bk = window.NSBooks;
    if (!Bk || !Bk.creditCheck || !String(party || '').trim() || !window.NSStore) return Promise.resolve();
    return Promise.all([NSStore.list('party'), NSStore.list('doc')]).then(function (r) {
      var p = r[0].filter(function (x) { return Bk.key(x.name) === Bk.key(party); })[0];
      if (!p || !(+p.climit > 0 || +p.cdays > 0 || p.cpolicy)) return;
      var c = Bk.creditCheck(r[1], biz, p, addAmt, date || NS.today(), excludeId);
      if (!c.any) return;
      var m = [c.over ? NS.t('bw.cr_over', { name: p.name, limit: NS.money(c.limit), now: NS.money(Math.max(0, c.bal)), after: NS.money(c.after) }) : '',
        c.late ? NS.t('bw.cr_late', { name: p.name, no: c.oldest.no || '', d: c.overdueDays, a: NS.money(c.oldest.left) }) : ''].filter(Boolean).join(' ');
      if (c.block) { NS.toast(m + ' ' + NS.t('bw.cr_block', { name: p.name }), 'bad'); throw new Error('cancel'); }
      return (NS.ask ? NS.ask(m + ' ' + NS.t('bw.cr_ask')) : Promise.resolve(window.confirm(m))).then(function (ok) { if (!ok) throw new Error('cancel'); });
    });
  };
  NS.creditAskDoc = function (d, excludeId) {
    var Bk = window.NSBooks, nm = d && d.buyer && String(d.buyer.name || '').trim();
    if (!Bk || !nm) return Promise.resolve();
    var pk = 'p:' + Bk.key(nm), net = 0;
    try { Bk.postings(d).forEach(function (l) { if (l.a === pk) net += l.dr - l.cr; }); } catch (e) { return Promise.resolve(); }
    return net > 0.004 ? NS.creditAsk(d.seller && d.seller.name, nm, Math.round(net * 100) / 100, d.date, excludeId) : Promise.resolve();
  };
  NS.cfgEdit = function (who, fn, opts) {   /* opts.why: the reason kept in the edit history (A-4) */
    return NS.loadCfg().then(function (S) {
      var id = NS.bizIdOf(who), v = NS.cfgFor(S, id);
      fn(v);
      NS.cfgSave(S, id, v);
      return NSStore.meta('settings', S, opts).then(function () { return S; });
    });
  };
  /* customers, suppliers and items are shared by every business unless My data marks one "only for" a business (record.biz = id) */
  /* masters switched to "No longer used" (record.inactive) are left out of the lists offered for new vouchers (owner 19 Nov) */
  NS.active = function (list) { return (list || []).filter(function (x) { return !x || !x.inactive; }); };
  NS.forBiz = function (list, who) {
    var id = NS.bizIdOf(who);
    return (list || []).filter(function (x) { return !x || !x.biz || !id || x.biz === id; });
  };
  NS.liveSeller = function (seller, cfg, isNew) {
    var nm = String(seller && seller.name || '').trim().toLowerCase();
    function same(b) { return String(b.name || '').trim().toLowerCase() === nm; }
    return NSStore.list('biz').then(function (l) {
      if (!l || !l.length) return null;
      var want = isNew && (new URLSearchParams(location.search).get('biz') || ((window.NS_CFG || {}).inApp ? NS.curBiz() : ''));
      var w = want && l.filter(function (b) { return b.id === want; })[0];
      if (w) return same(w) ? null : w;
      if (nm && l.some(same)) return null;
      return NS.defaultBiz(cfg).then(function (b) { return b || null; });
    }, function () { return null; });
  };

  /* ---------- party and stock groups (data home meta 'groups' = { party: [{id, name, under}], item: [{id, name, under}] }) ----------
     Party groups sit under the two built-ins 'debtors' (Customers) and 'creditors' (Suppliers), which are never stored; a stored
     group's under is a built-in (top group) or a top group's id (sub-group, one level). Item groups: under '' (top) or a top group's id.
     A party with no (or an unknown) group is in the built-in for its role; an item with no group is found by its cat text.
     partyGroup / itemGroup return { id, name, top, under }: top = the built-in for a party ('debtors' | 'creditors'), the top item
     group for an item ('' when the item has no group). */
  var GB = { debtors: ['grp.debtors', 'Sundry Debtors'], creditors: ['grp.creditors', 'Sundry Creditors'] };
  function gName(id) { var v = NS.t ? NS.t(GB[id][0]) : ''; return v && v !== GB[id][0] ? v : GB[id][1]; }
  NS.groupsOf = function (meta, kind) {
    var own = ((meta && meta[kind]) || []).filter(function (g) { return g && g.id && String(g.name || '').trim(); });
    if (kind !== 'party') return own.slice();
    return [{ id: 'debtors', name: gName('debtors'), under: '', builtin: true }, { id: 'creditors', name: gName('creditors'), under: '', builtin: true }].concat(own);
  };
  function gFind(list, id) { return list.filter(function (g) { return g.id === id; })[0]; }
  function gOut(list, g, party) {
    var up = g.under ? gFind(list, g.under) : null, top = party ? (g.builtin ? g.id : up && up.builtin ? up.id : up && up.under || 'debtors') : (up ? up.id : g.id);
    return { id: g.id, name: g.name, top: top, under: g.under || '' };
  }
  NS.partyGroup = function (p, meta) {
    var list = NS.groupsOf(meta, 'party'), g = p && p.group && gFind(list, p.group);
    if (!g) g = gFind(list, p && p.role === 'supplier' ? 'creditors' : 'debtors');
    return gOut(list, g, true);
  };
  NS.itemGroup = function (it, meta) {
    var list = NS.groupsOf(meta, 'item'), g = it && it.group && gFind(list, it.group), c = String(it && it.cat || '').trim().toLowerCase();
    if (!g && c) g = list.filter(function (x) { return String(x.name).trim().toLowerCase() === c; })[0];
    return g ? gOut(list, g, false) : { id: '', name: '', top: '', under: '' };
  };


  /* ---------- dispatch masters (owner 19 Nov: "a Transporter master so dispatch details fill by themselves, and saved vehicle details reused
     later, as Evershine does"). Data home meta 'dispatch' = { tr: [{ id, name, tid, phone, addr }], veh: [{ id, no, type, owner, driver, dphone, tr }] },
     shared by every business like the other masters; made and changed in Masters (masters.js) or remembered by themselves.
     Every dispatch box of every tool takes part without its own code, found by its id: vehicle  ...veh / dpveh, transporter  ...tname / dptname,
     transporter ID  ...tid, driver  ...driver, driver phone  ...dphone. Typing offers the saved ones; picking a vehicle fills its transporter,
     transporter ID and driver (only boxes still empty); a vehicle or transporter typed for the first time is saved for next time. ---------- */
  var DSP = null, dspAsk = null;
  NS.dispatch = function (fresh) { if (DSP && !fresh) return Promise.resolve(DSP); if (!window.NSStore) return Promise.resolve({ tr: [], veh: [] }); return (dspAsk = NSStore.meta('dispatch').then(function (m) { DSP = { tr: (m && m.tr) || [], veh: (m && m.veh) || [] }; return DSP; }, function () { return DSP || { tr: [], veh: [] }; })); };
  NS.dispatchSave = function (fn) { return NS.dispatch(true).then(function (D) { fn(D); return NSStore.meta('dispatch', { tr: D.tr, veh: D.veh }).then(function () { DSP = D; return D; }); }); };
  /* e-way bill transaction types (owner 23 Nov): the user chooses; empty = worked out (Bill To - Ship To when shipping elsewhere) */
  NS.EWB_TT = [['', 'Auto (Regular, or Bill To - Ship To)'], ['1', 'Regular'], ['2', 'Bill To - Ship To'], ['3', 'Bill From - Dispatch From'], ['4', 'Combination of 2 and 3']];
  /* the portal's e-way bill date ("23/11/2026 10:15:00 AM" or 2026-11-23...) as yyyy-mm-dd for a date box */
  NS.ewbDay = function (v) { v = String(v || '').trim(); var m = v.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return m[0]; m = v.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/); return m ? m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) : ''; };
  /* GST rates a bill line may carry on a date (same list as docs.js RATE_SETS: 28% left on 1 Feb 2026, 40% and 1.5% came on 22 Sep 2025) */
  NS.gstRatesFor = function (date) { var S = [['2026-02-01', [0, 0.1, 0.25, 1.5, 3, 5, 12, 18, 40]], ['2025-09-22', [0, 0.1, 0.25, 1.5, 3, 5, 12, 18, 28, 40]], ['', [0, 0.1, 0.25, 3, 5, 12, 18, 28]]];
    return S.filter(function (r) { return String(date || '') >= r[0]; })[0][1]; };
  NS.noPick = function (text) {
    var s = String(text || '').trim(); if (!s) return function () { return true; };
    var nums = [], full = [], ok = true;
    s.split(/[,;]+/).forEach(function (p) {
      p = p.trim(); if (!p) return; var m = /^(\d+)\s*(?:-|to)\s*(\d+)$/i.exec(p), n = /^\d+$/.test(p);
      if (m) { var a = +m[1], b = +m[2]; if (a > b) { var c = a; a = b; b = c; } nums.push([a, b]); } else if (n) nums.push([+p, +p]); else if (/[A-Za-z/\\]/.test(p)) full.push(p.replace(/\s+/g, '').toUpperCase()); else ok = false;
    });
    if (!ok || !nums.length && !full.length) return null;
    return function (no) { var t = String(no || '').replace(/\s+/g, '').toUpperCase(); if (full.indexOf(t) >= 0) return true; var m = /(\d+)\D*$/.exec(t); if (!m) return false; var k = +m[1]; return nums.some(function (r) { return k >= r[0] && k <= r[1]; }); };
  };
  NS.vehNo = function (v) { return String(v || '').toUpperCase().replace(/[\s.\-]/g, ''); };
  var DKIND = [['veh', /(^|-)(veh|dpveh)$/], ['tname', /(^|-)(tname|dptname)$/], ['tid', /(^|-)tid$/], ['driver', /(^|-)driver$/], ['dphone', /(^|-)dphone$/]];
  function dKind(el) { var id = el && el.id || ''; for (var i = 0; i < DKIND.length; i++) if (DKIND[i][1].test(id)) return DKIND[i][0]; return ''; }
  function dBox(el) { return el.closest('fieldset,details,.fg,form,dialog') || document; }
  function dFind(box, kind) { var all = box.querySelectorAll('input'); for (var i = 0; i < all.length; i++) if (dKind(all[i]) === kind) return all[i]; return null; }
  function dSet(x, v) { if (!x || !v || String(x.value || '').trim()) return; x.value = v; x.dispatchEvent(new Event('input', { bubbles: true })); x.dispatchEvent(new Event('change', { bubbles: true })); }
  function dList(kind, D) {
    var id = 'ns-dl-' + kind, dl = document.getElementById(id);
    if (!dl) { dl = document.createElement('datalist'); dl.id = id; document.body.appendChild(dl); }
    var opts = kind === 'veh' ? D.veh.map(function (v) { return [v.no, [v.type, v.driver].filter(Boolean).join(' · ')]; }) : kind === 'tname' ? D.tr.map(function (t) { return [t.name, t.tid || '']; }) :
      kind === 'tid' ? D.tr.filter(function (t) { return t.tid; }).map(function (t) { return [t.tid, t.name]; }) : kind === 'driver' ? D.veh.filter(function (v) { return v.driver; }).map(function (v) { return [v.driver, v.no]; }) : [];
    dl.innerHTML = opts.map(function (o) { return '<option value="' + NS.esc(o[0]) + '"' + (o[1] ? ' label="' + NS.esc(o[1]) + '"' : '') + '>'; }).join('');
    return id;
  }
  document.addEventListener('focusin', function (e) {
    var el = e.target, k = el && el.tagName === 'INPUT' && dKind(el); if (!k || k === 'dphone') return;
    NS.dispatch().then(function (D) { var id = dList(k, D); if (!el.getAttribute('list')) el.setAttribute('list', id); });
  });
  document.addEventListener('change', function (e) {
    var el = e.target, k = el && el.tagName === 'INPUT' && dKind(el), val = String(el && el.value || '').trim(); if (!k || !val || !window.NSStore) return;
    var box = dBox(el);
    NS.dispatch().then(function (D) {
      if (k === 'veh') {
        var no = NS.vehNo(val), v = D.veh.filter(function (x) { return NS.vehNo(x.no) === no; })[0];
        if (el.value !== no && /^[A-Z]{2}\d/.test(no)) { el.value = no; el.dispatchEvent(new Event('input', { bubbles: true })); }
        if (v) { dSet(dFind(box, 'driver'), v.driver); dSet(dFind(box, 'dphone'), v.dphone); return; }   /* owner 23 Nov: a vehicle never fills the transporter */
        if (!/^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{3,4}$|^(TR|BH)/.test(no)) return;   /* only a real vehicle number is remembered */
        var tn = dFind(box, 'tname'), tr = tn && D.tr.filter(function (x) { return NS.key0(x.name) === NS.key0(tn.value); })[0], dr = dFind(box, 'driver'), dp = dFind(box, 'dphone');
        return NS.dispatchSave(function (M) { if (!M.veh.some(function (x) { return NS.vehNo(x.no) === no; })) M.veh.push({ id: 'v' + Date.now().toString(36), no: no, tr: '', driver: dr ? dr.value.trim() : '', dphone: dp ? dp.value.trim() : '' }); });
      }
      if (k === 'tname' || k === 'tid') {
        var t2 = k === 'tname' ? D.tr.filter(function (x) { return NS.key0(x.name) === NS.key0(val); })[0] : D.tr.filter(function (x) { return String(x.tid || '').toUpperCase() === val.toUpperCase(); })[0];
        if (t2) { dSet(dFind(box, 'tname'), t2.name); dSet(dFind(box, 'tid'), t2.tid); return; }
        if (k !== 'tname') return;
        var ti = dFind(box, 'tid');
        var vi = dFind(box, 'veh'), vno = vi ? NS.vehNo(vi.value) : '';
        return NS.dispatchSave(function (M) {
          var t3 = M.tr.filter(function (x) { return NS.key0(x.name) === NS.key0(val); })[0];
          if (!t3) { t3 = { id: 't' + Date.now().toString(36), name: val, tid: ti ? ti.value.trim().toUpperCase() : '' }; M.tr.push(t3); }
        });
      }
    });
  });
  NS.key0 = function (s) { return String(s || '').trim().toLowerCase().replace(/\s+/g, ' '); };

  /* ---------- one sponsor card (only where the page has a slot) ---------- */
  var RIVAL = /invoice|billing|bill\s?book|accounting|gst\s?software|vyapar|khatabook|zoho|tally|busy|marg|quickbooks|refrens|swipe/i;
  /* which company a sponsor card is for: cards open an offer page on promo.niveshsahayak.in/offers/<company-offer>/ (28 Dec 2026), so the company is the first word of that page name */
  /* sw.js sends a page it could not fetch back to the browser as ?nosw=1 (29 Dec 2026): take the mark off the address */
  try { if (/[?&]nosw=1/.test(location.search) && history.replaceState) history.replaceState(history.state, '', location.pathname + location.search.replace(/[?&]nosw=1/, '').replace(/^&/, '?') + location.hash); } catch (e) {}
  NS.sponsorKey = function (u) { try { var x = new URL(u), m = /^promo\.niveshsahayak\.in$/.test(x.hostname) && x.pathname.match(/^\/offers\/([a-z0-9]+)/); return m ? 'offer:' + m[1] : x.hostname.replace(/^www[.]/, ''); } catch (e) { return u; } };
  /* one sponsor card into a box (owner 8 Dec 2026: inside the App, help shows sponsor cards only, never Google ads):
     used by the Help panel; n = which card of the shuffled list (two boxes on one screen show different cards) */
  var spList = null;
  /* under every sponsor card (owner 1 Jan 2027; before, only the last card of a page had it) */
  function promoLine() { return '<p class="sp-promo"><a href="https://promo.niveshsahayak.in/" target="_blank" rel="noopener">' + NS.esc(NS.t('sp.promo')) + ' →</a></p>'; }
  NS.sponsorInto = function (box, n, fresh) {   /* fresh: never a company already on the page */
    if (!box || document.documentElement.classList.contains('lic-s')) return;
    var india = /Calcutta|Kolkata/.test((Intl.DateTimeFormat().resolvedOptions() || {}).timeZone || '');
    (spList || (spList = fetch('https://share.groupchaton.com/promos.json', { mode: 'cors' }).then(function (r) { return r.json(); }).then(function (j) {
      var l = (j.promos || []).filter(function (p) { return p && p.href && !((p.own || p.family) && p.family !== 'designs') && !(p.india && !india) && !RIVAL.test([p.title, p.line, p.href].join(' ')); });
      for (var k = l.length - 1; k > 0; k--) { var r = Math.floor(Math.random() * (k + 1)), x = l[k]; l[k] = l[r]; l[r] = x; }
      var hosts = {};   /* one card per advertiser, so cards next to each other are never the same company */
      return l.filter(function (p) { var h = NS.sponsorKey(p.href); if (hosts[h]) return false; hosts[h] = 1; return true; });
    }).catch(function () { return []; }))).then(function (l) {
      var on = fresh ? NS.sponsorOn() : null, p = fresh ? l.filter(function (x) { return !on[NS.sponsorKey(x.href)]; })[0] : l[(n || 0) % Math.max(1, l.length)];
      if (!p || !box.isConnected) { box.remove(); return; }
      var img = p.imgs && p.imgs.length ? p.imgs[Math.floor(Math.random() * p.imgs.length)] : (p.img_icon || '');
      box.innerHTML = '<a class="sponsor" href="' + NS.esc(p.href) + '" target="_blank" rel="' + (p.own ? 'noopener' : 'sponsored noopener') + '">' +
        (img ? '<img src="' + NS.esc(img) + '" alt="" loading="lazy" width="96" height="96">' : '') +
        '<span><small>' + NS.esc(p.tag || NS.t('sp.label')) + '</small><b>' + NS.esc(p.title || '') + '</b>' + (p.line ? '<span>' + NS.esc(p.line) + '</span>' : '') + (p.small ? '<span class="sp-fine">' + NS.esc(p.small) + '</span>' : '') +
        (p.cta ? '<em>' + NS.esc(p.cta) + ' →</em>' : '') + '</span></a>' + promoLine();
      box.hidden = false;
    });
  };
  /* own (Ko-fi) and family (GroupChatOn sites) cards are never shown here, except Nivesh Sahayak's own website-design card
     (family 'designs', labelled with its tag, not marked sponsored); under the card a short line invites businesses to
     promote themselves (promo.niveshsahayak.in). data-sponsor="rotate" (bottom of the App) moves to the next card every 30 s */
  NS.sponsor = function () {
    /* owner 8 Dec 2026: a tool's home page has more than one place (in its reading part, below the tool): each gets a
       different card, and only the last one says "Promote it here" */
    var slots = Array.prototype.slice.call(document.querySelectorAll('[data-sponsor]')), slot = slots[0];
    if (!slot || NS._sp || document.documentElement.classList.contains('lic-s')) return;   /* a key from Nivesh Sahayak turned sponsor cards off (nskey.js) */
    NS._sp = true;
    var india = /Calcutta|Kolkata/.test((Intl.DateTimeFormat().resolvedOptions() || {}).timeZone || '');
    var card = function (p) {
      var img = p.imgs && p.imgs.length ? p.imgs[Math.floor(Math.random() * p.imgs.length)] : (p.img_icon || '');
      return '<a class="sponsor" href="' + NS.esc(p.href) + '" target="_blank" rel="' + (p.own ? 'noopener' : 'sponsored noopener') + '">' +
        (img ? '<img src="' + NS.esc(img) + '" alt="" loading="lazy" width="96" height="96">' : '') +
        '<span><small>' + NS.esc(p.tag || NS.t('sp.label')) + '</small><b>' + NS.esc(p.title || '') + '</b>' + (p.line ? '<span>' + NS.esc(p.line) + '</span>' : '') + (p.small ? '<span class="sp-fine">' + NS.esc(p.small) + '</span>' : '') +
        (p.cta ? '<em>' + NS.esc(p.cta) + ' →</em>' : '') + '</span></a>';
    };
    var show = function (list) {
      var on = NS.sponsorOn(), free = list.filter(function (p) { return !on[NS.sponsorKey(p.href)]; }); if (free.length) list = free;   /* not a company an ad place or side column already shows */
      if (slots.length > 1) {   /* several places: one card per advertiser (two Airtel offers in a row look like spam) */
        var hosts = {}, hostOf = NS.sponsorKey;
        list = list.filter(function (p) { var h = hostOf(p.href); if (hosts[h]) return false; hosts[h] = 1; return true; });
      }
      slots.slice(1).forEach(function (sl, n) {
        var last = n === slots.length - 2, p = list.length > n + 1 ? list[n + 1] : null;
        if (!p && !last) { sl.remove(); return; }   /* fewer cards than places: never the same card twice */
        var d2 = function () { sl.innerHTML = (p ? card(p) : '') + promoLine(); };
        d2(); sl.hidden = false; document.addEventListener('ns-lang', d2);
      });
      var i = 0, draw = function () { slot.innerHTML = (list.length ? card(list[i % list.length]) : '') + promoLine(); };
      draw(); slot.hidden = false;
      document.addEventListener('ns-lang', draw);
      if (slot.getAttribute('data-sponsor') !== 'rotate' || list.length < 2) return;
      setInterval(function () {
        if (document.hidden || slot.matches(':hover,:focus-within')) return;
        slot.classList.add('sp-out');
        setTimeout(function () { i++; draw(); slot.classList.remove('sp-out'); }, 250);
      }, 30000);
    };
    fetch('https://share.groupchaton.com/promos.json', { mode: 'cors' }).then(function (r) { return r.json(); }).then(function (j) {
      var list = (j.promos || []).filter(function (p) {
        if (!p || !p.href || ((p.own || p.family) && p.family !== 'designs')) return false;
        if (p.india && !india) return false;
        return !RIVAL.test([p.title, p.line, p.href].join(' '));
      });
      for (var k = list.length - 1; k > 0; k--) { var r = Math.floor(Math.random() * (k + 1)), x = list[k]; list[k] = list[r]; list[r] = x; }
      show(list);
    }).catch(function () { show([]); });
  };


  /* Sponsor cards in the side columns of reading pages (owner 1 Jan 2027: "there is space in left and right can we also show sponsor
     card there too?"): one under each column, computers only, each a different company and none that is already on the page. Never on
     legal pages, a sponsor's own offer page or the support site (build.py marks those data-nosp), never inside the App. A card that would make the
     column scroll loses its picture first, then is left out. */
  NS.sideCards = function () {
    var html = document.documentElement, shell = document.querySelector('.ab-shell:not([data-nosp])'), lesson = !shell && document.querySelector('.lx-shell');
    if (lesson) shell = lesson;   /* a Learn lesson: its own third column (owner 2 Jan 2027: "no sponsor card within lessons") */
    if (!shell || NS._sc || html.classList.contains('embed') || html.classList.contains('lic-s') || !window.matchMedia) return;
    var mq = matchMedia('(min-width:1100px) and (pointer:fine)');
    if (!mq.matches) { if (mq.addEventListener) mq.addEventListener('change', function () { NS.sideCards(); }, { once: true }); return; }
    NS._sc = true;
    var t0 = Date.now(), own = document.querySelector('#main [data-sponsor]');
    var go = function () {
      if (own && !own.querySelector('.sponsor') && Date.now() - t0 < 3000) return setTimeout(go, 250);   /* the page's own card chooses first */
      var n = 0;
      if (lesson && !shell.classList.contains('three') && Date.now() - t0 < 5000) return setTimeout(go, 250);   /* learn.js makes the two columns */
      Array.prototype.slice.call(shell.querySelectorAll(lesson ? '.lx-toc, .lx-side' : '.ab-side')).reverse().forEach(function (side) {
        if (!side.offsetWidth) return;
        var d = document.createElement('div'); d.className = lesson ? 'side-sp mid-pic' : 'side-sp';
        var fit = function () {
          /* a tall column makes the picture smaller, step by step; a card never shows without it (owner 2 Jan 2027) */
          var over = function () { return side.scrollHeight > side.clientHeight + 1; };
          if (over()) d.classList.add('mid-pic');
          if (over()) d.classList.add('sm-pic');
          if (over()) d.remove();
        };
        new MutationObserver(function (m, o) { o.disconnect(); fit(); }).observe(d, { childList: true });
        side.appendChild(d); NS.sponsorInto(d, n++, true);
      });
    };
    go();
  };
  NS.sponsorOn = function () { var k = {}; document.querySelectorAll('#main a.sponsor').forEach(function (a) { k[NS.sponsorKey(a.href)] = 1; }); return k; };

  /* ---------- Ad places on guide and help pages (owner 7 Dec 2026: AdSense on Nivesh Sahayak, Auto ads OFF, fixed places only) ----------
     Only where the page says data-adpage (build.py: guide and help pages of the tool sites; never the App, My data, the makers' own
     screens or the App's copies of them), so an ad script never runs on a page that shows the person's own records.
     Up to three places: display before the second heading, in-article before a middle heading on long guides, multiplex at the end.
     Never right beside a button, form field or table. A place asks for an ad only when it comes near the screen. If an ad blocker hides
     it, the ad script cannot load, Google answers "unfilled", or nothing is filled after 8 s, the place shows a sponsor card instead
     (the end place just closes: the page's own sponsor card sits right under it). Class names avoid "ad-" words that blocker lists hide.
     Same units as GroupChatOn (owner shared them 7 Dec 2026). A key from Nivesh Sahayak that turns sponsor cards off (lic-s) turns these off too. */
  var AD_CLIENT = 'ca-pub-5935207738848708', AD_UNITS = { display: '3496736383', article: '2020003182', multiplex: '4837738215' };
  NS.adPlaces = function () {
    var html = document.documentElement;
    var inApp = html && html.classList && html.classList.contains('embed');   /* inside the App: sponsor cards only, no Google ads (owner 8 Dec 2026) */
    if (!html || !html.hasAttribute || !html.hasAttribute('data-adpage') || html.classList.contains('lic-s') || (inApp && !/^(help|guides)\./.test(location.hostname)) || NS._ap) return;
    NS._ap = true;
    var main = NS.$('#main'); if (!main) return;
    var box = main.querySelector('.prose') || main;
    var heads = Array.prototype.filter.call(box.querySelectorAll('h2'), function (h) { return !h.closest('.faq, details, form, .tool, #tool, .lx-quiz'); });
    var busy = function (el) { return !!el && (/^(FORM|TABLE|BUTTON|INPUT|SELECT|TEXTAREA)$/.test(el.tagName) || !!el.querySelector && !!el.querySelector('form,table,button,input,select,textarea')); };
    var places = [];
    var before = function (h, kind) { if (!h || busy(h.previousElementSibling)) return; var d = make(kind); h.parentNode.insertBefore(d, h); places.push(d); };
    function make(kind) {
      var d = document.createElement('div'); d.className = 'pk-place pk-' + kind; d.setAttribute('data-pk', kind);
      d.innerHTML = '<span class="pk-lab">' + NS.esc(NS.t('pk.ad')) + '</span>'; return d;
    }
    /* help. and guides. are reading sites (owner 8 Dec 2026: "ads on Help & Guides are too minimum"): a place after the
       first part, then one before every second heading further down, at least 700 px apart, at most 5 in the page;
       a long article without enough headings gets one in its middle paragraph */
    var reads = /^(help|guides)\./.test(location.hostname) || !!document.querySelector('.rdocs, .rcrumb');   /* the page itself says so too (test copies run on localhost) */
    if (reads) {
      var cats = main.querySelectorAll('.rcat');   /* the docs home: places go between subjects, never inside a subject's header */
      if (cats.length) heads = Array.prototype.slice.call(cats);
      var lastY = -1e9, top = function (el) { return el.getBoundingClientRect().top + scrollY; };
      var put = function (h, kind) { if (places.length >= 5 || !h) return; var y = top(h); if (y - lastY < 700) return; var n = places.length; before(h, kind); if (places.length > n) lastY = y; };
      if (heads.length >= 2) put(heads[1], 'display');
      for (var hi = 3; hi < heads.length; hi += 2) put(heads[hi], 'article');
      if (places.length < 2) {
        var ps = Array.prototype.filter.call(box.querySelectorAll(':scope > p'), function (p) { return (p.textContent || '').length > 80; });
        if (ps.length >= 6) put(ps[Math.floor(ps.length / 2)], 'article');
      }
    } else {
      if (heads.length >= 2) before(heads[1], 'display');
      if (heads.length >= 5 && box.scrollHeight > 2400) before(heads[Math.ceil(heads.length / 2) + 1], 'article');
    }
    var end = make('multiplex'), sp = main.querySelector('[data-sponsor]');
    if (sp) main.insertBefore(end, sp); else main.appendChild(end);
    places.push(end);
    /* an ad blocker: a bait box with the names blocker lists hide */
    var bait = document.createElement('div'); bait.className = 'adsbox ad-banner ad-label textads'; bait.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;pointer-events:none';   /* fixed, inside the screen: a box outside it scrolls RTL pages sideways */
    bait.innerHTML = '&nbsp;'; document.body.appendChild(bait);
    var blocked = null, promos = null, loaded = null;
    function isBlocked() { if (blocked === null) { blocked = !bait.offsetHeight || getComputedStyle(bait).display === 'none'; bait.remove(); } return blocked; }
    function cards() {
      return promos || (promos = fetch('https://share.groupchaton.com/promos.json', { mode: 'cors' }).then(function (r) { return r.json(); }).then(function (j) {
        var india = /Calcutta|Kolkata/.test((Intl.DateTimeFormat().resolvedOptions() || {}).timeZone || '');
        var list = (j.promos || []).filter(function (p) { return p && p.href && !((p.own || p.family) && p.family !== 'designs') && !(p.india && !india) && !RIVAL.test([p.title, p.line, p.href].join(' ')); });
        for (var k = list.length - 1; k > 0; k--) { var r = Math.floor(Math.random() * (k + 1)), x = list[k]; list[k] = list[r]; list[r] = x; }
        return list;
      }).catch(function () { return []; }));
    }
    var used = 0;
    function fallback(d) {
      if (d.__fb) return; d.__fb = true;
      if (d.getAttribute('data-pk') === 'multiplex' || document.querySelector('.lx-shell')) { d.remove(); return; }   /* never a sponsor card inside a lesson (owner 2 Jan 2027) */
      cards().then(function (list) {
        var on = NS.sponsorOn(), p = list.filter(function (x) { return !on[NS.sponsorKey(x.href)]; })[0] || list[used++ % Math.max(1, list.length)];   /* not a company already on the page */
        if (!p) { d.remove(); return; }
        var img = p.imgs && p.imgs.length ? p.imgs[Math.floor(Math.random() * p.imgs.length)] : (p.img_icon || '');
        d.className = 'pk-place pk-card';
        d.innerHTML = '<a class="sponsor" href="' + NS.esc(p.href) + '" target="_blank" rel="' + (p.own ? 'noopener' : 'sponsored noopener') + '">' +
          (img ? '<img src="' + NS.esc(img) + '" alt="" loading="lazy" width="96" height="96">' : '') +
          '<span><small>' + NS.esc(p.tag || NS.t('sp.label')) + '</small><b>' + NS.esc(p.title || '') + '</b>' + (p.line ? '<span>' + NS.esc(p.line) + '</span>' : '') + (p.small ? '<span class="sp-fine">' + NS.esc(p.small) + '</span>' : '') +
          (p.cta ? '<em>' + NS.esc(p.cta) + ' →</em>' : '') + '</span></a>' + promoLine();
      });
    }
    function script() {
      return loaded || (loaded = new Promise(function (res, rej) {
        var s = document.createElement('script'); s.async = true; s.crossOrigin = 'anonymous';
        s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + AD_CLIENT;
        s.onload = res; s.onerror = rej; document.head.appendChild(s);
      }));
    }
    function ask(d) {
      if (d.__asked) return; d.__asked = true;
      if (inApp || isBlocked() || d.offsetWidth < 120) return fallback(d);
      var kind = d.getAttribute('data-pk'), ins = document.createElement('ins');
      ins.className = 'adsbygoogle'; ins.style.display = 'block';
      ins.setAttribute('data-ad-client', AD_CLIENT); ins.setAttribute('data-ad-slot', AD_UNITS[kind]);
      if (kind === 'article') { ins.style.textAlign = 'center'; ins.setAttribute('data-ad-layout', 'in-article'); ins.setAttribute('data-ad-format', 'fluid'); }
      else if (kind === 'multiplex') ins.setAttribute('data-ad-format', 'autorelaxed');
      else { ins.setAttribute('data-ad-format', 'auto'); ins.setAttribute('data-full-width-responsive', 'true'); }
      d.appendChild(ins);
      var done = false, check = function () {
        var st = ins.getAttribute('data-ad-status');
        if (st === 'filled') { done = true; d.setAttribute('data-on', ''); }
        else if (st && st !== 'filled') { done = true; fallback(d); }
      };
      new MutationObserver(check).observe(ins, { attributes: true, attributeFilter: ['data-ad-status'] });
      setTimeout(function () { if (!done && ins.getAttribute('data-ad-status') !== 'filled') fallback(d); }, 8000);
      script().then(function () { try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) { fallback(d); } }, function () { fallback(d); });
    }
    var near = function (d) { var r = d.getBoundingClientRect(); return r.top < innerHeight + 700 && r.bottom > -700; };
    var todo = places.slice();
    function look() { todo = todo.filter(function (d) { if (near(d)) { ask(d); return false; } return true; }); if (!todo.length) { removeEventListener('scroll', look); clearInterval(tick); } }
    addEventListener('scroll', look, { passive: true });
    var tick = setInterval(look, 1500);
    setTimeout(look, 300);
  };

  /* ---------- PDF for the share sheet: the printed sheets drawn into a PDF in the browser (html2canvas + jsPDF, loaded only when needed) ---------- */
  var JS = {}, LIBS = [['https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js', 'sha384-ZZ1pncU3bQe8y31yfZdMFdSpttDoPmOZg2wguVK9almUodir1PghgT0eY7Mrty8H'],
    ['https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js', 'sha384-JcnsjUPPylna1s1fvi1u12X5qjY5OL56iySh75FdtrwhO/SWXgMjoVqcKyIIWOLk']];
  NS.loadJs = function (src, sri) {
    return JS[src] || (JS[src] = new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = src; if (sri) { s.integrity = sri; s.crossOrigin = 'anonymous'; } s.referrerPolicy = 'no-referrer';
      s.onload = res; s.onerror = function () { delete JS[src]; rej(new Error('load')); };
      document.head.appendChild(s);
    }));
  };
  /* grey on-screen prompts (class ph: "Address", "Customer name and address"…) never go into a PDF */
  NS.dropHints = function (root) {
    Array.prototype.forEach.call(root.querySelectorAll('.ph'), function (e) { if (e.tagName === 'P') e.remove(); else e.style.visibility = 'hidden'; });
  };
  var PAGE = { a4: [210, 297], a5: [148, 210], a3: [297, 420], a6: [105, 148], letter: [215.9, 279.4], legal: [215.9, 355.6], th80: [80, 0], th58: [58, 0] };
  /* PAPER SIZES (owner 26 Nov 2026): one list for every voucher and document maker. Sheets are drawn at A4 size and printed scaled (A3, A5, A6: zoom) or a little wider
     (Letter, Legal); rolls (80 / 58 mm) have their own narrow layout. */
  var SZ = { a4: ['A4 (normal page)', 'size:A4;margin:0'], a5: ['A5 (half page)', 'size:A5;margin:0'], a3: ['A3 (large sheet)', 'size:297mm 420mm;margin:0'], a6: ['A6 (quarter page)', 'size:105mm 148mm;margin:0'],
    letter: ['Letter (US, 8.5 × 11 in)', 'size:215.9mm 279.4mm;margin:0'], legal: ['Legal (US, 8.5 × 14 in)', 'size:215.9mm 355.6mm;margin:0'], th80: ['Thermal roll 80 mm', 'size:80mm 297mm;margin:0'], th58: ['Thermal roll 58 mm', 'size:58mm 297mm;margin:0'] };
  /* Speed watch (27 Nov 2026): a task that blocks the page for over 200 ms is kept in NS.longTasks [start, ms, screen]; localStorage ns-perf=1 also warns in the console */
  NS.longTasks = [];
  try { new PerformanceObserver(function (l) { l.getEntries().forEach(function (e) { if (e.duration < 200) return; NS.longTasks.push([Math.round(e.startTime), Math.round(e.duration), location.hash || '/']); if (NS.longTasks.length > 100) NS.longTasks.shift(); try { if (localStorage.getItem('ns-perf') === '1') console.warn('Slow: ' + Math.round(e.duration) + ' ms on ' + (location.hash || '/')); } catch (x) {} }); }).observe({ type: 'longtask', buffered: true }); } catch (e) {}
  /* Long jobs (27 Nov 2026): NS.eachSeq(list, fn, { label }) runs fn(item, index) one item after another (fn may return a promise), gives the page a breath now and then so
     it never freezes, and for more than 40 items shows a small bar with the count and a Cancel button. What was done before Cancel stays done. It resolves with
     { done, cancelled }. */
  NS.eachSeq = function (list, fn, o) {
    o = o || {}; list = list || [];
    var n = list.length, bar = null, cancelled = false, done = 0, i = 0, last = Date.now(), label = o.label || NS.t('prog.work');
    function paint() { if (!bar) return; bar.querySelector('.ns-prog-t').textContent = NS.t('prog.of', { l: label, a: done, n: n }); bar.querySelector('i').style.width = (n ? Math.round(done / n * 100) : 100) + '%'; }
    function close() { if (bar) { bar.remove(); bar = null; } }
    if (n > 40) {
      bar = document.createElement('div'); bar.className = 'ns-prog'; bar.setAttribute('role', 'status');
      bar.innerHTML = '<span class="ns-prog-t"></span><span class="ns-prog-b"><i></i></span><button type="button" class="btn sm">' + NS.esc(NS.t('prog.cancel')) + '</button>';
      bar.querySelector('button').addEventListener('click', function () { cancelled = true; this.disabled = true; });
      document.body.appendChild(bar); paint();
    }
    return new Promise(function (res, rej) {
      function next() {
        if (cancelled || i >= n) {
          close();
          if (cancelled && done < n) NS.toast(NS.t('prog.stopped', { a: done, n: n }));
          return res({ done: done, cancelled: cancelled && done < n });
        }
        var item = list[i], at = i; i++;
        Promise.resolve().then(function () { return fn(item, at); }).then(function () {
          done++;
          if (Date.now() - last > 40) { last = Date.now(); paint(); setTimeout(next, 0); } else next();
        }, function (e) { close(); rej(e); });
      }
      next();
    });
  };
  NS.SHEETS = ['a4', 'a5', 'a3', 'a6', 'letter', 'legal'];
  NS.ROLLS = ['th80', 'th58'];
  NS.PAPER_ALL = NS.SHEETS.concat(NS.ROLLS);
  NS.ppName = function (k) { return /^(a4|a5|th80|th58)$/.test(k) ? NS.t('pp.' + k) : (SZ[k] || [k])[0]; };
  NS.paperCss = function (k) { return (SZ[k] || SZ.a4)[1]; };
  NS.paperClass = function (k) { return (k === 'a5' ? ' a5' : '') + (/^(a3|a6|letter|legal)$/.test(k) ? ' pz-' + k : ''); };
  NS.paperRx = /^(a4|a5|a3|a6|letter|legal|th80|th58)$/;
  /* ---------- real pages (owner 30 Nov 2026: the preview showed one page, the printer gave two) ----------
     A bill is cut into pages once, here; the preview, the print, the shared PDF and Print many vouchers all show these same pages.
     Each page is a sheet (.sh.pg) of exactly one paper's height. Rows of the item table move to the next page under a repeated heading;
     every other part moves as a whole. A bill that is only a little too long for one page is first set tighter (.fit1, .fit2). */
  NS.PAGE_H = { legal: 1340 };   /* px at the sheet's own scale (doc.css zooms it for the other sizes); one A4-shaped page = 1120 */
  NS.paginate = function (root, opt) {
    opt = opt || {};
    var box = null, done = 0;
    Array.prototype.slice.call(root.querySelectorAll('.sh:not(.th):not(.pg):not(.rent):not(.vch)')).forEach(function (sh) {
      var backup = sh.cloneNode(true);
      try {
        if (!box) { box = document.createElement('div'); box.className = 'pg-box'; box.style.cssText = 'position:absolute;left:-12000px;top:0;width:900px;visibility:hidden'; document.body.appendChild(box); }
        var H = sh.classList.contains('pz-legal') ? NS.PAGE_H.legal : 1120;
        var kids = Array.prototype.slice.call(sh.children), over = [], flow = [];
        kids.forEach(function (k) { (k.matches('.made,.stamp') ? over : flow).push(k); });
        var made = over.filter(function (k) { return k.matches('.made'); })[0], pages = [], cur = null;
        function page() {
          cur = sh.cloneNode(false); cur.classList.add('pg'); cur.style.height = H + 'px'; box.appendChild(cur);
          if (pages.length && opt.head) { var c = document.createElement('p'); c.className = 'pg-cont'; c.textContent = opt.head; cur.appendChild(c); }
          pages.push(cur);
        }
        var foot = 44;   /* kept free for the credit line and the page number */
        function low(el) { return el.getBoundingClientRect().bottom - cur.getBoundingClientRect().top; }
        function fits(el) { return low(el) <= H - foot; }
        function empty() { return !Array.prototype.some.call(cur.children, function (k) { return !k.classList.contains('pg-cont'); }); }
        page();
        flow.forEach(function (k) { cur.appendChild(k); });
        var last = flow[flow.length - 1], one = !last || fits(last);
        if (!one && opt.fit !== false) {
          ['fit1', 'fit2'].some(function (c) { cur.classList.remove('fit1', 'fit2'); cur.classList.add(c); one = fits(last); return one; });
          if (!one) cur.classList.remove('fit1', 'fit2');
        }
        if (!one) {
          cur.textContent = '';
          /* the totals, notes and signature stay together: a page with only a signature on it could belong to any bill */
          var fi = flow.map(function (k) { return k.matches('.foot'); }).indexOf(true), tail = fi > 0 ? flow.slice(fi) : [], done1 = false;
          flow.forEach(function (k) {
            if (done1) return;
            if (tail[0] === k) {
              tail.forEach(function (x) { cur.appendChild(x); });
              if (!fits(last)) {
                tail.forEach(function (x) { x.remove(); }); if (!empty()) page();
                tail.forEach(function (x) { cur.appendChild(x); });
              }
              if (fits(last)) { done1 = true; return; }
              tail.forEach(function (x) { x.remove(); });   /* longer than a page by itself: part by part, below */
            }
            cur.appendChild(k);
            if (fits(k)) return;
            if (k.matches('table.lines') && k.tBodies[0] && k.tBodies[0].rows.length > 1) {
              for (var t = k, guard = 0; guard < 400; guard++) {
                var rows = Array.prototype.slice.call(t.tBodies[0].rows), n = 0, lim = cur.getBoundingClientRect().top + H - foot;
                while (n < rows.length && rows[n].getBoundingClientRect().bottom <= lim) n++;
                if (n === rows.length && fits(t)) break;
                if (!n) { if (empty()) throw new Error('row'); cur.removeChild(t); page(); cur.appendChild(t); if (t.tBodies[0].rows[0].getBoundingClientRect().bottom > cur.getBoundingClientRect().top + H - foot) throw new Error('row'); continue; }
                if (n === rows.length) n--;   /* the table's own foot does not fit: one row goes with it */
                if (!n) throw new Error('row');
                var nt = t.cloneNode(false), tb = t.tBodies[0].cloneNode(false);
                if (t.tHead) nt.appendChild(t.tHead.cloneNode(true));
                nt.appendChild(tb); rows.slice(n).forEach(function (r) { tb.appendChild(r); });
                if (t.tFoot) nt.appendChild(t.tFoot);
                page(); nt.classList.add('pg-more'); cur.appendChild(nt); t = nt;
              }
              return;
            }
            cur.removeChild(k);
            if (!empty()) page();
            cur.appendChild(k);
            for (var kk = k, g2 = 0; !fits(kk) && g2 < 40; g2++) {   /* very long notes or terms run on to the next page, line by line */
              var ps = kk.matches('.nt') ? Array.prototype.slice.call(kk.querySelectorAll('p')) : [], rest = kk.cloneNode(false), moved = 0;
              ps.forEach(function (q) {
                var d2 = document.createElement('div'), q2 = document.createElement('p'), lim2 = cur.getBoundingClientRect().top + H - foot - 4;
                while (q.childNodes.length > 1 && q.getBoundingClientRect().bottom > lim2) { q2.insertBefore(q.lastChild, q2.firstChild); moved++; }
                while (q2.firstChild && q2.firstChild.nodeName === 'BR') q2.removeChild(q2.firstChild);
                d2.appendChild(q2); rest.appendChild(d2);
              });
              if (!moved || !fits(kk)) throw new Error('tall');
              page(); cur.appendChild(rest); kk = rest;
            }
          });
        }
        pages.forEach(function (p, i) {
          over.forEach(function (o) { if (o.matches('.made') ? true : !i || o.matches('.cx-stamp')) p.appendChild(i ? o.cloneNode(true) : o); });
          if (pages.length > 1) { var n = document.createElement('p'); n.className = 'pgn'; n.textContent = 'Page ' + (i + 1) + ' of ' + pages.length; p.appendChild(n); }
        });
        if (made) NS.freshIds(pages);
        pages.forEach(function (p) { sh.parentNode.insertBefore(p, sh); });
        sh.remove(); done += pages.length;
      } catch (e) {   /* one part taller than a whole page (very long terms): the sheet stays as it was and the browser cuts it */
        if (box) box.textContent = '';
        if (sh.parentNode) sh.parentNode.replaceChild(backup, sh);
      }
    });
    if (box) box.remove();
    return done;
  };
  /* copies of a sheet must not share the ids inside their pictures: the NSBiz mark takes its colours from an id, and a copy whose
     original is hidden lost them (owner 30 Nov 2026: only "by Nivesh Sahayak" was left after changing the design) */
  var FID = 0;
  NS.freshIds = function (nodes) {
    Array.prototype.forEach.call(nodes, function (n) {
      Array.prototype.forEach.call(n.querySelectorAll('svg'), function (sv) {
        var ids = Array.prototype.slice.call(sv.querySelectorAll('[id]')); if (!ids.length) return;
        var map = {}; FID++;
        ids.forEach(function (x) { map[x.id] = x.id.replace(/_f\d+$/, '') + '_f' + FID; x.id = map[x.id]; });
        Array.prototype.forEach.call(sv.querySelectorAll('*'), function (x) {
          ['fill', 'stroke', 'filter', 'clip-path', 'mask', 'href'].forEach(function (a) {
            var v = x.getAttribute(a), m = v && (/^url\(["']?#([^"')]+)["']?\)$/.exec(v) || (a === 'href' && /^#(.+)$/.exec(v)));
            if (m && map[m[1]]) x.setAttribute(a, a === 'href' ? '#' + map[m[1]] : 'url(#' + map[m[1]] + ')');
          });
        });
      });
    });
    return nodes;
  };
  /* fonts and pictures (logo, signature) loaded, 3 seconds at most: pages are only cut right once they are there */
  NS.settled = function (root) {
    var im = Array.prototype.filter.call(root ? root.querySelectorAll('img') : [], function (i) { return !i.complete; });
    var all = [document.fonts && document.fonts.ready].concat(im.map(function (i) { return new Promise(function (r) { i.addEventListener('load', r); i.addEventListener('error', r); }); }));
    return Promise.race([Promise.all(all), new Promise(function (r) { setTimeout(r, 3000); })]);
  };
  /* a roll is 58 or 80 mm wide: a table of more than five columns becomes one block per row (the first cell as the heading, then "heading  value" lines) */
  NS.rollTables = function (root) {
    Array.prototype.forEach.call(root.querySelectorAll('.sh.roll table.lines'), function (t) {
      var heads = t.querySelectorAll('thead tr'), cols = 0, lab = [];
      Array.prototype.forEach.call(heads, function (tr, r) {
        var c = 0;
        Array.prototype.forEach.call(tr.querySelectorAll('th,td'), function (h) {
          while (lab[c] && lab[c].rs > r) c++;
          var span = +h.getAttribute('colspan') || 1, rs = +h.getAttribute('rowspan') || 1, tx = (h.textContent || '').replace(/\s+/g, ' ').trim();
          for (var k = 0; k < span; k++) { var o = lab[c + k] = lab[c + k] || { t: [], rs: 0 }; if (tx && o.t.indexOf(tx) < 0) o.t.push(tx); o.rs = Math.max(o.rs, r + rs); }
          c += span;
        });
        cols = Math.max(cols, c);
      });
      if (cols < 6 || !heads.length) return;
      var out = document.createElement('div'); out.className = 'rl';
      function cellText(td) { var x = document.createElement('div'); x.innerHTML = td.innerHTML.replace(/<\/?(br|small|span|b|i|em|p)(\s[^>]*)?>/gi, ' '); return (x.textContent || '').replace(/\s+/g, ' ').trim(); }
      function rowOf(tr, foot) {
        var c = 0, pairs = [], head = '';
        Array.prototype.forEach.call(tr.querySelectorAll('td,th'), function (td) {
          var span = +td.getAttribute('colspan') || 1, tx = cellText(td), l = ((lab[c] || { t: [] }).t.join(' ') || '').trim();
          if (tx && !/^(0|0\.00|−|-|—)$/.test(tx)) { if (!head && !foot && !td.classList.contains('n') && !/^\d+$/.test(tx)) head = tx; else if (l !== '#') pairs.push([span > 1 || !l ? '' : l, tx]); }
          c += span;
        });
        var d = document.createElement('div'); d.className = 'rl-row' + (foot ? ' rl-foot' : '');
        d.innerHTML = (head ? '<b class="rl-h">' + NS.esc(head) + '</b>' : '') + pairs.map(function (x) { return '<span class="rl-p"><i>' + NS.esc(x[0]) + '</i><em>' + NS.esc(x[1]) + '</em></span>'; }).join('');
        if (d.innerHTML) out.appendChild(d);
      }
      Array.prototype.forEach.call(t.querySelectorAll('tbody tr'), function (tr) { rowOf(tr, false); });
      Array.prototype.forEach.call(t.querySelectorAll('tfoot tr'), function (tr) { rowOf(tr, true); });
      t.parentNode.replaceChild(out, t);
    });
  };
  /* text painted with a gradient (the NSBiz wordmark, .nsb-n) is drawn by html2canvas as a filled box: give it its plain colour */
  function plainText(root) {
    Array.prototype.forEach.call(root.querySelectorAll('*'), function (el) {
      var cs = getComputedStyle(el); if (cs.webkitBackgroundClip !== 'text' && cs.backgroundClip !== 'text') return;
      var col = /nsb-n/.test(el.className) ? '#0C5F57' : (cs.color && cs.color !== 'rgba(0, 0, 0, 0)' ? cs.color : '#0C5F57');
      el.style.setProperty('background-image', 'none', 'important'); el.style.setProperty('-webkit-background-clip', 'border-box', 'important'); el.style.setProperty('background-clip', 'border-box', 'important');
      el.style.setProperty('color', col, 'important'); el.style.setProperty('-webkit-text-fill-color', col, 'important'); el.style.setProperty('filter', 'none', 'important');
    });
  }
  NS.pdfPlain = plainText;   /* exportmenu.js: report PDFs and pictures */
  NS.makePdf = function (nodes, paper, opt) {
    return Promise.all(LIBS.map(function (l) { return NS.loadJs(l[0], l[1]); })).then(function () {
      var box = document.createElement('div');
      box.style.cssText = 'position:fixed;left:-12000px;top:0;background:#fff';
      document.body.appendChild(box);
      var pg = PAGE[paper] || PAGE.a4, pdf = null;
      var shots = Array.prototype.map.call(nodes, function (n) { var c = n.cloneNode(true); c.classList.remove('a5'); c.className = c.className.replace(/\bpz-\w+\b/g, '').trim(); NS.dropHints(c); NS.freshIds([c]); box.appendChild(c); plainText(c); return c; });
      return shots.reduce(function (p, c, ix) {
        /* opt.step(i, n) before each sheet (byof-salary: progress bar and Cancel for many payslips; it may throw to stop) */
        return p.then(function () { return opt && opt.step ? opt.step(ix, shots.length) : 0; }).then(function () { return window.html2canvas(c, { scale: 2, backgroundColor: '#ffffff', logging: false }); }).then(function (cv) {
          var w = pg[0];
          /* A4 / A5: a long sheet is cut into real pages of that size (round C: one tall page that printed shrunk or cut);
             a thermal roll stays one long strip */
          var pieces = [cv];
          if (pg[1]) {
            var ph = Math.floor(cv.width * pg[1] / pg[0]);
            if (cv.height > ph + 4) {
              pieces = [];
              for (var y = 0; y < cv.height; y += ph) {
                var pc = document.createElement('canvas'); pc.width = cv.width; pc.height = Math.min(ph, cv.height - y);
                var cx = pc.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, pc.width, pc.height); cx.drawImage(cv, 0, y, cv.width, pc.height, 0, 0, cv.width, pc.height);
                pieces.push(pc);
              }
            }
          }
          pieces.forEach(function (pcv, i) {
            var fmt = [w, pg[1] || pcv.height * w / pcv.width];
            if (!pdf) pdf = new window.jspdf.jsPDF(Object.assign({ unit: 'mm', format: fmt, orientation: 'portrait', compress: true }, opt && opt.password ? { encryption: { userPassword: String(opt.password), ownerPassword: String(opt.password) + '-' + Math.random().toString(36).slice(2), userPermissions: ['print'] } } : {}));
            else pdf.addPage(fmt, 'portrait');
            pdf.addImage(pcv.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, w, pcv.height * w / pcv.width);
            /* the sheet's plain (English) words as an invisible layer on its first page: the PDF can be searched and the bill
               number copied */
            if (!i) try { var tx = String(c.innerText || '').replace(/[^\x20-\x7E\n₹]/g, ' ').replace(/₹/g, 'Rs ').replace(/[ \t]+/g, ' ').trim(); pdf.setFontSize(6); pdf.text(pdf.splitTextToSize(tx, w - 10).slice(0, 400), 5, 5, { renderingMode: 'invisible' }); } catch (e) {}
          });
        });
      }, Promise.resolve()).then(function () { box.remove(); return pdf.output('blob'); }, function (e) { box.remove(); throw e; });
    });
  };
  function saveBlob(blob, name) {
    var a = document.createElement('a'), u = URL.createObjectURL(blob);
    a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
  }
  /* A computer cannot hand a file to WhatsApp (wa.me only carries text). The PDF is saved; this bar then opens the customer's
     WhatsApp chat (phone known) or WhatsApp's own chooser with the message ready, and says to attach the saved file. */
  NS.waBar = function (fname, text, phone) {
    var old = document.querySelector('.pdf-wa'); if (old) old.remove();
    var p = String(phone || '').replace(/\D/g, '').slice(-10), url = 'https://wa.me/' + (p.length === 10 ? '91' + p : '') + '?text=' + encodeURIComponent(String(text || '') + '\n' + NS.t('pdf.attached', { file: fname }));
    var bar = NS.el('div', { 'class': 'pdf-wa', role: 'status' }, '<span>' + NS.esc(NS.t('pdf.wamsg', { file: fname })) + '</span> <a class="btn sm primary" target="_blank" rel="noopener" href="' + NS.esc(url) + '">' + NS.esc(NS.t('pdf.waopen')) + '</a> <button type="button" class="btn sm" data-x>' + NS.esc(NS.t('pdf.waclose')) + '</button>');
    bar.addEventListener('click', function (e) { var b = e.target.closest('a,button'); if (b) setTimeout(function () { bar.remove(); }, 200); });
    document.body.appendChild(bar);
    setTimeout(function () { bar.remove(); }, 60000);
  };
  /* NSBiz Helper add-on (phase 7), switch "WhatsApp Web and Gmail" on: a document goes to the party's WhatsApp Web chat or a
     Gmail draft with the PDF already attached (the add-on puts it in; the person presses Send), and wa.me links open
     WhatsApp Web straight away. The switch's state is asked once a minute at most. */
  var SENDSW = null, SENDAT = 0;
  NS.addonSend = function () {
    var a = NS.addonAny && NS.addonAny();
    if (!a) return Promise.resolve(false);
    if (SENDSW !== null && Date.now() - SENDAT < 60000) return Promise.resolve(SENDSW);
    return a.status().then(function (s) { SENDSW = !!(s && s.send); SENDAT = Date.now(); return SENDSW; }, function () { return false; });
  };
  function b64Of(blob) {
    return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(String(r.result).split(',')[1] || ''); }; r.onerror = rej; r.readAsDataURL(blob); });
  }
  NS.addonSendTo = function (via, o, blob, fname) {
    var a = NS.addonAny(); if (!a) return Promise.reject(new Error('addon'));
    return (blob ? b64Of(blob) : Promise.resolve('')).then(function (b64) {
      return a.call('send', { via: via, phone: o.phone || '', email: o.email || '', subject: o.subject || '', text: o.text || '', file: b64 ? { name: fname, b64: b64, type: 'application/pdf' } : null });
    });
  };
  /* the bar after the PDF is made, with the add-on: WhatsApp Web (when the party's mobile is known) or a Gmail draft */
  NS.sendBar = function (blob, fname, title, text, o) {
    o = o || {};
    var old = document.querySelector('.pdf-wa'); if (old) old.remove();
    var p = String(o.phone || '').replace(/\D/g, '');
    var T = function (k, v) { return NS.esc(NS.t(k, v)); };
    var bar = NS.el('div', { 'class': 'pdf-wa', role: 'status' }, '<span>' + T('ax.sv_ready', { file: fname }) + '</span> ' +
      (p.length >= 10 ? '<button type="button" class="btn sm primary" data-sv="wa">' + T('ax.sv_wa') + '</button> ' : '') +
      '<button type="button" class="btn sm' + (p.length >= 10 ? '' : ' primary') + '" data-sv="mail">' + T('ax.sv_mail') + '</button> <button type="button" class="btn sm" data-sv="save">' + T('ax.sv_save') + '</button> <button type="button" class="btn sm" data-x>' + T('pdf.waclose') + '</button>');
    bar.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var via = b.getAttribute('data-sv');
      bar.remove();
      if (via === 'save') { saveBlob(blob, fname); NS.toast(NS.t('pdf.saved', { file: fname })); return; }
      if (!via) return;
      NS.addonSendTo(via, { phone: o.phone, email: o.email, subject: title, text: text }, blob, fname).then(function () {
        NS.toast(NS.t(via === 'wa' ? 'ax.sv_waok' : 'ax.sv_mailok'));
      }, function () { NS.toast(NS.t('ax.sv_fail'), 'bad'); saveBlob(blob, fname); });
    });
    document.body.appendChild(bar);
    setTimeout(function () { bar.remove(); }, 120000);
  };
  /* wa.me links and windows: straight into WhatsApp Web (the chat with the message typed in) */
  function waParts(u) { try { var x = new URL(u); if (x.hostname !== 'wa.me') return null; return { phone: x.pathname.replace(/\D/g, ''), text: x.searchParams.get('text') || '' }; } catch (e) { return null; } }
  function waSend(u) {
    var w = waParts(u); if (!w) return false;
    NS.addonSendTo('wa', w).catch(function () { window.__nsOpen ? window.__nsOpen.call(window, u, '_blank', 'noopener') : null; });
    return true;
  }
  if (!window.__nsOpen) {
    window.__nsOpen = window.open;
    window.open = function (u) { if (SENDSW === true && typeof u === 'string' && /^https:\/\/wa\.me\//.test(u) && waSend(u)) return null; return window.__nsOpen.apply(window, arguments); };
    document.addEventListener('click', function (e) {
      if (SENDSW !== true || e.defaultPrevented || e.button) return;
      var a = e.target.closest && e.target.closest('a[href^="https://wa.me/"]'); if (!a) return;
      if (waSend(a.href)) e.preventDefault();
    }, true);
    setTimeout(function () { NS.addonSend(); }, 1500);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) NS.addonSend(); });
  }
  /* phone: share sheet with the PDF file; computer or old phone: the PDF is downloaded. A slow PDF can outlast the tap, so then one more tap shares it. */
  NS.sharePdf = function (nodes, name, paper, title, text, o) {
    var fname = String(name).replace(/[\\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 90) + '.pdf';
    NS.toast(NS.t('pdf.making'));
    return NS.makePdf(nodes, paper, o).then(function (blob) {
      /* with the add-on's sending switch on, its bar comes first (even where the computer has a share sheet) */
      return NS.addonSend().then(function (on) { return on ? NS.sendBar(blob, fname, title, text, o) : shareIt(blob); });
    }).catch(fail);
    function shareIt(blob) {
      var file = new File([blob], fname, { type: 'application/pdf' });
      var can = navigator.canShare && navigator.canShare({ files: [file] });
      if (!can) { saveBlob(blob, fname); NS.toast(NS.t('pdf.saved', { file: fname })); NS.waBar(fname, text, o && o.phone); return; }
      var go = function () { return navigator.share({ files: [file], title: title, text: text }); };
      return go().catch(function (e) {
        if (e && e.name === 'AbortError') return;
        var b = NS.el('button', { type: 'button', 'class': 'btn primary pdf-again' }, NS.esc(NS.t('pdf.tap')));
        b.addEventListener('click', function () { b.remove(); go().catch(function () { saveBlob(blob, fname); }); });
        document.body.appendChild(b);
        setTimeout(function () { b.remove(); }, 20000);
      });
    }
    function fail(er) {
      try { console.warn('PDF could not be made', er); } catch (e2) {}
      /* a computer: the print window, where 'Save as PDF' makes the same file (P2-6: a toast alone left nothing) */
      if (!(window.matchMedia && matchMedia('(pointer:coarse)').matches)) { NS.toast(NS.t('pdf.failp'), 'bad'); setTimeout(function () { window.print(); }, 400); return; }
      NS.toast(NS.t('pdf.fail'), 'bad');
      if (navigator.share) navigator.share({ title: title, text: text }).catch(function () {});
      else window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
    }
  };

  /* ---------- motion: a panel, tab or list that the user brings up fades in. Works for every tool without changing it:
     an element losing `hidden`, or a container whose content is replaced right after a tap (never while typing, so the
     live preview stays still). Add data-still to any box that must never move. Off with "reduce motion". */
  NS.motion = function () {
    if (!window.MutationObserver || !Element.prototype.animate || !document.body) return;
    var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)');
    var tap = 0, key = 0, todo = [], queued = false;
    var mark = function (e) { if (!e || e.isTrusted !== false) tap = Date.now(); };   /* real taps only, not clicks a tool makes itself */
    document.addEventListener('pointerdown', mark, true);
    document.addEventListener('click', mark, true);
    window.addEventListener('hashchange', mark);
    document.addEventListener('input', function () { key = Date.now(); }, true);
    document.addEventListener('keydown', function (e) { if (e.key !== 'Enter' && e.key !== ' ') key = Date.now(); }, true);
    var SKIP = 'option,datalist,script,style,svg,canvas,img,#ns-toast,.boot,dialog';
    function fit(el) {
      if (!el || el.nodeType !== 1 || el.matches(SKIP) || el.closest('[data-still],.boot')) return false;
      var h = el.offsetHeight;
      return h > 24;
    }
    function run() {
      queued = false;
      var list = todo; todo = [];
      list.forEach(function (el) {
        if (list.some(function (o) { return o !== el && o.contains(el); })) return;   /* the outer box already moves */
        if (el._nsMoved && Date.now() - el._nsMoved < 400) return;   /* one tap, one fade */
        el._nsMoved = Date.now();
        el.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.2,.7,.3,1)' });
      });
    }
    function add(el) {
      if (todo.indexOf(el) < 0) todo.push(el);
      if (!queued) { queued = true; requestAnimationFrame(run); }
    }
    new MutationObserver(function (ms) {
      if (calm && calm.matches) return;
      if (document.documentElement.classList.contains('ns-soft')) return;   /* the App switches screens at once, like desktop software (owner 19 Nov: the fade looked like a glitch) */
      var now = Date.now(), user = now - tap < 1500 && now - key > 700;
      ms.forEach(function (m) {
        if (m.type === 'attributes') { if (user && m.oldValue !== null && !m.target.hidden && fit(m.target)) add(m.target); return; }
        if (!user || !m.addedNodes.length) return;
        var el = m.target;
        if (el === document.body || el.id === 'main') { Array.prototype.forEach.call(m.addedNodes, function (n) { if (fit(n)) add(n); }); return; }
        if (fit(el)) add(el);
      });
    }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden'], attributeOldValue: true });
  };

  /* ---------- line icons on text buttons: every .btn with words gets a small drawn (SVG) icon in front, on every tool, with no change
     to the tools. The meaning comes from data-ic, the button's data-* names (data-do="save", data-act="backup", data-close…), its
     data-i18n key, or the key whose text it shows in the current language (NS.meaning). A button whose words start with a sign
     (+, ✓, ×…) or that already has a picture is left as it is. ---------- */
  var IC = {
    save: 'M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6', print: 'M7 9V4h10v5M7 17H5v-7h14v7h-2M7 14h10v6H7z', share: 'M12 15V3M8 7l4-4 4 4M5 12v8h14v-8',
    down: 'M12 4v11M7 10l5 5 5-5M5 20h14', up: 'M12 16V5M7 10l5-5 5 5M5 20h14', trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
    plus: 'M12 5v14M5 12h14', edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4', copy: 'M9 9h11v11H9zM5 15H4V4h11v1', x: 'M6 6l12 12M18 6L6 18',
    back: 'M19 12H5M11 6l-6 6 6 6', go: 'M5 12h14M13 6l6 6-6 6', search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M20 20l-4-4',
    list: 'M9 6h11M9 12h11M9 18h11M4 6h1M4 12h1M4 18h1', gear: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9L7 7M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1',
    lock: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3', send: 'M4 12l16-8-6 16-3-7z', flag: 'M5 21V4M5 4h11l-2 4 2 4H5', reset: 'M4 12a8 8 0 1 0 3-6.2M4 4v5h5',
    check: 'M5 12l5 5 9-10', data: 'M5 6c0-1.7 3-3 7-3s7 1.3 7 3-3 3-7 3-7-1.3-7-3M5 6v12c0 1.7 3 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3 3 7 3s7-1.3 7-3',
    ext: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6', wa: 'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z',   /* the real WhatsApp logo (filled: drawn with class bi-fill, see icSvgHtml) */
    money: 'M3 7h18v10H3zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5M6 10v4M18 10v4', clock: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16M12 8v4l3 2',
    home: 'M3 11l9-7 9 7v9h-6v-6H9v6H3z', people: 'M9 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8M2 21a7 7 0 0 1 14 0M16 4a4 4 0 0 1 0 8M18 14a6 6 0 0 1 4 7', box: 'M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10', shop: 'M4 10v10h16V10M3 10l2-6h14l2 6zM9 20v-6h6v6', book: 'M4 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4zM20 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z', bank: 'M3 10l9-6 9 6M5 10v8M9 10v8M15 10v8M19 10v8M3 21h18', filter: 'M3 5h18l-7 8v6l-4 2v-8z', chart: 'M4 4v16h16M8 16v-5M12 16V8M16 16v-3', keyboard: 'M3 6h18v12H3zM7 10h1M11 10h1M15 10h1M7 14h10', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6', camera: 'M4 7h4l2-3h4l2 3h4v13H4zM12 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7', calc: 'M6 3h12v18H6zM9 7h6M9 11h1M12 11h1M15 11h1M9 15h1M12 15h1M15 15h1', calendar: 'M4 6h16v15H4zM4 10h16M8 3v4M16 3v4', cart: 'M4 5h2l2 10h10l2-7H7M9 19h.01M17 19h.01',
    folder: 'M3 6h6l2 2h10v11H3z',
    repeat: 'M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3', layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5M3 17l9 5 9-5',
    coins: 'M12 4c4 0 7 1.1 7 2.5S16 9 12 9 5 7.9 5 6.5 8 4 12 4zM5 6.5v5C5 12.9 8 14 12 14s7-1.1 7-2.5v-5M5 11.5v5C5 17.9 8 19 12 19s7-1.1 7-2.5v-5',
    scale: 'M12 3v18M7 21h10M5 7h14M5 7l-3 7a3 3 0 006 0zM19 7l-3 7a3 3 0 006 0z', shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4',
    writeoff: 'M6 3h9l4 4v14H6zM14 3v5h5M8 16l8-6', cap: 'M2 9l10-5 10 5-10 5zM6 11v5c3 2.5 9 2.5 12 0v-5M22 9v6',
    star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z', bed: 'M3 18V7M3 13h18v5M21 13a3 3 0 0 0-3-3h-7v3M7 10.5a1.5 1.5 0 1 0 0 .01',
    wrench: 'M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z',
    more: 'M12 5.5h.01M12 12h.01M12 18.5h.01', sort: 'M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4', phone: 'M6 3h4l2 5-2.5 1.5a11 11 0 0 0 5 5L16 12l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 4 6a2 2 0 0 1 2-3', mail: 'M3 6h18v12H3zM3 7l9 7 9-7', chev: 'M6 9l6 6 6-6',
    pulse: 'M3 12h4l3-7 4 14 3-7h4', bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0',
    file: 'M6 3h9l4 4v14H6zM14 3v5h5', link: 'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1'
  };
  /* first match wins: [regular expression over "data names + key + English words", icon] */
  var ICRULES = [[/whats\s?app|\bwa\b/, 'wa'], [/print/, 'print'], [/stop repeat/, 'x'], [/see and make|repeating|renewals?\b/, 'repeat'], [/write.?off/, 'writeoff'], [/comments file|choose the file/, 'up'], [/make the link/, 'link'],
    [/s-backup/, 'data'], [/desk\.keys|keyboard|shortcut/, 'keyboard'],
    [/preview/, 'eye'], [/scan|camera/, 'camera'], [/\bpf\b|work out|calculat/, 'calc'], [/filt|\bcf\b|post-dated|bounce|below zero/, 'filter'],
    [/get name|gst portal/, 'search'], [/restore|import|upload/, 'up'], [/backup|download|export|excel|csv|install/, 'down'],   /* "Restore from backup" is an upload (round C) */
    [/\bpdf\b|share/, 'share'], [/delete|remove|\brm\b|bin|trash|clear|-off\b/, 'trash'], [/report|tell|mistake/, 'flag'], [/later/, 'clock'],
    [/\bsend\b|reminder|remind/, 'send'], [/lock|\bpin\b/, 'lock'], [/reset|again|undo|refresh|reload/, 'reset'],
    [/\bnext\b|continue/, 'go'], [/setting|configur/, 'gear'], [/\bsave\b|submit|\bok\b|use these|apply|done/, 'save'],   /* "Next" and "Settings and saved data" are not a floppy disk (round C) */ [/\bnew\b|\badd\b|create/, 'plus'], [/edit|change|rename|series/, 'edit'], [/copy|duplicate/, 'copy'],
    [/close|cancel|dismiss/, 'x'], [/\bback\b|fback/, 'back'], [/search|find|lookup|fetch|check gstin/, 'search'], [/history|saved|list|register/, 'list'],
    [/setting|configur/, 'gear'], [/my.?data|vault/, 'data'], [/new tab|external|portal/, 'ext'],
    [/all tools by job|group summary|rent board/, 'layers'], [/feedback|loyalty/, 'star'], [/staff view/, 'people'], [/room diary/, 'calendar'], [/\brooms?\b/, 'bed'],
    [/\bunits\b/, 'home'], [/products and variants/, 'box'], [/service visits?/, 'wrench'], [/all contracts|\bcontracts?\b/, 'file'], [/attendance/, 'calendar'], [/\besi\b/, 'shield'], [/staff advance|\bsalary\b/, 'money'], [/\bloans?\b|\bemi\b/, 'coins'],
    [/trial balance|balance sheet/, 'scale'], [/profit and loss/, 'chart'], [/students?\b/, 'cap'], [/fee set.?up/, 'gear'],
    [/month end/, 'calendar'], [/business health|health \d/, 'pulse'], [/\breminders\b/, 'bell'],
    [/paid|payment|money|receiv|cash|\bpay\b/, 'money'], [/later|ageing|due/, 'clock'], [/open|convert|toinv|make invoice|next|go\b/, 'go'], [/doc|bill|invoice|statement|receipt|stmt/, 'file'],
    [/\bbk\b|book/, 'book'], [/b2pv|by item|by party|month|\bday\b|today|sale/, 'chart'], [/financial year|\bfy\b|year/, 'calendar'],
    [/salesm|customer|supplier|part(y|ies)|tenant|employee/, 'people'], [/count|stock|godown|item/, 'box'], [/bank/, 'bank'],
    [/\bdef\b|default/, 'check'], [/purchase|order/, 'cart'], [/folder/, 'folder'],
    /* owner 11 Dec 2026, uneven rows: the common file-tool buttons that had no icon */
    [/choose|attendance sheet|add .*sheet|pick a file|select a file/, 'up'], [/\btry\b|sample/, 'eye'], [/fill|template/, 'file'], [/calendar|hearing/, 'calendar'], [/\bnew\b/, 'plus']];
  function icFor(b) {
    if (b.getAttribute('data-ic')) return b.getAttribute('data-ic');
    var said = (b.textContent || '').trim();
    if (!said || !/^[\p{L}\p{N}]/u.test(said)) return '';
    var words = [].map.call(b.attributes, function (a) { return /^data-/.test(a.name) ? a.name.slice(5) + ' ' + a.value : a.name === 'type' && a.value === 'submit' ? 'submit' : ''; }).join(' ');
    words += ' ' + (b.getAttribute('data-i18n') || '') + ' ' + (NS.meaning ? NS.meaning(said) : '') + ' ' + said;
    words = words.toLowerCase();
    for (var i = 0; i < ICRULES.length; i++) if (ICRULES[i][0].test(words)) return ICRULES[i][1];
    return '';
  }
  /* besides .btn: text-link buttons, the status bar's buttons, Edit/Preview tabs and the My data window's part list */
  var ICSEL = '.btn,button.link,.sbar .linkish,[data-tab-btn]';
  function iconize(b) {
    if (!b.matches || !b.matches(ICSEL) || b.classList.contains('icon-btn') || b.classList.contains('hp-q') || b.querySelector('svg,img') || b.hasAttribute('data-icxoff') || b.closest('[data-noic]')) return;
    /* "+ Add salesman": the typed plus becomes the drawn one */
    var tn = b.firstChild && b.firstChild.nodeType === 3 ? b.firstChild : null;
    if (tn && /^\s*\+\s*(?=[\p{L}\p{N}])/u.test(tn.nodeValue)) { tn.nodeValue = tn.nodeValue.replace(/^\s*\+\s*/, ''); b.setAttribute('data-ic', 'plus'); }
    if (/^\s*\d+[.)]\s/.test(b.textContent || '')) return;   /* numbered steps ("1. Client") read as steps, not with icons */
    var k = icFor(b); if (!k || !IC[k]) return;
    b.insertAdjacentHTML('afterbegin', icSvgHtml(k).replace('<svg class="bi', '<svg data-icx class="bi'));
  }
  /* owner 11 Dec 2026 ("why making these unfinished and uneven"): in one row of buttons either every button has an icon or none has.
     A row where only some got one loses the icons this code added (icons written into the page itself stay). */
  function evenRow(p) {
    if (!p || !p.children || !p.closest || p.closest('[data-noic]')) return;
    var bs = [].filter.call(p.children, function (c) { return c.matches && c.matches('.btn') && !c.hidden; });
    if (bs.length < 2) return;
    var has = bs.map(function (c) { return !!c.querySelector('svg,img'); });
    if (has.indexOf(true) < 0 || has.indexOf(false) < 0) return;
    bs.forEach(function (c) { var i = c.querySelector('svg[data-icx]'); c.setAttribute('data-icxoff', ''); if (i) i.remove(); });   /* marked first, so iconize never adds it back (an endless add/remove loop crashed the page, 12 Dec 2026) */
  }
  /* ?open=<id>&print=1 (the App's Print button): the maker prints the document as soon as it is open; read once */
  var AUTOPRINT = /[?&]print=1\b/.test(location.search);
  NS.autoPrint = function () { var x = AUTOPRINT; AUTOPRINT = false; return x; };
  /* the one line at the bottom of every printed or shared document: NS + gold Biz, then "by", the emblem and "Nivesh Sahayak" in bold (owner's order) */
  var CLN = 0;
  /* THE credit line, one drawing for everything printed, saved as PDF or shared (owner 2026-11-25: bottom centre of every page, NSBiz as in the header, then the emblem, then Nivesh Sahayak).
     The wordmark is a VECTOR picture (Cinzel Decorative Black outlines, the header's teal and gold gradients, white Biz on the pill): text with a gradient clipped to its letters prints as a dark box,
     a picture never does, and it needs no font. */
  NS.creditLine = function (cls) { CLN++; return '<p class="ns-cl' + (cls ? ' ' + cls : '') + '"><span class="cl-by">Made with</span><b class="nsb nsb-in nsb-wm" aria-label="NSBiz"><svg class="nsb-wm-s" viewBox="-230 0 3434 1120" width="3.434em" height="1.12em" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="nsbA' + CLN + '" gradientUnits="userSpaceOnUse" x1="657" y1="978" x2="895" y2="-374"><stop offset="0" stop-color="#127F74"/><stop offset="1" stop-color="#063F39"/></linearGradient><linearGradient id="nsbB' + CLN + '" gradientUnits="userSpaceOnUse" x1="2308" y1="2.5" x2="2504" y2="1117.5"><stop offset="0" stop-color="#E9BC52"/><stop offset="1" stop-color="#B47F23"/></linearGradient></defs><g transform="translate(0 862) scale(1 -1)" fill="url(#nsbA' + CLN + ')"><path transform="translate(0 0)" d="M1142 -135Q1081 -173 1010 -173Q948 -173 881 -136Q812 -99 746 -31L307 423V71Q307 45 325.0 27.5Q343 10 368 10H387V0H21V10H40Q65 10 83.0 27.5Q101 45 101 71V637Q-53 801 -169 801Q-198 801 -225 791L-230 800Q-174 840 -109 840Q-66 840 -21.5 823.5Q23 807 56 786Q118 745 166 696L577 271V629Q576 655 558.0 672.5Q540 690 515 690H496V700H862V690H844Q819 690 801.0 672.5Q783 655 782 630V59L800 40Q800 40 823.5 15.0Q847 -10 855.5 -18.0Q864 -26 890.0 -49.5Q916 -73 932.0 -82.5Q948 -92 976.0 -107.5Q1004 -123 1027 -127Q1053 -133 1082.0 -133.0Q1111 -133 1138 -125Z"/><path transform="translate(881 0)" d="M647 170Q647 127 628.0 78.5Q609 30 567.0 -11.0Q525 -52 459.0 -78.0Q393 -104 315.0 -104.0Q237 -104 175 -79Q59 -33 24 82Q15 113 15 140Q15 227 68 303L77 296Q44 237 44 182Q44 114 78.0 62.0Q112 10 169.0 -19.0Q226 -48 285.5 -48.0Q345 -48 386.0 -29.0Q427 -10 446.0 22.0Q465 54 465.0 89.0Q465 124 440.0 160.5Q415 197 366 224L203 320Q79 393 79 508Q79 611 151 667Q211 714 314 714Q380 714 482 704H560L539 541H529Q529 596 486.0 630.0Q443 664 376.0 664.0Q309 664 273.0 641.0Q237 618 234 580Q231 554 248 536Q263 520 278.0 511.5Q293 503 305.0 496.0Q317 489 322 487L509 380Q572 345 607 293Q647 234 647 170Z"/></g><rect x="1608" y="126" width="1596" height="868" rx="434" fill="url(#nsbB' + CLN + ')"/><g fill="#fff"><path transform="translate(1762.0 757) scale(0.70 -0.70)" d="M402 -16Q-9 -16 -9 321Q-9 350 -6 380L4 381Q4 195 127 103V628Q126 655 107.0 672.5Q88 690 63 690H50V700H358Q528 700 608 623Q651 581 651 522Q651 457 608 413Q589 392 565 383Q570 383 575 383Q643 383 700.0 336.0Q757 289 757.0 209.0Q757 129 700 76Q603 -16 402 -16ZM436 486V516Q433 581 410.0 613.0Q387 645 332 649V38Q422 39 472.0 86.5Q522 134 522 211Q522 296 475.0 334.0Q428 372 366 372V381Q387 381 401.5 392.5Q416 404 423 421Q436 458 436 486Z"/><path transform="translate(2290.5 757) scale(0.70 -0.70)" d="M43 10Q69 10 87.5 28.5Q106 47 107 73V628Q106 654 87.5 672.0Q69 690 43 690H30V700H389V690H376Q350 690 331.5 672.0Q313 654 312 628V73Q312 47 331.0 28.5Q350 10 376 10H389V0H30V10Z"/><path transform="translate(2583.1 757) scale(0.70 -0.70)" d="M49 719Q64 713 101.5 707.0Q139 701 154.5 701.0Q170 701 170 701H515Q557 701 586.0 706.0Q615 711 621 714V705L285 50H426Q499 50 555.0 98.5Q611 147 634 232H644L606 0H35V9L367 651H187Q127 650 93.0 615.5Q59 581 59 521V513H49Z"/></g></svg></b></p>'; };
  /* windows we write ourselves (print pages, hidden frames) do not load the site's styles: this is the credit line's own small stylesheet; .ns-fx = fixed at the foot of every page */
  NS.creditCss = '.ns-cl{display:flex;align-items:center;justify-content:center;gap:4px;font:11px Arial,Helvetica,sans-serif;color:#374151;-webkit-print-color-adjust:exact;print-color-adjust:exact}.ns-cl img{height:1.6em;width:auto}.ns-cl b{display:inline-flex;align-items:center;font-size:1.45em;line-height:1;direction:ltr}.ns-cl .nsb-wm-s{display:block;width:3.434em;height:1.12em;margin-left:-.23em;overflow:visible}.ns-cl .cl-by,.ns-cl .cl-ns{font-weight:700;color:#374151}.ns-cl .cl-by{margin-inline-start:2px}@media print{.ns-fx{position:fixed;left:0;right:0;bottom:5mm;margin:0}}';
  NS.creditDoc = function () { return NS.creditLine('ns-fx'); };
  NS.creditText = 'Made with NSBiz';   /* owner 12 Dec 2026: replaces 'NSBiz by Nivesh Sahayak' on documents */
  /* owner 23 Nov: @page rule for print windows: no browser header/footer; credit at the foot of every page when asked */
  NS.pageBoxes = function (credit) {
    return '@page{@top-left{content:""}@top-center{content:""}@top-right{content:""}@bottom-left{content:""}@bottom-right{content:""}' +
      '@bottom-center{content:"' + (credit ? NS.creditText : '') + '";font:8pt Arial,sans-serif;color:#555}}';
  };
  (function () {
    var st = null;
    function hasCredit() {
      var els = document.querySelectorAll('.ns-cl, .made');
      for (var i = 0; i < els.length; i++) { if (!els[i].closest('header, footer, nav, #ns-side, .hd, .ft, [hidden], dialog:not([open])')) return true; }
      return false;
    }
    window.addEventListener('beforeprint', function () {
      if (st || hasCredit()) return;
      st = document.createElement('div'); st.setAttribute('data-ns-pcredit', ''); st.className = 'ns-pcredit';
      st.innerHTML = NS.creditDoc() + '<style>@media print{' + NS.pageBoxes(false) + '}</style>';   /* the same picture credit as everywhere, fixed at the foot of every printed page */
      document.body.appendChild(st);
    });
    window.addEventListener('afterprint', function () { if (st) { st.remove(); st = null; } });
  })();
  /* every printable sheet (.stsheet / [data-sheet]) ends with the credit line: a screen whose builder forgot it gets it here, so nothing printed, saved as PDF or shared is left without it (owner 2026-11-25) */
  (function () {
    var SEL = '.stsheet, [data-sheet]';
    function add(sh) {
      if (!sh.isConnected || !/^(DIV|SECTION|ARTICLE)$/.test(sh.tagName) || sh.querySelector('.ns-cl') || (sh.parentNode && sh.parentNode.closest && sh.parentNode.closest(SEL)) || sh.classList.contains('no-credit')) return;
      sh.insertAdjacentHTML('beforeend', NS.creditLine('st-ft'));
    }
    function scan(n) {
      if (!n || n.nodeType !== 1) return;
      if (n.matches && n.matches(SEL)) add(n);
      if (n.querySelectorAll) Array.prototype.forEach.call(n.querySelectorAll(SEL), add);
    }
    function start() {
      scan(document.body);
      new MutationObserver(function (list) { list.forEach(function (m) { Array.prototype.forEach.call(m.addedNodes, scan); var t = m.target; if (t && t.nodeType === 1 && t.closest) { var sh = t.closest(SEL); if (sh) add(sh); } }); }).observe(document.body, { childList: true, subtree: true });
    }
    if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  })();
  /* line icons are stroked; the WhatsApp logo is a filled shape, so it gets class bi-fill (base.css) */
  function icSvgHtml(k) { return '<svg class="bi' + (k === 'wa' ? ' bi-fill' : '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="' + IC[k] + '"/></svg>'; }
  NS.icSvg = function (k) { return IC[k] ? icSvgHtml(k) : ''; };
  /* ---------- every "NSBiz" written on screen is drawn like the header's name: NS in teal, Biz on the gold pill (owner 2026-11-18).
     Not inside fields, lists of choices, printed sheets, the page title or text that is being typed. ---------- */
  var NSB_SKIP = 'script,style,textarea,input,select,option,title,noscript,code,pre,svg,[contenteditable],.brand,.nsb,#sheet,.sh,.stsheet,[data-sheet],#vch-print,.no-nsb';
  function nsbIn(root) {
    if (!root || root.nodeType !== 1 || (root.closest && root.closest(NSB_SKIP))) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: function (n) {
      return n.nodeValue.indexOf('NSBiz') >= 0 && !(n.parentNode && n.parentNode.closest && n.parentNode.closest(NSB_SKIP)) ? 1 : 2; } }), list = [], n;
    while ((n = w.nextNode())) list.push(n);
    list.forEach(function (t) {
      var parts = t.nodeValue.split('NSBiz'), f = document.createDocumentFragment();
      parts.forEach(function (p, i) {
        if (p) f.appendChild(document.createTextNode(p));
        if (i < parts.length - 1) { var b = document.createElement('b'); b.className = 'nsb nsb-in'; b.setAttribute('aria-label', 'NSBiz'); b.innerHTML = '<span class="nsb-n" aria-hidden="true">NS</span><span class="nsb-b" aria-hidden="true">Biz</span>'; f.appendChild(b); }
      });
      /* a flex or grid parent makes every loose text piece its own box: "Does NSBiz file my return?" broke into
         columns (owner phone screenshot 17 Dec). Keep the sentence together in one span there. */
      var par = t.parentNode, d = '';
      try { d = getComputedStyle(par).display; } catch (e) {}
      if (/flex|grid/.test(d)) { var sp = document.createElement('span'); sp.className = 'nsb-line'; sp.appendChild(f); f = sp; }
      par.replaceChild(f, t);
    });
  }
  NS.nsbMarks = function () {
    if (!document.body) return;
    var todo = new Set(), queued = false;
    function run() { queued = false; todo.forEach(function (x) { if (x.isConnected) nsbIn(x.nodeType === 3 ? x.parentNode : x); }); todo.clear(); }
    function add(x) { if (!x) return; todo.add(x); if (!queued) { queued = true; setTimeout(run, 20); } }
    add(document.body);
    new MutationObserver(function (ms) { ms.forEach(function (m) { if (m.type === 'characterData') add(m.target); else [].forEach.call(m.addedNodes, function (x) { add(x.nodeType === 3 ? x.parentNode : x); }); }); })
      .observe(document.body, { subtree: true, childList: true, characterData: true });
  };
  /* drag a row of a list into its place (owner 20 Nov: moving one step per click "will take years"). list = <ol>/<ul>;
     move(from, to) gets the row numbers; can(i) says which rows may move (default all). The row shows a line where it will land. */
  NS.dragSort = function (list, move, can) {
    if (!list || list._dragSort) return; list._dragSort = 1;
    var rows = function () { return [].slice.call(list.children).filter(function (x) { return x.tagName === 'LI'; }); }, from = -1;
    var mark = function () { rows().forEach(function (li, i) { var ok = !can || can(i); li.draggable = ok; li.classList.toggle('ds-row', ok); }); };
    mark(); new MutationObserver(mark).observe(list, { childList: true });
    var clear = function () { rows().forEach(function (x) { x.classList.remove('ds-drag', 'ds-a', 'ds-b'); }); };
    list.addEventListener('dragstart', function (e) { var li = e.target.closest && e.target.closest('li'); if (!li || li.parentNode !== list) return; from = rows().indexOf(li); li.classList.add('ds-drag'); try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(from)); } catch (er) {} });
    list.addEventListener('dragover', function (e) {
      if (from < 0) return; var li = e.target.closest && e.target.closest('li'); if (!li || li.parentNode !== list) return; var i = rows().indexOf(li); if (can && !can(i)) return;
      e.preventDefault(); clear(); rows()[from].classList.add('ds-drag'); if (i !== from) { var r = li.getBoundingClientRect(); li.classList.add(e.clientY < r.top + r.height / 2 ? 'ds-a' : 'ds-b'); }
    });
    list.addEventListener('drop', function (e) {
      var li = e.target.closest && e.target.closest('li'); if (from < 0 || !li) return; e.preventDefault();
      var r = li.getBoundingClientRect(), to = rows().indexOf(li) + (e.clientY < r.top + r.height / 2 ? 0 : 1); if (from < to) to--;
      var f = from; from = -1; clear(); if (to !== f && (!can || can(to))) move(f, to);
    });
    list.addEventListener('dragend', function () { from = -1; clear(); });
  };
  NS.btnIcons = function () {
    if (!document.body) return;
    var todo = new Set(), queued = false;
    function run() {
      queued = false; var rows = new Set();
      todo.forEach(function (n) {
        if (!n.isConnected) return;
        iconize(n); if (n.matches && n.matches('.btn')) rows.add(n.parentElement);
        if (n.querySelectorAll) [].forEach.call(n.querySelectorAll(ICSEL), function (b) { iconize(b); if (b.matches('.btn')) rows.add(b.parentElement); });
      });
      todo.clear(); rows.forEach(evenRow);
    }
    function add(n) { if (n.nodeType !== 1) return; todo.add(n); if (!queued) { queued = true; setTimeout(run, 16); } }   /* a timer, not a frame: background tabs draw no frames */
    add(document.body);
    new MutationObserver(function (ms) {
      ms.forEach(function (m) {
        if (m.target.nodeType === 1 && m.target.matches(ICSEL)) add(m.target);   /* its words were replaced (language change) */
        [].forEach.call(m.addedNodes, add);
      });
      if (queued) run();   /* at once, before the screen is painted: an icon added later widened buttons and moved the screen (owner 19 Nov: glitches) */
    }).observe(document.body, { subtree: true, childList: true });
  };

  /* ---------- number series of one document, changed inside its maker: NS.seriesLink(numberInput, {type, kind(), def(), name(), digits, fy, apply(settings)})
     adds "Change number series" under the number box; the window saves the prefix in My data › Settings (meta 'settings'), the same place
     the hub's document cards use, so every tool and the App read it. ---------- */
  var serDlg;
  function val(v) { return typeof v === 'function' ? v() : v; }
  /* focus a box and select what is in it, so typing replaces it (Enter flow, F4-13) */
  NS.focusSel = function (x) { if (!x) return; x.focus(); try { if (x.select && /^(text|search|number|tel|email|url|)$/.test(x.type || '') && x.tagName === 'INPUT') x.select(); } catch (e) {} };
  /* Enter in a box goes to the next box of the same part, like the App's entry forms (document makers, F4-1).
     A handler that already used the key (preventDefault) wins; text areas, buttons and ticks keep their own Enter. */
  NS.enterNext = function (box) {
    if (!box || box._enterNext) return; box._enterNext = 1;
    box.addEventListener('keydown', function (e) {
      var t = e.target;
      if (e.defaultPrevented || e.key !== 'Enter' || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || !t || !/^(INPUT|SELECT)$/.test(t.tagName) || /^(checkbox|radio|file|submit|button|color|range)$/.test(t.type)) return;
      var all = Array.prototype.slice.call(box.querySelectorAll('input,select,textarea')).filter(function (x) { return !x.disabled && !x.readOnly && x.type !== 'hidden' && x.type !== 'file' && x.type !== 'checkbox' && x.type !== 'radio' && x.offsetParent !== null && !x.closest('details:not([open])') && !x.closest('[hidden]'); });
      var i = all.indexOf(t); if (i < 0 || i >= all.length - 1) return;
      e.preventDefault(); NS.focusSel(all[i + 1]);
    });
  };
  NS.seriesLink = function (inp, o) {
    if (!inp || !window.NSStore) return;
    var f = inp.closest('.f') || inp.parentNode;
    if (!f || f.querySelector('[data-series]')) return;
    var b = NS.el('button', { type: 'button', 'class': 'link series-link', 'data-series': '' }, NS.esc(NS.t('sr.btn')));
    f.appendChild(b);
    b.addEventListener('click', function () {
      NS.loadCfg().then(function (S0) {
        var who = val(o.biz), S = NS.cfgFor(S0, who);   /* the series of this document's business */
        var type = val(o.type), kind = val(o.kind) || '', c = S[type] || {}, inv = S.invoice || {};
        var cur = kind ? (c.prefixes || {})[kind] : c.prefix;
        if (type === 'invoice' && cur == null) cur = inv.prefix;
        if (cur == null) cur = val(o.def) || '';
        var digits = o.digits || +inv.digits || 3, fy = o.fy != null ? o.fy : inv.fy !== false;
        var fyS = NS.fy(NS.today()), short = fyS.slice(2, 4) + '-' + fyS.slice(5);
        if (!serDlg) { serDlg = NS.el('dialog', { id: 'ns-series', 'aria-labelledby': 'ns-series-h' }); document.body.appendChild(serDlg); }
        serDlg.innerHTML = '<div class="dlg-h"><h2 id="ns-series-h">' + NS.esc(NS.t('sr.title', { doc: val(o.name) })) + '</h2><form method="dialog"><button class="btn sm">' + NS.esc(NS.t('close')) + '</button></form></div>' +
          '<form class="dlg-b" data-ser novalidate><p class="soft">' + NS.esc(NS.t('sr.p')) + '</p><div class="f"><label for="ser-pre">' + NS.esc(NS.t('hub.pfx')) + '</label>' +
          '<input id="ser-pre" dir="ltr" maxlength="8" autocapitalize="characters" value="' + NS.esc(cur) + '"></div>' +
          '<p>' + NS.esc(NS.t('hub.nextno')) + ' <b class="mono" data-ser-pv></b></p><p class="soft">' + NS.esc(NS.t('sr.more')) + ' <a href="' + (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? 'http://localhost:8862/' : 'https://my.niveshsahayak.in/') + '#settings" target="_blank" rel="noopener">' + NS.esc(NS.t('mydata')) + ' ›</a></p>' +
          '<div class="btns"><button type="submit" class="btn primary">' + NS.esc(NS.t('sr.save')) + '</button></div></form>';
        var form = NS.$('[data-ser]', serDlg), p = NS.$('#ser-pre', serDlg);
        function clean() { return p.value.trim().toUpperCase().replace(/[^A-Z0-9\/\-]/g, ''); }
        var nextN = 1;
        function pv() { var x = clean(); NS.$('[data-ser-pv]', serDlg).textContent = (x ? x + '/' : '') + (fy ? short + '/' : '') + String(nextN).padStart(digits, '0'); }
        p.addEventListener('input', pv); pv();
        /* the next number the maker will give (F4-4): its count runs over every saved document of this type, year and business */
        var cn = /(\d+)\s*$/.exec(inp.value || '');
        if (cn && !val(o.saved)) { nextN = +cn[1]; pv(); }
        else NSStore.list('doc').then(function (all) {
          var nm = String(who && who.name || '').trim().toLowerCase(), fyN = NS.fy(NS.today()), mx = 0;
          all.forEach(function (d) { if (d.type !== type || NS.fy(d.date) !== fyN || String(d.seller && d.seller.name || '').trim().toLowerCase() !== nm) return; var m = /(\d+)\s*$/.exec(d.no || ''); if (m) mx = Math.max(mx, +m[1]); });
          nextN = mx + 1; pv();
        }).catch(function () {});
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          NS.cfgEdit(who, function (V) {
            var x = clean(), c2 = V[type] = V[type] || {};
            if (kind) { c2.prefixes = c2.prefixes || {}; c2.prefixes[kind] = x; } else c2.prefix = x;
          }).then(function (F) {
            serDlg.close(); NS.toast(NS.t('sr.saved'));
            if (o.apply) o.apply(F);
          }).catch(function () { NS.toast(NS.t('sr.fail'), 'bad'); });
        });
        if (serDlg.showModal) serDlg.showModal(); else serDlg.setAttribute('open', '');
        p.focus(); p.select();
      });
    });
  };

  /* ---------- ERP A-6 / A-7: one numbering engine for every voucher type (r2-config) ----------
     Series settings live per business (NS.cfgFor view): the prefix stays where My data and the makers always kept it
     (S[type].prefix, S[type].prefixes[kind], S.invoice.digits / fy), and the new fields sit in S.series[<type>|<type>.<kind>] =
     { method: 'auto' (filled, can be changed) | 'fixed' (filled, cannot be changed) | 'manual' (typed), suffix, fy (true/false),
       width (1-6), start (first number), restart: 'year' | 'month' | 'never', dup: 'block' | 'warn' }.
     Sub-types (A-7): S.vsub = [{ id, base: <type>, kind, name, prefix, ...the same series fields, def: { voucher defaults } }];
     a document made with one keeps d.vt = id and counts in its own series. With nothing set, every number stays exactly as before. */
  var NX_ALIAS = { exp: 'expinv' };   /* Masters' "Export invoice" is saved as type expinv */
  NS.VTYPES = [['invoice', '', 'INV', 'Doc.invoice'], ['cashmemo', '', 'CM', 'Doc.cashmemo'], ['quote', 'quote', 'QT', 'k.quote'], ['quote', 'estimate', 'EST', 'k.estimate'], ['proforma', '', 'PI', 'Doc.proforma'],
    ['so', '', 'SO', 'Doc.so'], ['challan', '', 'DC', 'Doc.challan'], ['po', '', 'PO', 'Doc.po'], ['note', 'credit', 'CN', 'k.credit'], ['note', 'debit', 'DN', 'k.debit'], ['note', 'creditp', 'PCN', 'k.creditp'],
    ['note', 'debitp', 'PDN', 'k.debitp'], ['self', '', 'SI', 'Doc.self'], ['exp', '', 'EXP', 'Doc.exp'], ['receipt', '', 'RCT', 'Doc.receipt'], ['voucher', '', 'PV', 'Doc.voucher'],
    ['rent', '', 'RR', 'Doc.rent'], ['salary', '', 'SAL', 'Doc.salary'], ['petty', '', 'PCB', 'Doc.petty'], ['contra', '', 'CV', 'desk.v_contra'], ['jv', '', 'JV', 'app.d_jv']];
  NS.nxDocType = function (type) { return NX_ALIAS[type] || type; };
  /* the kind a saved document counts under (quotation / estimate, credit / debit note sale or purchase side) */
  NS.nxKind = function (d) {
    if (!d) return '';
    if (d.type === 'note') return (d.kind || 'credit') + (d.side === 'purchase' ? 'p' : '');
    if (d.type === 'quote') return d.kind || 'quote';
    return '';
  };
  /* outward GST documents: Rule 46 / 49 / 50 / 51 / 53 numbers must be unique and at most 16 characters */
  NS.nxOutward = function (d) {
    if (!d) return false;
    var t = d.type || 'invoice';
    if (t === 'invoice' || t === 'cashmemo' || t === 'expinv' || t === 'exp' || t === 'self') return !d.counter || t === 'invoice';
    if (t === 'note') return d.side !== 'purchase';
    if (t === 'receipt') return !!(d.gstAdv || d.kind === 'ref');
    return false;
  };
  NS.nxSubs = function (S, type) { return ((S && S.vsub) || []).filter(function (x) { return x && x.base === type && !x.off; }); };
  NS.nxSub = function (S, id) { return id ? ((S && S.vsub) || []).filter(function (x) { return x && x.id === id; })[0] || null : null; };
  function nxClean(x) { return String(x == null ? '' : x).trim().replace(/[^A-Za-z0-9\/\-]/g, ''); }
  /* the series of one voucher type (+ kind, + sub-type) of a business view S. o.def = the default prefix, o.width / o.fy = the tool's own default */
  NS.seriesOf = function (S, type, kind, sub, o) {
    S = S || {}; o = o || {};
    var c = S[type] || {}, inv = S.invoice || {}, sx = (S.series || {})[kind ? type + '.' + kind : type] || {}, sb = typeof sub === 'object' ? sub : NS.nxSub(S, sub);
    var pre = kind ? (c.prefixes || {})[kind] : c.prefix;
    if (type === 'invoice' && pre == null) pre = inv.prefix;
    if (pre == null || (kind && pre === '')) pre = o.def != null ? o.def : '';
    var r = {
      key: sb ? 'sub:' + sb.id : kind ? type + '.' + kind : type,
      method: sx.method || 'auto', prefix: nxClean(pre), suffix: nxClean(sx.suffix),
      fy: sx.fy != null ? sx.fy !== false : o.fy != null ? !!o.fy : (c.fy != null ? c.fy : inv.fy) !== false,
      width: Math.min(6, Math.max(1, +sx.width || +c.digits || +o.width || +inv.digits || 3)),
      start: Math.max(1, Math.floor(+sx.start || 1)), restart: sx.restart || 'year', dup: sx.dup || 'block', sub: sb ? sb.id : ''
    };
    if (sb) ['method', 'fy', 'width', 'start', 'restart', 'dup'].forEach(function (k) { if (sb[k] != null && sb[k] !== '') r[k] = k === 'fy' ? sb.fy !== false : k === 'width' ? Math.min(6, Math.max(1, +sb.width || 3)) : k === 'start' ? Math.max(1, Math.floor(+sb.start || 1)) : sb[k]; });
    if (sb) { r.prefix = nxClean(sb.prefix != null && sb.prefix !== '' ? sb.prefix : r.prefix); r.suffix = nxClean(sb.suffix || ''); r.start = Math.max(1, Math.floor(+sb.start || 1)); }   /* a sub-type counts on its own: from its own start, with its own suffix */
    return r;
  };
  function nxKey(s) { return String(s || '').trim().toLowerCase(); }
  function nxPeriod(date, restart) { return restart === 'never' ? '' : restart === 'month' ? String(date || '').slice(0, 7) : NS.fy(date); }
  /* the part before the running number: PREFIX/YY-YY/(MM/)(shared folder letter) */
  NS.nxHead = function (ser, date, tag) {
    var fy = NS.fy(date || NS.today()), short = fy.slice(2, 4) + '-' + fy.slice(5);
    return (ser.prefix ? ser.prefix + '/' : '') + (ser.fy ? short + '/' : '') + (ser.restart === 'month' ? String(date || '').slice(5, 7) + '/' : '') + (tag || '');
  };
  /* the running number at the end of a saved number (its suffix taken off first) */
  NS.nxNum = function (no, suffix) {
    var s = String(no || '').trim();
    if (suffix && s.slice(-suffix.length).toUpperCase() === suffix.toUpperCase()) s = s.slice(0, -suffix.length);
    var m = /(\d+)\s*$/.exec(s); return m ? +m[1] : 0;
  };
  /* does a saved document count in this series? */
  NS.nxIn = function (d, o, ser) {
    if (!d || (d.type || 'invoice') !== NS.nxDocType(o.type) || !!d.counter !== !!o.counter || (o.skip && d.id === o.skip)) return false;
    if (o.kind && NS.nxKind(d) !== o.kind) return false;
    if ((d.vt || '') !== (ser.sub || '')) return false;
    if (o.seller != null && nxKey(d.seller && d.seller.name) !== nxKey(typeof o.seller === 'object' ? o.seller.name : o.seller)) return false;
    if (o.match && !o.match(d)) return false;
    return nxPeriod(d.date, ser.restart) === nxPeriod(o.date, ser.restart);
  };
  /* NS.nextNo(all docs, { type, kind, sub, seller, date, cfg (business view), def, width, fy, tag, skip, match })
     = { no, head, width, suffix, nos, n, series, manual }. 'manual' series give no = '' (the reader types it). */
  NS.nextNo = function (all, o) {
    o = o || {};
    var ser = o.series || NS.seriesOf(o.cfg, o.type, o.kind, o.sub, o), max = 0, nos = [];
    (all || []).forEach(function (d) {
      if (!NS.nxIn(d, o, ser)) return;
      var n = NS.nxNum(d.no, ser.suffix); if (n) { max = Math.max(max, n); nos.push(d.no); }
    });
    var n = Math.max(max, ser.start - 1) + 1, head = NS.nxHead(ser, o.date, o.tag);
    return { no: ser.method === 'manual' ? '' : head + String(n).padStart(ser.width, '0') + ser.suffix, head: head, width: ser.width, suffix: ser.suffix, nos: nos, n: n, series: ser, manual: ser.method === 'manual' };
  };
  /* checks before saving any voucher: '' when fine, else { code: 'empty' | 'dup' | 'len', other, msg, block }.
     Duplicates: same type, same business, same financial year. Outward GST documents always refuse a repeat and a number over 16
     characters; other types refuse a repeat unless the series says 'warn' (then block is false and the caller asks). */
  NS.noProblem = function (all, d, o) {
    o = o || {};
    var no = String(d && d.no || '').trim(), ser = o.series || NS.seriesOf(o.cfg, o.type || d.type, o.kind != null ? o.kind : NS.nxKind(d), d.vt || '', o);
    if (!no) return { code: 'empty', block: true, msg: NS.t('nx.empty') };
    var out = NS.nxOutward(d);
    if (out && no.length > 16) return { code: 'len', block: true, msg: NS.t('nx.len', { no: no }) };
    var ty = d.type || 'invoice', k = nxKey(d.seller && d.seller.name), fy = NS.fy(d.date);
    var other = (all || []).filter(function (x) { return x.id !== d.id && (o.skip == null || x.id !== o.skip) && (x.type || 'invoice') === ty && !x.counter === !d.counter && nxKey(x.no) === nxKey(no) && NS.fy(x.date) === fy && nxKey(x.seller && x.seller.name) === k; })[0];
    if (other) return { code: 'dup', other: other, block: out || ser.dup !== 'warn', msg: NS.t(ty === 'invoice' ? 'app.qe_dup' : 'nx.dup', { no: no }) };
    return '';
  };
  /* the number box follows the series method: 'fixed' = read only, 'manual' = empty with a hint */
  NS.noBox = function (inp, ser) {
    if (!inp || !ser) return;
    inp.readOnly = ser.method === 'fixed';
    if (ser.method === 'manual') inp.setAttribute('placeholder', NS.t('nx.typeno')); else inp.removeAttribute('placeholder');
  };

  /* a "Series" choice under the number box when the business has sub-types of this voucher type (A-7):
     NS.subPick(numberInput, { type, cfg(), get(), set(id), saved() }); hidden when there are none; fixed once the document is saved */
  NS.subPick = function (inp, o) {
    if (!inp) return;
    var f = inp.closest('.f') || inp.parentNode, L = NS.nxSubs(val(o.cfg), val(o.type)), w = f.querySelector('[data-subpick]');
    if (!L.length) { if (w) w.remove(); return; }
    if (!w) { w = NS.el('label', { 'class': 'subpick', 'data-subpick': '' }); f.appendChild(w); }
    var cur = val(o.get) || '';
    w.innerHTML = '<span>' + NS.esc(NS.t('nx.series')) + '</span> <select>' + ['<option value="">' + NS.esc(NS.t('nx.main')) + '</option>'].concat(L.map(function (x) {
      return '<option value="' + NS.esc(x.id) + '"' + (x.id === cur ? ' selected' : '') + '>' + NS.esc(x.name || x.id) + '</option>'; })).join('') + '</select>';
    var sel = w.querySelector('select'); sel.disabled = !!val(o.saved);
    sel.addEventListener('change', function () { o.set(sel.value); });
  };

  /* ---------- ERP C-11 / C-14 / C-15: configuration per voucher type, per business: S.vt[<type>] (and S.vt['<type>.<kind>'] for a
     kind, and a sub-type's own def) = { copies, design, paper, notes, terms, printAfter, shareAfter, afterSave: 'new' | 'list',
     showBank, showSign }. A new document starts with these; a saved one keeps its own (reprints stay as made). ---------- */
  NS.VT_FIELDS = ['copies', 'design', 'paper', 'notes', 'terms', 'printAfter', 'shareAfter', 'afterSave', 'showBank', 'showSign', 'show'];
  /* What to print (owner 30 Nov 2026): what a business shows on each kind of document, kept in the voucher type's configuration as
     show: { key: 1 | 0 }. The last value is what prints when nothing was chosen, which is what always printed. The details a GST
     document must carry (names, addresses, GSTINs, place of supply, HSN, tax, totals) are not on the list: they always print. */
  NS.SHOWS = [
    ['Your business', [['slogo', 'Logo', 1], ['sph', 'Phone', 1], ['sem', 'Email', 1], ['span', 'PAN', 0]]],
    ['Party', [['bph', 'Mobile number', 1], ['bem', 'Email', 0], ['bcon', 'Contact person', 0], ['bpan', 'PAN', 0], ['bal', 'Total balance on the day of printing', 0], ['prev', 'Balance before and after this bill', 0]]],
    ['Items', [['descr', 'Item descriptions', 1], ['dcol', 'Discount column when no line has a discount', 1]]],
    ['Below the items', [['words', 'Amount in words', 1], ['hsum', 'HSN summary', 1], ['bank', 'Bank details', 1], ['qr', 'UPI QR code', 1], ['notes', 'Notes', 1], ['terms', 'Terms', 1], ['simg', 'Picture of the signature', 1]]],
    ['Pages', [['fit', 'Set a slightly long bill tighter, to keep it on one page', 1]]]
  ];
  NS.showAll = function (show) { var o = {}; NS.SHOWS.forEach(function (g) { g[1].forEach(function (x) { o[x[0]] = show && show[x[0]] != null ? (+show[x[0]] ? 1 : 0) : x[2]; }); }); return o; };
  NS.showBoxes = function (show) {
    var o = NS.showAll(show);
    return '<div class="pshow" data-pshow>' + NS.SHOWS.map(function (g) {
      return '<div class="pshow-g" role="group" aria-label="' + NS.esc(g[0]) + '"><b>' + NS.esc(g[0]) + '</b>' + g[1].map(function (x) { return '<label class="chk"><input type="checkbox" data-sh="' + x[0] + '"' + (o[x[0]] ? ' checked' : '') + '> <span>' + NS.esc(x[1]) + '</span></label>'; }).join('') + '</div>';
    }).join('') + '<p class="hint">Contact person, PAN, email and balances come from your party list and your accounts, and only print where you have saved them there. Names, addresses, GSTINs, place of supply, HSN, tax and totals always print.</p></div>';
  };
  NS.showRead = function (box) { var o = {}; Array.prototype.forEach.call(box.querySelectorAll('[data-sh]'), function (c) { o[c.getAttribute('data-sh')] = c.checked ? 1 : 0; }); return o; };
  /* sent to the maker in its address (?sh=): the keys that are on */
  NS.showPack = function (show) { var o = NS.showAll(show); return Object.keys(o).filter(function (k) { return o[k]; }).join('.') || '0'; };
  NS.showUnpack = function (v) { if (!v) return null; var on = String(v).split('.'), o = NS.showAll(); Object.keys(o).forEach(function (k) { o[k] = on.indexOf(k) >= 0 ? 1 : 0; }); return o; };
  /* the name and address block of a business or a party: the address first, then every other detail under its own label, in line */
  NS.idAddr = function (x, ph) {
    var a = String(x.addr || ''), l = a.toLowerCase(), c = String(x.city || '').trim(), n = String(x.pin || '').trim();
    var cp = [c && l.indexOf(c.toLowerCase()) < 0 ? c : '', n && l.indexOf(n) < 0 ? n : ''].filter(Boolean).join(' - ');
    var t = [NS.esc(a).replace(/\n/g, '<br>'), NS.esc(cp)].filter(Boolean).join('<br>');
    return t ? '<p class="ad">' + t + '</p>' : ph ? '<p class="ph">' + ph + '</p>' : '';
  };
  NS.idFields = function (rows) {   /* [label, html] */
    rows = rows.filter(function (r) { return r && r[1]; });
    return rows.length ? '<div class="fl">' + rows.map(function (r) { return '<p><span class="k">' + r[0] + '</span><span class="v">' + r[1] + '</span></p>'; }).join('') + '</div>' : '';
  };
  NS.mono = function (v) { return v ? '<b class="mono">' + NS.esc(v) + '</b>' : ''; };
  NS.stateTxt = function (c) { return c ? NS.esc(NS.stateName(c)) + ' (' + NS.esc(c) + ')' : ''; };
  NS.vtCfg = function (S, type, kind, sub) {
    S = S || {}; var V = S.vt || {}, out = {};
    [V[type], kind && /p$/.test(kind) ? V[type + '.' + kind.slice(0, -1)] : null, kind ? V[type + '.' + kind] : null, (NS.nxSub(S, typeof sub === 'object' && sub ? sub.id : sub) || {}).def].forEach(function (x) {
      if (!x) return; NS.VT_FIELDS.forEach(function (f) { if (x[f] != null && x[f] !== '') out[f] = x[f]; });
    });
    return out;
  };
  /* fills the defaults of a NEW document from its voucher-type configuration (only fields the tool knows; never on a saved one) */
  NS.vtApply = function (d, vc, allow) {
    if (!d || !vc) return d;
    ['copies', 'design', 'paper', 'notes', 'terms'].forEach(function (f) {
      if (vc[f] == null || vc[f] === '' || (allow && allow.indexOf(f) < 0)) return;
      if (f === 'copies') d.copies = Math.min(3, Math.max(1, +vc.copies || 1));
      else if (f === 'paper' && allow && d.papers && d.papers.indexOf(vc.paper) < 0) return;
      else d[f] = vc[f];
    });
    return d;
  };
  /* after a successful save: print and/or share when the voucher type asks for it (C-15) */
  NS.vtAfterSave = function (vc, doPrint, doShare) {
    if (!vc) return;
    if (vc.printAfter && doPrint) setTimeout(doPrint, 150);
    else if (vc.shareAfter && doShare) setTimeout(doShare, 150);
  };

  /* ---------- ERP C-9: feature switches that change what entry screens ask for ----------
     NS.bizMode(business record, settings) = { inv: items with quantity (false = accounting mode: particulars + amount),
     gst: GST columns (false for unregistered / composition or no GSTIN), comp: composition }. inv follows the feature switch
     'inv' ("Items with quantity in vouchers", Features › Stock; on unless turned off, so nothing changes for anyone by itself);
     godown, batch and billwise follow their switches the same way (all three need inv for godown and batch). */
  /* the same for a document's seller copy (the makers): the business is found by id or name in NS.bizCache (NS.loadCfg fills it) */
  NS.bizModeOf = function (seller, S) { return NS.bizMode(Object.assign({}, seller || {}, { id: NS.bizIdOf(seller) }), S); };
  NS.bizMode = function (biz, S) {
    biz = biz || {}; S = S || {};
    var e = (S.features || {})[biz.id], sw = function (f) { return !(e && e.sw && f in e.sw && !e.sw[f]); }, inv = sw('inv');
    var reg = biz.reg || '', gst = !/^(comp|unreg)$/.test(reg) && !!String(biz.gstin || '').trim();
    /* godown: the godown choice on purchase bills; batch: batch / expiry / serial columns on item lines; billwise: the "Against bills" list
       on money received / paid (off = settled against the oldest bills by itself, as the books already do) */
    return { inv: inv, gst: gst, comp: reg === 'comp', godown: inv && sw('godown'), batch: inv && sw('batch'), billwise: sw('billwise') };
  };

  /* ---------- printed designs: one list for docs.js, slip.js and kit.js (thermal rolls keep their own look). The record field is a
     hidden <select> (so fill, save and drafts work as before); the reader taps small drawn pages. Every design is free. ---------- */
  NS.DESIGNS = ['classic', 'modern', 'compact', 'band', 'elegant', 'grid', 'minimal', 'ribbon', 'letter', 'typewriter'];
  NS.designField = function (id, attrs) {
    return '<div class="f wide dpick-f"><span class="lbl" id="' + id + '-lbl">' + NS.esc(NS.t('l.design')) + '</span>' +
      '<select id="' + id + '"' + (attrs || '') + ' hidden tabindex="-1" aria-hidden="true">' + NS.DESIGNS.map(function (k) { return '<option value="' + k + '">' + NS.esc(NS.t('ds.' + k)) + '</option>'; }).join('') + '</select>' +
      '<div class="dpick" role="radiogroup" aria-labelledby="' + id + '-lbl" data-for="' + id + '">' + NS.DESIGNS.map(function (k) {
        return '<button type="button" role="radio" class="dp" data-dp="' + k + '" aria-checked="false" tabindex="-1"><i class="dp-mini dp-' + k + '" aria-hidden="true"></i><span>' + NS.esc(NS.t('ds.' + k)) + '</span></button>';
      }).join('') + '</div><small class="hint">' + NS.esc(NS.t('h.design3')) + '</small></div>';
  };
  /* tick the chosen design and paint the little pages in the document's colour */
  NS.designSync = function (scope, design, accent) {
    NS.$$('.dpick', scope).forEach(function (g) {
      var k = NS.DESIGNS.indexOf(design) < 0 ? 'classic' : design;
      if (accent) g.style.setProperty('--c', accent);
      NS.$$('.dp', g).forEach(function (b) { var on = b.getAttribute('data-dp') === k; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; });
    });
  };
  (function () {
    function pick(b) {
      var g = b.closest('.dpick'), sel = g && document.getElementById(g.getAttribute('data-for'));
      if (!sel) return;
      NS.designSync(g.parentNode, b.getAttribute('data-dp'));
      if (sel.value === b.getAttribute('data-dp')) return;
      sel.value = b.getAttribute('data-dp');
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    }
    document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('.dpick .dp'); if (b) pick(b); });
    /* arrow keys move along the row, like any group of radio buttons */
    document.addEventListener('keydown', function (e) {
      var b = e.target.closest && e.target.closest('.dpick .dp'), step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!b || !step) return;
      var all = NS.$$('.dp', b.parentNode), rtl = getComputedStyle(b).direction === 'rtl' && /Left|Right/.test(e.key);
      var n = all[(all.indexOf(b) + (rtl ? -step : step) + all.length) % all.length];
      e.preventDefault(); n.focus(); pick(n);
    });
  })();

  /* ---------- the browser's own autofill stays out of the way (owner, 18 Nov 2026) ----------
     Chrome, Edge and phones pop up saved names, addresses and cards over our boxes and over NSBiz's own suggestion lists
     (parties, items, HSN). Every box and form gets autocomplete off; boxes that look like a name, address, phone, email,
     GSTIN or PIN get a token the browser does not know, because Chrome still fills addresses for a plain "off".
     A box that asks for its own value (search, a password, data-ac) is left alone. NSBiz's own datalist suggestions still show. */
  var AC_SEL = 'input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]):not([type=submit]):not([type=button]):not([type=range]):not([type=color]):not([type=password]):not([data-ac]),textarea:not([data-ac]),select:not([data-ac])';   /* the state list too: Chrome reads it as part of an address */
  var AC_ADDR = /name|addr|city|town|district|pin|zip|postal|state|country|phone|mobile|tel|email|mail|upi|gst|pan|party|cust|supp|payee|buyer|seller|ship|consign|landlord|tenant|guest|patient|bank|ifsc|acc/i;
  function noAuto(el) {
    if (!el || el.nodeType !== 1) return;
    var list = el.matches && el.matches(AC_SEL) ? [el] : [];
    if (el.querySelectorAll) list = list.concat([].slice.call(el.querySelectorAll(AC_SEL)));
    list.forEach(function (x) {
      if (x.type === 'search' || x.getAttribute('data-ac-done')) return;
      x.setAttribute('data-ac-done', '1');
      var a = x.getAttribute('autocomplete');
      if (a && a !== 'on' && a !== 'off') return;   /* the page asked for something on purpose (a plain off is made stronger below) */
      var lb = x.closest('label') || (x.id && document.querySelector('label[for="' + x.id + '"]')), hint = (x.id || '') + ' ' + (x.name || '') + ' ' + (x.getAttribute('list') || '') + ' ' + (x.type || '') + ' ' + (x.placeholder || '') + ' ' + (lb ? (NS.meaning ? NS.meaning(lb.textContent.trim()) + ' ' : '') + lb.textContent : '');   /* the label's key and English words, so it works in every language */
      /* "transaction-currency" is a type the browser knows and never fills or saves: it stops Chrome reading the box as part of an address and
         offering "Save address?" after a voucher is saved (owner, 19 Nov: shown on every voucher with the party's address). An unknown word was not enough. */
      x.setAttribute('autocomplete', AC_ADDR.test(hint) ? 'transaction-currency' : 'off');
    });
    if (el.tagName === 'FORM' && !el.getAttribute('autocomplete')) el.setAttribute('autocomplete', 'off');
    if (el.querySelectorAll) [].forEach.call(el.querySelectorAll('form:not([autocomplete])'), function (f) { f.setAttribute('autocomplete', 'off'); });
  }
  NS.noAutofill = function () {
    if (!document.body) return;
    noAuto(document.body);
    if (window.MutationObserver) new MutationObserver(function (ms) { ms.forEach(function (m) { [].forEach.call(m.addedNodes, noAuto); }); }).observe(document.body, { childList: true, subtree: true });
    document.addEventListener('focusin', function (e) { noAuto(e.target); }, true);   /* a box drawn some other way: before the browser offers anything */
  };

  /* ---------- NSBiz's own pick list for every box with saved choices (owner 23 Nov: "use a popup box for customer and items
     so the browser's autofill will not react"). Chrome mixes its autofill into the browser's datalist dropdown, so a box with a
     datalist becomes read-only (the browser never fills read-only boxes) and opens this list instead: click it, or just start
     typing. The list shows the saved names (starting with the typed letters first), arrow keys + Enter pick, a name that is not
     saved yet is taken as typed (Enter), "+ New party / item" opens the quick-add box. The box keeps its value and list, so every
     screen reads it as before; picking sends the same input/change events typing did. data-nopick leaves a box as it is. ---------- */
  var PK = { box: null, inp: null, at: 0 };
  function pkOpts(inp) {
    /* every list the box has had: a screen that gives one box two lists (rent receipt: saved businesses, then landlords of earlier receipts) shows both */
    var ids = [inp.getAttribute('list') || ''].concat(inp._pkLists || []), seen = {}, out = [];
    ids.forEach(function (id) { var dl = document.getElementById(id); if (dl) [].forEach.call(dl.options, function (o) { var v = String(o.value || '').trim(); if (!v || seen[v.toLowerCase()]) return; seen[v.toLowerCase()] = 1; out.push({ v: v, l: o.label && o.label !== v ? o.label : '' }); }); });
    return out;
  }
  function pkWord(inp) { var q = qaOf(inp); return q ? (q.kind === 'item' ? NS.t('pk.newi') : NS.t('pk.newp')) : ''; }
  /* On a phone the list is a panel at the bottom of the screen, and the keyboard stays away until "Type to search" is tapped.
     Until 1 Dec 2026 opening the list also opened the keyboard, the keyboard changed the window's size, and the list closed on
     every change of size: nobody could choose a party or an item on an Android phone. Never close it on resize again. */
  function pkTouch() { return !!(window.matchMedia && matchMedia('(pointer: coarse)').matches); }
  function pkClose(back) {
    if (!PK.box) return;
    var inp = PK.inp; PK.box.remove(); PK.box = null; PK.inp = null;
    if (PK.bg) { PK.bg.remove(); PK.bg = null; }
    if (PK.cw) { var w = PK.cw; PK.cw = null; w.onclose = null; try { w.destroy(); } catch (e) {} }
    if (PK.dlg) { PK.dlg.removeEventListener('cancel', pkCancel, true); PK.dlg = null; }
    document.removeEventListener('mousedown', pkOut, true); window.removeEventListener('resize', pkFit); window.removeEventListener('scroll', pkScroll, true); window.removeEventListener('hashchange', pkClose0);
    pkViews().forEach(function (v) { v.removeEventListener('resize', pkFit); v.removeEventListener('scroll', pkFit); });
    if (back && inp && document.contains(inp)) { inp._pkSkip = Date.now(); inp.focus(); }
  }
  function pkClose0() { pkClose(false); }
  function pkCancel(e) { if (e.target === PK.dlg) { e.preventDefault(); e.stopImmediatePropagation(); pkClose(true); } }
  /* the window changed size (the phone's keyboard, the phone turned, a computer window made smaller): the list moves with it */
  function pkFit() { if (!PK.box) return; if (!document.contains(PK.inp) || !PK.inp.getClientRects().length) pkClose(false); else pkPlace(); }
  /* the part of the screen you can see above the keyboard: this page's own, and the App's when this page is shown inside it */
  function pkTop() { try { return window.parent !== window && window.frameElement && window.parent.visualViewport ? window.parent : null; } catch (e) { return null; } }
  function pkViews() { var l = [], p = pkTop(); if (window.visualViewport) l.push(window.visualViewport); if (p) l.push(p.visualViewport); return l; }
  function pkSeen() {
    var v = window.visualViewport, a = v ? v.offsetTop : 0, z = v ? v.offsetTop + v.height : window.innerHeight, p = pkTop();
    if (p) { var f = window.frameElement.getBoundingClientRect(), pv = p.visualViewport; a = Math.max(a, pv.offsetTop - f.top); z = Math.min(z, pv.offsetTop + pv.height - f.top); }
    return { top: a, bottom: Math.max(z, a + 160), wide: window.innerWidth };
  }
  NS.seen = pkSeen;
  NS.pkBack = function () { if (!PK.box) return false; pkClose(true); return true; };   /* the phone's Back closes the list first, not the voucher under it */
  function pkScroll(e) { if (PK.box && !PK.box.contains(e.target)) pkPlace(); }
  function pkOut(e) { if (PK.box && !PK.box.contains(e.target) && e.target !== PK.inp && e.target !== PK.bg) pkClose(false); }
  /* the phone panel: as tall as its names need (not more than 4/5 of the screen) and it keeps that height while you search */
  function pkSheet() {
    var b = PK.box, ul = b.querySelector('.pk-ul'), s = pkSeen(), see = s.bottom - s.top, at = ul.scrollTop;
    if (PK.wide !== s.wide) { PK.wide = s.wide; PK.h = 0; PK.full = 0; }
    PK.full = Math.max(PK.full, see);
    b.style.height = 'auto'; b.style.maxHeight = 'none';
    PK.h = Math.max(PK.h, 200, Math.min(b.offsetHeight, Math.round(PK.full * 0.8)));
    var h = Math.min(PK.h, see - 8), y = s.bottom - h;
    b.style.height = h + 'px'; b.style.top = y + 'px'; ul.scrollTop = at;
    var off = b.getBoundingClientRect().top - y; if (Math.abs(off) > 1) b.style.top = (y - off) + 'px';   /* inside a box that moves what it holds */
  }
  function pkPlace() {
    if (PK.touch) { pkSheet(); return; }
    var b = PK.box, r = PK.inp.getBoundingClientRect(), w = Math.max(r.width, 300), vh = window.innerHeight, vw = window.innerWidth;
    b.style.width = Math.min(w, vw - 16) + 'px';
    b.style.left = Math.max(8, Math.min(r.left, vw - Math.min(w, vw - 16) - 8)) + 'px';
    var below = vh - r.bottom - 8, h = Math.min(360, Math.max(below, r.top - 8));
    b.style.maxHeight = h + 'px';
    if (below >= 220 || below >= r.top) { b.style.top = (r.bottom + 2) + 'px'; b.style.bottom = ''; } else { b.style.top = ''; b.style.bottom = (vh - r.top + 2) + 'px'; }
  }
  function pkPick(v) {
    var inp = PK.inp; if (!inp) return;
    pkClose(false);
    inp.value = v;
    inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true }));
    /* on to the next box, as Enter does on every screen */
    var f = inp.form || inp.closest('form, dialog, .card, section') || document.body;
    var all = [].filter.call(f.querySelectorAll('input,select,textarea'), function (x) { return !x.disabled && x.type !== 'hidden' && x.type !== 'checkbox' && x.offsetParent !== null && !x.closest('details:not([open])'); });
    var i = all.indexOf(inp); inp._pkSkip = Date.now();
    if (PK.touch) { if (document.contains(inp)) inp.focus({ preventScroll: true }); return; }   /* the next box would open the keyboard over the form */
    if (i >= 0 && all[i + 1]) all[i + 1].focus(); else inp.focus();
  }
  function pkDraw() {
    var q = PK.box.querySelector('.pk-q'), ul = PK.box.querySelector('.pk-ul'), t = q.value.trim().toLowerCase(), cur = PK.inp.value.trim(), all = PK.all;
    /* just opened: every name, with the one in the box marked, so another one can be chosen at once */
    var L = PK.opts.filter(function (o) { return all || !t || (o.v + ' ' + o.l).toLowerCase().indexOf(t) >= 0; });
    if (!all) L.sort(function (a, b) { var x = a.v.toLowerCase().indexOf(t) === 0 ? 0 : 1, y = b.v.toLowerCase().indexOf(t) === 0 ? 0 : 1; return x - y; });
    L = L.slice(0, 200);
    var nw = pkWord(PK.inp), exact = L.some(function (o) { return o.v.toLowerCase() === t; });
    var rows = L.map(function (o, i) { return '<li role="option" class="pk-o" data-v="' + NS.esc(o.v) + '" id="pk-o' + i + '"><b>' + NS.esc(o.v) + '</b>' + (o.l ? '<small>' + NS.esc(o.l) + '</small>' : '') + '</li>'; });
    if (t && !exact) rows.push('<li role="option" class="pk-o pk-typed" data-v="' + NS.esc(q.value.trim()) + '">' + NS.esc(NS.t('pk.use', { v: q.value.trim() })) + '</li>');
    if (cur && (all || !t)) rows.push('<li role="option" class="pk-o pk-typed" data-clear="1">\u2715 ' + NS.esc(NS.t('it.rm')) + ': ' + NS.esc(cur) + '</li>');
    if (nw) rows.push('<li role="option" class="pk-o pk-new" data-new="1">+ ' + NS.esc(nw) + (t && !exact ? ': ' + NS.esc(q.value.trim()) : '') + '</li>');
    ul.innerHTML = rows.join('') || '<li class="pk-none">' + NS.esc(NS.t('pk.none')) + '</li>';
    PK.at = 0;
    if (all) {
      var w = cur.toLowerCase(), k = -1;
      [].forEach.call(ul.querySelectorAll('.pk-o'), function (x, i) { if (k < 0 && w && (x.getAttribute('data-v') || '').toLowerCase() === w) k = i; });
      PK.at = k >= 0 ? k : PK.touch ? -1 : 0;
    }
    pkMark();
  }
  function pkMark() {
    var o = PK.box.querySelectorAll('.pk-o'); if (!o.length || PK.at === -1) return;
    PK.at = Math.max(0, Math.min(PK.at, o.length - 1));
    [].forEach.call(o, function (x, i) { x.classList.toggle('on', i === PK.at); x.setAttribute('aria-selected', i === PK.at ? 'true' : 'false'); });
    o[PK.at].scrollIntoView({ block: 'nearest' });
  }
  function pkChoose(li) {
    if (!li) return;
    if (li.getAttribute('data-clear')) { pkPick(''); return; }
    if (li.getAttribute('data-new')) { var inp = PK.inp, v = PK.box.querySelector('.pk-q').value.trim(); pkClose(false); inp.value = v; inp._pkSkip = Date.now(); inp.focus(); NS.quickAdd(inp); return; }
    pkPick(li.getAttribute('data-v'));
  }
  function pkOpen(inp, typed) {
    if (PK.box) pkClose(false);
    var tch = PK.touch = pkTouch(), host = inp.closest('dialog[open]') || document.body;   /* inside a box shown on top of the page, or it would sit behind it */
    var name = ((inp.labels && inp.labels[0] ? inp.labels[0].textContent : '') || inp.getAttribute('aria-label') || '').replace(/[*?]+\s*$/, '').trim() || NS.t('pk.pick');
    PK.h = PK.full = PK.wide = 0; PK.all = typed == null;
    if (tch) { PK.bg = NS.el('div', { 'class': 'pk-bg', 'data-still': '' }); host.appendChild(PK.bg); PK.bg.addEventListener('click', function (e) { e.stopPropagation(); pkClose(true); }); }
    var b = PK.box = NS.el('div', { 'class': 'pk-box' + (tch ? ' pk-sheet' : ''), tabindex: '-1', 'data-still': '', role: 'dialog', 'aria-label': name });   /* data-still: the screen's fade would move it while its place is worked out */
    b.innerHTML = (tch ? '<div class="pk-top"><b>' + NS.esc(name) + '</b><button type="button" class="pk-x" data-noic aria-label="' + NS.esc(NS.t('blk.close')) + '">\u2715</button></div>' : '') + '<input class="pk-q" type="search" role="combobox" aria-expanded="true" aria-autocomplete="list" autocomplete="off" spellcheck="false" placeholder="' + NS.esc(NS.t('pk.find')) + '">' +
      '<ul class="pk-ul" role="listbox"></ul><p class="pk-hint">' + NS.esc(NS.t('pk.hint')) + '</p>';
    host.appendChild(b);
    PK.inp = inp; PK.opts = pkOpts(inp);
    var q = b.querySelector('.pk-q');
    q.value = typed != null ? typed : tch ? '' : inp.value;
    if (!tch) pkPlace();
    pkDraw(); if (tch) { pkPlace(); pkMark(); }
    if (tch && typed == null) b.focus({ preventScroll: true }); else { q.focus(); if (typed == null) q.select(); }
    q.addEventListener('input', function () { PK.all = false; pkDraw(); });
    if (tch) {
      b.querySelector('.pk-x').addEventListener('click', function () { pkClose(true); });
      /* the phone's Back: a voucher screen asks NS.pkBack (desk.js); any other box or page is told here */
      if (host !== document.body && !host.classList.contains('vs')) { PK.dlg = host; host.addEventListener('cancel', pkCancel, true); }
      else if (host === document.body && typeof CloseWatcher === 'function') setTimeout(function () {
        if (PK.box !== b) return;
        try { PK.cw = new CloseWatcher(); PK.cw.onclose = function () { PK.cw = null; if (PK.box === b) pkClose(true); }; } catch (e) { PK.cw = null; }
      }, 0);
    }
    /* a list that is still being read (NS.suggest fills it on focus): drawn again when it arrives */
    if (window.MutationObserver) { var mo = new MutationObserver(function () { if (PK.inp !== inp) { mo.disconnect(); return; } var at = PK.at; PK.opts = pkOpts(inp); pkDraw(); if (PK.touch) pkPlace(); if (!PK.all) { PK.at = at; pkMark(); } });
      [inp.getAttribute('list') || ''].concat(inp._pkLists || []).forEach(function (id) { var d = document.getElementById(id); if (d) mo.observe(d, { childList: true }); }); }
    b.addEventListener('keydown', function (e) {
      if (e.target.tagName === 'BUTTON' && e.key !== 'Escape') return;
      if (e.target !== q && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) { q.focus(); return; }   /* a keyboard joined to a phone or tablet: the letter goes into the search */
      if (e.key === 'ArrowDown') { e.preventDefault(); PK.at++; pkMark(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); PK.at--; pkMark(); }
      else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); var on = b.querySelector('.pk-o.on'); if (on) pkChoose(on); else if (q.value.trim()) pkPick(q.value.trim()); else pkClose(true); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); pkClose(true); }
      else if (e.key === 'Tab') { var o2 = b.querySelector('.pk-o.on:not(.pk-new)'); if (o2 && q.value.trim()) { e.preventDefault(); pkChoose(o2); } else pkClose(false); }
    });
    b.addEventListener('mousedown', function (e) { if (e.target !== q) e.preventDefault(); });
    b.addEventListener('click', function (e) { var li = e.target.closest('.pk-o'); if (li) pkChoose(li); });
    document.addEventListener('mousedown', pkOut, true); window.addEventListener('resize', pkFit); window.addEventListener('scroll', pkScroll, true); window.addEventListener('hashchange', pkClose0);
    pkViews().forEach(function (v) { v.addEventListener('resize', pkFit); v.addEventListener('scroll', pkFit); });
  }
  function pkWant(x) { return x && x.tagName === 'INPUT' && x.getAttribute('list') && x.type !== 'search' && !x.hasAttribute('data-nopick') && !x.closest('[data-nopick], .pk-box'); }
  function pkSet(el) {
    /* transporter, vehicle, transporter ID and driver boxes (found by their ids, see dispatch masters): their saved list now, not on first focus */
    if (el && el.querySelectorAll) [].forEach.call(el.querySelectorAll('input:not([list])'), function (x) { var k = dKind(x); if (k && k !== 'dphone') { x.setAttribute('list', 'ns-dl-' + k); NS.dispatch().then(function (D) { dList(k, D); }); } });
    var L = el && el.querySelectorAll ? [].slice.call(el.querySelectorAll('input[list]')) : [];
    if (pkWant(el)) L.push(el);
    L.forEach(function (x) { if (!pkWant(x) || x.hasAttribute('data-pk')) return; x.setAttribute('data-pk', ''); if (!x.readOnly) { x.readOnly = true; x.setAttribute('data-pkro', ''); } });
  }
  /* a box becomes a pick list BEFORE it can get the cursor (phones, 1 Dec 2026: a form put the cursor in the party box as it opened,
     a moment before the box was read-only, so Chrome showed its own list of names although nobody had tapped) */
  NS.pickSet = pkSet; NS.isTouch = pkTouch;
  NS.pickers = function () {
    if (!document.body || NS._pk) return; NS._pk = 1;
    pkSet(document.body);
    document.addEventListener('focus', function (e) { var t = e.target; if (t && t.tagName === 'INPUT' && !t.hasAttribute('data-pk') && pkWant(t)) pkSet(t); }, true);
    if (window.MutationObserver) new MutationObserver(function (ms) { ms.forEach(function (m) { [].forEach.call(m.addedNodes, function (n) { if (n.nodeType === 1) pkSet(n); }); if (m.type === 'attributes') { if (m.oldValue && m.oldValue !== m.target.getAttribute('list')) (m.target._pkLists = m.target._pkLists || []).push(m.oldValue); pkSet(m.target); } }); })
      .observe(document.body, { childList: true, subtree: true, attributes: true, attributeOldValue: true, attributeFilter: ['list'] });
    var ok = function (t) { return t && t.hasAttribute && t.hasAttribute('data-pkro') && !t.disabled; };
    /* makers-better: on a maker page with nothing saved yet (NS.mkFresh, makerux.js) a name box is a plain box: the pick list
       would only say "Use as typed". It becomes a pick list again when the page next opens with saved names. */
    var plain = function (t) { return NS.mkFresh && document.documentElement.hasAttribute('data-maker') && ok(t) && !t.closest('dialog'); };
    var unlock = function (e) { var t = e.target; if (!plain(t)) return; t.readOnly = false; t.removeAttribute('data-pkro'); t.setAttribute('data-pkfree', ''); };
    document.addEventListener('pointerdown', unlock, true); document.addEventListener('focusin', unlock, true);
    document.addEventListener('click', function (e) { var t = e.target; if (ok(t) && !PK.box) pkOpen(t); }, true);
    document.addEventListener('keydown', function (e) {
      var t = e.target; if (!ok(t)) return;
      var k = e.key;
      if (k.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); pkOpen(t, k); }
      else if (k === 'ArrowDown' || k === 'F4' || (k === 'Enter' && !t.value.trim()) || k === 'Backspace' || k === 'Delete') { e.preventDefault(); e.stopPropagation(); pkOpen(t, k === 'Backspace' ? t.value.slice(0, -1) : k === 'Delete' ? '' : null); }
    }, true);
    /* a read-only box is skipped by the browser's own "required" check: NSBiz checks it */
    document.addEventListener('submit', function (e) {
      var f = e.target, miss = f && f.querySelector && [].filter.call(f.querySelectorAll('input[data-pkro][required]'), function (x) { return !x.disabled && x.offsetParent !== null && !x.value.trim(); })[0];
      if (!miss) return;
      e.preventDefault(); e.stopImmediatePropagation();
      NS.toast(NS.t('pk.need'), 'bad'); miss.focus(); pkOpen(miss);
    }, true);
  };

  /* ---------- update notice (owner 3 Dec 2026): when a newer version of this site is published, an open page shows
     "Some changes have been made. Please click Refresh to update your app." Refresh empties this site's saved copies (the
     service worker's ns-* caches), asks for the newest sw.js and reloads, so every new file is fetched again (a hard refresh).
     A newer version = a new sw.js (its name holds a fingerprint of every bundle, so any code or style change makes one). The
     browser looks for it on page loads; the App lives on one page, so we also ask every 30 minutes and when the window comes
     back into view. Only the top page shows the notice (pages inside the App's frames do not); never on a first visit. ---------- */
  NS.updates = function () {
    if (!('serviceWorker' in navigator) || location.protocol !== 'https:') return;
    var top = true; try { top = window.top === window; } catch (e) { top = false; }
    if (!top) return;
    var had = !!navigator.serviceWorker.controller, shown = false;
    function hard() {
      var go = function () { location.reload(); };
      var jobs = [];
      if (window.caches) jobs.push(caches.keys().then(function (k) { return Promise.all(k.filter(function (n) { return /^ns-/.test(n); }).map(function (n) { return caches.delete(n); })); }));
      jobs.push(navigator.serviceWorker.getRegistration().then(function (r) { return r && r.update(); }));
      Promise.all(jobs).then(go, go); setTimeout(go, 4000);
    }
    function bar() {
      if (shown || !document.body) return; shown = true;
      var b = NS.el('div', { id: 'ns-upd', class: 'ns-upd', role: 'status', 'aria-live': 'polite' });
      b.innerHTML = '<span class="ns-upd-m"></span><span class="ns-upd-b"><button type="button" class="btn primary" data-upd-go></button><button type="button" class="btn" data-upd-later></button></span>';
      var fill = function () { b.querySelector('.ns-upd-m').textContent = NS.t('upd.msg'); b.querySelector('[data-upd-go]').textContent = NS.t('upd.go'); b.querySelector('[data-upd-later]').textContent = NS.t('upd.later'); };
      fill(); document.addEventListener('ns-lang', fill);
      b.querySelector('[data-upd-later]').onclick = function () { b.remove(); shown = false; setTimeout(function () { if (!document.getElementById('ns-upd')) bar(); }, 60 * 60 * 1000); };
      b.querySelector('[data-upd-go]').onclick = function () {
        /* an entry still being typed (open, or parked in the status bar) would be lost: ask first */
        if (document.querySelector('dialog[data-dirty]') && NS.ask) {
          NS.ask(NS.t('upd.unsaved'), { ok: NS.t('upd.go'), danger: true }).then(function (yes) { if (yes) hard(); });
        } else hard();
      };
      document.body.appendChild(b);
    }
    navigator.serviceWorker.addEventListener('controllerchange', function () { if (had) bar(); had = true; });
    navigator.serviceWorker.getRegistration().then(function (r) {
      if (!r) return;
      if (r.waiting && had) bar();
      var check = function () { if (navigator.onLine !== false) r.update().catch(function () {}); };
      setInterval(check, 30 * 60 * 1000);
      document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') check(); });
    }).catch(function () {});
  };

  /* ---------- page start ---------- */
  NS.start = function () {
    var lang = NS.initLang ? NS.initLang() : null;
    NS.initTheme();
    NS.motion(); NS.noAutofill(); NS.pickers();
    NS.btnIcons(); NS.nsbMarks();
    var y = NS.$('[data-year]'); if (y) y.textContent = new Date().getFullYear();
    NS.sponsor();
    NS.adPlaces();
    NS.sideCards();
    if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js').catch(function () {});
    NS.updates();
    /* the loading screen stays until the screen text is in the reader's language (at most 1.2 s), so English never flashes first */
    /* on the first page of a visit it also waits until the logo has drawn itself (NS_BOOT_T, set in the page head; at most 3 s more) */
    var show = function () {
      var add0 = function () { if (!NS.leaving) document.documentElement.classList.add('ready'); };
      var full = NS.$('#app:not([data-secs])') && !document.documentElement.classList.contains('embed');
      var add = !full ? add0 : function () {
        if (window.__nsAppData) return add0();
        var go = function () { clearTimeout(t); document.removeEventListener('ns-app-data', go); add0(); };
        var t = setTimeout(go, Math.max(0, 5000 - performance.now()));
        document.addEventListener('ns-app-data', go);
      };
      var boot = NS.$('.boot');
      if (!window.NS_BOOT_T || !boot) return add();
      if (!boot.getAnimations) return setTimeout(add, Math.max(0, NS_BOOT_T - performance.now()));
      var done = boot.getAnimations({ subtree: true }).filter(function (a) { return a.effect && a.effect.getComputedTiming().iterations !== Infinity; })
        .map(function (a) { return a.finished; });
      Promise.race([Promise.all(done), new Promise(function (r) { setTimeout(r, 3000); })]).then(add, add);
    };
    if (lang && lang.then) Promise.race([lang, new Promise(function (r) { setTimeout(r, 1200); })]).then(show, show);
    else show();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', NS.start); else NS.start();
})();

/* A page shown inside the App's frame (another address than the App's: the feature sites, a maker's guide pages):
   a link to another Nivesh Sahayak page asks the App to open it on its own screen, so Back, the title and the App's
   keys keep working and the App never ends up inside its own frame. Links to other websites open in a new tab
   (most of them refuse to be shown in a frame). Same-origin App copies (/do/<site>/) use inapp.js instead. */
(function () {
  'use strict';
  if (window.self === window.top) return;
  try { if (window.parent.location.origin === location.origin) return; } catch (e) {}
  var FAM = /(^|\.)niveshsahayak\.in$/;
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || a.hasAttribute('download') || a.target === '_blank') return;
    var u; try { u = new URL(a.href); } catch (er) { return; }
    if (!/^https?:$/.test(u.protocol)) return;
    if (u.origin === location.origin && u.pathname === location.pathname && u.search === location.search) return;   /* a place on this page */
    e.preventDefault();
    if (FAM.test(u.hostname)) { try { window.parent.postMessage({ nsOpen: u.href }, '*'); return; } catch (er2) {} }
    window.open(u.href, '_blank', 'noopener');
  }, true);
})();

/* All tools list (owner 13 Dec 2026): subject tabs and the Find box filter the rows (build.py tools_block, .tl2) */
(function () {
  function apply(sec) {
    var tab = (sec.querySelector('.tl-tabs [aria-pressed=true]') || {}).getAttribute ? sec.querySelector('.tl-tabs [aria-pressed=true]').getAttribute('data-tl') : '*';
    var q = ((sec.querySelector('.tl-find') || {}).value || '').trim().toLowerCase().split(/\s+/).filter(Boolean), any = false;
    [].forEach.call(sec.querySelectorAll('.tl-grp'), function (g) {
      var inTab = tab === '*' || g.getAttribute('data-tl-grp') === tab, n = 0;
      [].forEach.call(g.querySelectorAll('.tl-row'), function (r) {
        var t = r.textContent.toLowerCase(), ok = inTab && q.every(function (w) { return t.indexOf(w) >= 0; });
        r.hidden = !ok; if (ok) n++;
      });
      g.hidden = !n; if (n) any = true;
    });
    var none = sec.querySelector('.tl-none'); if (none) none.hidden = any;
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.tl2 .tl-tabs button'); if (!b) return;
    var sec = b.closest('.tl2');
    [].forEach.call(sec.querySelectorAll('.tl-tabs button'), function (x) { x.setAttribute('aria-pressed', String(x === b)); });
    apply(sec);
  });
  document.addEventListener('input', function (e) { if (e.target.classList && e.target.classList.contains('tl-find')) apply(e.target.closest('.tl2')); });
})();
