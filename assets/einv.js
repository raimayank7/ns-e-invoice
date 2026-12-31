/* NS e-invoice and e-way bill files (no server, no API): the invoice becomes the government JSON format,
   the user uploads it on the portal, then loads the portal's reply so the bill prints with IRN, Ack and signed QR.
   e-invoice: FORM GST INV-01 v1.1 (notified 60/2020-CT; IRP bulk upload takes an array of invoices). v1.2 from 1 Jan 2027
   (05/2026-CT) adds SupTyp RCMDOM/RCMIMP for buyers' self-invoices, not needed for sales invoices.
   e-way bill: the portal's bulk generation JSON {version, billLists}. Its key names differ from the e-way bill API
   (transType, actualFromStateCode, actualToStateCode, OthValue, TotNonAdvolVal), as the portal's bulk tool and the
   India Compliance app use them. Rules checked 4 Nov 2026 (NiveshSahayak/Tax research). Check against the portals when they change. */
(function () {
  'use strict';
  var $ = NS.$, $$ = NS.$$, esc = NS.esc, num = NS.num, r2 = NS.r2, t = NS.t;

  var EI_GO = /[?&]ei=1(&|$)/.test(NS.startQuery || location.search);   /* read at load: the maker clears ?open=...&ei=1 from the address right after opening the bill */
  var EWB_VERSION = '1.0.0621';   /* copy from the portal's Help > Bulk Generation Tools sample when it changes */
  /* e-way bill limit for movement inside the state, where a state has raised it above Rs 50,000 (advice only, never blocks).
     Reported state notifications (Tax research area 4); inter-state is always Rs 50,000. Rajasthan: Rs 2 lakh within one city. */
  var EWB_LIMIT = { '03': 100000, '07': 100000, '08': 100000, '10': 100000, '20': 100000, '22': 100000, '23': 100000, '27': 100000, '33': 100000 };
  var AATO = ['', 'lt5', '5to10', '10p'];   /* turnover band: e-invoice and the 30-day rule depend on it */
  function savedAato() { try { return localStorage.getItem('ns-aato') || ''; } catch (e) { return ''; } }
  var SUP = ['B2B', 'SEZWP', 'SEZWOP', 'EXPWP', 'EXPWOP', 'DEXP'];
  var RATES = [0, 0.1, 0.25, 1, 1.5, 3, 5, 6, 7.5, 12, 18, 28, 40];
  /* our units → GST unit quantity codes (UQC) */
  var UQC = { 'nos': 'NOS', 'pcs': 'PCS', 'kg': 'KGS', 'gm': 'GMS', 'ltr': 'LTR', 'ml': 'MLT', 'mtr': 'MTR', 'sq ft': 'SQF', 'box': 'BOX', 'pack': 'PAC', 'set': 'SET', 'pair': 'PRS', 'dozen': 'DOZ', 'bag': 'BAG', 'ton': 'TON' };
  var CODES = 'BAG BAL BDL BKL BOU BOX BTL BUN CAN CBM CCM CMS CTN DOZ DRM GGK GMS GRS GYD KGS KLR KME LTR MLT MTR MTS NOS OTH PAC PCS PRS QTL ROL SET SQF SQM SQY TBS TGM THD TON TUB UGS UNT YDS'.split(' ');
  /* words printed on the invoice (English, like the rest of the printout) */
  var P = { irn: 'IRN', ack: 'Ack No.', ackdt: 'Ack Date', ewb: 'E-Way Bill No.', ewbdt: 'E-Way Bill Date', till: 'Valid till', qr: 'e-Invoice QR' };

  function ex(d) { var e = d.einv || (d.einv = { sup: 'B2B', dist: String(d.buyer && +d.buyer.km > 0 ? +d.buyer.km : 0), mode: '1', veh: '', vtype: 'R', tid: '', tname: '', tdoc: '', tdate: '', withEwb: false }); if (e.aato == null) e.aato = (d.seller && d.seller.aato) || savedAato(); if (d.type === 'exp' && d.kind) e.sup = d.kind.toUpperCase();
    /* the bill's own Dispatch details (owner 2026-11-18) fill the e-way part when it is still empty */
    var dp = d.disp || {}; if (!e.veh && dp.veh) e.veh = dp.veh; if (!e.tname && dp.tname) e.tname = dp.tname; if (!e.tdoc && dp.lr) e.tdoc = dp.lr; if (!e.tdate && dp.lrdate) e.tdate = dp.lrdate;
    if (dp.mode && (!e.mode || e.mode === '1')) e.mode = { Road: '1', Rail: '2', Air: '3', Ship: '4' }[dp.mode] || e.mode;
    return e; }
  /* which document is on screen (owner 20 Nov: the files from every sales-side document, not only the invoice):
     'inv' tax invoice / bill of supply / export invoice, 'cn' credit note to a customer, 'dn' debit note to a customer,
     'dc' delivery challan, 'cm' cash memo; '' = nothing to make (notes against purchases: the supplier makes those files). */
  function what(d) {
    if (d.type === 'note') return d.side === 'purchase' ? '' : d.kind === 'debit' ? 'dn' : 'cn';
    if (d.type === 'challan') return 'dc';
    if (d.type === 'cashmemo') return 'cm';
    return 'inv';
  }
  function gstOn(d) { return d.withGst !== false && !(d.seller && d.seller.reg === 'comp'); }
  function canEinv(d) { var w = what(d); return w === 'inv' ? d.kind === 'tax' || d.type === 'exp' : (w === 'cn' || w === 'dn') && gstOn(d); }
  function canEwb(d) { var w = what(d); return !!w && w !== 'dn'; }
  /* e-way bill sub-type of a challan (portal codes: 4 job work, 5 own use, 8 others) */
  var DC_SUB = { job: 4, transfer: 5, approval: 8, sale: 8, other: 8 }, DC_DESC = { approval: 'Supply on approval', sale: 'Sale, invoice to follow', other: 'Others' };
  function days(from) { return Math.round((Date.parse(NS.today()) - Date.parse(from)) / 864e5); }
  function dmy(iso) { var m = String(iso || '').match(/^(\d{4})-(\d\d)-(\d\d)/); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; }
  function digits(s) { return String(s || '').replace(/\D/g, ''); }
  function r3(n) { return Math.round((+n + Number.EPSILON) * 1000) / 1000; }
  function clip(s, n) { return String(s || '').replace(/\s+/g, ' ').trim().slice(0, n); }
  function lines(addr) {
    var l = String(addr || '').split(/\n/).map(function (x) { return x.trim(); }).filter(Boolean), a = '', b = '';
    l.forEach(function (x) { if (!b && (a ? a + ', ' + x : x).length <= 100) a = a ? a + ', ' + x : x; else b = b ? b + ', ' + x : x; });
    return [clip(a, 100), clip(b, 100)];
  }
  function unit(u) { var k = String(u || '').trim().toLowerCase(); return UQC[k] || (CODES.indexOf(k.toUpperCase()) >= 0 ? k.toUpperCase() : 'OTH'); }
  function isServ(hsn) { return /^99/.test(digits(hsn)); }
  function phone(p) { var x = digits(p); if (x.length === 12 && x.slice(0, 2) === '91') x = x.slice(2); return x.length >= 6 && x.length <= 12 ? x : null; }
  function email(e) { e = String(e || '').trim(); return /^[^\s@]{1,64}@[^\s@]+\.[^\s@]+$/.test(e) && e.length >= 6 && e.length <= 100 ? e : null; }
  function put(o, k, v) { if (v !== '' && v != null) o[k] = v; return o; }
  /* an optional text field the schema allows only from 3 characters (Addr2, TrdNm): left out when shorter */
  function put3(o, k, v) { return String(v || '').trim().length >= 3 ? put(o, k, v) : o; }
  /* the e-way bill portal codes a buyer outside India as 99 ("Other Countries"); our state list uses 96 like the e-invoice */
  function ewbState(c) { return c === '96' ? 99 : +c; }
  function fileName(prefix, no) { return prefix + '-' + (String(no || 'invoice').replace(/[^A-Za-z0-9-]+/g, '-').replace(/^-|-$/g, '') || 'invoice') + '.json'; }

  /* item lines with the portal's arithmetic: CGST = SGST per line, totals summed from lines */
  function itemRows(d, tt, export_) {
    var igst = export_ || !tt.intra, main = tt.rows.slice().sort(function (a, b) { return b.taxable - a.taxable; })[0];
    /* extra charges (freight, packing...) go in as their own lines: taxable, with the main item's HSN unless they have their own */
    var chg = (tt.charges || []).map(function (c) {
      var own = !(c.c.gst === '' || c.c.gst == null || c.c.gst === 'main');
      return { it: { desc: c.c.name || 'Charges', hsn: own && c.c.hsn || (main ? main.it.hsn : ''), qty: 1, unit: main ? main.it.unit : 'OTH', rate: c.amt }, taxable: c.amt, g: c.g, tax: c.tax };
    });
    return tt.rows.concat(chg).map(function (r, i) {
      var q = num(r.it.qty), rate = num(r.it.rate), tot = r2(q * rate), disc = r2(tot - r.taxable);
      var c = igst ? 0 : r2(r.tax / 2), ig = igst ? r.tax : 0;
      return { i: i, it: r.it, qty: r3(q), price: r3(rate), tot: tot, disc: disc, ass: r.taxable, g: r.g, cgst: c, sgst: c, igst: ig, val: r2(r.taxable + 2 * c + ig) };
    });
  }

  /* ---------- checks (problems block the download, notes are only shown) ---------- */
  /* first 3 digits of the PIN code allowed for each state, from the e-invoice portal's own Master Codes page (einvoice1.gst.gov.in/Others/MasterCodes, read 3 Dec 2026; code 25 Daman and Diu folded into 26) */
  var PINST = {"01":[[180,194]],"02":[[171,177]],"03":[[140,160]],"04":[[160,160]],"05":[[244,263]],"06":[[121,136]],"07":[[110,110]],"08":[[301,345]],"09":[[201,285]],"10":[[800,855]],"11":[[737,737]],"12":[[790,792]],"13":[[797,798]],"14":[[795,795]],"15":[[796,796]],"16":[[799,799]],"17":[[793,794]],"18":[[781,788]],"19":[[700,743]],"20":[[813,835]],"21":[[751,770]],"22":[[490,497]],"23":[[450,488]],"24":[[360,396]],"26":[[362,362],[396,396]],"27":[[400,445]],"29":[[560,591]],"30":[[403,403]],"31":[[682,682]],"32":[[670,695]],"33":[[600,643]],"34":[[533,533],[605,605],[607,607],[609,609]],"35":[[744,744]],"36":[[500,509]],"37":[[500,535]],"38":[[194,194]]};
  function pinOk(st, pin) { var r = PINST[st], p = +String(pin).slice(0, 3); return !r || r.some(function (x) { return p >= x[0] && p <= x[1]; }); }
  function check(d, tt, what) {
    var e = ex(d), bad = [], note = [], exp = /^EXP/.test(e.sup), s = d.seller, b = d.buyer;
    function need(ok, id, msg) { if (!ok) bad.push([id, msg]); }
    function place(who, pre) {
      /* say whose address it is: the same words ("Type the address") were shown for the business and the buyer */
      var w = (pre === 's' ? t('lg.biz') : t('lg.billto')) + ': ';
      need(lines(who.addr)[0].length >= 1, pre + '-addr', w + t('ev.addr'));
      need(clip(who.city, 50).length >= 3, pre + '-city', w + t('ev.city'));
      need(/^[1-9]\d{5}$/.test(digits(who.pin)), pre + '-pin', w + t('ev.pin'));
      need(!!who.state, pre + '-state', w + t('ev.state'));
      if (who.state && /^[1-9]\d{5}$/.test(digits(who.pin)) && !pinOk(who.state, digits(who.pin))) note.push(w + t('ev.pinst', { p: digits(who.pin), s: NS.stateName(who.state) }));
    }
    var wd = window.NSEinvWhat ? window.NSEinvWhat(d) : 'inv';
    if (what === 'einv' && !canEinv(d)) bad.push(['d-kind', wd === 'inv' ? t('ev.tax') : 'An e-invoice is made only for a note with GST, by a registered business.']);
    if (what === 'einv' && (wd === 'cn' || wd === 'dn') && !(d.orig && d.orig.no && d.orig.date)) bad.push(['d-ono', 'Type the number and date of the original invoice: the e-invoice of a credit or debit note must name it.']);
    if (what === 'ewb' && !canEwb(d)) bad.push([null, 'A debit note moves no goods, so it needs no e-way bill.']);
    need(NS.gstinCheck(s.gstin).ok && s.gstin.length === 15, 's-gstin', t(what === 'ewb' ? 'ev.ewbseller' : 'ev.sg'));
    need(!!s.name.trim(), 's-name', t('v.bname'));
    place(s, 's');
    var bgc = NS.gstinCheck(b.gstin);
    if (what === 'einv' && !exp) need(bgc.ok && b.gstin.length === 15, 'b-gstin', b.gstin && !bgc.ok ? t('ev.bgbad', { g: b.gstin }) + ' ' + (bgc.msg || '') : t('ev.bg'));   /* typed but wrong: say so (F3-11) */
    if (what === 'einv' && s.gstin && s.gstin === b.gstin) bad.push(['b-gstin', t('ev.same')]);
    need(!!b.name.trim(), 'b-name', t('ev.bname'));
    if (!(what === 'einv' && exp)) place(b, 'b');
    else { need(lines(b.addr)[0].length >= 1, 'b-addr', t('ev.addr')); need(clip(b.city, 50).length >= 3, 'b-city', t('ev.city')); }
    if (d.ship) { need(clip(d.ship.city, 50).length >= 3 && /^[1-9]\d{5}$/.test(digits(d.ship.pin)), 'sh-pin', t('ev.ship')); }
    need(tt.rows.length > 0, 'it-desc-0', t('v.item'));
    var no = String(d.no || '').toUpperCase();
    need(/^[A-Z1-9][A-Z0-9\/-]{0,15}$/.test(no), 'd-no', t('ev.no'));
    if (d.date > NS.today()) bad.push(['d-date', t('ev.future')]);
    tt.rows.forEach(function (r, i) {
      var h = digits(r.it.hsn);
      if (!/^\d{4}$|^\d{6}$|^\d{8}$/.test(h)) bad.push(['it-hsn-' + i, t('ev.hsn', { n: i + 1 })]);
      else if (what === 'einv' && h.length === 4) bad.push(['it-hsn-' + i, t('ev.hsn6', { n: i + 1 })]);
      if (d.kind === 'tax' && RATES.indexOf(r.g) < 0) bad.push(['it-gst-' + i, t('ev.rate', { n: i + 1, r: r.g })]);
    });
    if (what === 'einv') {
      if (/WP$/.test(e.sup) && tt.intra) bad.push(['d-pos', t('ev.igst')]);
      if (/WOP$/.test(e.sup) && tt.rows.some(function (r) { return r.tax; })) bad.push(['it-gst-0', t('ev.wop')]);
      var age = days(d.date);
      if (age >= 30) { if (e.aato === '10p') bad.push(['d-date', t('ev.old30')]); else if (!e.aato) note.push(t('ev.old')); }
      if (e.aato === 'lt5') note.push(t('ev.lt5'));
    }
    if (what === 'ewb' || (what === 'einv' && e.withEwb)) {
      var km = String(e.dist).trim() === '' ? 0 : +e.dist;
      if (!(km >= 0 && km <= 4000 && Math.floor(km) === km)) bad.push(['ei-dist', t('ev.dist')]);
      var v = String(e.veh || '').toUpperCase().replace(/[\s-]/g, '');
      /* state series, old 3-letter, Bharat series (22BH1234AB), temporary (TR...), defence/trade/other special series */
      if (v && !/^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{4}$|^[A-Z]{3}\d{4}$|^\d{2}BH\d{4}[A-Z]{1,2}$|^TR[A-Z0-9]{6,13}$|^(DF|TM|BP|NP)[A-Z0-9]{5,13}$/.test(v)) bad.push(['ei-veh', t('ev.veh')]);
      if (e.tid && String(e.tid).trim().length !== 15) bad.push(['ei-tid', t('ev.tid')]);
      else if (e.tid && !NS.gstinCheck(String(e.tid).trim()).ok) note.push(t('ev.tidchk'));
      /* the portal refuses an e-way bill for a document more than 180 days old (since 1 Jan 2025) */
      if (days(d.date) > 180) bad.push(['d-date', t('ev.old180')]);
      /* no vehicle and no transporter: the file is Part A only; say so (round C) */
      if (!v && !String(e.tid || '').trim() && !String(e.tdoc || '').trim()) note.push(t('ev.partA'));
      if (what === 'ewb') {
        var dest = d.pos || b.state, inside = !dest || dest === s.state, lim = inside && EWB_LIMIT[s.state] || 50000;
        if (tt.grand <= lim) note.push(lim > 50000 ? t('ev.smallst', { st: NS.stateName(s.state), v: NS.money(lim, false).replace(/\.00$/, '') }) : t('ev.small'));
        /* since 1 Mar 2024 e-invoice businesses make the e-way bill for a B2B invoice from the IRN */
        if (d.kind === 'tax' && NS.gstinCheck(b.gstin).ok && b.gstin && e.aato !== 'lt5') note.push(t('ev.fromirn'));
      }
    }
    return { bad: bad, note: note };
  }

  /* ---------- e-invoice JSON (INV-01 v1.1) ---------- */
  function einvoice(d, tt) {
    var e = ex(d), s = d.seller, b = d.buyer, exp = /^EXP/.test(e.sup), rows = itemRows(d, tt, e.sup !== 'B2B' && e.sup !== 'DEXP');
    var sa = lines(s.addr), ba = lines(b.addr);
    var seller = { Gstin: s.gstin, LglNm: clip(s.name, 100), Addr1: sa[0], Loc: clip(s.city, 50), Pin: +digits(s.pin), Stcd: s.state };
    put3(seller, 'Addr2', sa[1]); put(seller, 'Ph', phone(s.phone)); put(seller, 'Em', email(s.email));
    var buyer = { Gstin: exp ? 'URP' : b.gstin, LglNm: clip(b.name, 100), Pos: exp ? '96' : (d.pos || b.state), Addr1: ba[0], Loc: clip(b.city, 50),
      Pin: exp ? 999999 : +digits(b.pin), Stcd: exp ? '96' : b.state };
    put3(buyer, 'Addr2', ba[1]); put(buyer, 'Ph', phone(b.phone));
    var out = {
      Version: '1.1',
      TranDtls: { TaxSch: 'GST', SupTyp: e.sup, RegRev: d.rc ? 'Y' : 'N', IgstOnIntra: 'N' },
      DocDtls: { Typ: what(d) === 'cn' ? 'CRN' : what(d) === 'dn' ? 'DBN' : 'INV', No: String(d.no).toUpperCase(), Dt: dmy(d.date) },
      SellerDtls: seller, BuyerDtls: buyer
    };
    if (d.ship && d.ship.addr) {
      var sh = lines(d.ship.addr);
      var sg = String(d.ship.gstin || '').trim().toUpperCase();
      out.ShipDtls = put3({ LglNm: clip(d.ship.name || b.name, 100), Addr1: sh[0], Loc: clip(d.ship.city, 100), Pin: +digits(d.ship.pin), Stcd: d.ship.state || b.state }, 'Addr2', sh[1]);
      if (sg && NS.gstinCheck(sg).ok) out.ShipDtls = Object.assign({ Gstin: sg }, out.ShipDtls);   /* optional in INV-01 v1.1 */
    }
    var sum = { ass: 0, c: 0, s: 0, i: 0, val: 0, disc: 0 };
    out.ItemList = rows.map(function (r) {
      var serv = isServ(r.it.hsn), it = { SlNo: String(r.i + 1), PrdDesc: clip(r.it.desc, 300), IsServc: serv ? 'Y' : 'N', HsnCd: digits(r.it.hsn), Qty: r.qty };
      if (!serv) it.Unit = unit(r.it.unit);
      Object.assign(it, { UnitPrice: r.price, TotAmt: r.tot, Discount: r.disc, AssAmt: r.ass, GstRt: r.g, IgstAmt: r.igst, CgstAmt: r.cgst, SgstAmt: r.sgst, CesRt: 0, CesAmt: 0, CesNonAdvlAmt: 0, StateCesRt: 0, StateCesAmt: 0, StateCesNonAdvlAmt: 0, OthChrg: 0, TotItemVal: r.val });
      sum.ass += r.ass; sum.c += r.cgst; sum.s += r.sgst; sum.i += r.igst; sum.val += r.val;
      return it;
    });
    var items = r2(sum.val), grand = tt.grand;
    out.ValDtls = { AssVal: r2(sum.ass), CgstVal: r2(sum.c), SgstVal: r2(sum.s), IgstVal: r2(sum.i), CesVal: 0, StCesVal: 0, Discount: 0, OthChrg: r2(tt.tcs || 0), RndOffAmt: r2(grand - items - (tt.tcs || 0)), TotInvVal: grand };   /* TCS (income tax) is an other charge, not GST */
    if (s.bankAcc) out.PayDtls = put(put({ Nm: clip(s.name, 100), AccDet: clip(s.bankAcc, 18) }, 'FinInsBr', clip(s.bankIfsc, 11)), 'Mode', '');
    /* export details (export-invoice site, d.exp from export.js): shipping bill, port, currency, country */
    var x = d.exp;
    if (exp && x) out.ExpDtls = put(put(put(put(put({ RefClm: x.refund === 'Y' ? 'Y' : 'N' }, 'ShipBNo', clip(x.sbNo, 20)), 'ShipBDt', dmy(x.sbDate)), 'Port', clip(x.port, 10).toUpperCase()), 'ForCur', clip(x.cur, 3).toUpperCase()), 'CntCode', clip(x.country, 2).toUpperCase());
    if (e.withEwb) out.EwbDtls = ewbPart(e, true);
    /* credit / debit note: the invoice it is against (INV-01 RefDtls.PrecDocDtls) */
    if ((what(d) === 'cn' || what(d) === 'dn') && d.orig && d.orig.no) out.RefDtls = { PrecDocDtls: [{ InvNo: clip(String(d.orig.no).toUpperCase(), 16), InvDt: dmy(d.orig.date) }] };
    return [out];
  }
  function ewbPart(e, forIrp) {
    var v = String(e.veh || '').toUpperCase().replace(/[\s-]/g, ''), o = {};
    if (forIrp) {
      o.Distance = +e.dist || 0;
      put(o, 'TransId', clip(e.tid, 15).toUpperCase()); put(o, 'TransName', clip(e.tname, 100));
      if (v || e.tdoc) { o.TransMode = String(e.mode || '1'); put(o, 'TransDocNo', clip(e.tdoc, 15)); put(o, 'TransDocDt', dmy(e.tdate)); put(o, 'VehNo', v); if (v) o.VehType = e.vtype || 'R'; }
      return o;
    }
    /* official bulk schema (NIC, Version 1.0.0621): transMode and transDistance are numbers; no Part B (vehicle or transport doc) = Part A only, no validity yet */
    var o2 = { transporterId: clip(e.tid, 15).toUpperCase(), transporterName: clip(e.tname, 25)   /* official bulk attributes: Text(25) */, transDocNo: clip(e.tdoc, 15), transDistance: +e.dist || 0, transDocDate: dmy(e.tdate), vehicleNo: v, vehicleType: e.vtype || 'R' };
    if (v || e.tdoc) o2.transMode = +(e.mode || 1);
    return o2;
  }

  /* ---------- e-way bill JSON (bulk generation) ---------- */
  function ewaybill(d, tt) {
    var e = ex(d), s = d.seller, b = d.buyer, rows = itemRows(d, tt, false), sa = lines(s.addr), ba = lines(b.addr), to = d.ship && d.ship.addr ? d.ship : null;
    var ta = to ? lines(to.addr) : ba, main = rows.slice().sort(function (x, y) { return y.ass - x.ass; })[0];
    var bill = {
      userGstin: s.gstin, supplyType: 'O', subSupplyType: +e.sub || (/^EXP/.test(e.sup) ? 3 : 1), subSupplyDesc: +e.sub === 8 ? clip(e.subDesc || 'Others', 20) : '', docType: e.dtype || (d.kind === 'tax' || d.type === 'exp' || (d.type === 'cashmemo' && gstOn(d)) ? 'INV' : 'BIL'),
      docNo: String(d.no).toUpperCase(), docDate: dmy(d.date),
      fromGstin: s.gstin, fromTrdName: clip(s.name, 100), fromAddr1: sa[0], fromAddr2: sa[1], fromPlace: clip(s.city, 50), fromPincode: +digits(s.pin),
      actualFromStateCode: +s.state, fromStateCode: +s.state,
      toGstin: b.gstin && NS.gstinCheck(b.gstin).ok ? b.gstin : 'URP', toTrdName: clip(b.name, 100), toAddr1: ta[0], toAddr2: ta[1],
      toPlace: clip((to || b).city, 50), toPincode: +digits((to || b).pin), actualToStateCode: ewbState((to && to.state) || b.state), toStateCode: ewbState(d.pos || b.state),
      transType: +((d.disp || {}).ttype) || (to ? 2 : 1),   /* owner 23 Nov: the type the user chose in the dispatch details */
      OthValue: r2(tt.roundOff + (tt.tcs || 0)), totalValue: r2(tt.taxable), cgstValue: r2(rows.reduce(function (a, r) { return a + r.cgst; }, 0)), sgstValue: r2(rows.reduce(function (a, r) { return a + r.sgst; }, 0)),
      igstValue: r2(rows.reduce(function (a, r) { return a + r.igst; }, 0)), cessValue: 0, TotNonAdvolVal: 0, totInvValue: tt.grand
    };
    Object.assign(bill, ewbPart(e, false));
    bill.mainHsnCode = main ? digits(main.it.hsn) : '';
    bill.itemList = rows.map(function (r) {
      var half = tt.intra ? r.g / 2 : 0;
      return { itemNo: r.i + 1, productName: clip(r.it.desc, 100), productDesc: clip(r.it.desc, 100), hsnCode: digits(r.it.hsn), quantity: r.qty, qtyUnit: unit(r.it.unit),
        taxableAmount: r.ass, sgstRate: half, cgstRate: half, igstRate: tt.intra ? 0 : r.g, cessRate: 0, cessNonAdvol: 0 };
    });
    return { version: EWB_VERSION, billLists: [bill] };
  }

  /* ---------- the portal's reply: a JSON file (any shape) or typed numbers ---------- */
  /* the e-way bill of a challan or of a credit note for goods coming back, from the invoice's own e-way bill:
     challan = document type CHL, sub-type by its purpose; credit note = inward, sub-type 7 (sales return), document type OTH (the bulk file has no credit-note type),
     goods move from the customer to the business (from / to swapped). */
  function ewayFor(d, tt) {
    var file = ewaybill(d, tt), bill = file.billLists ? file.billLists[0] : file, w = what(d), e = ex(d);   /* the file holds the bill in billLists */
    if (w === 'dc') {
      bill.docType = 'CHL';
      if (!(+e.sub > 1)) { var k = DC_SUB[d.kind] || 8; bill.subSupplyType = k; bill.subSupplyDesc = k === 8 ? clip(DC_DESC[d.kind] || 'Others', 20) : ''; }
    }
    if (w === 'cn') {
      var F = ['Gstin', 'TrdName', 'Addr1', 'Addr2', 'Place', 'Pincode', 'StateCode'], o = {};
      F.forEach(function (f) { o['from' + f] = bill['to' + f]; o['to' + f] = bill['from' + f]; });
      Object.keys(o).forEach(function (k) { bill[k] = o[k]; });
      var af = bill.actualFromStateCode; bill.actualFromStateCode = bill.actualToStateCode; bill.actualToStateCode = af;
      bill.supplyType = 'I'; bill.subSupplyType = 7; bill.subSupplyDesc = ''; bill.docType = 'OTH';   /* the bulk file allows INV, CHL, BIL, BOE, OTH only (no credit-note type): OTH, the credit note number as document no. */
    }
    return file;
  }
  function b64json(part) {
    try {
      var s = atob(part.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((part.length + 3) % 4));
      var bytes = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i);
      var j = JSON.parse(new TextDecoder().decode(bytes));
      return typeof j.data === 'string' ? JSON.parse(j.data) : (j.data || j);
    } catch (e) { return null; }
  }
  function qrInfo(jwt) { var p = String(jwt || '').trim().split('.'); return p.length === 3 ? b64json(p[1]) : null; }
  function findAll(o, out) {
    if (Array.isArray(o)) { o.forEach(function (x) { findAll(x, out); }); return out; }
    if (!o || typeof o !== 'object') return out;
    var k = {}; Object.keys(o).forEach(function (x) { k[x.toLowerCase().replace(/[\s_]/g, '')] = o[x]; });
    var r = { irn: k.irn, ack: k.ackno, ackDt: k.ackdt || k.ackdate, qr: k.signedqrcode, ewb: k.ewbno || k.ewaybillno, ewbDt: k.ewbdt || k.ewaybilldate || k.ewbdate,
      ewbTill: k.ewbvalidtill || k.validupto || k.validtill, no: k.docno || k.invoiceno || (k.docdtls && k.docdtls.No) };
    if (r.irn || r.ewb || r.qr) out.push(r);
    Object.keys(o).forEach(function (x) { if (o[x] && typeof o[x] === 'object') findAll(o[x], out); });
    if (typeof o.Data === 'string' || typeof o.data === 'string') { try { findAll(JSON.parse(o.Data || o.data), out); } catch (e) {} }
    return out;
  }
  /* what the IRP saw: if these change after the IRN, the printed bill no longer matches the registered one */
  function sig(d) { return [String(d.no).toUpperCase(), d.date, d.seller.gstin, d.buyer.gstin, api ? api.totals().grand : 0].join('|'); }

  function applyReply(d, found) {
    var no = String(d.no).toUpperCase();
    var hit = found.filter(function (r) { var q = r.qr && qrInfo(r.qr); return String(r.no || (q && q.DocNo) || '').toUpperCase() === no; })[0] || (found.length === 1 ? found[0] : null);
    if (!hit) return found.length ? t('ei.which') : t('ei.noreply');
    var q = hit.qr ? qrInfo(hit.qr) : null;
    var other = String(hit.no || (q && q.DocNo) || '').toUpperCase();
    if (other && other !== no) return t('ei.nomatch', { no: other });
    var irn = d.irn || {};
    ['irn', 'ack', 'ackDt', 'qr', 'ewb', 'ewbDt', 'ewbTill'].forEach(function (k) { if (hit[k] != null && hit[k] !== '') irn[k] = String(hit[k]).trim(); });
    if (q && !irn.irn) irn.irn = q.Irn;
    if (q && !irn.ackDt && q.IrnDt) irn.ackDt = q.IrnDt;
    irn.sig = sig(d);
    d.irn = irn;
    return '';
  }

  /* ---------- editor ---------- */
  var api, box;
  function opt(v, label, cur) { return '<option value="' + v + '"' + (String(cur) === String(v) ? ' selected' : '') + '>' + esc(label) + '</option>'; }
  function editor(_, A) {
    api = A;
    var F = A.field;
    return '<fieldset class="card ei" id="ei-box"><legend>' + esc(t('lg.einv')) + '</legend>' +
      '<p class="hint">' + esc(t('ei.intro')) + ' <a href="' + (NS.einvGuide || '/e-invoice-e-way-bill/#make-the-file') + '">' + esc(t('ei.guide')) + ' ›</a></p>' +
      '<div class="fg">' +
        '<div class="f wide"><label for="ei-sup">' + esc(t('ei.sup')) + '</label><select id="ei-sup">' + SUP.map(function (k) { return opt(k, t('ei.s.' + k)); }).join('') + '</select></div>' +
        '<div class="f wide"><label for="ei-aato">' + esc(t('ei.aato')) + '</label><select id="ei-aato">' + AATO.map(function (k) { return opt(k, t('ei.a.' + (k || 'none'))); }).join('') + '</select><small class="hint">' + esc(t('ei.h.aato')) + '</small></div>' +
      '</div>' +
      '<details class="more" id="ei-trd"><summary>' + esc(t('ei.tr')) + '</summary><div class="fg">' +
        '<div class="f"><label for="ei-sub">' + esc(t('ei.sub')) + '</label><select id="ei-sub">' + [1, 3, 9].map(function (k) { return opt(k, t('ei.sb.' + k)); }).join('') + '</select></div>' +
        F('ei-dist', t('ei.dist'), { mode: 'numeric', max: 4, ltr: 1, hint: t('ei.h.dist') }) +
        '<div class="f"><label for="ei-mode">' + esc(t('ei.mode')) + '</label><select id="ei-mode">' + [1, 2, 3, 4].map(function (k) { return opt(k, t('ei.m.' + k)); }).join('') + '</select></div>' +
        F('ei-veh', t('ei.veh'), { max: 15, ltr: 1, hint: t('ei.h.veh') }) +
        '<div class="f"><label for="ei-vtype">' + esc(t('ei.vtype')) + '</label><select id="ei-vtype">' + opt('R', t('ei.v.R')) + opt('O', t('ei.v.O')) + '</select></div>' +
        F('ei-tid', t('ei.tid'), { max: 15, ltr: 1 }) + F('ei-tname', t('ei.tname'), {}) +
        F('ei-tdoc', t('ei.tdoc'), { max: 15, ltr: 1 }) + F('ei-tdate', t('ei.tdate'), { type: 'date' }) +
        '<div class="f wide"><label class="chk"><input id="ei-with" type="checkbox"> ' + esc(t('ei.addewb')) + '</label></div>' +
      '</div></details>' +
      '<div class="ei-do"><button type="button" class="btn" id="ei-einv">' + esc(t('ei.b.einv')) + '</button><button type="button" class="btn" id="ei-ewb">' + esc(t('ei.b.ewb')) + '</button>' +
        '<label class="btn" for="ei-file">' + esc(t('ei.b.load')) + '</label><input id="ei-file" type="file" accept=".json,application/json" hidden></div>' +
      '<p class="hint" id="ei-dnnote" hidden>A debit note moves no goods, so it needs no e-way bill. The e-invoice names the original invoice.</p>' +
      '<div class="ei-msg" id="ei-msg" aria-live="polite" hidden></div>' +
      '<div class="ei-have" id="ei-have" hidden></div>' +
      '<details class="more" id="ei-man"><summary>' + esc(t('ei.manual')) + '</summary><div class="fg">' +
        F('ei-irn', t('ei.irn'), { wide: true, max: 64, ltr: 1 }) + F('ei-ack', t('ei.ack'), { mode: 'numeric', max: 20, ltr: 1 }) + F('ei-ackdt', t('ei.ackdt'), { ltr: 1, ph: '2026-11-04 12:30:00' }) +
        F('ei-qr', t('ei.qr'), { type: 'textarea', wide: true, hint: t('ei.h.qr') }) +
        F('ei-ewbno', t('ei.ewbno'), { mode: 'numeric', max: 12, ltr: 1 }) + F('ei-ewbdt', t('ei.ewbdt'), { ltr: 1 }) + F('ei-ewbtill', t('ei.ewbtill'), { ltr: 1 }) +
        '<div class="f wide"><button type="button" class="btn sm" id="ei-use">' + esc(t('ei.b.use')) + '</button> <button type="button" class="link" id="ei-rm">' + esc(t('ei.b.rm')) + '</button></div>' +
      '</div></details>' +
    '</fieldset>';
  }
  var MAP = { 'ei-aato': 'aato', 'ei-sup': 'sup', 'ei-sub': 'sub', 'ei-dist': 'dist', 'ei-mode': 'mode', 'ei-veh': 'veh', 'ei-vtype': 'vtype', 'ei-tid': 'tid', 'ei-tname': 'tname', 'ei-tdoc': 'tdoc', 'ei-tdate': 'tdate' };
  var MAN = { 'ei-irn': 'irn', 'ei-ack': 'ack', 'ei-ackdt': 'ackDt', 'ei-qr': 'qr', 'ei-ewbno': 'ewb', 'ei-ewbdt': 'ewbDt', 'ei-ewbtill': 'ewbTill' };
  function wire(ed) {
    box = $('#ei-box', ed);
    if (!box) return;
    function onEdit(e) {
      var el = e.target, d = api.doc(), x = ex(d);
      if (MAP[el.id]) {
        x[MAP[el.id]] = el.value;
        if (el.id === 'ei-veh' && e.type === 'change') el.value = x.veh = el.value.toUpperCase().replace(/[\s-]/g, '');
        if (el.id === 'ei-aato') { try { localStorage.setItem('ns-aato', el.value); } catch (err) {} }
      }
      else if (el.id === 'ei-with') x.withEwb = el.checked;
      else return;
      e.stopPropagation(); api.changed();
    }
    box.addEventListener('input', onEdit, true);
    box.addEventListener('change', onEdit, true);
    $('#ei-einv', box).addEventListener('click', function () { make('einv'); });
    $('#ei-ewb', box).addEventListener('click', function () { make('ewb'); });
    $('#ei-file', box).addEventListener('change', function (e) {
      var f = e.target.files[0]; e.target.value = '';
      if (!f) return;
      f.text().then(function (txt) {
        var j; try { j = JSON.parse(txt.replace(/^﻿/, '')); } catch (err) { msg([[null, t('ei.badfile')]], []); return; }
        var r = applyReply(api.doc(), findAll(j, []));
        if (r) { msg([[null, r]], []); return; }
        done();
      });
    });
    $('#ei-use', box).addEventListener('click', function () {
      var d = api.doc(), r = {};
      Object.keys(MAN).forEach(function (id) { r[MAN[id]] = $('#' + id, box).value.trim(); });
      if (r.irn && !/^[0-9a-f]{64}$/i.test(r.irn)) { msg([['ei-irn', t('ei.v.irn')]], []); return; }
      if (r.ewb && !/^\d{12}$/.test(r.ewb)) { msg([['ei-ewbno', t('ei.v.ewb')]], []); return; }
      if (r.qr && !qrInfo(r.qr)) { msg([['ei-qr', t('ei.v.qr')]], []); return; }
      if (!r.irn && !r.ewb && !r.qr) { msg([['ei-irn', t('ei.noreply')]], []); return; }
      var e = applyReply(d, [r]);
      if (e) { msg([[null, e]], []); return; }
      done();
    });
    $('#ei-rm', box).addEventListener('click', function () {
      if (!NS.okSync(t('ei.c.rm'))) return;
      api.doc().irn = null; fill(); api.changed();
      NS.toast(t('ei.rmnote'));
    });
  }
  function done() {
    var d = api.doc();
    fill(); api.changed();
    msg([], [t(d.irn && d.irn.irn ? 'ei.loaded' : 'ei.loadedewb')]);
    NS.toast(t('ei.saveit'));
  }
  function fill() {
    if (!box) return;
    /* opened from the App's Sale voucher (&ei=1): show this panel once the bill has been opened (opening scrolls to the top) */
    if (EI_GO && performance.now() < 15000) { clearTimeout(fill.t); fill.t = setTimeout(function () { if (!box) return; var tr = $('#ei-trd', box); if (tr) tr.open = true; box.scrollIntoView({ block: 'start' }); }, 900); }
    var d = api.doc(), x = ex(d), irn = d.irn || {};
    Object.keys(MAP).forEach(function (id) { var el = $('#' + id, box); if (el) { el.value = x[MAP[id]] == null ? '' : x[MAP[id]]; if (el.tagName === 'SELECT' && el.selectedIndex < 0) el.selectedIndex = 0; } });
    $('#ei-with', box).checked = !!x.withEwb;
    Object.keys(MAN).forEach(function (id) { $('#' + id, box).value = irn[MAN[id]] || ''; });
    status();
  }
  function status() {
    if (!box || !document.contains(box)) return;
    var d = api.doc(), irn = d.irn || {};
    $('#ei-einv', box).hidden = !canEinv(d); $('#ei-ewb', box).hidden = !canEwb(d);
    var dnn = $('#ei-dnnote', box); if (dnn) dnn.hidden = what(d) !== 'dn';
    box.hidden = !what(d) || (!!(d.seller && d.seller.reg === 'unreg') && !irn.irn && !irn.ewb);   /* a seller not registered under GST makes neither file (round C) */
    var have = $('#ei-have', box), h = [];
    if (irn.irn) h.push(esc(t('ei.have', { irn: irn.irn.slice(0, 12) + '…', ack: irn.ack || '—' })));
    if (irn.ewb) h.push(esc(t('ei.haveewb', { no: irn.ewb })));
    if (irn.irn && !irn.qr) h.push('<span class="warn">' + esc(t('ei.noqr')) + '</span>');
    if ((irn.irn || irn.ewb) && irn.sig && irn.sig !== sig(d)) h.push('<span class="warn">' + esc(t('ei.changed')) + '</span>');
    have.innerHTML = h.map(function (x) { return '<p>' + x + '</p>'; }).join('');
    have.hidden = !h.length;
    box.classList.toggle('has', !!(irn.irn || irn.ewb));
  }
  function msg(bad, note) {
    var m = $('#ei-msg', box);
    if (!bad.length && !note.length) { m.hidden = true; return; }
    m.innerHTML = (bad.length ? '<p><b>' + esc(t('ev.fix')) + '</b></p><ul>' + bad.map(function (p) { return '<li>' + (p[0] ? '<a href="#' + p[0] + '" data-go="' + p[0] + '">' + esc(p[1]) + '</a>' : esc(p[1])) + '</li>'; }).join('') + '</ul>' : '') +
      (note.length ? '<ul class="notes">' + note.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul>' : '');
    m.className = 'ei-msg' + (bad.length ? ' bad' : ' ok');
    m.hidden = false;
    $$('[data-go]', m).forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        var f = document.getElementById(a.getAttribute('data-go')); if (!f) return;
        var det = f.closest('details'); if (det) det.open = true;
        if (f.closest('#ship-box')) { var c = document.getElementById('b-ship'); if (c && !c.checked) c.click(); }
        f.focus(); f.scrollIntoView({ block: 'center' });
      });
    });
  }
  function make(what) {
    var d = api.doc(), tt = api.totals(), r = check(d, tt, what);
    if (r.bad.length) { msg(r.bad, r.note); var g = $('[data-go]', box); if (g) g.focus(); return; }
    var data = what === 'einv' ? einvoice(d, tt) : ewayFor(d, tt), name = fileName(what === 'einv' ? 'e-invoice' : 'e-way-bill', d.no);
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
    /* NSBiz Helper add-on: the same file waits for the portal panel's "Put the file into the upload box" */
    var AD = NS.addonAny && NS.addonAny(); if (AD) AD.call('pending', { name: name, text: JSON.stringify(data, null, 2), kind: what }).catch(function () {});
    msg([], [t(what === 'einv' ? 'ei.made' : 'ei.madeewb', { file: name })].concat(r.note));
  }

  /* ---------- on the invoice ---------- */
  function sheet(d) {
    var i = d.irn;
    if (!i || !(i.irn || i.ewb)) return '';
    var row = function (k, v) { return v ? '<tr><th>' + P[k] + '</th><td class="mono">' + esc(v) + '</td></tr>' : ''; };
    return '<div class="irn">' + (i.qr ? '<div class="irn-qr" data-irn-qr title="' + P.qr + '"></div>' : '') +
      '<table>' + row('irn', i.irn) + row('ack', i.ack) + row('ackdt', i.ackDt) + row('ewb', i.ewb) + row('ewbdt', i.ewbDt) + row('till', i.ewbTill) + '</table></div>';
  }
  function drawn(sh) {
    status();
    var q = $('[data-irn-qr]', sh), d = api && api.doc();
    if (!q || !d || !d.irn || !window.qrcode) return;
    try { var qr = qrcode(0, 'L'); qr.addData(d.irn.qr); qr.make(); q.innerHTML = qr.createSvgTag({ cellSize: 2, margin: 0, scalable: true }); } catch (e) { q.hidden = true; }
  }

  (NS.docExt = NS.docExt || []).push({ editor: editor, wire: wire, fill: fill, sheet: sheet, drawn: drawn });
  window.NSEinvWhat = what;
  NS.einv = { einvoice: einvoice, ewaybill: ewayFor, check: check, findAll: findAll, qrInfo: qrInfo, unit: unit, lines: lines };
})();
