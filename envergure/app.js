/* Envergure · l'interface : Ce soir, Positions, Bilan, Simuler, Compte. Ordinateur et iPhone.
   La logique vit dans des fichiers séparés : socle.js (formats, calendrier, marchés), suivi.js (compte suivi, lots MT5, ordres, trades ;
   contrôlé soir après soir par recherche-trading/atelier/envergure_tests.js), graphes.js (graphiques), engine.js (moteur Triade),
   compte.js (règles FundedNext, copie vérifiée du labo). Ici : l'affichage, les réglages, les cours du moment. */
(function () {
  'use strict';
  var U = window.EnvSocle, G = window.EnvGraphes, E = window.TriadeEngine, AC = window.EnvergureCompte, SV = window.EnvSuivi;
  var VERSION = 'version du 25/12 22:30';
  var $ = function (id) { return document.getElementById(id); };
  var nf = U.nf, usd = U.usd, sUsd = U.sUsd, upct = U.upct, sPct = U.sPct, ds = U.ds, dn = U.dn, shortDay = U.shortDay, longDay = U.longDay, fullDay = U.fullDay,
    dayY = U.dayY, wdShort = U.wdShort, yearOf = U.yearOf, esc = U.esc, sgn = U.sgn, pl = U.pl, cap = U.cap, dot = U.dot, median = U.median, quant = U.quant,
    durTxt = U.durTxt, MK = U.MK, ORDER = U.ORDER, FAM = U.FAM, FAMS = U.FAMS, STAGES = U.STAGES, pxf = U.pxf, rawPx = U.rawPx, gapTxt = U.gapTxt,
    lotTxt = U.lotTxt, lotsW = U.lotsW, ico = U.ico, hm = U.hm, DAY = U.DAY, MOIS_L = U.MOIS_L, r2 = U.r2;
  var FAMC = { idx: 'var(--f-idx)', fx: 'var(--f-fx)', met: 'var(--f-met)' };
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem('envergure:' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('envergure:' + k, JSON.stringify(v)); } catch (e) { /* stockage indisponible */ } }
  };

  /* ---------- réglages ----------
     real : false = compte modèle (ce que donnerait un compte démarré le jour choisi en suivant l'appli, enchaîné comme au labo) ;
            true = le compte FundedNext de l'utilisateur (une étape à la fois, corrections MT5 possibles). */
  var MODEL_START = '2026-12-21';
  var cfg = store.get('cfg2', null);
  if (!cfg) {
    cfg = { real: false, modelStart: MODEL_START, fmt: '1S', size: 50000, swap: true, stage: 'ch', start: null, cycEnd: null, cycLen: 15, ct: {} };
    var old = store.get('cfg', null);                                    // première version de l'appli : tailles de contrat reprises
    if (old && old.ct) cfg.ct = old.ct;
    try { var tr0 = JSON.parse(localStorage.getItem('triade:cfg') || 'null'); if (tr0 && tr0.ct) ORDER.forEach(function (c) { if (!(cfg.ct[c] > 0) && tr0.ct[c] > 0) cfg.ct[c] = tr0.ct[c]; }); } catch (e) { /* rien */ }
  }
  function fixCfg() {
    if (!AC.FORMATS[cfg.fmt]) cfg.fmt = '1S';
    if (!AC.FORMATS[cfg.fmt].price[cfg.size]) cfg.size = 50000;
    if (AC.FORMATS[cfg.fmt].stages.indexOf(cfg.stage) < 0) cfg.stage = AC.FORMATS[cfg.fmt].stages[0];
    if (cfg.cycLen !== 10) cfg.cycLen = 15;
    if (!/^\d{4}-\d\d-\d\d$/.test(cfg.modelStart || '')) cfg.modelStart = MODEL_START;
    cfg.real = !!cfg.real; cfg.ct = cfg.ct || {};
    ORDER.forEach(function (c) { if (!(cfg.ct[c] > 0)) cfg.ct[c] = U.DEF_CT[c]; });
    if (!cfg.start) cfg.start = null;
    if (!cfg.cycEnd) cfg.cycEnd = null;
  }
  fixCfg();
  var priceOf = function (fmt, size, swap) { return Math.round(AC.FORMATS[fmt].price[size] * (swap ? 1.1 : 1) * 100) / 100; };
  var fee = function () { return priceOf(cfg.fmt, cfg.size, cfg.swap); };
  var fixes = store.get('fix', {}), done = store.get('done', {});
  function saveCfg() { fixCfg(); store.set('cfg2', cfg); S.cache.off = null; S.cache.live = null; }

  /* ---------- état ---------- */
  var S = { D: null, Dfull: null, core: null, quotes: null, qTime: 0, qErr: false, updated: '', loadedAt: 0, view: 'soir', mom: null, acc: null, off: null,
    selDay: null, posTab: store.get('posTab', 'open'), bfmt: null, bper: store.get('bper', '5'), bset: store.get('bset', 'f'), sim: null, cache: {}, jobs: {} };
  var qaShift = 0, nowMs = function () { return Date.now() + qaShift; };

  /* ---------- données : cours officiels (publiés chaque soir par GitHub Actions) et cours du moment (TradingView) ---------- */
  function loadData() {
    return Promise.all(['../data/triade-histo.json', '../data/triade.json'].map(function (u) {
      return fetch(u, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(u); return r.json(); });
    })).then(function (files) {
      S.Dfull = E.decode(files);
      setData(S.qaCut ? cutData(S.Dfull, S.qaCut) : S.Dfull);
      S.updated = files[1].updated || files[0].updated; S.loadedAt = Date.now();
    });
  }
  function setData(D) {
    var same = S.D && S.D.days.length === D.days.length && S.D.days[S.D.days.length - 1] === D.days[D.days.length - 1];
    S.D = D; S.core = SV.make({ D: D, E: E, AC: AC, U: U, ct: function () { return cfg.ct; } });
    S.cache = {}; if (!same) S.jobs = {};
  }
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
  /* métaux : le moteur calcule sur le contrat à terme (historique Yahoo), MT5 cote au comptant -> niveaux convertis */
  function metRatio(code) {
    var m = MK[code], q = S.quotes, mo = S.mom, key = 'r-' + code;
    if (q && q[m.spot] && q[m.tv] && mo && mo.pend.length && q[m.tv].c1 > 0) {
      var x = q[m.tv], Lc = S.D.m[code].c[S.D.days.length - 1], r = q[m.spot].c / (x.c * Lc / x.c1);
      if (r > 0.9 && r < 1.05) { var st0 = store.get(key, null); if (!st0 || Math.abs(st0.r - r) > 1e-7) store.set(key, { r: r, at: Date.now() }); return r; }
    }
    var st = store.get(key, null);
    if (st && st.r) return st.r;
    if (q && q[m.spot] && q[m.tv]) { var r2x = q[m.spot].c / q[m.tv].c; if (r2x > 0.9 && r2x < 1.05) return r2x; }
    return null;
  }
  var lvl = function (code, v) { return MK[code].f === 'met' ? v * (metRatio(code) || 1) : v; };

  /* ---------- où en est-on : séances sans cours officiels, moment de la soirée ---------- */
  function moment() {
    var D = S.D, L = D.days[D.days.length - 1], now = nowMs(), today = U.nyDay(now), m = { now: now, L: L, today: today, pend: [] };
    for (var d = U.nextTrading(L); d <= today; d = U.nextTrading(d)) m.pend.push(d);
    if (m.pend.length) {
      m.day = m.pend[m.pend.length - 1]; m.cl = U.closeUTC(m.day); m.win = m.cl - 20 * 60000;
      m.ph = m.day < today ? 'apres' : now < m.win ? 'jour' : now < m.cl ? 'fenetre' : 'apres';
      m.late = m.pend.length > 1;
    } else {
      m.day = L; m.cl = U.closeUTC(L); m.win = m.cl - 20 * 60000;
      m.ph = L === today ? 'officiel' : 'repos';
    }
    m.next = m.ph === 'repos' || m.ph === 'officiel' ? U.nextTrading(Math.max(L, today)) : m.day;
    return m;
  }

  /* ---------- le compte suivi ---------- */
  var cfgKey = function () { return JSON.stringify([cfg.real, cfg.modelStart, cfg.fmt, cfg.size, cfg.swap, cfg.stage, cfg.start, cfg.cycEnd, cfg.cycLen, cfg.ct, cfg.real ? fixes : 0]); };
  function params() {
    if (!cfg.real) return { fmt: cfg.fmt, size: cfg.size, fee: fee(), chain: true, startDay: dn(cfg.modelStart) };
    return { fmt: cfg.fmt, size: cfg.size, fee: fee(), chain: false, stage: cfg.stage, startDay: cfg.start ? dn(cfg.start) : null,
      cycEndDay: cfg.stage === 'f' && cfg.cycEnd ? dn(cfg.cycEnd) : null, cycLen: cfg.cycLen, fix: fixes };
  }
  function offAcc() {                                                   // compte au dernier cours officiel
    var k = cfgKey();
    if (!S.cache.off || S.cache.off.k !== k) S.cache.off = { k: k, A: S.core.account(params()) };
    return S.cache.off.A;
  }
  function liveAcc(m) {                                                 // compte avec la séance du moment (null : cours indisponibles)
    if (!m.pend.length) return offAcc();
    var extra = S.core.liveRows(S.quotes, m.pend.length);
    if (!extra) return null;
    var key = m.pend.join(',') + '|' + JSON.stringify(extra), k = key + '|' + cfgKey();   // recalcul seulement si les cours ont bougé
    if (!S.cache.live || S.cache.live.k !== k) S.cache.live = { k: k, A: S.core.account(Object.assign({ extra: extra, pend: m.pend, key: key }, params())) };
    return S.cache.live.A;
  }
  var dayAt = function (A, i) { var T1 = A.days.length - 1; return i <= T1 ? A.days[i] : U.addSessions(A.days[T1], i - T1); };
  var accName = function () { return AC.FORMATS[cfg.fmt].name + ' ' + nf(cfg.size) + ' $'; };

  /* ---------- vues ---------- */
  var VIEWS = ['soir', 'pos', 'bilan', 'simu', 'compte'];
  function show(v) {
    if (VIEWS.indexOf(v) < 0) v = 'soir';
    S.view = v; store.set('view', v);
    document.querySelectorAll('.view').forEach(function (s) { s.hidden = s.id !== 'v-' + v; });
    document.querySelectorAll('[data-v]').forEach(function (b) { if (b.dataset.v === v) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    if (location.hash !== '#' + v) history.replaceState(null, '', '#' + v);
    render();
    window.scrollTo(0, 0);
  }
  document.querySelectorAll('[data-v]').forEach(function (b) { b.addEventListener('click', function () { show(b.dataset.v); }); });
  document.addEventListener('click', function (e) { var g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); show(g.dataset.go); } });

  function render() {
    if (!S.D) return;
    $('boot').hidden = true;
    S.mom = moment();
    S.acc = liveAcc(S.mom);                                             // avec la séance du moment (calcul des cours officiels seuls évité)
    S.off = S.acc ? null : offAcc();
    stamp();
    document.querySelectorAll('.today').forEach(function (el) { el.textContent = cap(longDay(U.parisDay(nowMs()))) + (S.qaCut ? ' · essai' : ''); });
    document.querySelectorAll('.acct-chip').forEach(function (el) {
      el.innerHTML = '<span class="mode ' + (cfg.real ? 'real' : 'model') + '">' + (cfg.real ? 'Mon compte' : 'Compte modèle') + '</span>' + esc(accName()) + ico('chev');
    });
    if (S.view === 'soir') renderSoir();
    else if (S.view === 'pos') renderPos();
    else if (S.view === 'bilan') renderBilan();
    else if (S.view === 'simu') renderSimu();
    else renderCompte();
  }
  function stamp() {
    var m = S.mom, live = m.pend.length && S.acc, d = $('live-dot');
    d.className = 'live-dot' + (live ? ' on' : S.qErr && m.pend.length ? ' warn' : '');
    $('stamp').textContent = live ? 'Cours de ' + hm(S.qTime) : m.pend.length ? (S.qErr ? 'Cours indisponibles' : 'Cours…') : 'Clôture du ' + shortDay(S.D.days[S.D.days.length - 1]);
  }

  /* ---------- petits morceaux réutilisés ---------- */
  var ui = function (fr, en) { return '<b>' + fr + '</b>' + (en ? '<span class="en">' + en + '</span>' : ''); };
  var pill = function (txt, raw) { return '<button type="button" class="val" data-copy="' + raw + '" aria-label="Copier ' + raw + '">' + txt + ico('copy') + '</button>'; };
  var lotPill = function (v) { return pill(lotTxt(v), Math.abs(v).toFixed(2)); };
  var slPill = function (code, v) { var x = lvl(code, v); return pill(pxf(code, x), rawPx(code, x)); };
  var sideTag = function (v) { return '<span class="side ' + (v > 0 ? 'l' : 's') + '">' + (v > 0 ? 'Achat' : 'Vente') + '</span>'; };
  var sym = function (code) { return '<span class="sym">' + MK[code].mt + '</span>'; };
  var fdot = function (code) { return '<span class="fdot f-' + MK[code].f + '"></span>'; };
  var cls = function (v) { return v > 0.5 ? 'pos' : v < -0.5 ? 'neg' : ''; };
  var dnum = function (d) { var n = new Date(d * DAY).getUTCDate(); return n === 1 ? '1er' : String(n); };
  var seg = function (items, cur, attr) { return '<div class="seg" role="group">' + items.map(function (x) { return '<button type="button" ' + attr + '="' + x[0] + '" aria-pressed="' + (String(cur) === String(x[0])) + '">' + x[1] + '</button>'; }).join('') + '</div>'; };
  var empty = function (icon, title, txt) { return '<div class="empty">' + ico(icon) + '<div><b>' + title + '</b>' + (txt ? '<p>' + txt + '</p>' : '') + '</div></div>'; };
  var gauge = function (p, kind) { return '<div class="gauge' + (kind ? ' ' + kind : '') + '"><i style="width:' + Math.max(0, Math.min(100, p * 100)).toFixed(1) + '%"></i></div>'; };
  var openK = {};                                                       // volets ouverts gardés ouverts au rafraîchissement
  document.addEventListener('toggle', function (e) { var d = e.target; if (d.dataset && d.dataset.k) { if (d.open) openK[d.dataset.k] = 1; else delete openK[d.dataset.k]; } }, true);
  function keepOpen(root) { root.querySelectorAll('details[data-k]').forEach(function (d) { if (openK[d.dataset.k]) d.open = true; }); }
  document.addEventListener('click', function (e) {
    var c = e.target.closest('[data-copy]');
    if (!c) return;
    e.preventDefault(); e.stopPropagation();
    var v = c.dataset.copy, ok = function () { c.classList.add('ok'); setTimeout(function () { c.classList.remove('ok'); }, 900); toast('Copié : ' + v); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(v).then(ok, function () { toast(v); }); else toast(v);
  });

  /* ---------- les gestes exacts dans l'appli MetaTrader 5 du téléphone ---------- */
  function mt5Steps(g) {
    var s = MK[g.code].mt, c = '<b>' + s + '</b>', a = Math.abs(g.to), b = Math.abs(g.from), d = r2(Math.abs(a - b));
    var line = '<b class="ln">' + s + ' ' + ((g.from || g.to) > 0 ? 'buy' : 'sell') + '</b>', slp = g.sl ? slPill(g.code, g.sl) : '';
    var hold = 'Onglet ' + ui('Trade') + ' : appui long sur ' + line;
    var order = function (vol, buy, label) {
      return ['Onglet ' + ui('Cotations', 'Quotes') + ' : touche ' + c + ', puis ' + ui('Trader', 'Trade') + '.', (label || 'Volume') + ' ' + lotPill(vol) + ' · S/L ' + slp + ' · T/P : vide.', ui(buy ? 'Acheter' : 'Vendre', buy ? 'Buy by Market' : 'Sell by Market') + '.'];
    };
    var modify = function (lead) { return (lead || 'Appui long sur ') + line + ' → ' + ui('Modifier la position', 'Modify position') + ' : S/L ' + slp + ', puis ' + ui('Modifier', 'Modify') + '.'; };
    var closeAll = hold + ' → ' + ui('Clôturer la position', 'Close position') + ', puis le bouton de clôture en bas.';
    var hedge = 'Ne passe pas d\'ordre ' + (g.from > 0 ? 'Vendre' : 'Acheter') + ' pour fermer : sur un compte FundedNext (en couverture), il ouvrirait une position inverse à côté.';
    var find = MK[g.code].unsure ? 'Symbole introuvable ? Dans Cotations, touche + et cherche « 225 ».' : '';
    if (g.kind === 'open') return { steps: order(a, g.to > 0), tip: find };
    if (g.kind === 'close') return { steps: [closeAll], tip: 'Plusieurs lignes ' + s + ' ? Ferme-les toutes.', warn: hedge };
    if (g.kind === 'cut') return { steps: [hold + ' → ' + ui('Clôturer la position', 'Close position') + '.', 'Volume ' + lotPill(d) + ' : la part à fermer (il reste ' + lotTxt(a) + '), puis le bouton de clôture en bas.', modify('Puis appui long sur ')], warn: hedge };
    if (g.kind === 'add') return { steps: order(d, g.to > 0, 'Volume (le supplément)').concat([modify('Ancienne ligne : appui long sur ')]), tip: 'MT5 affiche deux lignes ' + s + ' : c\'est normal, elles gardent le même stop.' };
    if (g.kind === 'flip') return { steps: [closeAll].concat(order(a, g.to > 0)), warn: 'Ferme d\'abord l\'ancienne ligne : un ordre inverse seul la laisserait ouverte à côté.' };
    if (g.kind === 'stop') return { steps: [hold + ' → ' + ui('Modifier la position', 'Modify position') + '.', 'S/L ' + slp + ', puis ' + ui('Modifier', 'Modify') + '.'], tip: 'Plusieurs lignes ' + s + ' ? Le même stop sur chacune.' };
    return { lead: 'Position absente de ton MT5 ? Pour l\'ouvrir :', steps: order(a, g.to > 0), tip: find };
  }
  function mt5Box(g, sum, key) {
    var s = mt5Steps(g);
    return '<details class="mt5" data-k="' + esc(key) + '"><summary>' + ico('phone') + '<span class="t">Sur MT5</span><span class="s">' + sum + '</span>' + ico('down', 'chev') + '</summary>' +
      '<div class="mt5-b">' + (s.lead ? '<p class="lead5">' + s.lead + '</p>' : '') + '<ol class="st5">' + s.steps.map(function (x) { return '<li><span>' + x + '</span></li>'; }).join('') + '</ol>' +
      (s.warn ? '<p class="w5">' + ico('alert') + '<span>' + s.warn + '</span></p>' : '') + (s.tip ? '<p class="t5">' + s.tip + '</p>' : '') + '</div></details>';
  }

  /* ======================================================================================
     CE SOIR
     ====================================================================================== */
  var GROUPS = [['close', 'À fermer'], ['flip', 'À retourner'], ['cut', 'À alléger'], ['open', 'À ouvrir'], ['add', 'À renforcer'], ['stop', 'Stops à déplacer']];
  function dayLabel(O) {
    if (O.cycle) return 'fin de cycle';
    if (O.lost) return 'compte perdu';
    if (O.first) return O.n ? pl(O.n, 'ouverture') : 'départ';
    if (O.ev.some(function (e) { return e.type === 'reussite'; })) return 'étape réussie';
    if (O.n) return pl(O.n, 'ordre');
    if (O.nStop) return 'stops';
    return 'rien';
  }
  function orderCard(A, t, o, key, live) {
    var a = Math.abs(o.to), b = Math.abs(o.from), d = r2(Math.abs(a - b)), m = MK[o.code], st = o.stop;
    var verb, lots, sub, sum, kind, side = o.to || o.from;
    if (o.type === 'open') { verb = o.to > 0 ? 'Acheter' : 'Vendre'; lots = a; kind = o.to > 0 ? 'buy' : 'sell'; sub = 'nouvelle position'; sum = 'nouvelle ligne de ' + lotTxt(a) + ' avec son stop'; }
    else if (o.type === 'close') { verb = 'Fermer'; lots = b; kind = 'close'; sub = 'toute la position ' + (o.from > 0 ? 'acheteuse' : 'vendeuse'); sum = 'appui long sur la ligne, puis Clôturer'; }
    else if (o.type === 'flip') { verb = 'Retourner'; lots = a; kind = o.to > 0 ? 'buy' : 'sell'; sub = 'fermer ' + (o.from > 0 ? 'l\'achat' : 'la vente') + ' de ' + lotsW(b) + ', puis ' + (o.to > 0 ? 'acheter ' : 'vendre ') + lotsW(a); sum = 'fermer, puis ' + (o.to > 0 ? 'acheter ' : 'vendre ') + lotTxt(a); }
    else if (o.type === 'add') { verb = 'Renforcer'; lots = d; kind = o.to > 0 ? 'buy' : 'sell'; sub = 'de ' + lotTxt(b) + ' à ' + lotsW(a) + ', même stop sur les deux lignes'; sum = 'nouvelle ligne de ' + lotTxt(d) + ', puis le stop'; }
    else { verb = 'Alléger'; lots = d; kind = 'close'; sub = 'de ' + lotTxt(b) + ' à ' + lotsW(a) + ', puis nouveau stop'; sum = 'fermer ' + lotTxt(d) + ', puis le stop'; }
    var isDone = !!done[key];
    var slLine = st && o.type !== 'close' ? '<div class="oc-sl"><span class="k">Stop</span>' + slPill(o.code, st.lvl) + '<span class="g">à ' + gapTxt(o.code, lvl(o.code, st.gap)) + ' · ' + upct(st.pct, 2) + '</span></div>' : '';
    return '<div class="oc ' + kind + (isDone ? ' done' : '') + (live ? '' : ' past') + '">' +
      '<div class="oc-h"><span class="oc-ic">' + ico(o.type === 'open' ? kind : o.type) + '</span><div class="oc-t"><div class="oc-l1"><b class="verb">' + verb + '</b><b class="lots">' + lotsW(lots) + '</b>' + sym(o.code) + sideTag(side) + '</div>' +
      '<div class="oc-l2">' + esc(m.n) + ' · ' + sub + '</div></div>' +
      '<button class="check" type="button" data-done="' + key + '" aria-label="' + (isDone ? 'Marquer comme non fait' : 'Marquer comme fait') + '" aria-pressed="' + isDone + '">' + ico('check') + '</button></div>' +
      slLine + mt5Box({ kind: o.type, code: o.code, from: o.from, to: o.to, sl: st ? st.lvl : null }, sum, 'o:' + key) + '</div>';
  }
  function stopsBlock(list, dkey, live) {
    var rows = list.map(function (o) {
      var key = dkey + ':' + o.code, isDone = !!done[key];
      return '<div class="srow' + (isDone ? ' done' : '') + '">' + fdot(o.code) + '<span class="nm"><b>' + MK[o.code].mt + '</b>' + sideTag(o.to) + '</span>' +
        '<span class="old">' + (o.oldStop ? pxf(o.code, lvl(o.code, o.oldStop.lvl)) : '—') + '</span>' + ico('chev', 'arr') + slPill(o.code, o.stop.lvl) +
        '<button class="check sm" type="button" data-done="' + key + '" aria-label="Fait" aria-pressed="' + isDone + '">' + ico('check') + '</button></div>';
    }).join('');
    var g = { kind: 'stop', code: list[0].code, from: list[0].to, to: list[0].to, sl: list[0].stop.lvl };
    var s = mt5Steps(g);
    return '<div class="stops' + (live ? '' : ' past') + '"><div class="shead"><span>Marché</span><span>Ancien stop</span><span></span><span>Nouveau stop</span></div>' + rows +
      '<details class="mt5" data-k="s:' + dkey + '"><summary>' + ico('phone') + '<span class="t">Sur MT5</span><span class="s">pour chaque ligne : Modifier la position, puis S/L</span>' + ico('down', 'chev') + '</summary>' +
      '<div class="mt5-b"><ol class="st5"><li><span>Onglet ' + ui('Trade') + ' : appui long sur la ligne du marché → ' + ui('Modifier la position', 'Modify position') + '.</span></li><li><span>S/L : le nouveau stop (touche-le ci-dessus pour le copier), puis ' + ui('Modifier', 'Modify') + '.</span></li></ol>' +
      '<p class="t5">' + s.tip.replace(MK[g.code].mt, 'du même marché') + ' Les lots ne changent pas.</p></div></details></div>';
  }
  function ordersHtml(A, t, O, live) {
    var dkey = ds(A.days[t]), html = '';
    if (O.hits.length) {
      html += '<div class="hits"><div class="hits-h">' + ico('stop') + '<b>' + (O.hits.length > 1 ? 'Stops touchés' : 'Stop touché') + ' dans la journée</b><span class="' + cls(O.hits.reduce(function (s, h) { return s + h.v; }, 0)) + '">' + sUsd(O.hits.reduce(function (s, h) { return s + h.v; }, 0)) + '</span></div>' +
        O.hits.map(function (h) { return '<div class="hit">' + fdot(h.code) + '<span><b>' + MK[h.code].mt + '</b> ' + (h.held > 0 ? 'achat' : 'vente') + ' de ' + lotsW(h.held) + ' fermé au stop ' + pxf(h.code, lvl(h.code, h.px)) + '</span><span class="' + cls(h.v) + '">' + sUsd(h.v) + '</span></div>'; }).join('') +
        '<p>MT5 ferme ces positions tout seul : rien à faire. ' + (cfg.real ? 'S\'il ne l\'a pas fait, corrige-le dans Positions.' : '') + '</p></div>';
    }
    if (O.cycle) return html + empty('sync', 'Fin de cycle FundedNext : rien à faire ce soir.', 'FundedNext ferme toutes les positions à la fin du cycle. Le moteur rachète les marchés au soir de séance suivant, avec des stops neufs.');
    var n = O.list.length;
    if (!n) {
      var nOpen = S.core.lots(A, t).filter(function (x) { return x; }).length;
      return html + empty('check', live ? 'Rien à faire ce soir.' : 'Aucun ordre ce soir-là.', nOpen ? pl(nOpen, 'position reste', 'positions restent') + ' en place avec ' + (nOpen > 1 ? 'leurs' : 'son') + ' stop' + (nOpen > 1 ? 's' : '') + '. Détail dans Positions.' : 'Aucune position en cours.');
    }
    var nd = O.list.filter(function (o) { return done[dkey + ':' + o.code]; }).length;
    html += '<div class="ord-head"><h2>' + (O.first ? 'Premières positions' : live ? 'Ordres à passer' : 'Ordres de ce soir-là') + '</h2><span class="small">' + nd + ' sur ' + n + ' fait' + (nd > 1 ? 's' : '') + '</span></div>' + gauge(nd / n, 'thin');
    GROUPS.forEach(function (g) {
      var L = O.list.filter(function (o) { return o.type === g[0]; });
      if (!L.length) return;
      html += '<div class="grp"><p class="grp-t">' + g[1] + '<span>' + L.length + '</span></p>' + (g[0] === 'stop' ? stopsBlock(L, dkey, live) : L.map(function (o) { return orderCard(A, t, o, dkey + ':' + o.code, live); }).join('')) + '</div>';
    });
    var rest = S.core.lots(A, t).filter(function (x, j) { return x && !O.list.some(function (o) { return o.j === j; }); }).length;
    if (rest) html += '<p class="muted">' + pl(rest, 'autre position reste', 'autres positions restent') + ' en place, sans changement.</p>';
    return html;
  }
  function accountCard(A, t, N) {
    var F = A.F, size = A.size, st = N.stage, h = '';
    var since = A.days[A.s0], nSes = t - A.s0;
    h += '<div class="acct-h"><span class="mode ' + (cfg.real ? 'real' : 'model') + '">' + (cfg.real ? 'Mon compte' : 'Compte modèle') + '</span><b>' + esc(accName()) + '</b>' +
      '<span class="small">' + STAGES[st] + (A.fresh ? ' · pas encore démarré' : ' · depuis le ' + dayY(since, A.days[t]) + (nSes > 0 ? ' (' + pl(nSes, 'séance') + ')' : '')) + '</span></div>';
    var row = function (k, v, sub, extra) { return '<div class="arow"><div><span>' + k + '</span><b>' + v + '</b></div><small>' + sub + '</small>' + (extra || '') + '</div>'; };
    h += row('Équité estimée', usd(N.eq), Math.abs(N.flo) >= 1 ? 'dont ' + sUsd(N.flo) + ' latents' : 'aucun gain latent');
    if (st !== 'f') h += row('Objectif +' + nf(F.tgt[st] * 100, 0) + ' %', usd(N.goal), N.eq >= N.goal ? 'atteint (estimé)' : 'reste ' + usd(N.goal - N.eq), gauge(Math.max(0, N.prog), 'good'));
    else {
      var ce = S.core.cycleEnd(A, t);
      h += row('Cycle FundedNext', ce === null ? '—' : ce === t ? 'fin ce soir' : 'fin le ' + shortDay(dayAt(A, ce)), N.eq > size ? 'retrait estimé ' + usd(0.8 * (N.eq - size)) : usd(size - N.eq) + ' sous le départ : pas de retrait');
    }
    h += row('Risque aux stops', upct(N.risk.tot, 2), 'limite du jour ' + nf(N.dl * 100, 0) + ' %', gauge(N.risk.tot / N.dl, N.risk.tot / N.dl > 0.97 ? 'low' : ''));
    h += row('Marge avant −' + nf(F.ml * 100, 0) + ' %', N.room < 0 ? '<span class="neg">dépassée</span>' : usd(N.room), 'plancher ' + usd(N.floor), gauge(N.room / (F.ml * size), N.room < 0.02 * size ? 'low' : ''));
    if (!cfg.real) {
      var evs = A.ev.filter(function (e) { return (e.type === 'reussite' || e.type === 'crame' || e.type === 'paiement') && e.t <= t; });
      var paid = evs.filter(function (e) { return e.type === 'paiement'; }).reduce(function (s, e) { return s + e.v; }, 0), last = evs.filter(function (e) { return e.type !== 'paiement'; }).pop();
      h += '<p class="acct-note">' + (last ? (last.type === 'reussite' ? STAGES[last.stage] + ' réussi' + (last.stage === 'ch' ? '' : 'e') + ' le ' + shortDay(A.days[last.t]) + '. ' : 'Compte perdu le ' + shortDay(A.days[last.t]) + ', nouveau challenge acheté. ') : '') +
        (paid ? 'Retraits : ' + usd(paid) + '. ' : '') + 'Ce que donnerait un compte démarré le ' + fullDay(dn(cfg.modelStart)) + ' en suivant l\'appli. Ton challenge acheté ? <a href="#compte" data-go="compte">Je démarre mon compte</a>.</p>';
    }
    return h;
  }
  function renderSoir() {
    var m = S.mom, live = S.acc, A = live || S.off, waiting = m.pend.length > 0 && !live;
    var tLast = A.t, tonight = waiting ? null : (m.pend.length || m.ph === 'officiel') ? tLast : null;
    var t = tLast;
    if (S.selDay !== null) { var si = A.days.indexOf(S.selDay); if (si >= A.s0 && si <= tLast && si !== tLast) t = si; else S.selDay = null; }
    var isTonight = tonight !== null && t === tonight, day = A.days[t], O = S.core.orders(A, t), N = S.core.nums(A, t);
    var n = O.list.length, nAct = O.n;

    // les derniers soirs
    var from = Math.max(A.s0, tLast - 6), pills = '';
    for (var i = from; i <= tLast; i++) {
      var Oi = i === t ? O : S.core.orders(A, i);
      pills += '<button type="button" class="day' + (i === t ? ' on' : '') + (i === tonight ? ' today' : '') + (Oi.n || Oi.cycle || Oi.lost ? ' has' : Oi.nStop ? ' some' : '') + '" data-day="' + A.days[i] + '"' + (i === t ? ' aria-current="date"' : '') + '>' +
        '<b>' + wdShort(A.days[i]) + ' ' + dnum(A.days[i]) + '</b><small>' + (i === tonight ? 'ce soir · ' : '') + dayLabel(Oi) + '</small></button>';
    }
    if (waiting) pills += '<span class="day wait"><b>' + wdShort(m.day) + ' ' + dnum(m.day) + '</b><small>ce soir · en attente</small></span>';
    if (m.ph === 'repos' || m.ph === 'officiel') pills += '<span class="day next"><b>' + wdShort(m.next) + ' ' + dnum(m.next) + '</b><small>prochain soir</small></span>';
    $('s-days').innerHTML = pills;
    var on = $('s-days').querySelector('.on'); if (on && on.scrollIntoView) $('s-days').scrollLeft = on.offsetLeft - $('s-days').clientWidth + on.offsetWidth + 24;

    // le verdict
    var eyebrow, big, sub, chips = [], tl = '';
    var cnt = function (k) { return k ? pl(k, 'ordre') : 'rien à faire'; };
    var nm = (n && !nAct) ? pl(n, 'stop') + ' à déplacer' : nAct ? pl(nAct, 'ordre') + (O.nStop ? ' + ' + pl(O.nStop, 'stop') + ' à déplacer' : '') : 'rien à faire';
    if (waiting && S.selDay === null) {
      eyebrow = cap(longDay(m.day));
      big = S.qErr ? 'Cours du moment indisponibles' : 'Chargement des cours du moment…';
      sub = 'Les ordres de ce soir s\'afficheront dès que les cours arriveront (nouvel essai chaque minute). Ci-dessous : le dernier soir connu, ' + longDay(day) + '.';
    } else if (!isTonight) {
      if (m.ph === 'repos' && S.selDay === null) {
        eyebrow = cap(longDay(m.today));
        big = 'Pas de séance aujourd\'hui';
        sub = 'Prochain soir d\'ordres : ' + longDay(m.next) + ', entre ' + hm(U.closeUTC(m.next) - 20 * 60000) + ' et ' + hm(U.closeUTC(m.next)) + '. Ci-dessous, les ordres du dernier soir (' + longDay(day) + ') : vérifie qu\'ils ont bien été passés.';
      } else {
        eyebrow = 'Soir passé';
        big = cap(longDay(day)) + ' : ' + (O.cycle ? 'fin de cycle' : nAct || n ? nm : 'aucun ordre');
        sub = 'Ordres calculés avec les cours officiels de ce soir-là. Les positions d\'aujourd\'hui sont dans Positions.';
        chips.push('<button type="button" class="chip btnchip" data-day="now">' + ico('chev') + 'Revenir à ce soir</button>');
      }
    } else {
      eyebrow = cap(longDay(day)) + (m.ph === 'jour' ? ' · aperçu de ' + hm(S.qTime) : '');
      var tw = function (x) { return O.first ? 'Premier soir : ' + (O.n ? pl(O.n, 'position') + ' à ouvrir' : 'rien à ouvrir') : x; };
      if (O.cycle) { big = 'Fin de cycle : rien à faire ce soir'; sub = 'FundedNext ferme toutes les positions à la fin du cycle. Le moteur rachète le soir de séance suivant (' + longDay(U.nextTrading(day)) + '), stops neufs.'; }
      else if (m.ph === 'jour') { big = tw('Ce soir : ' + (n ? 'probablement ' + nm : 'probablement rien à faire')); sub = 'Aperçu avec les cours du moment (différés de 10 à 20 min) : la liste peut encore changer. Ordres à passer entre ' + hm(m.win) + ' et ' + hm(m.cl) + '.'; chips.push('<span class="chip">' + ico('clock') + 'Ordres dans ' + U.untilTxt(m.win - m.now) + '</span>'); }
      else if (m.ph === 'fenetre') { big = tw('C\'est l\'heure : ' + nm); sub = n ? 'Passe ces ordres sur MT5 avant ' + hm(m.cl) + ' (clôture de New York), puis coche-les.' : 'Aucun ordre : tes positions restent en place avec leurs stops.'; chips.push('<span class="chip hot">' + ico('clock') + 'Clôture dans ' + U.untilTxt(m.cl - m.now) + '</span>'); }
      else if (m.ph === 'apres') {
        var shut = m.now > m.cl + 60 * 60000 || m.day < m.today;                 // CFD fermés (vers 23 h, heure de Paris)
        big = tw('Ordres de ce soir : ' + nm);
        if (!n) sub = 'Aucun ordre : tes positions restent en place avec leurs stops.';
        else if (!shut) sub = 'Pas encore passés ? Les CFD restent ouverts jusqu\'à 23 h environ. La clôture officielle confirmera la liste dans la soirée.';
        else if (O.first && cfg.real) { big = 'Premier soir passé : prochain rendez-vous ' + longDay(U.nextTrading(day)); sub = 'Les CFD sont fermés. Si tu n\'as pas passé ces ordres, ne fais rien : le soir venu, l\'appli recalculera tes premières positions avec les cours du jour.'; }
        else sub = 'Fenêtre passée (CFD fermés vers 23 h). Ordres pas encore passés ? Passe-les demain dès l\'ouverture, mêmes lots et mêmes stops, puis coche-les.';
      }
      else { big = tw('Ordres de ce soir : ' + nm); sub = (n ? 'Confirmés par les cours de clôture officiels. ' : 'Confirmé par les cours de clôture officiels. ') + 'Prochain soir d\'ordres : ' + longDay(m.next) + ', avant ' + hm(U.closeUTC(m.next)) + '.'; chips.push('<span class="chip">' + ico('check') + 'Liste confirmée</span>'); }
      var stp = { jour: 0, fenetre: 1, apres: 2, officiel: 3 }[m.ph];
      tl = '<div class="tl">' + [['Aperçu', 'avant ' + hm(m.win)], ['Ordres', hm(m.win) + ' – ' + hm(m.cl)], ['Clôture', 'CFD ouverts jusqu\'à 23 h'], ['Officiel', 'liste confirmée']]
        .map(function (x, k) { return '<div class="' + (k < stp ? 'done' : k === stp ? 'now' : '') + '"><b>' + x[0] + '</b>' + x[1] + '</div>'; }).join('') + '</div>';
    }
    if (!O.cycle && (isTonight || S.selDay !== null)) chips.push('<span class="chip">' + ico('sync') + (S.core.isRevision(t) ? 'Soir de révision des stops' : 'Révision des stops : ' + shortDay(dayAt(A, S.core.nextRevision(t)))) + '</span>');
    if (m.late) chips.push('<span class="chip warn">' + ico('alert') + 'Cours officiels en retard</span>');
    $('s-hero').innerHTML = '<p class="eyebrow">' + esc(eyebrow) + '</p><div class="big">' + esc(big) + '</div><p class="sub">' + esc(sub) + '</p>' + (chips.length ? '<div class="chips">' + chips.join('') + '</div>' : '') + tl;

    // bandeaux d'événements
    var ban = '';
    O.ev.forEach(function (e) {
      if (e.type === 'reussite') ban += '<div class="banner ok">' + ico('flag') + '<span><b>' + STAGES[e.stage] + ' réussi' + (e.stage === 'ch' ? '' : 'e') + ' ce soir-là (équité ' + usd(e.bal) + ').</b> Tout est fermé ; ' + (e.next === 'f' ? 'le compte financé démarre' : 'la phase 2 démarre') + ' le soir suivant, sans position.</span></div>';
      if (e.type === 'crame') ban += '<div class="banner crit">' + ico('flame') + '<span><b>Compte perdu ce jour-là : ' + (e.why === 'jour' ? 'perte du jour au-delà de ' + nf(A.F.dl * 100, 0) + ' %' : 'solde sous le plancher de ' + usd((1 - A.F.ml) * A.size)) + '.</b> Le compte modèle rachète un challenge et rouvre ses positions le soir même.</span></div>';
      if (e.type === 'paiement') ban += '<div class="banner ok">' + ico('cash') + '<span><b>Retrait estimé : ' + usd(e.v) + '</b> (80 % de ' + usd(e.gross) + (e.refund ? ', prix du challenge remboursé' : '') + ').</span></div>';
    });
    if (cfg.real) {
      var goalEv = A.ev.filter(function (e) { return e.type === 'objectif' && e.t <= t; })[0], limEv = A.ev.filter(function (e) { return e.type === 'limite' && e.t <= t; })[0];
      if (goalEv && limEv) { if (goalEv.t <= limEv.t) limEv = null; else goalEv = null; }
      if (goalEv && cfg.stage !== 'f') ban += '<div class="banner ok">' + ico('flag') + '<span><b>Objectif atteint selon l\'appli' + (goalEv.t < t ? ' depuis le ' + shortDay(A.days[goalEv.t]) : ' ce soir') + ' (équité estimée ' + usd(N.eq) + ').</b> Regarde l\'équité (Equity) sur MT5 : si elle dépasse ' + usd(N.goal) + ', ferme toutes les positions et ne passe pas les ordres ci-dessous. FundedNext ne compte l\'objectif que sur les trades fermés.' +
        '<br><button type="button" class="btn ink" data-stagego="next">' + ico('check') + (cfg.stage === 'p1' ? 'Phase 1 réussie : passer à la phase 2' : 'Challenge réussi : passer au compte financé') + '</button></span></div>';
      if (limEv) ban += '<div class="banner crit">' + ico('alert') + '<span><b>Selon l\'appli, la limite de ' + (limEv.why === 'jour' ? 'perte du jour' : 'perte max') + ' a été touchée le ' + dot(shortDay(A.days[limEv.t])) + '</b> Vérifie ton compte sur FundedNext. S\'il est fermé, indique-le : l\'appli repartira d\'un challenge neuf.' +
        '<br><button type="button" class="btn warn" data-stagego="lost">' + ico('flame') + 'Compte perdu : nouveau challenge</button></span></div>';
    }
    var body = waiting && S.selDay === null && t === tLast ? ordersHtml(A, t, O, false).replace('Ordres de ce soir-là', 'Ordres du ' + longDay(day)) : ordersHtml(A, t, O, isTonight);
    if (cfg.real && A.fresh && isTonight && O.list.length) body += '<div class="startbox"><span>Ordres passés sur MT5 ? L\'appli suivra ton compte à partir de ce soir.</span><button type="button" class="btn acc" data-start="' + ds(day) + '">' + ico('check') + 'J\'ai passé mes premiers ordres</button></div>';
    $('s-orders').innerHTML = ban + body; keepOpen($('s-orders'));

    // le compte et les infos utiles
    $('s-acct').innerHTML = accountCard(A, t, N);
    var notes = [];
    if (cfg.real && A.fresh) notes.push(['warn', 'alert', '<b>Compte pas encore démarré.</b> Le premier soir, l\'appli donne une position sur chaque marché que le moteur tient. Une fois les ordres passés, appuie sur « J\'ai passé mes premiers ordres ».']);
    if (m.late) notes.push(['warn', 'alert', '<b>Cours officiels en retard</b> (dernier : ' + longDay(m.L) + ') : ordres calculés avec les cours du moment, confirmés à l\'arrivée des cours officiels. ' +
      (m.pend.length > 2 ? 'Il manque ' + (m.pend.length - 1) + ' séances : liste approximative.' : 'Pour ' + longDay(m.pend[0]) + ', on n\'a que la clôture' + (cfg.real ? ' : si MT5 a fermé une position sur son stop ce jour-là, signale-le dans Positions.' : ' : un stop touché en cours de séance ce jour-là peut encore changer la liste (6 soirs sur 120 rejoués).'))]);
    if (O.list.some(function (o) { return MK[o.code].f === 'met'; }) && (!metRatio('XAUUSD') || !metRatio('XAGUSD'))) notes.push(['warn', 'alert', '<b>Or et argent : niveaux sur le contrat à terme</b> (cours au comptant indisponibles). Sur MT5, le comptant cote un peu plus bas : attends le prochain rafraîchissement.']);
    if (O.list.some(function (o) { return o.code === 'JP225'; })) notes.push(['', 'info', '<b>Nikkei 225 :</b> symbole pas trouvé sous le nom JP225 sur le MT5 de FundedNext lors du relevé du labo, et taille de contrat non confirmée. Vérifie-la (Spécification) ; si le symbole n\'existe pas, passe cet ordre.']);
    if (A.account.stage === 'f') { var ce2 = S.core.cycleEnd(A, tLast); if (ce2 !== null) notes.push(['', 'clock', '<b>Cycle FundedNext : fin le ' + dot(longDay(dayAt(A, ce2))) + '</b> FundedNext ferme alors toutes les positions (retrait possible si le cycle est gagnant) ; le moteur rachète le soir suivant.' + (cfg.real ? (cfg.cycEnd ? '' : ' Date calculée : vérifie-la sur ton tableau de bord FundedNext et indique-la dans Compte si elle diffère.') : '')]); }
    var cl = U.closeUTC(m.next), early = U.isEarly(m.next);
    if (hm(cl) !== '22 h 00') notes.push([early ? 'warn' : '', 'clock', '<b>Clôture de New York à ' + hm(cl) + '</b> (heure de Paris) le ' + longDay(m.next) + (early ? ' : séance courte, ordres entre ' + hm(cl - 20 * 60000) + ' et ' + hm(cl) + '.' : ' : décalage d\'heure d\'été entre l\'Europe et les États-Unis.')]);
    var seenH = false, seenE = false;
    for (var d = m.next + 1, k = 0; k < 8; d++, k++) {
      var w = new Date(d * DAY).getUTCDay();
      if (w === 0 || w === 6) continue;
      if (!seenH && U.isHoliday(d)) { seenH = true; notes.push(['', 'info', '<b>Bourse de New York fermée le ' + dot(longDay(d)) + '</b> Pas d\'ordre ce soir-là ; positions et stops restent en place.']); }
      else if (!seenE && U.isEarly(d)) { seenE = true; notes.push(['warn', 'clock', '<b>Séance courte le ' + longDay(d) + '</b> : clôture de New York à ' + hm(U.closeUTC(d)) + ' (heure de Paris), ordres à passer avant.']); }
    }
    notes.push(['', 'info', 'Or et argent : niveaux ramenés au cours au comptant de MT5. Indices au comptant (DAX, CAC, FTSE : clôture de leur séance). MT5 peut différer de quelques points : garde les niveaux indiqués.']);
    $('s-notes').innerHTML = '<h2>À savoir</h2><ul class="notes">' + notes.map(function (x) { return '<li class="' + x[0] + '">' + ico(x[1]) + '<span>' + x[2] + '</span></li>'; }).join('') + '</ul>';
  }
  document.addEventListener('click', function (e) {
    var dy = e.target.closest('[data-day]');
    if (dy) { S.selDay = dy.dataset.day === 'now' ? null : +dy.dataset.day; var A = S.acc || offAcc(); if (S.selDay === A.days[A.t]) S.selDay = null; renderSoir(); return; }
    var b = e.target.closest('[data-start]');
    if (b) { cfg.start = b.dataset.start; saveCfg(); render(); toast('Compte suivi depuis le ' + shortDay(dn(cfg.start))); return; }
    var s = e.target.closest('[data-stagego]');
    if (s) {
      var F = AC.FORMATS[cfg.fmt], i = F.stages.indexOf(cfg.stage);
      if (s.dataset.stagego === 'next') { if (!confirm('Passer à l\'étape suivante (' + STAGES[F.stages[i + 1]] + ') ? Le nouveau compte démarre sans position.')) return; cfg.stage = F.stages[i + 1]; }
      else { if (!confirm('Compte perdu : repartir d\'un challenge neuf, sans position ?')) return; cfg.stage = F.stages[0]; }
      cfg.start = null; cfg.cycEnd = null; cfg.cycLen = 15; saveCfg(); render(); toast(STAGES[cfg.stage] + ' : nouveau compte sans position');
      return;
    }
    var c = e.target.closest('[data-done]');
    if (c) {
      var k = c.dataset.done;
      if (done[k]) delete done[k]; else done[k] = 1;
      var keep = {}, lim = ds(U.parisDay(nowMs()) - 70);
      Object.keys(done).forEach(function (x) { if (x.slice(0, 10) >= lim) keep[x] = done[x]; });
      done = keep; store.set('done', done); renderSoir();
    }
  });

  /* ======================================================================================
     POSITIONS
     ====================================================================================== */
  function ladder(code, h, entry, stop, C) {
    var vals = [stop, C, entry], lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals), pad = (hi - lo) * 0.08 || C * 0.001; lo -= pad; hi += pad;
    var P = function (v) { return (v - lo) / (hi - lo) * 100; }, al = function (p) { return p < 14 ? ' l0' : p > 86 ? ' r0' : ''; };
    var lb = function (k, v, txt, pos) { var p = P(v); return '<div class="lb ' + pos + ' ' + k + al(p) + '" style="left:' + p.toFixed(2) + '%"><b>' + pxf(code, lvl(code, v)) + '</b>' + txt + '</div>'; };
    var good = h > 0 ? C >= entry : C <= entry, a = Math.min(P(entry), P(C)), w = Math.abs(P(C) - P(entry)), near = Math.abs(P(entry) - P(C)) < 16;
    return '<div class="ladder" role="img" aria-label="Cours entre le stop et le prix d\'entrée"><div class="tr"></div><div class="cz ' + (good ? 'g' : 'b') + '" style="left:' + a.toFixed(2) + '%;width:' + w.toFixed(2) + '%"></div>' +
      '<div class="k" style="left:' + P(entry).toFixed(2) + '%"></div><div class="k stop" style="left:' + P(stop).toFixed(2) + '%"></div><div class="k px" style="left:' + P(C).toFixed(2) + '%"></div>' +
      lb('stop', stop, 'stop', 'dn') + lb('px', C, 'cours', 'up') + (near ? '' : lb('', entry, 'entrée', 'dn')) + '</div>';
  }
  function posContext() {
    var m = S.mom, A = S.acc || offAcc(), liveDay = !!S.acc && S.acc.live;
    var tPx = A.t, tPos = liveDay && (m.ph === 'jour' || m.ph === 'fenetre') ? A.t - 1 : A.t;
    return { A: A, tPos: tPos, tPx: tPx, liveDay: liveDay, stale: m.pend.length > 0 && !S.acc };
  }
  function renderPos() {
    var P = posContext(), A = P.A, tPos = P.tPos, tPx = P.tPx, R = A.rec, run = A.run, html = '';
    var all = S.core.trades(A), closed = all.filter(function (x) { return x.t1 !== null && x.t1 <= tPos; });
    html += '<div class="ctrls">' + seg([['open', 'En cours'], ['hist', 'Historique' + (closed.length ? ' (' + closed.length + ')' : '')]], S.posTab, 'data-postab') + '</div>';
    if (S.posTab === 'hist') { $('p-body').innerHTML = html + histHtml(A, closed, tPos); keepOpen($('p-body')); return; }
    if (tPos < A.s0) {
      $('p-body').innerHTML = html + '<article class="card">' + empty('clock', 'Aucune position pour l\'instant.', 'Le compte démarre ce soir (' + longDay(A.days[A.s0]) + ') : les premières positions sont dans Ce soir.') + '</article>';
      return;
    }
    var L = S.core.lots(A, tPos), LT = S.core.latent(A, tPos, tPx), rk = S.core.riskAt(A, tPos), openT = {};
    all.forEach(function (x) { if (x.t1 === null || x.t1 > tPos) openT[x.j] = x; });
    var nOpen = L.filter(function (x) { return x; }).length;
    var when = P.stale ? 'cours du moment indisponibles : dernière clôture officielle (' + longDay(A.days[tPx]) + ')' : P.liveDay ? 'cours de ' + hm(S.qTime) + ' (différés de 10 à 20 min), mis à jour chaque minute' : 'clôture officielle du ' + longDay(A.days[tPx]);
    var top = Math.max(A.F.dl, rk.tot) * 1.08, segs = '';
    FAMS.forEach(function (f) { if (rk.by[f] > 0) segs += '<i style="width:' + (rk.by[f] / top * 100).toFixed(2) + '%;background:' + FAMC[f] + '"></i>'; });
    var hitsNow = tPos < tPx ? ORDER.filter(function (c) { var j = S.core.IX[c]; return L[j] && R.HIT[j][tPx] > 0; }) : [];
    html += '<article class="card psum"><div class="psum-g">' +
      '<div><span>Positions</span><b>' + nOpen + ' <small>sur 18</small></b></div>' +
      '<div><span>Gain latent</span><b class="' + cls(LT.tot) + '">' + sUsd(LT.tot) + '</b></div>' +
      '<div><span>Si tout touche son stop</span><b>' + upct(rk.tot, 2) + ' <small>' + usd(rk.tot * A.size) + '</small></b></div>' +
      '<div><span>Exposition</span><b>' + nf(rk.gross, 1) + ' <small>fois le compte</small></b></div></div>' +
      '<div class="rbar" role="img" aria-label="Perte si tous les stops sont touchés, par famille, face à la limite du jour">' + segs + '<span class="lim" style="left:' + (A.F.dl / top * 100).toFixed(1) + '%"></span></div>' +
      '<div class="rleg">' + FAMS.map(function (f) { return '<span>' + '<span class="fdot f-' + f + '"></span>' + FAM[f] + ' <b>' + (rk.by[f] > 0 ? upct(rk.by[f], 2) : '—') + '</b></span>'; }).join('') + '<span class="lim-t">limite du jour ' + nf(A.F.dl * 100, 0) + ' %</span></div>' +
      '<p class="muted">' + cap(when) + '. Stops revus une séance sur cinq (prochaine révision : ' + (S.core.isRevision(tPos + 1) && tPos < tPx ? 'ce soir' : shortDay(dayAt(A, S.core.nextRevision(tPos)))) + ').</p>' +
      (hitsNow.length ? '<p class="banner crit" style="margin-top:10px">' + ico('stop') + '<span><b>Stop touché aujourd\'hui : ' + hitsNow.map(function (c) { return MK[c].mt; }).join(', ') + '.</b> MT5 a fermé ' + (hitsNow.length > 1 ? 'ces positions' : 'cette position') + ' selon les cours du moment.</span></p>' : '') + '</article>';

    var rowsNone = [];
    FAMS.forEach(function (f) {
      var codes = ORDER.filter(function (c) { return MK[c].f === f && L[S.core.IX[c]]; });
      if (!codes.length) return;
      var pnlF = codes.reduce(function (s, c) { return s + LT[S.core.IX[c]]; }, 0), rows = '';
      codes.forEach(function (code) {
        var j = S.core.IX[code], m = MK[code], lots = L[j], st = S.core.stopOf(R, j, tPos), C = run.C[j][tPx], e = R.ENTRY[j][tPos], pnl = LT[j], ot = openT[j];
        var hitToday = tPos < tPx && R.HIT[j][tPx] > 0;
        var risk = Math.abs(lots) * S.core.vpl(run, code, S.core.lastReset(R, j, tPos)) * S.core.riskUnit(R, j, tPos);
        var body = (st ? ladder(code, lots, e, st.lvl, C) : '') + '<dl class="rows">' +
          '<div><dt>Position</dt><dd>' + (lots > 0 ? 'Achat' : 'Vente') + ' de ' + lotsW(lots) + '</dd></div>' +
          '<div><dt>Prix d\'entrée (moyen)</dt><dd>' + pxf(code, lvl(code, e)) + '</dd></div>' +
          '<div><dt>Cours</dt><dd>' + pxf(code, lvl(code, C)) + ' <span class="small">' + sPct(C / e - 1, 2) + '</span></dd></div>' +
          (st ? '<div><dt>Stop (S/L)</dt><dd>' + slPill(code, st.lvl) + '</dd></div><div><dt>Distance au stop</dt><dd>' + gapTxt(code, lvl(code, Math.abs(C - st.lvl))) + ' (' + upct(Math.abs(C - st.lvl) / C, 2) + ')</dd></div>' : '') +
          '<div><dt>Perte si le stop est touché</dt><dd>' + usd(risk) + ' depuis l\'entrée</dd></div>' +
          '<div><dt>Gain latent</dt><dd class="' + cls(pnl) + '">' + sUsd(pnl) + '</dd></div>' +
          (ot ? '<div><dt>' + (lots > 0 ? 'Acheteur' : 'Vendeur') + ' depuis le ' + fullDay(A.days[ot.t0]) + '</dt><dd class="' + cls(ot.pnl) + '">' + sUsd(ot.pnl) + '</dd></div>' : '') + '</dl>' +
          (ot && Math.abs(ot.pnl - pnl) >= 5 ? '<p class="muted">« ' + (lots > 0 ? 'Acheteur' : 'Vendeur') + ' depuis » : tout le résultat depuis l\'ouverture, parts déjà fermées lors des allègements et frais compris.</p>' : '') +
          mt5Box({ kind: 'hold', code: code, from: 0, to: lots, sl: st ? st.lvl : null }, 'position absente de ton MT5 ?', 'n:' + code) + (cfg.real ? fixBox(A, code, j, tPos) : '');
        rows += '<details class="prow" data-k="p:' + code + '"><summary><span class="nm"><b>' + esc(m.n) + '</b>' + sym(code) + '<small>' + sideTag(lots) + lotsW(lots) + (st ? ' · stop ' + pxf(code, lvl(code, st.lvl)) : '') + '</small></span>' +
          '<span class="pl"><b class="' + cls(pnl) + '">' + sUsd(pnl) + '</b><small>' + (hitToday ? '<span class="neg">stop touché</span>' : pxf(code, lvl(code, C))) + '</small></span>' + ico('down', 'chev') + '</summary><div class="pbody">' + body + '</div></details>';
      });
      html += '<article class="card pfam"><div class="card-head"><h2><span class="fdot f-' + f + '"></span>' + FAM[f] + '</h2><span class="small">' + pl(codes.length, 'position') + ' · <span class="' + cls(pnlF) + '">' + sUsd(pnlF) + '</span> latents</span></div>' + rows + '</article>';
    });
    ORDER.forEach(function (code) {
      var j = S.core.IX[code];
      if (L[j]) return;
      var lastHit = -1; for (var q = tPos; q > Math.max(R.s0, tPos - 12); q--) if (R.HIT[j][q] > 0) { lastHit = q; break; }
      var why = lastHit >= 0 ? 'stop touché le ' + shortDay(A.days[lastHit]) + ', retour possible à la révision du ' + shortDay(dayAt(A, S.core.nextRevision(tPos))) : R.HELD[j][tPos] ? 'position plus petite que 0,01 lot sur ce compte' : 'le moteur ne tient pas ce marché';
      rowsNone.push('<div class="nrow">' + fdot(code) + '<b>' + esc(MK[code].n) + '</b>' + sym(code) + '<span>' + why + '</span>' + (cfg.real && lastHit >= 0 ? fixBox(A, code, j, tPos) : '') + '</div>');
    });
    if (rowsNone.length) html += '<article class="card"><div class="card-head"><h2>Sans position</h2><span class="small">' + rowsNone.length + ' marché' + (rowsNone.length > 1 ? 's' : '') + '</span></div><div class="nrows">' + rowsNone.join('') + '</div></article>';
    $('p-body').innerHTML = html; keepOpen($('p-body'));
  }
  function fixBox(A, code, j, t) {
    var R = A.rec, f2 = fixes[code] || {}, fk = Object.keys(f2).sort().reverse(), lots = S.core.lots(A, t)[j];
    var h = '<details class="fixbox" data-k="f:' + code + '"><summary>' + ico('edit') + 'MT5 a fait autre chose ?' + (fk.length ? ' (' + pl(fk.length, 'correction') + ')' : '') + '</summary><div class="fx">' +
      '<p>L\'appli simule les stops avec ses propres cours. Si MT5 a fait autrement, indique-le : le moteur repart de ton compte réel.</p>';
    if (lots) h += '<div class="fixrow"><input type="date" id="fd-' + code + '" value="' + ds(A.days[t]) + '" max="' + ds(A.days[A.t]) + '" aria-label="Jour du stop"><button type="button" class="btn warn" data-fix="stop" data-id="' + code + '">MT5 a fermé la position (stop touché)</button></div>';
    for (var q = t; q > Math.max(R.s0, t - 15); q--) if (R.HIT[j][q] > 0 && !f2[ds(A.days[q])]) h += '<div class="fixrow"><button type="button" class="btn" data-fix="nostop" data-id="' + code + '" data-day="' + ds(A.days[q]) + '">Stop du ' + shortDay(A.days[q]) + ' : MT5 n\'a pas fermé la position</button></div>';
    fk.forEach(function (d) { h += '<div class="fixrow"><span class="small">' + shortDay(dn(d)) + ' : ' + (f2[d] === 'stop' ? 'stop touché sur MT5' : 'stop non touché sur MT5') + '</span><button type="button" class="btn" data-unfix="' + d + '" data-id="' + code + '">Annuler</button></div>'; });
    return h + '</div></details>';
  }
  function histHtml(A, closed, tPos) {
    if (!closed.length) return '<article class="card">' + empty('list', 'Aucun trade fermé pour l\'instant.', 'Le compte suit le moteur depuis le ' + fullDay(A.days[A.s0]) + '. Chaque position fermée (stop, révision, fin de cycle) apparaîtra ici avec son résultat.') + '</article>';
    var st = S.core.tradeStats(closed);
    return '<article class="card"><div class="card-head"><h2>Trades fermés</h2><span class="small">depuis le ' + fullDay(A.days[A.s0]) + '</span></div>' +
      '<div class="kpis k4"><div><span>Résultat</span><b class="' + cls(st.total) + '">' + sUsd(st.total) + '</b></div><div><span>Trades</span><b>' + st.n + '</b></div>' +
      '<div><span>Gagnants</span><b>' + Math.round(st.rate * 100) + ' %</b></div><div><span>Gain moyen / perte moyenne</span><b>' + sUsd(st.avgW) + ' / ' + sUsd(st.avgL) + '</b></div></div>' +
      tradeTable('pos', closed, A.days) + '</article>';
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-postab]');
    if (t) { S.posTab = t.dataset.postab; store.set('posTab', S.posTab); renderPos(); return; }
    var b = e.target.closest('[data-fix],[data-unfix]');
    if (!b) return;
    var code = b.dataset.id;
    fixes[code] = fixes[code] || {};
    if (b.dataset.unfix) { delete fixes[code][b.dataset.unfix]; toast('Correction annulée'); }
    else {
      var inp = $('fd-' + code), d = b.dataset.day || (inp && inp.value);
      if (!d) return;
      if ((S.acc || offAcc()).days.indexOf(dn(d)) < 0) { toast('Ce jour n\'est pas une séance de Bourse'); return; }
      fixes[code][d] = b.dataset.fix; toast('Correction enregistrée');
    }
    if (!Object.keys(fixes[code]).length) delete fixes[code];
    store.set('fix', fixes); S.cache.off = null; S.cache.live = null; render();
  });

  /* ---------- tableau de trades (Positions, Bilan, Simuler) : filtres, tri, pages ---------- */
  var WHY = { stop: 'stop touché', cycle: 'fin de cycle', flip: 'retournée', fin: 'fermée par le moteur', reussite: 'étape réussie', crame: 'compte perdu' };
  var TT = {};
  function tradeRow(x, days) {
    var m = MK[x.code], d0 = days[x.t0], d1 = x.t1 === null ? null : days[x.t1];
    var px = function (v) { return v === v && v > 0 ? pxf(x.code, v) : '—'; };
    return '<div class="trd">' + fdot(x.code) + '<div class="tm"><div class="t1"><b>' + esc(m.n) + '</b>' + sym(x.code) + sideTag(x.side) + '<span class="lt">' + lotsW(x.lotsMax) + '</span></div>' +
      '<div class="t2">' + dayY(d0, d1 || d0) + ' → ' + (d1 === null ? 'en cours' : fullDay(d1)) + (x.t1 !== null ? ' · ' + pl(x.t1 - x.t0, 'séance') + ' · ' + (WHY[x.why] || '') : '') + '</div>' +
      '<div class="t3">' + px(x.entry) + ' → ' + px(x.exit) + (x.stage && x.stage !== 'f' && x.stage !== 'ch' ? ' · ' + STAGES[x.stage].toLowerCase() : x.stage === 'f' ? ' · compte financé' : '') + '</div></div>' +
      '<div class="v ' + cls(x.pnl) + '">' + sUsd(x.pnl) + '</div></div>';
  }
  function tradeTable(id, list, days) {
    var st = TT[id] || (TT[id] = { f: 'all', m: '', s: 'date', n: 30 });
    var codes = ORDER.filter(function (c) { return list.some(function (x) { return x.code === c; }); });
    var fl = list.filter(function (x) { return (st.f === 'all' || (st.f === 'win' ? x.pnl > 0 : x.pnl <= 0)) && (!st.m || x.code === st.m); });
    if (st.s === 'pnl') fl = fl.slice().sort(function (a, b) { return b.pnl - a.pnl; });
    else if (st.s === 'loss') fl = fl.slice().sort(function (a, b) { return a.pnl - b.pnl; });
    var tot = fl.reduce(function (s, x) { return s + x.pnl; }, 0);
    return '<div class="tt" id="tt-' + id + '"><div class="tt-f">' + seg([['all', 'Tous'], ['win', 'Gagnants'], ['loss', 'Perdants']], st.f, 'data-ttf="' + id + '" data-ttfv') +
      '<select data-ttm="' + id + '" aria-label="Marché"><option value="">Tous les marchés</option>' + codes.map(function (c) { return '<option value="' + c + '"' + (st.m === c ? ' selected' : '') + '>' + esc(MK[c].n) + '</option>'; }).join('') + '</select>' +
      '<select data-tts="' + id + '" aria-label="Tri"><option value="date"' + (st.s === 'date' ? ' selected' : '') + '>Plus récents</option><option value="pnl"' + (st.s === 'pnl' ? ' selected' : '') + '>Meilleurs</option><option value="loss"' + (st.s === 'loss' ? ' selected' : '') + '>Pires</option></select></div>' +
      '<p class="tt-s">' + pl(fl.length, 'trade') + ' · <span class="' + cls(tot) + '">' + sUsd(tot) + '</span></p>' +
      (fl.length ? '<div class="trs">' + fl.slice(0, st.n).map(function (x) { return tradeRow(x, days); }).join('') + '</div>' : '<p class="muted">Aucun trade avec ces filtres.</p>') +
      (fl.length > st.n ? '<button type="button" class="more-btn" data-ttmore="' + id + '">Afficher ' + Math.min(30, fl.length - st.n) + ' de plus (' + (fl.length - st.n) + ' restants)</button>' : '') + '</div>';
  }
  function rerender() { if (S.view === 'pos') renderPos(); else if (S.view === 'bilan') renderBilan(); else if (S.view === 'simu') renderSimu(); }
  document.addEventListener('click', function (e) {
    var f = e.target.closest('[data-ttf]'), mo = e.target.closest('[data-ttmore]');
    if (f) { TT[f.dataset.ttf].f = f.dataset.ttfv; TT[f.dataset.ttf].n = 30; }
    if (mo) { TT[mo.dataset.ttmore].n += 30; }
    if (f || mo) rerender();
  });
  document.addEventListener('change', function (e) {
    var m = e.target.closest('[data-ttm]'), s = e.target.closest('[data-tts]');
    if (m) { TT[m.dataset.ttm].m = m.value; TT[m.dataset.ttm].n = 30; rerender(); }
    if (s) { TT[s.dataset.tts].s = s.value; TT[s.dataset.tts].n = 30; rerender(); }
  });

  /* ======================================================================================
     BILAN
     ====================================================================================== */
  var LAB = {                                                            // labo (5.04 et contre-épreuve) : médiane / 10e centile sur 4 ans, comptes perdus
    '1S': [['1995–2001', [7791, 3998, 5.60], [6728, 1446, 1.53]], ['2002–2008', [9277, 6867, 4.01], [6333, 3258, 0.93]], ['2012–2016', [10766, 6285, 3.79], [5895, 3636, 2.16]], ['2017–2022', [6473, 4433, 4.94], [3060, 1441, 1.97]]],
    '2S': [['1995–2001', [9250, 3217, 1.14], [5564, 520, 0.33]], ['2002–2008', [11145, 6834, 0.91], [6621, 3634, 0.11]], ['2012–2016', [11145, 6800, 1.54], [4790, 2087, 0.46]], ['2017–2022', [6973, 4358, 2.18], [2402, 779, 0.94]]]
  };
  function perStart(per) {
    var days = S.D.days, t1 = days.length - 1;
    if (per === 'all') return days.findIndex(function (d) { return d >= dn('2010-03-01'); });
    var cut = days[t1] - Math.round(365.25 * +per);
    return days.findIndex(function (d) { return d >= cut; });
  }
  function engineAcc(fmt, set, per) {                                   // le moteur seul, un compte gardé sans fin (taille du compte financé ou du challenge)
    var i0 = perStart(per), key = ['eng', fmt, set, per, cfg.size, JSON.stringify(cfg.ct)].join('|');
    if (S.cache[key]) return S.cache[key];
    var A = S.core.account({ fmt: fmt, size: cfg.size, fee: 0, chain: false, stage: set === 'f' ? 'f' : AC.FORMATS[fmt].stages[0], startDay: S.D.days[i0] });
    A.i0 = i0;
    return (S.cache[key] = A);
  }
  function engStats(A) {
    var R = A.rec, i0 = A.i0, t1 = A.t, days = A.days, size = A.size, F = A.F;
    var eq = [], dd = [], pk = 0, mdd = 0, mddT = i0, worst = 0, worstT = i0, nLim = 0, base = R.CUM[i0];
    for (var t = i0; t <= t1; t++) {
      var v = R.CUM[t] - base; eq.push(v); pk = Math.max(pk, v); dd.push(v - pk);
      if (v - pk < mdd) { mdd = v - pk; mddT = t; }
      if (t > i0) { if (R.DLOSS[t] < worst) { worst = R.DLOSS[t]; worstT = t; } if (R.DLOSS[t] <= -F.dl * size) nLim++; }
    }
    var Mo = {}; for (t = i0 + 1; t <= t1; t++) { var k = U.monthKey(days[t]); Mo[k] = (Mo[k] || 0) + R.CUM[t] - R.CUM[t - 1]; }
    var mv = Object.keys(Mo).map(function (k2) { return Mo[k2]; });
    return { eq: eq, dd: dd, mdd: mdd, mddT: mddT, worst: worst, worstT: worstT, nLim: nLim, gain: eq[eq.length - 1], yrs: (t1 - i0) / 252, Mo: Mo, mpos: mv.filter(function (x) { return x > 0; }).length, mn: mv.length };
  }
  function accJob(fmt) {                                                // challenges achetés toutes les 2 semaines depuis 2010, gardés 4 ans, aux deux tailles
    var key = fmt + '|' + cfg.size + '|' + cfg.swap + '|' + JSON.stringify(cfg.ct);
    if (S.jobs[key]) return S.jobs[key];
    var days = S.D.days, n = days.length, s0 = days.findIndex(function (d) { return d >= dn('2010-03-01'); }), starts = [];
    for (var s = s0, e = s0; s < n; s += 10) { while (e < n && days[e] < days[s] + 1461) e++; if (e >= n) break; starts.push([s, e - 1]); }
    var job = S.jobs[key] = { key: key, fmt: fmt, starts: starts, i: 0, list: { 'new': [], old: [] }, done: false };
    var F = AC.FORMATS[fmt], V = { 'new': F.vol, old: AC.OLD };
    var runs = {}; ['new', 'old'].forEach(function (k) { runs[k] = { ch: S.core.run(V[k].ch), f: S.core.run(V[k].f) }; });
    var f = priceOf(fmt, cfg.size, cfg.swap), lotf = S.core.lotfLab(runs['new'].ch, cfg.size);
    var hzs = [182, 365, 730, 1096];
    var step = function () {
      var t0 = Date.now();
      while (job.i < starts.length && Date.now() - t0 < 40) {
        var st = starts[job.i++];
        ['new', 'old'].forEach(function (set) {
          var x = AC.play(S.D, runs[set], { fmt: fmt, size: cfg.size, fee: f, s0: st[0], e0: st[1], chain: true, lotf: lotf });
          var fund = x.ev.filter(function (e2) { return e2.type === 'reussite' && e2.next === 'f'; })[0], fp = x.ev.filter(function (e2) { return e2.type === 'paiement'; })[0];
          var hz = hzs.map(function (h) { var j = st[0]; while (j < st[1] && days[j + 1] < days[st[0]] + h) j++; return x.cash[j - st[0]]; });
          job.list[set].push({ s: st[0], net: x.net, burnt: x.burnt, fund: fund ? (days[fund.t] - days[st[0]]) / 30.44 : null, fp: fp ? (days[fp.t] - days[st[0]]) / 30.44 : null, hz: hz, npay: x.npay });
        });
      }
      if (job.i < starts.length) { job.timer = setTimeout(step, 0); var pg = $('b-prog'); if (pg) pg.style.width = (job.i / starts.length * 100).toFixed(0) + '%'; }
      else { job.done = true; if (S.view === 'bilan') renderBilan(); }
    };
    job.timer = setTimeout(step, 30);
    return job;
  }
  function jobStats(L) {
    var nets = L.map(function (x) { return x.net; }), fps = L.map(function (x) { return x.fp === null ? 99 : x.fp; }), fu = L.filter(function (x) { return x.fund !== null; });
    var within = function (mo) { return L.filter(function (x) { return x.fund !== null && x.fund <= mo; }).length / Math.max(1, L.length); };
    return { med: median(nets), p10: quant(nets, 0.1), lose: nets.filter(function (v) { return v < 0; }).length / Math.max(1, nets.length), burnt: L.reduce(function (s, x) { return s + x.burnt; }, 0) / Math.max(1, L.length),
      fund: median(fu.map(function (x) { return x.fund; })), fp: median(fps), n: L.length, f6: within(6), f12: within(12) };
  }
  function renderBilan() {
    var fmt = S.bfmt || cfg.fmt, F = AC.FORMATS[fmt], days = S.D.days, size = cfg.size, set = S.bset === 'ch' ? 'ch' : 'f', per = S.bper || '5';
    $('b-ctrl').innerHTML = seg([['1S', 'Stellar 1-Step'], ['2S', 'Stellar 2-Step']], fmt, 'data-bfmt');
    var job = accJob(fmt), Aall = engineAcc(fmt, 'f', 'all'), Sall = engStats(Aall);
    // en bref
    var J = job.done ? jobStats(job.list['new']) : null;
    var yr = function (v) { return sUsd(v / Sall.yrs); }, mddP = upct(-Sall.mdd / size, 0);
    $('b-hero').innerHTML = '<p class="eyebrow">En bref · ' + F.name + ' ' + nf(size) + ' $ · règles FundedNext 2026</p>' +
      (J ? '<div class="big">Financé en ' + nf(J.fund, 1) + ' mois, ' + sUsd(J.med) + ' sur 4 ans</div>' +
        '<p class="sub">En médiane, un challenge acheté à une date prise au hasard depuis 2010 devient un compte financé en ' + nf(J.fund, 1) + ' mois. Sur 4 ans, retraits moins challenges payés : ' + sUsd(J.med) + ' (les 10 % les moins bons : ' + sUsd(J.p10) + ' ou moins), avec ' + nf(J.burnt, 1) + ' comptes perdus en moyenne. ' +
          'Pourquoi des comptes perdus : le moteur seul gagne ' + yr(Sall.gain) + ' par an sur ' + nf(size) + ' $, mais recule parfois de ' + mddP + ' alors que FundedNext arrête le compte à −' + nf(F.ml * 100, 0) + ' %.</p>'
        : '<div class="big">Calcul de ' + job.starts.length + ' challenges…</div><p class="sub">Chaque challenge acheté depuis 2010 est suivi 4 ans avec les règles FundedNext. Le moteur seul gagne ' + yr(Sall.gain) + ' par an sur ' + nf(size) + ' $ (pire recul ' + mddP + ').</p>') +
      '<div class="hero-k"><div><span>Financé en</span><b>' + (J ? nf(J.fund, 1) + ' mois' : '…') + '</b></div><div><span>Sur 4 ans</span><b>' + (J ? sUsd(J.med) : '…') + '</b></div>' +
      '<div><span>Comptes perdus</span><b>' + (J ? nf(J.burnt, 1) + ' en 4 ans' : '…') + '</b></div><div><span>Moteur seul</span><b>' + yr(Sall.gain) + ' / an</b></div></div>';

    // combien ça rapporte
    $('b-per').innerHTML = seg([['1', '12 mois'], ['3', '3 ans'], ['5', '5 ans'], ['all', 'Depuis 2010']], per, 'data-bper') + seg([['f', 'Compte financé · ' + nf(F.vol.f * 100, 0) + ' %'], ['ch', 'Challenge · ' + nf(F.vol.ch * 100, 1).replace(',0', '') + ' %']], set, 'data-bset');
    var A = engineAcc(fmt, set, per), St = engStats(A), R = A.rec, i0 = A.i0, t1 = A.t, xd = days.slice(i0, t1 + 1);
    var tr = S.core.trades(A, i0, t1), trS = S.core.tradeStats(tr);
    $('b-curve').innerHTML = '<div class="card-head"><h2>Gain cumulé</h2><span class="small">' + usd(size) + ' depuis le ' + fullDay(days[i0]) + (set === 'f' ? ', positions fermées à chaque fin de cycle' : ', positions gardées') + '</span></div>' +
      '<div class="kpis k5"><div><span>Gain</span><b class="' + cls(St.gain) + '">' + sUsd(St.gain) + '</b><small>' + sUsd(St.gain / Math.max(St.yrs, 1 / 12)) + ' par an</small></div>' +
      '<div><span>Pire recul</span><b class="neg">' + usd(St.mdd) + '</b><small>' + upct(-St.mdd / size, 1) + ' · ' + fullDay(days[St.mddT]) + '</small></div>' +
      '<div><span>Mois gagnants</span><b>' + St.mpos + ' / ' + St.mn + '</b><small>' + Math.round(St.mpos / Math.max(1, St.mn) * 100) + ' %</small></div>' +
      '<div><span>Pire journée</span><b class="neg">' + usd(St.worst) + '</b><small>' + fullDay(days[St.worstT]) + '</small></div>' +
      '<div><span>Jours au-delà de ' + nf(F.dl * 100, 0) + ' %</span><b>' + St.nLim + '</b><small>limite du jour</small></div></div>' +
      '<div class="chart" id="b-eq"></div><p class="sublab">Recul depuis le plus haut</p><div class="chart" id="b-dd"></div>' +
      '<p class="muted">Le moteur seul, parti sans position le ' + fullDay(days[i0]) + ', sans les limites du compte : un recul plus grand que la perte max (' + nf(F.ml * 100, 0) + ' %) aurait fait perdre un compte FundedNext. Les comptes avec leurs règles sont en haut (« Passer le challenge »).</p>';
    var tipEq = function (i) { return '<b>' + fullDay(xd[i]) + '</b><br>Gain cumulé ' + sUsd(St.eq[i]) + '<br><span class="dimt">Recul ' + (St.dd[i] < 0 ? usd(St.dd[i]) + ' (' + upct(-St.dd[i] / size, 1) + ')' : 'aucun : plus haut') + '</span>'; };
    G.plot($('b-eq'), function (el) { G.lineChart(el, { x: xd, ys: [{ v: St.eq, col: 'var(--s-new)', w: 2, area: 'var(--acc-soft)' }], h: 240, zero: true, tip: tipEq, label: 'Gain cumulé du moteur' }); });
    G.plot($('b-dd'), function (el) { G.lineChart(el, { x: xd, ys: [{ v: St.dd, col: 'var(--crit)', w: 1.5, area: 'var(--crit-bg)' }], h: 110, zero: true, tip: tipEq, label: 'Recul depuis le plus haut' }); });

    // année par année
    var Y = {}, ys = [];
    for (var t = i0 + 1; t <= t1; t++) {
      var y = yearOf(days[t]);
      if (!Y[y]) { Y[y] = { g: 0, pk: 0, cur: 0, dd: 0, n: 0, w: 0 }; ys.push(y); }
      var dv = R.CUM[t] - R.CUM[t - 1]; Y[y].g += dv; Y[y].cur += dv; Y[y].pk = Math.max(Y[y].pk, Y[y].cur); Y[y].dd = Math.min(Y[y].dd, Y[y].cur - Y[y].pk);
    }
    tr.forEach(function (x) { if (x.t1 === null) return; var y2 = yearOf(days[x.t1]); if (Y[y2]) { Y[y2].n++; if (x.pnl > 0) Y[y2].w++; } });
    var part = function (y2) { return (y2 === yearOf(days[i0 + 1]) && days[i0 + 1] > Date.UTC(y2, 0, 8) / DAY) || (y2 === yearOf(days[t1]) && days[t1] < Date.UTC(y2, 11, 24) / DAY); };
    $('b-years').innerHTML = '<div class="card-head"><h2>Année par année</h2><span class="small">gains et pertes de trading, compte de ' + nf(size) + ' $</span></div><div class="chart" id="b-yc"></div>' +
      '<div class="scroll"><table class="ptable"><thead><tr><th>Année</th><th class="r">Gain</th><th class="r">du compte</th><th class="r">Pire recul</th><th class="r">Trades</th><th class="r">Gagnants</th></tr></thead><tbody>' +
      ys.slice().reverse().map(function (y2) { var o = Y[y2]; return '<tr><td>' + y2 + (part(y2) ? '*' : '') + '</td><td class="r ' + cls(o.g) + '"><b>' + sUsd(o.g) + '</b></td><td class="r">' + sPct(o.g / size, 1) + '</td><td class="r">' + (o.dd < -0.5 ? usd(o.dd) : '—') + '</td><td class="r">' + o.n + '</td><td class="r">' + (o.n ? Math.round(o.w / o.n * 100) + ' %' : '—') + '</td></tr>'; }).join('') +
      '</tbody></table></div>' + (ys.some(part) ? '<p class="muted">* année incomplète dans la période.</p>' : '');
    G.plot($('b-yc'), function (el) {
      G.barChart(el, { labels: ys, series: [{ col: function (i) { return Y[ys[i]].g >= 0 ? 'var(--div-pos)' : 'var(--div-neg)'; }, v: ys.map(function (y2) { return Y[y2].g; }) }], h: 200, lw: 36,
        xlab: function (i) { return ys.length > 9 ? '’' + String(ys[i]).slice(2) : ys[i]; }, tip: function (i) { var o = Y[ys[i]]; return '<b>' + ys[i] + (part(ys[i]) ? ' (incomplète)' : '') + '</b><br>' + sUsd(o.g) + ' (' + sPct(o.g / size, 1) + ')<br><span class="dimt">' + pl(o.n, 'trade') + (o.n ? ', ' + Math.round(o.w / o.n * 100) + ' % gagnants' : '') + '</span>'; }, label: 'Gain par année' });
    });

    // mois par mois
    var yrsM = [], mx = 0;
    Object.keys(St.Mo).forEach(function (k2) { var y3 = Math.floor(k2 / 12); if (yrsM.indexOf(y3) < 0) yrsM.push(y3); mx = Math.max(mx, Math.abs(St.Mo[k2])); });
    yrsM.sort(function (a, b) { return b - a; });
    $('b-heat').innerHTML = '<div class="card-head"><h2>Mois par mois</h2><span class="small">' + St.mpos + ' mois gagnants sur ' + St.mn + '</span></div><div class="chart" id="b-hm"></div>' +
      '<div class="legend"><span><i style="background:var(--div-neg)"></i>perte</span><span><i style="background:var(--div-mid);outline:1px solid var(--line-2)"></i>proche de 0</span><span><i style="background:var(--div-pos)"></i>gain</span><span class="small">couleur franche : mois fort (jusqu\'à ' + usd(mx) + ')</span></div>';
    G.plot($('b-hm'), function (el) {
      G.heatChart(el, { rows: yrsM, max: mx, val: function (r, c) { var v2 = St.Mo[yrsM[r] * 12 + c]; return v2 === undefined ? NaN : v2; },
        tip: function (r, c) { var v2 = St.Mo[yrsM[r] * 12 + c]; return '<b>' + MOIS_L[c] + ' ' + yrsM[r] + '</b><br>' + sUsd(v2) + ' (' + sPct(v2 / size, 1) + ')'; }, label: 'Gain mois par mois' });
    });

    // par marché
    var gM = {}; ORDER.forEach(function (c) { gM[c] = 0; });
    for (t = i0 + 1; t <= t1; t++) for (var j = 0; j < S.core.NI; j++) gM[S.core.CODES[j]] += R.PN[j][t] - R.PC[j][t];
    var closed = tr.filter(function (x) { return x.t1 !== null; });
    var mk = ORDER.slice().sort(function (a, b) { return gM[b] - gM[a]; }), mxg = Math.max.apply(null, ORDER.map(function (c) { return Math.abs(gM[c]); })) || 1;
    $('b-mkts').innerHTML = '<div class="card-head"><h2>Sur quels marchés</h2><span class="small">depuis le ' + fullDay(days[i0]) + ', frais compris</span></div><div class="scroll"><table class="ptable mk"><thead><tr><th>Marché</th><th class="r">Gain</th><th></th><th class="r">Trades</th><th class="r">Gagnants</th></tr></thead><tbody>' +
      mk.map(function (code) {
        var a = closed.filter(function (x) { return x.code === code; }), w = a.filter(function (x) { return x.pnl > 0; }).length, g = gM[code];
        return '<tr><td>' + fdot(code) + esc(MK[code].n) + '</td><td class="r ' + cls(g) + '"><b>' + sUsd(g) + '</b></td><td class="bar"><span class="hb ' + (g >= 0 ? 'p' : 'n') + '" style="width:' + (Math.abs(g) / mxg * 100).toFixed(1) + '%"></span></td><td class="r">' + a.length + '</td><td class="r">' + (a.length ? Math.round(w / a.length * 100) + ' %' : '—') + '</td></tr>';
      }).join('') + '</tbody></table></div><p class="muted">Le moteur ne choisit pas de favori : chaque marché pèse selon son agitation, la diversification fait le travail.</p>';

    // les trades
    $('b-trades').innerHTML = '<div class="card-head"><h2>Les trades</h2><span class="small">' + pl(trS.n, 'trade fermé', 'trades fermés') + ' depuis le ' + fullDay(days[i0]) + '</span></div>' +
      '<div class="kpis k4"><div><span>Gagnants</span><b>' + Math.round(trS.rate * 100) + ' %</b><small>' + nf(trS.n / Math.max(St.yrs, 1 / 12), 0) + ' trades par an</small></div>' +
      '<div><span>Gain moyen</span><b class="pos">' + sUsd(trS.avgW) + '</b><small>perte moyenne ' + sUsd(trS.avgL) + '</small></div>' +
      '<div><span>Gains / pertes</span><b>' + (trS.pf ? nf(trS.pf, 2) : '—') + '</b><small>total des gains ÷ total des pertes</small></div>' +
      '<div><span>Durée moyenne</span><b>' + pl(Math.round(trS.dur), 'séance') + '</b><small>série perdante max : ' + trS.streak + '</small></div></div>' +
      '<p class="muted">Beaucoup de petites pertes (stops, révisions) et quelques tendances qui paient : c\'est le profil d\'un suivi de tendance.</p>' + tradeTable('bil', tr, days);

    // passer le challenge
    if (!job.done) {
      $('b-chal').innerHTML = '<div class="card-head"><h2>Passer le challenge</h2></div><p class="muted" style="margin-top:0">Calcul de ' + job.starts.length + ' challenges achetés depuis 2010, chacun suivi 4 ans, aux deux tailles…</p>' + gauge(job.i / Math.max(1, job.starts.length)).replace('<i ', '<i id="b-prog" ');
      $('b-lab').innerHTML = '';
    } else {
      var Jn = jobStats(job.list['new']), Jo = jobStats(job.list.old), Ln = job.list['new'], Lo = job.list.old, xa = Ln.map(function (x) { return days[x.s]; });
      var line = function (lab, a, b, help) { return '<tr><td>' + lab + (help ? '<small>' + help + '</small>' : '') + '</td><td class="r"><b>' + a + '</b></td><td class="r">' + b + '</td></tr>'; };
      var fpT = function (v) { return v >= 98 ? 'plus de 4 ans' : nf(v, 0) + ' mois'; };
      $('b-chal').innerHTML = '<div class="card-head"><h2>Passer le challenge</h2><span class="small">' + job.starts.length + ' challenges achetés de 2010 à ' + yearOf(days[job.starts[job.starts.length - 1][0]]) + ', chacun suivi 4 ans</span></div>' +
        '<p class="muted" style="margin-top:0">Si tu avais acheté un challenge à une date prise au hasard et suivi les règles FundedNext 2026 pendant 4 ans (rachat après chaque compte perdu) :</p>' +
        '<div class="scroll"><table class="ptable vs"><thead><tr><th></th><th class="r"><i class="sw" style="background:var(--s-new)"></i>Envergure</th><th class="r"><i class="sw" style="background:var(--s-old)"></i>Triade actuelle</th></tr></thead><tbody>' +
        line('Financé en moins de 6 mois', Math.round(Jn.f6 * 100) + ' %', Math.round(Jo.f6 * 100) + ' %') + line('Financé en moins d\'un an', Math.round(Jn.f12 * 100) + ' %', Math.round(Jo.f12 * 100) + ' %') +
        line('Délai médian pour être financé', nf(Jn.fund, 1) + ' mois', nf(Jo.fund, 1) + ' mois') + line('Premier retrait après', fpT(Jn.fp), fpT(Jo.fp), 'médiane') +
        line('Résultat sur 4 ans', sUsd(Jn.med), sUsd(Jo.med), 'médiane, retraits − challenges payés') + line('Les 10 % les moins bons', sUsd(Jn.p10) + ' ou moins', sUsd(Jo.p10) + ' ou moins') +
        line('Achats perdants sur 4 ans', Math.round(Jn.lose * 100) + ' %', Math.round(Jo.lose * 100) + ' %') + line('Comptes perdus en 4 ans', nf(Jn.burnt, 1), nf(Jo.burnt, 1), 'en moyenne') + '</tbody></table></div>' +
        '<p class="sublab">Résultat sur 4 ans selon la date d\'achat</p><div class="chart" id="b-ac"></div>' + G.legend([['var(--s-new)', 'Envergure', 'ln2'], ['var(--s-old)', 'Triade actuelle', 'ln2']]) +
        '<p class="muted">Envergure prend des positions plus amples que Triade : plus de comptes perdus, mais des retraits plus gros quand les tendances s\'installent. Chez FundedNext, une perte s\'arrête au prix du challenge et un gain se retire à chaque fin de cycle.</p>';
      G.plot($('b-ac'), function (el) {
        G.lineChart(el, { x: xa, ys: [{ v: Lo.map(function (x) { return x.net; }), col: 'var(--s-old)', w: 1.6 }, { v: Ln.map(function (x) { return x.net; }), col: 'var(--s-new)', w: 2.2 }], h: 230, zero: true, label: 'Résultat net sur 4 ans selon la date d\'achat',
          tip: function (i) { return '<b>Acheté le ' + fullDay(xa[i]) + '</b>' + G.tipRow('var(--s-new)', 'Envergure', sUsd(Ln[i].net) + ' · ' + pl(Ln[i].burnt, 'compte perdu', 'comptes perdus')) + G.tipRow('var(--s-old)', 'Triade actuelle', sUsd(Lo[i].net) + ' · ' + pl(Lo[i].burnt, 'compte perdu', 'comptes perdus')); } });
      });
      var inR = function (L, a, b) { return L.filter(function (x) { var y4 = yearOf(days[x.s]); return y4 >= a && y4 <= b; }); };
      var cell = function (v) { return v ? sUsd(v[0]) + ' / ' + sUsd(v[1]) + '<br><span class="small">' + nf(v[2], 1) + ' perdus</span>' : '—'; };
      var appC = function (L, a, b) { var x = inR(L, a, b); if (!x.length) return '—'; var s2 = jobStats(x); return sUsd(s2.med) + ' / ' + sUsd(s2.p10) + '<br><span class="small">' + nf(s2.burnt, 1) + ' perdus</span>'; };
      $('b-lab').innerHTML = '<details class="lab" data-k="lab"><summary>' + ico('info') + 'Ce que le labo a vérifié' + ico('down', 'chev') + '</summary><div class="lab-b">' +
        '<p>Le labo a choisi la taille sur les achats 2012–2022 (lab 5.04), puis l\'a confirmée sur 1995–2008, une période jamais utilisée pour la choisir. De 2012 à 2022, il exécute les ordres sur les vrais prix MT5 de FundedNext (trous de cours et écarts compris) ; l\'appli n\'a que les cours Yahoo. Médiane / 10 % les moins bons sur 4 ans, compte de 50 000 $.</p>' +
        '<div class="scroll"><table class="ptable"><thead><tr><th>Achats</th><th>Envergure · labo</th><th>Triade · labo</th><th>Envergure · appli</th><th>Triade · appli</th></tr></thead><tbody>' +
        LAB[fmt].map(function (r) { var y5 = r[0].split('–').map(Number); return '<tr><td>' + r[0] + '</td><td>' + cell(r[1]) + '</td><td>' + cell(r[2]) + '</td><td>' + appC(Ln, y5[0], y5[1]) + '</td><td>' + appC(Lo, y5[0], y5[1]) + '</td></tr>'; }).join('') +
        '</tbody></table></div><p>Pour ton budget, garde les chiffres du labo : ' + (fmt === '1S' ? '4 à 5,5' : '1 à 2') + ' comptes perdus en 4 ans avec Envergure (' + (fmt === '1S' ? '1 à 2' : '0,1 à 1') + ' avec Triade actuelle), deux fois plus de stops (' + (fmt === '1S' ? '≈ 215' : '≈ 236') + ' par an, contre ≈ 113), et jusqu\'à ' + (fmt === '1S' ? '1 770' : '1 650') + ' $ sortis de ta poche avant les premiers retraits dans le pire cas (' + (fmt === '1S' ? '1 090' : '990') + ' $ pour les 10 % les moins bons). Ce sont des simulations du passé, pas une promesse.</p></div></details>';
      keepOpen($('b-lab'));
    }
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-bfmt]'), b = e.target.closest('[data-bper]'), c = e.target.closest('[data-bset]');
    if (a) { S.bfmt = a.dataset.bfmt; renderBilan(); }
    else if (b) { S.bper = b.dataset.bper; store.set('bper', S.bper); renderBilan(); }
    else if (c) { S.bset = c.dataset.bset; store.set('bset', S.bset); renderBilan(); }
  });

  /* ======================================================================================
     SIMULER : un challenge acheté à une date, enchaîné comme au labo (réussite, compte financé, retraits, comptes perdus)
     ====================================================================================== */
  function simDefaults() { return { fmt: cfg.fmt, size: cfg.size, swap: cfg.swap, set: 'new', start: '2020-01-02', end: '' }; }
  function simuSetup() {
    if (S.simuReady) return;
    S.simuReady = true;
    S.sim = store.get('simu2', null) || simDefaults();
    ['m-fmt', 'm-size', 'm-set', 'm-start', 'm-end', 'm-swap'].forEach(function (id) {
      $(id).addEventListener('change', function () {
        var M = S.sim;
        M.fmt = $('m-fmt').value; M.size = +$('m-size').value; M.set = $('m-set').value; M.start = $('m-start').value || M.start; M.end = $('m-end').value; M.swap = $('m-swap').checked;
        if (M.end && M.end >= ds(S.D.days[S.D.days.length - 1])) M.end = '';
        store.set('simu2', M); TT.sim = null; renderSimu();
      });
    });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-mago]');
    if (!b || !S.sim) return;
    var v = b.dataset.mago, last = S.D.days[S.D.days.length - 1], d = new Date(last * DAY);
    S.sim.start = v === 'model' ? cfg.modelStart : +v > 1000 ? v + '-01-02' : (d.getUTCFullYear() - +v) + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
    S.sim.end = ''; store.set('simu2', S.sim); TT.sim = null; renderSimu();
  });
  function simAcc(M) {
    var key = 'sim|' + JSON.stringify([M, cfg.ct]);
    if (S.cache[key]) return S.cache[key];
    var A = S.core.account({ fmt: M.fmt, size: M.size, fee: priceOf(M.fmt, M.size, M.swap), chain: true, set: M.set, startDay: dn(M.start), endDay: M.end ? dn(M.end) : null });
    return (S.cache[key] = A);
  }
  function renderSimu() {
    simuSetup();
    var M = S.sim;
    if (!AC.FORMATS[M.fmt]) M.fmt = '1S';
    var F = AC.FORMATS[M.fmt];
    if (!F.price[M.size]) M.size = 50000;
    if (M.set !== 'old') M.set = 'new';
    var days = S.D.days, n = days.length, firstI = days.findIndex(function (d) { return d >= dn('2010-03-01'); });
    if (dn(M.start) < days[firstI]) M.start = ds(days[firstI]);
    $('m-size').innerHTML = Object.keys(F.price).map(function (k) { return '<option value="' + k + '">' + nf(+k) + ' $ (' + usd(priceOf(M.fmt, +k, M.swap), 2) + ')</option>'; }).join('');
    $('m-fmt').value = M.fmt; $('m-size').value = String(M.size); $('m-set').value = M.set; $('m-start').value = M.start; $('m-end').value = M.end || ds(days[n - 1]); $('m-swap').checked = !!M.swap;
    ['m-start', 'm-end'].forEach(function (id) { $(id).min = ds(days[firstI]); $(id).max = ds(days[n - 1]); });
    $('m-presets').innerHTML = '<span>Départ</span>' + [['1', 'il y a 1 an'], ['3', '3 ans'], ['5', '5 ans'], ['2020', 'janv. 2020'], ['2015', 'janv. 2015'], ['2010', 'mars 2010'], ['model', 'départ du compte modèle']]
      .map(function (x) { return '<button type="button" data-mago="' + x[0] + '">' + x[1] + '</button>'; }).join('');
    var ids = ['m-path', 'm-curve', 'm-kpis', 'm-cash', 'm-trades', 'm-mkts', 'm-months'];
    var i0 = days.findIndex(function (d) { return d >= dn(M.start); }), i1 = n - 1;
    if (M.end) while (i1 > 0 && days[i1] > dn(M.end)) i1--;
    if (i0 < 0 || i1 - i0 < 1) {
      $('m-hero').innerHTML = '<div class="big">Période trop courte</div><p class="sub">Choisis une fin au moins deux séances après l\'achat du challenge.</p>';
      ids.forEach(function (id) { $(id).innerHTML = ''; $(id).hidden = true; });
      return;
    }
    ids.forEach(function (id) { $(id).hidden = false; });
    var size = M.size, price = priceOf(M.fmt, size, M.swap), A = simAcc(M), R = A.rec, ev = A.ev, len = i1 - i0 + 1, xd = days.slice(i0, i1 + 1);
    var buys = ev.filter(function (e) { return e.type === 'achat'; }), pays = ev.filter(function (e) { return e.type === 'paiement'; }), oks = ev.filter(function (e) { return e.type === 'reussite'; });
    var funded = oks.filter(function (e) { return e.next === 'f'; }), burns = ev.filter(function (e) { return e.type === 'crame'; });
    var kos = burns.filter(function (e) { return e.stage !== 'f'; }).length, fburn = burns.length - kos, cash = Array.prototype.slice.call(A.cash);
    var be = cash.length; for (var q = cash.length - 1; q >= 0; q--) { if (cash[q] + (q === cash.length - 1 ? A.rest : 0) < 0) break; be = q; }   // rentabilisé pour de bon : plus jamais sous zéro ensuite
    if (be >= cash.length) be = -1;
    // ton argent : trésorerie = retraits reçus − challenges payés, soir après soir
    var low = 0, lowQ = 0; for (q = 0; q < cash.length; q++) if (cash[q] < low - 1e-9) { low = cash[q]; lowQ = q; }
    var upTo = function (list, t) { return list.filter(function (e) { return e.t <= t; }).length; };
    var lowBuys = upTo(buys, i0 + lowQ), lowPays = upTo(pays, i0 + lowQ);
    var red = 0, redA = -1, redRun = 0, redRunA = -1, redN = 0;            // plus longue période sous zéro, et nombre de passages sous zéro
    for (q = 0; q < cash.length; q++) { if (cash[q] < -1e-9) { if (!redRun) { redRunA = q; redN++; } redRun++; if (redRun > red) { red = redRun; redA = redRunA; } } else redRun = 0; }
    var lostRun = 0, lostMax = 0, lostA = -1, lostB = -1, lostRunA = -1;   // comptes perdus d'affilée (sans réussite entre eux)
    ev.forEach(function (e) { if (e.type === 'crame') { if (!lostRun) lostRunA = e.t; lostRun++; if (lostRun > lostMax) { lostMax = lostRun; lostA = lostRunA; lostB = e.t; } } else if (e.type === 'reussite') lostRun = 0; });
    var payT = pays.map(function (e) { return e.t; }).concat([i1]), wait = 0, waitA = -1, waitB = -1;   // plus longue pause des retraits, après le premier
    for (q = 1; q < payT.length; q++) if (payT[q] - payT[q - 1] > wait) { wait = payT[q] - payT[q - 1]; waitA = payT[q - 1]; waitB = payT[q]; }
    var ac = A.account, setName = M.set === 'new' ? 'Envergure' : 'Triade actuelle';
    var state = ac.stage !== 'f' ? STAGES[ac.stage].toLowerCase() + ' en cours, solde ' + usd(ac.eq) : 'compte financé, solde ' + usd(ac.eq) + (pays.length ? ' après le dernier retrait' : '');
    $('m-hero').innerHTML = '<p class="eyebrow">' + F.name + ' ' + nf(size) + ' $ · ' + setName + ' · du ' + fullDay(days[i0]) + ' au ' + fullDay(days[i1]) + '</p>' +
      '<div class="big ' + (A.net >= 0 ? '' : 'negb') + '">' + sUsd(A.net) + '</div>' +
      '<p class="sub">Net : retraits reçus moins challenges payés' + (A.rest > 0 ? ', gain restant à retirer compris' : '') + '. ' + pl(buys.length, 'challenge') + ' acheté' + (buys.length > 1 ? 's' : '') + ' à ' + usd(price, 2) + ', ' + pl(funded.length, 'compte financé', 'comptes financés') + ' obtenu' + (funded.length > 1 ? 's' : '') +
      ', ' + pl(pays.length, 'retrait') + ' pour ' + usd(A.paid) + '. À la fin : ' + state + '.</p>' +
      '<div class="hero-k k5"><div><span>Retraits reçus</span><b>' + usd(A.paid) + '</b></div><div><span>Challenges payés</span><b>' + usd(A.fees) + '</b></div><div><span>Au plus bas</span><b class="' + (low < 0 ? 'negh' : '') + '">' + (low < 0 ? usd(low) : '0 $') + '</b></div><div><span>Rentabilisé</span><b>' + (be >= 0 ? dayY(xd[be], days[i1]) : 'pas encore') + '</b></div><div><span>Par mois</span><b>' + sUsd(A.net / Math.max(1, len / 21)) + '</b></div></div>';

    // le parcours, étape par étape
    var steps = [], payRun = null, F2 = F;
    var flush = function () { if (payRun) { steps.push('<li class="pay">' + ico('cash') + '<div><b>' + pl(payRun.n, 'retrait') + ' · ' + usd(payRun.v) + '</b><small>' + (payRun.n > 1 ? 'du ' + dayY(days[payRun.a], days[payRun.b]) + ' au ' + fullDay(days[payRun.b]) : fullDay(days[payRun.a])) + (payRun.refund ? ' · prix du challenge remboursé' : '') + '</small></div></li>'); payRun = null; } };
    ev.forEach(function (e) {
      if (e.type === 'paiement') { if (!payRun) payRun = { n: 0, v: 0, a: e.t, b: e.t, refund: false }; payRun.n++; payRun.v += e.v; payRun.b = e.t; payRun.refund = payRun.refund || e.refund; return; }
      if (e.type !== 'achat' && e.type !== 'reussite' && e.type !== 'crame') return;
      flush();
      var d = days[Math.min(n - 1, e.t)];
      if (e.type === 'achat') steps.push('<li class="buy">' + ico('cart') + '<div><b>Challenge acheté · ' + usd(-e.v, 2) + '</b><small>' + fullDay(d) + '</small></div></li>');
      else if (e.type === 'reussite') steps.push('<li class="ok">' + ico('flag') + '<div><b>' + STAGES[e.stage] + ' réussi' + (e.stage === 'ch' ? '' : 'e') + (e.next === 'f' ? ' : compte financé' : ' : phase 2') + '</b><small>' + fullDay(d) + ' · en ' + durTxt(e.days) + '</small></div></li>');
      else steps.push('<li class="burn">' + ico('flame') + '<div><b>' + (e.stage === 'f' ? 'Compte financé perdu' : STAGES[e.stage] + ' raté' + (e.stage === 'ch' ? '' : 'e')) + '</b><small>' + fullDay(d) + ' · ' + (e.why === 'jour' ? 'perte du jour au-delà de ' + nf(F2.dl * 100, 0) + ' %' : 'solde sous ' + usd((1 - F2.ml) * size)) + '</small></div></li>');
    });
    flush();
    steps.push('<li class="end">' + ico('clock') + '<div><b>Au ' + fullDay(days[i1]) + '</b><small>' + cap(state) + '</small></div></li>');
    var nSteps = steps.length;
    $('m-path').innerHTML = '<div class="card-head"><h2>Le parcours</h2><span class="small">' + pl(nSteps - 1, 'étape') + '</span></div><ol class="path">' + (nSteps > 14 ? steps.slice(0, 6).join('') + '<li class="gap"><details data-k="path"><summary>Voir les ' + (nSteps - 12) + ' étapes du milieu</summary><ol class="path">' + steps.slice(6, nSteps - 6).join('') + '</ol></details></li>' + steps.slice(nSteps - 6).join('') : steps.join('')) + '</ol>';
    keepOpen($('m-path'));

    // le solde du compte
    var bal = [], ph = [];
    for (q = i0; q <= i1; q++) { bal.push(R.EQ[q]); ph.push(R.ST[q]); }
    var bands = [], a0 = -1;
    for (q = 0; q <= len; q++) { var inC = q < len && ph[q] !== 'f'; if (inC && a0 < 0) a0 = q; if (!inC && a0 >= 0) { bands.push({ a: Math.max(0, a0 - 0.5), b: Math.min(len - 1, q - 0.5), fill: 'var(--acc-soft)' }); a0 = -1; } }
    var evAt = {}; ev.forEach(function (e) { if (e.type !== 'stop' && e.type !== 'cycle') (evAt[e.t - i0] = evAt[e.t - i0] || []).push(e); });
    var marks = [];
    ev.forEach(function (e) {
      var jx = e.t - i0; if (jx < 0 || jx >= len) return;
      if (e.type === 'paiement') marks.push({ i: jx, v: bal[jx] + e.gross, col: 'var(--good)', r: 3.5 });
      else if (e.type === 'crame') marks.push({ i: jx, v: e.low, col: 'var(--crit)' });
      else if (e.type === 'reussite') marks.push({ i: jx, v: e.bal, col: 'var(--acc)' });
    });
    var evTxt = function (e) { return e.type === 'paiement' ? 'Retrait n° ' + e.n + ' : ' + sUsd(e.v) : e.type === 'reussite' ? STAGES[e.stage] + ' réussi' + (e.stage === 'ch' ? '' : 'e') : e.type === 'crame' ? (e.stage === 'f' ? 'Compte financé perdu' : 'Challenge raté') : e.type === 'achat' ? 'Challenge acheté' : ''; };
    var hl = [{ v: (1 - F.ml) * size, col: 'var(--crit)' }].concat(F.stages.filter(function (s) { return s !== 'f'; }).map(function (s) { return { v: (1 + F.tgt[s]) * size, col: 'var(--good)' }; }));
    $('m-curve').innerHTML = '<div class="card-head"><h2>Le solde du compte</h2><span class="small">chaque soir ; un compte perdu repart de ' + nf(size) + ' $</span></div><div class="chart" id="m-chart"></div>' +
      G.legend([['var(--acc-soft)', 'challenge'], ['var(--ink)', 'solde', 'ln2'], ['var(--good)', 'objectif' + (M.fmt === '2S' ? 's' : ''), 'dash'], ['var(--crit)', 'perte max', 'dash'], ['var(--good)', 'retrait', 'dot'], ['var(--acc)', 'étape réussie', 'dot'], ['var(--crit)', 'compte perdu', 'dot']]);
    G.plot($('m-chart'), function (el) {
      G.lineChart(el, { x: xd, ys: [{ v: bal, col: 'var(--ink)', w: 1.8 }], h: 260, pl: 58, bands: bands, hl: hl, marks: marks, label: 'Solde du compte',
        tip: function (i) { return '<b>' + fullDay(xd[i]) + '</b><br>' + STAGES[ph[i]] + ' · ' + usd(bal[i]) + '<br><span class="dimt">Trading du jour ' + sUsd(R.CUM[i0 + i] - (i ? R.CUM[i0 + i - 1] : 0)) + '</span>' + (evAt[i] ? '<br>' + evAt[i].map(evTxt).filter(Boolean).join('<br>') : ''); } });
    });

    // chiffres clés
    var trs = S.core.trades(A, i0, i1), ts = S.core.tradeStats(trs);
    var durs = []; funded.forEach(function (o) { var b = buys.filter(function (x) { return x.t <= o.t; }).pop(); if (b) durs.push(o.t - b.t); });
    var wl = 0, wlT = i0, fd = 0;
    for (q = i0 + 1; q <= i1; q++) { if (R.DLOSS[q] < wl) { wl = R.DLOSS[q]; wlT = q; } if (R.ST[q] === 'f') fd++; }
    var dayOf = function (t) { return fullDay(days[Math.min(n - 1, t)]); };
    var perMonthF = fd ? A.paid / (fd / 21) : 0;
    $('m-kpis').innerHTML = '<div class="card-head"><h2>Chiffres clés</h2></div>' +
      '<p class="kpi-t">Ton argent</p><div class="kpis k4">' +
      '<div><span>Trésorerie au plus bas</span><b class="' + (low < 0 ? 'neg' : '') + '">' + (low < 0 ? usd(low) : '0 $') + '</b><small>' + (low < 0 ? dayOf(i0 + lowQ) + ' · ' + pl(lowBuys, 'challenge payé', 'challenges payés') + ', ' + (lowPays ? pl(lowPays, 'retrait') + ' reçu' + (lowPays > 1 ? 's' : '') : 'aucun retrait encore') : 'jamais sous zéro après le 1er achat') + '</small></div>' +
      '<div><span>Dans le rouge</span><b>' + (red ? durTxt(red) : '—') + '</b><small>' + (red ? 'au plus long, à partir du ' + dayOf(i0 + redA) + (redA + red >= cash.length ? ', toujours en cours' : '') + (redN > 1 ? ' · ' + redN + ' passages sous zéro' : '') : 'trésorerie jamais sous zéro') + '</small></div>' +
      '<div><span>Premier retrait</span><b>' + (pays.length ? durTxt(pays[0].t - i0) : 'aucun') + '</b><small>' + (pays.length ? 'après le 1er achat · ' + dayOf(pays[0].t) + ', après ' + pl(upTo(buys, pays[0].t), 'challenge') : 'sur la période choisie') + '</small></div>' +
      '<div><span>Plus longue pause des retraits</span><b>' + (pays.length ? durTxt(wait) : '—') + '</b><small>' + (pays.length ? 'après le premier · du ' + dayOf(waitA) + (waitB === i1 && waitB !== pays[pays.length - 1].t ? ' à la fin de la période' : ' au ' + dayOf(waitB)) : 'aucun retrait') + '</small></div></div>' +
      '<p class="kpi-t">Les comptes</p><div class="kpis k4">' +
      '<div><span>Challenges réussis</span><b>' + funded.length + ' / ' + buys.length + '</b><small>' + (kos ? kos + ' raté' + (kos > 1 ? 's' : '') : 'aucun raté') + (fburn ? ', ' + pl(fburn, 'compte financé perdu', 'comptes financés perdus') : '') + '</small></div>' +
      '<div><span>Comptes perdus d\'affilée</span><b>' + (lostMax || 0) + '</b><small>' + (lostMax > 1 ? 'du ' + dayOf(lostA) + ' au ' + dayOf(lostB) : lostMax ? dayOf(lostA) : 'aucun compte perdu') + '</small></div>' +
      '<div><span>Financé en</span><b>' + (durs.length ? durTxt(median(durs)) : '—') + '</b><small>médiane après l\'achat</small></div>' +
      '<div><span>Temps en compte financé</span><b>' + (fd ? durTxt(fd) : 'jamais') + '</b><small>sur ' + durTxt(len) + (fd ? ' · ≈ ' + usd(perMonthF) + ' de retraits par mois financé' : '') + '</small></div></div>' +
      '<p class="kpi-t">Le trading</p><div class="kpis k4">' +
      '<div><span>Retraits</span><b>' + pays.length + '</b><small>' + (pays.length ? 'en moyenne ' + usd(A.paid / pays.length) : 'aucun') + '</small></div>' +
      '<div><span>Trades fermés</span><b>' + ts.n + '</b><small>' + Math.round(ts.rate * 100) + ' % gagnants · ' + pl(Math.round(ts.dur), 'séance') + ' en moyenne</small></div>' +
      '<div><span>Gain moyen / perte moyenne</span><b>' + sUsd(ts.avgW) + ' / ' + sUsd(ts.avgL) + '</b><small>gains ÷ pertes : ' + (ts.pf ? nf(ts.pf, 2) : '—') + ' · série perdante max ' + pl(ts.streak, 'trade') + '</small></div>' +
      '<div><span>Pire journée</span><b class="neg">' + usd(wl) + '</b><small>' + fullDay(days[wlT]) + '</small></div></div>';

    // ta trésorerie, soir après soir
    var cashV = cash.slice(0, len), cmarks = [];
    pays.forEach(function (e) { var jx = e.t - i0; if (jx >= 0 && jx < len) cmarks.push({ i: jx, v: cashV[jx], col: 'var(--good)', r: 3 }); });
    buys.forEach(function (e) { var jx = e.t - i0; if (jx >= 0 && jx < len) cmarks.push({ i: jx, v: cashV[jx], col: 'var(--acc)', r: 3 }); });
    if (low < 0) cmarks.push({ i: lowQ, v: low, col: 'var(--crit)' });   // dessiné en dernier, par-dessus l'achat du même soir
    $('m-cash').innerHTML = '<div class="card-head"><h2>Ta trésorerie</h2><span class="small">retraits reçus moins challenges payés, soir après soir</span></div><div class="chart" id="m-cchart"></div>' +
      G.legend([['var(--acc)', 'trésorerie', 'ln2'], ['var(--acc)', 'challenge acheté', 'dot'], ['var(--good)', 'retrait', 'dot'], ['var(--crit)', 'au plus bas', 'dot']]) +
      '<p class="muted">Ce que tu as réellement sorti de ta poche ou reçu à chaque date. ' + (low < 0 ? 'Pour suivre cette période jusqu\'au bout, il fallait pouvoir avancer ' + usd(-low) + '.' : '') + (A.rest > 0 ? ' Gain du compte financé pas encore retiré à la fin : ' + usd(A.rest) + ' (compté dans le net).' : '') + '</p>';
    G.plot($('m-cchart'), function (el) {
      G.lineChart(el, { x: xd, ys: [{ v: cashV, col: 'var(--acc)', w: 2, area: 'var(--acc-soft)' }], h: 200, pl: 58, zero: true, marks: cmarks, label: 'Trésorerie',
        tip: function (i) { return '<b>' + fullDay(xd[i]) + '</b><br>Trésorerie ' + sUsd(cashV[i]) + (evAt[i] ? '<br>' + evAt[i].map(evTxt).filter(Boolean).join('<br>') : ''); } });
    });

    // les trades
    $('m-trades').innerHTML = '<div class="card-head"><h2>Tous les trades</h2><span class="small">' + pl(trs.length, 'trade') + (ts.open ? ', dont ' + ts.open + ' en cours' : '') + '</span></div>' + tradeTable('sim', trs, days) +
      '<p class="muted">Résultat des trades : gains et pertes de trading de tous les comptes, challenges compris et avant le partage 80 / 20 ; il diffère donc du net, qui ne compte que les retraits reçus et les challenges payés. Lots arrondis comme sur MT5 (0,01). Prix d\'entrée moyen et prix de sortie au cours du soir (ou au stop). Or et argent : cours du contrat à terme ; MT5 cote au comptant, un peu plus bas.</p>';

    // par marché
    var byM = {}; ORDER.forEach(function (c) { byM[c] = { n: 0, w: 0, g: 0 }; });
    trs.forEach(function (x) { var o = byM[x.code]; o.g += x.pnl; if (x.t1 !== null) { o.n++; if (x.pnl > 0) o.w++; } });
    var mk = ORDER.slice().sort(function (a, b) { return byM[b].g - byM[a].g; }), mxg = Math.max.apply(null, ORDER.map(function (c) { return Math.abs(byM[c].g); })) || 1;
    $('m-mkts').innerHTML = '<div class="card-head"><h2>Par marché</h2></div><div class="scroll"><table class="ptable mk"><thead><tr><th>Marché</th><th class="r">Gain</th><th></th><th class="r">Trades</th><th class="r">Gagnants</th></tr></thead><tbody>' +
      mk.map(function (c) { var o = byM[c]; return '<tr><td>' + fdot(c) + esc(MK[c].n) + '</td><td class="r ' + cls(o.g) + '"><b>' + sUsd(o.g) + '</b></td><td class="bar"><span class="hb ' + (o.g >= 0 ? 'p' : 'n') + '" style="width:' + (Math.abs(o.g) / mxg * 100).toFixed(1) + '%"></span></td><td class="r">' + o.n + '</td><td class="r">' + (o.n ? Math.round(o.w / o.n * 100) + ' %' : '—') + '</td></tr>'; }).join('') + '</tbody></table></div>';

    // mois par mois
    var Mo = {}, keys = [];
    var mkey = function (t) { return U.monthKey(days[Math.min(n - 1, t)]); };
    for (q = i0; q <= i1; q++) { var k = mkey(q); if (!Mo[k]) { Mo[k] = { tr: 0, pay: 0, buy: 0, end: 0, st: R.ST[q] }; keys.push(k); } if (q > i0) Mo[k].tr += R.CUM[q] - R.CUM[q - 1]; else Mo[k].tr += R.CUM[q]; Mo[k].end = R.EQ[q]; Mo[k].st = R.ST[q]; }
    ev.forEach(function (e) { var k2 = mkey(e.t); if (!Mo[k2]) return; if (e.type === 'paiement') Mo[k2].pay += e.v; if (e.type === 'achat') Mo[k2].buy -= e.v; });
    var yrs = []; keys.forEach(function (k3) { var y = Math.floor(k3 / 12); if (yrs.indexOf(y) < 0) yrs.push(y); });
    $('m-months').innerHTML = '<div class="card-head"><h2>Mois par mois</h2><span class="small">touche une année pour le détail</span></div><div class="yrs">' +
      yrs.slice().reverse().map(function (y) {
        var ks = keys.filter(function (k4) { return Math.floor(k4 / 12) === y; }), tot = { tr: 0, pay: 0, buy: 0 };
        ks.forEach(function (k4) { tot.tr += Mo[k4].tr; tot.pay += Mo[k4].pay; tot.buy += Mo[k4].buy; });
        var net = tot.pay - tot.buy;
        return '<details class="yr" data-k="y:' + y + '"><summary><b>' + y + '</b><span>Trading <em class="' + cls(tot.tr) + '">' + sUsd(tot.tr) + '</em></span><span>Retraits <em>' + usd(tot.pay) + '</em></span><span>Net <em class="' + cls(net) + '">' + sUsd(net) + '</em></span>' + ico('down', 'chev') + '</summary>' +
          '<div class="scroll"><table class="ptable"><thead><tr><th>Mois</th><th class="r">Trading</th><th class="r">Retraits</th><th class="r">Challenges</th><th class="r">Solde fin de mois</th></tr></thead><tbody>' +
          ks.slice().reverse().map(function (k4) { var o = Mo[k4]; return '<tr><td>' + cap(MOIS_L[k4 % 12]) + '</td><td class="r ' + cls(o.tr) + '">' + sUsd(o.tr) + '</td><td class="r">' + (o.pay ? usd(o.pay) : '—') + '</td><td class="r">' + (o.buy ? '−' + usd(o.buy) : '—') + '</td><td class="r">' + usd(o.end) + ' <span class="small">' + (o.st === 'f' ? 'financé' : STAGES[o.st].toLowerCase()) + '</span></td></tr>'; }).join('') +
          '</tbody></table></div></details>';
      }).join('') + '</div><p class="muted">Trading : gains et pertes du moteur sur le compte du moment. Les gains d\'un challenge ne se retirent pas ; ceux du compte financé se retirent à 80 % à chaque fin de cycle gagnante.</p>';
    keepOpen($('m-months'));
  }

  /* ======================================================================================
     COMPTE
     ====================================================================================== */
  function renderCompte() {
    var F = AC.FORMATS[cfg.fmt];
    $('c-mode').innerHTML = [['model', 'Compte modèle', 'Tu n\'as pas encore de compte : l\'appli suit un compte fictif démarré le jour de ton choix, et te montre chaque soir ce qu\'il fait.'], ['real', 'Mon compte FundedNext', 'Tu as acheté ton challenge : l\'appli suit ton compte depuis ton premier soir d\'ordres, étape par étape.']]
      .map(function (x) { var on = (x[0] === 'real') === cfg.real; return '<button type="button" role="radio" aria-checked="' + on + '" data-cmode="' + x[0] + '">' + ico(x[0] === 'real' ? 'user' : 'eye') + '<span><b>' + x[1] + '</b><small>' + x[2] + '</small></span></button>'; }).join('');
    $('c-fmt').innerHTML = ['1S', '2S'].map(function (k) {
      var G2 = AC.FORMATS[k];
      return '<button type="button" role="radio" aria-checked="' + (cfg.fmt === k) + '" data-cfmt="' + k + '"><b>' + G2.name + '</b><span>' + (k === '1S' ? 'Objectif +10 %, perte du jour 3 %, perte max 6 %.' : 'Objectifs +8 % puis +5 %, perte du jour 5 %, perte max 10 %.') + '</span></button>';
    }).join('');
    $('c-size').innerHTML = Object.keys(F.price).map(function (k) { return '<option value="' + k + '">' + nf(+k) + ' $</option>'; }).join('');
    $('c-size').value = String(cfg.size); $('c-swap').checked = !!cfg.swap;
    $('c-real').hidden = !cfg.real; $('c-model').hidden = cfg.real;
    $('c-mstart').value = cfg.modelStart; $('c-mstart').max = ds(S.D.days[S.D.days.length - 1]); $('c-mstart').min = ds(S.D.days[S.D.days.length - 900]);
    $('c-stage').innerHTML = F.stages.map(function (s) { return '<option value="' + s + '">' + STAGES[s] + '</option>'; }).join('');
    $('c-stage').value = cfg.stage; $('c-start').value = cfg.start || ''; $('c-start').max = ds(U.nyDay(nowMs()));
    $('c-start-txt').innerHTML = cfg.start ? 'L\'appli suit ton compte depuis le ' + fullDay(dn(cfg.start)) + ' : positions, lots et stops calculés à partir de ce soir-là.' : '<b>Pas encore démarré :</b> le soir venu, Ce soir t\'affiche les premières positions ; une fois passées, appuie sur « J\'ai passé mes premiers ordres ».';
    if (cfg.real && cfg.stage === 'f') {
      var len = cfg.fmt === '1S' ? 5 : cfg.cycLen;
      $('c-cyc').innerHTML = '<div class="cycbox"><h3>Cycles du compte financé</h3><div class="form"><label>Fin du cycle en cours (tableau de bord FundedNext)<input type="date" id="c-cycend" value="' + (cfg.cycEnd || '') + '"></label>' +
        (cfg.fmt === '2S' ? '<label>Longueur des cycles<select id="c-cyclen"><option value="15"' + (len === 15 ? ' selected' : '') + '>15 jours de bourse (avant le 1er retrait)</option><option value="10"' + (len === 10 ? ' selected' : '') + '>10 jours de bourse (après)</option></select></label>' : '') + '</div>' +
        '<p class="muted">' + (cfg.cycEnd ? 'Cycles calculés à partir du ' + fullDay(dn(cfg.cycEnd)) + ', tous les ' + len + ' jours de bourse.' : 'Sans date, l\'appli compte ' + (cfg.fmt === '1S' ? '5 jours de bourse' : '15 jours de bourse, puis 10 après le premier retrait estimé,') + ' depuis le premier soir.') + '</p></div>';
    } else $('c-cyc').innerHTML = '';
    $('c-price').innerHTML = 'Prix du challenge : <b>' + usd(fee(), 2) + '</b>' + (cfg.swap ? ' (option Swap-Free comprise)' : '') + ', remboursé ' + (cfg.fmt === '1S' ? 'au 3e retrait' : 'au 1er retrait') + '. Prix publics de novembre 2026 : vérifie sur le site de FundedNext avant d\'acheter.' +
      (cfg.size < 50000 ? ' Sur 25 000 $, une part des positions tombe sous 0,01 lot : le résultat s\'écarte un peu du moteur. 50 000 $ conseillé.' : '');
    var nf2 = ORDER.reduce(function (a, c) { return a + Object.keys(fixes[c] || {}).length; }, 0);
    $('c-fixes').innerHTML = cfg.real ? (nf2 ? pl(nf2, 'correction') + ' de MT5 enregistrée' + (nf2 > 1 ? 's' : '') + ' sur ce téléphone. <button class="btn" id="c-unfix" type="button">Tout effacer</button>' : 'Aucune correction de MT5 enregistrée.') : '';
    if (!$('c-ct').dataset.built) {
      $('c-ct').innerHTML = ORDER.map(function (c) { return '<label>' + MK[c].mt + '<input type="number" inputmode="decimal" min="0" step="any" data-ct="' + c + '"></label>'; }).join('');
      $('c-ct').dataset.built = 1;
    }
    document.querySelectorAll('[data-ct]').forEach(function (i) { if (document.activeElement !== i) i.value = cfg.ct[i.dataset.ct]; });
    $('c-method').innerHTML = [
      ['Trois moteurs, 18 marchés', 'Le repli : sur le S&P 500 et le Nasdaq-100, achat après une forte baisse de deux jours au-dessus de la moyenne de 200 jours, revente au premier rebond (10 séances au plus). La tendance : sur les 18 marchés, à l\'achat si le marché a monté sur 12 mois, à la vente s\'il a baissé. Les indices : S&P 500 et Nasdaq-100 tenus au-dessus de leur moyenne de 200 jours. Les trois pèsent à risque égal.'],
      ['Grand format', 'Même moteur que Triade, positions plus amples : volatilité visée de 15 % en challenge et 10 % en compte financé, au lieu de 10 % et 6 %. Choisi au labo sur 2012–2022 avec les prix MT5 (corrigés le 25 déc. 2026) et confirmé sur 1995–2008. En échange : plus de stops touchés et ' + (cfg.fmt === '1S' ? '2 à 3,5 comptes perdus de plus' : 'environ un compte perdu de plus') + ' en 4 ans qu\'avec la taille de Triade (prix des challenges déjà déduits des gains).'],
      ['Stops', 'Chaque position a un stop, revu une séance sur cinq (ou quand sa taille voulue change de plus de 10 %) : plus la position est grosse, plus le stop est serré. Si tous les stops sont touchés, la perte reste sous 2,9 % du compte depuis les prix d\'entrée.'],
      ['Règles FundedNext 2026', 'Chaque compte démarre sans position. ' + (cfg.fmt === '1S' ? 'Challenge : +10 %, perte du jour 3 % depuis le solde du matin, perte max 6 %.' : 'Phase 1 : +8 %, phase 2 : +5 %, au moins 5 jours de trading chacune ; perte du jour 5 %, perte max 10 %.') + ' L\'objectif ne compte que les trades fermés : tout fermer le soir où l\'équité le dépasse. Compte financé : FundedNext ferme tout à chaque fin de cycle (' + (cfg.fmt === '1S' ? '5' : '15 puis 10') + ' jours de bourse), retrait de 80 % si le cycle est gagnant, rachat le soir suivant.'],
      ['Le soir', 'Les ordres se passent dans les 20 min avant la clôture de New York, avec les cours du moment : 21 h 40 – 22 h 00 à Paris en général, une heure plus tôt pendant les semaines où l\'heure d\'été diffère (mars, fin octobre), 18 h 40 – 19 h 00 les jours de clôture anticipée ; Ce soir donne l\'heure exacte. Les cours officiels arrivent ensuite et confirment la liste.']
    ].map(function (x) { return '<div class="m"><i></i><span><b>' + x[0] + '.</b> ' + x[1] + '</span></div>'; }).join('');
    $('c-gloss').innerHTML = [
      ['Lot', 'Unité de taille dans MT5. Un lot d\'indice vaut 10 fois l\'indice, un lot de devise 100 000 unités, un lot d\'or 100 onces (voir les tailles de contrat).'],
      ['S/L', 'Stop (Stop Loss) : ordre de sortie automatique qui fixe la perte maximale de la position.'],
      ['Révision', 'Le soir où le moteur revoit tous ses stops et ses tailles : une séance sur cinq.'],
      ['Gain latent', 'Gain ou perte d\'une position encore ouverte, au cours du moment (colonne Profit de MT5).'],
      ['Équité', 'Solde du compte plus les gains latents (Equity sur MT5). FundedNext mesure l\'objectif sur les trades fermés, les limites de perte sur l\'équité.'],
      ['Cycle', 'En compte financé, période de ' + (cfg.fmt === '1S' ? '5' : '15 puis 10') + ' jours de bourse au bout de laquelle FundedNext ferme les positions et permet un retrait.']
    ].map(function (g) { return '<dt>' + g[0] + '</dt><dd>' + g[1] + '</dd>'; }).join('');
    $('c-version').textContent = 'Envergure · ' + VERSION + ' · cours officiels mis à jour le ' + (S.updated ? new Date(S.updated).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');
  }
  var realChange = function () { return !cfg.real || !cfg.start || confirm('Ce changement démarre un nouveau compte, sans position. Continuer ?'); };
  function newReal(msg) { cfg.start = null; cfg.cycEnd = null; cfg.cycLen = 15; saveCfg(); S.selDay = null; render(); toast(msg); }
  document.addEventListener('click', function (e) {
    var md = e.target.closest('[data-cmode]');
    if (md) {
      var real = md.dataset.cmode === 'real';
      if (real === cfg.real) return;
      if (!real && cfg.start && !confirm('Revenir au compte modèle ? Le suivi de ton compte (date de départ, étape) sera oublié.')) return;
      cfg.real = real;
      if (real) { cfg.stage = AC.FORMATS[cfg.fmt].stages[0]; newReal('Mon compte : premiers ordres au prochain soir'); }
      else { cfg.start = null; saveCfg(); S.selDay = null; render(); toast('Compte modèle'); }
      return;
    }
    var f = e.target.closest('[data-cfmt]');
    if (f && f.dataset.cfmt !== cfg.fmt) {
      if (!realChange()) return;
      cfg.fmt = f.dataset.cfmt; cfg.stage = AC.FORMATS[cfg.fmt].stages[0];
      if (cfg.real) newReal(AC.FORMATS[cfg.fmt].name + ' : nouveau compte sans position'); else { saveCfg(); render(); toast(AC.FORMATS[cfg.fmt].name); }
      return;
    }
    if (e.target.closest('#c-new') && confirm('Repartir de zéro ? L\'appli considère que ton compte n\'a aucune position : premiers ordres au prochain soir.')) { newReal('Nouveau compte : il démarre sans position'); return; }
    if (e.target.closest('#c-unfix') && confirm('Effacer toutes les corrections de MT5 enregistrées sur ce téléphone ?')) { fixes = {}; store.set('fix', fixes); S.cache.off = null; S.cache.live = null; render(); }
  });
  document.addEventListener('change', function (e) {
    var id = e.target.id;
    if (id === 'c-size') { if (!realChange()) { renderCompte(); return; } cfg.size = +$('c-size').value; if (cfg.real) newReal(nf(cfg.size) + ' $ : nouveau compte sans position'); else { saveCfg(); render(); toast('Compte modèle de ' + nf(cfg.size) + ' $'); } return; }
    if (id === 'c-stage') { if (!realChange()) { renderCompte(); return; } cfg.stage = $('c-stage').value; newReal(STAGES[cfg.stage] + ' : nouveau compte sans position'); return; }
    if (id === 'c-swap') { cfg.swap = $('c-swap').checked; saveCfg(); render(); toast('Réglage enregistré'); return; }
    if (id === 'c-mstart') { var v0 = $('c-mstart').value; if (v0) { cfg.modelStart = v0; saveCfg(); S.selDay = null; render(); toast('Compte modèle démarré le ' + shortDay(dn(v0))); } return; }
    if (id === 'c-start') { var v = $('c-start').value; cfg.start = v || null; saveCfg(); S.selDay = null; render(); toast(v ? 'Compte suivi depuis le ' + shortDay(dn(v)) : 'Compte pas encore démarré'); return; }
    if (id === 'c-cycend') { cfg.cycEnd = $('c-cycend').value || null; saveCfg(); render(); toast(cfg.cycEnd ? 'Fin de cycle enregistrée' : 'Cycles comptés depuis le premier soir'); return; }
    if (id === 'c-cyclen') { cfg.cycLen = +$('c-cyclen').value; saveCfg(); render(); toast('Cycles de ' + cfg.cycLen + ' jours'); return; }
    var i = e.target.closest('[data-ct]');
    if (i) { var x = +i.value; if (x > 0) { cfg.ct[i.dataset.ct] = x; saveCfg(); S.cache = {}; S.jobs = {}; toast('Taille du contrat ' + MK[i.dataset.ct].mt + ' : ' + nf(x, x < 10 ? 2 : 0)); } else i.value = cfg.ct[i.dataset.ct]; }
  });
  var tt = null;
  function toast(msg) { var el = $('toast'); el.textContent = msg; el.classList.add('on'); clearTimeout(tt); tt = setTimeout(function () { el.classList.remove('on'); }, 2200); }

  /* ---------- thème ---------- */
  function isDark() { var t = document.documentElement.dataset.theme; return t ? t === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches; }
  function applyTheme() {
    var dark = isDark();
    $('theme-btn').setAttribute('aria-label', dark ? 'Passer en thème clair' : 'Passer en thème sombre');
    document.querySelectorAll('meta[name="theme-color"]').forEach(function (m) { m.setAttribute('content', dark ? '#100f0c' : '#f3efe7'); });
  }
  $('theme-btn').addEventListener('click', function () { var next = isDark() ? 'light' : 'dark'; document.documentElement.dataset.theme = next; store.set('theme', next); applyTheme(); render(); });
  applyTheme();

  /* ---------- démarrage et mises à jour (cours du moment chaque minute, cours officiels toutes les 10 min, toutes les 2 min après la clôture) ---------- */
  function refresh(force) {
    var jobs = [], m = S.D ? moment() : null, age = Date.now() - S.loadedAt;
    if (force || !S.D || age > 10 * 60000 || (m && m.ph === 'apres' && age > 2 * 60000)) jobs.push(loadData());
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
    var m = moment();
    if (m.pend.length || tick % 10 === 0) refresh(false); else render();
  }, 60000);
  var first = (location.hash || '#' + store.get('view', 'soir')).slice(1);
  refresh(true).then(function () { show(first); });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('../sw.js', { scope: '../' }).catch(function () { /* hors ligne non disponible */ });

  /* ---------- outils de vérification (console) ---------- */
  function cutData(D, iso) {                                            // cours officiels coupés au soir d'avant la date (rejouer une soirée passée)
    var d = dn(iso), n = D.days.findIndex(function (x) { return x >= d; });
    if (n < 0) n = D.days.length;
    var out = { days: D.days.slice(0, n), g0: D.g0, m: {}, codes: D.codes };
    Object.keys(D.m).forEach(function (c) { var m = D.m[c]; out.m[c] = { o: m.o.slice(0, n), h: m.h.slice(0, n), l: m.l.slice(0, n), c: m.c.slice(0, n), n: m.n, k: m.k, f: m.f }; });
    return out;
  }
  function quotesOf(D, i) {                                             // cours du moment tirés de la séance i (comme si on était à sa clôture)
    var q = {};
    ORDER.forEach(function (c) { var m = D.m[c], x = { c: m.c[i], o: m.o[i], h: m.h[i], l: m.l[i], c1: m.c[i - 1], c2: m.c[i - 2] }; q[MK[c].tv] = x; if (MK[c].spot) q[MK[c].spot] = Object.assign({}, x); });
    return q;
  }
  window.__qa = {
    /* soir(date, 'HH:MM') : rejoue la soirée d'un jour passé (cours officiels jusqu'à la veille, cours du moment = séance du jour) */
    soir: function (iso, hhmm) {
      var i = S.Dfull.days.indexOf(dn(iso)); if (i < 2) return 'pas une séance';
      S.qaCut = iso; setData(cutData(S.Dfull, iso)); S.qaQuotes = quotesOf(S.Dfull, i); S.qaFrozen = true; S.selDay = null;
      qaShift = Date.parse(iso + 'T' + (hhmm || '21:45') + ':00+01:00') - Date.now();
      return fetchQuotes().then(function () { render(); return window.__qa.etat(); });
    },
    /* jour(date, 'HH:MM') : toutes les données jusqu'à ce jour inclus, heure simulée (soir officiel, week-end…) */
    jour: function (iso, hhmm) {
      var i = S.Dfull.days.findIndex(function (x) { return x > dn(iso); }); var cut = i < 0 ? null : ds(S.Dfull.days[i]);
      S.qaCut = cut; setData(cut ? cutData(S.Dfull, cut) : S.Dfull); S.qaQuotes = null; S.quotes = null; S.qaFrozen = true; S.selDay = null;
      qaShift = Date.parse(iso + 'T' + (hhmm || '23:30') + ':00+01:00') - Date.now();
      render(); return window.__qa.etat();
    },
    heure: function (isoT) { qaShift = isoT ? Date.parse(isoT) - Date.now() : 0; S.cache.live = null; render(); return moment(); },
    reel: function () { S.qaCut = null; S.qaQuotes = null; S.qaFrozen = false; qaShift = 0; S.selDay = null; setData(S.Dfull); return fetchQuotes().then(render); },
    etat: function () {
      var m = moment(), A = liveAcc(m) || offAcc(), t = A.t, O = S.core.orders(A, t), N = S.core.nums(A, t);
      return { phase: m.ph, pend: m.pend.map(ds), dernier: ds(m.L), soir: ds(A.days[t]), debut: ds(A.days[A.s0]), equite: Math.round(N.eq), risque: +(N.risk.tot * 100).toFixed(3), cycle: O.cycle,
        ordres: O.list.map(function (o) { return MK[o.code].mt + ' ' + o.type + ' ' + o.from.toFixed(2) + ' -> ' + o.to.toFixed(2) + (o.stop ? ' sl ' + rawPx(o.code, lvl(o.code, o.stop.lvl)) : ''); }),
        stops: O.hits.map(function (h) { return MK[h.code].mt; }), evts: A.ev.filter(function (e) { return e.type !== 'stop'; }).map(function (e) { return ds(A.days[Math.min(A.days.length - 1, e.t)]) + ' ' + e.type; }) };
    },
    acc: function () { return S.acc || offAcc(); }, core: function () { return S.core; }, cfg: function () { return cfg; }, data: function () { return S.D; }, job: function (f) { return accJob(f || cfg.fmt); },
    /* contrôle : résultat de chaque marché du compte suivi = lots affichés × variation du cours (hors jours de stop) */
    verif: function () {
      var A = S.acc || offAcc(), R = A.rec, run = A.run, worst = 0, n = 0, maxRisk = 0;
      for (var t = R.s0 + 1; t <= A.t; t++) {
        var L = S.core.lots(A, t - 1);
        maxRisk = Math.max(maxRisk, S.core.riskAt(A, t).tot);
        for (var j = 0; j < S.core.NI; j++) {
          if (R.HIT[j][t] || R.CYC[t - 1]) continue;
          var want = L[j] * S.core.vpl(run, S.core.CODES[j], t - 1) * run.RET[j][t];
          worst = Math.max(worst, Math.abs(R.PN[j][t] - want)); n++;
        }
      }
      return { soirs: A.t - R.s0, controles: n, ecartMax: worst, risqueMax: maxRisk };
    }
  };
})();
