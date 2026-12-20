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
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>'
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
    US500: { n: 'S&P 500', src: 'SPX500', f: 'idx', tv: 'SP:SPX', d: 1, u: 'points' },
    US30: { n: 'Dow Jones', src: 'US30', f: 'idx', tv: 'DJ:DJI', d: 1, u: 'points' },
    DE40: { n: 'DAX 40', src: 'GER30', f: 'idx', tv: 'XETR:DAX', d: 1, u: 'points' }
  };
  var ORDER = ['XAUUSD', 'US500', 'US30', 'DE40'];
  var TICKERS = ['COMEX:GC1!', 'FX_IDC:XAUUSD', 'SP:SPX', 'DJ:DJI', 'XETR:DAX', 'FX_IDC:EURUSD'];
  var PRICE = { 6000: 65.99, 15000: 129.99, 25000: 219.99, 50000: 329.99, 100000: 569.99, 200000: 1099.99 };   // Stellar 1-Step, prix publics (nov. 2026)
  var MIN_MOVE = 0.1;                    // stop remonté seulement s'il gagne au moins 0,1 ATR (même risque que chaque soir, un tiers de retouches en moins : LISEZMOI 4.93)
  var cfg = store.get('cfg', null) || { size: 50000, swap: true, phase: 'challenge', ct: {} };
  if (!PRICE[cfg.size]) cfg.size = 50000;
  if (cfg.phase !== 'finance') cfg.phase = 'challenge';
  cfg.ct = cfg.ct || {};
  ORDER.forEach(function (c) { if (!(cfg.ct[c] > 0)) cfg.ct[c] = c === 'XAUUSD' ? 100 : 10; });
  var fee = function () { return Math.round(PRICE[cfg.size] * (cfg.swap ? 1.1 : 1) * 100) / 100; };
  var PH = function () { return E.PHASES[cfg.phase]; };
  var fixes = store.get('fix', {});      // corrections : { XAUUSD: { 'AAAA-MM-JJ': 'stop' | 'nostop' | 'add' | 'noadd' } }
  var done = store.get('done', {});

  /* ---------- état ---------- */
  var S = { D: null, off: null, prov: null, quotes: null, qTime: 0, qErr: false, updated: '', view: store.get('view', 'soir'), loadedAt: 0 };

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
  function runWith(extra, pend) {
    return E.run(S.D, { size: cfg.size, phase: cfg.phase, extra: extra, fix: fixIdx(S.D.days.concat(pend || [])), addMode: 'soir', minMove: MIN_MOVE, lot: cfg.ct });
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
    var key = m.pend.join(',') + '|' + S.qTime + '|' + cfg.size + cfg.phase;
    if (S.prov && S.provKey === key) return S.prov;
    var extra = m.pend.map(function (d, i) { return i === m.pend.length - 1 ? row : null; });
    S.prov = runWith(extra, m.pend); S.provKey = key;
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
      var hit = pick('stop'), add = pick('add'), open = pick('open');
      var S0 = r.S[t - 1], S1 = r.S[t], N0 = r.NXT[t - 1], N1 = r.NXT[t], Q0 = r.NQ[t - 1], Q1 = r.NQ[t];
      var pend0 = U0.length > 0 && U0.length < E.MAXU && Q0 > 0 && N0 === N0, pend1 = U1.length > 0 && U1.length < E.MAXU && Q1 > 0 && N1 === N1;
      var acts = [];
      if (hit) info.push({ id: id, kind: 'stop', ev: hit, add: add, U0: U0 });
      else if (add) info.push({ id: id, kind: 'add', ev: add, U1: U1 });
      if (hit && pend0 && !add) acts.push({ k: 'cancel', q: Q0, lvl: N0, why: 'stop' });
      if (open) {
        acts.push({ k: 'open', q: open.q, sl: S1 });
        if (pend1) acts.push({ k: 'pend', q: Q1, lvl: N1, sl: S1 });
      } else if (U1.length && U0.length) {
        var onMt5 = pend0 && !add;                                    // ordre de renfort d'hier toujours en attente sur MT5
        var same = onMt5 && pend1 && q2(Q1) === q2(Q0) && N1 === N0;
        if (S1 > S0 + 1e-9) acts.push({ k: 'stop', sl: S1, n: U1.length, withPend: same, from: S0 });
        if (pend1 && !onMt5) acts.push({ k: 'pend', q: Q1, lvl: N1, sl: S1, after: !!add });
        else if (pend1 && !same) acts.push({ k: 'repl', q: Q1, q0: Q0, lvl: N1, sl: S1 });
        else if (!pend1 && onMt5) acts.push({ k: 'cancel', q: Q0, lvl: N0, why: 'cap' });
      }
      if (acts.length) cards.push({ id: id, acts: acts, hit: hit, add: add, open: open, U1: U1 });
    });
    var rank = function (c) { return c.acts[0].k === 'cancel' ? 0 : c.acts[0].k === 'open' ? 1 : 2; };
    cards.sort(function (a, b) { return rank(a) - rank(b) || ORDER.indexOf(a.id) - ORDER.indexOf(b.id); });
    return { cards: cards, info: info };
  }
  function riskAt(run, t) {
    var ent = 0, now = 0, n = 0, gross = 0;
    ORDER.forEach(function (id) {
      var r = run.mk[id], U = r.U[t], S1 = r.S[t], fx = r.X.fx[t], C = r.X.c[t], L = cfg.ct[id];
      if (!U.length) return;
      n++;
      U.forEach(function (u) { ent += u.q * L * Math.max(0, u.e - S1) * fx; now += u.q * L * Math.max(0, C - S1) * fx; gross += u.q * L * C * fx; });
    });
    return { ent: ent / cfg.size, now: now / cfg.size, n: n, gross: gross / cfg.size };
  }
  function lastEntry(run) {                                           // dernier trade ouvert (achat ou renfort) : règle d'inactivité FundedNext
    var best = -1;
    ORDER.forEach(function (id) { run.mk[id].events.forEach(function (e) { if ((e.type === 'open' || e.type === 'add') && e.t > best) best = e.t; }); });
    return best;
  }

  /* ---------- vues ---------- */
  var TITLES = { soir: 'Ce soir', pos: 'Positions', hist: 'Historique', compte: 'Compte' };
  function show(v) {
    if (!TITLES[v]) v = 'soir';
    S.view = v; store.set('view', v);
    document.querySelectorAll('.view').forEach(function (s) { s.hidden = s.id !== 'v-' + v; });
    document.querySelectorAll('.nav button').forEach(function (b) { if (b.dataset.v === v) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    $('title').textContent = TITLES[v];
    if (location.hash !== '#' + v) history.replaceState(null, '', '#' + v);
    render();
    window.scrollTo(0, 0);
  }
  document.querySelectorAll('.nav button').forEach(function (b) { b.addEventListener('click', function () { show(b.dataset.v); }); });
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
    else if (S.view === 'hist') renderHist();
    else renderCompte();
  }
  function stamp() {
    var m = S.mom, live = m.pend.length && S.run && S.run !== S.off, d = $('live-dot');
    d.className = 'live-dot' + (live ? ' on' : S.qErr && m.pend.length ? ' warn' : '');
    $('stamp').textContent = live ? 'Cours du moment · ' + hm(S.qTime) : 'Clôture du ' + shortDay(S.D.days[S.D.days.length - 1]);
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
      if (a.k === 'open') steps.push(screen, 'Volume ' + lotPill(a.q) + ' · S/L ' + pxPill(id, a.sl) + '.', ui('Acheter', 'Buy by Market') + '.');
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
    if (a.k === 'pend') return 'Renfort : ordre <b>Buy Stop</b> de <b>' + lotsW(a.q) + '</b> à ' + pxPill(id, a.lvl) + ' · S/L ' + pxPill(id, a.sl);
    if (a.k === 'repl') return 'Renfort reposé : <b>' + lotsW(a.q) + '</b> au lieu de ' + lotTxt(a.q0) + ' à ' + pxPill(id, a.lvl) + ' · S/L ' + pxPill(id, a.sl);
    if (a.k === 'stop') return 'Stop remonté à ' + pxPill(id, a.sl) + ' <span class="small">(au lieu de ' + pxf(id, lvl(id, a.from)) + ')</span> sur ' + (a.n > 1 ? 'les ' + a.n + ' lignes' : 'la ligne') + (a.withPend ? ' et sur l\'ordre de renfort' : '');
    return 'Supprimer l\'ordre de renfort (Buy Stop de ' + lotTxt(a.q) + ' à ' + pxf(id, lvl(id, a.lvl)) + ')';
  }
  function orderCard(run, t, c, dkey) {
    var id = c.id, m = MK[id], a0 = c.acts[0], k = a0.k;
    var cls = { open: 'buy', pend: 'pend', repl: 'pend', stop: 'stop', cancel: 'close' }[k], icon = { open: 'buy', pend: 'pend', repl: 'pend', stop: 'stop', cancel: 'cross' }[k];
    var title = k === 'open' ? 'Acheter ' + lotsW(a0.q) : { pend: 'Poser le renfort', repl: 'Reposer le renfort', stop: 'Remonter le stop', cancel: 'Supprimer l\'ordre de renfort' }[k];
    var q1 = totQ(c.U1), l2, auj = S.mom.ph === 'repos' ? 'le ' + shortDay(dayOf(run, t)) : 'aujourd\'hui';
    if (c.hit) l2 = 'Stop touché ' + auj + ' : MT5 a fermé la position';
    else if (c.open) l2 = 'Nouvelle position, avec son stop' + (c.acts.length > 1 ? ' et son ordre de renfort' : '');
    else if (c.add) l2 = 'Renfort exécuté ' + auj + ' : ' + lotsW(q1) + ' en ' + c.U1.length + ' lignes';
    else if (k === 'cancel') l2 = 'Plafond de risque atteint : plus de renfort pour cette position';
    else l2 = 'Position de ' + lotsW(q1) + (c.U1.length > 1 ? ' en ' + c.U1.length + ' lignes' : '') + ' gardée';
    var sum = c.acts.map(function (a) { return { open: 'achat', pend: 'ordre Buy Stop', repl: 'ordre Buy Stop reposé', stop: 'S/L remonté', cancel: 'ordre supprimé' }[a.k]; }).join(', ');
    var key = dkey + ':' + id, isDone = !!done[key];
    return '<div class="ord ' + cls + (isDone ? ' done' : '') + '"><div class="tag">' + ico(icon) + '</div><div class="what">' +
      '<div class="l1">' + esc(title) + ' <span class="sym">' + id + '</span></div>' +
      '<div class="l2"><span class="mdot ' + id + '"></span>' + esc(m.n) + ' · ' + esc(l2) + '</div>' +
      '<ul class="acts">' + c.acts.map(function (a, i) { return '<li><span class="n">' + (i + 1) + '</span><span>' + actLine(id, a) + '</span></li>'; }).join('') + '</ul></div>' +
      '<button class="check" data-done="' + key + '"' + (c.open || c.acts.some(function (a) { return a.k === 'pend' || a.k === 'repl'; }) ? ' data-in="1"' : '') + ' aria-label="' + (isDone ? 'Marquer comme non fait' : 'Marquer comme fait') + '" aria-pressed="' + isDone + '">' + ico('check') + '</button>' +
      mt5Guide(id, c.acts, sum, 'o:' + key) + '</div>';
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
    var nd = P.cards.filter(function (c) { return done[dkey + ':' + c.id]; }).length;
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
    chips.unshift('<span class="chip">' + ico(cfg.phase === 'challenge' ? 'flag' : 'check') + (cfg.phase === 'challenge' ? 'Challenge · risque 3,5 %' : 'Compte financé · risque 1,5 %') + '</span>');
    chips.push('<span class="chip">' + ico('para') + nOpen + ' sur 4 en position</span>');
    if (m.late) chips.push('<span class="chip">' + ico('alert') + 'Cours officiels en retard</span>');
    $('s-hero').innerHTML = '<div class="card-head"><h3>' + (m.ph === 'repos' ? 'Dernier soir · ' + longDay(day) : longDay(day)) + '</h3></div>' +
      '<div class="big">' + esc(big) + '</div><p>' + esc(sub) + '</p><div class="chips">' + chips.join('') + '</div>';

    // risque
    var rk = riskAt(run, t), frac = Math.min(1, rk.now / 0.03), arc = function (f) { var a = Math.PI * (1 - f); return [100 + 80 * Math.cos(a), 100 - 80 * Math.sin(a)]; }, p1 = arc(frac);
    var col = rk.now > 0.03 ? 'var(--crit)' : rk.now > 0.025 ? 'var(--warn)' : 'var(--accent)';
    $('s-risk').innerHTML = '<div class="card-head"><h2>Si tout touche son stop</h2><span class="small">limite du jour 3 %</span></div>' +
      '<div class="gauge"><svg viewBox="0 0 200 112" aria-hidden="true"><path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="var(--field)" stroke-width="14" stroke-linecap="round"/>' +
      (frac > 0.005 ? '<path d="M20 100 A80 80 0 0 1 ' + p1[0].toFixed(1) + ' ' + p1[1].toFixed(1) + '" fill="none" stroke="' + col + '" stroke-width="14" stroke-linecap="round"/>' : '') + '</svg>' +
      '<div class="v">' + upct(rk.now, 2) + '</div><div class="l">du compte, depuis le cours de ce soir</div></div>' +
      '<dl class="rows"><div><dt>Perte possible demain</dt><dd class="' + (rk.now > 0.03 ? 'neg' : '') + '">' + usd(rk.now * cfg.size) + '</dd></div>' +
      '<div><dt>Risque depuis les entrées</dt><dd>' + upct(rk.ent, 2) + ' <span class="small">(plafond ' + upct(PH().cap, 2) + ')</span></dd></div>' +
      '<div><dt>Positions ouvertes</dt><dd>' + rk.n + ' sur 4</dd></div><div><dt>Exposition</dt><dd>' + nf(rk.gross, 2) + ' fois le compte</dd></div></dl>';

    // ordres
    var head = '<div class="card-head"><h2>' + (m.ph === 'repos' ? 'Ordres du ' + longDay(day) : 'Ordres à passer') + '</h2>' + (n ? '<span class="small">' + nd + ' sur ' + n + ' fait' + (nd > 1 ? 's' : '') + '</span>' : '') + '</div>';
    var body = n ? '<div class="orders">' + P.cards.map(function (c) { return orderCard(run, t, c, dkey); }).join('') + '</div><div class="prog"><i style="width:' + (nd / n * 100).toFixed(0) + '%"></i></div>'
      : '<div class="empty">' + ico('check') + '<span><b>Rien à faire ce soir.</b> ' + esc(none) + '</span></div>';
    var rest = ORDER.filter(function (id) { return run.mk[id].U[t].length && !P.cards.some(function (c) { return c.id === id; }); });
    if (n && rest.length) body += '<p class="muted">' + rest.map(function (id) { return MK[id].n; }).join(', ') + ' : rien à faire, ' + (rest.length > 1 ? 'les positions restent' : 'la position reste') + ' en place (détail dans Positions).</p>';
    $('s-orders').innerHTML = head + body; keepOpen($('s-orders'));

    // à savoir
    var notes = [], auj = m.ph === 'repos' ? 'le ' + shortDay(day) : 'aujourd\'hui';
    P.info.forEach(function (x) {
      var nm = '<b>' + MK[x.id].n + ' (' + x.id + ')';
      if (x.kind === 'stop') {
        var re = reentry(run, x.id, t);
        notes.push(['warn', 'stop', nm + ' : stop touché ' + auj + '.</b> MT5 a fermé la position (' + lotsW(totQ(x.U0) + (x.add ? x.add.q : 0)) + '). ' + (re && re.day ? 'Nouvelle entrée prévue le ' + dot(longDay(re.day)) : '') +
          ' Si MT5 ne l\'a pas fermée, corrige-le dans Positions.']);
      } else notes.push(['ok', 'pend', nm + ' : renfort déclenché ' + auj + '.</b> L\'ordre Buy Stop a été exécuté (' + lotsW(x.ev.q) + ') : MT5 a ajouté une ligne avec le même stop. Si ce n\'est pas le cas sur MT5, corrige-le dans Positions.']);
    });
    ORDER.forEach(function (id) {
      var re = reentry(run, id, t);
      if (re && re.day && !P.info.some(function (x) { return x.id === id && x.kind === 'stop'; })) notes.push(['', 'wait', '<b>' + MK[id].n + ' : à l\'écart jusqu\'au ' + longDay(re.day) + '</b> (stop touché le ' + shortDay(re.stopDay) + ' ; le moteur attend 5 séances avant de racheter).']);
    });
    if (rk.now > 0.03) notes.push(['warn', 'alert', '<b>Si tous les stops sautaient demain, la journée coûterait ' + upct(rk.now, 2) + '</b>, au-delà de la limite de 3 % du 1-Step. C\'est un risque du réglage testé (rare : tous les marchés touchés le même jour) : ne pas ajouter de position hors moteur.']);
    var le = lastEntry(run);
    if (le >= 0) {
      var gap = Math.round((day - dayOf(run, le)) * 1);
      if (gap >= 40) notes.push([gap >= 50 ? 'crit' : 'warn', 'clock', '<b>' + gap + ' jours sans nouveau trade</b> (dernier achat ou renfort le ' + shortDay(dayOf(run, le)) + '). FundedNext désactive un compte après 60 jours sans trade : le prochain achat ou renfort du moteur remet le compteur à zéro.']);
    }
    if (cfg.phaseSince && dn(cfg.phaseSince) >= day - 7) notes.push(['warn', 'alert', '<b>Nouveau compte :</b> il démarre vide. Ouvre les positions de l\'onglet Positions (lots, stop et ordre de renfort), puis suis les ordres du soir.']);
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
    var b = e.target.closest('[data-done]');
    if (!b) return;
    var k = b.dataset.done;
    if (done[k]) delete done[k]; else done[k] = b.dataset.in ? 2 : 1;
    var keep = {}, lim = ds(parisToday() - 70);
    Object.keys(done).forEach(function (x) { if (x.slice(0, 10) >= lim) keep[x] = done[x]; });
    done = keep; store.set('done', done); render();
  });

  /* ---- Positions ---- */
  function renderPos() {
    var run = S.run || S.off, t = run.T - 1, day = dayOf(run, t), html = '';
    ORDER.forEach(function (id) {
      var m = MK[id], r = run.mk[id], U = r.U[t], S1 = r.S[t], C = r.X.c[t], fx = r.X.fx[t], L = cfg.ct[id], re = reentry(run, id, t);
      var st = U.length ? '<span class="state on">En position · ' + U.length + (U.length > 1 ? ' lignes' : ' ligne') + '</span>' : re && re.day ? '<span class="state wait">À l\'écart</span>' : '<span class="state">Sans position</span>';
      var body = '';
      if (U.length) {
        var q = totQ(U), pnl = 0, risk = 0;
        U.forEach(function (u) { pnl += u.q * L * (C - u.e) * fx; risk += u.q * L * Math.max(0, u.e - S1) * fx; });
        var N1 = r.NXT[t], Q1 = r.NQ[t], gap = C - S1;
        body += '<table class="lines"><thead><tr><th>Ligne</th><th class="r">Lots</th><th class="r">Entrée</th><th class="r">Date</th></tr></thead><tbody>' +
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
      var recent = r.events.filter(function (e) { return e.t > t - 15 && (e.type === 'stop' || e.type === 'add'); }).reverse();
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

  /* ---- Historique ---- */
  function renderHist() {
    var run = S.off, T = run.T, days = S.D.days, t1 = T - 1, y1 = days[t1] - 365, i1 = 0;
    while (i1 < T && days[i1] < y1) i1++;
    var trades = [];
    ORDER.forEach(function (id) {
      var r = run.mk[id];
      r.trades.forEach(function (x) { trades.push({ id: id, t0: x.t0, t1: x.t1, adds: x.adds, pnl: x.pnl, risk: x.risk0 }); });
      if (r.open) {
        var C = r.X.c[t1], fx = r.X.fx[t1], p = 0; r.U[t1].forEach(function (u) { p += u.q * cfg.ct[id] * (C - u.e) * fx; });
        trades.push({ id: id, t0: r.open.t0, t1: null, adds: r.open.adds, pnl: p, risk: r.open.risk0 });
      }
    });
    trades.sort(function (a, b) { return b.t0 - a.t0; });
    var y12 = trades.filter(function (x) { return x.t1 === null ? true : x.t1 >= i1; });
    var gain12 = run.EQ[t1] - run.EQ[i1], win = y12.filter(function (x) { return x.t1 !== null && x.pnl > 0; }).length, closed = y12.filter(function (x) { return x.t1 !== null; }).length;
    $('h-hero').innerHTML = '<div class="card-head"><h3>Le moteur sur les 12 derniers mois</h3></div><div class="count">' + sUsd(gain12) + '<small>sur ' + usd(cfg.size) + ', ' + (cfg.phase === 'challenge' ? 'réglage challenge' : 'réglage financé') + '</small></div>' +
      '<p>' + closed + ' trades fermés, ' + win + ' gagnants (' + (closed ? Math.round(win / closed * 100) : 0) + ' %). Le moteur perd souvent un peu et gagne parfois beaucoup : en moyenne 4 trades sur 10 gagnent, à environ 3 fois la mise ; les perdants coûtent environ 1 fois la mise.</p>' +
      '<div class="chips"><span class="chip">' + ico('info') + 'Simulation sur les cours de l\'appli : sur MT5, les résultats s\'écartent un peu</span></div>';
    $('h-trades').innerHTML = '<div class="card-head"><h2>Derniers trades</h2><span class="small">mise = perte si le stop de départ est touché</span></div>' +
      trades.slice(0, 40).map(function (x) {
        var R = x.risk > 0 ? x.pnl / x.risk : 0;
        return '<div class="trd"><span class="mdot ' + x.id + '"></span><div><b>' + MK[x.id].n + '</b> <span class="d">' + shortDay(days[x.t0]) + ' ' + yearOf(days[x.t0]) + ' → ' + (x.t1 === null ? 'en cours' : shortDay(days[x.t1]) + (yearOf(days[x.t1]) !== yearOf(days[x.t0]) ? ' ' + yearOf(days[x.t1]) : '')) + (x.adds ? ' · ' + x.adds + ' renfort' + (x.adds > 1 ? 's' : '') : '') + '</span></div>' +
          '<div class="v ' + (x.pnl >= 0 ? 'pos' : 'neg') + '">' + sUsd(x.pnl) + '<small>' + (R >= 0 ? '+' : '−') + nf(Math.abs(R), 1) + ' fois la mise</small></div></div>';
      }).join('');
    var years = {}, ys = [];
    for (var t = 1; t < T; t++) {
      var y = yearOf(days[t]); if (y < 2009) continue;
      if (!years[y]) { years[y] = { tot: 0 }; ys.push(y); ORDER.forEach(function (id) { years[y][id] = 0; }); }
      ORDER.forEach(function (id) { var e = run.mk[id].EQ; years[y][id] += e[t] - e[t - 1]; });
      years[y].tot += run.EQ[t] - run.EQ[t - 1];
    }
    var cell = function (v) { return '<td class="' + (v >= 0 ? 'pos' : 'neg') + '">' + sUsd(v) + '</td>'; };
    $('h-years').innerHTML = '<div class="card-head"><h2>Par année</h2><span class="small">en dollars, ' + usd(cfg.size) + '</span></div><table class="ytab"><thead><tr><th>Année</th><th>Or</th><th>Indices</th><th>Total</th></tr></thead><tbody>' +
      ys.slice().reverse().map(function (y) { var x = years[y]; return '<tr><td>' + y + '</td>' + cell(x.XAUUSD) + cell(x.US500 + x.US30 + x.DE40) + cell(x.tot) + '</tr>'; }).join('') + '</tbody></table>' +
      '<p class="muted">Gains du moteur seul, sans les règles du compte (seuil de perte, retraits). Les années de l\'or avant 2020 sont moins fiables (données Yahoo moins précises).</p>';
  }

  /* ---- Compte ---- */
  function renderCompte() {
    $('c-phase').value = cfg.phase; $('c-size').value = String(cfg.size); $('c-swap').checked = !!cfg.swap;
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
      ['var(--m-de40)', 'Taille', 'Chaque achat risque une part fixe du compte jusqu\'au stop : ' + upct(ph.base, 1) + ' pour l\'achat et ' + upct(ph.add, 2) + ' par renfort (réparti entre les marchés), ' + upct(ph.cap, 2) + ' au plus en tout. Après un stop, 5 séances sans position, puis nouvel achat.']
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
  ['c-phase', 'c-size', 'c-swap'].forEach(function (id) {
    $(id).addEventListener('change', function () {
      if ($('c-phase').value !== cfg.phase) cfg.phaseSince = ds(nyToday());
      cfg.phase = $('c-phase').value; cfg.size = +$('c-size').value; cfg.swap = $('c-swap').checked;
      store.set('cfg', cfg); recompute(); render(); toast('Réglage enregistré');
    });
  });
  document.addEventListener('change', function (e) {
    var i = e.target.closest('[data-ct]'); if (!i) return;
    var v = +i.value; if (v > 0) { cfg.ct[i.dataset.ct] = v; store.set('cfg', cfg); recompute(); toast('Taille du contrat ' + i.dataset.ct + ' : ' + nf(v, v < 10 ? 2 : 0)); }
    else i.value = cfg.ct[i.dataset.ct];
  });
  document.addEventListener('click', function (e) {
    if (e.target.closest('#c-unfix') && confirm('Effacer toutes les corrections de MT5 enregistrées sur ce téléphone ?')) { fixes = {}; store.set('fix', fixes); recompute(); render(); }
  });
  var tt = null;
  function toast(msg) { var el = $('toast'); el.textContent = msg; el.classList.add('on'); clearTimeout(tt); tt = setTimeout(function () { el.classList.remove('on'); }, 1800); }

  /* ---------- thème ---------- */
  function isDark() { var t = document.documentElement.dataset.theme; return t ? t === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches; }
  function applyTheme() {
    var dark = isDark();
    $('theme-btn').setAttribute('aria-label', dark ? 'Passer en thème clair' : 'Passer en thème sombre');
    document.querySelectorAll('meta[name="theme-color"]').forEach(function (m) { m.setAttribute('content', dark ? '#0a1412' : '#ecf4f2'); });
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
    data: function () { return S.D; }, fixes: function () { return fixes; }
  };
})();
