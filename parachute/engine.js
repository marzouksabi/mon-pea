/* Moteur du parachute (OR-B) : copie du labo (recherche-trading/atelier/or_lot6.py, fonction reel, en bougies quotidiennes ;
   réglages SETUPS_OR_7.md retenus : challenge 3,5 %, financé 1,5 %).
   Quatre marchés toujours à l'achat : or (moitié du risque), S&P 500, Dow Jones, DAX (un sixième chacun).
   - Entrée au cours du soir, stop à 2 ATR(20) sous ce cours (ordre stop posé sur MT5, exécuté en séance).
   - Chaque soir, stop remonté (jamais baissé) à 2 ATR sous la plus haute clôture du soir depuis l'entrée.
   - Renfort : ordre d'achat au-dessus (Buy Stop) à 0,5 écart type quotidien au-dessus du dernier achat, 2 au plus,
     même stop ; risque du marché plafonné.
   - Après un stop, 5 séances sans position, puis nouvelle entrée.
   Utilisable dans le navigateur (window.ParachuteEngine) et sous Node (module.exports) pour la vérification. */
(function (root) {
  'use strict';
  var SRC = ['XAUUSD', 'SPX500', 'US30', 'GER30', 'EURUSD'];          // séries lues dans les fichiers de cours de Triade
  var MKTS = [                                                         // id = symbole MT5 de FundedNext ; sp = écart achat-vente vers 21 h 40
    { id: 'XAUUSD', src: 'XAUUSD', n: 'Or', w: 0.5, lot: 100, slip: 0.10, comm: 0.000016, sp: 0.47, d: 2 },
    { id: 'US500', src: 'SPX500', n: 'S&P 500', w: 1 / 6, lot: 10, slip: 0.25, comm: 0, sp: 0.55, d: 1 },
    { id: 'US30', src: 'US30', n: 'Dow Jones', w: 1 / 6, lot: 10, slip: 0.25, comm: 0, sp: 2.4, d: 1 },
    { id: 'DE40', src: 'GER30', n: 'DAX 40', w: 1 / 6, lot: 10, slip: 0.25, comm: 0, sp: 3.94, d: 1, fx: 'EURUSD' }
  ];
  var PHASES = { challenge: { base: 0.035, add: 0.007, cap: 0.0406 }, finance: { base: 0.015, add: 0.0075, cap: 0.0435 } };
  var MATR = 2, KK = 0.5, WAIT = 5, MAXU = 3, NATR = 20;
  /* ATR des cours de l'appli ramené à celui des séances MT5 de 21 h 40 (médiane 2023–2026 du rapport ATR MT5 / ATR appli, LISEZMOI 4.93) :
     Yahoo ne voit que la séance de Bourse des indices, le CFD cote presque 24 h sur 24. */
  var KATR = { XAUUSD: 0.962, US500: 1.134, US30: 1.120, DE40: 1.235 };

  function decode(files) {
    /* fichiers triade-histo.json + triade.json -> séries de prix (même format que l'appli Triade) */
    var days = [], M = {}, first = true, i0 = null;
    SRC.forEach(function (c) { M[c] = { o: [], h: [], l: [], c: [] }; });
    files.forEach(function (f) {
      if (!f || !f.d || !f.d.length) return;
      if (first) { i0 = f.i0; first = false; } else if (f.i0 !== i0 + days.length) throw new Error('fichiers de cours non contigus');
      var x = 0;
      f.d.forEach(function (v, n) { x = n ? x + v : v; days.push(x); });
      SRC.forEach(function (c) {
        var s = f.m[c], m = M[c], p = Math.pow(10, s.k), cc = 0;
        for (var n = 0; n < s.c.length; n++) {
          cc = n ? cc + s.c[n] : s.c[n];
          m.c.push(cc / p); m.o.push((cc + s.o[n]) / p); m.h.push((cc + s.h[n]) / p); m.l.push((cc - s.l[n]) / p);
        }
      });
    });
    return { days: days, m: M };
  }

  function floor2(v) { return Math.floor(v / 0.01 + 1e-9) * 0.01; }

  /* un marché ; X : séries {o, h, l, c, fx} de longueur T ; bud : {base, add, cap} en dollars ; fix : corrections {t: type} */
  function runMarket(mk, X, bud, opts) {
    var T = X.c.length, O = X.o, H = X.h, L = X.l, C = X.c, FX = X.fx, LOT = mk.lot, SP = mk.sp, SLIP = mk.slip, COMM = mk.comm;
    var KA = opts.katr === false ? 1 : (opts.katr || KATR)[mk.id] || 1, MIN = opts.minMove || 0, nmove = 0;
    var fix = opts.fix || {}, mode = opts.addMode || 'soir', freeze = mode !== 'labo', nchg = 0;   // labo : volume calculé au déclenchement ; soir : recalculé chaque soir ; pose : fixé à la pose
    var ATR = new Float64Array(T), SD = new Float64Array(T), TR = new Float64Array(T), RT = new Float64Array(T), t, i;
    for (t = 0; t < T; t++) { ATR[t] = NaN; SD[t] = NaN; }
    for (t = 1; t < T; t++) {
      TR[t] = Math.max(H[t] - L[t], Math.abs(H[t] - C[t - 1]), Math.abs(L[t] - C[t - 1]));
      RT[t] = C[t] / C[t - 1] - 1;
    }
    for (t = NATR; t < T; t++) {
      var s = 0, q = 0, mu;
      for (i = t - NATR + 1; i <= t; i++) s += TR[i];
      ATR[t] = s / NATR * KA;
      s = 0; for (i = t - NATR + 1; i <= t; i++) s += RT[i];
      mu = s / NATR; for (i = t - NATR + 1; i <= t; i++) q += (RT[i] - mu) * (RT[i] - mu);
      SD[t] = Math.sqrt(q / (NATR - 1));
    }
    function lots(target, dist, used, fx) {                        // montants en dollars ; dist en points ; fx = $ par point
      var q = Math.max(floor2(target / (dist * LOT * fx)), 0.01);
      return used + q * LOT * dist * fx <= bud.cap + 1e-6 ? q : 0;
    }
    var units = [], S = NaN, ext = NaN, nxt = Infinity, nq = 0, real = 0, lastStop = -99, ev = [], trades = [], cur = null;
    var EQ = new Float64Array(T), US = [], SS = new Float64Array(T), NX = new Float64Array(T), NQ = new Float64Array(T), EX = new Float64Array(T);
    var mark = function (p) { var Q = 0, K = 0; units.forEach(function (u) { Q += u.q * LOT; K += u.q * u.e * LOT; }); EQ[p] = (real + Q * C[p] - K) * FX[p]; };
    var used = function (fx) { var r = 0; units.forEach(function (u) { r += u.q * LOT * Math.max(0, u.e - S); }); return r * fx; };
    var setNext = function (base, sd, fx) {                         // ordre de renfort suivant (prix et volume)
      nxt = sd > 0 ? base * (1 + KK * sd) : Infinity; nq = 0;
      if (freeze && isFinite(nxt)) { nq = nxt + SLIP > S ? lots(bud.add, nxt + SLIP - S, used(fx), fx) : 0; if (!nq && mode === 'pose') nxt = Infinity; }
    };
    var closeAll = function (px, p, why) {
      var pnl = 0;
      units.forEach(function (u) { var g = u.q * LOT * (px - u.e) - COMM * u.q * LOT * px; real += g; pnl += g; });
      cur.t1 = p; cur.px1 = px; cur.pnl += pnl * FX[p]; cur.why = why; trades.push(cur); cur = null;
      units = []; nxt = Infinity; nq = 0;
    };
    var snap = function (t) {
      US.push(units.map(function (u) { return { q: u.q, e: u.e, t: u.t }; }));
      SS[t] = units.length ? S : NaN; NX[t] = units.length && units.length < MAXU ? nxt : NaN; NQ[t] = units.length && units.length < MAXU && isFinite(nxt) ? nq : 0; EX[t] = units.length ? ext : NaN;
    };
    snap(0);
    for (t = 1; t < T; t++) {
      var p = t, f = fix[t];
      if (units.length) {
        var hitAdd = isFinite(nxt) && units.length < MAXU && (f === 'add' || (f !== 'noadd' && H[p] + SP >= nxt));
        var hitStop = f === 'stop' || (f !== 'nostop' && L[p] <= S);
        if (hitAdd) {
          var fill = Math.max(O[p] + SP, nxt) + SLIP, fx = FX[p], qa = 0;
          if (freeze) qa = fill > S ? nq : 0;
          else qa = fill > S ? lots(bud.add, fill - S, used(fx), fx) : 0;
          if (qa > 0) {
            units.push({ q: qa, e: fill, t: p }); real -= COMM * qa * LOT * fill; cur.adds++;
            ev.push({ t: p, type: 'add', q: qa, px: fill, n: units.length });
            setNext(fill, SD[t - 1], fx);
          } else { nxt = Infinity; nq = 0; }
        }
        if (hitStop) {
          var px = Math.min(O[p], S) - SLIP;
          ev.push({ t: p, type: 'stop', px: px, S: S, q: units.reduce(function (a, u) { return a + u.q; }, 0) });
          closeAll(px, p, 'stop'); lastStop = t;
        }
      }
      mark(p);
      // décision du soir t
      if (units.length) { ext = Math.max(ext, C[t]); var cand = ext - MATR * ATR[t]; if (cand > S + MIN * ATR[t]) { S = cand; nmove++; } }
      else if (t - lastStop >= WAIT && ATR[t] > 0 && SD[t] > 0) {
        var ask = C[t] + SP + SLIP; S = C[t] - MATR * ATR[t];
        var q0 = lots(bud.base, ask - S, 0, FX[t]);
        if (q0 > 0) {
          units = [{ q: q0, e: ask, t: t }]; real -= COMM * q0 * LOT * ask; ext = C[t];
          cur = { t0: t, px0: ask, S0: S, q0: q0, adds: 0, pnl: -COMM * q0 * LOT * ask * FX[t], risk0: q0 * LOT * (ask - S) * FX[t] };
          ev.push({ t: t, type: 'open', q: q0, px: ask, S: S });
          setNext(ask, SD[t], FX[t]);
          mark(t);
        }
      }
      if (mode === 'soir' && units.length && units.length < MAXU && isFinite(nxt)) {   // volume du renfort recalculé avec le stop de ce soir
        var nq2 = nxt + SLIP > S ? lots(bud.add, nxt + SLIP - S, used(FX[t]), FX[t]) : 0;
        if (nq2 !== nq && nq > 0 && nq2 > 0) nchg++;
        nq = nq2;                                                   // 0 : plafond de risque atteint ce soir, pas d'ordre posé (comme au labo, un renfort atteint sans volume clôt les renforts)
      }
      snap(t);
    }
    return { nchg: nchg, nmove: nmove, id: mk.id, T: T, ATR: ATR, SD: SD, EQ: EQ, U: US, S: SS, NXT: NX, NQ: NQ, EXT: EX, events: ev, trades: trades, open: cur, lastStop: lastStop, bud: bud };
  }

  /* opts : size (50000), phase ('challenge' | 'finance'), extra (séances après les cours officiels : [{SRC: {o,h,l,c}} | null]),
     fix ({ id: { t: 'stop' | 'nostop' | 'add' | 'noadd' } }), addMode ('soir' par défaut, 'labo', 'pose'),
     katr (false : ATR brut), minMove (stop remonté seulement s'il gagne au moins minMove ATR ; l'appli : 0,5), lot ({ id: taille du contrat }) */
  function run(D, opts) {
    opts = opts || {};
    var size = opts.size || 50000, ph = PHASES[opts.phase] || PHASES.challenge, EXR = opts.extra || [];
    var T0 = D.days.length, T = T0 + EXR.length, out = { T: T, T0: T0, size: size, mk: {} };
    var ser = function (code) {
      var m = D.m[code], X = { o: m.o.slice(), h: m.h.slice(), l: m.l.slice(), c: m.c.slice() };
      EXR.forEach(function (r) {
        var last = X.c[X.c.length - 1], x = r && r[code];
        if (x) { X.o.push(x.o); X.h.push(Math.max(x.h, x.c, x.o)); X.l.push(Math.min(x.l, x.c, x.o)); X.c.push(x.c); }
        else { X.o.push(last); X.h.push(last); X.l.push(last); X.c.push(last); }
      });
      return X;
    };
    var eur = ser('EURUSD').c, total = new Float64Array(T);
    MKTS.forEach(function (mk) {
      var X = ser(mk.src); X.fx = mk.fx ? eur : new Float64Array(T).fill(1);
      if (opts.lot && opts.lot[mk.id] > 0) mk = Object.assign({}, mk, { lot: opts.lot[mk.id] });   // taille de contrat réglée dans l'appli
      var bud = { base: mk.w * ph.base * size, add: mk.w * ph.add * size, cap: mk.w * ph.cap * size };
      var r = runMarket(mk, X, bud, { fix: (opts.fix || {})[mk.id], addMode: opts.addMode, katr: opts.katr, minMove: opts.minMove });
      r.X = X; out.mk[mk.id] = r;
      for (var t = 0; t < T; t++) total[t] += r.EQ[t];
    });
    out.EQ = total;
    return out;
  }

  var api = { KATR: KATR, SRC: SRC, MKTS: MKTS, PHASES: PHASES, MATR: MATR, KK: KK, WAIT: WAIT, MAXU: MAXU, decode: decode, run: run, runMarket: runMarket };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ParachuteEngine = api;
})(this);
