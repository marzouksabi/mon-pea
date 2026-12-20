/* Moteur du parachute (OR-B) : copie du labo (recherche-trading/atelier/or_lot6.py, fonction reel, en bougies quotidiennes ;
   réglages SETUPS_OR_7.md retenus : challenge 3,5 %, financé 1,5 %).
   Quatre marchés toujours à l'achat : or (moitié du risque), S&P 500, Dow Jones, DAX (un sixième chacun).
   - Entrée au cours du soir, stop à 2 ATR(20) sous ce cours (ordre stop posé sur MT5, exécuté en séance).
   - Chaque soir, stop remonté (jamais baissé) à 2 ATR sous la plus haute clôture du soir depuis l'entrée.
   - Renfort : ordre d'achat au-dessus (Buy Stop) à 0,5 écart type quotidien au-dessus du dernier achat, 2 au plus,
     même stop ; risque du marché plafonné. Si le cours du soir a déjà dépassé ce niveau, renfort acheté au marché le soir même.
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
  /* compte financé : risque au stop plafonné à 2,9 % (règle FundedNext du compte financé, juillet 2026 : 3 % de risque au plus à tout moment ;
     le labo avait retenu 4,35 %) */
  var PHASES = { challenge: { base: 0.035, add: 0.007, cap: 0.0406 }, finance: { base: 0.015, add: 0.0075, cap: 0.029 } };
  var MATR = 2, KK = 0.5, WAIT = 5, MAXU = 3, NATR = 20, CYCLE = 5;   // CYCLE : jours de bourse d'un cycle du compte financé FundedNext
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

  /* ATR (ramené à celui de MT5) et écart type des rendements sur 20 séances : calculés une fois par série */
  function indic(X, KA) {
    var key = 'ind' + KA; if (X[key]) return X[key];
    var T = X.c.length, H = X.h, L = X.l, C = X.c, ATR = new Float64Array(T), SD = new Float64Array(T), TR = new Float64Array(T), RT = new Float64Array(T), t, i;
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
    return (X[key] = { ATR: ATR, SD: SD });
  }

  /* un marché, séance par séance ; X : séries {o, h, l, c, fx} de longueur T ; bud : {base, add, cap} en dollars ; opts.fix : corrections {t: type} ;
     opts.t0 : premier soir du compte (aucune position avant : un compte neuf achète ce soir-là) ; opts.lite : sans historique (comptes simulés) ;
     opts.cyc : {t0, len} cycles du compte financé FundedNext : à la fin de chaque cycle (soirs t0 + len - 1, t0 + 2 len - 1, ...), FundedNext ferme
     toutes les positions (ici au cours du soir) ; aucun achat ce soir-là ; le moteur rachète le soir suivant, premier jour du cycle suivant.
     opts.cyc.midi : rachat le lendemain de la fin du cycle pendant la journée au lieu du soir (labo 4.96 : midi, entre 10 h 30 et 16 h) ;
     'auto' (simulations : au cours d'ouverture de la séance, seul prix de la journée connu dans les cours quotidiens) ou
     { t: { id: { px, S, q } } } (compte réel : rachats notés dans l'appli ; px seul ou {} : au cours du moment C[t], aperçu) */
  function market(mk, X, bud, opts) {
    var T = X.c.length, O = X.o, H = X.h, L = X.l, C = X.c, FX = X.fx, LOT = mk.lot, SP = mk.sp, SLIP = mk.slip, COMM = mk.comm, lite = !!opts.lite;
    var KA = opts.katr === false ? 1 : (opts.katr || KATR)[mk.id] || 1, MIN = opts.minMove || 0, nmove = 0, t0 = Math.max(1, opts.t0 || 1);
    var fix = opts.fix || {}, mode = opts.addMode || 'soir', freeze = mode !== 'labo', nchg = 0;   // labo : volume calculé au déclenchement ; soir : recalculé chaque soir ; pose : fixé à la pose
    var I = indic(X, KA), ATR = I.ATR, SD = I.SD, CY = opts.cyc || null;
    var cycEnd = function (t) { return CY && t >= CY.t0 && (t - CY.t0) % CY.len === CY.len - 1; };
    function lots(target, dist, used, fx) {                        // montants en dollars ; dist en points ; fx = $ par point
      var q = Math.max(floor2(target / (dist * LOT * fx)), 0.01);
      return used + q * LOT * dist * fx <= bud.cap + 1e-6 ? q : 0;
    }
    var units = [], S = NaN, ext = NaN, nxt = Infinity, nq = 0, real = 0, bank = 0, lastStop = -99, ev = [], trades = [], cur = null, eqNow = 0, elNow = 0, last = t0 - 1, t;
    var EQ = null, EL = null, US = null, SS = null, NX = null, NQ = null, EX = null;
    if (!lite) {
      EQ = new Float64Array(T); EL = new Float64Array(T); US = new Array(T); NQ = new Float64Array(T);
      SS = new Float64Array(T).fill(NaN); NX = new Float64Array(T).fill(NaN); EX = new Float64Array(T).fill(NaN);
      for (t = 0; t < t0; t++) US[t] = [];
    }
    /* compte en dollars : gains encaissés convertis une fois pour toutes (bank), positions ouvertes au cours de change du jour */
    var mark = function (p) { var Q = 0, K = 0; units.forEach(function (u) { Q += u.q * LOT; K += u.q * u.e * LOT; }); eqNow = bank + (Q * C[p] - K) * FX[p]; if (EQ) EQ[p] = eqNow; };
    var markLow = function (p) { var Q = 0, K = 0; units.forEach(function (u) { Q += u.q * LOT; K += u.q * u.e * LOT; }); elNow = bank + (Q * L[p] - K) * FX[p]; };   // au plus bas de la séance (renfort du jour compris : prudent)
    var used = function (fx) { var r = 0; units.forEach(function (u) { r += u.q * LOT * Math.max(0, u.e - S); }); return r * fx; };
    var buyCost = function (q, px, p) { real -= COMM * q * LOT * px; bank -= COMM * q * LOT * px * FX[p]; if (cur) cur.pnl -= COMM * q * LOT * px * FX[p]; };   // renfort : commission comptée dans le trade
    var setNext = function (base, sd, fx) {                         // ordre de renfort suivant (prix et volume)
      nxt = sd > 0 ? base * (1 + KK * sd) : Infinity; nq = 0;
      if (freeze && isFinite(nxt)) { nq = nxt + SLIP > S ? lots(bud.add, nxt + SLIP - S, used(fx), fx) : 0; if (!nq && mode === 'pose') nxt = Infinity; }
    };
    var closeAll = function (px, p, why) {
      var pnl = 0;
      units.forEach(function (u) { var g = u.q * LOT * (px - u.e) - COMM * u.q * LOT * px; real += g; pnl += g; });
      bank += pnl * FX[p]; cur.t1 = p; cur.px1 = px; cur.pnl += pnl * FX[p]; cur.why = why; trades.push(cur); cur = null;
      units = []; nxt = Infinity; nq = 0;
    };
    var snap = function (t) {
      if (lite) return;
      US[t] = units.map(function (u) { return { q: u.q, e: u.e, t: u.t }; });
      SS[t] = units.length ? S : NaN; NX[t] = units.length && units.length < MAXU ? nxt : NaN; NQ[t] = units.length && units.length < MAXU && isFinite(nxt) ? nq : 0; EX[t] = units.length ? ext : NaN;
    };
    function step(t) {
      var p = t, f = fix[t], mid = false;
      if (CY && CY.midi && !units.length && t > CY.t0 && (t - CY.t0) % CY.len === 0 && t - lastStop >= WAIT && ATR[t - 1] > 0 && SD[t - 1] > 0) {
        var rec = CY.midi === 'auto' ? { px: O[t] } : (CY.midi[t] || {})[mk.id];
        if (rec) {                                                   // rachat du lendemain de la fin du cycle, pendant la journée
          var pxm = rec.px > 0 ? rec.px : C[t], askm = pxm + SP + SLIP, Sm = rec.S > 0 ? rec.S : pxm - MATR * ATR[t - 1];
          var qm0 = rec.q > 0 ? rec.q : (askm > Sm ? lots(bud.base, askm - Sm, 0, FX[t]) : 0);
          if (qm0 > 0 && askm > Sm) {
            S = Sm; units = [{ q: qm0, e: askm, t: t }]; buyCost(qm0, askm, t); ext = pxm;
            cur = { t0: t, px0: askm, S0: S, q0: qm0, adds: 0, pnl: -COMM * qm0 * LOT * askm * FX[t], risk0: qm0 * LOT * (askm - S) * FX[t], midi: true };
            setNext(askm, SD[t - 1], FX[t]);
            ev.push({ t: t, type: 'open', q: qm0, px: askm, raw: pxm, S: S, midi: true, nxt: nxt, nq: nq });
            mid = CY.midi !== 'auto';                                 // compte réel : l'heure des extrêmes du jour est inconnue
          }
        }
      }
      if (units.length) {
        var hitAdd = isFinite(nxt) && units.length < MAXU && (f === 'add' || (f !== 'noadd' && !mid && H[p] + SP >= nxt));
        var hitStop = f === 'stop' || (f !== 'nostop' && (mid ? C[p] <= S : L[p] <= S));
        if (hitAdd) {
          var fill = Math.max(O[p] + SP, nxt) + SLIP, fx = FX[p], qa = 0;
          if (freeze) qa = fill > S ? nq : 0;
          else qa = fill > S ? lots(bud.add, fill - S, used(fx), fx) : 0;
          if (qa > 0) {
            units.push({ q: qa, e: fill, t: p }); buyCost(qa, fill, p); cur.adds++;
            ev.push({ t: p, type: 'add', q: qa, px: fill, n: units.length });
            setNext(fill, SD[t - 1], fx);
          } else { nxt = Infinity; nq = 0; }
        }
        if (hitStop) {
          var px = Math.min(mid ? C[p] : O[p], S) - SLIP;
          ev.push({ t: p, type: 'stop', px: px, S: S, q: units.reduce(function (a, u) { return a + u.q; }, 0) });
          closeAll(px, p, 'stop'); lastStop = t;
        }
      }
      mark(p); markLow(p);
      if (cycEnd(t)) {                                              // fin du cycle FundedNext : positions fermées, pas d'achat ce soir
        if (units.length) { ev.push({ t: t, type: 'cycle', px: C[t], q: units.reduce(function (a, u) { return a + u.q; }, 0) }); closeAll(C[t], t, 'cycle'); mark(t); }
        lastStop = -99; elNow = Math.min(elNow, eqNow); if (EL) EL[t] = elNow; snap(t); last = t;
        self.eq = eqNow; self.el = elNow; self.bank = bank; return;
      }
      // décision du soir t
      if (units.length) { ext = Math.max(ext, C[t]); var cand = ext - MATR * ATR[t]; if (cand > S + MIN * ATR[t]) { S = cand; nmove++; } }
      else if (t - lastStop >= WAIT && ATR[t] > 0 && SD[t] > 0) {
        var ask = C[t] + SP + SLIP; S = C[t] - MATR * ATR[t];
        var q0 = lots(bud.base, ask - S, 0, FX[t]);
        if (q0 > 0) {
          units = [{ q: q0, e: ask, t: t }]; buyCost(q0, ask, t); ext = C[t];
          cur = { t0: t, px0: ask, S0: S, q0: q0, adds: 0, pnl: -COMM * q0 * LOT * ask * FX[t], risk0: q0 * LOT * (ask - S) * FX[t] };
          ev.push({ t: t, type: 'open', q: q0, px: ask, S: S });
          setNext(ask, SD[t], FX[t]);
          mark(t);
        }
      }
      if (mode === 'soir' && units.length && units.length < MAXU && isFinite(nxt) && nxt <= C[t] + SP) {
        /* le cours du soir a déjà dépassé le niveau du renfort suivant (forte hausse le jour d'un renfort) : un ordre Buy Stop ne peut pas
           être posé sous le cours, le renfort est acheté au marché ce soir, volume calculé sur le vrai prix (le labo l'achetait à l'ouverture suivante) */
        var askA = C[t] + SP + SLIP, qm = askA > S ? lots(bud.add, askA - S, used(FX[t]), FX[t]) : 0;
        if (qm > 0) {
          units.push({ q: qm, e: askA, t: t }); buyCost(qm, askA, t); cur.adds++;
          ev.push({ t: t, type: 'add', q: qm, px: askA, n: units.length, mkt: true });
          setNext(askA, SD[t], FX[t]); mark(t);
        } else { nxt = Infinity; nq = 0; }
      }
      if (mode === 'soir' && units.length && units.length < MAXU && isFinite(nxt)) {   // volume du renfort recalculé avec le stop de ce soir
        var nq2 = nxt + SLIP > S ? lots(bud.add, nxt + SLIP - S, used(FX[t]), FX[t]) : 0;
        if (nq2 !== nq && nq > 0 && nq2 > 0) nchg++;
        nq = nq2;                                                   // 0 : plafond de risque atteint ce soir, pas d'ordre posé (comme au labo, un renfort atteint sans volume clôt les renforts)
      }
      if (eqNow < elNow) elNow = eqNow;                              // achat du soir : écart achat-vente payé
      if (EL) EL[t] = elNow;
      snap(t); last = t;
      self.eq = eqNow; self.el = elNow; self.bank = bank;
    }
    /* fin du compte : positions fermées au cours du soir (challenge réussi) ou au plus bas (compte cramé) */
    function end(p, how) { if (units.length) closeAll(how === 'low' ? L[p] - SLIP : C[p], p, how === 'low' ? 'crame' : 'fin'); }
    function out() {
      return { nchg: nchg, nmove: nmove, id: mk.id, T: T, t0: t0, t1: last, ATR: ATR, SD: SD, EQ: EQ, EL: EL, U: US, S: SS, NXT: NX, NQ: NQ, EXT: EX, events: ev, trades: trades, open: cur, lastStop: lastStop, bud: bud };
    }
    function openPnl(p) { var g = 0; units.forEach(function (u) { g += u.q * LOT * (C[p] - u.e); }); return cur ? cur.pnl + g * FX[p] : 0; }   // trade en cours, au cours du soir p
    var self = { t0: t0, step: step, end: end, out: out, openPnl: openPnl, eq: 0, el: 0, bank: 0 };
    return self;
  }
  function runMarket(mk, X, bud, opts) {
    var m = market(mk, X, bud, opts), t1 = opts.t1 === undefined ? X.c.length - 1 : Math.min(opts.t1, X.c.length - 1);
    for (var t = m.t0; t <= t1; t++) m.step(t);
    return m.out();
  }

  /* séries des 4 marchés (+ séances provisoires `extra`) */
  function series(D, EXR) {
    EXR = EXR || [];
    if (!EXR.length && D._ser) return D._ser;
    var T = D.days.length + EXR.length;
    var ser = function (code) {
      var m = D.m[code], X = { o: m.o.slice(), h: m.h.slice(), l: m.l.slice(), c: m.c.slice() };
      EXR.forEach(function (r) {
        var last = X.c[X.c.length - 1], x = r && r[code];
        if (x) { X.o.push(x.o); X.h.push(Math.max(x.h, x.c, x.o)); X.l.push(Math.min(x.l, x.c, x.o)); X.c.push(x.c); }
        else { X.o.push(last); X.h.push(last); X.l.push(last); X.c.push(last); }
      });
      return X;
    };
    var eur = ser('EURUSD').c, ones = new Float64Array(T).fill(1), out = { T: T, X: {} };
    MKTS.forEach(function (mk) { var X = ser(mk.src); X.fx = mk.fx ? eur : ones; out.X[mk.id] = X; });
    if (!EXR.length) D._ser = out;
    return out;
  }
  var withLot = function (mk, lot) { return lot && lot[mk.id] > 0 ? Object.assign({}, mk, { lot: lot[mk.id] }) : mk; };   // taille de contrat réglée dans l'appli
  var budget = function (mk, ph, size) { return { base: mk.w * ph.base * size, add: mk.w * ph.add * size, cap: mk.w * ph.cap * size }; };

  /* opts : size (50000), phase ('challenge' | 'finance'), extra (séances après les cours officiels : [{SRC: {o,h,l,c}} | null]),
     fix ({ id: { t: 'stop' | 'nostop' | 'add' | 'noadd' } }), addMode ('soir' par défaut, 'labo', 'pose'), katr (false : ATR brut),
     minMove (stop remonté seulement s'il gagne au moins minMove ATR), lot ({ id: taille du contrat }),
     t0 (premier soir du compte : aucune position avant ; défaut : depuis le début des cours), t1 (dernier jour calculé),
     cycle (compte financé : positions fermées par FundedNext tous les 5 jours de bourse à partir de t0),
     midi (avec cycle : rachat du lendemain pendant la journée, 'auto' ou rachats notés, voir market) */
  function run(D, opts) {
    opts = opts || {};
    var size = opts.size || 50000, ph = PHASES[opts.phase] || PHASES.challenge, SER = series(D, opts.extra);
    var T0 = D.days.length, T = SER.T, out = { T: T, T0: T0, size: size, t0: opts.t0 || 1, mk: {} }, total = new Float64Array(T), low = new Float64Array(T);
    MKTS.forEach(function (mk0) {
      var mk = withLot(mk0, opts.lot), X = SER.X[mk.id];
      var r = runMarket(mk, X, budget(mk, ph, size), { fix: (opts.fix || {})[mk.id], addMode: opts.addMode, katr: opts.katr, minMove: opts.minMove, t0: opts.t0, t1: opts.t1,
        cyc: opts.cycle ? { t0: opts.t0 || 1, len: CYCLE, midi: opts.midi || null } : null });
      r.X = X; out.mk[mk.id] = r;
      for (var t = 0; t < T; t++) { total[t] += r.EQ[t]; low[t] += r.EL[t]; }
    });
    out.EQ = total; out.EL = low;                                   // EL : les 4 marchés à leur plus bas en même temps (prudent)
    return out;
  }

  /* Comptes FundedNext Stellar 1-Step enchaînés, chacun ouvert SANS position : le moteur est relancé à chaque compte, comme le fait
     quelqu'un qui achète un challenge (premiers ordres le soir de l'achat). Règles des pages d'aide FundedNext (juillet–sept. 2026) :
     - challenge : objectif +10 % compté sur les trades fermés -> dès que le solde du soir l'atteint, tout est fermé au cours du soir
       (au moins 2 jours) ; le compte financé s'ouvre `delay` séance(s) plus tard (1 par défaut), sans position ;
     - perte du jour 3 % depuis le solde fermé du matin (formule FundedNext : trades fermés du jour + résultat des positions ouvertes ;
       un gain latent rendu ne compte pas, une perte latente gardée la nuit compte ; o.dll 'equite' : ancienne mesure depuis la valeur
       du compte de la veille au soir) et perte maximale 6 % fixe sous le solde de départ, au plus bas du jour
       (les 4 marchés à leur plus bas en même temps) ; compte cramé -> nouveau challenge acheté le jour même, premiers ordres le soir ;
     - compte financé, o.cycle (règle 2026) : cycle de 5 jours de bourse à partir du premier trade ; à la fin du cycle, toutes les positions
       sont fermées ; en gain : 80 % retirés et solde remis au départ ; en perte : cycle prolongé ; le moteur repart le soir suivant.
       Sans o.cycle (ancienne hypothèse) : positions gardées, retrait de 80 % du gain (positions comprises) tous les `every` jours ;
     - o.fcap : risque total au stop du compte financé (règle 2026 : 3 % au plus à tout moment) ; défaut : réglage financé (4,35 %).
     Prix du challenge remboursé au 3e retrait. o : size, fee, s0 (jour d'achat), e0 (dernier jour), every, noWithdraw, cycle, fcap,
     delay, lot, addMode, minMove, katr, midi (rachat du lendemain de fin de cycle pendant la journée). Tableaux du jour s0 + 1 au jour e0. */
  function accounts(D, o) {
    var size = o.size || 50000, fee = o.fee, every = o.every || 5, s0 = o.s0, e0 = o.e0, delay = o.delay === undefined ? 1 : o.delay, SER = series(D, []), CYC = CYCLE;
    var paid = 0, fees = fee, burnt = 0, passed = 0, kept = 0, ev = [{ t: s0, type: 'achat', v: -fee }], bal = [], phase = [], cash = [], pnlA = [], lowA = [], trades = [], nacc = 0, a, M;
    var mks = MKTS.map(function (mk) { return withLot(mk, o.lot); });
    var PF = o.fcap ? Object.assign({}, PHASES.finance, { cap: o.fcap }) : PHASES.finance;
    var open = function (ph, t0) {                                  // nouveau compte : 4 marchés sans position, premier soir t0
      var P = ph === 1 ? PHASES.challenge : PF, cyc = ph === 3 && o.cycle ? { t0: t0, len: CYC, midi: o.midi ? 'auto' : null } : null;
      a = { ph: ph, eq: size, prev: size, wd: 0, days: 0, next: ph === 3 ? t0 - delay + every : 0, n: 0, k: ++nacc, t0: t0, cyc: cyc };
      M = mks.map(function (mk) { return market(mk, SER.X[mk.id], budget(mk, P, size), { t0: t0, addMode: o.addMode, minMove: o.minMove, katr: o.katr, lite: true, cyc: cyc }); });
    };
    var collect = function (endAt, how) {                           // trades du compte (ou du cycle) ; endAt : positions fermées ce jour-là
      M.forEach(function (m, j) {
        var e = m.out().t1;
        if (endAt !== null) m.end(endAt, how);
        var r = m.out();
        r.trades.forEach(function (x) { trades.push({ id: mks[j].id, t0: x.t0, t1: x.t1, adds: x.adds, pnl: x.pnl, risk: x.risk0, why: x.why, ph: a.ph, k: a.k }); });
        if (r.open) trades.push({ id: mks[j].id, t0: r.open.t0, t1: null, adds: r.open.adds, pnl: m.openPnl(e), risk: r.open.risk0, ph: a.ph, k: a.k });
      });
    };
    var pay = function (i, g) {
      a.n++; var x = 0.8 * g + (a.n === 3 ? fee : 0); paid += x;
      ev.push({ t: i, type: 'paiement', v: x, gross: g, n: a.n, refund: a.n === 3 ? fee : 0, k: a.k }); a.wd += g; a.eq -= g;
    };
    open(1, s0); M.forEach(function (m) { m.step(s0); });
    for (var i = s0 + 1; i <= e0; i++) {
      var live = i >= a.t0, eqE = 0, elE = 0, bk = 0, bal0 = size - a.wd;
      M.forEach(function (m) { bal0 += m.bank; });                 // solde fermé au début de la journée
      if (live) M.forEach(function (m) { m.step(i); eqE += m.eq; elE += m.el; bk += m.bank; });
      a.eq = size + eqE - a.wd; a.days += live ? 1 : 0;
      var low = size + elE - a.wd, lo = Math.min(0, low - (o.dll === 'equite' ? a.prev : bal0));
      if (live && (lo <= -0.03 * size || low <= 0.94 * size)) {
        burnt++; fees += fee; collect(i, 'low');
        ev.push({ t: i, type: 'crame', v: 0, bal: low, ph: a.ph, why: lo <= -0.03 * size ? 'jour' : 'max', k: a.k }); ev.push({ t: i, type: 'achat', v: -fee });
        pnlA.push(lo); lowA.push(lo);
        open(1, i); M.forEach(function (m) { m.step(i); });
        bal.push(a.eq); phase.push(1); cash.push(paid - fees); continue;
      }
      pnlA.push(a.eq - a.prev); lowA.push(lo);
      if (a.ph === 1 && a.eq >= 1.10 * size && a.days >= 2) {
        passed++; collect(i, 'close'); ev.push({ t: i, type: 'reussite', v: 0, bal: a.eq, days: a.days, k: a.k });
        open(3, i + delay);
      } else if (a.cyc && live && (i - a.cyc.t0) % CYC === CYC - 1) {   // fin du cycle : positions fermées par FundedNext (dans le marché)
        var g = a.eq - size;
        if (g > 0 && !o.noWithdraw) pay(i, g);
        else if (g > 0) { a.wd += g; a.eq -= g; kept += 0.8 * g; }   // gain du cycle mis de côté, retiré à la fin
        ev.push({ t: i, type: 'cycle', v: 0, g: g, k: a.k });
      } else if (a.ph === 3 && !o.cycle && !o.noWithdraw && i >= a.next) {
        a.next = i + every;
        if (a.eq - size > 0) pay(i, a.eq - size);
      }
      a.prev = a.eq;
      bal.push(a.eq); phase.push(a.ph); cash.push(paid - fees);
    }
    collect(null);
    var rest = kept + (a.ph === 3 ? Math.max(0, a.eq - size) * 0.8 + (a.eq > size && a.n === 2 ? fee : 0) : 0);   // tout retiré au dernier jour
    return { net: paid - fees, paid: paid, fees: fees, burnt: burnt, passed: passed, events: ev, account: a, bal: bal, phase: phase, cash: cash, rest: rest, pnl: pnlA, low: lowA, trades: trades };
  }

  /* Compte FundedNext Stellar 1-Step (mêmes règles que l'appli Triade et le labo) : challenge (objectif +10 %, au moins 2 jours de
     trading), puis compte financé qui repart du solde de départ ; perte du jour 3 % et perte maximale 6 % fixe sous le solde de départ,
     vérifiées au plus bas du jour ; retrait tous les `every` jours de bourse à 80 %, prix du challenge remboursé au 3e retrait ;
     compte cramé = nouveau challenge. r, rl : résultat du jour et pire moment du jour, en part du compte (compte financé) ;
     ch : {r, rl} du réglage challenge ; noWithdraw : rien retiré avant la fin. */
  function onestep(r, rl, s0, e0, size, fee, noWithdraw, ch, every) {
    every = every || 5;
    var paid = 0, fees = fee, burnt = 0, passed = 0, ev = [{ t: s0, type: 'achat', v: -fee }], bal = [], phase = [], cash = [];
    var fresh = function () { return { ph: 1, eq: size, days: 0, next: 0, n: 0 }; }, a = fresh();
    for (var i = s0 + 1; i <= e0; i++) {
      var rr = a.ph === 1 && ch ? ch.r : r, rrl = a.ph === 1 && ch ? ch.rl : rl, pnl = size * rr[i], lo = size * rrl[i];
      a.days++;
      if (lo <= -0.03 * size || a.eq + lo <= 0.94 * size) {
        burnt++; fees += fee;
        ev.push({ t: i, type: 'crame', v: 0, bal: a.eq + lo, ph: a.ph, why: lo <= -0.03 * size ? 'jour' : 'max' }); ev.push({ t: i, type: 'achat', v: -fee });
        a = fresh(); bal.push(a.eq); phase.push(1); cash.push(paid - fees); continue;
      }
      a.eq += pnl;
      if (a.ph === 1 && a.eq >= 1.10 * size && a.days >= 2) {
        passed++; ev.push({ t: i, type: 'reussite', v: 0, bal: a.eq, days: a.days });
        a = { ph: 3, eq: size, days: 0, next: i + every, n: 0 };
      } else if (a.ph === 3 && !noWithdraw && i >= a.next) {
        a.next = i + every;
        var g = a.eq - size;
        if (g > 0) { a.n++; var x = 0.8 * g + (a.n === 3 ? fee : 0); paid += x; ev.push({ t: i, type: 'paiement', v: x, gross: g, n: a.n, refund: a.n === 3 ? fee : 0 }); a.eq -= g; }
      }
      bal.push(a.eq); phase.push(a.ph); cash.push(paid - fees);
    }
    var rest = a.ph === 3 ? Math.max(0, a.eq - size) * 0.8 + (a.eq > size && a.n === 2 ? fee : 0) : 0;   // tout retiré au dernier jour
    return { net: paid - fees, paid: paid, fees: fees, burnt: burnt, passed: passed, events: ev, account: a, bal: bal, phase: phase, cash: cash, rest: rest };
  }

  var api = { KATR: KATR, SRC: SRC, MKTS: MKTS, PHASES: PHASES, MATR: MATR, KK: KK, WAIT: WAIT, MAXU: MAXU, CYCLE: CYCLE, decode: decode, series: series, market: market, run: run, runMarket: runMarket, onestep: onestep, accounts: accounts };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ParachuteEngine = api;
})(this);
