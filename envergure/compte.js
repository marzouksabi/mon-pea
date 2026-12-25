/* Envergure : Triade grand format sur un compte FundedNext (règles 2026).
   Copie fidèle de la simulation du labo (recherche-trading/atelier/triade_comptes.js : Book, day, decide, closeAll, sim ;
   LISEZMOI 5.00 à 5.04), vérifiée par recherche-trading/atelier/envergure_verif.js : écart nul avec le labo sur les mêmes cours.
   Réglages retenus au labo (5.04 ; 1-Step revu en 5.05 le 25 déc. 2026 avec les barres MT5 corrigées, comme la contre-épreuve
   1995–2008) : objectif de volatilité 15 % en challenge (1-Step et 2-Step), 10 % en compte financé ; budget 2,85 % et plafond 2,9 % de risque aux stops inchangés (positions plus grosses, stops plus serrés).
   Deux usages : play(..., { chain: true }) enchaîne challenge, compte financé, comptes perdus et retraits comme le labo (Bilan, Simuler) ;
   play(..., { chain: false }) suit un seul compte, celui de l'utilisateur, sans changer d'étape (Ce soir, Positions).
   Navigateur : window.EnvergureCompte ; Node : module.exports. */
(function (root) {
  'use strict';
  var BUDGET = 0.0285, CAP = 0.029;
  /* frais par marché (écart de cotation moyen relevé sur les barres FundedNext, labo : triade_reel_barres.json), en fraction du montant échangé */
  var COSTS = {
    EURUSD: 0.00007766427466893364, GBPUSD: 0.00007915934436578608, USDJPY: 0.00009129379452284223, AUDUSD: 0.000184074486833281,
    USDCAD: 0.0000871235981311513, USDCHF: 0.00014474525750243387, NZDUSD: 0.00017669817037545694, XAUUSD: 0.00010534957443005467,
    XAGUSD: 0.000691896905704933, SPX500: 0.00007385279077295543, NDX100: 0.00004454766365405108, US30: 0.00002954288043243391,
    GER30: 0.0000879010537779148, UK100: 0.00012928758759610072, FRA40: 0.0001333604282468419, AUS200: 0.00025294843789726534,
    HK50: 0.0001816922976059913, JP225: 0.0001665755484179594
  };
  /* règles FundedNext Stellar (pages d'aide, juillet–décembre 2026) ; prix publics de novembre 2026, sans l'option Swap-Free (+10 %) */
  var FORMATS = {
    '1S': { key: '1S', name: 'Stellar 1-Step', stages: ['ch', 'f'], tgt: { ch: 0.10 }, dl: 0.03, ml: 0.06, vol: { ch: 0.15, f: 0.10 },
      minDays: 2, minTd: 0, cyc: [5, 5], refundAt: 3,
      price: { 25000: 219.99, 50000: 329.99, 100000: 569.99, 200000: 1099.99 } },
    '2S': { key: '2S', name: 'Stellar 2-Step', stages: ['p1', 'p2', 'f'], tgt: { p1: 0.08, p2: 0.05 }, dl: 0.05, ml: 0.10, vol: { ch: 0.15, f: 0.10 },
      minDays: 0, minTd: 5, cyc: [15, 10], refundAt: 1,
      price: { 25000: 199.99, 50000: 299.99, 100000: 549.99, 200000: 1099.99 } }
  };
  var OLD = { ch: 0.10, f: 0.06 };                                      // Triade actuelle (appli pea-app/triade), pour comparaison

  var sign = function (x) { return x > 0 ? 1 : x < 0 ? -1 : 0; };
  function newEntry(h0, e0, h1, px) {                                   // prix moyen d'entrée après passage de h0 à h1
    if (!h1) return NaN;
    if (!h0 || sign(h0) !== sign(h1) || e0 !== e0) return px;
    if (Math.abs(h1) > Math.abs(h0)) return (Math.abs(h0) * e0 + (Math.abs(h1) - Math.abs(h0)) * px) / Math.abs(h1);
    return e0;
  }
  function riskOf(h, e, rf, d) {                                        // perte si le stop est touché, depuis le prix d'entrée (fraction du compte)
    if (!h || e !== e) return 0;
    var sl = h > 0 ? rf * (1 - d) : rf * (1 + d);
    return Math.max(0, Math.abs(h) * (h > 0 ? (e - sl) : (sl - e)) / e);
  }
  function Book(NI) {
    return { held: new Float64Array(NI), ref: new Float64Array(NI).fill(NaN), dist: new Float64Array(NI), stopped: new Uint8Array(NI),
      last: new Float64Array(NI), scl: new Float64Array(NI).fill(1), entry: new Float64Array(NI).fill(NaN), flo: new Float64Array(NI) };
  }
  var floTot = function (bk) { var s = 0; for (var j = 0; j < bk.flo.length; j++) s += bk.flo[j]; return s; };

  /* journée t (positions prises le soir t-1), en fraction du compte : [résultat, plus bas, activité] ; X : cours, frais, arrondi des lots,
     corrections ({ t: { j: 'stop' | 'nostop' } }), hit (sortie au stop du jour par marché, rempli ici) */
  function day(bk, t, X) {
    var NI = bk.held.length, pnl = 0, low = 0, act = false, fx = X.fix ? X.fix[t] : null;
    for (var j = 0; j < NI; j++) {
      var p = bk.held[j]; if (!p) continue;
      var pc = X.C[j][t - 1], f = X.lotf ? X.lotf(p, j, t - 1, X.rec) : 1;
      if (bk.ref[j] === bk.ref[j]) {
        var stp = p > 0 ? bk.ref[j] * (1 - bk.dist[j]) : bk.ref[j] * (1 + bk.dist[j]);
        var hit = p > 0 ? X.L[j][t] <= stp : X.H[j][t] >= stp, fj = fx ? fx[j] : null;
        if (fj === 'stop') hit = true; else if (fj === 'nostop') hit = false;
        if (hit) {
          var px = p > 0 ? Math.min(X.O[j][t], stp) : Math.max(X.O[j][t], stp);
          var v = (p * (px / pc - 1) - Math.abs(p) * X.cost[j]) * f;
          pnl += v; low += v; bk.held[j] = 0; bk.stopped[j] = 1; bk.entry[j] = NaN; bk.flo[j] = 0; act = true;
          if (X.hit) X.hit[j] = px;
          if (X.pn) X.pn[j] = v;
          continue;
        }
      }
      var vv = p * X.RET[j][t] * f;
      pnl += vv; bk.flo[j] += vv; low += p * ((p > 0 ? X.L[j][t] : X.H[j][t]) / pc - 1) * f;
      if (X.pn) X.pn[j] = vv;
    }
    return [pnl, Math.min(low, pnl), act];
  }
  /* décisions du soir t (copie de la boucle du moteur : bande, risque depuis l'entrée, plafond) : [frais, activité] ; X.res : marchés recalés */
  function decide(bk, t, run, X) {
    var NI = bk.held.length, P = run.P, S20 = run.SIG20, C = X.C, tot = 0, j;
    for (j = 0; j < NI; j++) tot += Math.abs(P[j][t]) * S20[j][t];
    var cc = tot > 0 ? BUDGET / tot : 0;
    var before = bk.held.slice(), resetJ = [], Rnr = 0;
    for (j = 0; j < NI; j++) {
      var tg = P[j][t];
      if (tg === 0) { bk.held[j] = 0; bk.ref[j] = NaN; bk.stopped[j] = 0; continue; }
      var reset = bk.ref[j] !== bk.ref[j] || sign(tg) !== sign(bk.last[j]) || Math.abs(tg - bk.last[j]) > 0.1 * Math.abs(bk.last[j]) || (X.g0 + t) % 5 === 0;
      if (bk.stopped[j] && !reset) { bk.held[j] = 0; continue; }
      if (reset) { resetJ.push(j); continue; }
      bk.held[j] = bk.last[j] * bk.scl[j];
      bk.entry[j] = newEntry(before[j], bk.entry[j], bk.held[j], C[j][t]); Rnr += riskOf(bk.held[j], bk.entry[j], bk.ref[j], bk.dist[j]);
    }
    var ndist = {}, k;
    for (k = 0; k < resetJ.length; k++) ndist[resetJ[k]] = Math.max(cc * S20[resetJ[k]][t], 1e-4);
    var riskAt = function (f) {
      var r = Rnr;
      for (var q = 0; q < resetJ.length; q++) { var jj = resetJ[q], h = P[jj][t] * f; r += riskOf(h, newEntry(before[jj], bk.entry[jj], h, C[jj][t]), C[jj][t], ndist[jj]); }
      return r;
    };
    var sc = 1;
    if (resetJ.length && riskAt(1) > CAP) { var lo = 0, hi = 1; for (var it = 0; it < 30; it++) { var md = (lo + hi) / 2; if (riskAt(md) > CAP) hi = md; else lo = md; } sc = lo; }
    for (k = 0; k < resetJ.length; k++) {
      j = resetJ[k];
      bk.ref[j] = C[j][t]; bk.dist[j] = ndist[j]; bk.stopped[j] = 0; bk.last[j] = P[j][t]; bk.scl[j] = sc;
      bk.held[j] = P[j][t] * sc; bk.entry[j] = newEntry(before[j], bk.entry[j], bk.held[j], C[j][t]);
      if (X.res) X.res[j] = 1;
    }
    var ct = 0, act = false;
    for (j = 0; j < NI; j++) {
      if (!bk.held[j]) bk.entry[j] = NaN;
      var h0 = before[j], h1 = bk.held[j], dj = Math.abs(h1 - h0);
      if (dj > 0) { ct += dj * X.cost[j]; act = true; if (X.pc) X.pc[j] += dj * X.cost[j]; }
      if (!h1 || sign(h1) !== sign(h0)) bk.flo[j] = 0; else if (Math.abs(h1) < Math.abs(h0)) bk.flo[j] *= Math.abs(h1) / Math.abs(h0);
    }
    return [ct, act];
  }
  function closeAll(bk, X) {
    var ct = 0, NI = bk.held.length;
    for (var j = 0; j < NI; j++) { ct += Math.abs(bk.held[j]) * X.cost[j]; if (X.pc) X.pc[j] += Math.abs(bk.held[j]) * X.cost[j]; }
    var nb = Book(NI); Object.keys(nb).forEach(function (k) { bk[k] = nb[k]; });
    return ct;
  }

  /* compte(s) du soir s0 au soir e0. runs : { ch, f } (moteur à la taille du challenge, du compte financé) calculés sur les mêmes cours.
     o : fmt ('1S' | '2S'), size, fee ($ par challenge), s0, e0, chain, stage (suivi : 'ch' | 'p1' | 'p2' | 'f'),
     cyc ({ end, len } : une fin de cycle et la longueur des cycles, suivi d'un compte financé), lotf, fix, rec (détail jour par jour) */
  function play(D, runs, o) {
    var F = FORMATS[o.fmt], one = o.fmt === '1S', C0 = o.size, fee = o.fee, dl = F.dl, mll = (1 - F.ml) * C0, stage0 = F.stages[0];
    var base = runs.ch || runs.f, NI = base.P.length, s0 = o.s0, e0 = o.e0, chain = !!o.chain;
    var X = { C: base.C, O: base.O, H: base.H, L: base.L, RET: base.RET, g0: D.g0 || 0, lotf: o.lotf || null, fix: o.fix || null, hit: null, pn: null, pc: null, res: null,
      cost: (base.codes || D.codes).map(function (c) { return COSTS[c]; }) };
    var n = e0 - s0 + 1, Rv = { paid: 0, fees: fee, burnt: 0, first: null, npay: 0, passed: 0, ev: [], cash: new Float64Array(Math.max(0, n)) };
    var rec = null;                                                     // détail jour par jour (aussi passé à l'arrondi des lots : lots réels du compte suivi)
    if (o.rec) {
      var T = base.C[0].length, mk = function (Ty, v) { var a = []; for (var j = 0; j < NI; j++) a.push(v === undefined ? new Ty(T) : new Ty(T).fill(v)); return a; };
      rec = { EQ: new Float64Array(T).fill(NaN), BAL: new Float64Array(T).fill(NaN), PNL: new Float64Array(T), LOW: new Float64Array(T), DLOSS: new Float64Array(T),
        ST: new Array(T).fill(null), HELD: mk(Float64Array), REF: mk(Float64Array, NaN), DIST: mk(Float64Array), ENTRY: mk(Float64Array, NaN),
        RES: mk(Uint8Array), HIT: mk(Float64Array), PN: mk(Float64Array), PC: mk(Float64Array), CYC: new Uint8Array(T), CUM: new Float64Array(T).fill(NaN), s0: s0, e0: e0 };
      X.rec = rec;
    }
    var A, bk, cash = 0, trad = 0;                                    // trad : résultat de trading cumulé (frais compris, avant retraits)
    var ev = function (e) { Rv.ev.push(e); };
    var open = function (stage, tEntry) {
      A = { stage: stage, run: stage === 'f' ? runs.f : runs.ch, eq: C0, start: tEntry, days: 0, tdays: 0, n: 0, cyc0: tEntry,
        clen: one ? 5 : 15, refund: false, entryDay: tEntry, goal: false, limit: false };
      bk = Book(NI);
    };
    var pay = function (t, g) {
      var x = 0.8 * g, refund = false;
      if (one) { A.n++; if (A.n === F.refundAt) { x += fee; refund = true; } } else { if (!A.refund) { x += fee; refund = true; } A.refund = true; A.clen = 10; A.n++; }
      Rv.paid += x; Rv.npay++; cash += x; A.eq -= g; if (Rv.first === null) Rv.first = t;
      ev({ t: t, type: 'paiement', v: x, gross: g, n: A.n, refund: refund });
    };
    var snap = function (t) {
      if (t - s0 >= 0 && t - s0 < n) Rv.cash[t - s0] = cash;
      if (!rec) return;
      rec.EQ[t] = A.eq; rec.BAL[t] = A.eq - C0 * floTot(bk); rec.ST[t] = A.stage; rec.CUM[t] = trad;
      for (var q = 0; q < NI; q++) rec.PC[q][t] = C0 * X.pc[q];
      for (var j = 0; j < NI; j++) { rec.HELD[j][t] = bk.held[j]; rec.REF[j][t] = bk.ref[j]; rec.DIST[j][t] = bk.dist[j]; rec.ENTRY[j][t] = bk.entry[j]; }
    };
    var cycEnd = function (t) {                                         // fin de cycle du compte financé ce soir ?
      if (chain || !o.cyc) return one ? (t - A.start) % 5 === 4 : t - A.cyc0 === A.clen - 1;
      var L = o.cyc.len, d = t - o.cyc.end; return ((d % L) + L) % L === 0;
    };
    var sinceCycle = function () { return chain || !o.cyc; };
    open(chain ? stage0 : o.stage || stage0, s0);
    if (!sinceCycle() && A.stage === 'f') A.clen = o.cyc.len;
    cash = -fee; ev({ t: s0, type: 'achat', v: -fee });
    for (var t = s0; t <= e0; t++) {
      if (rec) { X.hit = new Float64Array(NI); X.pn = new Float64Array(NI); X.pc = new Float64Array(NI); X.res = new Uint8Array(NI); }
      var pnl = 0, low = 0, act = false;
      var flo0 = floTot(bk), eqPrev = A.eq;
      if (t > A.entryDay) { var r = day(bk, t, X); pnl = r[0]; low = r[1]; act = r[2]; A.days++; }
      var eqLow = eqPrev + C0 * low, bal0 = eqPrev - C0 * flo0;
      A.eq = eqPrev + C0 * pnl; trad += C0 * pnl;
      if (rec) {
        rec.PNL[t] = C0 * pnl; rec.LOW[t] = eqLow; rec.DLOSS[t] = eqLow - bal0;
        for (var j = 0; j < NI; j++) { if (X.hit[j]) { rec.HIT[j][t] = X.hit[j]; ev({ t: t, type: 'stop', j: j, px: X.hit[j], v: C0 * X.pn[j] }); } rec.PN[j][t] = C0 * X.pn[j]; }
      }
      if (t > A.entryDay && (eqLow - bal0 <= -dl * C0 || eqLow <= mll)) {
        var why = eqLow - bal0 <= -dl * C0 ? 'jour' : 'max';
        if (chain) {
          Rv.burnt++; Rv.fees += fee; cash -= fee;
          ev({ t: t, type: 'crame', why: why, stage: A.stage, bal: A.eq, low: eqLow });
          open(stage0, t); ev({ t: t, type: 'achat', v: -fee });
          if (rec) X.res = new Uint8Array(NI);
          var c1 = decide(bk, t, A.run, X); A.eq -= C0 * c1[0]; trad -= C0 * c1[0];
          if (rec) for (j = 0; j < NI; j++) rec.RES[j][t] = X.res[j];
          snap(t); continue;
        }
        if (!A.limit) { A.limit = true; ev({ t: t, type: 'limite', why: why, stage: A.stage, bal: A.eq, low: eqLow }); }
      }
      if (A.stage !== 'f') {
        var tgt = 1 + F.tgt[A.stage];
        var td = A.tdays + (act || bk.held.some(function (x) { return x; }) ? 1 : 0);   // fermer à l'objectif compte comme un jour de trade
        if (A.eq >= tgt * C0 && (one ? A.days >= F.minDays : td >= F.minTd)) {
          if (chain) {
            var c3 = closeAll(bk, X); A.eq -= C0 * c3; trad -= C0 * c3; Rv.passed++;
            var nx = A.stage === 'p1' ? 'p2' : 'f';
            ev({ t: t, type: 'reussite', stage: A.stage, next: nx, bal: A.eq, days: t - A.start });
            open(nx, t + 1); snap(t); continue;
          }
          if (!A.goal) { A.goal = true; ev({ t: t, type: 'objectif', stage: A.stage, bal: A.eq }); }
        }
      } else if (cycEnd(t)) {
        var c4 = closeAll(bk, X); A.eq -= C0 * c4; trad -= C0 * c4;
        ev({ t: t, type: 'cycle', bal: A.eq });
        if (rec) rec.CYC[t] = 1;
        if (A.eq > C0) pay(t, A.eq - C0);
        if (!one) A.cyc0 = t + 1;
        A.entryDay = t + 1;
        snap(t); continue;
      }
      if (t >= A.entryDay) { var c2 = decide(bk, t, A.run, X); A.eq -= C0 * c2[0]; trad -= C0 * c2[0]; act = act || c2[1]; if (rec) for (j = 0; j < NI; j++) rec.RES[j][t] = X.res[j]; }
      if (A.stage !== 'f' && act) A.tdays++;
      snap(t);
    }
    var rest = A.stage === 'f' ? 0.8 * Math.max(0, A.eq - C0) : 0;
    return { net: Rv.paid - Rv.fees + rest, paid: Rv.paid, fees: Rv.fees, rest: rest, first: Rv.first, burnt: Rv.burnt, npay: Rv.npay, passed: Rv.passed,
      ev: Rv.ev, cash: Rv.cash, rec: rec, account: { stage: A.stage, eq: A.eq, start: A.start, entryDay: A.entryDay, days: A.days, tdays: A.tdays,
        n: A.n, clen: A.clen, cyc0: A.cyc0, goal: A.goal, limit: A.limit, risk: (function () { var s = 0; for (var j = 0; j < NI; j++) s += riskOf(bk.held[j], bk.entry[j], bk.ref[j], bk.dist[j]); return s; })() } };
  }

  var api = { FORMATS: FORMATS, OLD: OLD, COSTS: COSTS, BUDGET: BUDGET, CAP: CAP, play: play, riskOf: riskOf, newEntry: newEntry };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.EnvergureCompte = api;
})(this);
