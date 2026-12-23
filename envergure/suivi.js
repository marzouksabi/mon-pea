/* Envergure · suivi : le compte suivi soir après soir, ses lots MT5, ses ordres, ses stops, ses trades.
   Aucun accès à la page : le même fichier sert dans le navigateur (window.EnvSuivi) et dans les tests Node
   (recherche-trading/atelier/envergure_tests.js), qui contrôlent chaque soir de 2010 à aujourd'hui.
   Moteur : engine.js (Triade) ; règles du compte : compte.js (copie vérifiée du labo). */
(function (root) {
  'use strict';

  /* o : { D (cours décodés), E (moteur), AC (compte), U (socle), ct () -> tailles des contrats par marché } */
  function make(o) {
    var D = o.D, E = o.E, AC = o.AC, U = o.U, ctOf = o.ct;
    var CODES = E.CODES, NI = CODES.length, IX = {}, MK = U.MK, ORDER = U.ORDER, sgn = U.sgn, r2 = U.r2, TRIM = U.TRIM;
    CODES.forEach(function (c, j) { IX[c] = j; });
    var OPTS = { band: true, budget: AC.BUDGET, cap: AC.CAP, riskFrom: 'entry', cost: 0.00015 };
    var zeros = function () { var a = []; for (var j = 0; j < NI; j++) a.push(0); return a; };

    /* ---------- moteur : cours officiels (gardés) ou avec la séance du moment (seul le dernier calcul est gardé) ---------- */
    var offRuns = {}, live = { key: null, runs: {} };
    function run(v, extra, key) {
      if (!extra) return offRuns[v] || (offRuns[v] = E.run(D, Object.assign({ target: v }, OPTS)));
      if (live.key !== key) live = { key: key, runs: {} };
      return live.runs[v] || (live.runs[v] = E.run(D, Object.assign({ target: v, extra: extra }, OPTS)));
    }

    /* séances sans cours officiels construites avec les cours TradingView, sur la base des derniers cours officiels.
       np : nombre de séances en attente. La dernière reçoit les cours du jour (ouverture, plus haut, plus bas, cours) ;
       si les cours officiels ont une séance de retard (np = 2), la veille reçoit la clôture de la veille de TradingView (close[1]) :
       pas de plus haut ni de plus bas, donc un stop touché dans la journée de la veille n'est vu que si la clôture le dépasse.
       Au-delà, les séances plus anciennes reprennent le dernier cours officiel (null). Renvoie null si moins de 12 marchés sont sûrs. */
    function liveRows(q, np) {
      if (!q) return null;
      np = Math.max(1, np || 1);
      var cur = {}, prev = {}, last = D.days.length - 1, ok = 0, two = np >= 2;
      var near = function (a, b) { return a > 0 && b > 0 && Math.abs(a / b - 1) < 0.0005; };
      var bar = function (x, k) { return { o: x.o * k, h: x.h * k, l: x.l * k, c: x.c * k }; }, cl = function (v) { return { o: v, h: v, l: v, c: v }; };
      ORDER.forEach(function (code) {
        var m = MK[code], x = q[m.tv], Lc = D.m[code].c[last];
        if (!x || !(x.c > 0)) return;
        if (m.f === 'idx') {
          if (!two && near(x.c1, Lc)) { cur[code] = bar(x, 1); ok++; }
          else if (two && near(x.c2, Lc)) { prev[code] = cl(x.c1); cur[code] = bar(x, 1); ok++; }
          else if (two && near(x.c1, Lc)) { cur[code] = bar(x, 1); ok++; }                  // pas de séance locale la veille (férié)
          else if (!near(x.c, Lc) && !near(x.c1, Lc) && Math.abs(x.c / Lc - 1) < 0.12 && !near(x.c2, x.c)) { cur[code] = bar(x, 1); ok++; }
        } else if (m.f === 'fx') {
          if (Math.abs(x.c / Lc - 1) < 0.1) { cur[code] = bar(x, 1); ok++; if (two && Math.abs(x.c1 / Lc - 1) < 0.1) prev[code] = cl(x.c1); }
        } else {
          var b0 = two ? x.c2 : x.c1;                                     // contrat à terme : variations appliquées au dernier cours officiel
          if (b0 > 0 && Math.abs(x.c / b0 - 1) < (two ? 0.2 : 0.15)) { var k = Lc / b0; cur[code] = bar(x, k); ok++; if (two && x.c1 > 0) prev[code] = cl(x.c1 * k); }
        }                                                                   // sinon : séance locale pas encore commencée (ou fériée) -> cours repris
      });
      if (ok < 12) return null;
      var rows = []; for (var i = 0; i < np; i++) rows.push(null);
      rows[np - 1] = cur;
      if (two && Object.keys(prev).length) rows[np - 2] = prev;
      return rows;
    }
    var liveRow = function (q) { var r = liveRows(q, 1); return r ? r[0] : null; };

    /* ---------- valeur d'un lot, arrondi des lots ---------- */
    function vpl(rn, code, t) {                                           // valeur d'un lot en dollars au cours du soir t
      var c = rn.C[IX[code]][t], ct = ctOf()[code], m = MK[code];
      if (m.f === 'fx') return m.base ? ct : ct * c;
      if (m.f === 'met') return ct * c;
      var fx = { USD: 1, EUR: rn.C[IX.EURUSD][t], GBP: rn.C[IX.GBPUSD][t], AUD: rn.C[IX.AUDUSD][t], JPY: 1 / rn.C[IX.USDJPY][t], HKD: 1 / 7.8 }[m.cur];   // HKD : parité fixe, comme le labo
      return ct * c * fx;
    }
    function lotfLab(rn, size) {                                          // convention du labo : arrondi au 0,01 lot chaque soir (statistiques du Bilan)
      var f = function (p, j, t) { var raw = Math.abs(p) * size / vpl(rn, CODES[j], t), q = r2(raw); return raw > 0 ? q / raw : 1; };
      f.lab = true;
      return f;
    }
    /* convention MT5 : lots arrondis au 0,01 le soir où la position est recalée, gardés ensuite ; risque total ramené sous 2,97 % */
    function lotfFixed(rn, size) {
      var cache = {};
      var f = function (p, j, t, R) {
        if (!R) return 1;
        var L = lotsCalc(R, rn, t, cache, size)[j];
        return L ? Math.abs(L) * vpl(rn, CODES[j], t) / (Math.abs(p) * size) : 0;
      };
      f.cache = cache; f.fixed = true;
      return f;
    }
    function lastReset(R, j, t) { var r = t; while (r > R.s0 && !R.RES[j][r]) r--; return r; }
    function riskUnit(R, j, t) {                                          // perte si le stop est touché, par unité de position (depuis l'entrée)
      var h = R.HELD[j][t], e = R.ENTRY[j][t], rf = R.REF[j][t], d = R.DIST[j][t];
      if (!h || e !== e) return 0;
      var sl = h > 0 ? rf * (1 - d) : rf * (1 + d);
      return Math.max(0, (h > 0 ? e - sl : sl - e) / e);
    }
    function lotsCalc(R, rn, t, cache, size) {
      cache.lots = cache.lots || {};
      if (cache.lots[t]) return cache.lots[t];
      var out = [], j;
      for (j = 0; j < NI; j++) {
        var h = R.HELD[j][t];
        if (!h || t < R.s0) { out.push(0); continue; }
        if (R.RES[j][t]) out.push(sgn(h) * r2(Math.abs(h) * size / vpl(rn, CODES[j], t)));
        else { var lr = lastReset(R, j, t); out.push(lr < t ? lotsCalc(R, rn, lr, cache, size)[j] : sgn(h) * r2(Math.abs(h) * size / vpl(rn, CODES[j], t))); }
      }
      var risk = function () { var s = 0; for (var q = 0; q < NI; q++) if (out[q]) s += Math.abs(out[q]) * vpl(rn, CODES[q], lastReset(R, q, t)) / size * riskUnit(R, q, t); return s; };
      var guard = 0, rk = risk();
      while (rk > TRIM && guard++ < 400) {
        var best = -1, bv = 0;
        for (j = 0; j < NI; j++) if (out[j] && R.RES[j][t]) { var v = Math.abs(out[j]) * vpl(rn, CODES[j], t) * riskUnit(R, j, t); if (v > bv) { bv = v; best = j; } }
        if (best < 0) break;
        out[best] = sgn(out[best]) * Math.max(0, r2(Math.abs(out[best]) - 0.01));
        rk = risk();
      }
      if (guard > 0) cache.ntrim = (cache.ntrim || 0) + 1;             // soirs où l'arrondi a dû être réduit (contrôle)
      cache.lots[t] = out;
      return out;
    }

    /* ---------- jours ---------- */
    var firstIdx = function (days, d) { for (var i = 0; i < days.length; i++) if (days[i] >= d) return i; return -1; };
    var lastIdx = function (days, d) { for (var i = days.length - 1; i >= 0; i--) if (days[i] <= d) return i; return -1; };
    function idxOfDay(days, d) {                                          // dernier jour de bourse <= d (au-delà des cours : jours de bourse comptés)
      var T1 = days.length - 1;
      if (d > days[T1]) { var k = 0, x = days[T1]; while (x < d) { x = U.nextTrading(x); if (x <= d) k++; } return T1 + k; }
      return Math.max(0, lastIdx(days, d));
    }
    function fixIdx(days, fix) {                                          // corrections { CODE: { 'AAAA-MM-JJ': 'stop' | 'nostop' } } -> { t: { j: ... } }
      if (!fix) return null;
      var pos = {}, out = {}, any = false;
      days.forEach(function (d, i) { pos[d] = i; });
      Object.keys(fix).forEach(function (c) { if (IX[c] === undefined) return; Object.keys(fix[c]).forEach(function (iso) { var i = pos[U.dn(iso)]; if (i !== undefined) { out[i] = out[i] || {}; out[i][IX[c]] = fix[c][iso]; any = true; } }); });
      return any ? out : null;
    }

    /* ---------- un compte rejoué du soir de départ au dernier soir ----------
       p : fmt, size, fee, set ('new' Envergure | 'old' Triade actuelle), chain (enchaîne challenge, compte financé, comptes perdus, retraits),
           stage (compte suivi sans enchaînement), startDay (jour ; null : compte neuf au dernier soir), endDay, extra + pend + key (séance du moment),
           cycEndDay + cycLen (fin de cycle indiquée), fix (corrections MT5), lots ('mt5' par défaut | 'lab') */
    function account(p) {
      var days = p.extra ? D.days.concat(p.pend) : D.days, T = days.length;
      var s0 = p.startDay == null ? -1 : firstIdx(days, p.startDay), fresh = s0 < 0;
      if (fresh) s0 = T - 1;
      var e0 = p.endDay == null ? T - 1 : Math.max(s0, lastIdx(days, p.endDay));
      var F = AC.FORMATS[p.fmt], V = p.set === 'old' ? AC.OLD : F.vol, chain = !!p.chain;
      var stage = chain ? F.stages[0] : (F.stages.indexOf(p.stage) >= 0 ? p.stage : F.stages[0]);
      var runs = chain ? { ch: run(V.ch, p.extra, p.key), f: run(V.f, p.extra, p.key) } : stage === 'f' ? { f: run(V.f, p.extra, p.key) } : { ch: run(V.ch, p.extra, p.key) };
      var base = runs.ch || runs.f;
      var lotf = p.lots === 'lab' ? lotfLab(base, p.size) : lotfFixed(base, p.size);
      var cyc = !chain && stage === 'f' && p.cycEndDay != null ? { end: idxOfDay(days, p.cycEndDay), len: p.fmt === '1S' ? 5 : (p.cycLen === 10 ? 10 : 15) } : null;
      var A = AC.play(D, runs, { fmt: p.fmt, size: p.size, fee: p.fee || 0, s0: s0, e0: e0, chain: chain, stage: stage, cyc: cyc, lotf: lotf, fix: fixIdx(days, p.fix), rec: true });
      A.run = base; A.runs = runs; A.F = F; A.t = e0; A.s0 = s0; A.fresh = fresh; A.lotf = lotf; A.size = p.size; A.fmt = p.fmt; A.days = days;
      A.chain = chain; A.stage0 = stage; A.cyc = cyc; A.fee = p.fee || 0; A.set = p.set === 'old' ? 'old' : 'new'; A.live = !!p.extra;
      return A;
    }

    /* lots MT5 du soir t (après les ordres du soir) */
    function lots(A, t) {
      if (A.lotf.fixed) return lotsCalc(A.rec, A.run, t, A.lotf.cache, A.size);
      var R = A.rec, out = [];
      for (var j = 0; j < NI; j++) { var h = R.HELD[j][t]; out.push(h && t >= R.s0 ? sgn(h) * r2(Math.abs(h) * A.size / vpl(A.run, CODES[j], t)) : 0); }
      return out;
    }
    function stopOf(R, j, t) {
      var h = R.HELD[j][t], rf = R.REF[j][t], d = R.DIST[j][t];
      if (!h || rf !== rf) return null;
      return { lvl: h > 0 ? rf * (1 - d) : rf * (1 + d), gap: rf * d, pct: d, since: lastReset(R, j, t) };
    }
    function riskAt(A, t) {                                               // perte si tous les stops sont touchés (fraction du compte), par famille
      var L = lots(A, t), R = A.rec, by = { idx: 0, fx: 0, met: 0 }, tot = 0, gross = 0, n = 0, per = zeros();
      for (var j = 0; j < NI; j++) {
        if (!L[j]) continue;
        var code = CODES[j], v = Math.abs(L[j]) * vpl(A.run, code, lastReset(R, j, t)) / A.size * riskUnit(R, j, t);
        by[MK[code].f] += v; tot += v; n++; per[j] = v; gross += Math.abs(L[j]) * vpl(A.run, code, t) / A.size;
      }
      return { tot: tot, by: by, n: n, gross: gross, per: per };
    }
    /* gain latent façon MT5 : lots ouverts au soir tPos × écart entre le prix d'entrée (moyen) et le cours du soir tPx */
    function latent(A, tPos, tPx) {
      if (tPx === undefined) tPx = tPos;
      var L = lots(A, tPos), R = A.rec, out = [], tot = 0;
      for (var j = 0; j < NI; j++) {
        var e = R.ENTRY[j][tPos], c = A.run.C[j][tPx], v = L[j] && e === e && c > 0 ? L[j] * vpl(A.run, CODES[j], tPx) * (1 - e / c) : 0;
        out.push(v); tot += v;
      }
      out.tot = tot;
      return out;
    }

    /* ---------- les ordres du soir t : lots d'hier soir (moins les stops du jour) -> lots de ce soir ---------- */
    var RANK = { close: 0, flip: 1, cut: 2, open: 3, add: 4, stop: 5 };
    function orders(A, t) {
      var R = A.rec, first = t <= R.s0, ev = A.ev.filter(function (e) { return e.t === t && e.type !== 'stop'; });
      var lost = ev.some(function (e) { return e.type === 'crame'; });   // compte perdu dans la journée : FundedNext a tout fermé
      var prev = first || lost ? zeros() : lots(A, t - 1), cur = lots(A, t), out = [], hits = [], cyc = !!R.CYC[t];
      ORDER.forEach(function (code) {
        var j = IX[code], hit = !first && R.HIT[j][t] > 0, b = hit ? 0 : prev[j], a = cur[j];
        if (hit && !lost && lots(A, t - 1)[j]) hits.push({ code: code, j: j, held: lots(A, t - 1)[j], px: R.HIT[j][t], v: R.PN[j][t] });
        if (cyc) return;                                                  // fin de cycle : FundedNext ferme tout, rien à faire
        var o = { code: code, j: j, from: b, to: a, stop: a ? stopOf(R, j, t) : null, oldStop: b && !first ? stopOf(R, j, t - 1) : null };
        if (Math.round(a * 100) === Math.round(b * 100)) { if (a && R.RES[j][t]) { o.type = 'stop'; out.push(o); } return; }
        if (!b) o.type = 'open';
        else if (!a) o.type = 'close';
        else if (sgn(a) !== sgn(b)) o.type = 'flip';
        else o.type = Math.abs(a) > Math.abs(b) ? 'add' : 'cut';
        out.push(o);
      });
      out.sort(function (x, y) { return RANK[x.type] - RANK[y.type] || ORDER.indexOf(x.code) - ORDER.indexOf(y.code); });
      var n = out.filter(function (x) { return x.type !== 'stop'; }).length;
      return { t: t, list: out, n: n, nStop: out.length - n, hits: hits, cycle: cyc, ev: ev, first: first, lost: lost };
    }

    /* ---------- les trades d'un compte : ouverture, fermeture, lots, prix, résultat, raison ---------- */
    function trades(A, i0, i1) {
      var R = A.rec, rn = A.run, size = A.size, ends = {}, out = [];
      A.ev.forEach(function (e) { if (e.type === 'crame' || e.type === 'reussite') ends[e.t] = e.type; });
      var from = Math.max(R.s0, i0 == null ? R.s0 : i0), to = Math.min(R.e0, i1 == null ? R.e0 : i1);
      for (var j = 0; j < NI; j++) {
        var cur = null;
        var open = function (h, t, pnl0) {
          var L = lots(A, t)[j];
          return { j: j, code: CODES[j], side: sgn(h), t0: t, pnl: pnl0, act: 0, lots0: Math.abs(L), lotsMax: Math.abs(L), stage: R.ST[t],
            risk: AC.riskOf(h, R.ENTRY[j][t], R.REF[j][t], R.DIST[j][t]) * size * (L ? Math.abs(L) * vpl(rn, CODES[j], t) / (Math.abs(h) * size) : 0) };
        };
        var close = function (t, why, px) {
          cur.t1 = t; cur.why = why; cur.exit = px; cur.entry = R.ENTRY[j][t - 1];
          if (cur.act > 0) out.push(cur);
          cur = null;
        };
        for (var t = from; t <= to; t++) {
          var h1 = R.HELD[j][t], pc = R.PC[j][t];
          if (cur) { cur.pnl += R.PN[j][t]; cur.act += Math.abs(R.PN[j][t]); }
          if (cur && (R.HIT[j][t] > 0 || ends[t] === 'crame')) {
            var hit = R.HIT[j][t] > 0;
            close(t, hit ? 'stop' : 'crame', hit ? R.HIT[j][t] : rn.C[j][t]);
            if (h1) cur = open(h1, t, -pc);                                 // reprise le soir même (recalage ou nouveau compte)
            continue;
          }
          if (cur && (!h1 || sgn(h1) !== cur.side)) {
            var h0 = t > from ? Math.abs(R.HELD[j][t - 1]) : 0, part = h1 ? h0 / (h0 + Math.abs(h1)) : 1;
            cur.pnl -= pc * part;
            close(t, R.CYC[t] ? 'cycle' : ends[t] === 'reussite' ? 'reussite' : h1 ? 'flip' : 'fin', rn.C[j][t]);
            if (h1) cur = open(h1, t, -pc * (1 - part));
          } else if (!cur && h1) cur = open(h1, t, -pc);
          else if (cur) { cur.pnl -= pc; var Lx = Math.abs(lots(A, t)[j]); if (Lx > cur.lotsMax) cur.lotsMax = Lx; }
        }
        if (cur) { cur.t1 = null; cur.entry = R.ENTRY[j][to]; cur.exit = rn.C[j][to]; if (cur.act > 0 || cur.lotsMax > 0) out.push(cur); }
      }
      out.sort(function (a, b) { return b.t0 - a.t0 || ORDER.indexOf(a.code) - ORDER.indexOf(b.code); });
      return out;
    }
    function tradeStats(list) {
      var cl = list.filter(function (x) { return x.t1 !== null; }), w = cl.filter(function (x) { return x.pnl > 0; }), l = cl.filter(function (x) { return x.pnl <= 0; });
      var sum = function (a) { return a.reduce(function (s, x) { return s + x.pnl; }, 0); };
      var gw = sum(w), gl = -sum(l), streak = 0, cur = 0;
      cl.slice().sort(function (a, b) { return a.t1 - b.t1 || a.j - b.j; }).forEach(function (x) { if (x.pnl <= 0) { cur++; if (cur > streak) streak = cur; } else cur = 0; });
      return { n: cl.length, open: list.length - cl.length, wins: w.length, rate: cl.length ? w.length / cl.length : 0, total: sum(cl),
        avgW: w.length ? gw / w.length : 0, avgL: l.length ? -gl / l.length : 0, pf: gl > 0 ? gw / gl : null,
        best: cl.reduce(function (m, x) { return !m || x.pnl > m.pnl ? x : m; }, null), worst: cl.reduce(function (m, x) { return !m || x.pnl < m.pnl ? x : m; }, null),
        streak: streak, dur: cl.length ? cl.reduce(function (s, x) { return s + x.t1 - x.t0; }, 0) / cl.length : 0 };
    }

    /* ---------- l'état du compte au soir t ---------- */
    function nums(A, t) {
      var R = A.rec, F = A.F, size = A.size, eq = R.EQ[t], rk = riskAt(A, t), flo = latent(A, t).tot, st = R.ST[t] || A.stage0;
      var o = { eq: eq, bal: eq - flo, flo: flo, risk: rk, floor: (1 - F.ml) * size, dl: F.dl, stage: st, room: eq - (1 - F.ml) * size };
      if (st !== 'f') { o.goal = (1 + F.tgt[st]) * size; o.prog = (eq - size) / (o.goal - size); }
      return o;
    }
    function cycleEnd(A, t) {                                             // compte financé : prochain soir de fin de cycle (>= t)
      var ac = A.account;
      if (ac.stage !== 'f') return null;
      if (A.cyc) { var L = A.cyc.len, d = ((t - A.cyc.end) % L + L) % L; return d === 0 ? t : t + L - d; }
      if (A.fmt === '1S') { var k = ((t - ac.start) % 5 + 5) % 5; return t + (4 - k + 5) % 5; }
      return Math.max(t, ac.cyc0 + ac.clen - 1);
    }
    var isRevision = function (t) { return (D.g0 + t) % 5 === 0; };
    function nextRevision(t) { var k = 1; while ((D.g0 + t + k) % 5 !== 0) k++; return t + k; }   // index du prochain soir de révision après t

    return {
      CODES: CODES, NI: NI, IX: IX, D: D, run: run, liveRow: liveRow, liveRows: liveRows, vpl: vpl, lotfLab: lotfLab, lotfFixed: lotfFixed, account: account, lots: lots,
      stopOf: stopOf, riskAt: riskAt, latent: latent, orders: orders, trades: trades, tradeStats: tradeStats, nums: nums, cycleEnd: cycleEnd,
      isRevision: isRevision, nextRevision: nextRevision, idxOfDay: idxOfDay, firstIdx: firstIdx, lastIdx: lastIdx, lastReset: lastReset, riskUnit: riskUnit
    };
  }

  var api = { make: make };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.EnvSuivi = api;
})(this);
