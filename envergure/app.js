/* Envergure : ordres du soir de Triade grand format pour un compte FundedNext Stellar 1-Step ou 2-Step (règles 2026). Ordinateur et iPhone.
   Moteur : engine.js (copie de Triade) ; compte : compte.js (copie du labo, vérifiée). Tout est calculé sur le téléphone. */
(function () {
  'use strict';
  var E = window.TriadeEngine, AC = window.EnvergureCompte;
  var VERSION = 'version du 21/12 23:17';
  var $ = function (id) { return document.getElementById(id); };
  var DAY = 86400000;
  var MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  var MOIS_L = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  var JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  var nf = function (v, d) { return v.toLocaleString('fr-FR', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); };
  var usd = function (v, d) { return (v < 0 && Math.abs(v) >= 0.5 * Math.pow(10, -(d || 0)) ? '−' : '') + nf(Math.abs(v), d || 0) + ' $'; };
  var sUsd = function (v) { var r = Math.round(v); return r === 0 ? '0 $' : (r > 0 ? '+' : '−') + nf(Math.abs(r), 0) + ' $'; };
  var upct = function (v, d) { return nf(v * 100, d === undefined ? 1 : d) + ' %'; };
  var sPct = function (v, d) { return (v >= 0 ? '+' : '−') + upct(Math.abs(v), d); };
  var ds = function (d) { return new Date(d * DAY).toISOString().slice(0, 10); };
  var dn = function (s) { return Math.floor(Date.parse(s + 'T00:00:00Z') / DAY); };
  var dd = function (x) { var n = x.getUTCDate(); return n === 1 ? '1er' : String(n); };
  var shortDay = function (d) { var x = new Date(d * DAY); return dd(x) + ' ' + MOIS[x.getUTCMonth()]; };
  var longDay = function (d) { var x = new Date(d * DAY); return JOURS[x.getUTCDay()] + ' ' + dd(x) + ' ' + MOIS[x.getUTCMonth()]; };
  var fullDay = function (d) { var x = new Date(d * DAY); return dd(x) + ' ' + MOIS[x.getUTCMonth()] + ' ' + x.getUTCFullYear(); };
  var dot = function (s) { return /\.$/.test(s) ? s : s + '.'; };
  var yearOf = function (d) { return new Date(d * DAY).getUTCFullYear(); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var sgn = function (v) { return v > 0 ? 1 : v < 0 ? -1 : 0; };
  var pl = function (k, w, ws) { return k + ' ' + (k > 1 ? ws || w + 's' : w); };

  /* icônes au trait (aucune emoji dans l'application) */
  var ICONS = {
    buy: '<path d="M7 17 17 7"/><path d="M9 7h8v8"/>',
    sell: '<path d="M7 7 17 17"/><path d="M17 9v8H9"/>',
    close: '<circle cx="12" cy="12" r="8.5"/><path d="m9.2 9.2 5.6 5.6M14.8 9.2l-5.6 5.6"/>',
    cut: '<circle cx="12" cy="12" r="8.5"/><path d="M8 12h8"/>',
    add: '<circle cx="12" cy="12" r="8.5"/><path d="M8 12h8M12 8v8"/>',
    flip: '<path d="M4 8.5h14l-3.5-3.5"/><path d="M20 15.5H6l3.5 3.5"/>',
    stop: '<path d="M12 3 4.5 6v5.5c0 4.4 3.1 8.1 7.5 9.5 4.4-1.4 7.5-5.1 7.5-9.5V6z"/><path d="M8.5 12h7"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    cross: '<path d="m6.5 6.5 11 11M17.5 6.5l-11 11"/>',
    alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5"/><path d="M12 16.3v.2"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5"/><path d="M12 7.8v.2"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5V12l3 2"/>',
    sync: '<path d="M20 11a8 8 0 0 0-14.5-4.5L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.5 4.5L20 16"/><path d="M20 20v-4h-4"/>',
    flag: '<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>',
    phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.2"/><path d="M11 18h2"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>',
    chev: '<path d="m9 6 6 6-6 6"/>',
    wait: '<path d="M7 3h10M7 21h10"/><path d="M8 3c0 4 8 5 8 9s-8 5-8 9M16 3c0 4-8 5-8 9s8 5 8 9"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
    cash: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5M18 9.5v5"/>',
    cart: '<path d="M3 4h2.2l2.2 11h10.8l2-8H6.3"/><circle cx="9.5" cy="19.5" r="1.4"/><circle cx="16.5" cy="19.5" r="1.4"/>',
    flame: '<path d="M12 21c-3.9 0-6.5-2.6-6.5-6.1 0-3.4 2.6-5.3 3.6-8.4.5 2 1.6 3.1 2.6 3.6.3-2.6 1.6-5 3.4-7.1.4 3.6 3.4 6 3.4 11.1 0 4.1-2.6 6.9-6.5 6.9z"/>',
    grid: '<rect x="3.5" y="4" width="17" height="16" rx="2.5"/><path d="M3.5 9.5h17M3.5 15h17M9 4v16"/>'
  };
  var ico = function (n, cls) { return '<svg class="ico' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[n] || '') + '</svg>'; };
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem('envergure:' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('envergure:' + k, JSON.stringify(v)); } catch (e) { /* stockage indisponible */ } }
  };

  /* ---------- calendrier de la Bourse de New York (règles du NYSE, 2025 à 2045) ---------- */
  var HOLIDAYS = [], EARLY = [];
  (function () {
    var iso = function (t) { return new Date(t).toISOString().slice(0, 10); };
    var U = function (y, m, d) { return Date.UTC(y, m - 1, d); };
    var wd = function (y, m, d) { return new Date(U(y, m, d)).getUTCDay(); };
    var nth = function (y, m, w, n) { return U(y, m, 1 + (w - wd(y, m, 1) + 7) % 7 + 7 * (n - 1)); };
    var lastMon = function (y, m) { var t = U(y, m + 1, 0); return t - ((new Date(t).getUTCDay() + 6) % 7) * DAY; };
    var obs = function (y, m, d) { var w = wd(y, m, d); return U(y, m, d) + (w === 6 ? -DAY : w === 0 ? DAY : 0); };
    var easter = function (y) {
      var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
      var h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
      return U(y, Math.floor((h + l - 7 * m + 114) / 31), (h + l - 7 * m + 114) % 31 + 1);
    };
    for (var y = 2025; y <= 2045; y++) {
      if (wd(y, 1, 1) !== 6) HOLIDAYS.push(iso(obs(y, 1, 1)));
      [nth(y, 1, 1, 3), nth(y, 2, 1, 3), easter(y) - 2 * DAY, lastMon(y, 5), obs(y, 6, 19), obs(y, 7, 4), nth(y, 9, 1, 1), nth(y, 11, 4, 4), obs(y, 12, 25)]
        .forEach(function (t) { HOLIDAYS.push(iso(t)); });
      if (wd(y, 7, 4) >= 2 && wd(y, 7, 4) <= 5) EARLY.push(iso(U(y, 7, 3)));
      EARLY.push(iso(nth(y, 11, 4, 4) + DAY));
      if (wd(y, 12, 24) >= 1 && wd(y, 12, 24) <= 4) EARLY.push(iso(U(y, 12, 24)));
    }
  })();
  var isTrading = function (d) { var w = new Date(d * DAY).getUTCDay(); return w > 0 && w < 6 && HOLIDAYS.indexOf(ds(d)) < 0; };
  var nextTrading = function (d) { d++; while (!isTrading(d)) d++; return d; };
  var nyHour = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23' });
  var nyYMD = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' });
  var parisHM = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' });
  var parisYMD = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' });
  function closeUTC(d) {                                              // instant (ms) de la clôture de New York le jour d
    var target = EARLY.indexOf(ds(d)) >= 0 ? 13 : 16;
    for (var h = 15; h <= 23; h++) { var t = d * DAY + h * 3600000; if (+nyHour.format(new Date(t)) === target) return t; }
    return d * DAY + 21 * 3600000;
  }
  var hm = function (t) { return parisHM.format(new Date(t)).replace(':', ' h '); };
  var qaShift = 0, nowMs = function () { return Date.now() + qaShift; };
  var nyToday = function () { return dn(nyYMD.format(new Date(nowMs()))); };
  var parisToday = function () { return dn(parisYMD.format(new Date(nowMs()))); };
  function dur(ms) { var mn = Math.max(1, Math.ceil(ms / 60000)); if (mn < 60) return mn + ' min'; var h = Math.floor(mn / 60); return h >= 36 ? Math.round(h / 24) + ' jours' : h + ' h ' + String(mn % 60).padStart(2, '0'); }
  function addSessions(d, k) { for (var i = 0; i < k; i++) d = nextTrading(d); return d; }

  /* ---------- marchés : code du moteur, nom, famille, cours TradingView, symbole MT5 FundedNext ---------- */
  var CODES = E.CODES, NI = CODES.length, IX = {};
  CODES.forEach(function (c, j) { IX[c] = j; });
  var MK = {
    SPX500: { n: 'S&P 500', f: 'idx', cur: 'USD', tv: 'SP:SPX', mt: 'US500' }, NDX100: { n: 'Nasdaq-100', f: 'idx', cur: 'USD', tv: 'NASDAQ:NDX', mt: 'USTEC' },
    US30: { n: 'Dow Jones', f: 'idx', cur: 'USD', tv: 'DJ:DJI', mt: 'US30' }, GER30: { n: 'DAX 40', f: 'idx', cur: 'EUR', tv: 'XETR:DAX', mt: 'DE40' },
    UK100: { n: 'FTSE 100', f: 'idx', cur: 'GBP', tv: 'TVC:UKX', mt: 'UK100' }, FRA40: { n: 'CAC 40', f: 'idx', cur: 'EUR', tv: 'EURONEXT:PX1', mt: 'FRA40' },
    AUS200: { n: 'ASX 200', f: 'idx', cur: 'AUD', tv: 'SP:XJO', mt: 'AUS200' }, HK50: { n: 'Hang Seng', f: 'idx', cur: 'HKD', tv: 'TVC:HSI', mt: 'HK50' },
    JP225: { n: 'Nikkei 225', f: 'idx', cur: 'JPY', tv: 'TVC:NI225', mt: 'JP225', unsure: true },
    EURUSD: { n: 'Euro / dollar', f: 'fx', tv: 'FX_IDC:EURUSD', pip: 0.0001, d: 5, mt: 'EURUSD' }, GBPUSD: { n: 'Livre / dollar', f: 'fx', tv: 'FX_IDC:GBPUSD', pip: 0.0001, d: 5, mt: 'GBPUSD' },
    USDJPY: { n: 'Dollar / yen', f: 'fx', tv: 'FX_IDC:USDJPY', pip: 0.01, d: 3, base: true, mt: 'USDJPY' }, AUDUSD: { n: 'Dollar australien', f: 'fx', tv: 'FX_IDC:AUDUSD', pip: 0.0001, d: 5, mt: 'AUDUSD' },
    USDCAD: { n: 'Dollar / dollar canadien', f: 'fx', tv: 'FX_IDC:USDCAD', pip: 0.0001, d: 5, base: true, mt: 'USDCAD' }, USDCHF: { n: 'Dollar / franc suisse', f: 'fx', tv: 'FX_IDC:USDCHF', pip: 0.0001, d: 5, base: true, mt: 'USDCHF' },
    NZDUSD: { n: 'Dollar néo-zélandais', f: 'fx', tv: 'FX_IDC:NZDUSD', pip: 0.0001, d: 5, mt: 'NZDUSD' },
    XAUUSD: { n: 'Or', f: 'met', tv: 'COMEX:GC1!', spot: 'FX_IDC:XAUUSD', d: 2, mt: 'XAUUSD' }, XAGUSD: { n: 'Argent', f: 'met', tv: 'COMEX:SI1!', spot: 'TVC:SILVER', d: 3, mt: 'XAGUSD' }
  };
  var ORDER = ['SPX500', 'NDX100', 'US30', 'GER30', 'UK100', 'FRA40', 'AUS200', 'HK50', 'JP225', 'EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'USDCAD', 'USDCHF', 'NZDUSD', 'XAUUSD', 'XAGUSD'];
  var FAM = { idx: 'Indices', fx: 'Devises', met: 'Métaux' }, FAMS = ['idx', 'fx', 'met'], FAMC = { idx: 'var(--f-idx)', fx: 'var(--f-fx)', met: 'var(--f-met)' };
  var DEF_CT = {}; ORDER.forEach(function (c) { DEF_CT[c] = MK[c].f === 'idx' ? 10 : MK[c].f === 'fx' ? 100000 : c === 'XAUUSD' ? 100 : 5000; });
  var TRIM = 0.0297;                     // arrondi des lots : risque total aux stops ramené sous 2,97 % (règle FundedNext : 3 % au plus)
  var STAGES = { ch: 'Challenge', p1: 'Phase 1', p2: 'Phase 2', f: 'Compte financé' };

  /* ---------- réglages du compte ---------- */
  var cfg = store.get('cfg', null);
  if (!cfg) {                                                        // premier lancement : tailles de contrat reprises de l'appli Triade si elles ont été corrigées
    cfg = { fmt: '1S', size: 50000, swap: true, stage: 'ch', start: null, cycEnd: null, cycLen: 15, ct: {} };
    try { var old = JSON.parse(localStorage.getItem('triade:cfg') || 'null'); if (old && old.ct) ORDER.forEach(function (c) { if (old.ct[c] > 0) cfg.ct[c] = old.ct[c]; }); } catch (e) { /* rien */ }
  }
  function fixCfg() {
    if (!AC.FORMATS[cfg.fmt]) cfg.fmt = '1S';
    if (!AC.FORMATS[cfg.fmt].price[cfg.size]) cfg.size = 50000;
    if (AC.FORMATS[cfg.fmt].stages.indexOf(cfg.stage) < 0) cfg.stage = AC.FORMATS[cfg.fmt].stages[0];
    if (cfg.cycLen !== 10) cfg.cycLen = 15;
    cfg.ct = cfg.ct || {};
    ORDER.forEach(function (c) { if (!(cfg.ct[c] > 0)) cfg.ct[c] = DEF_CT[c]; });
    if (!cfg.start) cfg.start = null;
    if (!cfg.cycEnd) cfg.cycEnd = null;
  }
  fixCfg();
  var FMT = function () { return AC.FORMATS[cfg.fmt]; };
  var priceOf = function (fmt, size, swap) { return Math.round(AC.FORMATS[fmt].price[size] * (swap ? 1.1 : 1) * 100) / 100; };
  var fee = function () { return priceOf(cfg.fmt, cfg.size, cfg.swap); };
  var volOf = function (fmt, set, stage) { var v = set === 'old' ? AC.OLD : AC.FORMATS[fmt].vol; return stage === 'f' ? v.f : v.ch; };
  var fixes = store.get('fix', {});      // corrections : { CODE: { 'AAAA-MM-JJ': 'stop' | 'nostop' } }
  var done = store.get('done', {});

  /* ---------- état ---------- */
  var S = { D: null, Dfull: null, runs: {}, live: null, quotes: null, qTime: 0, qErr: false, updated: '', view: store.get('view', 'soir'), loadedAt: 0,
    bfmt: store.get('bfmt', null), bset: store.get('bset', 'f'), bper: store.get('bper', '2020'), tmax: 40, smax: 40, accs: {} };
  var OPTS = { band: true, budget: AC.BUDGET, cap: AC.CAP, riskFrom: 'entry', cost: 0.00015 };
  function offRun(v) {                                                // moteur sur les cours officiels
    var k = 'off|' + v;
    if (!S.runs[k]) S.runs[k] = E.run(S.D, Object.assign({ target: v }, OPTS));
    return S.runs[k];
  }
  function liveRun(v, extra, key) {                                   // moteur avec la séance du moment (seul le dernier calcul est gardé)
    var k = key + '|' + v;
    if (!S.live || S.live.key !== key) S.live = { key: key, runs: {} };
    if (!S.live.runs[k]) S.live.runs[k] = E.run(S.D, Object.assign({ target: v, extra: extra }, OPTS));
    return S.live.runs[k];
  }

  /* ---------- données ---------- */
  function loadData() {
    return Promise.all(['../data/triade-histo.json', '../data/triade.json'].map(function (u) {
      return fetch(u, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(u); return r.json(); });
    })).then(function (files) {
      S.Dfull = E.decode(files); S.D = S.qaCut ? cutData(S.Dfull, S.qaCut) : S.Dfull;
      S.updated = files[1].updated || files[0].updated; S.loadedAt = Date.now();
      resetCalc();
    });
  }
  function resetCalc() { S.runs = {}; S.live = null; S.off = null; S.prov = null; S.accs = {}; S.eng = null; }
  var TICKERS = (function () { var t = []; ORDER.forEach(function (c) { t.push(MK[c].tv); if (MK[c].spot) t.push(MK[c].spot); }); return t; })();
  function fetchQuotes() {
    if (S.qaQuotes) { S.quotes = S.qaQuotes; S.qTime = nowMs(); S.qErr = false; return Promise.resolve(); }
    return fetch('https://scanner.tradingview.com/global/scan', { method: 'POST', body: JSON.stringify({ symbols: { tickers: TICKERS }, columns: ['close', 'open', 'high', 'low', 'close[1]', 'close[2]'] }) })
      .then(function (r) { return r.json(); }).then(function (j) {
        var q = {};
        (j.data || []).forEach(function (x) { var d = x.d; if (d && d[0] > 0) q[x.s] = { c: d[0], o: d[1], h: d[2], l: d[3], c1: d[4], c2: d[5] }; });
        if (Object.keys(q).length < 15) throw new Error('cours incomplets');
        S.quotes = q; S.qTime = nowMs(); S.qErr = false;
      }).catch(function () { S.qErr = true; });
  }
  /* séance du moment construite avec les cours du moment, sur la base des derniers cours officiels (même règle que l'appli Triade) */
  function liveRow() {
    var q = S.quotes; if (!q) return null;
    var row = {}, last = S.D.days.length - 1, ok = 0;
    var near = function (a, b) { return a > 0 && b > 0 && Math.abs(a / b - 1) < 0.0005; };
    ORDER.forEach(function (code) {
      var m = MK[code], x = q[m.tv], Lc = S.D.m[code].c[last];
      if (!x) return;
      if (m.f === 'idx') {
        if (near(x.c1, Lc) || (!near(x.c, Lc) && !near(x.c1, Lc) && Math.abs(x.c / Lc - 1) < 0.12 && !near(x.c2, x.c))) { row[code] = { o: x.o, h: x.h, l: x.l, c: x.c }; ok++; }
      } else if (m.f === 'fx') {
        if (Math.abs(x.c / Lc - 1) < 0.1) { row[code] = { o: x.o, h: x.h, l: x.l, c: x.c }; ok++; }
      } else if (x.c1 > 0 && Math.abs(x.c / x.c1 - 1) < 0.15) {
        var k = Lc / x.c1;                                            // contrat à terme : variation du jour appliquée au dernier cours officiel
        row[code] = { o: x.o * k, h: x.h * k, l: x.l * k, c: x.c * k }; ok++;
      }                                                                 // sinon : séance locale pas encore commencée (ou fériée) -> cours repris
    });
    return ok >= 12 ? row : null;
  }
  /* métaux : le moteur calcule sur le contrat à terme (historique Yahoo), MT5 cote au comptant -> niveaux convertis */
  function metRatio(code) {
    var m = MK[code], q = S.quotes, mo = S.mom, key = 'r-' + code;
    if (q && q[m.spot] && q[m.tv] && mo && mo.pend.length && q[m.tv].c1 > 0) {
      var x = q[m.tv], Lc = S.D.m[code].c[S.D.days.length - 1], r = q[m.spot].c / (x.c * Lc / x.c1);
      if (r > 0.9 && r < 1.05) { var st0 = store.get(key, null); if (!st0 || Math.abs(st0.r - r) > 1e-7) store.set(key, { r: r, at: Date.now() }); return r; }
    }
    var st = store.get(key, null);
    if (st && st.r) return st.r;
    if (q && q[m.spot] && q[m.tv]) { var r2 = q[m.spot].c / q[m.tv].c; if (r2 > 0.9 && r2 < 1.05) return r2; }
    return null;
  }
  var lvl = function (code, v) { return MK[code].f === 'met' ? v * (metRatio(code) || 1) : v; };

  /* ---------- où en est-on : séances manquantes, moment de la soirée ---------- */
  function moment() {
    var D = S.D, L = D.days[D.days.length - 1], today = nyToday(), t = nowMs(), m = { now: t, L: L, today: today, pend: [] };
    for (var d = nextTrading(L); d <= today; d = nextTrading(d)) m.pend.push(d);
    if (m.pend.length) {
      m.day = m.pend[m.pend.length - 1]; m.cl = closeUTC(m.day); m.win = m.cl - 20 * 60000;
      m.ph = m.day < today ? 'apres' : t < m.win ? 'jour' : t < m.cl ? 'fenetre' : 'apres';
      m.late = m.pend.length > 1;
    } else {
      m.day = L; m.cl = closeUTC(L); m.win = m.cl - 20 * 60000;
      m.ph = L === today ? 'officiel' : 'repos';
    }
    m.next = m.ph === 'repos' || m.ph === 'officiel' ? nextTrading(Math.max(L, today)) : m.day;
    return m;
  }
  var allDays = function () { return S.D.days.concat(S.mom ? S.mom.pend : []); };
  var dayOf = function (t) { var n = S.D.days.length; return t < n ? S.D.days[t] : S.mom.pend[t - n]; };
  function dayAt(i) {                                                 // jour de bourse d'un index, même au-delà des cours (futur)
    var T1 = S.D.days.length + S.mom.pend.length - 1;
    return i <= T1 ? dayOf(i) : addSessions(dayOf(T1), i - T1);
  }
  function idxOf(days, iso) {                                         // index du dernier jour de bourse <= date (au-delà des cours : jours de bourse comptés)
    var d = dn(iso), T1 = days.length - 1;
    if (d > days[T1]) { var k = 0, x = days[T1]; while (x < d) { x = nextTrading(x); if (x <= d) k++; } return T1 + k; }
    for (var i = T1; i >= 0; i--) if (days[i] <= d) return i;
    return 0;
  }
  function startIdx(days) { if (!cfg.start) return -1; var d = dn(cfg.start); return days.findIndex(function (x) { return x >= d; }); }
  function fixIdx(days) {
    var pos = {}, out = {};
    days.forEach(function (d, i) { pos[d] = i; });
    ORDER.forEach(function (c) { var f = fixes[c] || {}; Object.keys(f).forEach(function (iso) { var i = pos[dn(iso)]; if (i !== undefined) { out[i] = out[i] || {}; out[i][IX[c]] = f[iso]; } }); });
    return out;
  }

  /* ---------- valeur d'un lot et arrondi des lots ---------- */
  function vpl(run, code, t) {                                        // valeur d'un lot en dollars au cours du soir t
    var c = run.C[IX[code]][t], ct = cfg.ct[code], m = MK[code];
    if (m.f === 'fx') return m.base ? ct : ct * c;
    if (m.f === 'met') return ct * c;
    var fx = { USD: 1, EUR: run.C[IX.EURUSD][t], GBP: run.C[IX.GBPUSD][t], AUD: run.C[IX.AUDUSD][t], JPY: 1 / run.C[IX.USDJPY][t], HKD: 1 / 7.8 }[m.cur];   // HKD : parité fixe (7,75 à 7,85), comme le labo
    return ct * c * fx;
  }
  function lotfFor(run, size) {                                       // arrondi au 0,01 lot (même formule que le labo)
    return function (p, j, t) { var raw = Math.abs(p) * size / vpl(run, CODES[j], t), q = Math.round(raw * 100) / 100; return raw > 0 ? q / raw : 1; };
  }
  var r2 = function (v) { return Math.round(v * 100 + 1e-9) / 100; };
  /* compte suivi : résultat calculé sur les lots réels affichés (arrondis au soir du recalage, puis gardés ; rognés sous 2,97 %),
     comme sur MT5. Le labo, lui, arrondit chaque soir au cours du jour : Bilan et Simuler gardent sa convention, vérifiée. */
  function lotfFixed(run) {
    var cache = {};
    var f = function (p, j, t, R) {
      if (!R) return 1;
      var L = lotsCalc(R, run, t, cache)[j];
      return L ? Math.abs(L) * vpl(run, CODES[j], t) / (Math.abs(p) * cfg.size) : 0;
    };
    f.cache = cache;
    return f;
  }
  function lastReset(R, j, t) { var r = t; while (r > R.s0 && !R.RES[j][r]) r--; return r; }
  function riskUnit(R, j, t) {                                        // perte si le stop est touché, par unité de position (depuis l'entrée)
    var h = R.HELD[j][t], e = R.ENTRY[j][t], rf = R.REF[j][t], d = R.DIST[j][t];
    if (!h || e !== e) return 0;
    var sl = h > 0 ? rf * (1 - d) : rf * (1 + d);
    return Math.max(0, (h > 0 ? e - sl : sl - e) / e);
  }
  /* lots réels du soir t : arrondis au 0,01 le soir du recalage, gardés ensuite ; risque total ramené sous 2,97 % */
  function lotsAt(A, run, t) { if (!A._c) A._c = A.lotf && A.lotf.cache || {}; return lotsCalc(A.rec, run, t, A._c); }
  function lotsCalc(R, run, t, A) {
    A._lots = A._lots || {};
    if (A._lots[t]) return A._lots[t];
    var out = [], j;
    for (j = 0; j < NI; j++) {
      var h = R.HELD[j][t];
      if (!h || t < R.s0) { out.push(0); continue; }
      if (R.RES[j][t]) out.push(sgn(h) * r2(Math.abs(h) * cfg.size / vpl(run, CODES[j], t)));
      else { var lr = lastReset(R, j, t); out.push(lr < t ? lotsCalc(R, run, lr, A)[j] : sgn(h) * r2(Math.abs(h) * cfg.size / vpl(run, CODES[j], t))); }
    }
    var risk = function () { var s = 0; for (var q = 0; q < NI; q++) if (out[q]) s += Math.abs(out[q]) * vpl(run, CODES[q], lastReset(R, q, t)) / cfg.size * riskUnit(R, q, t); return s; };
    var guard = 0, rk = risk();
    while (rk > TRIM && guard++ < 400) {
      var best = -1, bv = 0;
      for (j = 0; j < NI; j++) if (out[j] && R.RES[j][t]) { var v = Math.abs(out[j]) * vpl(run, CODES[j], t) * riskUnit(R, j, t); if (v > bv) { bv = v; best = j; } }
      if (best < 0) break;
      out[best] = sgn(out[best]) * Math.max(0, r2(Math.abs(out[best]) - 0.01));
      rk = risk();
    }
    if (guard > 0) A._ntrim = (A._ntrim || 0) + 1;                  // nombre de soirs où l'arrondi a dû être réduit (contrôle)
    A._lots[t] = out; A._risk = A._risk || {}; A._risk[t] = rk;
    return out;
  }
  function riskLots(A, run, t) {                                      // perte si tous les stops sont touchés, par famille (fraction du compte)
    var L = lotsAt(A, run, t), R = A.rec, by = { idx: 0, fx: 0, met: 0 }, tot = 0, gross = 0, n = 0;
    for (var j = 0; j < NI; j++) {
      if (!L[j]) continue;
      var code = CODES[j], v = Math.abs(L[j]) * vpl(run, code, lastReset(R, j, t)) / cfg.size * riskUnit(R, j, t);
      by[MK[code].f] += v; tot += v; n++; gross += Math.abs(L[j]) * vpl(run, code, t) / cfg.size;
    }
    return { tot: tot, by: by, n: n, gross: gross };
  }
  function latentOf(A, t) {                                           // gain latent façon MT5 : lots ouverts × écart au prix d'entrée (moyen)
    var L = lotsAt(A, A.run, t), R = A.rec, out = [], tot = 0;
    for (var j = 0; j < NI; j++) {
      var e = R.ENTRY[j][t], c = A.run.C[j][t], v = L[j] && e === e && c > 0 ? L[j] * vpl(A.run, CODES[j], t) * (1 - e / c) : 0;
      out.push(v); tot += v;
    }
    out.tot = tot;
    return out;
  }
  function stopOf(R, j, t) {
    var h = R.HELD[j][t], rf = R.REF[j][t], d = R.DIST[j][t];
    if (!h || rf !== rf) return null;
    return { lvl: h > 0 ? rf * (1 - d) : rf * (1 + d), gap: rf * d, pct: d };
  }
  function unitTxt(code, gap) { var m = MK[code]; return m.f === 'fx' ? nf(gap / m.pip, 0) + ' pips' : m.f === 'met' ? nf(lvl(code, gap), 2) + ' $' : nf(gap, gap < 100 ? 1 : 0) + ' points'; }
  var pxDec = function (code, v) { var m = MK[code]; return m.f === 'idx' ? (v < 1000 ? 2 : 1) : m.d; };
  var pxf = function (code, v) { return nf(v, pxDec(code, v)); };
  var rawPx = function (code, v) { return v.toFixed(pxDec(code, v)); };

  /* ---------- le compte suivi (depuis son premier soir) ---------- */
  function cycInfo(days) {                                            // compte financé : fin de cycle indiquée par l'utilisateur
    if (cfg.stage !== 'f' || !cfg.cycEnd) return null;
    return { end: idxOf(days, cfg.cycEnd), len: cfg.fmt === '1S' ? 5 : cfg.cycLen };
  }
  function follow(extra, key) {
    var days = extra ? allDays() : S.D.days, T = days.length, s0 = startIdx(days), fresh = s0 < 0;
    if (fresh) s0 = T - 1;                                            // pas encore démarré (ou démarrage après le soir calculé) : premiers ordres au soir calculé
    var F = FMT(), st = cfg.stage, v = volOf(cfg.fmt, 'new', st);
    var run = extra ? liveRun(v, extra, key) : offRun(v), lotf = lotfFixed(run);
    var A = AC.play(S.D, st === 'f' ? { f: run } : { ch: run }, { fmt: cfg.fmt, size: cfg.size, fee: fee(), s0: s0, e0: T - 1, chain: false, stage: st,
      cyc: cycInfo(days), lotf: lotf, fix: fixIdx(days), rec: true });
    A.run = run; A.F = F; A.t = T - 1; A.fresh = fresh; A.lotf = lotf;
    return A;
  }
  var cfgKey = function () { return [cfg.fmt, cfg.size, cfg.swap, cfg.stage, cfg.start, cfg.cycEnd, cfg.cycLen, JSON.stringify(cfg.ct), JSON.stringify(fixes)].join('|'); };
  function offAcc() { var k0 = 'off|' + cfgKey(); if (!S.off || S.offKey !== k0) { S.off = follow(null); S.offKey = k0; } return S.off; }   // compte au dernier cours officiel
  function currentAcc(m) {
    if (!m.pend.length) return offAcc();
    var row = liveRow();
    if (!row) return null;
    var key = m.pend.join(',') + '|' + S.qTime, k = key + '|' + cfgKey();
    if (S.prov && S.provKey === k) return S.prov;
    var extra = m.pend.map(function (d, i) { return i === m.pend.length - 1 ? row : null; });
    S.prov = follow(extra, key); S.provKey = k;
    return S.prov;
  }
  function recompute() { S.off = null; S.prov = null; }

  /* ---------- ordres du soir t : lots d'hier soir (moins les stops du jour) -> lots de ce soir ---------- */
  function ordersAt(A, t) {
    var R = A.rec, run = A.run, out = [], hits = [];
    var prev = t > R.s0 ? lotsAt(A, run, t - 1) : new Array(NI).fill(0), cur = lotsAt(A, run, t);
    ORDER.forEach(function (code) {
      var j = IX[code], hit = R.HIT[j][t] > 0 && t > R.s0, b = hit ? 0 : prev[j], a = cur[j], o = { code: code, j: j, from: b, to: a };
      if (hit && prev[j]) hits.push({ code: code, held: prev[j], px: R.HIT[j][t], v: R.PN[j][t] });
      if (R.CYC[t]) return;                                           // fin de cycle : FundedNext ferme tout, rien à faire
      if (Math.round(a * 100) === Math.round(b * 100)) { if (a && R.RES[j][t]) { o.type = 'stop'; out.push(o); } return; }
      if (!b) o.type = 'open';
      else if (!a) o.type = 'close';
      else if (sgn(a) !== sgn(b)) o.type = 'flip';
      else o.type = Math.abs(a) > Math.abs(b) ? 'add' : 'cut';
      out.push(o);
    });
    var rank = { close: 0, cut: 1, flip: 2, open: 3, add: 4, stop: 5 };
    out.sort(function (x, y) { return rank[x.type] - rank[y.type] || ORDER.indexOf(x.code) - ORDER.indexOf(y.code); });
    return { list: out, hits: hits, cycle: !!R.CYC[t] };
  }
  function nextRevision(t) {                                          // prochain soir de révision (une séance sur cinq) après t
    var k = 1; while ((S.D.g0 + t + k) % 5 !== 0) k++;
    return dayAt(t + k);
  }
  function cycleEndAfter(A, t) {                                      // compte financé : prochain soir de fin de cycle (>= t)
    if (cfg.stage !== 'f') return null;
    var c = cycInfo(allDays());
    if (c) { var d = ((t - c.end) % c.len + c.len) % c.len; return d === 0 ? t : t + c.len - d; }
    var R = A.rec, s = R.s0, L = cfg.fmt === '1S' ? 5 : A.account.clen;
    if (cfg.fmt === '1S') { var k = (t - s) % 5; return t + (4 - k + 5) % 5; }
    var c0 = A.account.cyc0; return c0 + L - 1 >= t ? c0 + L - 1 : t;
  }

  /* ---------- trades d'un compte rejoué (début, fin, résultat, risque de départ) ---------- */
  function tradesOf(A, i0, i1) {
    var R = A.rec, out = [], size = A.size || cfg.size, ends = {}, lf = A.lotf ? function (h, j, t) { return A.lotf(h, j, t, R); } : null;
    A.ev.forEach(function (e) { if (e.type === 'crame' || e.type === 'reussite') ends[e.t] = e.type; });
    var from = Math.max(R.s0, i0 || R.s0), to = Math.min(R.e0, i1 === undefined ? R.e0 : i1);
    var mk = function (j, h, t, pnl) { return { j: j, side: sgn(h), t0: t, pnl: pnl, act: 0, risk: AC.riskOf(h, R.ENTRY[j][t], R.REF[j][t], R.DIST[j][t]) * size * (lf ? lf(h, j, t) : 1) }; };
    var push = function (x) { if (x.act > 0) out.push(x); };     // position plus petite que 0,01 lot : jamais passée sur MT5
    for (var j = 0; j < NI; j++) {
      var cur = null;
      for (var t = from; t <= to; t++) {
        var h1 = R.HELD[j][t], pc = R.PC[j][t];
        if (cur) { cur.pnl += R.PN[j][t]; cur.act += Math.abs(R.PN[j][t]); }
        if (cur && (R.HIT[j][t] > 0 || ends[t] === 'crame')) { cur.t1 = t; cur.why = R.HIT[j][t] > 0 ? 'stop' : 'crame'; push(cur); cur = null; if (ends[t] === 'crame') { if (h1) cur = mk(j, h1, t, -pc); continue; } }
        if (cur && (!h1 || sgn(h1) !== cur.side)) {
          var h0 = t > from ? Math.abs(R.HELD[j][t - 1]) : 0, part = h1 ? h0 / (h0 + Math.abs(h1)) : 1;
          cur.pnl -= pc * part; cur.t1 = t; cur.why = R.CYC[t] ? 'cycle' : ends[t] === 'reussite' ? 'reussite' : h1 ? 'flip' : 'fin'; push(cur); cur = null;
          if (h1) cur = mk(j, h1, t, -pc * (1 - part));
        } else if (!cur && h1) cur = mk(j, h1, t, -pc);
        else if (cur) cur.pnl -= pc;
      }
      if (cur) { cur.t1 = null; if (cur.act > 0 || (lf && lf(R.HELD[j][to], j, to) > 0)) out.push(cur); }
    }
    out.forEach(function (x) { x.code = CODES[x.j]; });
    out.sort(function (a, b) { return b.t0 - a.t0 || ORDER.indexOf(a.code) - ORDER.indexOf(b.code); });
    return out;
  }
  var rOf = function (x) { return x.risk > 0 ? x.pnl / x.risk : 0; };

  /* ---------- vues ---------- */
  var TITLES = { soir: 'Ce soir', pos: 'Positions', bilan: 'Bilan', simu: 'Simuler', compte: 'Compte' };
  function show(v) {
    if (!TITLES[v]) v = 'soir';
    S.view = v; store.set('view', v);
    document.querySelectorAll('.view').forEach(function (s) { s.hidden = s.id !== 'v-' + v; });
    document.querySelectorAll('.tabs button').forEach(function (b) { if (b.dataset.v === v) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    $('title').textContent = TITLES[v];
    if (location.hash !== '#' + v) history.replaceState(null, '', '#' + v);
    render();
    window.scrollTo(0, 0);
  }
  document.querySelectorAll('.tabs button').forEach(function (b) { b.addEventListener('click', function () { show(b.dataset.v); }); });
  document.addEventListener('click', function (e) { var g = e.target.closest('[data-go]'); if (g) show(g.dataset.go); });

  function acctLine() {
    var F = FMT();
    return '<b>' + F.name + ' ' + nf(cfg.size) + ' $</b> · ' + STAGES[cfg.stage] + (cfg.start ? ' depuis le ' + shortDay(dn(cfg.start)) : ' · pas encore démarré');
  }
  function render() {
    if (!S.D) return;
    $('boot').hidden = true;
    var x = new Date(nowMs());
    $('today').textContent = JOURS[x.getDay()] + ' ' + (x.getDate() === 1 ? '1er' : x.getDate()) + ' ' + MOIS_L[x.getMonth()] + (S.qaCut ? ' · essai' : '');
    $('acct-line').innerHTML = acctLine();
    S.mom = moment();
    S.acc = currentAcc(S.mom);
    stamp();
    if (S.view === 'soir') renderSoir();
    else if (S.view === 'pos') renderPos();
    else if (S.view === 'bilan') renderBilan();
    else if (S.view === 'simu') renderSimu();
    else renderCompte();
  }
  function stamp() {
    var m = S.mom, live = m.pend.length && S.acc, d = $('live-dot');
    d.className = 'live-dot' + (live ? ' on' : S.qErr && m.pend.length ? ' warn' : '');
    $('stamp').textContent = live ? 'Cours de ' + hm(S.qTime) : 'Clôture du ' + shortDay(S.D.days[S.D.days.length - 1]);
  }

  /* ---------- guide MT5 : les gestes exacts dans l'appli MetaTrader 5 du téléphone ---------- */
  var ui = function (fr, en) { return '<b>' + fr + '</b>' + (en ? '<span class="en">' + en + '</span>' : ''); };
  var lotTxt = function (v) { return nf(Math.abs(v), 2); };
  var lotsW = function (v) { return lotTxt(v) + ' lot' + (Math.abs(v) >= 2 ? 's' : ''); };
  var pill = function (txt, raw) { return '<button type="button" class="val" data-copy="' + raw + '" aria-label="Copier ' + raw + '">' + txt + ico('copy') + '</button>'; };
  var lotPill = function (v) { return pill(lotTxt(v), Math.abs(v).toFixed(2)); };
  var slPill = function (code, v) { var x = lvl(code, v); return pill(pxf(code, x), rawPx(code, x)); };
  /* g : { kind : open | close | cut | add | flip | stop | hold, code, from, to (lots signés), sl } */
  function mt5Steps(g) {
    var sym = MK[g.code].mt, c = '<b>' + sym + '</b>', a = Math.abs(g.to), b = Math.abs(g.from), d = r2(Math.abs(a - b));
    var line = '<b class="ln">' + sym + ' ' + ((g.from || g.to) > 0 ? 'buy' : 'sell') + '</b>', slp = g.sl ? slPill(g.code, g.sl) : '';
    var hold = 'Onglet ' + ui('Trade') + ' : appui long sur ' + line;
    var order = function (vol, buy, label) {
      return ['Onglet ' + ui('Cotations', 'Quotes') + ' : touche ' + c + ', puis ' + ui('Trader', 'Trade') + '.', (label || 'Volume') + ' ' + lotPill(vol) + ' · S/L ' + slp + ' · T/P : vide.', ui(buy ? 'Acheter' : 'Vendre', buy ? 'Buy by Market' : 'Sell by Market') + '.'];
    };
    var modify = function (lead) { return (lead || 'Appui long sur ') + line + ' → ' + ui('Modifier la position', 'Modify position') + ' : S/L ' + slp + ', puis ' + ui('Modifier', 'Modify') + '.'; };
    var closeAll = hold + ' → ' + ui('Clôturer la position', 'Close position') + ', puis le bouton de clôture en bas.';
    var opp = g.from > 0 ? 'Vendre' : 'Acheter';
    var hedge = 'Ne passe pas d\'ordre ' + opp + ' pour fermer : sur un compte FundedNext (en couverture), il ouvrirait une position inverse à côté.';
    var find = MK[g.code].unsure ? ' Symbole introuvable ? Dans Cotations, touche + et cherche « 225 ».' : '';
    if (g.kind === 'open') return { steps: order(a, g.to > 0), tip: find ? find.trim() : '' };
    if (g.kind === 'close') return { steps: [closeAll], tip: 'Plusieurs lignes ' + sym + ' ? Ferme-les toutes.', warn: hedge };
    if (g.kind === 'cut') return { steps: [hold + ' → ' + ui('Clôturer la position', 'Close position') + '.', 'Volume ' + lotPill(d) + ' : la part à fermer (il reste ' + lotTxt(a) + '), puis le bouton de clôture en bas.', modify('Puis appui long sur ')], warn: hedge };
    if (g.kind === 'add') return { steps: order(d, g.to > 0, 'Volume (le supplément)').concat([modify('Ancienne ligne : appui long sur ')]), tip: 'MT5 affiche deux lignes ' + sym + ' : c\'est normal, elles gardent le même stop.' };
    if (g.kind === 'flip') return { steps: [closeAll].concat(order(a, g.to > 0)), warn: 'Ferme d\'abord l\'ancienne ligne : un ordre inverse seul la laisserait ouverte à côté.' };
    if (g.kind === 'stop') return { steps: [hold + ' → ' + ui('Modifier la position', 'Modify position') + '.', 'S/L ' + slp + ', puis ' + ui('Modifier', 'Modify') + '.'], tip: 'Plusieurs lignes ' + sym + ' ? Le même stop sur chacune.' };
    return { lead: 'Position absente de ton MT5 ? Pour l\'ouvrir :', steps: order(a, g.to > 0), tip: find ? find.trim() : '' };
  }
  function mt5Guide(g, sum, key) {
    var s = mt5Steps(g);
    return '<details class="mt5" data-k="' + esc(key) + '"><summary>' + ico('phone') + '<span class="t">Sur MT5</span><span class="s">' + sum + '</span>' + ico('chev', 'chev') + '</summary>' +
      '<div class="mt5-b">' + (s.lead ? '<p class="lead5">' + s.lead + '</p>' : '') + '<ol class="st5">' + s.steps.map(function (x) { return '<li><span>' + x + '</span></li>'; }).join('') + '</ol>' +
      (s.warn ? '<p class="w5">' + ico('alert') + '<span>' + s.warn + '</span></p>' : '') + (s.tip ? '<p class="t5">' + s.tip + '</p>' : '') + '</div></details>';
  }
  document.addEventListener('click', function (e) {
    var c = e.target.closest('[data-copy]');
    if (!c) return;
    e.preventDefault(); e.stopPropagation();
    var v = c.dataset.copy, ok = function () { c.classList.add('ok'); setTimeout(function () { c.classList.remove('ok'); }, 900); toast('Copié : ' + v); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(v).then(ok, function () { toast(v); }); else toast(v);
  });
  var openK = {};                                                     // volets ouverts gardés ouverts au rafraîchissement
  document.addEventListener('toggle', function (e) { var d = e.target; if (d.dataset && d.dataset.k) { if (d.open) openK[d.dataset.k] = 1; else delete openK[d.dataset.k]; } }, true);
  function keepOpen(root) { root.querySelectorAll('details[data-k]').forEach(function (d) { if (openK[d.dataset.k]) d.open = true; }); }

  function lotBar(type, b, a, side) {
    var mx = Math.max(a, b) || 1, k = Math.min(a, b) / mx * 100, ch = Math.abs(a - b) / mx * 100;
    return '<div class="lv ' + type + (side < 0 && (type === 'open' || type === 'add') ? ' sell' : '') + '"><span>' + lotTxt(b) + '</span><div class="lvb"><i class="k" style="width:' + k.toFixed(1) + '%"></i><i class="c" style="width:' + ch.toFixed(1) + '%"></i></div><span><b>' + lotTxt(a) + '</b> lot' + (a >= 2 ? 's' : '') + '</span></div>';
  }
  function orderCard(A, t, o, dkey) {
    var R = A.rec, m = MK[o.code], j = o.j, st = R.HELD[j][t] ? stopOf(R, j, t) : null, a = Math.abs(o.to), b = Math.abs(o.from), d = r2(Math.abs(a - b));
    var side = function (v) { return '<span class="side ' + (v > 0 ? 'l' : 's') + '">' + (v > 0 ? 'Achat' : 'Vente') + '</span>'; };
    var cls, icon, title, l2, sum, s0 = o.to || o.from;
    if (o.type === 'open') { cls = o.to > 0 ? 'buy' : 'sell'; icon = cls; title = (o.to > 0 ? 'Acheter ' : 'Vendre ') + lotsW(a); l2 = 'Nouvelle position, avec son stop'; sum = 'nouvelle ligne de ' + lotTxt(a) + ' avec son stop'; }
    else if (o.type === 'close') { cls = 'close'; icon = 'close'; title = 'Fermer la position'; l2 = (o.from > 0 ? 'Position acheteuse' : 'Position vendeuse') + ' de ' + lotsW(b) + ' : le moteur sort'; sum = 'appui long sur la ligne, puis Clôturer'; }
    else if (o.type === 'flip') { cls = o.to > 0 ? 'buy' : 'sell'; icon = 'flip'; title = 'Retourner : ' + (o.to > 0 ? 'acheter ' : 'vendre ') + lotsW(a); l2 = 'Fermer les ' + lotsW(b) + ' ' + (o.from > 0 ? 'achetés' : 'vendus') + ', puis ' + (o.to > 0 ? 'acheter ' : 'vendre ') + lotsW(a); sum = 'fermer, puis ' + (o.to > 0 ? 'acheter ' : 'vendre ') + lotTxt(a); }
    else if (o.type === 'add') { cls = o.to > 0 ? 'buy' : 'sell'; icon = 'add'; title = (o.to > 0 ? 'Acheter ' : 'Vendre ') + lotsW(d) + ' de plus'; l2 = 'Position portée de ' + lotTxt(b) + ' à ' + lotsW(a) + ', stop recalé'; sum = 'nouvelle ligne de ' + lotTxt(d) + ', même stop sur les deux'; }
    else if (o.type === 'cut') { cls = 'close'; icon = 'cut'; title = 'Alléger de ' + lotsW(d); l2 = 'Position ramenée de ' + lotTxt(b) + ' à ' + lotsW(a) + ', stop recalé'; sum = 'fermer ' + lotTxt(d) + ' sur la ligne, puis le stop'; }
    else { cls = 'stop'; icon = 'stop'; title = 'Déplacer le stop'; l2 = 'Révision : position de ' + lotsW(a) + ' gardée, nouveau stop'; sum = 'S/L → ' + (st ? pxf(o.code, lvl(o.code, st.lvl)) : ''); }
    var viz = o.type === 'stop' ? '' : o.type === 'flip' ? '<div class="flipv">' + side(o.from) + ' ' + lotTxt(b) + ico('chev') + side(o.to) + ' <b>' + lotTxt(a) + '</b></div>' : lotBar(o.type, b, a, sgn(s0));
    var l3 = st && o.type !== 'close' ? '<div class="l3">Stop ' + slPill(o.code, st.lvl) + '<span>à ' + unitTxt(o.code, st.gap) + ' (' + upct(st.pct, 2) + ') du cours de ce soir</span></div>' : '';
    var key = dkey + ':' + o.code, isDone = !!done[key];
    var g = { kind: o.type, code: o.code, from: o.from, to: o.to, sl: st ? st.lvl : null };
    return '<div class="ord ' + cls + (isDone ? ' done' : '') + '"><div class="tag">' + ico(icon) + '</div><div class="what">' +
      '<div class="l1">' + esc(title) + ' <span class="sym">' + m.mt + '</span>' + (o.type === 'close' || o.type === 'cut' || o.type === 'stop' ? side(s0) : '') + '</div>' +
      '<div class="l2">' + esc(m.n) + ' · ' + esc(l2) + '</div>' + viz + l3 + '</div>' +
      '<button class="check" type="button" data-done="' + key + '" aria-label="' + (isDone ? 'Marquer comme non fait' : 'Marquer comme fait') + '" aria-pressed="' + isDone + '">' + ico('check') + '</button>' +
      mt5Guide(g, sum, 'o:' + key) + '</div>';
  }

  /* ---- Ce soir ---- */
  function accountNums(A, t) {
    var R = A.rec, F = A.F, size = cfg.size, eq = R.EQ[t], rk = riskLots(A, A.run, t), flo = latentOf(A, t).tot;
    var o = { eq: eq, bal: eq - flo, flo: flo, risk: rk, floor: (1 - F.ml) * size, dl: F.dl };
    if (cfg.stage !== 'f') { o.goal = (1 + F.tgt[cfg.stage]) * size; o.prog = (eq - size) / (o.goal - size); }
    return o;
  }
  function renderSoir() {
    var m = S.mom, A = S.acc;
    if (!A) {
      $('s-hero').innerHTML = '<h3>' + longDay(m.day) + '</h3><div class="big">' + (S.qErr ? 'Cours du moment indisponibles' : 'Chargement des cours du moment…') + '</div><p>' + (S.qErr ? 'Les ordres de ce soir s\'afficheront dès que les cours arriveront (nouvel essai chaque minute). ' : '') + 'Tes positions et leurs stops restent valables.</p>' +
        '<div class="chips"><span class="chip">' + ico('clock') + 'Clôture de New York à ' + hm(m.cl) + '</span></div>';
      $('s-acct').innerHTML = ''; $('s-acct').hidden = true;
      ['s-risk', 's-orders'].forEach(function (k) { $(k).innerHTML = '<div class="empty">' + ico('sync') + 'En attente des cours…</div>'; });
      $('s-info').innerHTML = '';
      return;
    }
    $('s-acct').hidden = false;
    var R = A.rec, t = A.t, day = dayOf(t), dkey = ds(day), F = A.F, fresh = A.fresh, size = cfg.size;
    var O = ordersAt(A, t), n = O.list.length, N = accountNums(A, t);
    if (fresh && m.ph === 'repos') { O = { list: [], hits: [], cycle: false }; n = 0; }
    var nd = O.list.filter(function (o) { return done[dkey + ':' + o.code]; }).length;
    var nOpen = lotsAt(A, A.run, t).filter(function (x) { return x; }).length;
    var lab = n ? n + (n > 1 ? ' marchés à toucher' : ' marché à toucher') : 'rien à faire';
    var none = 'Aucun ordre : ' + (nOpen ? 'tes ' + nOpen + ' positions restent en place avec leurs stops.' : 'aucune position en cours.');
    var big, sub, chips = [], cap = function (s) { return s.charAt(0).toUpperCase() + s.slice(1); };
    if (O.cycle) { big = 'Fin du cycle : rien à faire ce soir'; sub = 'FundedNext ferme toutes les positions à la fin du cycle. Le moteur rachète les 18 marchés au prochain soir de séance (' + longDay(nextTrading(day)) + '), stops neufs.'; }
    else if (m.ph === 'jour') { big = 'Ce soir : ' + lab; sub = 'Aperçu avec les cours du moment (différés de 10 à 20 min) : la liste peut encore changer. Ordres définitifs à partir de ' + hm(m.win) + ', à passer avant ' + hm(m.cl) + '.'; chips.push('<span class="chip">' + ico('clock') + 'Ordres dans ' + dur(m.win - m.now) + '</span>'); }
    else if (m.ph === 'fenetre') { big = 'C\'est l\'heure : ' + lab; sub = n ? 'Passe ces ordres sur MT5 avant ' + hm(m.cl) + ' (clôture de New York), puis coche-les.' : none; chips.push('<span class="chip">' + ico('clock') + 'Clôture dans ' + dur(m.cl - m.now) + '</span>'); }
    else if (m.ph === 'apres') { big = 'Clôture passée : ' + lab; sub = n ? 'Si ce n\'est pas fait, passe-les maintenant : les CFD restent ouverts jusqu\'à 23 h environ. Les cours officiels arrivent dans la soirée et confirment la liste.' : none; }
    else if (m.ph === 'officiel') { big = 'Ce soir : ' + lab; sub = n ? 'Calculés avec les cours de clôture officiels. S\'ils sont passés, rien d\'autre à faire jusqu\'à la prochaine séance (' + longDay(m.next) + ').' : none + ' Prochaine séance : ' + dot(longDay(m.next)); }
    else { big = 'Pas de séance aujourd\'hui'; sub = 'Prochaine séance : ' + longDay(m.next) + ', ordres à passer avant ' + hm(closeUTC(m.next)) + '. Ci-dessous, les ordres du dernier soir (' + longDay(day) + ') : vérifie qu\'ils ont bien été passés.'; }
    if (fresh) {
      var wn = closeUTC(m.next) - 20 * 60000;
      if (m.ph === 'repos') { big = 'Compte neuf : premiers ordres le ' + longDay(m.next); sub = 'Ton compte démarre sans position. Le ' + longDay(m.next) + ', entre ' + hm(wn) + ' et ' + hm(closeUTC(m.next)) + ', l\'appli te donnera les premières positions sur les 18 marchés, chacune avec son stop.'; }
      else big = 'Compte neuf : ' + (n ? 'premières positions ce soir' : 'rien à ouvrir ce soir');
    }
    chips.unshift('<span class="chip">' + ico(cfg.stage === 'f' ? 'check' : 'flag') + F.name + ' · ' + STAGES[cfg.stage] + '</span>');
    if (!fresh && !O.cycle) chips.push('<span class="chip">' + ico('grid') + nOpen + ' marchés sur 18 en position</span>');
    chips.push('<span class="chip">' + ico('sync') + 'Révision des stops : ' + ((S.D.g0 + t) % 5 === 0 ? 'ce soir' : shortDay(nextRevision(t))) + '</span>');
    if (m.late) chips.push('<span class="chip">' + ico('alert') + 'Cours officiels en retard</span>');
    var tl = '', stp = { jour: 0, fenetre: 1, apres: 2, officiel: 3 }[m.ph];
    if (stp !== undefined) {
      tl = '<div class="tl">' + [['Aperçu', 'avant ' + hm(m.win)], ['Ordres', hm(m.win) + ' – ' + hm(m.cl)], ['Clôture', 'CFD ouverts jusqu\'à 23 h'], ['Officiel', 'liste confirmée']]
        .map(function (x, i) { return '<div class="' + (i < stp ? 'done' : i === stp ? 'now' : '') + '"><b>' + x[0] + '</b>' + x[1] + '</div>'; }).join('') + '</div>';
    }
    $('s-hero').innerHTML = '<div class="card-head"><h3>' + (m.ph === 'repos' ? 'Dernier soir · ' + longDay(day) : cap(longDay(day))) + '</h3></div>' +
      '<div class="big">' + esc(big) + '</div><p>' + esc(sub) + '</p><div class="chips">' + chips.join('') + '</div>' + tl;

    // bandeau du compte
    var cyEnd = cycleEndAfter(A, t), cells = [];
    cells.push('<div><span>Équité estimée</span><b>' + usd(N.eq) + '</b><small>' + (Math.abs(N.flo) >= 1 ? 'dont ' + sUsd(N.flo) + ' latents' : 'aucun gain latent') + '</small></div>');
    if (cfg.stage !== 'f') {
      var pr = Math.max(0, Math.min(1, N.prog));
      cells.push('<div><span>Objectif +' + nf(F.tgt[cfg.stage] * 100, 0) + ' %</span><b>' + usd(N.goal) + '</b><small>' + (N.eq >= N.goal ? 'atteint (estimé)' : 'reste ' + usd(N.goal - N.eq)) + '</small><div class="gauge good"><i style="width:' + (pr * 100).toFixed(1) + '%"></i></div></div>');
    } else cells.push('<div><span>Cycle FundedNext</span><b>' + (cyEnd === null ? '—' : cyEnd === t ? 'fin ce soir' : 'fin le ' + shortDay(dayAt(cyEnd))) + '</b><small>' + (N.eq > size ? 'retrait estimé ' + usd(0.8 * (N.eq - size)) : usd(size - N.eq) + ' sous le départ : pas de retrait') + '</small></div>');
    var rp = N.risk.tot / N.dl;
    cells.push('<div><span>Risque aux stops</span><b>' + upct(N.risk.tot, 2) + '</b><small>limite du jour ' + nf(N.dl * 100, 0) + ' %</small><div class="gauge' + (rp > 0.97 ? ' low' : '') + '"><i style="width:' + Math.min(100, rp * 100).toFixed(1) + '%"></i></div></div>');
    var room = N.eq - N.floor;
    cells.push('<div><span>Marge avant −' + nf(F.ml * 100, 0) + ' %</span><b' + (room < 0 ? ' class="neg">dépassée' : '>' + usd(room)) + '</b><small>' + (room < 0 ? usd(-room) + ' sous le plancher de ' + usd(N.floor) : 'plancher ' + usd(N.floor)) + '</small><div class="gauge' + (room < 0.02 * size ? ' low' : '') + '"><i style="width:' + Math.max(0, Math.min(100, room / ((1 - (1 - F.ml)) * size) * 100)).toFixed(1) + '%"></i></div></div>');
    $('s-acct').innerHTML = cells.join('');

    // ordres
    var ban = '';
    var goalEv = A.ev.filter(function (e) { return e.type === 'objectif'; })[0], limEv = A.ev.filter(function (e) { return e.type === 'limite'; })[0];
    if (goalEv && limEv) { if (goalEv.t <= limEv.t) limEv = null; else goalEv = null; }   // seul le premier compte : la suite n'a pas eu lieu sur ce compte
    if (goalEv && cfg.stage !== 'f') ban += '<div class="banner ok">' + ico('flag') + '<span><b>Objectif atteint selon l\'appli' + (goalEv.t < t ? ' depuis le ' + shortDay(dayOf(goalEv.t)) : ' ce soir') + ' (équité estimée ' + usd(N.eq) + ').</b> Regarde l\'équité (Equity) sur MT5 : si elle dépasse ' + usd(N.goal) + ', ferme toutes les positions et ne passe pas les ordres ci-dessous. FundedNext ne compte l\'objectif que sur les trades fermés.' +
      '<br><button type="button" class="btn ink" data-stagego="next">' + ico('check') + (cfg.stage === 'p1' ? 'Phase 1 réussie : passer à la phase 2' : 'Challenge réussi : passer au compte financé') + '</button></span></div>';
    if (limEv) ban += '<div class="banner">' + ico('alert') + '<span><b>Selon l\'appli, la limite de ' + (limEv.why === 'jour' ? 'perte du jour' : 'perte max') + ' a été touchée le ' + dot(shortDay(dayOf(limEv.t))) + '</b> Vérifie ton compte sur FundedNext. S\'il est fermé, indique-le : l\'appli repartira d\'un challenge neuf.' +
      '<br><button type="button" class="btn warn" data-stagego="lost">' + ico('flame') + 'Compte perdu : nouveau challenge</button></span></div>';
    var head = '<div class="card-head"><h2>' + (fresh ? 'Premiers ordres' : m.ph === 'repos' ? 'Ordres du ' + longDay(day) : 'Ordres à passer') + '</h2>' + (n ? '<span class="small">' + nd + ' sur ' + n + ' fait' + (nd > 1 ? 's' : '') + '</span>' : '') + '</div>';
    var body = n ? '<div class="orders">' + O.list.map(function (o) { return orderCard(A, t, o, dkey); }).join('') + '</div><div class="prog"><i style="width:' + (nd / n * 100).toFixed(0) + '%"></i></div>'
      : '<div class="empty">' + ico(O.cycle ? 'sync' : 'check') + '<span><b>' + (O.cycle ? 'Fin du cycle FundedNext.' : m.ph === 'repos' ? 'Aucun ordre ce soir-là.' : 'Rien à faire ce soir.') + '</b> ' + esc(O.cycle ? 'Toutes les positions sont fermées par FundedNext ce soir ; rachat au prochain soir de séance.' : none) + '</span></div>';
    if (fresh && m.ph === 'repos') body = '<div class="empty">' + ico('clock') + '<span><b>Compte pas encore démarré.</b> Les premiers ordres s\'afficheront le ' + longDay(m.next) + ' (aperçu dans la journée, ordres définitifs à ' + hm(closeUTC(m.next) - 20 * 60000) + ').</span></div>';
    else if (fresh && n) body += '<div class="startbox"><span>Ordres passés sur MT5 ? L\'appli suivra ce compte à partir de ce soir.</span><button type="button" class="btn acc" data-start="' + dkey + '">' + ico('check') + 'J\'ai passé mes premiers ordres</button></div>';
    var rest = n ? lotsAt(A, A.run, t).filter(function (x, j) { return x && !O.list.some(function (o) { return o.j === j; }); }).length : 0;
    if (rest) body += '<p class="muted">' + pl(rest, 'autre position reste', 'autres positions restent') + ' en place, sans changement (détail dans Positions).</p>';
    $('s-orders').innerHTML = head + ban + body; keepOpen($('s-orders'));

    // risque
    var top = Math.max(N.dl, N.risk.tot) * 1.08, segs = '', leg = '';
    FAMS.forEach(function (f) {
      var v = N.risk.by[f];
      if (v > 0) segs += '<i style="width:' + (v / top * 100).toFixed(2) + '%;background:' + FAMC[f] + '"></i>';
      leg += '<span><span class="fdot f-' + f + '"></span>' + FAM[f] + '<b>' + (v > 0 ? upct(v, 2) : '—') + '</b></span>';
    });
    $('s-risk').innerHTML = '<div class="card-head"><h2>Si tout touche son stop</h2></div>' +
      '<div class="rv' + (N.risk.tot > N.dl ? ' neg' : '') + '">' + upct(N.risk.tot, 2) + '<small>' + usd(N.risk.tot * size) + '</small></div>' +
      '<div class="rbar" role="img" aria-label="Perte si tous les stops sont touchés, par famille de marchés, face à la limite du jour">' + segs + '<span class="lim" style="left:' + (N.dl / top * 100).toFixed(1) + '%"></span></div>' +
      '<div class="rscale"><span class="l" style="left:' + Math.min(88, N.dl / top * 100).toFixed(1) + '%">limite ' + nf(N.dl * 100, 0) + ' %</span></div>' +
      '<div class="rleg">' + leg + '</div>' +
      '<dl class="rows"><div><dt>Positions ouvertes</dt><dd>' + N.risk.n + ' sur 18</dd></div><div><dt>Exposition</dt><dd>' + nf(N.risk.gross, 1) + ' fois le compte</dd></div>' +
      '<div><dt>Résultat latent</dt><dd class="' + (N.flo < 0 ? 'neg' : N.flo > 0 ? 'pos' : '') + '">' + sUsd(N.flo) + '</dd></div></dl>' +
      '<p class="muted">Perte comptée depuis les prix d\'entrée, comme la règle des 3 % de FundedNext : le moteur la garde sous 2,9 %. Seul un trou de cours au-delà des stops peut faire plus.</p>';

    // à savoir
    var notes = [], auj = m.ph === 'repos' ? 'le ' + shortDay(day) : 'aujourd\'hui';
    if (fresh) notes.push(['warn', 'alert', '<b>Compte pas encore démarré.</b> L\'appli part d\'un compte sans position : le premier soir, une position sur chaque marché que le moteur tient. Une fois les ordres passés, appuie sur « J\'ai passé mes premiers ordres » (ou indique la date dans Compte).']);
    if (O.hits.length) notes.push(['warn', 'stop', '<b>Stops touchés ' + auj + ' : ' + O.hits.map(function (h) { return MK[h.code].mt; }).join(', ') + '.</b> MT5 a fermé ' + (O.hits.length > 1 ? 'ces positions' : 'cette position') + ' (' + sUsd(O.hits.reduce(function (s, h) { return s + h.v; }, 0)) + ' estimés). Retour au plus tard à la prochaine révision. Si MT5 ne les a pas fermées, corrige-le dans Positions.']);
    if (cfg.stage === 'f' && cyEnd !== null && !O.cycle) notes.push(['', 'clock', '<b>Cycle FundedNext : fin le ' + dot(longDay(dayAt(cyEnd))) + '</b> FundedNext ferme alors toutes les positions (retrait possible si le cycle est gagnant) ; le moteur rachète le soir suivant. ' + (cfg.cycEnd ? 'Date indiquée dans Compte.' : 'Date calculée depuis le premier soir : vérifie-la dans ton tableau de bord FundedNext et indique-la dans Compte si elle diffère.')]);
    if (cfg.stage !== 'f' && !goalEv) notes.push(['', 'flag', '<b>Objectif : ' + usd(N.goal) + '</b> (équité estimée ce soir : ' + usd(N.eq) + '). Dès que l\'équité MT5 le dépasse le soir, ferme toutes les positions : l\'étape est réussie' + (F.minTd ? ' (au moins 5 jours de trading)' : '') + '.']);
    if (!fresh && room < N.risk.tot * size) notes.push(['crit', 'alert', '<b>Marge avant le plancher : ' + usd(room) + ', moins que la perte si tous les stops sont touchés (' + usd(N.risk.tot * size) + ').</b> Une mauvaise journée peut faire perdre le compte. Le moteur ne réduit pas ses positions pour autant (c\'est ainsi qu\'il a été testé) : à toi de décider si tu continues.']);
    if (N.flo <= -0.015 * size) notes.push([N.flo <= -0.02 * size ? 'crit' : 'warn', 'alert', '<b>Pertes latentes ce soir : ' + usd(N.flo) + '.</b> FundedNext les compte en entier dans la perte de demain (depuis le solde du matin) ; elles sont déjà dans les ' + upct(N.risk.tot, 2) + ' ci-contre.']);
    if (m.late) notes.push(['warn', 'alert', '<b>Cours officiels en retard</b> (dernier : ' + longDay(m.L) + '). Les ordres sont calculés avec les cours du moment ; ils seront confirmés à l\'arrivée des cours officiels.']);
    if (m.pend.length && !S.quotes) notes.push(['warn', 'alert', '<b>Cours du moment indisponibles.</b> Nouvel essai chaque minute.']);
    if (O.list.some(function (o) { return MK[o.code].f === 'met'; }) && (!metRatio('XAUUSD') || !metRatio('XAGUSD'))) notes.push(['warn', 'alert', '<b>Or et argent : niveaux sur le contrat à terme</b> (cours au comptant indisponibles). Sur MT5, le comptant cote un peu plus bas : attends le prochain rafraîchissement.']);
    if (O.list.some(function (o) { return o.code === 'JP225'; })) notes.push(['', 'info', '<b>Nikkei 225 :</b> ce symbole n\'a pas été trouvé sous le nom JP225 sur le MT5 de FundedNext lors du relevé des données du labo. Cherche « 225 » dans Cotations (touche +) ; s\'il n\'existe pas, passe cet ordre.']);
    var cl = closeUTC(m.next), early = EARLY.indexOf(ds(m.next)) >= 0;
    if (hm(cl) !== '22 h 00') notes.push([early ? 'warn' : '', 'clock', '<b>Clôture de New York à ' + hm(cl) + '</b> (heure de Paris) le ' + longDay(m.next) + (early ? ' : séance courte.' : ' : décalage d\'heure d\'été entre l\'Europe et les États-Unis.')]);
    var seenH = false, seenE = false;
    for (var d = m.next + 1, k = 0; k < 7; d++, k++) {
      var w = new Date(d * DAY).getUTCDay();
      if (w === 0 || w === 6) continue;
      if (!seenH && HOLIDAYS.indexOf(ds(d)) >= 0) { seenH = true; notes.push(['', 'info', '<b>Bourse de New York fermée le ' + dot(longDay(d)) + '</b> Pas d\'ordre ce soir-là ; les positions et leurs stops restent en place.']); }
      else if (!seenE && EARLY.indexOf(ds(d)) >= 0) { seenE = true; notes.push(['warn', 'clock', '<b>Séance courte le ' + longDay(d) + '</b> : clôture de New York à ' + hm(closeUTC(d)) + ' (heure de Paris), ordres à passer avant.']); }
    }
    notes.push(['', 'info', 'Niveaux de l\'or et de l\'argent ramenés au cours au comptant de MT5 ; indices au comptant (DAX, CAC, FTSE : clôture de leur séance). MT5 peut différer de quelques points : garde les niveaux indiqués.']);
    $('s-info').innerHTML = '<h2>À savoir</h2><ul class="notes">' + notes.map(function (x) { return '<li class="' + x[0] + '">' + ico(x[1]) + '<span>' + x[2] + '</span></li>'; }).join('') + '</ul>';
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-start]');
    if (b) { cfg.start = b.dataset.start; saveCfg(); render(); toast('Compte suivi depuis le ' + shortDay(dn(cfg.start))); return; }
    var s = e.target.closest('[data-stagego]');
    if (s) {
      var F = FMT(), i = F.stages.indexOf(cfg.stage);
      if (s.dataset.stagego === 'next') { if (!confirm('Passer à l\'étape suivante (' + STAGES[F.stages[i + 1]] + ') ? Le nouveau compte démarre sans position.')) return; cfg.stage = F.stages[i + 1]; }
      else { if (!confirm('Compte perdu : repartir d\'un challenge neuf, sans position ?')) return; cfg.stage = F.stages[0]; }
      cfg.start = null; cfg.cycEnd = null; cfg.cycLen = 15; saveCfg(); render(); toast(STAGES[cfg.stage] + ' : nouveau compte sans position');
      return;
    }
    var c = e.target.closest('[data-done]');
    if (c) {
      var k = c.dataset.done;
      if (done[k]) delete done[k]; else done[k] = 1;
      var keep = {}, lim = ds(parisToday() - 70);
      Object.keys(done).forEach(function (x) { if (x.slice(0, 10) >= lim) keep[x] = done[x]; });
      done = keep; store.set('done', done); render();
    }
  });
  function saveCfg() { fixCfg(); store.set('cfg', cfg); recompute(); }

  /* ---- Positions ---- */
  function ladder(code, h, entry, stop, C) {
    var vals = [stop, C, entry], lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals), pad = (hi - lo) * 0.08 || C * 0.001; lo -= pad; hi += pad;
    var P = function (v) { return (v - lo) / (hi - lo) * 100; }, al = function (p) { return p < 14 ? ' l0' : p > 86 ? ' r0' : ''; };
    var lb = function (cls, v, txt, pos) { var p = P(v); return '<div class="lb ' + pos + ' ' + cls + al(p) + '" style="left:' + p.toFixed(2) + '%"><b>' + pxf(code, lvl(code, v)) + '</b>' + txt + '</div>'; };
    var good = h > 0 ? C >= entry : C <= entry, a = Math.min(P(entry), P(C)), w = Math.abs(P(C) - P(entry));
    var near = Math.abs(P(entry) - P(C)) < 16;
    return '<div class="ladder" role="img" aria-label="Cours entre le stop et le prix d\'entrée"><div class="tr"></div><div class="cz ' + (good ? 'g' : 'b') + '" style="left:' + a.toFixed(2) + '%;width:' + w.toFixed(2) + '%"></div>' +
      '<div class="k" style="left:' + P(entry).toFixed(2) + '%"></div><div class="k stop" style="left:' + P(stop).toFixed(2) + '%"></div><div class="k px" style="left:' + P(C).toFixed(2) + '%"></div>' +
      lb('stop', stop, 'stop', 'dn') + lb('px', C, 'cours', 'up') + (near ? '' : lb('', entry, 'entrée', 'dn')) + '</div>';
  }
  function renderPos() {
    var A = S.acc || offAcc(), stale = !S.acc;
    if (A.fresh && (stale || S.mom.ph === 'repos')) { $('p-grid').innerHTML = '<article class="card s12"><div class="empty">' + ico('alert') + '<span><b>Compte pas encore démarré : aucune position.</b> Les premiers ordres s\'afficheront dans Ce soir le ' + dot(longDay(S.mom.next)) + '</span></div></article>'; return; }
    var R = A.rec, run = A.run, t = A.t, day = dayOf(t), L = lotsAt(A, run, t), LT = latentOf(A, t), tr = tradesOf(A), openT = {};
    tr.forEach(function (x) { if (x.t1 === null) openT[x.j] = x; });
    var html = '<article class="card s12"><div class="card-head"><h2>' + (A.fresh ? 'Positions prévues après les premiers ordres' : stale ? 'Tes positions (dernière clôture officielle)' : 'Tes positions ce soir') + '</h2><span class="small">' + longDay(day) + ' · révision des stops ' + ((S.D.g0 + t) % 5 === 0 ? 'ce soir' : 'le ' + longDay(nextRevision(t))) + '</span></div>' +
      (stale ? '<p class="muted" style="margin:0 0 8px">Cours du moment indisponibles : positions et stops au ' + longDay(day) + '. Ils se mettent à jour dès que les cours reviennent.</p>' : '') + '<p class="muted" style="margin:0">Triade révise tous ses stops une séance sur cinq, et une position dès que sa taille voulue change de plus de 10 % ou change de sens. Entre deux révisions, les stops ne bougent pas.</p></article>';
    FAMS.forEach(function (f) {
      var codes = ORDER.filter(function (c) { return MK[c].f === f; }), rows = '', pnlF = 0, nF = 0;
      codes.forEach(function (code) {
        var j = IX[code], m = MK[code], lots = L[j], st = stopOf(R, j, t), C = run.C[j][t], ot = openT[j], body = '', state, pnl = LT[j];
        var lastHit = -1; for (var q = t; q > Math.max(R.s0, t - 10); q--) if (R.HIT[j][q] > 0) { lastHit = q; break; }
        if (lots) { state = '<span class="state ' + (lots > 0 ? 'l' : 's') + '">' + (lots > 0 ? 'Achat' : 'Vente') + '</span>'; pnlF += pnl; nF++; }
        else if (lastHit >= 0) state = '<span class="state wait">Stop touché</span>';
        else state = '<span class="state">Sans position</span>';
        if (lots && st) {
          var e = R.ENTRY[j][t], risk = Math.abs(lots) * vpl(run, code, lastReset(R, j, t)) * riskUnit(R, j, t);
          body += ladder(code, lots, e, st.lvl, C) + '<dl class="rows">' +
            '<div><dt>Position</dt><dd>' + (lots > 0 ? 'Achat' : 'Vente') + ' de ' + lotsW(lots) + '</dd></div>' +
            '<div><dt>Prix d\'entrée (moyen)</dt><dd>' + pxf(code, lvl(code, e)) + '</dd></div>' +
            '<div><dt>Stop (S/L)</dt><dd>' + slPill(code, st.lvl) + '</dd></div>' +
            '<div><dt>Distance au cours</dt><dd>' + unitTxt(code, Math.abs(C - st.lvl)) + ' (' + upct(Math.abs(C - st.lvl) / C, 2) + ')</dd></div>' +
            '<div><dt>Perte si le stop est touché</dt><dd>' + usd(risk) + ' depuis l\'entrée</dd></div>' +
            '<div><dt>Gain latent (estimé)</dt><dd class="' + (pnl >= 0 ? 'pos' : 'neg') + '">' + sUsd(pnl) + '</dd></div>' +
            (ot ? '<div><dt>' + (lots > 0 ? 'Acheteur' : 'Vendeur') + ' depuis le ' + fullDay(dayOf(ot.t0)) + '</dt><dd class="' + (ot.pnl >= 0 ? 'pos' : 'neg') + '">' + sUsd(ot.pnl) + '</dd></div>' : '') + '</dl>' +
            (ot && Math.abs(ot.pnl - pnl) >= 5 ? '<p class="muted">« ' + (lots > 0 ? 'Acheteur' : 'Vendeur') + ' depuis » : tout le résultat de la position depuis son ouverture, parts déjà fermées lors des allègements et frais compris.</p>' : '');
          body += mt5Guide({ kind: 'hold', code: code, from: 0, to: lots, sl: st.lvl }, 'position absente de ton MT5 ?', 'n:' + code);
        } else if (lastHit >= 0) body += '<p class="muted">Stop touché le ' + dot(longDay(dayOf(lastHit))) + ' Le moteur reprend ce marché au plus tard à la prochaine révision (' + longDay(nextRevision(t)) + '), si sa position voulue n\'est pas nulle.</p>';
        else body += '<p class="muted">Le moteur ne tient pas ce marché ce soir' + (R.HELD[j][t] ? ' (position plus petite que 0,01 lot sur ce compte)' : '') + '.</p>';
        var f2 = fixes[code] || {}, fk = Object.keys(f2).sort().reverse();
        var fx2 = '<details class="fixbox" data-k="f:' + code + '"><summary>' + ico('edit') + 'MT5 a fait autre chose ?' + (fk.length ? ' (' + pl(fk.length, 'correction') + ')' : '') + '</summary><div class="fx">' +
          '<p>L\'appli simule les stops avec ses propres cours. Si MT5 a fait autrement, indique-le : le moteur repart de ton compte réel.</p>';
        if (lots) fx2 += '<div class="fixrow"><input type="date" id="fd-' + code + '" value="' + ds(day) + '" max="' + ds(day) + '" aria-label="Jour du stop"><button type="button" class="btn warn" data-fix="stop" data-id="' + code + '">MT5 a fermé la position (stop touché)</button></div>';
        for (q = t; q > Math.max(R.s0, t - 15); q--) if (R.HIT[j][q] > 0 && !f2[ds(dayOf(q))]) fx2 += '<div class="fixrow"><button type="button" class="btn" data-fix="nostop" data-id="' + code + '" data-day="' + ds(dayOf(q)) + '">Stop du ' + shortDay(dayOf(q)) + ' : MT5 n\'a pas fermé la position</button></div>';
        fk.forEach(function (d) { fx2 += '<div class="fixrow"><span class="small">' + shortDay(dn(d)) + ' : ' + (f2[d] === 'stop' ? 'stop touché sur MT5' : 'stop non touché sur MT5') + '</span><button type="button" class="btn" data-unfix="' + d + '" data-id="' + code + '">Annuler</button></div>'; });
        fx2 += '</div></details>';
        rows += '<details class="prow" data-k="p:' + code + '"><summary><span class="nm"><b>' + esc(m.n) + ' <span class="sym">' + m.mt + '</span></b><small>' + (lots ? lotsW(lots) + (st ? ' · stop ' + pxf(code, lvl(code, st.lvl)) : '') : '—') + '</small></span>' + state +
          '<span class="pl ' + (lots ? (pnl >= 0 ? 'pos' : 'neg') : '') + '">' + (lots ? sUsd(pnl) : '') + '<small>' + (lots ? 'latent' : '') + '</small></span>' + ico('chev', 'chev') + '</summary><div class="pbody">' + body + fx2 + '</div></details>';
      });
      html += '<article class="card s12 pfam"><div class="card-head"><h2><span class="fdot f-' + f + '"></span>' + FAM[f] + '</h2><span class="small">' + nF + ' en position' + (nF ? ' · ' + sUsd(pnlF) + ' latents' : '') + '</span></div>' + rows + '</article>';
    });
    $('p-grid').innerHTML = html; keepOpen($('p-grid'));
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-fix],[data-unfix]');
    if (!b) return;
    var code = b.dataset.id;
    fixes[code] = fixes[code] || {};
    if (b.dataset.unfix) { delete fixes[code][b.dataset.unfix]; toast('Correction annulée'); }
    else {
      var inp = $('fd-' + code), d = b.dataset.day || (inp && inp.value);
      if (!d) return;
      if (allDays().indexOf(dn(d)) < 0) { toast('Ce jour n\'est pas une séance de Bourse'); return; }
      fixes[code][d] = b.dataset.fix; toast('Correction enregistrée');
    }
    if (!Object.keys(fixes[code]).length) delete fixes[code];
    store.set('fix', fixes); recompute(); render();
  });

  /* ---------- graphiques : SVG à la largeur de leur carte, bulle au survol (ou au toucher) ---------- */
  var kfmt = function (v) {
    var a = Math.abs(v), s = v < 0 ? '−' : '';
    if (a >= 1e6) return s + nf(a / 1e6, a >= 1e7 ? 0 : 1) + ' M$';
    if (a >= 1000) return s + nf(a / 1000, a >= 1e4 || Math.abs(a % 1000) < 1e-6 ? 0 : 1) + ' k$';
    return s + nf(a, 0) + ' $';
  };
  function niceTicks(lo, hi, n) {
    if (!(hi > lo)) hi = lo + 1;
    var raw = (hi - lo) / n, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p, st = (f > 5 ? 10 : f > 2.5 ? 5 : f > 1.2 ? 2.5 : 1) * p;
    var a = Math.floor(lo / st + 1e-9) * st, b = Math.ceil(hi / st - 1e-9) * st, out = [];
    for (var v = a; v <= b + st / 2; v += st) out.push(Math.abs(v) < st / 1e6 ? 0 : v);
    return out;
  }
  var CHARTS = [], rsz = null;
  function plot(el, fn) { if (!el) return; el._fn = fn; if (CHARTS.indexOf(el) < 0) CHARTS.push(el); fn(el); }
  window.addEventListener('resize', function () {
    clearTimeout(rsz);
    rsz = setTimeout(function () { CHARTS = CHARTS.filter(function (el) { return document.body.contains(el); }); CHARTS.forEach(function (el) { if (el.offsetParent) el._fn(el); }); }, 150);
  });
  function hover(el, W, H, pick, onShow, onHide) {
    var svg = el.querySelector('svg'), tip = el.querySelector('.tip'), last = null;
    var out = function () { last = null; tip.classList.remove('on'); if (onHide) onHide(svg); };
    var mv = function (ev) {
      var r = svg.getBoundingClientRect(); if (!r.width) return;
      var px = (ev.clientX - r.left) * W / r.width, py = (ev.clientY - r.top) * H / r.height, i = pick(px, py);
      if (i === null || i === undefined) { out(); return; }
      if (String(i) === String(last)) return;
      last = i;
      var s = onShow(i, svg); tip.innerHTML = s.html; tip.classList.add('on');
      var tw = tip.offsetWidth, x = s.x * r.width / W, right = x > r.width / 2;
      tip.style.transform = right ? 'translateX(-100%)' : 'none';
      tip.style.left = (right ? Math.max(tw, x - 14) : Math.min(r.width - tw, x + 14)) + 'px';
      tip.style.top = (s.y !== undefined ? Math.max(0, Math.min(r.height - tip.offsetHeight, s.y * r.height / H - tip.offsetHeight / 2)) : 2) + 'px';
    };
    svg.addEventListener('pointermove', mv); svg.addEventListener('pointerdown', mv); svg.addEventListener('pointerleave', out);
  }
  function xTicks(xd, X, W, y) {
    var n = xd.length, out = '', pos = [], lab = [], i;
    if (xd[n - 1] - xd[0] > 800) {
      for (i = 1; i < n; i++) if (yearOf(xd[i]) !== yearOf(xd[i - 1])) { pos.push(i); lab.push(yearOf(xd[i])); }
      var k = 1; while (pos.length / k * 44 > W - 80) k++;
      pos.forEach(function (p, j) { if (lab[j] % k === 0) out += '<text x="' + X(p).toFixed(1) + '" y="' + y + '" text-anchor="middle">' + lab[j] + '</text>'; });
    } else {
      for (i = 1; i < n; i++) { var a = new Date(xd[i] * DAY), b = new Date(xd[i - 1] * DAY); if (a.getUTCMonth() !== b.getUTCMonth()) { pos.push(i); lab.push(a.getUTCMonth() + 12 * a.getUTCFullYear()); } }
      var mm = [1, 2, 3, 6, 12].filter(function (q) { return pos.length / q * 58 <= W - 80; })[0] || 12;
      pos.forEach(function (p, j) { var mo = lab[j] % 12; if (mo % mm === 0) out += '<text x="' + X(p).toFixed(1) + '" y="' + y + '" text-anchor="middle">' + MOIS[mo] + (mo === 0 ? ' ' + Math.floor(lab[j] / 12) : '') + '</text>'; });
    }
    return out;
  }
  /* courbes : o = { x: jours, ys: [{ v, col, w, area, dash }], h, zero, hl: [{ v, col }], bands: [{ a, b, fill }], marks: [{ i, v, col }], tip(i), yfmt, label } */
  function lineChart(el, o) {
    var W = Math.max(260, Math.round(el.clientWidth)), H = o.h || 220, pl0 = o.pl || 52, pr = 10, pt = 8, pb = 24, n = o.x.length, lo = Infinity, hi = -Infinity;
    o.ys.forEach(function (s) { for (var i = 0; i < n; i++) { var v = s.v[i]; if (v === v) { if (v < lo) lo = v; if (v > hi) hi = v; } } });
    (o.hl || []).forEach(function (h) { lo = Math.min(lo, h.v); hi = Math.max(hi, h.v); });
    if (o.zero) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
    if (!(hi > -Infinity)) { lo = 0; hi = 1; }
    var tk = niceTicks(lo, hi, H >= 170 ? 4 : 2); lo = tk[0]; hi = tk[tk.length - 1];
    var iw = W - pl0 - pr, ih = H - pt - pb, X = function (i) { return pl0 + (n > 1 ? i / (n - 1) : 0.5) * iw; }, Y = function (v) { return pt + (hi - v) / (hi - lo) * ih; }, g = '';
    (o.bands || []).forEach(function (b) { g += '<rect x="' + X(b.a).toFixed(1) + '" y="' + pt + '" width="' + Math.max(1, X(b.b) - X(b.a)).toFixed(1) + '" height="' + ih + '" style="fill:' + b.fill + '"/>'; });
    tk.forEach(function (v) { var y = Y(v).toFixed(1); g += '<line class="gl' + (v === 0 ? ' z' : '') + '" x1="' + pl0 + '" x2="' + (W - pr) + '" y1="' + y + '" y2="' + y + '"/><text x="' + (pl0 - 8) + '" y="' + y + '" dy=".32em" text-anchor="end">' + (o.yfmt || kfmt)(v) + '</text>'; });
    g += xTicks(o.x, X, W, H - 5);
    (o.hl || []).forEach(function (h) { var y = Y(h.v).toFixed(1); g += '<line x1="' + pl0 + '" x2="' + (W - pr) + '" y1="' + y + '" y2="' + y + '" style="stroke:' + h.col + '" stroke-width="1.5" stroke-dasharray="5 4"/>'; });
    o.ys.forEach(function (s) {
      var d = '', on = false, first = -1, lastI = -1;
      for (var i = 0; i < n; i++) { var v = s.v[i]; if (v !== v) { on = false; continue; } if (first < 0) first = i; lastI = i; d += (on ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); on = true; }
      if (!d) return;
      if (s.area) { var y0 = Y(Math.max(lo, Math.min(hi, 0))).toFixed(1); g += '<path d="' + d + 'L' + X(lastI).toFixed(1) + ' ' + y0 + 'L' + X(first).toFixed(1) + ' ' + y0 + 'Z" style="fill:' + s.area + '"/>'; }
      g += '<path d="' + d + '" fill="none" style="stroke:' + s.col + '" stroke-width="' + (s.w || 2) + '" stroke-linejoin="round" stroke-linecap="round"' + (s.dash ? ' stroke-dasharray="5 4"' : '') + '/>';
    });
    (o.marks || []).forEach(function (mk) { g += '<circle cx="' + X(mk.i).toFixed(1) + '" cy="' + Y(mk.v).toFixed(1) + '" r="' + (mk.r || 4.5) + '" style="fill:' + mk.col + ';stroke:var(--card)" stroke-width="2"/>'; });
    var dots = o.ys.map(function (s) { return '<circle class="hd" r="4.5" cx="0" cy="0" style="fill:' + s.col + ';stroke:var(--card);display:none" stroke-width="2"/>'; }).join('');
    el.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.label || '') + '">' + g + '<line class="xh" x1="0" x2="0" y1="' + pt + '" y2="' + (pt + ih) + '" style="display:none"/>' + dots +
      '<rect x="' + pl0 + '" y="0" width="' + iw + '" height="' + H + '" fill="transparent"/></svg><div class="tip"></div>';
    hover(el, W, H, function (px) { if (px < pl0 - 6) return null; return Math.max(0, Math.min(n - 1, Math.round((px - pl0) / iw * (n - 1)))); }, function (i, svg) {
      var x = X(i).toFixed(1), xh = svg.querySelector('.xh'); xh.setAttribute('x1', x); xh.setAttribute('x2', x); xh.style.display = '';
      svg.querySelectorAll('.hd').forEach(function (c, k) { var v = o.ys[k].v[i]; c.setAttribute('cx', x); c.setAttribute('cy', v === v ? Y(v).toFixed(1) : 0); c.style.display = v === v ? '' : 'none'; });
      return { x: X(i), html: o.tip(i) };
    }, function (svg) { svg.querySelector('.xh').style.display = 'none'; svg.querySelectorAll('.hd').forEach(function (c) { c.style.display = 'none'; }); });
  }
  /* barres empilées (gains vers le haut, pertes vers le bas) : o = { labels, series: [{ col (texte ou fonction(i)), v }], tot, h, tip(i), yfmt, xlab(i) } */
  function barChart(el, o) {
    var W = Math.max(260, Math.round(el.clientWidth)), H = o.h || 240, pl0 = o.pl || 52, pr = 6, pt = 8, pb = 24, n = o.labels.length, lo = 0, hi = 0, i;
    for (i = 0; i < n; i++) { var p = 0, q = 0; o.series.forEach(function (s) { var v = s.v[i] || 0; if (v > 0) p += v; else q += v; }); hi = Math.max(hi, p, o.tot ? o.tot[i] : 0); lo = Math.min(lo, q, o.tot ? o.tot[i] : 0); }
    var tk = niceTicks(lo, hi, H >= 200 ? 4 : 3); lo = tk[0]; hi = tk[tk.length - 1];
    var iw = W - pl0 - pr, ih = H - pt - pb, band = iw / n, bw = Math.max(2, Math.min(34, band * (n > 30 ? 0.86 : 0.64)));
    var X = function (k) { return pl0 + band * (k + 0.5); }, Y = function (v) { return pt + (hi - v) / (hi - lo) * ih; }, g = '';
    tk.forEach(function (v) { var y = Y(v).toFixed(1); g += '<line class="gl' + (v === 0 ? ' z' : '') + '" x1="' + pl0 + '" x2="' + (W - pr) + '" y1="' + y + '" y2="' + y + '"/><text x="' + (pl0 - 8) + '" y="' + y + '" dy=".32em" text-anchor="end">' + (o.yfmt || kfmt)(v) + '</text>'; });
    var every = Math.max(1, Math.ceil(n * (o.lw || 34) / iw));
    for (i = 0; i < n; i++) {
      var up = 0, dn0 = 0, b = '<g class="bc" data-i="' + i + '">';
      o.series.forEach(function (s) {
        var v = s.v[i] || 0, col = typeof s.col === 'function' ? s.col(i) : s.col; if (!v) return;
        var y0 = v > 0 ? Y(up + v) : Y(dn0), hh = Math.abs(Y(0) - Y(Math.abs(v)));
        if (v > 0) up += v; else dn0 += v;
        b += '<rect x="' + (X(i) - bw / 2).toFixed(1) + '" y="' + y0.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(0.8, hh).toFixed(1) + '" rx="' + (bw > 10 ? 2.5 : 0.8) + '" style="fill:' + col + ';stroke:var(--card)" stroke-width="' + (n > 30 ? 0 : 1.5) + '"/>';
      });
      if (o.tot) b += '<circle cx="' + X(i).toFixed(1) + '" cy="' + Y(o.tot[i]).toFixed(1) + '" r="4" style="fill:var(--ink);stroke:var(--card)" stroke-width="2"/>';
      g += b + '</g>';
      if (i % every === 0) g += '<text x="' + X(i).toFixed(1) + '" y="' + (H - 5) + '" text-anchor="middle">' + (o.xlab ? o.xlab(i) : o.labels[i]) + '</text>';
    }
    el.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.label || '') + '">' + g + '<rect x="' + pl0 + '" y="0" width="' + iw + '" height="' + H + '" fill="transparent"/></svg><div class="tip"></div>';
    hover(el, W, H, function (px) { var k = Math.floor((px - pl0) / band); return k >= 0 && k < n ? k : null; }, function (k, svg) {
      svg.querySelectorAll('.bc').forEach(function (gg) { gg.classList.toggle('dim', +gg.dataset.i !== k); });
      return { x: X(k), html: o.tip(k) };
    }, function (svg) { svg.querySelectorAll('.bc').forEach(function (gg) { gg.classList.remove('dim'); }); });
  }
  var divCol = function (v, max) { var f = Math.min(1, Math.abs(v) / (max || 1)); return 'color-mix(in srgb,' + (v >= 0 ? 'var(--div-pos)' : 'var(--div-neg)') + ' ' + Math.round(12 + 88 * Math.sqrt(f)) + '%,var(--div-mid))'; };
  function heatChart(el, o) {
    var W = Math.max(260, Math.round(el.clientWidth)), pl0 = 42, pt = 18, cw = (W - pl0) / 12, ch = Math.max(16, Math.min(24, cw * 0.55)), nr = o.rows.length, H = pt + nr * ch + 2, g = '';
    'JFMAMJJASOND'.split('').forEach(function (c, k) { g += '<text x="' + (pl0 + cw * (k + 0.5)).toFixed(1) + '" y="11" text-anchor="middle">' + c + '</text>'; });
    o.rows.forEach(function (y, r) {
      g += '<text x="' + (pl0 - 8) + '" y="' + (pt + ch * (r + 0.5)).toFixed(1) + '" dy=".32em" text-anchor="end">' + y + '</text>';
      for (var c = 0; c < 12; c++) {
        var v = o.val(r, c), x = pl0 + c * cw + 1.5, yy = pt + r * ch + 1.5;
        g += v === v ? '<rect x="' + x.toFixed(1) + '" y="' + yy.toFixed(1) + '" width="' + (cw - 3).toFixed(1) + '" height="' + (ch - 3).toFixed(1) + '" rx="3" style="fill:' + divCol(v, o.max) + '"/>'
          : '<rect x="' + x.toFixed(1) + '" y="' + yy.toFixed(1) + '" width="' + (cw - 3).toFixed(1) + '" height="' + (ch - 3).toFixed(1) + '" rx="3" fill="none" style="stroke:var(--line)"/>';
      }
    });
    el.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.label || '') + '">' + g + '<rect class="hc" x="0" y="0" style="display:none;stroke:var(--ink)" width="' + (cw - 1).toFixed(1) + '" height="' + (ch - 1).toFixed(1) + '" rx="4" fill="none" stroke-width="2"/></svg><div class="tip"></div>';
    hover(el, W, H, function (px, py) {
      var c = Math.floor((px - pl0) / cw), r = Math.floor((py - pt) / ch);
      return c >= 0 && c < 12 && r >= 0 && r < nr && o.val(r, c) === o.val(r, c) ? r * 12 + c : null;
    }, function (k, svg) {
      var r = Math.floor(k / 12), c = k % 12, hc = svg.querySelector('.hc');
      hc.setAttribute('x', (pl0 + c * cw + 1).toFixed(1)); hc.setAttribute('y', (pt + r * ch + 1).toFixed(1)); hc.style.display = '';
      return { x: pl0 + cw * (c + 0.5), y: pt + r * ch, html: o.tip(r, c) };
    }, function (svg) { svg.querySelector('.hc').style.display = 'none'; });
  }
  var tipRow = function (col, name, val) { return '<div class="tr2"><i style="background:' + col + '"></i>' + name + '<span>' + val + '</span></div>'; };
  var legend = function (items) { return '<div class="legend">' + items.map(function (x) { return '<span><i class="' + (x[2] || '') + '" style="' + (x[2] === 'dash' ? 'border-color:' : 'background:') + x[0] + '"></i>' + x[1] + '</span>'; }).join('') + '</div>'; };
  var median = function (a) { var b = a.slice().sort(function (x, y) { return x - y; }), k = b.length; return k ? (k % 2 ? b[(k - 1) / 2] : (b[k / 2 - 1] + b[k / 2]) / 2) : 0; };
  var quant = function (a, q) { var b = a.slice().sort(function (x, y) { return x - y; }); return b.length ? b[Math.min(b.length - 1, Math.floor(q * b.length))] : 0; };
  var segBtns = function (el, items, cur, attr) { $(el).innerHTML = items.map(function (x) { return '<button type="button" ' + attr + '="' + x[0] + '" aria-pressed="' + (String(cur) === String(x[0])) + '">' + x[1] + '</button>'; }).join(''); };

  /* ---- Bilan : comptes achetés toutes les 2 semaines depuis 2010, gardés 4 ans (grand format contre Triade actuelle) ---- */
  var SETS = { 'new': 'Envergure', old: 'Triade actuelle' };
  var LAB = {                                                          // labo (5.04 et contre-épreuve) : médiane / 10e centile sur 4 ans, comptes perdus ; 2012–2022 sur les barres MT5 FundedNext
    '1S': { rows: [['1995–2001', [7791, 3998, 5.60], [6728, 1446, 1.53]], ['2002–2008', [9277, 6867, 4.01], [6333, 3258, 0.93]], ['2012–2016', [10766, 6285, 3.79], [5895, 3636, 2.16]], ['2017–2022', [6473, 4433, 4.94], [3060, 1441, 1.97]]] },
    '2S': { rows: [['1995–2001', [9250, 3217, 1.14], [5564, 520, 0.33]], ['2002–2008', [11145, 6834, 0.91], [6621, 3634, 0.11]], ['2012–2016', [11145, 6800, 1.54], [4790, 2087, 0.46]], ['2017–2022', [6973, 4358, 2.18], [2402, 779, 0.94]]] }
  };
  function accJob(fmt) {
    var key = fmt + '|' + cfg.size + '|' + cfg.swap + '|' + JSON.stringify(cfg.ct);
    if (S.accs[key]) return S.accs[key];
    var days = S.D.days, n = days.length, s0 = days.findIndex(function (d) { return d >= Date.UTC(2010, 2, 1) / DAY; }), starts = [];
    for (var s = s0, e = s0; s < n; s += 10) { while (e < n && days[e] < days[s] + 1461) e++; if (e >= n) break; starts.push([s, e - 1]); }
    var job = S.accs[key] = { key: key, fmt: fmt, starts: starts, i: 0, list: { 'new': [], old: [] }, done: false };
    var runs = { 'new': { ch: offRun(volOf(fmt, 'new', 'ch')), f: offRun(volOf(fmt, 'new', 'f')) }, old: { ch: offRun(volOf(fmt, 'old', 'ch')), f: offRun(volOf(fmt, 'old', 'f')) } };
    var f = priceOf(fmt, cfg.size, cfg.swap), lotf = lotfFor(runs['new'].ch, cfg.size);
    var hzs = [182, 365, 730, 1096];
    var step = function () {
      var t0 = Date.now();
      while (job.i < starts.length && Date.now() - t0 < 40) {
        var st = starts[job.i++];
        ['new', 'old'].forEach(function (set) {
          var x = AC.play(S.D, runs[set], { fmt: fmt, size: cfg.size, fee: f, s0: st[0], e0: st[1], chain: true, lotf: lotf });
          var fund = x.ev.filter(function (e) { return e.type === 'reussite' && e.next === 'f'; })[0], fp = x.ev.filter(function (e) { return e.type === 'paiement'; })[0];
          var hz = hzs.map(function (h) { var j = st[0]; while (j < st[1] && days[j + 1] < days[st[0]] + h) j++; return x.cash[j - st[0]]; });
          job.list[set].push({ s: st[0], net: x.net, burnt: x.burnt, fund: fund ? (days[fund.t] - days[st[0]]) / 30.44 : null, fp: fp ? (days[fp.t] - days[st[0]]) / 30.44 : null, hz: hz, npay: x.npay });
        });
      }
      if (job.i < starts.length) { job.timer = setTimeout(step, 0); if (S.view === 'bilan') { var pg = $('b-prog'); if (pg) pg.style.width = (job.i / starts.length * 100).toFixed(0) + '%'; } }
      else { job.done = true; if (S.view === 'bilan') renderBilan(); }
    };
    job.timer = setTimeout(step, 30);
    return job;
  }
  function statsOf(L) {
    var nets = L.map(function (x) { return x.net; }), fps = L.map(function (x) { return x.fp === null ? 99 : x.fp; }), fu = L.filter(function (x) { return x.fund !== null; });
    return { med: median(nets), p10: quant(nets, 0.1), lose: nets.filter(function (v) { return v < 0; }).length / Math.max(1, nets.length), burnt: L.reduce(function (s, x) { return s + x.burnt; }, 0) / Math.max(1, L.length),
      fund: median(fu.map(function (x) { return x.fund; })), fp: median(fps), n: L.length };
  }
  function renderBilan() {
    var fmt = S.bfmt || cfg.fmt, F = AC.FORMATS[fmt], days = S.D.days;
    segBtns('b-fmt', [['1S', 'Stellar 1-Step'], ['2S', 'Stellar 2-Step']], fmt, 'data-bfmt');
    var job = accJob(fmt), vN = F.vol, txt = fmt === '1S' ? '12,5 % en challenge, 10 % en compte financé' : '15 % en challenge, 10 % en compte financé';
    if (!job.done) {
      $('b-hero').innerHTML = '<div class="card-head"><h3>La trouvaille · ' + F.name + ' ' + nf(cfg.size) + ' $</h3></div><div class="big">Calcul des comptes…</div><p>' + job.starts.length + ' achats de challenge depuis 2010, chacun suivi 4 ans, aux deux tailles. Quelques secondes.</p>' +
        '<div class="gauge" style="margin-top:16px;background:var(--hero-2)"><i id="b-prog" style="width:' + (job.i / Math.max(1, job.starts.length) * 100).toFixed(0) + '%"></i></div>';
      $('b-acc').innerHTML = ''; $('b-fid').innerHTML = '';
    } else {
      var A = statsOf(job.list['new']), B = statsOf(job.list.old), gain = A.med - B.med;
      var row = function (lab, a, b) { return '<div><dt>' + lab + '</dt><dd>' + a + '</dd></div>'; };
      var col = function (cls, name, cvar, s) {
        return '<div class="' + cls + '"><span class="nm"><i style="background:' + cvar + '"></i>' + name + '</span><dl>' +
          row('Médiane sur 4 ans', sUsd(s.med)) + row('10 % les moins bons', sUsd(s.p10) + ' ou moins') + row('Achats perdants', Math.round(s.lose * 100) + ' %') +
          row('Comptes perdus en 4 ans', nf(s.burnt, 1)) + row('Compte financé après', nf(s.fund, 1) + ' mois') + row('Premier retrait après', (s.fp >= 98 ? 'plus de 4 ans' : nf(s.fp, 0) + ' mois')) + '</dl></div>';
      };
      $('b-hero').innerHTML = '<div class="card-head"><h3>La trouvaille · ' + F.name + ' ' + nf(cfg.size) + ' $</h3><span class="small">' + job.starts.length + ' achats de 2010 à ' + yearOf(days[job.starts[job.starts.length - 1][0]]) + ', 4 ans chacun</span></div>' +
        '<div class="count">' + sUsd(gain) + '<small>de plus en médiane sur 4 ans</small></div>' +
        '<p>Mêmes 18 marchés, mêmes signaux, même risque aux stops (2,9 % du compte au plus). Seule la taille change : volatilité visée de ' + txt + ', au lieu de 10 % et 6 % pour Triade actuelle. Les positions sont plus grosses et les stops plus serrés, pour la même perte si tout touche son stop. Chez FundedNext, une perte s\'arrête au prix du challenge et un gain se retire à chaque fin de cycle : un moteur gagnant plus ample rapporte plus, au prix de plus de comptes perdus.</p>' +
        '<div class="vs">' + col('new', 'Envergure', 'var(--s-new)', A) + col('old', 'Triade actuelle', 'var(--s-old)', B) + '</div>';
      // courbe par date d'achat
      var Ln = job.list['new'], Lo = job.list.old, xd = Ln.map(function (x) { return days[x.s]; });
      var patience = function (L) { var H = [0, 1, 2, 3].map(function (j) { var v = L.map(function (x) { return x.hz[j]; }); return { m: median(v), p: v.filter(function (y) { return y < 0; }).length / Math.max(1, v.length) }; }); return H; };
      var Pn = patience(Ln), Po = patience(Lo), HL = ['6 mois', '1 an', '2 ans', '3 ans'];
      $('b-acc').innerHTML = '<div class="card-head"><h2>Résultat sur 4 ans selon la date d\'achat</h2><span class="small">retraits reçus − challenges payés, gain restant compris</span></div><div class="chart" id="b-ac"></div>' +
        legend([['var(--s-new)', 'Envergure', 'ln2'], ['var(--s-old)', 'Triade actuelle', 'ln2']]) +
        '<p class="sublab">Combien de temps avant d\'être remboursé</p><table class="ptable pat"><thead><tr><th>Après l\'achat</th><th class="r">Envergure</th><th class="r">Triade actuelle</th></tr></thead><tbody>' +
        HL.map(function (h, k) { var c = function (x) { return '<td class="r"><b class="' + (x.m >= 0 ? 'pos' : 'neg') + '">' + sUsd(x.m) + '</b><small>' + Math.round(x.p * 100) + ' % encore en perte</small></td>'; }; return '<tr><td>' + h + '</td>' + c(Pn[k]) + c(Po[k]) + '</tr>'; }).join('') + '</tbody></table>' +
        '<p class="muted">Montant : retraits reçus moins challenges payés à cette date, achat médian. Une première année sans retrait arrive souvent : le moteur perd par petites touches quand les marchés font du sur-place et gagne quand des tendances s\'installent.</p>';
      plot($('b-ac'), function (el) {
        lineChart(el, { x: xd, ys: [{ v: Lo.map(function (x) { return x.net; }), col: 'var(--s-old)', w: 1.6 }, { v: Ln.map(function (x) { return x.net; }), col: 'var(--s-new)', w: 2.2 }], h: 240, zero: true, label: 'Résultat net sur 4 ans selon la date d\'achat',
          tip: function (i) { return '<b>Acheté le ' + fullDay(xd[i]) + '</b>' + tipRow('var(--s-new)', 'Envergure', sUsd(Ln[i].net) + ' · ' + pl(Ln[i].burnt, 'compte perdu', 'comptes perdus')) + tipRow('var(--s-old)', 'Triade actuelle', sUsd(Lo[i].net) + ' · ' + pl(Lo[i].burnt, 'compte perdu', 'comptes perdus')); } });
      });
      // fiabilité : labo (vrais prix MT5) contre appli (cours Yahoo)
      var inR = function (L, a, b) { return L.filter(function (x) { var y = yearOf(days[x.s]); return y >= a && y <= b; }); };
      var cell = function (v) { return v ? sUsd(v[0]) + ' / ' + sUsd(v[1]) + (v[2] !== undefined ? '<br><span class="small">' + nf(v[2], 1) + ' perdus</span>' : '') : '—'; };
      var appC = function (L, a, b) { var x = inR(L, a, b); if (!x.length) return '—'; var s = statsOf(x); return sUsd(s.med) + ' / ' + sUsd(s.p10) + '<br><span class="small">' + nf(s.burnt, 1) + ' perdus</span>'; };
      $('b-fid').innerHTML = '<div class="card-head"><h2>Ce que le labo a vérifié</h2><span class="small">médiane / 10 % les moins bons, sur 4 ans, compte de 50 000 $</span></div><div class="fid">' +
        '<p style="margin:0">Le labo a choisi la taille sur les achats 2012–2022 (lab 5.04), puis l\'a confirmée sur 1995–2008, une période jamais utilisée pour la choisir. De 2012 à 2022, il exécute les ordres sur les vrais prix MT5 de FundedNext (trous de cours et écarts compris) ; l\'appli, elle, n\'a que les cours Yahoo.</p>' +
        '<div class="scroll"><table><thead><tr><th>Achats</th><th>Envergure · labo</th><th>Triade actuelle · labo</th><th>Envergure · appli</th><th>Triade actuelle · appli</th></tr></thead><tbody>' +
        LAB[fmt].rows.map(function (r) { var y = r[0].split('–').map(Number); return '<tr><td>' + r[0] + '</td><td>' + cell(r[1]) + '</td><td>' + cell(r[2]) + '</td><td>' + appC(Ln, y[0], y[1]) + '</td><td>' + appC(Lo, y[0], y[1]) + '</td></tr>'; }).join('') +
        '</tbody></table></div><p class="muted">Pour ton budget, garde les chiffres du labo : ' + (fmt === '1S' ? '4 à 5,5' : '1 à 2') + ' comptes perdus en 4 ans avec Envergure (' + (fmt === '1S' ? '1 à 2' : '0,1 à 1') + ' avec Triade actuelle), deux fois plus de stops (' + (fmt === '1S' ? '≈ 215' : '≈ 236') + ' par an sur 18 marchés, contre ≈ 113), et jusqu\'à ' + (fmt === '1S' ? '1 770' : '1 650') + ' $ sortis de ta poche avant les premiers retraits dans le pire cas (' + (fmt === '1S' ? '1 090' : '990') + ' $ pour les 10 % les moins bons). Un glissement de 2 écarts à chaque stop ne change pas le classement. Ce sont des simulations du passé, pas une promesse.</p></div>';
    }
    renderEngine();
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-bfmt]'), b = e.target.closest('[data-bper]'), c = e.target.closest('[data-bset]'), m = e.target.closest('[data-tmore]');
    if (a) { S.bfmt = a.dataset.bfmt; store.set('bfmt', S.bfmt); S.tmax = 40; renderBilan(); }
    else if (b) { S.bper = b.dataset.bper; store.set('bper', S.bper); S.tmax = 40; renderEngine(); }
    else if (c) { S.bset = c.dataset.bset; store.set('bset', S.bset); S.tmax = 40; renderEngine(); }
    else if (m) { S.tmax += 40; renderEngine(); }
  });

  /* ---- Bilan : le moteur jour après jour (un compte gardé sans fin, sans limite de perte ni changement d'étape) ---- */
  function engineAcc(fmt, set, per) {
    var days = S.D.days, t1 = days.length - 1, i0;
    if (per === 'all' || per === '2020') { var y0 = per === 'all' ? 2010 : 2020; i0 = days.findIndex(function (d) { return yearOf(d) >= y0 && d >= Date.UTC(y0, 1, 1) / DAY; }); }
    else { var cut = days[t1] - 365 * +per; i0 = days.findIndex(function (d) { return d >= cut; }); }
    var key = [fmt, set, per, cfg.size, JSON.stringify(cfg.ct), S.loadedAt].join('|');
    if (S.eng && S.eng.key === key) return S.eng;
    var run = offRun(volOf(fmt, 'new', set));
    var lf = lotfFor(run, cfg.size);
    var A = AC.play(S.D, set === 'f' ? { f: run } : { ch: run }, { fmt: fmt, size: cfg.size, fee: 0, s0: i0, e0: t1, chain: false, stage: set === 'f' ? 'f' : AC.FORMATS[fmt].stages[0], lotf: lf, rec: true });
    A.run = run; A.size = cfg.size; A.i0 = i0; A.key = key; A.lotf = lf;
    return (S.eng = A);
  }
  function renderEngine() {
    var fmt = S.bfmt || cfg.fmt, F = AC.FORMATS[fmt], set = S.bset === 'ch' ? 'ch' : 'f', per = S.bper || '2020', days = S.D.days, size = cfg.size;
    segBtns('b-set', [['f', 'Taille compte financé · ' + nf(F.vol.f * 100, 0) + ' %'], ['ch', 'Taille challenge · ' + nf(F.vol.ch * 100, 1).replace(',0', '') + ' %']], set, 'data-bset');
    segBtns('b-per', [['all', 'Depuis 2010'], ['2020', 'Depuis 2020'], ['5', '5 ans'], ['1', '12 mois']], per, 'data-bper');
    var A = engineAcc(fmt, set, per), R = A.rec, i0 = A.i0, t1 = days.length - 1, xd = days.slice(i0, t1 + 1), n = xd.length;
    var eq = [], dd = [], pk = 0, mdd = 0, mddT = i0, worst = 0, worstT = i0, nLim = 0, base = R.CUM[i0];
    for (var t = i0; t <= t1; t++) {
      var v = R.CUM[t] - base; eq.push(v); pk = Math.max(pk, v); dd.push(v - pk);
      if (v - pk < mdd) { mdd = v - pk; mddT = t; }
      if (t > i0) { if (R.DLOSS[t] < worst) { worst = R.DLOSS[t]; worstT = t; } if (R.DLOSS[t] <= -F.dl * size) nLim++; }
    }
    var gain = eq[n - 1], yrs = n / 252, tr = tradesOf(A, i0, t1), closed = tr.filter(function (x) { return x.t1 !== null; });
    var wins = closed.filter(function (x) { return x.pnl > 0; }), loss = closed.filter(function (x) { return x.pnl <= 0; });
    var avgR = function (a) { return a.length ? a.reduce(function (s, x) { return s + rOf(x); }, 0) / a.length : 0; };
    var setTxt = set === 'f' ? 'taille du compte financé, positions fermées à chaque fin de cycle FundedNext (' + (fmt === '1S' ? '5' : '15 puis 10') + ' jours de bourse) et rachetées le soir suivant' : 'taille du challenge, positions gardées';
    $('b-curve').innerHTML = '<div class="card-head"><h2>Gain cumulé</h2><span class="small">' + usd(size) + ', ' + setTxt + ', depuis le ' + fullDay(days[i0]) + '</span></div>' +
      '<div class="kpis">' +
      '<div><span>Gain</span><b class="' + (gain >= 0 ? 'pos' : 'neg') + '">' + sUsd(gain) + '</b><small>' + sUsd(gain / Math.max(yrs, 1 / 12)) + ' par an</small></div>' +
      '<div><span>Pire recul</span><b class="neg">' + usd(mdd) + '</b><small>' + upct(-mdd / size, 1) + ' · ' + shortDay(days[mddT]) + ' ' + yearOf(days[mddT]) + '</small></div>' +
      '<div><span>Trades fermés</span><b>' + closed.length + '</b><small>' + (closed.length ? Math.round(wins.length / closed.length * 100) : 0) + ' % gagnants</small></div>' +
      '<div><span>Pire journée</span><b class="neg">' + usd(worst) + '</b><small>' + fullDay(days[worstT]) + ', depuis le solde du matin</small></div>' +
      '<div><span>Jours au-delà de ' + nf(F.dl * 100, 0) + ' %</span><b>' + nLim + '</b><small>limite du jour du ' + F.name.replace('Stellar ', '') + '</small></div></div>' +
      '<div class="chart" id="b-eq" style="margin-top:14px"></div><p class="sublab">Recul depuis le plus haut</p><div class="chart" id="b-dd"></div>' +
      '<p class="muted">Le moteur seul, parti sans position le ' + fullDay(days[i0]) + ', sans les règles du compte (limites de perte, réussite du challenge). Les comptes FundedNext réels, avec ces règles, sont plus haut.</p>';
    var tipEq = function (i) { return '<b>' + fullDay(xd[i]) + '</b><br>Gain cumulé ' + sUsd(eq[i]) + '<br><span class="dimt">Recul ' + (dd[i] < 0 ? usd(dd[i]) + ' (' + upct(-dd[i] / size, 1) + ')' : 'aucun : plus haut') + '</span>'; };
    plot($('b-eq'), function (el) { lineChart(el, { x: xd, ys: [{ v: eq, col: 'var(--s-new)', w: 2, area: 'var(--acc-soft)' }], h: 230, zero: true, tip: tipEq, label: 'Gain cumulé du moteur' }); });
    plot($('b-dd'), function (el) { lineChart(el, { x: xd, ys: [{ v: dd, col: 'var(--crit)', w: 1.5, area: 'var(--crit-bg)' }], h: 110, zero: true, tip: tipEq, label: 'Recul depuis le plus haut' }); });

    // année par année, par famille
    var Y = {}, ys = [];
    for (t = i0 + 1; t <= t1; t++) {
      var y = yearOf(days[t]);
      if (!Y[y]) { Y[y] = { tot: 0, idx: 0, fx: 0, met: 0 }; ys.push(y); }
      for (var j = 0; j < NI; j++) { var vv = R.PN[j][t] - R.PC[j][t]; Y[y][MK[CODES[j]].f] += vv; Y[y].tot += vv; }
    }
    var part = function (y) { return (y === yearOf(days[i0 + 1]) && days[i0 + 1] > Date.UTC(y, 0, 8) / DAY) || (y === yearOf(days[t1]) && days[t1] < Date.UTC(y, 11, 24) / DAY); };
    $('b-years').innerHTML = '<div class="card-head"><h2>Année par année</h2><span class="small">par famille de marchés · point : total</span></div><div class="chart" id="b-yc"></div>' +
      legend(FAMS.map(function (f) { return [FAMC[f], FAM[f]]; }).concat([['var(--ink)', 'total de l\'année', 'dot']])) +
      '<details class="tbl"><summary>Voir le tableau</summary><div class="scroll"><table class="ytab"><thead><tr><th>Année</th>' + FAMS.map(function (f) { return '<th>' + FAM[f] + '</th>'; }).join('') + '<th>Total</th></tr></thead><tbody>' +
      ys.slice().reverse().map(function (y2) { return '<tr><td>' + y2 + (part(y2) ? '*' : '') + '</td>' + FAMS.map(function (f) { return '<td class="' + (Y[y2][f] >= 0 ? 'pos' : 'neg') + '">' + sUsd(Y[y2][f]) + '</td>'; }).join('') + '<td class="' + (Y[y2].tot >= 0 ? 'pos' : 'neg') + '"><b>' + sUsd(Y[y2].tot) + '</b></td></tr>'; }).join('') +
      '</tbody></table></div>' + (ys.some(part) ? '<p class="muted">* année incomplète dans la période.</p>' : '') + '</details>';
    plot($('b-yc'), function (el) {
      barChart(el, { labels: ys, series: FAMS.map(function (f) { return { col: FAMC[f], v: ys.map(function (y2) { return Y[y2][f]; }) }; }), tot: ys.map(function (y2) { return Y[y2].tot; }), h: 250, lw: 36,
        xlab: function (i) { return ys.length > 9 ? '’' + String(ys[i]).slice(2) : ys[i]; },
        tip: function (i) { var y2 = ys[i]; return '<b>' + y2 + (part(y2) ? ' (incomplète)' : '') + '</b>' + FAMS.map(function (f) { return tipRow(FAMC[f], FAM[f], sUsd(Y[y2][f])); }).join('') + '<div class="tr2"><i style="background:transparent;border:2px solid currentColor;border-radius:50%"></i><b>Total</b><span>' + sUsd(Y[y2].tot) + '</span></div>'; },
        label: 'Gain par année et par famille de marchés' });
    });

    // trades en mises
    var Bk = [], lo = -1.5, st = 0.5, nb = 14;
    for (var k = 0; k < nb; k++) Bk.push({ a: lo + k * st, n: 0, s: 0 });
    closed.forEach(function (x) { var Rr = rOf(x), q = Math.max(0, Math.min(nb - 1, Math.floor((Rr - lo) / st))); Bk[q].n++; Bk[q].s += x.pnl; });
    var bl = function (b, q) { var sg = function (v) { return (v > 0 ? '+' : v < 0 ? '−' : '') + nf(Math.abs(v), 1); }; return q === nb - 1 ? sg(b.a) + ' mises et plus' : q === 0 ? sg(b.a + st) + ' mise et moins' : 'de ' + sg(b.a) + ' à ' + sg(b.a + st) + ' mise'; };
    $('b-rdist').innerHTML = '<div class="card-head"><h2>Les trades en mises</h2><span class="small">' + closed.length + ' trades fermés</span></div><div class="chart" id="b-rc"></div>' +
      legend([['var(--div-neg)', 'perdants'], ['var(--div-pos)', 'gagnants']]) +
      '<p class="muted">Mise : perte si le stop de départ est touché. ' + (loss.length ? Math.round(loss.length / Math.max(1, closed.length) * 100) + ' % des trades perdent, en moyenne ' + nf(-avgR(loss), 1) + ' mise' : '') + (wins.length ? ' ; les gagnants rapportent en moyenne ' + nf(avgR(wins), 1) + ' mise' + (avgR(wins) >= 2 ? 's' : '') + '.' : '.') + ' Beaucoup de trades sont coupés par une fin de cycle ou une révision avant d\'atteindre le stop.</p>';
    plot($('b-rc'), function (el) {
      barChart(el, { labels: Bk.map(function (b) { return b.a; }), series: [{ col: function (i) { return Bk[i].a < 0 ? 'var(--div-neg)' : 'var(--div-pos)'; }, v: Bk.map(function (b) { return b.n; }) }], h: 230, pl: 38, lw: 30,
        yfmt: function (v2) { return nf(v2, 0); }, xlab: function (i) { var a = Bk[i].a; return a === Math.round(a) ? (a > 0 ? '+' : a < 0 ? '−' : '') + nf(Math.abs(a), 0) : ''; },
        tip: function (i) { var b = Bk[i]; return '<b>' + bl(b, i) + '</b><br>' + pl(b.n, 'trade') + ' · ' + sUsd(b.s); }, label: 'Répartition des trades selon leur résultat en mises' });
    });

    // mois par mois
    var Mo = {}, yrsM = [], mx = 0;
    for (t = i0 + 1; t <= t1; t++) { var d0 = new Date(days[t] * DAY), kk = d0.getUTCFullYear() * 12 + d0.getUTCMonth(); Mo[kk] = (Mo[kk] || 0) + R.CUM[t] - R.CUM[t - 1]; }
    Object.keys(Mo).forEach(function (k2) { var y3 = Math.floor(k2 / 12); if (yrsM.indexOf(y3) < 0) yrsM.push(y3); mx = Math.max(mx, Math.abs(Mo[k2])); });
    yrsM.sort(function (a, b) { return b - a; });
    var mv = Object.keys(Mo).map(function (k2) { return Mo[k2]; }), mpos = mv.filter(function (x) { return x > 0; }).length;
    $('b-heat').innerHTML = '<div class="card-head"><h2>Mois par mois</h2><span class="small">' + mpos + ' mois gagnants sur ' + mv.length + ' (' + Math.round(mpos / Math.max(1, mv.length) * 100) + ' %)</span></div><div class="chart" id="b-hm"></div>' +
      '<div class="legend"><span><i style="background:var(--div-neg)"></i>perte</span><span><i style="background:var(--div-mid);outline:1px solid var(--line-2)"></i>proche de 0</span><span><i style="background:var(--div-pos)"></i>gain</span><span class="small">plus la couleur est franche, plus le mois est fort (jusqu\'à ' + usd(mx) + ')</span></div>';
    plot($('b-hm'), function (el) {
      heatChart(el, { rows: yrsM, max: mx, val: function (r, c) { var v2 = Mo[yrsM[r] * 12 + c]; return v2 === undefined ? NaN : v2; },
        tip: function (r, c) { var v2 = Mo[yrsM[r] * 12 + c]; return '<b>' + MOIS_L[c] + ' ' + yrsM[r] + '</b><br>' + sUsd(v2) + ' (' + sPct(v2 / size, 1) + ')'; }, label: 'Gain mois par mois' });
    });

    // par marché
    var gM = {}; ORDER.forEach(function (c) { gM[c] = 0; });
    for (t = i0 + 1; t <= t1; t++) for (j = 0; j < NI; j++) gM[CODES[j]] += R.PN[j][t] - R.PC[j][t];
    var rowsM = ORDER.map(function (code) {
      var a = closed.filter(function (x) { return x.code === code; }), w = a.filter(function (x) { return x.pnl > 0; }).length, g = gM[code];
      var best = a.reduce(function (mm, x) { return x.pnl > mm ? x.pnl : mm; }, 0), du = a.length ? a.reduce(function (s, x) { return s + x.t1 - x.t0; }, 0) / a.length : 0;
      return '<tr><td><span class="fdot f-' + MK[code].f + '" style="margin-right:8px"></span>' + esc(MK[code].n) + ' <span class="sym">' + MK[code].mt + '</span></td><td class="r">' + a.length + '</td><td class="r">' + (a.length ? Math.round(w / a.length * 100) : 0) + ' %</td><td class="r ' + (g >= 0 ? 'pos' : 'neg') + '"><b>' + sUsd(g) + '</b></td><td class="r">' + sUsd(best) + '</td><td class="r">' + nf(du, 0) + ' séances</td></tr>';
    }).join('');
    $('b-mkts').innerHTML = '<div class="card-head"><h2>Par marché</h2><span class="small">depuis le ' + fullDay(days[i0]) + '</span></div><div class="scroll"><table class="ptable"><thead><tr><th>Marché</th><th class="r">Trades</th><th class="r">Gagnants</th><th class="r">Gain</th><th class="r">Meilleur trade</th><th class="r">Durée moyenne</th></tr></thead><tbody>' + rowsM + '</tbody></table></div>' +
      '<p class="muted">Gain : résultat du marché sur la période, frais compris, trades en cours compris. Triade ne choisit pas de favori : chaque marché pèse selon sa volatilité, et la diversification fait le travail.</p>';

    // trades
    var mxT = S.tmax;
    $('b-trades').innerHTML = '<div class="card-head"><h2>Les trades</h2><span class="small">' + tr.length + ' trades depuis le ' + fullDay(days[i0]) + ', du plus récent au plus ancien</span></div>' +
      (tr.length ? '<div class="trs">' + tr.slice(0, mxT).map(function (x) { return tradeRow(x); }).join('') + '</div>' + (tr.length > mxT ? '<button type="button" class="more-btn" data-tmore>Afficher ' + Math.min(40, tr.length - mxT) + ' trades de plus (' + (tr.length - mxT) + ' restants)</button>' : '')
        : '<div class="empty">Aucun trade sur la période.</div>');
  }
  var WHY = { stop: 'stop touché', cycle: 'fin de cycle', flip: 'retournée', fin: 'fermée par le moteur', reussite: 'étape réussie', crame: 'compte perdu' };
  function tradeRow(x, tag) {
    var days = S.D.days, Rr = rOf(x), d0 = days[x.t0], d1 = x.t1 === null ? null : days[x.t1];
    return '<div class="trd"><span class="fdot f-' + MK[x.code].f + '"></span><div><b>' + esc(MK[x.code].n) + '</b> <span class="side ' + (x.side > 0 ? 'l' : 's') + '" style="font-size:10.5px;font-weight:700;padding:1px 6px;border-radius:4px">' + (x.side > 0 ? 'achat' : 'vente') + '</span>' + (tag ? ' <span class="sym">' + tag + '</span>' : '') +
      '<span class="d">' + shortDay(d0) + ' ' + yearOf(d0) + ' → ' + (d1 === null ? 'en cours' : shortDay(d1) + (yearOf(d1) !== yearOf(d0) ? ' ' + yearOf(d1) : '')) +
      (x.t1 !== null ? ' · ' + pl(x.t1 - x.t0, 'séance') : '') + (WHY[x.why] ? ' · ' + WHY[x.why] : '') + '</span></div>' +
      '<div class="v ' + (x.pnl >= 0 ? 'pos' : 'neg') + '">' + sUsd(x.pnl) + '<small>' + (Rr >= 0 ? '+' : '−') + nf(Math.abs(Rr), 1) + ' mise' + (Math.abs(Rr) >= 2 ? 's' : '') + '</small></div></div>';
  }

  /* ---- Simuler : un challenge acheté à une date, enchaîné comme au labo ---- */
  function simuSetup() {
    if (S.simuReady) return;
    S.simuReady = true;
    var days = S.D.days, n = days.length, firstI = days.findIndex(function (d) { return d >= Date.UTC(2010, 2, 1) / DAY; });
    ['m-start', 'm-end'].forEach(function (id) { $(id).min = ds(days[firstI]); $(id).max = ds(days[n - 1]); });
    $('m-presets').innerHTML = '<span>Acheté il y a</span>' + [1, 2, 3, 5, 10].map(function (y) { return '<button type="button" data-mago="' + y + '">' + pl(y, 'an') + '</button>'; }).join('') +
      '<button type="button" data-mago="2020">janv. 2020</button><button type="button" data-mago="2022">janv. 2022</button>';
    ['m-fmt', 'm-size', 'm-set', 'm-start', 'm-end', 'm-swap'].forEach(function (id) {
      $(id).addEventListener('change', function () {
        var M = S.sim;
        M.fmt = $('m-fmt').value; M.size = +$('m-size').value; M.set = $('m-set').value; M.start = $('m-start').value || M.start; M.end = $('m-end').value; M.swap = $('m-swap').checked;
        if (M.end === ds(S.D.days[S.D.days.length - 1])) M.end = '';
        store.set('simu', M); S.smax = 40; renderSimu();
      });
    });
    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-mago]'), m = e.target.closest('[data-smore]');
      if (b) {
        var v = +b.dataset.mago, last = S.D.days[S.D.days.length - 1], d = new Date(last * DAY);
        S.sim.start = v > 1000 ? v + '-01-02' : (d.getUTCFullYear() - v) + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
        S.sim.end = ''; store.set('simu', S.sim); S.smax = 40; renderSimu();
      } else if (m) { S.smax += 40; renderSimu(); }
    });
  }
  function renderSimu() {
    simuSetup();
    var M = S.sim || (S.sim = store.get('simu', null) || { fmt: cfg.fmt, size: cfg.size, swap: cfg.swap, set: 'new', start: '2020-01-02', end: '' });
    if (!AC.FORMATS[M.fmt]) M.fmt = '1S';
    var F = AC.FORMATS[M.fmt];
    if (!F.price[M.size]) M.size = 50000;
    if (M.set !== 'old') M.set = 'new';
    $('m-size').innerHTML = Object.keys(F.price).map(function (k) { return '<option value="' + k + '">' + nf(+k) + ' $ (' + usd(priceOf(M.fmt, +k, M.swap), 2) + ')</option>'; }).join('');
    var days = S.D.days, n = days.length, firstI = days.findIndex(function (d) { return d >= Date.UTC(2010, 2, 1) / DAY; });
    $('m-fmt').value = M.fmt; $('m-size').value = String(M.size); $('m-set').value = M.set; $('m-start').value = M.start; $('m-end').value = M.end || ds(days[n - 1]); $('m-swap').checked = !!M.swap;
    var i0 = Math.max(firstI, days.findIndex(function (d) { return d >= dn(M.start); })), i1 = n - 1;
    if (M.end) { var k = n - 1; while (k > 0 && days[k] > dn(M.end)) k--; i1 = k; }
    var ids = ['m-curve', 'm-cash', 'm-stats', 'm-years', 'm-journey', 'm-trades'];
    if (i0 < 0 || i1 - i0 < 5) {
      $('m-hero').innerHTML = '<div class="big">Période trop courte</div><p>Choisis une fin au moins une semaine après l\'achat du challenge.</p>';
      ids.forEach(function (id) { $(id).innerHTML = ''; $(id).hidden = true; });
      return;
    }
    ids.forEach(function (id) { $(id).hidden = false; });
    var size = M.size, price = priceOf(M.fmt, size, M.swap);
    var runs = { ch: offRun(volOf(M.fmt, M.set, 'ch')), f: offRun(volOf(M.fmt, M.set, 'f')) };
    var lfs = lotfFor(runs.ch, size);
    var sim = AC.play(S.D, runs, { fmt: M.fmt, size: size, fee: price, s0: i0, e0: i1, chain: true, lotf: lfs, rec: true });
    sim.run = runs.ch; sim.size = size; sim.lotf = lfs;
    var R = sim.rec, ev = sim.ev, len = i1 - i0 + 1, months = len / 21, xd = days.slice(i0, i1 + 1);
    var buys = ev.filter(function (e) { return e.type === 'achat'; }), pays = ev.filter(function (e) { return e.type === 'paiement'; }), oks = ev.filter(function (e) { return e.type === 'reussite'; });
    var funded = oks.filter(function (e) { return e.next === 'f'; }), burns = ev.filter(function (e) { return e.type === 'crame'; });
    var kos = burns.filter(function (e) { return e.stage !== 'f'; }).length, fburn = burns.length - kos, fin = sim.net, cash = Array.prototype.slice.call(sim.cash);
    var be = -1; for (var q = 0; q < cash.length; q++) if (cash[q] + (q === cash.length - 1 ? sim.rest : 0) >= 0) { be = q; break; }
    var acc = sim.account, state = acc.stage !== 'f' ? STAGES[acc.stage].toLowerCase() + ' en cours, solde ' + usd(acc.eq) : 'compte financé, solde ' + usd(acc.eq) + ' après le dernier retrait';
    var setName = M.set === 'new' ? 'Envergure' : 'Triade actuelle';
    $('m-hero').innerHTML = '<div class="card-head"><h3>' + F.name + ' ' + nf(size) + ' $ · ' + setName + '</h3><span class="small">du ' + fullDay(days[i0]) + ' au ' + fullDay(days[i1]) + '</span></div>' +
      '<div class="count">' + sUsd(fin) + '<small>net : retraits reçus − challenges payés' + (sim.rest > 0 ? ', gain restant compris' : '') + '</small></div>' +
      '<p>' + pl(buys.length, 'challenge') + ' acheté' + (buys.length > 1 ? 's' : '') + ' à ' + usd(price, 2) + ' (' + usd(sim.fees) + ') : ' + pl(funded.length, 'compte financé', 'comptes financés') + ' obtenu' + (funded.length > 1 ? 's' : '') + ', ' + kos + ' challenge' + (kos > 1 ? 's' : '') + ' raté' + (kos > 1 ? 's' : '') +
      (fburn ? ', ' + pl(fburn, 'compte financé perdu', 'comptes financés perdus') : '') + '. ' + pl(pays.length, 'retrait') + ' pour ' + usd(sim.paid) + ' reçus. À la fin : ' + state + '.' + (sim.rest > 0 ? ' Encore ' + usd(sim.rest) + ' à retirer (80 %).' : '') + '</p>' +
      '<div class="kpis"><div><span>Durée</span><b>' + (months >= 24 ? nf(months / 12, 1) + ' ans' : nf(months, 0) + ' mois') + '</b></div>' +
      '<div><span>Rentabilisé</span><b>' + (be >= 0 ? shortDay(xd[be]) + ' ' + yearOf(xd[be]) : 'pas encore') + '</b></div>' +
      '<div><span>Par mois</span><b>' + sUsd(fin / Math.max(1, months)) + '</b></div>' +
      '<div><span>Premier retrait</span><b>' + (pays.length ? shortDay(days[pays[0].t]) + ' ' + yearOf(days[pays[0].t]) : '—') + '</b></div></div>';

    // solde du compte
    var bal = [], ph = [];
    for (q = i0; q <= i1; q++) { bal.push(R.EQ[q]); ph.push(R.ST[q]); }
    var bands = [], a = -1;
    for (q = 0; q <= len; q++) { var inC = q < len && ph[q] !== 'f'; if (inC && a < 0) a = q; if (!inC && a >= 0) { bands.push({ a: Math.max(0, a - 0.5), b: Math.min(len - 1, q - 0.5), fill: 'var(--acc-soft)' }); a = -1; } }
    var evAt = {}; ev.forEach(function (e) { if (e.type !== 'stop' && e.type !== 'cycle') (evAt[e.t - i0] = evAt[e.t - i0] || []).push(e); });
    var marks = [];
    ev.forEach(function (e) {
      var jx = e.t - i0; if (jx < 0 || jx >= len) return;
      if (e.type === 'paiement') marks.push({ i: jx, v: bal[jx] + e.gross, col: 'var(--good)' });
      else if (e.type === 'crame') marks.push({ i: jx, v: e.low, col: 'var(--crit)' });
      else if (e.type === 'reussite') marks.push({ i: jx, v: e.bal, col: 'var(--acc)' });
    });
    var evTxt = function (e) { return e.type === 'paiement' ? 'Retrait n° ' + e.n + ' : ' + sUsd(e.v) : e.type === 'reussite' ? STAGES[e.stage] + ' réussi' + (e.stage === 'ch' ? '' : 'e') : e.type === 'crame' ? (e.stage === 'f' ? 'Compte financé perdu' : 'Challenge raté') : e.type === 'achat' ? 'Nouveau challenge acheté' : ''; };
    var hl = [{ v: (1 - F.ml) * size, col: 'var(--crit)' }].concat(F.stages.filter(function (s) { return s !== 'f'; }).map(function (s) { return { v: (1 + F.tgt[s]) * size, col: 'var(--good)' }; }));
    $('m-curve').innerHTML = '<div class="card-head"><h2>Solde du compte</h2><span class="small">estimé chaque soir ; un compte perdu repart de ' + nf(size) + ' $</span></div><div class="chart" id="m-chart"></div>' +
      legend([['var(--acc-soft)', 'challenge'], ['var(--ink)', 'solde', 'ln2'], ['var(--good)', 'objectif' + (M.fmt === '2S' ? 's +8 % et +5 %' : ' +10 %'), 'dash'], ['var(--crit)', 'perte max ' + nf(F.ml * 100, 0) + ' %', 'dash'], ['var(--good)', 'retrait', 'dot'], ['var(--acc)', 'étape réussie', 'dot'], ['var(--crit)', 'compte perdu', 'dot']]);
    plot($('m-chart'), function (el) {
      lineChart(el, { x: xd, ys: [{ v: bal, col: 'var(--ink)', w: 1.8 }], h: 260, pl: 58, bands: bands, hl: hl, marks: marks, label: 'Solde du compte',
        tip: function (i) { return '<b>' + fullDay(xd[i]) + '</b><br>' + STAGES[ph[i]] + ' · ' + usd(bal[i]) + '<br><span class="dimt">Trading du jour ' + sUsd(R.CUM[i0 + i] - (i ? R.CUM[i0 + i - 1] : R.CUM[i0])) + '</span>' + (evAt[i] ? '<br>' + evAt[i].map(evTxt).filter(Boolean).join('<br>') : ''); } });
    });
    // argent reçu moins dépensé
    var cashT = cash.slice(); cashT[cashT.length - 1] += sim.rest;
    $('m-cash').innerHTML = '<div class="card-head"><h2>Ce que le compte t\'a rapporté</h2><span class="small">retraits − challenges payés, cumulé</span></div><div class="chart" id="m-cashc"></div>' +
      '<p class="muted">' + (be >= 0 ? 'Les challenges achetés sont remboursés par les retraits à partir du ' + fullDay(xd[be]) + ' (' + nf((be + 1) / 21, 0) + ' mois après l\'achat).' : 'Les retraits n\'ont pas encore remboursé les challenges achetés.') + '</p>';
    plot($('m-cashc'), function (el) { lineChart(el, { x: xd, ys: [{ v: cashT, col: 'var(--good)', w: 2, area: 'var(--ok-bg)' }], h: 200, zero: true, label: 'Argent reçu moins dépensé', tip: function (i) { return '<b>' + fullDay(xd[i]) + '</b><br>Net ' + sUsd(cashT[i]); } }); });
    // statistiques
    var durs = []; funded.forEach(function (o) { var b = buys.filter(function (x) { return x.t <= o.t; }).pop(); if (b) durs.push(o.t - b.t); });
    var wl = 0, wlT = i0, fd = 0;
    for (q = i0 + 1; q <= i1; q++) { if (R.DLOSS[q] < wl) { wl = R.DLOSS[q]; wlT = q; } if (R.ST[q] === 'f') fd++; }
    $('m-stats').innerHTML = '<h2>Statistiques</h2><div class="stat4">' +
      '<div><span>Comptes financés</span><b>' + funded.length + ' / ' + buys.length + '</b><small>obtenus / challenges achetés</small></div>' +
      '<div><span>Financé en</span><b>' + (durs.length ? nf(median(durs) / 21, 1) + ' mois' : '—') + '</b><small>médiane après l\'achat</small></div>' +
      '<div><span>Temps financé</span><b>' + nf(fd / 21, 0) + ' mois</b><small>sur ' + nf(months, 0) + '</small></div>' +
      '<div><span>Retraits</span><b>' + pays.length + '</b><small>' + (pays.length ? 'moyen ' + usd(sim.paid / pays.length) : 'aucun') + '</small></div>' +
      '<div><span>Pire journée</span><b class="neg">' + usd(wl) + '</b><small>' + fullDay(days[wlT]) + '</small></div>' +
      '<div><span>Comptes perdus</span><b>' + burns.length + '</b><small>' + kos + ' en challenge, ' + fburn + ' financé' + (fburn > 1 ? 's' : '') + '</small></div></div>';
    // année par année
    var Y = {};
    for (q = i0 + 1; q <= i1; q++) { var yy = yearOf(days[q]); Y[yy] = Y[yy] || { pnl: 0, pay: 0, buy: 0 }; Y[yy].pnl += R.CUM[q] - R.CUM[q - 1]; }
    ev.forEach(function (e) { var y2 = yearOf(days[Math.min(n - 1, e.t)]); Y[y2] = Y[y2] || { pnl: 0, pay: 0, buy: 0 }; if (e.type === 'paiement') Y[y2].pay += e.v; if (e.type === 'achat') Y[y2].buy -= e.v; });
    $('m-years').innerHTML = '<h2>Année par année</h2><div class="scroll"><table class="ytab"><thead><tr><th>Année</th><th>Trading</th><th>Retraits</th><th>Challenges</th><th>Net</th></tr></thead><tbody>' +
      Object.keys(Y).sort().reverse().map(function (y3) { var o = Y[y3], net = o.pay - o.buy; return '<tr><td>' + y3 + '</td><td class="' + (o.pnl >= 0 ? 'pos' : 'neg') + '">' + sUsd(o.pnl) + '</td><td>' + usd(o.pay) + '</td><td>' + (o.buy ? '−' + usd(o.buy) : '0 $') + '</td><td class="' + (net >= 0 ? 'pos' : 'neg') + '"><b>' + sUsd(net) + '</b></td></tr>'; }).join('') +
      '</tbody></table></div><p class="muted">Trading : gains et pertes du moteur sur le compte de l\'année. Les gains d\'un challenge ne se retirent pas ; ceux du compte financé se retirent à 80 % à chaque fin de cycle gagnante.</p>';
    // parcours
    var rev = ev.filter(function (e) { return e.type === 'achat' || e.type === 'reussite' || e.type === 'paiement' || e.type === 'crame'; }).reverse();
    var evRow = function (e) {
      var d = days[Math.min(n - 1, e.t)];
      if (e.type === 'paiement') return '<div class="e pay"><span class="i">' + ico('cash') + '</span><span>Retrait n° ' + e.n + '<small>' + fullDay(d) + ' · 80 % de ' + usd(e.gross) + (e.refund ? ' + challenge remboursé' : '') + '</small></span><span class="a pos">' + sUsd(e.v) + '</span></div>';
      if (e.type === 'achat') return '<div class="e buy"><span class="i">' + ico('cart') + '</span><span>Achat du challenge<small>' + fullDay(d) + '</small></span><span class="a">' + sUsd(e.v) + '</span></div>';
      if (e.type === 'reussite') return '<div class="e ok"><span class="i">' + ico('check') + '</span><span>' + STAGES[e.stage] + ' réussi' + (e.stage === 'ch' ? '' : 'e') + '<small>' + fullDay(d) + ' · en ' + nf(e.days / 21, 1) + ' mois</small></span><span class="a">' + (e.next === 'f' ? 'financé' : 'phase 2') + '</span></div>';
      return '<div class="e burn"><span class="i">' + ico('flame') + '</span><span>' + (e.stage === 'f' ? 'Compte financé perdu' : 'Challenge raté') + '<small>' + fullDay(d) + ' · ' + (e.why === 'jour' ? 'perte du jour au-delà de ' + nf(F.dl * 100, 0) + ' %' : 'solde sous ' + usd((1 - F.ml) * size)) + '</small></span><span class="a neg">0 $</span></div>';
    };
    $('m-journey').innerHTML = '<div class="card-head"><h2>Parcours du compte</h2><span class="small">du plus récent au plus ancien</span></div><div class="jr">' + rev.slice(0, 8).map(evRow).join('') + '</div>' +
      (rev.length > 8 ? '<details class="jr-more"><summary>Voir tout le parcours (' + rev.length + ' étapes)</summary><div class="jr">' + rev.slice(8).map(evRow).join('') + '</div></details>' : '');
    // trades
    var Lt = tradesOf(sim, i0, i1), cl = Lt.filter(function (o) { return o.t1 !== null; }), win = cl.filter(function (o) { return o.pnl > 0; }).length, mxs = S.smax;
    $('m-trades').innerHTML = '<div class="card-head"><h2>Les trades de la période</h2><span class="small">' + Lt.length + ' trades · ' + (cl.length ? Math.round(win / cl.length * 100) : 0) + ' % gagnants</span></div>' +
      (Lt.length ? '<div class="trs">' + Lt.slice(0, mxs).map(function (o) { return tradeRow(o, R.ST[o.t0] === 'f' ? 'financé' : 'challenge'); }).join('') + '</div>' + (Lt.length > mxs ? '<button type="button" class="more-btn" data-smore>Afficher ' + Math.min(40, Lt.length - mxs) + ' trades de plus (' + (Lt.length - mxs) + ' restants)</button>' : '') : '<div class="empty">Aucun trade.</div>') +
      '<p class="muted">Chaque compte démarre sans position : premières positions le soir de l\'achat du challenge, ou le soir qui suit sa réussite. En compte financé, FundedNext ferme les positions à chaque fin de cycle ; le moteur rachète le soir suivant. Simulé avec les cours de l\'appli ; voir « Ce que le labo a vérifié » dans Bilan.</p>';
  }

  /* ---- Compte ---- */
  function renderCompte() {
    var F = FMT();
    $('c-fmt').innerHTML = ['1S', '2S'].map(function (k) {
      var G = AC.FORMATS[k];
      return '<button type="button" role="radio" aria-checked="' + (cfg.fmt === k) + '" data-cfmt="' + k + '"><b>' + G.name + '</b><span>' + (k === '1S' ? 'Objectif +10 %, perte du jour 3 %, perte max 6 %. Taille 12,5 % en challenge.' : 'Objectifs +8 % puis +5 %, perte du jour 5 %, perte max 10 %. Taille 15 % en challenge.') + ' 10 % en compte financé.</span></button>';
    }).join('');
    $('c-size').innerHTML = Object.keys(F.price).map(function (k) { return '<option value="' + k + '">' + nf(+k) + ' $</option>'; }).join('');
    $('c-stage').innerHTML = F.stages.map(function (s) { return '<option value="' + s + '">' + STAGES[s] + '</option>'; }).join('');
    $('c-size').value = String(cfg.size); $('c-stage').value = cfg.stage; $('c-swap').checked = !!cfg.swap; $('c-start').value = cfg.start || ''; $('c-start').max = ds(nyToday());
    $('c-start-txt').innerHTML = (cfg.start ? 'L\'appli suit ce compte depuis le ' + fullDay(dn(cfg.start)) + ' : positions, lots et stops calculés à partir de ce soir-là.' : '<b>Compte pas encore démarré :</b> le premier soir, l\'appli donne une position sur chaque marché que le moteur tient.') +
      ' Après un changement d\'étape ou un compte perdu, le compte repart sans position.<br><button class="btn" id="c-new" type="button" style="margin-top:10px">' + ico('sync') + 'Repartir de zéro</button>';
    if (cfg.stage === 'f') {
      var len = cfg.fmt === '1S' ? 5 : cfg.cycLen;
      $('c-cyc').innerHTML = '<div class="cycbox"><h3>Cycles du compte financé</h3><div class="form"><label>Fin du cycle en cours (tableau de bord FundedNext)<input type="date" id="c-cycend" value="' + (cfg.cycEnd || '') + '"></label>' +
        (cfg.fmt === '2S' ? '<label>Longueur des cycles<select id="c-cyclen"><option value="15"' + (len === 15 ? ' selected' : '') + '>15 jours de bourse (avant le 1er retrait)</option><option value="10"' + (len === 10 ? ' selected' : '') + '>10 jours de bourse (après)</option></select></label>' : '') + '</div>' +
        '<p class="muted">' + (cfg.cycEnd ? 'Cycles calculés à partir du ' + fullDay(dn(cfg.cycEnd)) + ', tous les ' + len + ' jours de bourse.' : 'Sans date, l\'appli compte ' + (cfg.fmt === '1S' ? '5 jours de bourse' : '15 jours de bourse, puis 10 après le premier retrait estimé,') + ' depuis le premier soir. Indique la date affichée par FundedNext pour caler l\'appli.') + '</p></div>';
    } else $('c-cyc').innerHTML = '';
    $('c-price').innerHTML = 'Prix du challenge : <b>' + usd(fee(), 2) + '</b>' + (cfg.swap ? ' (option Swap-Free comprise : +10 %)' : '') + ', remboursé ' + (cfg.fmt === '1S' ? 'au 3e retrait' : 'au 1er retrait') + '. Prix publics de novembre 2026 : vérifie sur le site de FundedNext avant d\'acheter.' +
      (cfg.size < 50000 ? ' Sur 25 000 $, une part des positions tombe sous 0,01 lot : le résultat s\'écarte un peu du moteur. 50 000 $ conseillé.' : '');
    if (!$('c-ct').dataset.built) {
      $('c-ct').innerHTML = ORDER.map(function (c) { return '<label>' + MK[c].mt + '<input type="number" inputmode="decimal" min="0" step="any" data-ct="' + c + '"></label>'; }).join('');
      $('c-ct').dataset.built = 1;
    }
    document.querySelectorAll('[data-ct]').forEach(function (i) { if (document.activeElement !== i) i.value = cfg.ct[i.dataset.ct]; });
    $('c-method').innerHTML = [
      ['Trois moteurs, 18 marchés', 'Le repli : sur le S&P 500 et le Nasdaq-100, achat après une forte baisse de deux jours au-dessus de la moyenne de 200 jours, revente au premier rebond (10 séances au plus). La tendance : sur les 18 marchés, à l\'achat si le marché a monté sur 12 mois, à la vente s\'il a baissé. Les indices : S&P 500 et Nasdaq-100 tenus au-dessus de leur moyenne de 200 jours. Les trois pèsent à risque égal.'],
      ['Grand format', 'Même moteur que Triade, positions plus amples : volatilité visée de ' + (cfg.fmt === '1S' ? '12,5 %' : '15 %') + ' en challenge et 10 % en compte financé, au lieu de 10 % et 6 %. Choisi au labo sur 2012–2022 avec les vrais prix MT5, confirmé sur 1995–2008.'],
      ['Stops', 'Chaque position a un stop, calé une séance sur cinq (ou quand sa taille voulue change de plus de 10 %) : plus la position est grosse, plus le stop est serré. Si tous les stops sont touchés, la perte reste sous 2,9 % du compte depuis les prix d\'entrée.'],
      ['Règles FundedNext 2026', 'Chaque compte démarre sans position. ' + (cfg.fmt === '1S' ? 'Challenge : +10 %, perte du jour 3 % depuis le solde du matin, perte max 6 %.' : 'Phase 1 : +8 %, phase 2 : +5 %, au moins 5 jours de trading chacune ; perte du jour 5 %, perte max 10 %.') + ' L\'objectif ne compte que les trades fermés : tout fermer le soir où l\'équité le dépasse. Compte financé : FundedNext ferme tout à chaque fin de cycle (' + (cfg.fmt === '1S' ? '5' : '15 puis 10') + ' jours de bourse), retrait de 80 % si le cycle est gagnant, rachat le soir suivant. Pages d\'aide de juillet à décembre 2026 : à revérifier avant d\'acheter.'],
      ['Le soir', 'Les ordres se passent de 21 h 40 à 22 h (heure de Paris, clôture de New York), avec les cours du moment. Les cours officiels arrivent ensuite et confirment la liste.']
    ].map(function (x) { return '<div class="m"><i></i><span><b>' + x[0] + '.</b> ' + x[1] + '</span></div>'; }).join('');
    $('c-gloss').innerHTML = [
      ['Lot', 'Unité de taille dans MT5. Un lot d\'indice vaut 10 fois l\'indice, un lot de devise 100 000 unités, un lot d\'or 100 onces (voir les tailles de contrat).'],
      ['S/L', 'Stop (Stop Loss) : ordre de sortie automatique qui fixe la perte maximale de la position.'],
      ['Révision', 'Le soir où Triade recale tous ses stops et ses tailles : une séance sur cinq.'],
      ['Mise', 'Perte si le stop de départ est touché. Les résultats des trades se lisent en mises.'],
      ['Cycle', 'En compte financé, période de ' + (cfg.fmt === '1S' ? '5' : '15 puis 10') + ' jours de bourse au bout de laquelle FundedNext ferme les positions et permet un retrait.']
    ].map(function (g) { return '<dt>' + g[0] + '</dt><dd>' + g[1] + '</dd>'; }).join('');
    var nf2 = ORDER.reduce(function (a, c) { return a + Object.keys(fixes[c] || {}).length; }, 0);
    $('c-fixes').innerHTML = nf2 ? pl(nf2, 'correction') + ' de MT5 enregistrée' + (nf2 > 1 ? 's' : '') + ' sur ce téléphone. <button class="btn" id="c-unfix" type="button">Tout effacer</button>' : '';
    $('c-version').textContent = 'Envergure · ' + VERSION + ' · cours officiels mis à jour le ' + (S.updated ? new Date(S.updated).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');
  }
  function newAccount(msg) { cfg.start = null; cfg.cycEnd = null; cfg.cycLen = 15; saveCfg(); render(); toast(msg || 'Nouveau compte : il démarre sans position'); }
  var accountChange = function () { return !cfg.start || confirm('Ce changement démarre un nouveau compte, sans position. Continuer ?'); };
  document.addEventListener('click', function (e) {
    var f = e.target.closest('[data-cfmt]');
    if (f && f.dataset.cfmt !== cfg.fmt) { if (!accountChange()) return; cfg.fmt = f.dataset.cfmt; cfg.stage = AC.FORMATS[cfg.fmt].stages[0]; newAccount(AC.FORMATS[cfg.fmt].name + ' : nouveau compte sans position'); return; }
    if (e.target.closest('#c-new') && confirm('Repartir de zéro ? L\'appli considère que ce compte n\'a aucune position : premiers ordres au prochain soir.')) { newAccount(); return; }
    if (e.target.closest('#c-unfix') && confirm('Effacer toutes les corrections de MT5 enregistrées sur ce téléphone ?')) { fixes = {}; store.set('fix', fixes); recompute(); render(); }
  });
  document.addEventListener('change', function (e) {
    var id = e.target.id;
    if (id === 'c-size' || id === 'c-stage') {
      if (!accountChange()) { renderCompte(); return; }
      cfg.size = +$('c-size').value; cfg.stage = $('c-stage').value; newAccount(STAGES[cfg.stage] + ' ' + nf(cfg.size) + ' $ : nouveau compte sans position'); return;
    }
    if (id === 'c-swap') { cfg.swap = $('c-swap').checked; saveCfg(); render(); toast('Réglage enregistré'); return; }
    if (id === 'c-start') { var v = $('c-start').value; cfg.start = v || null; saveCfg(); render(); toast(v ? 'Compte suivi depuis le ' + shortDay(dn(v)) : 'Compte pas encore démarré'); return; }
    if (id === 'c-cycend') { cfg.cycEnd = $('c-cycend').value || null; saveCfg(); render(); toast(cfg.cycEnd ? 'Fin de cycle enregistrée' : 'Cycles comptés depuis le premier soir'); return; }
    if (id === 'c-cyclen') { cfg.cycLen = +$('c-cyclen').value; saveCfg(); render(); toast('Cycles de ' + cfg.cycLen + ' jours'); return; }
    var i = e.target.closest('[data-ct]');
    if (i) { var x = +i.value; if (x > 0) { cfg.ct[i.dataset.ct] = x; saveCfg(); S.accs = {}; S.eng = null; toast('Taille du contrat ' + MK[i.dataset.ct].mt + ' : ' + nf(x, x < 10 ? 2 : 0)); } else i.value = cfg.ct[i.dataset.ct]; }
  });
  var tt = null;
  function toast(msg) { var el = $('toast'); el.textContent = msg; el.classList.add('on'); clearTimeout(tt); tt = setTimeout(function () { el.classList.remove('on'); }, 2000); }

  /* ---------- thème ---------- */
  function isDark() { var t = document.documentElement.dataset.theme; return t ? t === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches; }
  function applyTheme() {
    var dark = isDark();
    $('theme-btn').setAttribute('aria-label', dark ? 'Passer en thème clair' : 'Passer en thème sombre');
    document.querySelectorAll('meta[name="theme-color"]').forEach(function (m) { m.setAttribute('content', dark ? '#100f0c' : '#f3efe7'); });
  }
  $('theme-btn').addEventListener('click', function () { var next = isDark() ? 'light' : 'dark'; document.documentElement.dataset.theme = next; store.set('theme', next); applyTheme(); render(); });
  applyTheme();

  /* ---------- démarrage et mises à jour ---------- */
  function refresh(force) {
    var jobs = [];
    if (force || !S.D || Date.now() - S.loadedAt > 10 * 60000) jobs.push(loadData());
    return Promise.all(jobs).then(fetchQuotes).then(render).catch(function (e) {
      if (!S.D) $('boot').innerHTML = '<p>Impossible de charger les cours (' + esc(e.message || e) + '). Vérifie la connexion puis rouvre l\'appli.</p>';
      else render();
    });
  }
  window.addEventListener('hashchange', function () { show(location.hash.slice(1)); });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') refresh(false); });
  var tick = 0;
  setInterval(function () {
    if (document.visibilityState !== 'visible' || !S.D || S.qaFrozen) return;
    tick++;
    if (S.view !== 'soir' && S.view !== 'pos') { if (tick % 10 === 0) refresh(false); return; }
    if (moment().pend.length || tick % 10 === 0) fetchQuotes().then(render); else render();
  }, 60000);
  var first = (location.hash || '#' + S.view).slice(1);
  refresh(true).then(function () { show(first); });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('../sw.js', { scope: '../' }).catch(function () { /* hors ligne non disponible */ });

  /* ---------- outils de vérification (console) ---------- */
  function cutData(D, iso) {                                          // cours officiels coupés au soir d'avant la date (rejouer une soirée passée)
    var d = dn(iso), n = D.days.findIndex(function (x) { return x >= d; });
    if (n < 0) n = D.days.length;
    var out = { days: D.days.slice(0, n), g0: D.g0, m: {}, codes: D.codes };
    Object.keys(D.m).forEach(function (c) { var m = D.m[c]; out.m[c] = { o: m.o.slice(0, n), h: m.h.slice(0, n), l: m.l.slice(0, n), c: m.c.slice(0, n), n: m.n, k: m.k, f: m.f }; });
    return out;
  }
  function quotesOf(D, i) {                                           // cours du moment tirés de la séance i (comme si on était à sa clôture)
    var q = {};
    ORDER.forEach(function (c) {
      var m = D.m[c], x = { c: m.c[i], o: m.o[i], h: m.h[i], l: m.l[i], c1: m.c[i - 1], c2: m.c[i - 2] };
      q[MK[c].tv] = x; if (MK[c].spot) q[MK[c].spot] = Object.assign({}, x);
    });
    return q;
  }
  window.__qa = {
    /* soir(date, 'HH:MM') : rejoue la soirée d'un jour passé (cours officiels jusqu'à la veille, cours du moment = séance du jour) */
    soir: function (iso, hhmm) {
      var i = S.Dfull.days.indexOf(dn(iso)); if (i < 1) return 'pas une séance';
      S.qaCut = iso; S.D = cutData(S.Dfull, iso); resetCalc(); S.qaQuotes = quotesOf(S.Dfull, i); S.qaFrozen = true;
      var p = Date.parse(iso + 'T' + (hhmm || '21:45') + ':00+01:00'); qaShift = p - Date.now();
      return fetchQuotes().then(function () { render(); return window.__qa.etat(); });
    },
    heure: function (isoT) { qaShift = isoT ? Date.parse(isoT) - Date.now() : 0; S.prov = null; render(); return moment(); },
    cours: function (q) { S.qaQuotes = q || null; S.prov = null; return fetchQuotes().then(render); },
    reel: function () { S.qaCut = null; S.qaQuotes = null; S.qaFrozen = false; qaShift = 0; S.D = S.Dfull; resetCalc(); return fetchQuotes().then(render); },
    etat: function () {
      var m = moment(), A = currentAcc(m); if (!A) return { phase: m.ph, acc: null };
      var t = A.t, O = ordersAt(A, t), N = accountNums(A, t);
      return { phase: m.ph, pend: m.pend.map(ds), dernier: ds(m.L), soir: ds(dayOf(t)), debut: ds(dayOf(A.rec.s0)), solde: Math.round(N.eq), risque: +(N.risk.tot * 100).toFixed(3), cycle: O.cycle,
        ordres: O.list.map(function (o) { var st = stopOf(A.rec, o.j, t); return MK[o.code].mt + ' ' + o.type + ' ' + o.from.toFixed(2) + ' -> ' + o.to.toFixed(2) + (st ? ' sl ' + lvl(o.code, st.lvl).toFixed(pxDec(o.code, st.lvl)) : ''); }),
        stops: O.hits.map(function (h) { return MK[h.code].mt; }), evts: A.ev.filter(function (e) { return e.type !== 'stop'; }).map(function (e) { return ds(dayOf(e.t)) + ' ' + e.type; }) };
    },
    acc: function () { return S.acc; }, lots: function (t) { var A = S.acc; return lotsAt(A, A.run, t === undefined ? A.t : t); }, cfg: function () { return cfg; }, data: function () { return S.D; },
    job: function (f) { return accJob(f || cfg.fmt); }, trades: function () { return tradesOf(S.acc); },
    /* contrôle : résultat de chaque marché du compte suivi = lots affichés × variation du cours (hors jours de stop) */
    verif: function () {
      var A = S.acc, R = A.rec, run = A.run, worst = 0, n = 0, maxRisk = 0;
      for (var t = R.s0 + 1; t <= A.t; t++) {
        var L = lotsAt(A, run, t - 1);
        maxRisk = Math.max(maxRisk, riskLots(A, run, t).tot);
        for (var j = 0; j < NI; j++) {
          if (R.HIT[j][t] || R.CYC[t - 1]) continue;
          var want = L[j] * vpl(run, CODES[j], t - 1) * run.RET[j][t];
          worst = Math.max(worst, Math.abs(R.PN[j][t] - want)); n++;
        }
      }
      return { soirs: A.t - R.s0, controles: n, ecartMax: worst, risqueMax: maxRisk, rognes: A._c._ntrim || 0 };
    }
  };
})();
