/* Parachute : ordres du soir du moteur OR-B (or, S&P 500, Dow Jones, DAX ; toujours à l'achat, stop suiveur à 2 ATR, renforts par
   ordres Buy Stop) pour un compte FundedNext Stellar 1-Step. Tout est calculé sur l'appareil (engine.js, copie du labo). */
(function () {
  'use strict';
  var E = window.ParachuteEngine;
  var VERSION = 'version du 20/12/2026';
  var $ = function (id) { return document.getElementById(id); };
  var DAY = 86400000;
  var MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  var MOIS_L = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  var JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  var nf = function (v, d) { return v.toLocaleString('fr-FR', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); };
  var usd = function (v, d) { return (v < 0 ? '−' : '') + nf(Math.abs(v), d || 0) + ' $'; };
  var sUsd = function (v) { return (v >= 0 ? '+' : '−') + nf(Math.abs(v), 0) + ' $'; };
  var upct = function (v, d) { return nf(v * 100, d === undefined ? 1 : d) + ' %'; };
  var ds = function (d) { return new Date(d * DAY).toISOString().slice(0, 10); };
  var dn = function (s) { return Math.floor(Date.parse(s + 'T00:00:00Z') / DAY); };
  var shortDay = function (d) { var x = new Date(d * DAY); return x.getUTCDate() + ' ' + MOIS[x.getUTCMonth()]; };
  var longDay = function (d) { var x = new Date(d * DAY); return JOURS[x.getUTCDay()] + ' ' + x.getUTCDate() + ' ' + MOIS[x.getUTCMonth()]; };
  var dot = function (s) { return /\.$/.test(s) ? s : s + '.'; };
  var fullDay = function (d) { var x = new Date(d * DAY); return x.getUTCDate() + ' ' + MOIS[x.getUTCMonth()] + ' ' + x.getUTCFullYear(); };
  var yearOf = function (d) { return new Date(d * DAY).getUTCFullYear(); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  /* icônes au trait (aucune emoji dans l'application) */
  var ICONS = {
    buy: '<path d="M7 17 17 7"/><path d="M9 7h8v8"/>',
    pend: '<path d="M5 19h14"/><path d="M12 15V5"/><path d="m8 9 4-4 4 4"/><path d="M5 12h2M17 12h2"/>',
    stop: '<path d="M12 3 4.5 6v5.5c0 4.4 3.1 8.1 7.5 9.5 4.4-1.4 7.5-5.1 7.5-9.5V6z"/><path d="m9 12.5 3-3 3 3"/>',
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
    para: '<path d="M3 11a9 7 0 0 1 18 0"/><path d="M3 11c1.5-1 3-1 4.5 0 1.5-1 3-1 4.5 0 1.5-1 3-1 4.5 0 1.5-1 3-1 4.5 0"/><path d="m3 11 7.5 8M21 11l-7.5 8M12 11v8"/><rect x="10" y="18.5" width="4" height="3" rx=".8"/>',
    wait: '<path d="M7 3h10M7 21h10"/><path d="M8 3c0 4 8 5 8 9s-8 5-8 9M16 3c0 4-8 5-8 9s8 5 8 9"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
    cash: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5M18 9.5v5"/>',
    cart: '<path d="M3 4h2.2l2.2 11h10.8l2-8H6.3"/><circle cx="9.5" cy="19.5" r="1.4"/><circle cx="16.5" cy="19.5" r="1.4"/>',
    flame: '<path d="M12 21c-3.9 0-6.5-2.6-6.5-6.1 0-3.4 2.6-5.3 3.6-8.4.5 2 1.6 3.1 2.6 3.6.3-2.6 1.6-5 3.4-7.1.4 3.6 3.4 6 3.4 11.1 0 4.1-2.6 6.9-6.5 6.9z"/>'
  };
  var ico = function (n, cls) { return '<svg class="ico' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[n] || '') + '</svg>'; };
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem('parachute:' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('parachute:' + k, JSON.stringify(v)); } catch (e) { /* stockage indisponible */ } }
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
  var openUTC = function (d) { return closeUTC(d) - (EARLY.indexOf(ds(d)) >= 0 ? 3.5 : 6.5) * 3600000; };
  var hm = function (t) { return parisHM.format(new Date(t)).replace(':', ' h '); };
  var qaShift = 0, nowMs = function () { return Date.now() + qaShift; };
  var nyToday = function () { return dn(nyYMD.format(new Date(nowMs()))); };
  var parisToday = function () { return dn(parisYMD.format(new Date(nowMs()))); };
  function dur(ms) { var mn = Math.max(1, Math.ceil(ms / 60000)); if (mn < 60) return mn + ' min'; var h = Math.floor(mn / 60); return h >= 36 ? Math.round(h / 24) + ' jours' : h + ' h ' + String(mn % 60).padStart(2, '0'); }

  /* ---------- marchés ---------- */
  var MK = {
    XAUUSD: { n: 'Or', src: 'XAUUSD', f: 'met', tv: 'COMEX:GC1!', spot: 'FX_IDC:XAUUSD', d: 2, u: '$' },
    US500: { n: 'S&P 500', src: 'SPX500', f: 'idx', tv: 'SP:SPX', fut: 'CME_MINI:ES1!', d: 1, u: 'points' },
    US30: { n: 'Dow Jones', src: 'US30', f: 'idx', tv: 'DJ:DJI', fut: 'CBOT_MINI:YM1!', d: 1, u: 'points' },
    DE40: { n: 'DAX 40', src: 'GER30', f: 'idx', tv: 'XETR:DAX', d: 1, u: 'points' }
  };
  var ORDER = ['XAUUSD', 'US500', 'DE40', 'US30'];                    // ordre des couleurs vérifié pour les daltoniens (Or, S&P, DAX, Dow)
  var MKC = { XAUUSD: 'var(--m-or)', US500: 'var(--m-us500)', DE40: 'var(--m-de40)', US30: 'var(--m-us30)' };
  var TICKERS = ['COMEX:GC1!', 'FX_IDC:XAUUSD', 'SP:SPX', 'DJ:DJI', 'XETR:DAX', 'FX_IDC:EURUSD', 'CME_MINI:ES1!', 'CBOT_MINI:YM1!'];
  var PRICE = { 6000: 65.99, 15000: 129.99, 25000: 219.99, 50000: 329.99, 100000: 569.99, 200000: 1099.99 };   // Stellar 1-Step, prix publics (nov. 2026)
  var MIN_MOVE = 0.1;                    // stop remonté seulement s'il gagne au moins 0,1 ATR (même risque que chaque soir, un tiers de retouches en moins : LISEZMOI 4.93)
  var cfg = store.get('cfg', null) || { size: 50000, swap: true, phase: 'challenge', ct: {} };
  if (!PRICE[cfg.size]) cfg.size = 50000;
  if (cfg.phase !== 'finance') cfg.phase = 'challenge';
  cfg.ct = cfg.ct || {};
  if (!cfg.start) cfg.start = null;      // premier soir d'ordres du compte en cours (AAAA-MM-JJ) ; null : compte pas encore démarré
  if (cfg.midi === undefined) cfg.midi = true;   // compte financé : rachat le lendemain d'une fin de cycle pendant la journée (labo 4.96)
  delete cfg.phaseSince;
  ORDER.forEach(function (c) { if (!(cfg.ct[c] > 0)) cfg.ct[c] = c === 'XAUUSD' ? 100 : 10; });
  var fee = function () { return Math.round(PRICE[cfg.size] * (cfg.swap ? 1.1 : 1) * 100) / 100; };
  var PH = function () { return E.PHASES[cfg.phase]; };
  var fixes = store.get('fix', {});      // corrections : { XAUUSD: { 'AAAA-MM-JJ': 'stop' | 'nostop' | 'add' | 'noadd' } }
  var done = store.get('done', {});
  var mids = store.get('mid', {});       // rachats de midi notés : { 'AAAA-MM-JJ': { XAUUSD: { px, S, q }, ... } | { skip: 1 } }

  /* ---------- état ---------- */
  var S = { D: null, off: null, prov: null, quotes: null, qTime: 0, qErr: false, updated: '', view: store.get('view', 'soir'), loadedAt: 0,
    bphase: store.get('bphase', null), bper: store.get('bper', '2020'), tmax: 40, smax: 40 };

  /* ---------- données ---------- */
  function fixIdx(days) {
    var pos = {}, out = {};
    days.forEach(function (d, i) { pos[d] = i; });
    ORDER.forEach(function (id) {
      var f = fixes[id] || {}, o = {};
      Object.keys(f).forEach(function (iso) { var i = pos[dn(iso)]; if (i !== undefined) o[i] = f[iso]; });
      out[id] = o;
    });
    return out;
  }
  function startIdx(days) {                                          // premier soir d'ordres du compte en cours ; -1 : pas encore démarré
    if (!cfg.start) return -1;
    var d = dn(cfg.start);
    return days.findIndex(function (x) { return x >= d; });
  }
  /* le moteur tourne depuis le premier soir du compte : un compte neuf part sans position (premiers achats ce soir-là) ; compte financé :
     FundedNext ferme toutes les positions à la fin de chaque cycle de 5 jours de bourse, le moteur rachète le lendemain (midi ou soir) */
  var useMidi = function () { return cfg.phase === 'finance' && !!cfg.midi; };
  function midDay(days) {                                            // le soir calculé est-il le lendemain d'une fin de cycle ?
    var t = days.length - 1, t0 = startIdx(days);
    return useMidi() && t0 >= 0 && t > t0 && (t - t0) % E.CYCLE === 0;
  }
  /* prov : aperçu du rachat de midi (marchés pas encore notés achetés au cours du moment) */
  function runWith(extra, pend, prov) {
    var days = S.D.days.concat(pend || []), t0 = startIdx(days), mi = null;
    if (t0 < 0) t0 = days.length - 1;                                // pas encore démarré : premiers achats au soir calculé
    if (useMidi()) {
      var pos = {}; mi = {};
      days.forEach(function (d, i) { pos[d] = i; });
      Object.keys(mids).forEach(function (iso) { var i = pos[dn(iso)]; if (i !== undefined && (!cfg.start || iso > cfg.start)) mi[i] = mids[iso]; });
      if (prov) { var T1 = days.length - 1, o = {}; ORDER.forEach(function (id) { o[id] = (mi[T1] || {})[id] || {}; }); mi[T1] = o; }
    }
    return E.run(S.D, { size: cfg.size, phase: cfg.phase, extra: extra, fix: fixIdx(days), addMode: 'soir', minMove: MIN_MOVE, lot: cfg.ct, t0: t0, cycle: cfg.phase === 'finance', midi: mi });
  }
  function recompute() { S.off = runWith([], []); S.prov = null; }
  function loadData() {
    return Promise.all(['../data/triade-histo.json', '../data/triade.json'].map(function (u) {
      return fetch(u, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(u); return r.json(); });
    })).then(function (files) {
      S.D = E.decode(files); S.updated = files[1].updated || files[0].updated; S.loadedAt = Date.now();
      recompute();
    });
  }
  function fetchQuotes() {
    if (S.qaQuotes) { S.quotes = S.qaQuotes; S.qTime = nowMs(); S.prov = null; return Promise.resolve(); }
    return fetch('https://scanner.tradingview.com/global/scan', { method: 'POST', body: JSON.stringify({ symbols: { tickers: TICKERS }, columns: ['close', 'open', 'high', 'low', 'close[1]', 'close[2]'] }) })
      .then(function (r) { return r.json(); }).then(function (j) {
        var q = {};
        (j.data || []).forEach(function (x) { var d = x.d; if (d && d[0] > 0) q[x.s] = { c: d[0], o: d[1], h: d[2], l: d[3], c1: d[4], c2: d[5] }; });
        if (!q['COMEX:GC1!'] || Object.keys(q).length < 4) throw new Error('cours incomplets');
        S.quotes = q; S.qTime = nowMs(); S.qErr = false;
      }).catch(function () { S.qErr = true; });
  }

  /* séance du moment construite avec les cours du moment, sur la base des derniers cours officiels */
  function liveRow() {
    var q = S.quotes; if (!q) return null;
    var row = {}, last = S.D.days.length - 1, ok = 0;
    var near = function (a, b) { return a > 0 && b > 0 && Math.abs(a / b - 1) < 0.0005; };
    ORDER.forEach(function (id) {
      var m = MK[id], x = q[m.tv], Lc = S.D.m[m.src].c[last];
      if (!x) return;
      if (m.f === 'idx') {
        if (near(x.c1, Lc) || (!near(x.c, Lc) && !near(x.c1, Lc) && Math.abs(x.c / Lc - 1) < 0.12 && !near(x.c2, x.c))) {
          row[m.src] = { o: x.o, h: x.h, l: x.l, c: x.c }; ok++;
        } else if (m.fut && q[m.fut] && S.mom && S.mom.pend.length === 1 && q[m.fut].c1 > 0 && Math.abs(q[m.fut].c / q[m.fut].c1 - 1) < 0.12) {
          var e = Lc * q[m.fut].c / q[m.fut].c1;                       // New York pas encore ouvert : variation du contrat à terme depuis la veille
          row[m.src] = { o: e, h: e, l: e, c: e }; ok++;
        }                                                             // sinon : séance locale pas encore commencée (ou jour férié local) -> cours repris
      } else if (x.c1 > 0 && Math.abs(x.c / x.c1 - 1) < 0.15) {
        var k = Lc / x.c1;                                            // contrat à terme : variation du jour appliquée au dernier cours officiel
        row[m.src] = { o: x.o * k, h: x.h * k, l: x.l * k, c: x.c * k }; ok++;
      }
    });
    var e = q['FX_IDC:EURUSD'], Le = S.D.m.EURUSD.c[last];
    if (e && Math.abs(e.c / Le - 1) < 0.1) row.EURUSD = { o: e.o, h: e.h, l: e.l, c: e.c };
    return row.XAUUSD && ok >= 3 ? row : null;
  }

  /* or : le moteur calcule sur le contrat à terme (historique Yahoo) ; MT5 cote l'or au comptant -> niveaux convertis */
  function goldRatio() {
    var q = S.quotes, m = S.mom;
    if (q && q['FX_IDC:XAUUSD'] && q['COMEX:GC1!'] && m && m.pend.length) {
      var x = q['COMEX:GC1!'], Lc = S.D.m.XAUUSD.c[S.D.days.length - 1], r = q['FX_IDC:XAUUSD'].c / (x.c * Lc / x.c1);
      if (r > 0.95 && r < 1.02) { var st0 = store.get('gr', null); if (!st0 || Math.abs(st0.r - r) > 1e-7) store.set('gr', { r: r, at: Date.now() }); return r; }
    }
    var st = store.get('gr', null);
    if (st && st.r) return st.r;
    if (q && q['FX_IDC:XAUUSD'] && q['COMEX:GC1!']) return q['FX_IDC:XAUUSD'].c / q['COMEX:GC1!'].c;
    return null;
  }
  var lvl = function (id, v) { return id === 'XAUUSD' ? v * (goldRatio() || 1) : v; };

  /* où en est-on : séances manquantes, phase de la soirée */
  function moment() {
    var D = S.D, L = D.days[D.days.length - 1], today = nyToday(), t = nowMs(), m = { now: t, L: L, today: today, pend: [] };
    for (var d = nextTrading(L); d <= today; d = nextTrading(d)) m.pend.push(d);
    if (m.pend.length) {
      m.day = m.pend[m.pend.length - 1]; m.cl = closeUTC(m.day); m.win = m.cl - 20 * 60000;
      m.ph = m.day < today ? 'apres' : t < m.win ? 'jour' : t < m.cl ? 'fenetre' : 'apres';
      m.late = m.pend.length > 1;
    } else {
      m.day = L; m.cl = closeUTC(L);
      m.ph = L === today ? 'officiel' : 'repos';
    }
    m.next = m.ph === 'repos' || m.ph === 'officiel' ? nextTrading(Math.max(L, today)) : m.day;
    return m;
  }
  function currentRun(m) {
    if (!m.pend.length) return S.off;
    var row = liveRow();
    if (!row) return null;
    var days = S.D.days.concat(m.pend), rec = mids[ds(m.day)];
    var prov = m.ph === 'jour' && midDay(days) && !(rec && rec.skip);      // journée du rachat de midi : aperçu au cours du moment
    var key = m.pend.join(',') + '|' + S.qTime + '|' + cfg.size + cfg.phase + '|' + cfg.start + '|' + cfg.midi + '|' + prov + '|' + JSON.stringify(rec || null);
    if (S.prov && S.provKey === key) return S.prov;
    var extra = m.pend.map(function (d, i) { return i === m.pend.length - 1 ? row : null; });
    S.prov = runWith(extra, m.pend, prov); S.provKey = key;
    return S.prov;
  }
  var dayOf = function (run, t) { return t < S.D.days.length ? S.D.days[t] : S.mom.pend[t - S.D.days.length]; };
  function addSessions(d, k) { for (var i = 0; i < k; i++) d = nextTrading(d); return d; }

  /* ---------- lecture du moteur ---------- */
  var lotTxt = function (v) { return nf(v, 2); };
  var lotsW = function (v) { return lotTxt(v) + ' lot' + (v >= 2 ? 's' : ''); };
  var q2 = function (v) { return Math.round(v * 100); };
  var pxf = function (id, v) { return nf(v, MK[id].d); };
  var rawPx = function (id, v) { return v.toFixed(MK[id].d); };
  var totQ = function (U) { return U.reduce(function (a, u) { return a + u.q; }, 0); };
  function reentry(run, id, t) {                                      // date de retour après un stop
    var r = run.mk[id], ls = r.lastStop;
    if (ls < 0 || run.mk[id].U[t].length) return null;
    var k = ls + E.WAIT;
    return { stopDay: dayOf(run, ls), day: k <= t ? null : addSessions(dayOf(run, t), k - t) };
  }
  /* ordres du soir t, marché par marché */
  function planAt(run, t) {
    var cards = [], info = [];
    ORDER.forEach(function (id) {
      var r = run.mk[id], U0 = t > 0 ? r.U[t - 1] : [], U1 = r.U[t];
      var ev = r.events.filter(function (e) { return e.t === t; });
      var pick = function (k) { return ev.filter(function (e) { return e.type === k; })[0]; };
      var hit = pick('stop'), open = pick('open'), cyc = pick('cycle'), adds = ev.filter(function (e) { return e.type === 'add'; });
      var add = adds.filter(function (e) { return !e.mkt; })[0], addM = adds.filter(function (e) { return e.mkt; })[0];   // renfort en séance (Buy Stop) / au marché le soir
      var S0 = r.S[t - 1], S1 = r.S[t], N0 = r.NXT[t - 1], N1 = r.NXT[t], Q0 = r.NQ[t - 1], Q1 = r.NQ[t];
      if (open && open.midi) { U0 = [{ q: open.q, e: open.px }]; S0 = open.S; N0 = isFinite(open.nxt) ? open.nxt : NaN; Q0 = open.nq; open = null; }   // rachat de midi : déjà en place ce soir
      var pend0 = U0.length > 0 && U0.length < E.MAXU && Q0 > 0 && N0 === N0, pend1 = U1.length > 0 && U1.length < E.MAXU && Q1 > 0 && N1 === N1;
      var acts = [];
      if (hit) info.push({ id: id, kind: 'stop', ev: hit, add: add, U0: U0 });
      else if (add) info.push({ id: id, kind: 'add', ev: add, U1: U1 });
      if (hit && pend0 && !add) acts.push({ k: 'cancel', q: Q0, lvl: N0, why: 'stop' });
      if (cyc) { info.push({ id: id, kind: 'cycle', ev: cyc, U0: U0 }); if (pend0 && !add && !hit) acts.push({ k: 'cancel', q: Q0, lvl: N0, why: 'cycle' }); }
      if (open) {
        acts.push({ k: 'open', q: open.q, sl: S1 });
        if (pend1) acts.push({ k: 'pend', q: Q1, lvl: N1, sl: S1 });
      } else if (U1.length && U0.length) {
        var onMt5 = pend0 && !add;                                    // ordre de renfort d'hier toujours en attente sur MT5
        if (addM && onMt5) { acts.push({ k: 'cancel', q: Q0, lvl: N0, why: 'mkt' }); onMt5 = false; }
        var same = onMt5 && pend1 && q2(Q1) === q2(Q0) && N1 === N0;
        if (S1 > S0 + 1e-9) acts.push({ k: 'stop', sl: S1, n: U1.length - (addM ? 1 : 0), withPend: same, from: S0 });
        if (addM) acts.push({ k: 'addm', q: addM.q, sl: S1 });
        if (pend1 && !onMt5) acts.push({ k: 'pend', q: Q1, lvl: N1, sl: S1, after: !!add });
        else if (pend1 && !same) acts.push({ k: 'repl', q: Q1, q0: Q0, lvl: N1, sl: S1 });
        else if (!pend1 && onMt5) acts.push({ k: 'cancel', q: Q0, lvl: N0, why: 'cap' });
      }
      if (acts.length) cards.push({ id: id, acts: acts, hit: hit, add: add, addM: addM, open: open, U1: U1 });
    });
    var rank = function (c) { return c.acts[0].k === 'cancel' && !c.addM ? 0 : c.open || c.addM ? 1 : 2; };
    cards.sort(function (a, b) { return rank(a) - rank(b) || ORDER.indexOf(a.id) - ORDER.indexOf(b.id); });
    return { cards: cards, info: info };
  }
  function midPlan(run, t) {                                          // rachat de midi : achats du jour, au cours du moment
    var cards = [];
    ORDER.forEach(function (id) {
      var o = run.mk[id].events.filter(function (e) { return e.t === t && e.type === 'open' && e.midi; })[0];
      if (!o) return;
      var acts = [{ k: 'open', q: o.q, sl: o.S }];
      if (o.nq > 0 && isFinite(o.nxt)) acts.push({ k: 'pend', q: o.nq, lvl: o.nxt, sl: o.S });
      cards.push({ id: id, acts: acts, open: o, midi: true, U1: [{ q: o.q, e: o.px }] });
    });
    return { cards: cards, info: [] };
  }
  /* Règle FundedNext : perte du jour = trades fermés du jour + résultat des positions ouvertes (depuis leur prix d'entrée), donc depuis le
     solde fermé du matin : un gain latent rendu ne compte pas, une perte latente gardée la nuit compte en entier le lendemain.
     day : perte si tous les stops sont touchés demain (par marché, un marché gagnant ne compense pas un perdant) ; now : depuis le cours
     de ce soir (gains latents rendus compris) ; flo : résultat latent de ce soir. */
  function riskAt(run, t) {
    var day = 0, now = 0, flo = 0, n = 0, gross = 0, by = {};
    ORDER.forEach(function (id) {
      var r = run.mk[id], U = r.U[t], S1 = r.S[t], fx = r.X.fx[t], C = r.X.c[t], L = cfg.ct[id], b = 0, d = 0;
      if (!U.length) return;
      n++;
      U.forEach(function (u) { d += u.q * L * (u.e - S1) * fx; b += u.q * L * Math.max(0, C - S1) * fx; flo += u.q * L * (C - u.e) * fx; gross += u.q * L * C * fx; });
      d = Math.max(0, d); day += d; now += b; by[id] = d / cfg.size;
    });
    return { day: day / cfg.size, ent: day / cfg.size, now: now / cfg.size, flo: flo / cfg.size, n: n, gross: gross / cfg.size, by: by };
  }
  function cycleEnd(run, t) {                                         // compte financé : dernier soir du cycle FundedNext en cours (index, peut dépasser les cours)
    if (cfg.phase !== 'finance' || t < run.t0) return null;
    var L = E.CYCLE; return run.t0 + Math.floor((t - run.t0) / L) * L + L - 1;
  }
  var dayAt = function (run, i) { var T1 = run.T - 1; return i <= T1 ? dayOf(run, i) : addSessions(dayOf(run, T1), i - T1); };
  function lastEntry(run) {                                           // dernier trade ouvert (achat ou renfort) : règle d'inactivité FundedNext
    var best = -1;
    ORDER.forEach(function (id) { run.mk[id].events.forEach(function (e) { if ((e.type === 'open' || e.type === 'add') && e.t > best) best = e.t; }); });
    return best;
  }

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

  function render() {
    if (!S.D) return;
    $('boot').hidden = true;
    var x = new Date(nowMs());
    $('today').textContent = JOURS[x.getDay()] + ' ' + x.getDate() + ' ' + MOIS_L[x.getMonth()];
    S.mom = moment();
    S.run = currentRun(S.mom);
    stamp();
    if (S.view === 'soir') renderSoir();
    else if (S.view === 'pos') renderPos();
    else if (S.view === 'bilan') renderBilan();
    else if (S.view === 'simu') renderSimu();
    else renderCompte();
  }
  function stamp() {
    var m = S.mom, live = m.pend.length && S.run && S.run !== S.off, d = $('live-dot');
    d.className = 'live-dot' + (live ? ' on' : S.qErr && m.pend.length ? ' warn' : '');
    $('stamp').textContent = live ? 'Cours de ' + hm(S.qTime) : 'Clôture du ' + shortDay(S.D.days[S.D.days.length - 1]);
  }

  /* ---------- guide MT5 : les gestes exacts dans l'appli MetaTrader 5 du téléphone ---------- */
  var ui = function (fr, en) { return '<b>' + fr + '</b>' + (en ? '<span class="en">' + en + '</span>' : ''); };
  var pill = function (txt, raw) { return '<button type="button" class="val" data-copy="' + raw + '" aria-label="Copier ' + raw + '">' + txt + ico('copy') + '</button>'; };
  var lotPill = function (v) { return pill(lotTxt(v), v.toFixed(2)); };
  var pxPill = function (id, v) { var x = lvl(id, v); return pill(pxf(id, x), rawPx(id, x)); };
  function mt5Steps(id, acts) {
    var sym = '<b>' + id + '</b>', line = function (s) { return '<b class="ln">' + id + ' ' + s + '</b>'; };
    var screen = 'Onglet ' + ui('Cotations', 'Quotes') + ' : touche ' + sym + ', puis ' + ui('Trader', 'Trade') + '.';
    var delOrder = 'Onglet ' + ui('Trade') + ', rubrique ' + ui('Ordres', 'Orders') + ' : appui long sur ' + line('buy stop') + ' → ' + ui('Supprimer l\'ordre', 'Delete order') + '.';
    var steps = [], tips = [];
    acts.forEach(function (a) {
      if (a.k === 'open' || a.k === 'addm') steps.push(screen, 'Volume ' + lotPill(a.q) + ' · S/L ' + pxPill(id, a.sl) + '.', ui('Acheter', 'Buy by Market') + '.');
      if (a.k === 'addm') tips.push('Le cours a déjà dépassé le niveau du renfort : un ordre Buy Stop ne peut pas être posé sous le cours, d\'où l\'achat au marché. MT5 ajoute une ligne.');
      else if (a.k === 'pend' || a.k === 'repl') {
        if (a.k === 'repl') steps.push(delOrder);
        steps.push(screen, 'En haut, type d\'ordre : ' + ui('Buy Stop') + '.', 'Volume ' + lotPill(a.q) + ' · Prix ' + pxPill(id, a.lvl) + ' · S/L ' + pxPill(id, a.sl) + ' · expiration : aucune.', ui('Placer', 'Place') + '.');
        tips.push('Le renfort se déclenche seul si le cours monte jusqu\'à ce prix : MT5 ajoute alors une ligne avec le même stop.');
      } else if (a.k === 'stop') {
        steps.push('Onglet ' + ui('Trade') + ' : appui long sur ' + (a.n > 1 ? 'chaque ligne ' : 'la ligne ') + line('buy') + ' → ' + ui('Modifier la position', 'Modify position') + ' : S/L ' + pxPill(id, a.sl) + ', puis ' + ui('Modifier', 'Modify') + '.');
        if (a.withPend) steps.push('Rubrique ' + ui('Ordres', 'Orders') + ' : appui long sur ' + line('buy stop') + ' → ' + ui('Modifier l\'ordre', 'Modify order') + ' : même S/L ' + pxPill(id, a.sl) + '.');
        tips.push('Un stop ne se baisse jamais : si le tien est déjà plus haut, laisse-le.');
      } else if (a.k === 'cancel') steps.push(delOrder);
    });
    return { steps: steps, tip: tips.join(' ') };
  }
  function mt5Guide(id, acts, sum, key, lead) {
    var s = mt5Steps(id, acts);
    return '<details class="mt5" data-k="' + esc(key) + '"><summary>' + ico('phone') + '<span class="t">Sur MT5</span><span class="s">' + sum + '</span>' + ico('chev', 'chev') + '</summary>' +
      '<div class="mt5-b">' + (lead ? '<p class="lead5">' + lead + '</p>' : '') + '<ol class="st5">' + s.steps.map(function (x) { return '<li><span>' + x + '</span></li>'; }).join('') + '</ol>' +
      (s.tip ? '<p class="t5">' + s.tip + '</p>' : '') + '</div></details>';
  }
  document.addEventListener('click', function (e) {
    var c = e.target.closest('[data-copy]');
    if (!c) return;
    e.preventDefault(); e.stopPropagation();
    var v = c.dataset.copy, ok = function () { c.classList.add('ok'); setTimeout(function () { c.classList.remove('ok'); }, 900); toast('Copié : ' + v); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(v).then(ok, function () { toast(v); }); else toast(v);
  });
  /* toutes les retouches ouvertes (<details>) restent ouvertes au rafraîchissement */
  var openK = {};
  document.addEventListener('toggle', function (e) { var d = e.target; if (d.dataset && d.dataset.k) { if (d.open) openK[d.dataset.k] = 1; else delete openK[d.dataset.k]; } }, true);
  function keepOpen(root) { root.querySelectorAll('details[data-k]').forEach(function (d) { if (openK[d.dataset.k]) d.open = true; }); }

  function actLine(id, a) {
    if (a.k === 'open') return 'Achat au marché <b>' + lotsW(a.q) + '</b> · S/L ' + pxPill(id, a.sl);
    if (a.k === 'addm') return 'Renfort au marché <b>' + lotsW(a.q) + '</b> · S/L ' + pxPill(id, a.sl);
    if (a.k === 'pend') return 'Renfort : ordre <b>Buy Stop</b> de <b>' + lotsW(a.q) + '</b> à ' + pxPill(id, a.lvl) + ' · S/L ' + pxPill(id, a.sl);
    if (a.k === 'repl') return 'Renfort reposé : <b>' + lotsW(a.q) + '</b> au lieu de ' + lotTxt(a.q0) + ' à ' + pxPill(id, a.lvl) + ' · S/L ' + pxPill(id, a.sl);
    if (a.k === 'stop') return 'Stop remonté à ' + pxPill(id, a.sl) + ' <span class="small">(au lieu de ' + pxf(id, lvl(id, a.from)) + ')</span> sur ' + (a.n > 1 ? 'les ' + a.n + ' lignes' : 'la ligne') + (a.withPend ? ' et sur l\'ordre de renfort' : '');
    return 'Supprimer l\'ordre de renfort (Buy Stop de ' + lotTxt(a.q) + ' à ' + pxf(id, lvl(id, a.lvl)) + ')';
  }
  function orderCard(run, t, c, dkey) {
    var id = c.id, m = MK[id], a0 = c.acts[0], k = a0.k;
    var am = c.acts.filter(function (a) { return a.k === 'addm'; })[0];
    if (am) { a0 = am; k = 'addm'; }
    var cls = { open: 'buy', addm: 'buy', pend: 'pend', repl: 'pend', stop: 'stop', cancel: 'close' }[k], icon = { open: 'buy', addm: 'buy', pend: 'pend', repl: 'pend', stop: 'stop', cancel: 'cross' }[k];
    var title = k === 'open' ? 'Acheter ' + lotsW(a0.q) : k === 'addm' ? 'Renforcer : acheter ' + lotsW(a0.q) : { pend: 'Poser le renfort', repl: 'Reposer le renfort', stop: 'Remonter le stop', cancel: 'Supprimer l\'ordre de renfort' }[k];
    var q1 = totQ(c.U1), l2, auj = S.mom.ph === 'repos' ? 'le ' + shortDay(dayOf(run, t)) : 'aujourd\'hui';
    if (c.hit) l2 = 'Stop touché ' + auj + ' : MT5 a fermé la position';
    else if (c.midi) l2 = 'Rachat après la fin du cycle, avec son stop' + (c.acts.length > 1 ? ' et son ordre de renfort' : '');
    else if (c.open) l2 = 'Nouvelle position, avec son stop' + (c.acts.length > 1 ? ' et son ordre de renfort' : '');
    else if (c.addM) l2 = (c.add ? 'Renfort exécuté ' + auj + ', et le cours a déjà dépassé le suivant' : 'Le cours a dépassé le niveau du renfort') + ' : achat au marché, ' + lotsW(q1) + ' en ' + c.U1.length + ' lignes ensuite';
    else if (c.add) l2 = 'Renfort exécuté ' + auj + ' : ' + lotsW(q1) + ' en ' + c.U1.length + ' lignes';
    else if (k === 'cancel') l2 = a0.why === 'cycle' ? 'Fin du cycle FundedNext : FundedNext ferme la position ce soir' : 'Plafond de risque atteint : plus de renfort pour cette position';
    else l2 = 'Position de ' + lotsW(q1) + (c.U1.length > 1 ? ' en ' + c.U1.length + ' lignes' : '') + ' gardée';
    var sum = c.acts.map(function (a) { return { open: 'achat', addm: 'achat au marché', pend: 'ordre Buy Stop', repl: 'ordre Buy Stop reposé', stop: 'S/L remonté', cancel: 'ordre supprimé' }[a.k]; }).join(', ');
    var key = dkey + ':' + id, isDone = !!done[key];
    return '<div class="ord ' + cls + ' ' + id + (isDone ? ' done' : '') + '"><div class="tag">' + ico(icon) + '</div><div class="what">' +
      '<div class="l1">' + esc(title) + ' <span class="sym">' + id + '</span></div>' +
      '<div class="l2"><span class="mdot ' + id + '"></span>' + esc(m.n) + ' · ' + esc(l2) + '</div>' +
      '<ul class="acts">' + c.acts.map(function (a, i) { return '<li><span class="n">' + (i + 1) + '</span><span>' + actLine(id, a) + '</span></li>'; }).join('') + '</ul></div>' +
      '<button class="check" data-done="' + key + '"' + (c.open || c.acts.some(function (a) { return a.k === 'pend' || a.k === 'repl' || a.k === 'addm'; }) ? ' data-in="1"' : '') + ' aria-label="' + (isDone ? 'Marquer comme non fait' : 'Marquer comme fait') + '" aria-pressed="' + isDone + '">' + ico('check') + '</button>' +
      mt5Guide(id, c.acts, sum, 'o:' + key) + '</div>';
  }

  /* ---- les 4 marchés d'un coup d'œil ---- */
  function mkTile(run, t, id) {
    var r = run.mk[id], U = r.U[t], re = reentry(run, id, t), C = r.X.c[t], fx = r.X.fx[t], L = cfg.ct[id];
    var h = '<div class="h"><span class="mdot ' + id + '"></span>' + esc(MK[id].n) + '<span class="sym">' + id + '</span></div>';
    if (!U.length) return '<button type="button" class="mt off" data-go="pos">' + h + '<div class="st">' + (re && re.day ? 'À l\'écart jusqu\'au ' + shortDay(re.day) : 'Sans position') + '</div>' +
      '<div class="v"><span>' + (re && re.day ? 'stop touché le ' + shortDay(re.stopDay) : 'achat au prochain soir') + '</span></div></button>';
    var pnl = 0, S1 = r.S[t], k = (C - S1) / r.ATR[t];
    U.forEach(function (u) { pnl += u.q * L * (C - u.e) * fx; });
    return '<button type="button" class="mt" data-go="pos">' + h + '<div class="st">' + U.length + (U.length > 1 ? ' lignes · ' : ' ligne · ') + lotsW(totQ(U)) + '</div>' +
      '<div class="v"><span>Gain en cours</span><b class="' + (pnl >= 0 ? 'pos' : 'neg') + '">' + sUsd(pnl) + '</b></div>' +
      '<div class="cush' + (k < 0.5 ? ' low' : '') + '"><i style="width:' + Math.max(3, Math.min(100, k / 2 * 100)).toFixed(0) + '%"></i></div>' +
      '<div class="v" style="margin-top:5px"><span>Stop à ' + upct((C - S1) / C, 1) + '</span><span>' + nf(k, 1) + ' ATR</span></div></button>';
  }
  /* échelle d'une position : stop, entrées, cours, renfort */
  function ladder(id, r, t) {
    var U = r.U[t], S1 = r.S[t], C = r.X.c[t], N1 = r.NXT[t], Q1 = r.NQ[t], add = U.length < E.MAXU && Q1 > 0 && N1 === N1;
    var vals = [S1, C].concat(U.map(function (u) { return u.e; })); if (add) vals.push(N1);
    var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals), pad = (hi - lo) * 0.06 || 1; lo -= pad; hi += pad;
    var P = function (v) { return (v - lo) / (hi - lo) * 100; }, al = function (p) { return p < 12 ? ' l0' : p > 88 ? ' r0' : ''; };
    var lb = function (cls, v, txt, pos) { var p = P(v); return '<div class="lb ' + pos + ' ' + cls + al(p) + '" style="left:' + p.toFixed(2) + '%"><b>' + pxf(id, lvl(id, v)) + '</b>' + txt + '</div>'; };
    var h = '<div class="ladder" role="img" aria-label="Position du cours entre le stop et le renfort"><div class="tr"></div>' +
      '<div class="cz" style="left:' + P(S1).toFixed(2) + '%;width:' + Math.max(0, P(C) - P(S1)).toFixed(2) + '%"></div>';
    U.forEach(function (u) { h += '<div class="k" style="left:' + P(u.e).toFixed(2) + '%" title="Entrée ' + pxf(id, lvl(id, u.e)) + '"></div>'; });
    if (add) h += '<div class="k add" style="left:' + P(N1).toFixed(2) + '%"></div>';
    h += '<div class="k stop" style="left:' + P(S1).toFixed(2) + '%"></div><div class="k px" style="left:' + P(C).toFixed(2) + '%"></div>';
    h += lb('stop', S1, 'stop', 'dn') + lb('px', C, 'cours', 'up') + (add ? lb('add', N1, 'renfort', 'dn') : '');
    return h + '</div><div class="legend lgl"><span><i style="background:var(--crit);width:3px"></i>stop</span><span><i class="dot" style="background:var(--acc)"></i>cours</span>' +
      '<span><i style="background:var(--ink-3);width:2px"></i>entrée' + (U.length > 1 ? 's' : '') + '</span>' + (add ? '<span><i class="dash" style="border-color:var(--pos);width:0;height:12px;border-top:0;border-left:2px dashed"></i>renfort (Buy Stop)</span>' : '') + '</div>';
  }

  /* ---- Ce soir ---- */
  function renderSoir() {
    var m = S.mom, run = S.run;
    if (!run) {
      $('s-hero').innerHTML = '<h3>' + longDay(m.day) + '</h3><div class="big">' + (S.qErr ? 'Cours du moment indisponibles' : 'Chargement des cours du moment…') + '</div><p>' + (S.qErr ? 'Les ordres de ce soir s\'afficheront dès que les cours arriveront (nouvel essai chaque minute). ' : '') + 'Tes positions et leurs stops restent valables.</p>' +
        '<div class="chips"><span class="chip">' + ico('clock') + 'Clôture à ' + hm(m.cl) + '</span></div>';
      ['s-risk', 's-orders'].forEach(function (k) { $(k).innerHTML = '<div class="empty">' + ico('sync') + 'En attente des cours…</div>'; });
      $('s-info').innerHTML = '';
      return;
    }
    var t = run.T - 1, day = dayOf(run, t), dkey = ds(day), P = planAt(run, t), n = P.cards.length;
    var fresh = !cfg.start, est = cfg.size + run.EQ[t], ce = cycleEnd(run, t), goal = 1.1 * cfg.size;
    if (fresh && m.ph === 'repos') { P = { cards: [], info: [] }; n = 0; }           // compte pas encore démarré : rien avant la prochaine séance
    /* lendemain d'une fin de cycle (compte financé) : rachat pendant la journée, chaque achat coché garde les niveaux affichés */
    var mdDay = !fresh && useMidi() && m.pend.length > 0 && t > run.t0 && (t - run.t0) % E.CYCLE === 0;
    var mrec = mdDay ? mids[dkey] || null : null, mskip = !!(mrec && mrec.skip), midView = false, MP = null;
    if (mdDay && m.ph === 'jour' && !mskip) {
      MP = midPlan(run, t);
      midView = MP.cards.some(function (c) { return !(mrec && mrec[c.id]); });
      if (midView) { P = MP; n = P.cards.length; }
    }
    var mkey = midView ? dkey + ':midi' : dkey;
    var nd = P.cards.filter(function (c) { return done[mkey + ':' + c.id]; }).length;
    var nOpen = ORDER.filter(function (id) { return run.mk[id].U[t].length; }).length;
    var lab = n ? n + (n > 1 ? ' marchés à toucher' : ' marché à toucher') : 'Rien à faire';
    var none = 'Aucun achat, aucun stop à remonter, aucun ordre à poser : ' + (nOpen ? 'tes ' + nOpen + ' positions restent en place avec leurs stops.' : 'aucune position en cours.');
    var big, sub, chips = [];
    if (m.ph === 'jour') {
      big = 'Ce soir : ' + lab;
      sub = 'Aperçu avec les cours du moment (différés de 10 à 20 min) : la liste peut encore changer. Ordres définitifs à partir de ' + hm(m.win) + ', à passer avant ' + hm(m.cl) + '.';
      chips.push('<span class="chip">' + ico('clock') + 'Dans ' + dur(m.win - m.now) + '</span>');
    } else if (m.ph === 'fenetre') {
      big = 'C\'est l\'heure : ' + lab;
      sub = n ? 'Passe ces ordres sur MT5 avant ' + hm(m.cl) + ' (clôture de New York), puis coche-les.' : none;
      chips.push('<span class="chip">' + ico('clock') + 'Clôture dans ' + dur(m.cl - m.now) + '</span>');
    } else if (m.ph === 'apres') {
      big = 'Clôture passée : ' + lab;
      sub = n ? 'Si ce n\'est pas fait, passe-les maintenant : les CFD restent ouverts jusqu\'à 23 h environ. Les cours officiels arrivent dans la soirée et confirment la liste.' : none;
    } else if (m.ph === 'officiel') {
      big = 'Ce soir : ' + lab;
      sub = n ? 'Calculés avec les cours de clôture officiels. S\'ils sont passés, rien d\'autre à faire jusqu\'à la prochaine séance (' + longDay(m.next) + ').' : none + ' Prochaine séance : ' + dot(longDay(m.next));
    } else {
      big = 'Pas de séance aujourd\'hui';
      sub = 'Prochaine séance : ' + longDay(m.next) + ', ordres à passer avant ' + hm(closeUTC(m.next)) + '. Ci-dessous, les ordres du dernier soir (' + longDay(day) + ') : vérifie qu\'ils ont bien été passés.';
    }
    if (midView) {
      big = 'Rachat de midi : ' + n + (n > 1 ? ' marchés à acheter' : ' marché à acheter');
      sub = 'FundedNext a fermé les positions à la fin du cycle, hier soir. Rachète pendant la journée, de préférence entre 10 h 30 et 16 h (la pause de midi convient), puis coche chaque achat : l\'appli garde les niveaux affichés à ce moment-là.';
      chips = ['<span class="chip">' + ico('clock') + 'Ordres du soir à ' + hm(m.win) + '</span>'];
    }
    if (fresh) {
      var wn = closeUTC(m.next) - 20 * 60000;
      if (m.ph === 'repos') { big = 'Compte neuf : premiers ordres le ' + longDay(m.next); sub = 'Ton compte démarre sans position. Le ' + longDay(m.next) + ', entre ' + hm(wn) + ' et ' + hm(closeUTC(m.next)) + ', l\'appli te donnera un achat sur chacun des 4 marchés, avec son stop et son ordre de renfort.'; }
      else big = 'Compte neuf : ' + (n ? 'premiers achats ce soir' : 'rien à acheter ce soir');
    }
    chips.unshift('<span class="chip">' + ico(cfg.phase === 'challenge' ? 'flag' : 'check') + (cfg.phase === 'challenge' ? 'Challenge · risque 3,5 %' : 'Compte financé · risque 1,5 %') + '</span>');
    if (midView) chips.push('<span class="chip">' + ico('buy') + 'Rachat de midi</span>');
    if (fresh) chips.push('<span class="chip">' + ico('alert') + 'Compte pas encore démarré</span>');
    else {
      if (!midView) chips.push('<span class="chip">' + ico('para') + nOpen + ' sur 4 en position</span>');
      if (cfg.phase === 'challenge') chips.push('<span class="chip">' + ico('flag') + 'Estimé ' + usd(est) + ' / ' + usd(goal) + '</span>');
      else if (ce !== null) chips.push('<span class="chip">' + ico('clock') + 'Fin du cycle : ' + shortDay(dayAt(run, ce)) + '</span>');
    }
    if (m.late) chips.push('<span class="chip">' + ico('alert') + 'Cours officiels en retard</span>');
    var tl = '', stp = { jour: 0, fenetre: 1, apres: 2, officiel: 3 }[m.ph];
    if (stp !== undefined) {
      var w0 = m.cl - 20 * 60000;
      tl = '<div class="tl">' + [['Aperçu', 'avant ' + hm(w0)], ['Ordres', hm(w0) + ' – ' + hm(m.cl)], ['Clôture', 'CFD ouverts jusqu\'à 23 h'], ['Officiel', 'liste confirmée']]
        .map(function (x, i) { return '<div class="' + (i < stp ? 'done' : i === stp ? 'now' : '') + '"><b>' + x[0] + '</b>' + x[1] + '</div>'; }).join('') + '</div>';
    }
    $('s-hero').innerHTML = '<div class="card-head"><h3>' + (m.ph === 'repos' ? 'Dernier soir · ' + longDay(day) : longDay(day)) + '</h3></div>' +
      '<div class="big">' + esc(big) + '</div><p>' + esc(sub) + '</p><div class="chips">' + chips.join('') + '</div>' + tl;
    $('s-mk').innerHTML = ORDER.map(function (id) { return mkTile(run, t, id); }).join('');

    // risque
    var rk = riskAt(run, t), top = Math.max(0.04, rk.day * 1.1), segs = '', leg = '';
    ORDER.forEach(function (id) {
      var v = rk.by[id] || 0;
      if (v > 0) segs += '<i style="width:' + (v / top * 100).toFixed(2) + '%;background:' + MKC[id] + '"></i>';
      leg += '<span><span class="mdot ' + id + '"></span>' + esc(MK[id].n) + '<b>' + (v > 0 ? upct(v, 2) : '—') + '</b></span>';
    });
    $('s-risk').innerHTML = '<div class="card-head"><h2>Si tout touche son stop</h2><span class="small">perte du jour, depuis le solde du matin</span></div>' +
      '<div class="rv' + (rk.day > 0.03 ? ' neg' : '') + '">' + upct(rk.day, 2) + '<small>du compte · ' + usd(rk.day * cfg.size) + ' · plafond du réglage ' + upct(PH().cap, 2) + '</small></div>' +
      '<div class="rbar" role="img" aria-label="Perte si tous les stops sont touchés, par marché, face à la limite du jour de 3 %">' + segs + '<span class="lim" style="left:' + (0.03 / top * 100).toFixed(1) + '%"></span></div>' +
      '<div class="rscale"><span class="l" style="left:' + (0.03 / top * 100).toFixed(1) + '%">limite du jour 3 %</span></div>' +
      '<div class="rleg">' + leg + '</div>' +
      '<dl class="rows"><div><dt>Résultat latent ce soir</dt><dd' + (rk.flo < 0 ? ' class="neg"' : '') + '>' + (rk.flo < 0 ? '−' : '+') + upct(Math.abs(rk.flo), 2) + ' <span class="small">' + (rk.flo < 0 ? '(compté dès demain matin)' : '(un gain latent rendu ne compte pas)') + '</span></dd></div>' +
      '<div><dt>Depuis le cours de ce soir</dt><dd>' + upct(rk.now, 2) + ' <span class="small">(gains latents rendus compris)</span></dd></div>' +
      '<div><dt>Positions ouvertes</dt><dd>' + rk.n + ' sur 4</dd></div><div><dt>Exposition</dt><dd>' + nf(rk.gross, 2) + ' fois le compte</dd></div></dl>';

    // ordres
    var head = '<div class="card-head"><h2>' + (midView ? 'Rachat de midi' : fresh ? 'Premiers ordres' : m.ph === 'repos' ? 'Ordres du ' + longDay(day) : 'Ordres à passer') + '</h2>' + (n ? '<span class="small">' + nd + ' sur ' + n + ' fait' + (nd > 1 ? 's' : '') + '</span>' : '') + '</div>';
    var body = n ? '<div class="orders">' + P.cards.map(function (c) { return orderCard(run, t, c, mkey); }).join('') + '</div><div class="prog"><i style="width:' + (nd / n * 100).toFixed(0) + '%"></i></div>'
      : '<div class="empty">' + ico('check') + '<span><b>Rien à faire ce soir.</b> ' + esc(none) + '</span></div>';
    var rest = ORDER.filter(function (id) { return run.mk[id].U[t].length && !P.cards.some(function (c) { return c.id === id; }); });
    if (fresh && m.ph === 'repos') body = '<div class="empty">' + ico('clock') + '<span><b>Compte pas encore démarré.</b> Les premiers ordres s\'afficheront le ' + longDay(m.next) + ' (aperçu dans la journée, ordres définitifs à ' + hm(closeUTC(m.next) - 20 * 60000) + ').</span></div>';
    else if (fresh && n) body += '<div class="startbox"><span>Ordres passés sur MT5 ? L\'appli suivra ce compte à partir de ce soir.</span><button type="button" class="btn acc" data-start="' + dkey + '">' + ico('check') + 'J\'ai passé mes premiers ordres</button></div>';
    if (midView) body += '<div class="startbox"><span>Pas possible aujourd\'hui ? L\'appli donnera les achats ce soir, à partir de ' + hm(m.win) + ' (un peu moins bien en moyenne).</span><button type="button" class="btn" data-midskip="' + dkey + '">Acheter ce soir à la place</button></div>';
    if (n && rest.length && !midView) body += '<p class="muted">' + rest.map(function (id) { return MK[id].n; }).join(', ') + ' : rien à faire, ' + (rest.length > 1 ? 'les positions restent' : 'la position reste') + ' en place (détail dans Positions).</p>';
    $('s-orders').innerHTML = head + body; keepOpen($('s-orders'));

    // à savoir
    var notes = [], auj = m.ph === 'repos' ? 'le ' + shortDay(day) : 'aujourd\'hui';
    var cycSeen = false;
    if (midView) notes.push(['warn', 'clock', '<b>Rachat de midi.</b> Au labo (vrais prix MT5), racheter pendant la journée plutôt que le soir a rapporté environ 1 700 $ de plus en 4 ans (comptes achetés en 2017–2022), sans plus de comptes cramés ; avant 10 h 30 (8 h), plus de comptes cramés. Volumes et stops calculés au cours du moment' + (m.now < openUTC(day) ? ' ; S&P 500 et Dow estimés avec leurs contrats à terme (New York ouvre à ' + hm(openUTC(day)) + ')' : '') + '. Garde les niveaux affichés quand tu coches.']);
    else if (mdDay && mskip) notes.push(['', 'info', '<b>Rachat de midi passé aujourd\'hui</b> : les achats se font ce soir.' + (m.ph === 'jour' ? ' <button type="button" class="btn" data-midback="' + dkey + '">Revenir au rachat de midi</button>' : '')]);
    else if (mdDay) {
      var got = ORDER.filter(function (id) { return mrec && mrec[id]; }), miss = ORDER.filter(function (id) { return !(mrec && mrec[id]) && run.mk[id].events.some(function (e) { return e.t === t && e.type === 'open'; }); });
      if (got.length) notes.push(['ok', 'check', '<b>Rachat de midi noté</b> (' + got.map(function (id) { return MK[id].n; }).join(', ') + ') : ce soir, seulement les stops à remonter et les renforts à reposer.']);
      if (miss.length && m.ph !== 'jour') notes.push(['warn', 'alert', '<b>' + miss.map(function (id) { return MK[id].n; }).join(', ') + ' : rachat de midi pas noté</b>, achat ce soir. Si tu as déjà racheté sans cocher, garde ta position MT5 et pose seulement le stop et le renfort indiqués.']);
    }
    if (fresh) notes.push(['warn', 'alert', '<b>Compte pas encore démarré.</b> L\'appli part d\'un compte sans position : le premier soir, un achat sur chacun des 4 marchés. Une fois les ordres passés, appuie sur « J\'ai passé mes premiers ordres » (ou indique la date dans Compte). Si ton compte a déjà des positions, indique son premier soir dans Compte.']);
    else if (cfg.phase === 'challenge') {
      if (est >= goal) notes.push(['crit', 'flag', '<b>Objectif du challenge atteint (estimation : ' + usd(est) + ').</b> Regarde l\'équité sur MT5 : si elle dépasse ' + usd(goal) + ', ferme toutes les positions ce soir et supprime les ordres en attente. FundedNext ne compte l\'objectif que sur les trades fermés.']);
      else notes.push([est >= 1.07 * cfg.size ? 'warn' : '', 'flag', '<b>Objectif : ' + usd(goal) + ' sur les trades fermés</b> (estimé ce soir : ' + usd(est) + '). Dès que l\'équité MT5 dépasse ' + usd(goal) + ', ferme toutes les positions : le challenge est réussi.']);
    } else if (ce !== null && ce !== t) notes.push(['', 'clock', '<b>Cycle FundedNext : fin le ' + dot(longDay(dayAt(run, ce))) + '</b> À la fin de chaque cycle de 5 jours de bourse, FundedNext ferme toutes les positions (retrait possible s\'il est gagnant) ; le moteur rachète ' + (useMidi() ? 'le lendemain pendant la journée' : 'le soir suivant') + '. Vérifie la date de fin dans ton tableau de bord FundedNext.']);
    P.info.forEach(function (x) {
      var nm = '<b>' + MK[x.id].n + ' (' + x.id + ')';
      if (x.kind === 'cycle') {
        if (!cycSeen) notes.push(['warn', 'alert', '<b>Fin du cycle FundedNext ' + (m.ph === 'repos' ? dot('le ' + shortDay(day)) : 'ce soir.') + '</b> FundedNext ferme toutes les positions à la fin du cycle : rien à acheter ce soir-là, supprime seulement les ordres de renfort en attente. ' +
          (useMidi() ? '<b>Rachat des 4 marchés le ' + longDay(nextTrading(day)) + ' pendant la journée</b>, de préférence entre 10 h 30 et 16 h : l\'appli affichera les achats.' : 'Le moteur rachète les 4 marchés le soir suivant.')]);
        cycSeen = true;
      } else if (x.kind === 'stop') {
        var re = reentry(run, x.id, t);
        notes.push(['warn', 'stop', nm + ' : stop touché ' + auj + '.</b> MT5 a fermé la position (' + lotsW(totQ(x.U0) + (x.add ? x.add.q : 0)) + '). ' + (re && re.day ? 'Nouvelle entrée prévue le ' + dot(longDay(re.day)) : '') +
          ' Si MT5 ne l\'a pas fermée, corrige-le dans Positions.']);
      } else notes.push(['ok', 'pend', nm + ' : renfort déclenché ' + auj + '.</b> L\'ordre Buy Stop a été exécuté (' + lotsW(x.ev.q) + ') : MT5 a ajouté une ligne avec le même stop. Si ce n\'est pas le cas sur MT5, corrige-le dans Positions.']);
    });
    ORDER.forEach(function (id) {
      var re = reentry(run, id, t);
      if (re && re.day && !P.info.some(function (x) { return x.id === id && x.kind === 'stop'; })) notes.push(['', 'wait', '<b>' + MK[id].n + ' : à l\'écart jusqu\'au ' + longDay(re.day) + '</b> (stop touché le ' + shortDay(re.stopDay) + ' ; le moteur attend 5 séances avant de racheter).']);
    });
    if (rk.day > 0.03) notes.push(['warn', 'alert', '<b>Si tous les stops sautaient demain, la journée coûterait ' + upct(rk.day, 2) + '</b> depuis le solde du matin, au-delà de la limite de 3 % du 1-Step. C\'est un risque du réglage testé (tous les marchés à leur stop en même temps) : ne pas ajouter de position hors moteur.']);
    if (rk.flo <= -0.02) notes.push([rk.flo <= -0.025 ? 'crit' : 'warn', 'alert', '<b>Pertes latentes ce soir : −' + upct(-rk.flo, 2) + ' du compte.</b> FundedNext les compte en entier dans la perte de demain : la journée démarre déjà à −' + upct(-rk.flo, 2) + ', il reste ' + upct(Math.max(0, 0.03 + rk.flo), 2) + ' avant la limite de 3 %. Le moteur en tient compte dans ses simulations ; ne garde aucune position hors moteur.']);
    var le = lastEntry(run);
    if (le >= 0) {
      var gap = Math.round((day - dayOf(run, le)) * 1);
      if (gap >= 40) notes.push([gap >= 50 ? 'crit' : 'warn', 'clock', '<b>' + gap + ' jours sans nouveau trade</b> (dernier achat ou renfort le ' + shortDay(dayOf(run, le)) + '). FundedNext désactive un compte après 60 jours sans trade : le prochain achat ou renfort du moteur remet le compteur à zéro.']);
    }
    if (m.late) notes.push(['warn', 'alert', '<b>Cours officiels en retard</b> (dernier : ' + longDay(m.L) + '). Les ordres sont calculés avec les cours du moment ; ils seront confirmés à l\'arrivée des cours officiels.']);
    if (m.pend.length && !S.quotes) notes.push(['warn', 'alert', '<b>Cours du moment indisponibles.</b> Nouvel essai chaque minute.']);
    if (!goldRatio()) notes.push(['warn', 'alert', '<b>Or : niveaux sur le contrat à terme</b> (cours au comptant indisponibles). Sur MT5, l\'or au comptant cote un peu plus bas : attends le prochain rafraîchissement.']);
    var cl = closeUTC(m.next), early = EARLY.indexOf(ds(m.next)) >= 0;
    if (hm(cl) !== '22 h 00') notes.push([early ? 'warn' : '', 'clock', '<b>Clôture de New York à ' + hm(cl) + '</b> (heure de Paris) le ' + longDay(m.next) + (early ? ' : séance courte.' : ' : décalage d\'heure d\'été entre l\'Europe et les États-Unis.')]);
    var seenH = false, seenE = false;
    for (var d = m.next + 1, k = 0; k < 7; d++, k++) {
      var w = new Date(d * DAY).getUTCDay();
      if (w === 0 || w === 6) continue;
      if (!seenH && HOLIDAYS.indexOf(ds(d)) >= 0) { seenH = true; notes.push(['', 'info', '<b>Bourse de New York fermée le ' + dot(longDay(d)) + '</b> Pas d\'ordre ce soir-là ; les positions et les ordres restent en place.']); }
      else if (!seenE && EARLY.indexOf(ds(d)) >= 0) { seenE = true; notes.push(['warn', 'clock', '<b>Séance courte le ' + longDay(d) + '</b> : clôture de New York à ' + hm(closeUTC(d)) + ' (heure de Paris), ordres à passer avant.']); }
    }
    notes.push(['', 'info', 'Les niveaux de l\'or sont ramenés au cours au comptant de MT5 ; ceux des indices sont ceux des indices au comptant (le DAX : sa clôture de 17 h 30). MT5 peut différer de quelques points : garde les niveaux indiqués.']);
    $('s-info').innerHTML = '<h2>À savoir ce soir</h2><ul class="notes">' + notes.map(function (x) { return '<li class="' + x[0] + '">' + ico(x[1]) + '<span>' + x[2] + '</span></li>'; }).join('') + '</ul>';
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-start]');
    if (!b) return;
    cfg.start = b.dataset.start; store.set('cfg', cfg); recompute(); render(); toast('Compte démarré le ' + shortDay(dn(cfg.start)));
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-done]');
    if (!b) return;
    var k = b.dataset.done;
    if (done[k]) delete done[k]; else done[k] = b.dataset.in ? 2 : 1;
    var mm = /^(\d{4}-\d\d-\d\d):midi:(\w+)$/.exec(k);
    if (mm) midRecord(mm[1], mm[2], !!done[k]);
    var keep = {}, lim = ds(parisToday() - 70);
    Object.keys(done).forEach(function (x) { if (x.slice(0, 10) >= lim) keep[x] = done[x]; });
    done = keep; store.set('done', done); render();
  });

  function midRecord(dkey, id, on) {                                  // rachat de midi coché : prix, stop et volume affichés à ce moment-là
    var run = S.run, t = run ? run.T - 1 : -1, o = run ? run.mk[id].events.filter(function (e) { return e.t === t && e.type === 'open' && e.midi; })[0] : null;
    var r = mids[dkey] && !mids[dkey].skip ? mids[dkey] : {};
    if (on && o) r[id] = { px: o.raw, S: o.S, q: o.q }; else delete r[id];
    if (Object.keys(r).length) mids[dkey] = r; else delete mids[dkey];
    store.set('mid', mids);
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-midskip], [data-midback]');
    if (!b) return;
    if (b.dataset.midskip) { mids[b.dataset.midskip] = { skip: 1 }; toast('Achats ce soir'); }
    else { delete mids[b.dataset.midback]; toast('Rachat de midi'); }
    store.set('mid', mids); render();
  });

  /* ---- Positions ---- */
  function renderPos() {
    var run = S.run || S.off, t = run.T - 1, day = dayOf(run, t), html = '';
    if (!cfg.start && S.mom.ph === 'repos') { $('p-grid').innerHTML = '<article class="card s12 note-card">' + ico('alert') + '<span><b>Compte pas encore démarré : aucune position.</b> Les premiers ordres s\'afficheront dans Ce soir le ' + dot(longDay(S.mom.next)) + '</span></article>'; return; }
    if (!cfg.start) html += '<article class="card s12 note-card">' + ico('alert') + '<span><b>Compte pas encore démarré.</b> Ci-dessous, les positions prévues après les premiers ordres de ce soir (voir Ce soir).</span></article>';
    ORDER.forEach(function (id) {
      var m = MK[id], r = run.mk[id], U = r.U[t], S1 = r.S[t], C = r.X.c[t], fx = r.X.fx[t], L = cfg.ct[id], re = reentry(run, id, t);
      var st = U.length ? '<span class="state on">En position · ' + U.length + (U.length > 1 ? ' lignes' : ' ligne') + '</span>' : re && re.day ? '<span class="state wait">À l\'écart</span>' : '<span class="state">Sans position</span>';
      var body = '';
      if (U.length) {
        var q = totQ(U), pnl = 0, risk = 0;
        U.forEach(function (u) { pnl += u.q * L * (C - u.e) * fx; risk += u.q * L * Math.max(0, u.e - S1) * fx; });
        var N1 = r.NXT[t], Q1 = r.NQ[t], gap = C - S1;
        body += ladder(id, r, t) + '<table class="lines"><thead><tr><th>Ligne</th><th class="r">Lots</th><th class="r">Entrée</th><th class="r">Date</th></tr></thead><tbody>' +
          U.map(function (u, i) { return '<tr><td>' + (i ? 'Renfort ' + i : 'Achat') + '</td><td class="r">' + lotTxt(u.q) + '</td><td class="r">' + pxf(id, lvl(id, u.e)) + '</td><td class="r">' + shortDay(dayOf(run, u.t)) + '</td></tr>'; }).join('') + '</tbody></table>' +
          '<dl class="rows"><div><dt>Stop (S/L)</dt><dd>' + pxPill(id, S1) + '</dd></div>' +
          '<div><dt>Distance au cours</dt><dd>' + nf(lvl(id, gap), id === 'XAUUSD' ? 2 : 1) + ' ' + m.u + ' (' + upct(gap / C, 2) + ')</dd></div>' +
          '<div><dt>Renfort en attente</dt><dd>' + (U.length >= E.MAXU ? 'aucun (3 lignes)' : Q1 > 0 && N1 === N1 ? 'Buy Stop ' + lotTxt(Q1) + ' à ' + pxPill(id, N1) : 'aucun (plafond de risque)') + '</dd></div>' +
          '<div><dt>Gain en cours (estimé)</dt><dd class="' + (pnl >= 0 ? 'pos' : 'neg') + '">' + sUsd(pnl) + '</dd></div>' +
          '<div><dt>Perte si le stop est touché</dt><dd>' + usd(Math.max(0, risk)) + ' depuis les entrées</dd></div>' +
          '<div><dt>2 ATR (distance de stop)</dt><dd>' + nf(lvl(id, 2 * r.ATR[t]), id === 'XAUUSD' ? 2 : 1) + ' ' + m.u + '</dd></div></dl>';
        var acts = [{ k: 'open', q: q, sl: S1 }];
        if (U.length < E.MAXU && Q1 > 0 && N1 === N1) acts.push({ k: 'pend', q: Q1, lvl: N1, sl: S1 });
        body += mt5Guide(id, acts, 'position absente de ton MT5 ?', 'n:' + id, 'Nouveau compte ou position absente de ton MT5 : ouvre-la en une ligne avec le total des lots.');
      } else if (re && re.day) {
        body += '<p class="muted">Stop touché le ' + dot(longDay(re.stopDay)) + ' Le moteur attend 5 séances : nouvelle entrée prévue le <b>' + longDay(re.day) + '</b>, au cours du soir, avec un stop à 2 ATR.</p>';
      } else body += '<p class="muted">Pas de position : entrée au prochain soir de séance.</p>';
      // corrections
      var recent = r.events.filter(function (e) { return e.t > t - 15 && (e.type === 'stop' || (e.type === 'add' && !e.mkt)); }).reverse();
      var f = fixes[id] || {}, fk = Object.keys(f).sort().reverse();
      var fx2 = '<details class="fixbox" data-k="f:' + id + '"><summary>' + ico('edit') + 'MT5 a fait autre chose ?' + (fk.length ? ' (' + fk.length + ' correction' + (fk.length > 1 ? 's' : '') + ')' : '') + '</summary><div class="fx">' +
        '<p>L\'appli simule les stops et les renforts avec ses propres cours. Si MT5 a fait autrement, indique-le : le moteur repart de ton compte réel.</p>';
      if (U.length) {
        fx2 += '<div class="fixrow"><input type="date" id="fd-stop-' + id + '" value="' + ds(day) + '" max="' + ds(day) + '"><button class="btn warn" data-fix="stop" data-id="' + id + '">MT5 a fermé la position (stop touché)</button></div>';
        if (U.length < E.MAXU && r.NQ[t] > 0) fx2 += '<div class="fixrow"><input type="date" id="fd-add-' + id + '" value="' + ds(day) + '" max="' + ds(day) + '"><button class="btn" data-fix="add" data-id="' + id + '">Le renfort s\'est déclenché sur MT5</button></div>';
      }
      recent.forEach(function (e) {
        var d = ds(dayOf(run, e.t));
        if (f[d]) return;
        fx2 += '<div class="fixrow"><button class="btn" data-fix="' + (e.type === 'stop' ? 'nostop' : 'noadd') + '" data-id="' + id + '" data-day="' + d + '">' + (e.type === 'stop' ? 'Stop du ' + shortDay(dayOf(run, e.t)) + ' : MT5 n\'a pas fermé la position' : 'Renfort du ' + shortDay(dayOf(run, e.t)) + ' : pas déclenché sur MT5') + '</button></div>';
      });
      var lab = { stop: 'stop touché sur MT5', nostop: 'stop non touché sur MT5', add: 'renfort déclenché sur MT5', noadd: 'renfort non déclenché sur MT5' };
      fk.forEach(function (d) { fx2 += '<div class="fixrow"><span class="small">' + shortDay(dn(d)) + ' : ' + lab[f[d]] + '</span><button class="btn" data-unfix="' + d + '" data-id="' + id + '">Annuler</button></div>'; });
      fx2 += '</div></details>';
      html += '<article class="card s6 mkc"><div class="head"><h2><span class="mdot ' + id + '"></span>' + esc(m.n) + ' <span class="small" style="margin-left:6px">' + id + '</span></h2>' + st + '</div>' + body + fx2 + '</article>';
    });
    $('p-grid').innerHTML = html; keepOpen($('p-grid'));
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-fix],[data-unfix]');
    if (!b) return;
    var id = b.dataset.id;
    fixes[id] = fixes[id] || {};
    if (b.dataset.unfix) { delete fixes[id][b.dataset.unfix]; toast('Correction annulée'); }
    else {
      var type = b.dataset.fix, inp = $('fd-' + type + '-' + id), d = b.dataset.day || (inp && inp.value);
      if (!d) return;
      var all = S.D.days.concat(S.mom.pend), ok = all.indexOf(dn(d)) >= 0;
      if (!ok) { toast('Ce jour n\'est pas une séance de Bourse'); return; }
      fixes[id][d] = type; toast('Correction enregistrée');
    }
    store.set('fix', fixes); recompute(); render();
  });

  /* ---------- graphiques : SVG dessinés à la largeur de leur carte, bulle au survol (ou au toucher) ---------- */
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
      var tw = tip.offsetWidth, x = s.x * r.width / W, right = x > r.width / 2;     // bulle à côté du point touché, du côté où il y a la place
      tip.style.transform = right ? 'translateX(-100%)' : 'none';
      tip.style.left = (right ? Math.max(tw, x - 14) : Math.min(r.width - tw, x + 14)) + 'px';
      tip.style.top = (s.y !== undefined ? Math.max(0, Math.min(r.height - tip.offsetHeight, s.y * r.height / H - tip.offsetHeight / 2)) : 2) + 'px';
    };
    svg.addEventListener('pointermove', mv); svg.addEventListener('pointerdown', mv); svg.addEventListener('pointerleave', out);
  }
  function xTicks(xd, X, W, y) {
    var n = xd.length, out = '', pos = [], lab = [];
    if (xd[n - 1] - xd[0] > 800) {
      for (var i = 1; i < n; i++) if (yearOf(xd[i]) !== yearOf(xd[i - 1])) { pos.push(i); lab.push(yearOf(xd[i])); }
      var k = 1; while (pos.length / k * 44 > W - 80) k++;
      pos.forEach(function (p, j) { if (lab[j] % k === 0) out += '<text x="' + X(p).toFixed(1) + '" y="' + y + '" text-anchor="middle">' + lab[j] + '</text>'; });
    } else {
      for (i = 1; i < n; i++) { var a = new Date(xd[i] * DAY), b = new Date(xd[i - 1] * DAY); if (a.getUTCMonth() !== b.getUTCMonth()) { pos.push(i); lab.push(a.getUTCMonth() + 12 * a.getUTCFullYear()); } }
      var m = [1, 2, 3, 6, 12].filter(function (q) { return pos.length / q * 58 <= W - 80; })[0] || 12;
      pos.forEach(function (p, j) { var mo = lab[j] % 12; if (mo % m === 0) out += '<text x="' + X(p).toFixed(1) + '" y="' + y + '" text-anchor="middle">' + MOIS[mo] + (mo === 0 ? ' ' + Math.floor(lab[j] / 12) : '') + '</text>'; });
    }
    return out;
  }
  /* courbes : o = { x: jours, ys: [{ v, col, w, area }], h, zero, hl: [{ v, col }], bands: [{ a, b, fill }], marks: [{ i, v, col }], tip(i), yfmt, label } */
  function lineChart(el, o) {
    var W = Math.max(260, Math.round(el.clientWidth)), H = o.h || 220, pl = o.pl || 50, pr = 10, pt = 8, pb = 24, n = o.x.length, lo = Infinity, hi = -Infinity;
    o.ys.forEach(function (s) { for (var i = 0; i < n; i++) { var v = s.v[i]; if (v === v) { if (v < lo) lo = v; if (v > hi) hi = v; } } });
    (o.hl || []).forEach(function (h) { lo = Math.min(lo, h.v); hi = Math.max(hi, h.v); });
    if (o.zero) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
    var tk = niceTicks(lo, hi, H >= 170 ? 4 : 2); lo = tk[0]; hi = tk[tk.length - 1];
    var iw = W - pl - pr, ih = H - pt - pb, X = function (i) { return pl + (n > 1 ? i / (n - 1) : 0.5) * iw; }, Y = function (v) { return pt + (hi - v) / (hi - lo) * ih; }, g = '';
    (o.bands || []).forEach(function (b) { g += '<rect x="' + X(b.a).toFixed(1) + '" y="' + pt + '" width="' + Math.max(1, X(b.b) - X(b.a)).toFixed(1) + '" height="' + ih + '" style="fill:' + b.fill + '"/>'; });
    tk.forEach(function (v) { var y = Y(v).toFixed(1); g += '<line class="gl' + (v === 0 ? ' z' : '') + '" x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y + '" y2="' + y + '"/><text x="' + (pl - 8) + '" y="' + y + '" dy=".32em" text-anchor="end">' + (o.yfmt || kfmt)(v) + '</text>'; });
    g += xTicks(o.x, X, W, H - 5);
    (o.hl || []).forEach(function (h) { var y = Y(h.v).toFixed(1); g += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y + '" y2="' + y + '" style="stroke:' + h.col + '" stroke-width="1.5" stroke-dasharray="5 4"/>'; });
    o.ys.forEach(function (s) {
      var d = '', on = false, first = -1, lastI = -1;
      for (var i = 0; i < n; i++) { var v = s.v[i]; if (v !== v) { on = false; continue; } if (first < 0) first = i; lastI = i; d += (on ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); on = true; }
      if (!d) return;
      if (s.area) { var y0 = Y(Math.max(lo, Math.min(hi, 0))).toFixed(1); g += '<path d="' + d + 'L' + X(lastI).toFixed(1) + ' ' + y0 + 'L' + X(first).toFixed(1) + ' ' + y0 + 'Z" style="fill:' + s.area + '"/>'; }
      g += '<path d="' + d + '" fill="none" style="stroke:' + s.col + '" stroke-width="' + (s.w || 2) + '" stroke-linejoin="round" stroke-linecap="round"/>';
    });
    (o.marks || []).forEach(function (m) { g += '<circle cx="' + X(m.i).toFixed(1) + '" cy="' + Y(m.v).toFixed(1) + '" r="' + (m.r || 4.5) + '" style="fill:' + m.col + ';stroke:var(--card)" stroke-width="2"/>'; });
    var dots = o.ys.map(function (s) { return '<circle class="hd" r="4.5" cx="0" cy="0" style="fill:' + s.col + ';display:none"/>'; }).join('');
    el.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.label || '') + '">' + g + '<line class="xh" x1="0" x2="0" y1="' + pt + '" y2="' + (pt + ih) + '" style="display:none"/>' + dots +
      '<rect x="' + pl + '" y="0" width="' + iw + '" height="' + H + '" fill="transparent"/></svg><div class="tip"></div>';
    hover(el, W, H, function (px) { if (px < pl - 6) return null; return Math.max(0, Math.min(n - 1, Math.round((px - pl) / iw * (n - 1)))); }, function (i, svg) {
      var x = X(i).toFixed(1), xh = svg.querySelector('.xh'); xh.setAttribute('x1', x); xh.setAttribute('x2', x); xh.style.display = '';
      svg.querySelectorAll('.hd').forEach(function (c, k) { var v = o.ys[k].v[i]; c.setAttribute('cx', x); c.setAttribute('cy', v === v ? Y(v).toFixed(1) : 0); c.style.display = v === v ? '' : 'none'; });
      return { x: X(i), html: o.tip(i) };
    }, function (svg) { svg.querySelector('.xh').style.display = 'none'; svg.querySelectorAll('.hd').forEach(function (c) { c.style.display = 'none'; }); });
  }
  /* barres empilées (gains vers le haut, pertes vers le bas) : o = { labels, series: [{ name, col (texte ou fonction(i)), v }], tot, h, tip(i), yfmt, xlab(i) } */
  function barChart(el, o) {
    var W = Math.max(260, Math.round(el.clientWidth)), H = o.h || 240, pl = o.pl || 50, pr = 6, pt = 8, pb = 24, n = o.labels.length, lo = 0, hi = 0;
    for (var i = 0; i < n; i++) {
      var p = 0, q = 0; o.series.forEach(function (s) { var v = s.v[i] || 0; if (v > 0) p += v; else q += v; });
      hi = Math.max(hi, p); lo = Math.min(lo, q);
    }
    var tk = niceTicks(lo, hi, H >= 200 ? 4 : 3); lo = tk[0]; hi = tk[tk.length - 1];
    var iw = W - pl - pr, ih = H - pt - pb, band = iw / n, bw = Math.max(2, Math.min(34, band * (n > 30 ? 0.86 : 0.64)));
    var X = function (k) { return pl + band * (k + 0.5); }, Y = function (v) { return pt + (hi - v) / (hi - lo) * ih; }, g = '';
    tk.forEach(function (v) { var y = Y(v).toFixed(1); g += '<line class="gl' + (v === 0 ? ' z' : '') + '" x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y + '" y2="' + y + '"/><text x="' + (pl - 8) + '" y="' + y + '" dy=".32em" text-anchor="end">' + (o.yfmt || kfmt)(v) + '</text>'; });
    var every = Math.max(1, Math.ceil(n * (o.lw || 34) / iw));
    for (i = 0; i < n; i++) {
      var up = 0, dn = 0, b = '<g class="bc" data-i="' + i + '">';
      o.series.forEach(function (s) {
        var v = s.v[i] || 0, col = typeof s.col === 'function' ? s.col(i) : s.col; if (!v) return;
        var y0 = v > 0 ? Y(up + v) : Y(dn), hh = Math.abs(Y(0) - Y(Math.abs(v)));
        if (v > 0) up += v; else dn += v;
        b += '<rect x="' + (X(i) - bw / 2).toFixed(1) + '" y="' + y0.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(0.8, hh).toFixed(1) + '" rx="' + (bw > 10 ? 2.5 : 0.8) + '" style="fill:' + col + ';stroke:var(--card)" stroke-width="' + (n > 30 ? 0 : 1) + '"/>';
      });
      if (o.tot) b += '<circle cx="' + X(i).toFixed(1) + '" cy="' + Y(o.tot[i]).toFixed(1) + '" r="4" style="fill:var(--ink);stroke:var(--card)" stroke-width="2"/>';
      g += b + '</g>';
      if (i % every === 0) g += '<text x="' + X(i).toFixed(1) + '" y="' + (H - 5) + '" text-anchor="middle">' + (o.xlab ? o.xlab(i) : o.labels[i]) + '</text>';
    }
    el.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.label || '') + '">' + g + '<rect x="' + pl + '" y="0" width="' + iw + '" height="' + H + '" fill="transparent"/></svg><div class="tip"></div>';
    hover(el, W, H, function (px) { var k = Math.floor((px - pl) / band); return k >= 0 && k < n ? k : null; }, function (k, svg) {
      svg.querySelectorAll('.bc').forEach(function (gg) { gg.classList.toggle('dim', +gg.dataset.i !== k); });
      return { x: X(k), html: o.tip(k) };
    }, function (svg) { svg.querySelectorAll('.bc').forEach(function (gg) { gg.classList.remove('dim'); }); });
  }
  /* carte de chaleur mois par mois : o = { rows (années), val(r, c), max, tip(r, c) } */
  var divCol = function (v, max) { var f = Math.min(1, Math.abs(v) / (max || 1)); return 'color-mix(in srgb,' + (v >= 0 ? 'var(--div-pos)' : 'var(--div-neg)') + ' ' + Math.round(12 + 88 * Math.sqrt(f)) + '%,var(--div-mid))'; };
  function heatChart(el, o) {
    var W = Math.max(260, Math.round(el.clientWidth)), pl = 42, pt = 18, cw = (W - pl) / 12, ch = Math.max(16, Math.min(24, cw * 0.55)), nr = o.rows.length, H = pt + nr * ch + 2, g = '';
    'JFMAMJJASOND'.split('').forEach(function (c, k) { g += '<text x="' + (pl + cw * (k + 0.5)).toFixed(1) + '" y="11" text-anchor="middle">' + c + '</text>'; });
    o.rows.forEach(function (y, r) {
      g += '<text x="' + (pl - 8) + '" y="' + (pt + ch * (r + 0.5)).toFixed(1) + '" dy=".32em" text-anchor="end">' + y + '</text>';
      for (var c = 0; c < 12; c++) {
        var v = o.val(r, c), x = pl + c * cw + 1.5, yy = pt + r * ch + 1.5;
        g += v === v ? '<rect x="' + x.toFixed(1) + '" y="' + yy.toFixed(1) + '" width="' + (cw - 3).toFixed(1) + '" height="' + (ch - 3).toFixed(1) + '" rx="3" style="fill:' + divCol(v, o.max) + '"/>'
          : '<rect x="' + x.toFixed(1) + '" y="' + yy.toFixed(1) + '" width="' + (cw - 3).toFixed(1) + '" height="' + (ch - 3).toFixed(1) + '" rx="3" fill="none" style="stroke:var(--line)"/>';
      }
    });
    el.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.label || '') + '">' + g + '<rect class="hc" x="0" y="0" style="display:none;stroke:var(--ink)" width="' + (cw - 1).toFixed(1) + '" height="' + (ch - 1).toFixed(1) + '" rx="4" fill="none" stroke-width="2"/></svg><div class="tip"></div>';
    hover(el, W, H, function (px, py) {
      var c = Math.floor((px - pl) / cw), r = Math.floor((py - pt) / ch);
      return c >= 0 && c < 12 && r >= 0 && r < nr && o.val(r, c) === o.val(r, c) ? r * 12 + c : null;
    }, function (k, svg) {
      var r = Math.floor(k / 12), c = k % 12, hc = svg.querySelector('.hc');
      hc.setAttribute('x', (pl + c * cw + 1).toFixed(1)); hc.setAttribute('y', (pt + r * ch + 1).toFixed(1)); hc.style.display = '';
      return { x: pl + cw * (c + 0.5), y: pt + r * ch, html: o.tip(r, c) };
    }, function (svg) { svg.querySelector('.hc').style.display = 'none'; });
  }
  var tipRow = function (col, name, val) { return '<div class="tr2"><i style="background:' + col + '"></i>' + name + '<span>' + val + '</span></div>'; };
  var legend = function (items) { return '<div class="legend">' + items.map(function (x) { return '<span><i class="' + (x[2] || '') + '" style="' + (x[2] === 'dash' ? 'border-color:' : 'background:') + x[0] + '"></i>' + x[1] + '</span>'; }).join('') + '</div>'; };

  /* ---------- moteur rejoué sans corrections, pour le bilan et la simulation ---------- */
  /* t0 : premier soir (compte sans position avant) ; compte financé : positions fermées par FundedNext tous les 5 jours de bourse */
  function getRun(size, phase, t0) {
    var k = size + '|' + phase + '|' + t0 + '|' + cfg.midi + '|' + ORDER.map(function (c) { return cfg.ct[c]; }).join(',');
    if (S.runsAt !== S.loadedAt) { S.runs = {}; S.runsAt = S.loadedAt; S.acc = null; }
    if (!S.runs[k]) {
      var r = E.run(S.D, { size: size, phase: phase, addMode: 'soir', minMove: MIN_MOVE, lot: cfg.ct, t0: t0, cycle: phase === 'finance', midi: phase === 'finance' && cfg.midi ? 'auto' : null }), T = r.T, R = new Float64Array(T), RL = new Float64Array(T);
      var BK = new Float64Array(T);                               // solde fermé du soir (sans le résultat latent des positions)
      ORDER.forEach(function (id) { var m = r.mk[id], L = cfg.ct[id]; for (var t = 0; t < T; t++) { var f = 0; (m.U[t] || []).forEach(function (u) { f += u.q * L * (m.X.c[t] - u.e) * m.X.fx[t]; }); BK[t] += m.EQ[t] - f; } });
      for (var t = 1; t < T; t++) { R[t] = (r.EQ[t] - r.EQ[t - 1]) / size; RL[t] = Math.min(0, (r.EL[t] - BK[t - 1]) / size); }
      r.R = R; r.RL = RL; S.runs[k] = r;
    }
    return S.runs[k];
  }
  function tradesOf(run) {
    if (run._tr) return run._tr;
    var t1 = run.T - 1, out = [];
    ORDER.forEach(function (id) {
      var r = run.mk[id], L = cfg.ct[id];
      r.trades.forEach(function (x) { out.push({ id: id, t0: x.t0, t1: x.t1, adds: x.adds, pnl: x.pnl, risk: x.risk0, why: x.why }); });
      if (r.open) { var C = r.X.c[t1], fx = r.X.fx[t1], p = 0; r.U[t1].forEach(function (u) { p += u.q * L * (C - u.e) * fx; }); out.push({ id: id, t0: r.open.t0, t1: null, adds: r.open.adds, pnl: p, risk: r.open.risk0 }); }
    });
    out.sort(function (a, b) { return b.t0 - a.t0; });
    return (run._tr = out);
  }
  var rOf = function (x) { return x.risk > 0 ? x.pnl / x.risk : 0; };
  var WHY = { cycle: 'fin de cycle', fin: 'objectif atteint', crame: 'compte cramé' };
  function tradeRow(x, tag) {
    var days = S.D.days, R = rOf(x), d0 = days[x.t0], d1 = x.t1 === null ? null : days[x.t1];
    return '<div class="trd"><span class="mdot ' + x.id + '"></span><div><b>' + esc(MK[x.id].n) + '</b>' + (tag ? ' <span class="sym">' + tag + '</span>' : '') +
      '<span class="d">' + shortDay(d0) + ' ' + yearOf(d0) + ' → ' + (d1 === null ? 'en cours' : shortDay(d1) + (yearOf(d1) !== yearOf(d0) ? ' ' + yearOf(d1) : '')) +
      (x.adds ? ' · ' + x.adds + ' renfort' + (x.adds > 1 ? 's' : '') : '') + (x.t1 !== null ? ' · ' + (x.t1 - x.t0) + ' séance' + (x.t1 - x.t0 > 1 ? 's' : '') : '') + (WHY[x.why] ? ' · ' + WHY[x.why] : '') + '</span></div>' +
      '<div class="v ' + (x.pnl >= 0 ? 'pos' : 'neg') + '">' + sUsd(x.pnl) + '<small>' + (R >= 0 ? '+' : '−') + nf(Math.abs(R), 1) + ' mise' + (Math.abs(R) >= 2 ? 's' : '') + '</small></div></div>';
  }
  var median = function (a) { var b = a.slice().sort(function (x, y) { return x - y; }), k = b.length; return k ? (k % 2 ? b[(k - 1) / 2] : (b[k / 2 - 1] + b[k / 2]) / 2) : 0; };
  var quant = function (a, q) { var b = a.slice().sort(function (x, y) { return x - y; }); return b.length ? b[Math.min(b.length - 1, Math.floor(q * b.length))] : 0; };
  var segBtns = function (el, items, cur, attr) { $(el).innerHTML = items.map(function (x) { return '<button type="button" ' + attr + '="' + x[0] + '" aria-pressed="' + (String(cur) === String(x[0])) + '">' + x[1] + '</button>'; }).join(''); };
  var periodTxt = function (i0) { return 'depuis le ' + fullDay(S.D.days[Math.min(S.D.days.length - 1, i0 + 1)]); };   // i0 : clôture de départ

  /* ---- Bilan ---- */
  /* comptes 1-Step achetés toutes les 2 semaines depuis 2009, gardés 4 ans : chaque compte démarre sans position (moteur relancé),
     règles FundedNext 2026 du compte financé (positions fermées tous les 5 jours de bourse, risque 3 % au plus) */
  function accStarts() {
    var key = cfg.size + '|' + cfg.swap + '|' + cfg.midi + '|' + ORDER.map(function (c) { return cfg.ct[c]; }).join(',');
    if (S.acc && S.acc.key === key) return S.acc;
    var days = S.D.days, n = days.length, f = fee(), out = [];
    var s0 = Math.max(25, days.findIndex(function (d) { return yearOf(d) >= 2009; }));
    for (var s = s0, e = s0; s < n; s += 10) {
      while (e < n && days[e] < days[s] + 1461) e++;
      if (e >= n) break;
      var sim = E.accounts(S.D, { size: cfg.size, fee: f, s0: s, e0: e, cycle: true, midi: !!cfg.midi, lot: cfg.ct, addMode: 'soir', minMove: MIN_MOVE });
      var ok = sim.events.filter(function (x) { return x.type === 'reussite'; })[0];
      var fp = sim.events.filter(function (x) { return x.type === 'paiement'; })[0], hz = [182, 365, 730, 1096].map(function (h) { var j = s + 1; while (j < e && days[j] < days[s] + h) j++; return sim.cash[j - s - 1]; });
      out.push({ s: s, net: sim.net + sim.rest, burnt: sim.burnt, pass: ok ? ok.t - s : null, paid: sim.paid, hz: hz, fp: fp ? (days[fp.t] - days[s]) / 30.44 : null });
    }
    return (S.acc = { key: key, list: out });
  }
  function renderBilan() {
    var ph = S.bphase || cfg.phase, per = S.bper || '2020', days = S.D.days;
    segBtns('b-phase', [['challenge', 'Réglage challenge · 3,5 %'], ['finance', 'Réglage financé · 1,5 %']], ph, 'data-bphase');
    segBtns('b-per', [['all', 'Depuis 2009'], ['2020', 'Depuis 2020'], ['5', '5 ans'], ['1', '12 mois']], per, 'data-bper');
    var t1 = days.length - 1, size = cfg.size, i0;
    if (per === 'all' || per === '2020') { var y0 = per === 'all' ? 2009 : 2020; i0 = days.findIndex(function (d) { return yearOf(d) >= y0; }); }
    else { var cut = days[t1] - 365 * +per; i0 = days.findIndex(function (d) { return d >= cut; }); }
    i0 = Math.max(25, i0 - 1);
    var run = getRun(cfg.size, ph, i0), T = run.T;                    // compte sans position au début de la période
    var n = t1 - i0 + 1, xd = days.slice(i0, t1 + 1), eq = [], dd = [], pk = 0, mdd = 0, mddT = i0, worst = 0, worstT = i0, n3 = 0;
    for (var t = i0; t <= t1; t++) {
      var v = run.EQ[t] - run.EQ[i0]; eq.push(v); pk = Math.max(pk, v); dd.push(v - pk);
      if (v - pk < mdd) { mdd = v - pk; mddT = t; }
      if (t > i0) { if (run.RL[t] < worst) { worst = run.RL[t]; worstT = t; } if (run.RL[t] <= -0.03) n3++; }
    }
    var gain = eq[n - 1], yrs = n / 252, tr = tradesOf(run).filter(function (x) { return x.t0 > i0; }), closed = tr.filter(function (x) { return x.t1 !== null; });
    var wins = closed.filter(function (x) { return x.pnl > 0; }), loss = closed.filter(function (x) { return x.pnl <= 0; });
    var avgR = function (a) { return a.length ? a.reduce(function (s, x) { return s + rOf(x); }, 0) / a.length : 0; };
    var phTxt = ph === 'challenge' ? 'réglage challenge (risque 3,5 %)' : 'réglage financé (risque 1,5 %, positions fermées tous les 5 jours)';
    $('b-hero').innerHTML = '<div class="card-head"><h3>Le moteur ' + periodTxt(i0) + '</h3><span class="small">' + usd(size) + ', ' + phTxt + '</span></div>' +
      '<div class="count">' + sUsd(gain) + '<small>' + (gain >= 0 ? '+' : '−') + upct(Math.abs(gain) / size, 0) + ' du compte</small></div>' +
      '<p>Le moteur seul, parti sans position au début de la période, sans les règles du compte (seuil de perte, retraits) : un compte qui garderait tout.' + (ph === 'finance' ? ' Comme sur un compte financé FundedNext, toutes les positions sont fermées à la fin de chaque cycle de 5 jours de bourse' + (cfg.midi ? ', rachat le lendemain (simulé au cours d\'ouverture de la séance, seul prix de la journée connu ici).' : '.') : '') + ' Les comptes FundedNext réels sont plus bas, dans « Comptes 1-Step ».' +
      (yearOf(days[i0 + 1]) < 2020 ? ' <b>Avant 2020, les cours gratuits de l\'or ont des trous</b> (journées sans amplitude) : stops trop serrés et positions trop grosses, ces années-là sont moins fiables.' : '') + '</p>' +
      '<div class="kpis">' +
      '<div><span>Par an</span><b>' + sUsd(gain / Math.max(yrs, 1 / 12)) + '</b><small>' + upct(gain / size / Math.max(yrs, 1 / 12), 1) + ' du compte</small></div>' +
      '<div><span>Pire recul</span><b class="neg">' + usd(mdd) + '</b><small>' + upct(-mdd / size, 1) + ' · ' + shortDay(days[mddT]) + ' ' + yearOf(days[mddT]) + '</small></div>' +
      '<div><span>Trades fermés</span><b>' + closed.length + '</b><small>' + (closed.length ? Math.round(wins.length / closed.length * 100) : 0) + ' % gagnants</small></div>' +
      '<div><span>Gagnant moyen</span><b class="pos">+' + nf(avgR(wins), 1) + ' mises</b><small>perdant : ' + nf(avgR(loss), 1).replace('-', '−') + ' mise</small></div>' +
      '<div><span>Pire journée</span><b class="neg">' + upct(worst, 2).replace('-', '−') + '</b><small>' + fullDay(days[worstT]) + '</small></div>' +
      '<div><span>Jours à −3 % ou pire</span><b>' + n3 + '</b><small>depuis le solde du matin (limite du 1-Step)</small></div></div>';

    // gain cumulé et recul
    $('b-curve').innerHTML = '<div class="card-head"><h2>Gain cumulé</h2><span class="small">en dollars, ' + periodTxt(i0) + '</span></div><div class="chart" id="b-eq"></div>' +
      '<p class="sublab">Recul depuis le plus haut</p><div class="chart" id="b-dd"></div>' +
      '<p class="muted">Le moteur reste longtemps sous son plus haut, puis le dépasse d\'un coup lors des fortes hausses : c\'est le prix d\'une méthode qui coupe vite les pertes et laisse courir les gains.</p>';
    var tipEq = function (i) { return '<b>' + fullDay(xd[i]) + '</b><br>Gain cumulé ' + sUsd(eq[i]) + '<br><span class="dimt">Recul ' + (dd[i] < 0 ? usd(dd[i]) + ' (' + upct(-dd[i] / size, 1) + ')' : 'aucun : plus haut') + '</span>'; };
    plot($('b-eq'), function (el) { lineChart(el, { x: xd, ys: [{ v: eq, col: 'var(--acc-t)', w: 2, area: 'var(--acc-soft)' }], h: 230, zero: true, tip: tipEq, label: 'Gain cumulé du moteur' }); });
    plot($('b-dd'), function (el) { lineChart(el, { x: xd, ys: [{ v: dd, col: 'var(--crit)', w: 1.5, area: 'var(--crit-bg)' }], h: 110, zero: true, tip: tipEq, label: 'Recul depuis le plus haut' }); });

    // année par année, par marché
    var Y = {}, ys = [];
    for (t = i0 + 1; t <= t1; t++) {
      var y = yearOf(days[t]);
      if (!Y[y]) { Y[y] = { tot: 0 }; ys.push(y); ORDER.forEach(function (id) { Y[y][id] = 0; }); }
      ORDER.forEach(function (id) { var e = run.mk[id].EQ; Y[y][id] += e[t] - e[t - 1]; });
      Y[y].tot += run.EQ[t] - run.EQ[t - 1];
    }
    var part = function (y) { var a = y === yearOf(days[i0 + 1]) && days[i0 + 1] > Date.UTC(y, 0, 8) / DAY, b = y === yearOf(days[t1]) && days[t1] < Date.UTC(y, 11, 24) / DAY; return a || b; };
    $('b-years').innerHTML = '<div class="card-head"><h2>Année par année</h2><span class="small">par marché, en dollars · point : total</span></div><div class="chart" id="b-yc"></div>' +
      legend(ORDER.map(function (id) { return [MKC[id], MK[id].n]; }).concat([['var(--ink)', 'total de l\'année', 'dot']])) +
      '<details class="tbl"><summary>Voir le tableau</summary><div class="scroll"><table class="ytab"><thead><tr><th>Année</th>' + ORDER.map(function (id) { return '<th>' + esc(MK[id].n) + '</th>'; }).join('') + '<th>Total</th></tr></thead><tbody>' +
      ys.slice().reverse().map(function (y) { return '<tr><td>' + y + (part(y) ? '*' : '') + '</td>' + ORDER.map(function (id) { return '<td class="' + (Y[y][id] >= 0 ? 'pos' : 'neg') + '">' + sUsd(Y[y][id]) + '</td>'; }).join('') + '<td class="' + (Y[y].tot >= 0 ? 'pos' : 'neg') + '"><b>' + sUsd(Y[y].tot) + '</b></td></tr>'; }).join('') +
      '</tbody></table></div>' + (ys.some(part) ? '<p class="muted">* année incomplète dans la période.</p>' : '') + '</details>';
    plot($('b-yc'), function (el) {
      barChart(el, { labels: ys, series: ORDER.map(function (id) { return { col: MKC[id], v: ys.map(function (y) { return Y[y][id]; }) }; }), tot: ys.map(function (y) { return Y[y].tot; }), h: 250, lw: 36,
        xlab: function (i) { return ys.length > 9 ? '’' + String(ys[i]).slice(2) : ys[i]; },
        tip: function (i) { var y = ys[i]; return '<b>' + y + (part(y) ? ' (incomplète)' : '') + '</b>' + ORDER.map(function (id) { return tipRow(MKC[id], MK[id].n, sUsd(Y[y][id])); }).join('') + '<div class="tr2"><i style="background:transparent;border:2px solid currentColor;border-radius:50%"></i><b>Total</b><span>' + sUsd(Y[y].tot) + '</span></div>'; },
        label: 'Gain par année et par marché' });
    });

    // trades en mises
    var B = [], lo = -1.5, st = 0.5, nb = 16;
    for (var k = 0; k < nb; k++) B.push({ a: lo + k * st, n: 0, s: 0 });
    closed.forEach(function (x) { var R = rOf(x), j = Math.max(0, Math.min(nb - 1, Math.floor((R - lo) / st))); B[j].n++; B[j].s += x.pnl; });
    var bl = function (b, j) { return j === nb - 1 ? (b.a >= 0 ? '+' : '') + nf(b.a, 1) + ' mises et plus' : 'de ' + (b.a > 0 ? '+' : b.a < 0 ? '−' : '') + nf(Math.abs(b.a), 1) + ' à ' + (b.a + st > 0 ? '+' : b.a + st < 0 ? '−' : '') + nf(Math.abs(b.a + st), 1) + ' mise'; };
    $('b-rdist').innerHTML = '<div class="card-head"><h2>Les trades en mises</h2><span class="small">' + closed.length + ' trades fermés</span></div><div class="chart" id="b-rc"></div>' +
      legend([['var(--div-neg)', 'trades perdants'], ['var(--div-pos)', 'trades gagnants']]) +
      '<p class="muted">Mise : perte si le stop de départ est touché. ' + (loss.length ? Math.round(loss.length / Math.max(1, closed.length) * 100) + ' % des trades perdent, en moyenne ' + nf(-avgR(loss), 1) + ' mise' : '') + (wins.length ? ' ; les gagnants rapportent en moyenne ' + nf(avgR(wins), 1) + ' mises' + (B[nb - 1].n ? ', et ' + B[nb - 1].n + ' trade' + (B[nb - 1].n > 1 ? 's' : '') + ' plus de 6 mises.' : '.') : '') + ' Un stop remonté au-dessus de l\'entrée ferme parfois un trade en léger gain.</p>';
    plot($('b-rc'), function (el) {
      barChart(el, { labels: B.map(function (b) { return b.a; }), series: [{ col: function (i) { return B[i].a < 0 ? 'var(--div-neg)' : 'var(--div-pos)'; }, v: B.map(function (b) { return b.n; }) }], h: 230, pl: 34, lw: 30,
        yfmt: function (v) { return nf(v, 0); }, xlab: function (i) { var a = B[i].a; return a === Math.round(a) ? (a > 0 ? '+' : a < 0 ? '−' : '') + nf(Math.abs(a), 0) : ''; },
        tip: function (i) { var b = B[i]; return '<b>' + bl(b, i) + '</b><br>' + b.n + ' trade' + (b.n > 1 ? 's' : '') + ' · ' + sUsd(b.s); }, label: 'Répartition des trades selon leur résultat en mises' });
    });

    // mois par mois
    var Mo = {}, yrsM = [], mx = 0;
    for (t = i0 + 1; t <= t1; t++) { var dd0 = new Date(days[t] * DAY), kk = dd0.getUTCFullYear() * 12 + dd0.getUTCMonth(); Mo[kk] = (Mo[kk] || 0) + run.EQ[t] - run.EQ[t - 1]; }
    Object.keys(Mo).forEach(function (kk) { var y = Math.floor(kk / 12); if (yrsM.indexOf(y) < 0) yrsM.push(y); mx = Math.max(mx, Math.abs(Mo[kk])); });
    yrsM.sort(function (a, b) { return b - a; });
    var mv = Object.keys(Mo).map(function (kk) { return Mo[kk]; }), mpos = mv.filter(function (x) { return x > 0; }).length;
    $('b-heat').innerHTML = '<div class="card-head"><h2>Mois par mois</h2><span class="small">' + mpos + ' mois gagnants sur ' + mv.length + ' (' + Math.round(mpos / Math.max(1, mv.length) * 100) + ' %)</span></div><div class="chart" id="b-hm"></div>' +
      '<div class="legend"><span><i style="background:var(--div-neg)"></i>perte</span><span><i style="background:var(--div-mid);outline:1px solid var(--line-2)"></i>proche de 0</span><span><i style="background:var(--div-pos)"></i>gain</span><span class="small">plus la couleur est franche, plus le mois est fort (jusqu\'à ' + usd(mx) + ')</span></div>';
    plot($('b-hm'), function (el) {
      heatChart(el, { rows: yrsM, max: mx, val: function (r, c) { var v = Mo[yrsM[r] * 12 + c]; return v === undefined ? NaN : v; },
        tip: function (r, c) { var v = Mo[yrsM[r] * 12 + c]; return '<b>' + MOIS_L[c] + ' ' + yrsM[r] + '</b><br>' + sUsd(v) + ' (' + (v >= 0 ? '+' : '−') + upct(Math.abs(v) / size, 1) + ')'; }, label: 'Gain mois par mois' });
    });

    // par marché
    var rowsM = ORDER.map(function (id) {
      var a = closed.filter(function (x) { return x.id === id; }), w = a.filter(function (x) { return x.pnl > 0; }).length, g = 0, e = run.mk[id].EQ;
      g = e[t1] - e[i0];
      var best = a.reduce(function (m, x) { return x.pnl > m ? x.pnl : m; }, 0), dur = a.length ? a.reduce(function (s, x) { return s + x.t1 - x.t0; }, 0) / a.length : 0;
      var adds = a.length ? a.reduce(function (s, x) { return s + x.adds; }, 0) / a.length : 0;
      return '<tr><td><span class="mdot ' + id + '" style="margin-right:8px"></span>' + esc(MK[id].n) + '</td><td class="r">' + a.length + '</td><td class="r">' + (a.length ? Math.round(w / a.length * 100) : 0) + ' %</td><td class="r ' + (g >= 0 ? 'pos' : 'neg') + '"><b>' + sUsd(g) + '</b></td><td class="r">' + sUsd(best) + '</td><td class="r">' + nf(dur, 0) + ' séances</td><td class="r">' + nf(adds, 1) + '</td></tr>';
    }).join('');
    $('b-mkts').innerHTML = '<div class="card-head"><h2>Par marché</h2><span class="small">trades fermés ' + periodTxt(i0) + '</span></div><div class="scroll"><table class="ptable"><thead><tr><th>Marché</th><th class="r">Trades</th><th class="r">Gagnants</th><th class="r">Gain</th><th class="r">Meilleur trade</th><th class="r">Durée moyenne</th><th class="r">Renforts par trade</th></tr></thead><tbody>' + rowsM + '</tbody></table></div>' +
      '<p class="muted">L\'or porte la moitié du risque, chaque indice un sixième. Gain : résultat du marché sur la période, trades en cours compris.</p>';

    // comptes 1-Step
    if (!S.acc) {                                                      // calcul long (quelques centaines de comptes) : après l'affichage du reste
      $('b-acc').innerHTML = '<div class="card-head"><h2>Comptes 1-Step : selon la date d\'achat</h2></div><div class="empty">' + ico('sync') + 'Calcul des comptes…</div>';
      clearTimeout(S.accT); S.accT = setTimeout(function () { accStarts(); if (S.view === 'bilan') renderBilan(); }, 60);
    } else renderAcc(days);

    // derniers trades
    var mxT = S.tmax;
    $('b-trades').innerHTML = '<div class="card-head"><h2>Les trades</h2><span class="small">' + tr.length + ' trades ' + periodTxt(i0) + ', du plus récent au plus ancien</span></div>' +
      (tr.length ? '<div class="trs">' + tr.slice(0, mxT).map(function (x) { return tradeRow(x); }).join('') + '</div>' + (tr.length > mxT ? '<button class="more-btn" data-tmore>Afficher ' + Math.min(40, tr.length - mxT) + ' trades de plus (' + (tr.length - mxT) + ' restants)</button>' : '')
        : '<div class="empty">Aucun trade sur la période.</div>');
  }
  var LAB0 = [[2012, 2016, 4734, 3.95], [2017, 2022, 6749, 3.15], [2020, 2022, 7188, 2.78]];   // 1-Step 50k, comptes neufs, règles 2026, vrais prix MT5, rachat le soir (labo 4.98, perte du jour depuis le solde du matin)
  var LABM = [[2012, 2016, 4749, 4.68], [2017, 2022, 8348, 3.20], [2020, 2022, 11416, 2.88]];  // même chose, rachat le lendemain à 12 h 30 (labo 4.98)
  function patience(L) {                                            // argent sorti (retraits − challenges) 6 mois, 1, 2, 3 ans après l'achat
    if (!L.length || !L[0].hz) return '';
    var H = ['6 mois', '1 an', '2 ans', '3 ans'], fps = L.map(function (x) { return x.fp === null ? 99 : x.fp; });
    var col = function (j) { var v = L.map(function (x) { return x.hz[j]; }); return { m: median(v), p: v.filter(function (x) { return x < 0; }).length / v.length }; }, C = H.map(function (h, j) { return col(j); });
    return '<p class="sublab">Combien de temps avant d\'être remboursé</p><div class="scroll"><table class="ptable"><thead><tr><th>Après l\'achat</th>' + H.map(function (h) { return '<th class="r">' + h + '</th>'; }).join('') + '</tr></thead><tbody>' +
      '<tr><td>Achats encore en perte</td>' + C.map(function (c) { return '<td class="r">' + Math.round(c.p * 100) + ' %</td>'; }).join('') + '</tr>' +
      '<tr><td>Retraits − challenges (médiane)</td>' + C.map(function (c) { return '<td class="r">' + sUsd(c.m) + '</td>'; }).join('') + '</tr></tbody></table></div>' +
      '<p class="muted">Premier retrait ' + nf(median(fps), 0) + ' mois après l\'achat en médiane ; un achat sur quatre attend plus de ' + nf(quant(fps, 0.75), 0) + ' mois. Une première année sans retrait arrive souvent : le moteur perd par petites touches quand les marchés font du sur-place et gagne quand une tendance s\'installe.</p>';
  }
  function renderAcc(days) {
    var A = accStarts(), L = A.list, nets = L.map(function (x) { return x.net; }), pass = L.filter(function (x) { return x.pass !== null; });
    var inR = function (a, b) { return L.filter(function (x) { var y = yearOf(days[x.s]); return y >= a && y <= b; }); };
    var fid = '<div class="fid"><b>Fiabilité.</b> Simulé avec les cours de l\'appli. Rejoués sur les vrais prix MT5 de FundedNext (labo, mêmes règles, comptes neufs), les résultats diffèrent, <b>surtout pour les achats de 2012–2016 (moins de gain, plus de comptes cramés)</b> : les cours de l\'appli ne voient pas les baisses de nuit des indices.' +
      (cfg.size === 50000 && cfg.swap ? '<div class="scroll"><table><thead><tr><th>Achats</th><th>Médiane appli</th><th>Médiane MT5</th><th>Cramés appli</th><th>Cramés MT5</th></tr></thead><tbody>' +
        (cfg.midi ? LABM : LAB0).map(function (l) { var a = inR(l[0], l[1]); if (!a.length) return ''; return '<tr><td>' + l[0] + '–' + l[1] + '</td><td>' + sUsd(median(a.map(function (x) { return x.net; }))) + '</td><td>' + sUsd(l[2]) + '</td><td>' + nf(a.reduce(function (s2, x) { return s2 + x.burnt; }, 0) / a.length, 1) + '</td><td>' + nf(l[3], 1) + '</td></tr>'; }).join('') +
        '</tbody></table></div>' : '') + 'Pour ton budget, garde les chiffres MT5 : environ ' + (cfg.midi ? '3 à 5' : '3 à 4') + ' comptes cramés en 4 ans.</div>';
    $('b-acc').innerHTML = '<div class="card-head"><h2>Comptes 1-Step : selon la date d\'achat</h2><span class="small">' + L.length + ' comptes achetés toutes les 2 semaines depuis ' + (L.length ? yearOf(days[L[0].s]) : '') + ', gardés 4 ans</span></div>' +
      '<div class="kpis">' +
      '<div><span>Médiane sur 4 ans</span><b>' + sUsd(median(nets)) + '</b><small>retraits − challenges payés</small></div>' +
      '<div><span>10 % les moins bons</span><b>' + sUsd(quant(nets, 0.1)) + '</b><small>ou moins</small></div>' +
      '<div><span>Départs perdants</span><b>' + Math.round(nets.filter(function (x) { return x < 0; }).length / Math.max(1, nets.length) * 100) + ' %</b><small>sur 4 ans</small></div>' +
      '<div><span>Comptes cramés</span><b>' + nf(L.reduce(function (s, x) { return s + x.burnt; }, 0) / Math.max(1, L.length), 1) + '</b><small>en moyenne en 4 ans</small></div>' +
      '<div><span>Compte financé</span><b>' + nf(median(pass.map(function (x) { return x.pass; })) / 21, 1) + ' mois</b><small>après l\'achat (médiane)</small></div></div>' +
      '<p class="sublab">Résultat net sur 4 ans selon la date d\'achat</p><div class="chart" id="b-ac"></div>' + patience(L) + fid +
      '<p class="muted">Règles FundedNext Stellar 1-Step (pages d\'aide, juillet–décembre 2026) : chaque compte démarre sans position ; challenge réussi quand le solde atteint +10 % (tout est alors fermé : l\'objectif ne compte que les trades fermés), puis compte financé ouvert la séance suivante ; perte du jour 3 % depuis le solde fermé du matin (trades fermés du jour + résultat des positions ouvertes : un gain latent rendu ne compte pas, une perte latente gardée la nuit compte) et perte totale 6 % (au plus bas des 4 marchés en même temps) ; en compte financé, toutes les positions sont fermées à la fin de chaque cycle de 5 jours de bourse' + (cfg.midi ? ' (rachat le lendemain pendant la journée, simulé au cours d\'ouverture de la séance)' : '') + ', 80 % du gain retiré si le cycle est gagnant, risque au stop plafonné à 2,9 % (règle : 3 % au plus) ; prix du challenge (' + usd(fee(), 2) + ') remboursé au 3e retrait ; compte cramé : nouveau challenge acheté aussitôt.</p>';
    plot($('b-ac'), function (el) {
      lineChart(el, { x: L.map(function (x) { return days[x.s]; }), ys: [{ v: nets, col: 'var(--pos)', w: 2, area: 'var(--blue-bg)' }], h: 200, zero: true, label: 'Résultat net d\'un compte selon sa date d\'achat',
        tip: function (i) { var x = L[i]; return '<b>Acheté le ' + fullDay(days[x.s]) + '</b><br>' + sUsd(x.net) + ' en 4 ans<br><span class="dimt">' + x.burnt + ' compte' + (x.burnt > 1 ? 's' : '') + ' cramé' + (x.burnt > 1 ? 's' : '') + (x.pass !== null ? ' · financé après ' + nf(x.pass / 21, 1) + ' mois' : ' · jamais financé') + '</span>'; } });
    });
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-bphase]'), b = e.target.closest('[data-bper]'), m = e.target.closest('[data-tmore]');
    if (a) { S.bphase = a.dataset.bphase; store.set('bphase', S.bphase); S.tmax = 40; renderBilan(); }
    else if (b) { S.bper = b.dataset.bper; store.set('bper', S.bper); S.tmax = 40; renderBilan(); }
    else if (m) { S.tmax += 40; renderBilan(); }
  });

  /* ---- Simuler ---- */
  var EVERY_TXT = { fn: 'à chaque fin de cycle gagnante', old: 'tous les 5 jours de bourse' };
  function simuSetup() {
    if (S.simuReady) return;
    S.simuReady = true;
    var days = S.D.days, n = days.length, firstI = days.findIndex(function (d) { return yearOf(d) >= 2009; });
    $('m-size').innerHTML = Object.keys(PRICE).map(function (k) { return '<option value="' + k + '">' + nf(+k) + ' $ (' + usd(PRICE[k], 2) + ')</option>'; }).join('');
    ['m-start', 'm-end'].forEach(function (id) { $(id).min = ds(days[firstI]); $(id).max = ds(days[n - 1]); });
    $('m-presets').innerHTML = '<span>Acheté il y a</span>' + [1, 2, 3, 5, 10].map(function (y) { return '<button type="button" data-mago="' + y + '">' + y + ' an' + (y > 1 ? 's' : '') + '</button>'; }).join('') +
      '<button type="button" data-mago="2020">janv. 2020</button><button type="button" data-mago="2022">janv. 2022</button>';
    ['m-size', 'm-start', 'm-end', 'm-every', 'm-swap', 'm-rules'].forEach(function (id) {
      $(id).addEventListener('change', function () {
        var M = S.sim;
        M.size = +$('m-size').value; M.start = $('m-start').value || M.start; M.end = $('m-end').value; M.every = +$('m-every').value; M.swap = $('m-swap').checked; M.rules = $('m-rules').value;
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
    var M = S.sim || (S.sim = store.get('simu', null) || { size: cfg.size, swap: cfg.swap, start: '2020-01-02', end: '', every: 5 });
    if (!PRICE[M.size]) M.size = 50000;
    if (M.every !== 0) M.every = 5;
    if (M.rules !== 'old') M.rules = 'fn';
    var days = S.D.days, n = days.length, firstI = days.findIndex(function (d) { return yearOf(d) >= 2009; });
    $('m-size').value = String(M.size); $('m-start').value = M.start; $('m-end').value = M.end || ds(days[n - 1]); $('m-every').value = String(M.every); $('m-swap').checked = !!M.swap; $('m-rules').value = M.rules;
    var i0 = Math.max(firstI, days.findIndex(function (d) { return d >= dn(M.start); })), i1 = n - 1;
    if (M.end) { var k = n - 1; while (k > 0 && days[k] > dn(M.end)) k--; i1 = k; }
    var ids = ['m-curve', 'm-cash', 'm-stats', 'm-years', 'm-journey', 'm-trades'];
    if (i0 < 0 || i1 - i0 < 5) {
      $('m-hero').innerHTML = '<div class="big">Période trop courte</div><p>Choisis une fin au moins une semaine après l\'achat du challenge.</p>';
      ids.forEach(function (id) { $(id).innerHTML = ''; $(id).hidden = true; });
      return;
    }
    ids.forEach(function (id) { $(id).hidden = false; });
    var size = M.size, price = Math.round(PRICE[size] * (M.swap ? 1.1 : 1) * 100) / 100, never = M.every === 0, fn = M.rules === 'fn';
    /* chaque compte (challenge, compte financé) démarre sans position : moteur relancé ; règles FundedNext 2026 ou ancienne hypothèse */
    var sim = E.accounts(S.D, { size: size, fee: price, s0: i0, e0: i1, every: 5, noWithdraw: never, cycle: fn, midi: fn && !!cfg.midi, fcap: fn ? undefined : 0.0435, lot: cfg.ct, addMode: 'soir', minMove: MIN_MOVE });
    var fin = sim.net + (never ? sim.rest : 0), acc = sim.account, len = i1 - i0, months = len / 21, xd = days.slice(i0 + 1, i1 + 1), ev = sim.events;
    var buys = ev.filter(function (e) { return e.type === 'achat'; }), pays = ev.filter(function (e) { return e.type === 'paiement'; }), oks = ev.filter(function (e) { return e.type === 'reussite'; });
    var kos = ev.filter(function (e) { return e.type === 'crame' && e.ph === 1; }).length, fburn = ev.filter(function (e) { return e.type === 'crame' && e.ph === 3; }).length;
    var pnl = sim.pnl, low = sim.low, q;
    var be = -1; for (q = 0; q < sim.cash.length; q++) if (sim.cash[q] + (never && q === sim.cash.length - 1 ? sim.rest : 0) >= 0) { be = q; break; }
    var state = acc.ph === 1 ? 'challenge en cours, solde ' + usd(acc.eq) + ' (objectif ' + usd(1.1 * size) + ')' : 'compte financé, solde ' + usd(acc.eq) + (never ? '' : ' après le dernier retrait');
    var pl = function (k, w) { return k + ' ' + w + (k > 1 ? 's' : ''); };
    $('m-hero').innerHTML = '<div class="card-head"><h3>Stellar 1-Step ' + nf(size) + ' $ · du ' + fullDay(days[i0]) + ' au ' + fullDay(days[i1]) + '</h3><span class="small">' + (fn ? 'règles FundedNext 2026' : 'ancienne hypothèse : positions gardées') + '</span></div>' +
      '<div class="count">' + sUsd(fin) + '<small>' + (never ? 'net si tout est retiré le ' + fullDay(days[i1]) : 'net : retraits reçus − challenges payés') + '</small></div>' +
      '<p>' + pl(buys.length, 'challenge') + ' acheté' + (buys.length > 1 ? 's' : '') + ' à ' + usd(price, 2) + ' (' + usd(sim.fees) + ') : ' + oks.length + ' réussi' + (oks.length > 1 ? 's' : '') + ', ' + kos + ' raté' + (kos > 1 ? 's' : '') +
      (fburn ? ', ' + pl(fburn, 'compte') + ' financé' + (fburn > 1 ? 's' : '') + ' cramé' + (fburn > 1 ? 's' : '') : '') + '. ' +
      (never ? '' : pl(pays.length, 'retrait') + ' (' + EVERY_TXT[M.rules] + ') pour ' + usd(sim.paid) + ' reçus. ') + 'À la fin : ' + state + '.' + (!never && sim.rest > 0 ? ' Encore ' + usd(sim.rest) + ' à retirer.' : '') + '</p>' +
      '<div class="kpis"><div><span>Durée</span><b>' + (months >= 24 ? nf(months / 12, 1) + ' ans' : nf(months, 0) + ' mois') + '</b></div>' +
      '<div><span>Rentabilisé</span><b>' + (be >= 0 ? shortDay(xd[be]) + ' ' + yearOf(xd[be]) : 'pas encore') + '</b></div>' +
      '<div><span>Par mois</span><b>' + sUsd(fin / Math.max(1, months)) + '</b></div>' +
      '<div><span>Premier retrait</span><b>' + (pays.length ? shortDay(days[pays[0].t]) + ' ' + yearOf(days[pays[0].t]) : '—') + '</b></div></div>';

    // solde du compte
    var bands = [], a = -1;
    for (q = 0; q <= sim.phase.length; q++) { var inC = q < sim.phase.length && sim.phase[q] === 1; if (inC && a < 0) a = q; if (!inC && a >= 0) { bands.push({ a: Math.max(0, a - 0.5), b: Math.min(len - 1, q - 0.5), fill: 'var(--blue-bg)' }); a = -1; } }
    var evAt = {}; ev.forEach(function (e) { if (e.t > i0) (evAt[e.t - i0 - 1] = evAt[e.t - i0 - 1] || []).push(e); });
    var marks = [];
    ev.forEach(function (e) {
      var j = e.t - i0 - 1; if (j < 0) return;
      if (e.type === 'paiement') marks.push({ i: j, v: sim.bal[j] + e.gross, col: 'var(--pos)' });
      else if (e.type === 'crame') marks.push({ i: j, v: Math.max(e.bal, 0.9 * size), col: 'var(--crit)' });
      else if (e.type === 'reussite') marks.push({ i: j, v: e.bal, col: 'var(--good)' });
    });
    var evTxt = function (e) { return e.type === 'paiement' ? 'Retrait n° ' + e.n + ' : ' + sUsd(e.v) : e.type === 'reussite' ? 'Challenge réussi' : e.type === 'crame' ? (e.ph === 1 ? 'Challenge raté' : 'Compte financé cramé') : e.type === 'achat' ? 'Nouveau challenge acheté' : ''; };
    $('m-curve').innerHTML = '<div class="card-head"><h2>Solde du compte</h2><span class="small">un compte cramé repart de ' + nf(size) + ' $</span></div><div class="chart" id="m-chart"></div>' +
      legend([['var(--blue-bg)', 'challenge'], ['var(--acc-t)', 'solde', 'ln2'], ['var(--pos)', 'objectif +10 %', 'dash'], ['var(--crit)', 'perte totale 6 %', 'dash'], ['var(--pos)', 'retrait', 'dot'], ['var(--good)', 'challenge réussi', 'dot'], ['var(--crit)', 'compte cramé', 'dot']]);
    plot($('m-chart'), function (el) {
      lineChart(el, { x: xd, ys: [{ v: sim.bal, col: 'var(--acc-t)', w: 2 }], h: 260, pl: 56, bands: bands, hl: [{ v: 1.1 * size, col: 'var(--pos)' }, { v: 0.94 * size, col: 'var(--crit)' }], marks: marks, label: 'Solde du compte',
        tip: function (i) { return '<b>' + fullDay(xd[i]) + '</b><br>' + (sim.phase[i] === 1 ? 'Challenge' : 'Compte financé') + ' · ' + usd(sim.bal[i]) + '<br><span class="dimt">Trading du jour ' + sUsd(pnl[i]) + '</span>' + (evAt[i] ? '<br>' + evAt[i].map(evTxt).filter(Boolean).join('<br>') : ''); } });
    });

    // argent reçu moins dépensé
    var cash = sim.cash.slice(); if (never) cash[cash.length - 1] += sim.rest;
    $('m-cash').innerHTML = '<div class="card-head"><h2>Ce que le compte t\'a rapporté</h2><span class="small">retraits − challenges payés, cumulé</span></div><div class="chart" id="m-cashc"></div>' +
      '<p class="muted">' + (be >= 0 ? 'Les challenges achetés sont remboursés par les retraits à partir du ' + fullDay(xd[be]) + ' (' + nf((be + 1) / 21, 0) + ' mois après l\'achat).' : 'Les retraits n\'ont pas encore remboursé les challenges achetés.') + '</p>';
    plot($('m-cashc'), function (el) { lineChart(el, { x: xd, ys: [{ v: cash, col: 'var(--pos)', w: 2, area: 'var(--blue-bg)' }], h: 200, zero: true, label: 'Argent reçu moins dépensé', tip: function (i) { return '<b>' + fullDay(xd[i]) + '</b><br>Net ' + sUsd(cash[i]); } }); });

    // statistiques
    var durs = []; oks.forEach(function (o) { var b = buys.filter(function (x) { return x.t < o.t; }).pop(); if (b) durs.push(o.t - b.t); });
    var cum = 0, pk = 0, mdd = 0, wl = 0, wlT = 0, mo = {};
    for (q = 0; q < len; q++) { var key = yearOf(xd[q]) * 12 + new Date(xd[q] * DAY).getUTCMonth(); mo[key] = (mo[key] || 0) + pnl[q]; cum += pnl[q]; pk = Math.max(pk, cum); mdd = Math.min(mdd, cum - pk); if (low[q] < wl) { wl = low[q]; wlT = q; } }
    var mvv = Object.keys(mo).map(function (k2) { return mo[k2]; }), mpos = mvv.filter(function (v) { return v > 0; }).length, fd = sim.phase.filter(function (p) { return p === 3; }).length;
    $('m-stats').innerHTML = '<h2>Statistiques</h2><div class="stat4">' +
      '<div><span>Challenges</span><b>' + oks.length + ' / ' + buys.length + '</b><small>réussis / achetés</small></div>' +
      '<div><span>Challenge réussi en</span><b>' + (durs.length ? nf(durs.reduce(function (x, y) { return x + y; }, 0) / durs.length / 21, 1) + ' mois' : '—') + '</b><small>en moyenne</small></div>' +
      '<div><span>Compte financé</span><b>' + nf(fd / 21, 0) + ' mois</b><small>sur ' + nf(months, 0) + '</small></div>' +
      '<div><span>Retraits</span><b>' + pays.length + '</b><small>' + (pays.length ? 'moyen ' + usd(sim.paid / pays.length) : 'aucun') + '</small></div>' +
      '<div><span>Pire journée</span><b class="neg">' + usd(wl) + '</b><small>' + fullDay(xd[wlT]) + '</small></div>' +
      '<div><span>Pire recul</span><b class="neg">' + usd(mdd) + '</b><small>' + Math.round(mpos / Math.max(1, mvv.length) * 100) + ' % de mois gagnants</small></div></div>';

    // année par année
    var Y = {};
    for (q = 0; q < len; q++) { var yy = yearOf(xd[q]); Y[yy] = Y[yy] || { pnl: 0, pay: 0, buy: 0 }; Y[yy].pnl += pnl[q]; }
    ev.forEach(function (e) { var y2 = yearOf(days[Math.min(n - 1, e.t)]); Y[y2] = Y[y2] || { pnl: 0, pay: 0, buy: 0 }; if (e.type === 'paiement') Y[y2].pay += e.v; if (e.type === 'achat') Y[y2].buy -= e.v; });
    $('m-years').innerHTML = '<h2>Année par année</h2><div class="scroll"><table class="ytab"><thead><tr><th>Année</th><th>Trading</th><th>Retraits</th><th>Challenges</th><th>Net</th></tr></thead><tbody>' +
      Object.keys(Y).sort().reverse().map(function (y3) { var o = Y[y3], net = o.pay - o.buy; return '<tr><td>' + y3 + '</td><td class="' + (o.pnl >= 0 ? 'pos' : 'neg') + '">' + sUsd(o.pnl) + '</td><td>' + usd(o.pay) + '</td><td>' + (o.buy ? '−' + usd(o.buy) : '0 $') + '</td><td class="' + (net >= 0 ? 'pos' : 'neg') + '"><b>' + sUsd(net) + '</b></td></tr>'; }).join('') +
      '</tbody></table></div><p class="muted">Trading : gains et pertes du moteur sur le compte de l\'année. Les gains d\'un challenge ne se retirent pas ; ceux du compte financé se retirent à 80 %.</p>';

    // parcours
    var rev = ev.filter(function (e) { return e.type !== 'cycle'; }).reverse(), evRow = function (e) {
      var d = days[Math.min(n - 1, e.t)];
      if (e.type === 'paiement') return '<div class="e pay"><span class="i">' + ico('cash') + '</span><span>Retrait n° ' + e.n + '<small>' + fullDay(d) + ' · 80 % de ' + usd(e.gross) + (e.refund ? ' + challenge remboursé' : '') + '</small></span><span class="a pos">' + sUsd(e.v) + '</span></div>';
      if (e.type === 'achat') return '<div class="e buy"><span class="i">' + ico('cart') + '</span><span>Achat du challenge<small>' + fullDay(d) + '</small></span><span class="a">' + sUsd(e.v) + '</span></div>';
      if (e.type === 'reussite') return '<div class="e ok"><span class="i">' + ico('check') + '</span><span>Challenge réussi<small>' + fullDay(d) + ' · +10 % en ' + nf(e.days / 21, 1) + ' mois</small></span><span class="a">financé</span></div>';
      return '<div class="e burn"><span class="i">' + ico('flame') + '</span><span>' + (e.ph === 1 ? 'Challenge raté' : 'Compte financé cramé') + '<small>' + fullDay(d) + ' · ' + (e.why === 'jour' ? 'perte du jour au-delà de 3 %' : 'solde sous ' + usd(0.94 * size)) + '</small></span><span class="a neg">0 $</span></div>';
    };
    $('m-journey').innerHTML = '<div class="card-head"><h2>Parcours du compte</h2><span class="small">du plus récent au plus ancien</span></div><div class="jr">' + rev.slice(0, 8).map(evRow).join('') + '</div>' +
      (rev.length > 8 ? '<details class="jr-more"><summary>Voir tout le parcours (' + rev.length + ' étapes)</summary><div class="jr">' + rev.slice(8).map(evRow).join('') + '</div></details>' : '');

    // trades de la période, pris dans le moteur de l'étape où ils ont été ouverts
    var Lt = sim.trades.map(function (x) { return { tr: x, tag: x.ph === 1 ? 'challenge' : 'financé' }; });
    Lt.sort(function (p1, p2) { return p2.tr.t0 - p1.tr.t0 || ORDER.indexOf(p1.tr.id) - ORDER.indexOf(p2.tr.id); });
    var cl = Lt.filter(function (o) { return o.tr.t1 !== null && o.tr.t1 <= i1; }), win = cl.filter(function (o) { return o.tr.pnl > 0; }).length, mxs = S.smax;
    $('m-trades').innerHTML = '<div class="card-head"><h2>Les trades de la période</h2><span class="small">' + Lt.length + ' trades · ' + (cl.length ? Math.round(win / cl.length * 100) : 0) + ' % gagnants</span></div>' +
      (Lt.length ? '<div class="trs">' + Lt.slice(0, mxs).map(function (o) { return tradeRow(o.tr, o.tag); }).join('') + '</div>' + (Lt.length > mxs ? '<button class="more-btn" data-smore>Afficher ' + Math.min(40, Lt.length - mxs) + ' trades de plus (' + (Lt.length - mxs) + ' restants)</button>' : '') : '<div class="empty">Aucun trade.</div>') +
      '<p class="muted">Chaque compte démarre sans position : premiers achats le soir de l\'achat du challenge, ou la séance qui suit sa réussite pour le compte financé. Les trades d\'un compte font son solde, à quelques dizaines de dollars près. ' +
      (fn ? 'En compte financé, FundedNext ferme les positions à la fin de chaque cycle de 5 jours de bourse : le moteur rachète ' + (useMidi() ? 'le lendemain pendant la journée' : 'le soir suivant') + '.' : 'Ancienne hypothèse : positions gardées des semaines en compte financé, ce que les règles FundedNext 2026 ne permettent pas.') + '</p>';
  }

  /* ---- Compte ---- */
  function renderCompte() {
    $('c-phase').value = cfg.phase; $('c-size').value = String(cfg.size); $('c-swap').checked = !!cfg.swap; $('c-midi').checked = !!cfg.midi; $('c-start').value = cfg.start || ''; $('c-start').max = ds(nyToday());
    $('c-start-txt').innerHTML = (cfg.start ? 'L\'appli suit ce compte depuis le ' + fullDay(dn(cfg.start)) + ' : positions, stops et renforts calculés à partir de ce soir-là.' : '<b>Compte pas encore démarré :</b> le premier soir, l\'appli donne un achat sur chacun des 4 marchés.') +
      ' Après un compte cramé, un challenge réussi ou un nouvel achat, le compte repart sans position. <button class="btn" id="c-new" type="button">Nouveau compte : repartir de zéro</button>';
    $('c-price').innerHTML = 'Prix du compte : <b>' + usd(fee(), 2) + '</b>' + (cfg.swap ? ' (dont 10 % pour l\'option Swap-Free)' : '') + ', remboursé au 3e retrait. Prix publics de novembre 2026 : vérifie sur le site de FundedNext avant d\'acheter.' +
      (cfg.size < 25000 ? '<br>Sur un petit compte, les positions du DAX et les renforts tombent souvent sous 0,01 lot : le résultat s\'écarte du moteur. 50 000 $ conseillé.' : '');
    if (!$('c-ct').dataset.built) {
      $('c-ct').innerHTML = ORDER.map(function (c) { return '<label>' + c + '<input type="number" inputmode="decimal" min="0" step="any" data-ct="' + c + '"></label>'; }).join('');
      $('c-ct').dataset.built = 1;
    }
    document.querySelectorAll('[data-ct]').forEach(function (i) { i.value = cfg.ct[i.dataset.ct]; });
    var ph = PH();
    $('c-method').innerHTML = [
      ['var(--m-or)', 'Toujours acheteur', 'Sur l\'or (moitié du risque) et sur le S&P 500, le Dow Jones et le DAX (un sixième chacun). Le moteur ne prédit rien : il reste acheté et laisse le stop décider de la sortie.'],
      ['var(--accent)', 'Stop suiveur', 'À l\'achat, stop à 2 ATR sous le cours (2 fois l\'amplitude moyenne d\'une journée sur 20 séances). Chaque soir, le stop remonte à 2 ATR sous la plus haute clôture depuis l\'achat ; il ne baisse jamais.'],
      ['var(--m-us500)', 'Renforts', 'Un ordre Buy Stop attend un peu au-dessus du dernier achat (0,5 écart type quotidien). S\'il se déclenche, le suivant est posé le soir. Deux renforts au plus, même stop pour toutes les lignes.'],
      ['var(--m-de40)', 'Taille', 'Chaque achat risque une part fixe du compte jusqu\'au stop : ' + upct(ph.base, 1) + ' pour l\'achat et ' + upct(ph.add, 2) + ' par renfort (réparti entre les marchés), ' + upct(ph.cap, 2) + ' au plus en tout. Après un stop, 5 séances sans position, puis nouvel achat.'],
      ['var(--m-us30)', 'Règles FundedNext', 'Chaque compte démarre sans position : le premier soir, un achat sur chacun des 4 marchés. Challenge : l\'objectif de +10 % ne compte que les trades fermés, donc tout fermer dès que l\'équité l\'atteint. Compte financé : FundedNext ferme toutes les positions à la fin de chaque cycle de 5 jours de bourse (le moteur rachète ' + (useMidi() ? 'le lendemain pendant la journée' : 'le soir suivant') + ') et limite le risque à 3 % du compte à tout moment (pages d\'aide FundedNext, juillet–septembre 2026 : à revérifier avant d\'acheter).']
    ].map(function (x) { return '<div class="m"><i style="background:' + x[0] + '"></i><span><b>' + x[1] + '.</b> ' + x[2] + '</span></div>'; }).join('');
    $('c-gloss').innerHTML = [
      ['Lot', 'Unité de taille dans MT5. Un lot d\'indice vaut 10 fois l\'indice ; un lot d\'or 100 onces.'],
      ['ATR', 'Amplitude moyenne d\'une journée (plus haut moins plus bas, trous compris) sur 20 séances. Le stop est à 2 ATR.'],
      ['Buy Stop', 'Ordre d\'achat en attente au-dessus du cours : il s\'exécute seul si le cours monte jusqu\'à son prix. C\'est le renfort.'],
      ['S/L', 'Stop (Stop Loss) : ordre de sortie automatique. Il fixe la perte maximale et suit la hausse.'],
      ['Mise', 'Perte si le stop de départ est touché. Les résultats des trades s\'expriment en nombre de mises.'],
      ['Challenge', 'Première étape du 1-Step : gagner 10 % sans toucher les limites de perte (3 % par jour, 6 % en tout).']
    ].map(function (g) { return '<dt>' + g[0] + '</dt><dd>' + g[1] + '</dd>'; }).join('');
    var nf2 = ORDER.reduce(function (a, id) { return a + Object.keys(fixes[id] || {}).length; }, 0);
    $('c-fixes').innerHTML = nf2 ? nf2 + ' correction' + (nf2 > 1 ? 's' : '') + ' de MT5 enregistrée' + (nf2 > 1 ? 's' : '') + ' sur ce téléphone. <button class="btn" id="c-unfix" type="button">Tout effacer</button>' : '';
    $('c-version').textContent = 'Parachute · ' + VERSION + ' · cours officiels mis à jour le ' + (S.updated ? new Date(S.updated).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');
  }
  $('c-midi').addEventListener('change', function () { cfg.midi = $('c-midi').checked; store.set('cfg', cfg); recompute(); render(); toast(cfg.midi ? 'Rachat de midi activé' : 'Rachat le soir'); });
  ['c-phase', 'c-size', 'c-swap', 'c-start'].forEach(function (id) {
    $(id).addEventListener('change', function () {
      var reset = $('c-phase').value !== cfg.phase || +$('c-size').value !== cfg.size;   // autre compte : il démarre sans position
      cfg.phase = $('c-phase').value; cfg.size = +$('c-size').value; cfg.swap = $('c-swap').checked;
      cfg.start = reset ? null : $('c-start').value || null;
      store.set('cfg', cfg); recompute(); render(); toast(reset ? 'Nouveau compte : il démarre sans position' : 'Réglage enregistré');
    });
  });
  document.addEventListener('change', function (e) {
    var i = e.target.closest('[data-ct]'); if (!i) return;
    var v = +i.value; if (v > 0) { cfg.ct[i.dataset.ct] = v; store.set('cfg', cfg); recompute(); toast('Taille du contrat ' + i.dataset.ct + ' : ' + nf(v, v < 10 ? 2 : 0)); }
    else i.value = cfg.ct[i.dataset.ct];
  });
  document.addEventListener('click', function (e) {
    if (e.target.closest('#c-new') && confirm('Repartir de zéro ? L\'appli considère que ce compte n\'a aucune position : premiers achats au prochain soir.')) { cfg.start = null; store.set('cfg', cfg); recompute(); render(); toast('Nouveau compte : il démarre sans position'); }
    if (e.target.closest('#c-unfix') && confirm('Effacer toutes les corrections de MT5 enregistrées sur ce téléphone ?')) { fixes = {}; store.set('fix', fixes); recompute(); render(); }
  });
  var tt = null;
  function toast(msg) { var el = $('toast'); el.textContent = msg; el.classList.add('on'); clearTimeout(tt); tt = setTimeout(function () { el.classList.remove('on'); }, 1800); }

  /* ---------- thème ---------- */
  function isDark() { var t = document.documentElement.dataset.theme; return t ? t === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches; }
  function applyTheme() {
    var dark = isDark();
    $('theme-btn').setAttribute('aria-label', dark ? 'Passer en thème clair' : 'Passer en thème sombre');
    document.querySelectorAll('meta[name="theme-color"]').forEach(function (m) { m.setAttribute('content', dark ? '#0a0f1c' : '#eef1f6'); });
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
    if (document.visibilityState !== 'visible' || !S.D) return;
    tick++;
    if (moment().pend.length || tick % 10 === 0) fetchQuotes().then(render); else render();
  }, 60000);
  var first = (location.hash || '#' + S.view).slice(1);
  refresh(true).then(function () { show(first); });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('../sw.js', { scope: '../' }).catch(function () { /* hors ligne non disponible */ });

  /* outils de vérification (console) */
  window.__qa = {
    heure: function (iso) { qaShift = iso ? Date.parse(iso) - Date.now() : 0; S.prov = null; render(); return moment(); },
    cours: function (q) { S.qaQuotes = q || null; S.prov = null; return fetchQuotes().then(render); },
    etat: function () {
      var m = moment(), run = currentRun(m); if (!run) return { phase: m.ph, run: null };
      var t = run.T - 1, P = planAt(run, t);
      return { phase: m.ph, pend: m.pend.map(ds), dernier: ds(m.L), soir: ds(dayOf(run, t)), ordres: P.cards.map(function (c) { return c.id + ' : ' + c.acts.map(function (a) { return a.k + (a.q ? ' ' + a.q.toFixed(2) : '') + (a.sl ? ' sl ' + lvl(c.id, a.sl).toFixed(2) : '') + (a.lvl ? ' à ' + lvl(c.id, a.lvl).toFixed(2) : ''); }).join(', '); }),
        infos: P.info.map(function (x) { return x.id + ' ' + x.kind; }), risque: riskAt(run, t), or: goldRatio() };
    },
    run: function () { return S.run; }, plan: function (t) { var run = S.run || S.off; return planAt(run, t === undefined ? run.T - 1 : t); },
    data: function () { return S.D; }, fixes: function () { return fixes; }, getRun: function (z, p) { return getRun(z, p); }, acc: function () { return accStarts(); }
  };
})();
