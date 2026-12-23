/* Envergure · socle : formats en français, calendrier de la Bourse de New York, les 18 marchés, icônes au trait.
   Aucun accès à la page : le même fichier sert dans le navigateur (window.EnvSocle) et dans les tests Node (module.exports). */
(function (root) {
  'use strict';
  var DAY = 86400000;
  var MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  var MOIS_L = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  var JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  var JOURS_C = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];

  /* ---------- nombres et dates ---------- */
  var nf = function (v, d) { return (+v).toLocaleString('fr-FR', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); };
  var usd = function (v, d) { var r = Math.abs(v) < 0.5 * Math.pow(10, -(d || 0)) ? 0 : v; return (r < 0 ? '−' : '') + nf(Math.abs(r), d || 0) + ' $'; };
  var sUsd = function (v) { var r = Math.round(v); return r === 0 ? '0 $' : (r > 0 ? '+' : '−') + nf(Math.abs(r), 0) + ' $'; };
  var upct = function (v, d) { return nf(v * 100, d === undefined ? 1 : d) + ' %'; };
  var sPct = function (v, d) { var dd = d === undefined ? 1 : d; return (Math.round(v * 100 * Math.pow(10, dd)) === 0 ? '' : v > 0 ? '+' : '−') + upct(Math.abs(v), dd); };
  var ds = function (d) { return new Date(d * DAY).toISOString().slice(0, 10); };
  var dn = function (s) { return Math.floor(Date.parse(s + 'T00:00:00Z') / DAY); };
  var dnum = function (x) { var n = x.getUTCDate(); return n === 1 ? '1er' : String(n); };
  var shortDay = function (d) { var x = new Date(d * DAY); return dnum(x) + ' ' + MOIS[x.getUTCMonth()]; };
  var longDay = function (d) { var x = new Date(d * DAY); return JOURS[x.getUTCDay()] + ' ' + dnum(x) + ' ' + MOIS[x.getUTCMonth()]; };
  var fullDay = function (d) { var x = new Date(d * DAY); return dnum(x) + ' ' + MOIS[x.getUTCMonth()] + ' ' + x.getUTCFullYear(); };
  var dayY = function (d, ref) { return yearOf(d) === yearOf(ref) ? shortDay(d) : fullDay(d); };   // année seulement si elle diffère
  var wdShort = function (d) { return JOURS_C[new Date(d * DAY).getUTCDay()]; };
  var yearOf = function (d) { return new Date(d * DAY).getUTCFullYear(); };
  var monthKey = function (d) { var x = new Date(d * DAY); return x.getUTCFullYear() * 12 + x.getUTCMonth(); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var sgn = function (v) { return v > 0 ? 1 : v < 0 ? -1 : 0; };
  var pl = function (k, w, ws) { return nf(k) + ' ' + (Math.abs(k) >= 2 ? ws || w + 's' : w); };
  var cap = function (s) { return s.charAt(0).toUpperCase() + s.slice(1); };
  var dot = function (s) { return /[.!?]$/.test(s) ? s : s + '.'; };
  var r2 = function (v) { return Math.round(v * 100 + 1e-9) / 100; };
  var median = function (a) { var b = a.slice().sort(function (x, y) { return x - y; }), k = b.length; return k ? (k % 2 ? b[(k - 1) / 2] : (b[k / 2 - 1] + b[k / 2]) / 2) : 0; };
  var quant = function (a, q) { var b = a.slice().sort(function (x, y) { return x - y; }); return b.length ? b[Math.min(b.length - 1, Math.floor(q * b.length))] : 0; };
  var months = function (sessions) { return sessions / 21; };
  var durTxt = function (sessions) { var m = sessions / 21; return m < 1.5 ? pl(Math.max(1, Math.round(sessions)), 'séance') : m < 24 ? nf(m, m < 10 ? 1 : 0) + ' mois' : nf(m / 12, 1) + ' ans'; };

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
  var isHoliday = function (d) { return HOLIDAYS.indexOf(ds(d)) >= 0; };
  var isEarly = function (d) { return EARLY.indexOf(ds(d)) >= 0; };
  var isTrading = function (d) { var w = new Date(d * DAY).getUTCDay(); return w > 0 && w < 6 && !isHoliday(d); };
  var nextTrading = function (d) { d++; while (!isTrading(d)) d++; return d; };
  var addSessions = function (d, k) { for (var i = 0; i < k; i++) d = nextTrading(d); return d; };
  var nyHour = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23' });
  var nyYMD = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' });
  var parisHM = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' });
  var parisYMD = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' });
  function closeUTC(d) {                                                // instant (ms) de la clôture de New York le jour d
    var target = isEarly(d) ? 13 : 16;
    for (var h = 15; h <= 23; h++) { var t = d * DAY + h * 3600000; if (+nyHour.format(new Date(t)) === target) return t; }
    return d * DAY + 21 * 3600000;
  }
  var hm = function (t) { return parisHM.format(new Date(t)).replace(':', ' h '); };
  var nyDay = function (ms) { return dn(nyYMD.format(new Date(ms))); };
  var parisDay = function (ms) { return dn(parisYMD.format(new Date(ms))); };
  function untilTxt(ms) { var mn = Math.max(1, Math.ceil(ms / 60000)); if (mn < 60) return mn + ' min'; var h = Math.floor(mn / 60); return h >= 36 ? Math.round(h / 24) + ' jours' : h + ' h ' + String(mn % 60).padStart(2, '0'); }

  /* ---------- les 18 marchés : nom, famille, devise, cours TradingView, symbole MT5 FundedNext ---------- */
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
  var FAM = { idx: 'Indices', fx: 'Devises', met: 'Métaux' }, FAMS = ['idx', 'fx', 'met'];
  var DEF_CT = {}; ORDER.forEach(function (c) { DEF_CT[c] = MK[c].f === 'idx' ? 10 : MK[c].f === 'fx' ? 100000 : c === 'XAUUSD' ? 100 : 5000; });
  var STAGES = { ch: 'Challenge', p1: 'Phase 1', p2: 'Phase 2', f: 'Compte financé' };
  var TRIM = 0.0297;                      // lots arrondis : risque total aux stops ramené sous 2,97 % (règle FundedNext : 3 % au plus)
  var pxDec = function (code, v) { var m = MK[code]; return m.f === 'idx' ? (v < 1000 ? 2 : 1) : m.d; };
  var pxf = function (code, v) { return nf(v, pxDec(code, v)); };
  var rawPx = function (code, v) { return v.toFixed(pxDec(code, v)); };
  var gapTxt = function (code, gap) { var m = MK[code]; return m.f === 'fx' ? nf(gap / m.pip, 0) + ' pips' : m.f === 'met' ? nf(gap, 2) + ' $' : nf(gap, gap < 100 ? 1 : 0) + ' points'; };
  var lotTxt = function (v) { return nf(Math.abs(v), 2); };
  var lotsW = function (v) { return lotTxt(v) + ' lot' + (Math.abs(v) >= 2 ? 's' : ''); };

  /* ---------- icônes au trait (aucune emoji dans l'application) ---------- */
  var ICONS = {
    buy: '<path d="M7 17 17 7"/><path d="M9 7h8v8"/>',
    sell: '<path d="M7 7 17 17"/><path d="M17 9v8H9"/>',
    close: '<circle cx="12" cy="12" r="8.5"/><path d="m9.2 9.2 5.6 5.6M14.8 9.2l-5.6 5.6"/>',
    cut: '<circle cx="12" cy="12" r="8.5"/><path d="M8 12h8"/>',
    add: '<circle cx="12" cy="12" r="8.5"/><path d="M8 12h8M12 8v8"/>',
    flip: '<path d="M4 8.5h14l-3.5-3.5"/><path d="M20 15.5H6l3.5 3.5"/>',
    stop: '<path d="M12 3 4.5 6v5.5c0 4.4 3.1 8.1 7.5 9.5 4.4-1.4 7.5-5.1 7.5-9.5V6z"/><path d="M8.5 12h7"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5"/><path d="M12 16.3v.2"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5"/><path d="M12 7.8v.2"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5V12l3 2"/>',
    sync: '<path d="M20 11a8 8 0 0 0-14.5-4.5L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.5 4.5L20 16"/><path d="M20 20v-4h-4"/>',
    flag: '<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>',
    phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.2"/><path d="M11 18h2"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>',
    chev: '<path d="m9 6 6 6-6 6"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
    cash: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5M18 9.5v5"/>',
    cart: '<path d="M3 4h2.2l2.2 11h10.8l2-8H6.3"/><circle cx="9.5" cy="19.5" r="1.4"/><circle cx="16.5" cy="19.5" r="1.4"/>',
    flame: '<path d="M12 21c-3.9 0-6.5-2.6-6.5-6.1 0-3.4 2.6-5.3 3.6-8.4.5 2 1.6 3.1 2.6 3.6.3-2.6 1.6-5 3.4-7.1.4 3.6 3.4 6 3.4 11.1 0 4.1-2.6 6.9-6.5 6.9z"/>',
    grid: '<rect x="3.5" y="4" width="17" height="16" rx="2.5"/><path d="M3.5 9.5h17M3.5 15h17M9 4v16"/>',
    user: '<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20.5c1.2-3.8 4-5.6 7.5-5.6s6.3 1.8 7.5 5.6"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
    play: '<path d="M8 5.5v13l10.5-6.5z"/>',
    list: '<path d="M8.5 6.5h11M8.5 12h11M8.5 17.5h11"/><path d="M4.5 6.5h.2M4.5 12h.2M4.5 17.5h.2"/>',
    bolt: '<path d="M13 2.5 4.5 13.5H12l-1 8 8.5-11H12z"/>'
  };
  var ico = function (n, cls) { return '<svg class="ico' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[n] || '') + '</svg>'; };

  var api = {
    DAY: DAY, MOIS: MOIS, MOIS_L: MOIS_L, JOURS: JOURS,
    nf: nf, usd: usd, sUsd: sUsd, upct: upct, sPct: sPct, ds: ds, dn: dn, shortDay: shortDay, longDay: longDay, fullDay: fullDay, dayY: dayY, wdShort: wdShort,
    yearOf: yearOf, monthKey: monthKey, esc: esc, sgn: sgn, pl: pl, cap: cap, dot: dot, r2: r2, median: median, quant: quant, months: months, durTxt: durTxt,
    HOLIDAYS: HOLIDAYS, EARLY: EARLY, isHoliday: isHoliday, isEarly: isEarly, isTrading: isTrading, nextTrading: nextTrading, addSessions: addSessions,
    closeUTC: closeUTC, hm: hm, nyDay: nyDay, parisDay: parisDay, untilTxt: untilTxt,
    MK: MK, ORDER: ORDER, FAM: FAM, FAMS: FAMS, DEF_CT: DEF_CT, STAGES: STAGES, TRIM: TRIM, pxDec: pxDec, pxf: pxf, rawPx: rawPx, gapTxt: gapTxt, lotTxt: lotTxt, lotsW: lotsW,
    ICONS: ICONS, ico: ico
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.EnvSocle = api;
})(this);
