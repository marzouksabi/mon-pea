/* Ordres du soir de Triade pour la notification (même calcul que l'appli : moteur, cours du moment, lots du compte).
   Compte : TRIADE_SIZE (50000), TRIADE_PHASE (challenge | finance), TRIADE_VOL (0.08, 12e lot), TRIADE_STEP (0.01), tailles de contrat FundedNext par défaut.
   Sortie : JSON { ok, titre, lignes[], n, revision } sur la sortie standard.  usage : node scripts/triade_soir.js */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const E = require(path.join(ROOT, 'triade', 'engine.js'));
const SRC = fs.readFileSync(path.join(ROOT, 'triade', 'app.js'), 'utf8');
const MK = Function('return ' + SRC.slice(SRC.indexOf('var MK = {') + 9, SRC.indexOf('};', SRC.indexOf('var MK = {')) + 1))();
const ORDER = Function('return ' + /var ORDER = (\[[^\]]+\])/.exec(SRC)[1])();
const num = (re) => +re.exec(SRC)[1];
const TRIM = num(/TRIM = ([0-9.]+)/), COST = num(/COST = ([0-9.]+)/), BUDGET = num(/BUDGET = ([0-9.]+)/), CAP = num(/CAP = ([0-9.]+)/), CH_VOL = num(/CH_VOL = ([0-9.]+)/);
const SIZE = +(process.env.TRIADE_SIZE || 50000), PHASE = process.env.TRIADE_PHASE || 'challenge', STEP = +(process.env.TRIADE_STEP || 0.01);
const VOL = PHASE === 'challenge' ? CH_VOL : +(process.env.TRIADE_VOL || 0.08);
const CT = {}; ORDER.forEach(c => { CT[c] = MK[c].f === 'idx' ? 10 : MK[c].f === 'fx' ? 100000 : c === 'XAUUSD' ? 100 : 5000; });
const CODES = E.CODES, NI = CODES.length, IX = {}; CODES.forEach((c, j) => { IX[c] = j; });
const sgn = v => v > 0 ? 1 : v < 0 ? -1 : 0, roundStep = v => Math.round(v / STEP + 1e-9) * STEP;
const nf = (v, d) => v.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d }).replace(/ /g, ' ');
const pxf = (code, v) => { const m = MK[code]; return m.f === 'idx' ? nf(v, v < 1000 ? 2 : 1) : nf(v, m.d); };
const lotTxt = v => nf(Math.abs(v), STEP < 0.1 ? 2 : 1);
const DAY = 864e5, nyDate = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const dn = s => Math.floor(Date.parse(s + 'T00:00:00Z') / DAY);

async function main() {
  const files = ['triade-histo.json', 'triade.json'].map(f => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8')));
  const D = E.decode(files), last = D.days[D.days.length - 1], today = dn(nyDate());
  // cours du moment (TradingView, comme l'appli)
  const tickers = ['FX_IDC:USDHKD']; ORDER.forEach(c => { tickers.push(MK[c].tv); if (MK[c].spot) tickers.push(MK[c].spot); });
  const r = await fetch('https://scanner.tradingview.com/global/scan', { method: 'POST', body: JSON.stringify({ symbols: { tickers }, columns: ['close', 'open', 'high', 'low', 'close[1]', 'close[2]'] }) });
  const q = {}; ((await r.json()).data || []).forEach(x => { const d = x.d; if (d && d[0] > 0) q[x.s] = { c: d[0], o: d[1], h: d[2], l: d[3], c1: d[4], c2: d[5] }; });
  // séance du moment (copie de liveRow de l'appli)
  const row = {}; let ok = 0; const L = D.days.length - 1;
  const near = (a, b) => a > 0 && b > 0 && Math.abs(a / b - 1) < 0.0005;
  ORDER.forEach(code => {
    const m = MK[code], x = q[m.tv], Lc = D.m[code].c[L]; if (!x) return;
    if (m.f === 'idx') { if (near(x.c1, Lc) || (!near(x.c, Lc) && !near(x.c1, Lc) && Math.abs(x.c / Lc - 1) < 0.12 && !near(x.c2, x.c))) { row[code] = { o: x.o, h: x.h, l: x.l, c: x.c }; ok++; } }
    else if (m.f === 'fx') { if (Math.abs(x.c / Lc - 1) < 0.1) { row[code] = { o: x.o, h: x.h, l: x.l, c: x.c }; ok++; } }
    else if (x.c1 > 0 && Math.abs(x.c / x.c1 - 1) < 0.15) { const k = Lc / x.c1; row[code] = { o: x.o * k, h: x.h * k, l: x.l * k, c: x.c * k }; ok++; }
  });
  const official = last >= today;                                     // cours officiels de ce soir déjà publiés : ordres calculés dessus
  if (!official && ok < 12) return { ok: false, titre: 'Triade', lignes: ['Cours du moment indisponibles : ouvre l\'appli vers 21 h 40 pour les ordres.'], n: -1 };
  // séances manquantes jusqu'à aujourd'hui (jours ouvrés ; la dernière reçoit les cours du moment)
  const pend = []; for (let d = last + 1; d <= today; d++) { const w = new Date(d * DAY).getUTCDay(); if (w > 0 && w < 6) pend.push(d); }
  const opts = { target: VOL, band: true, cost: COST, budget: BUDGET, cap: CAP, riskFrom: 'entry' };
  if (!official) opts.extra = pend.map((d, i) => i === pend.length - 1 ? row : null);
  const run = E.run(D, opts);
  const hkd = (q['FX_IDC:USDHKD'] && q['FX_IDC:USDHKD'].c) || 7.8;
  const vpl = (code, t) => { const c = run.C[IX[code]][t], ct = CT[code], m = MK[code]; if (m.f === 'fx') return m.base ? ct : ct * c; if (m.f === 'met') return ct * c;
    const fx = { USD: 1, EUR: run.C[IX.EURUSD][t], GBP: run.C[IX.GBPUSD][t], AUD: run.C[IX.AUDUSD][t], JPY: 1 / run.C[IX.USDJPY][t], HKD: 1 / hkd }[m.cur]; return ct * c * fx; };
  const lastReset = (j, t) => { let x = t; while (x > 0 && !run.RESET[j][x]) x--; return x; };
  const riskUnit = (j, t) => { const h = run.HELD[j][t], e = run.ENTRY[j][t], rf = run.REF[j][t], d = run.DIST[j][t]; if (!h || e !== e) return 0; const sl = h > 0 ? rf * (1 - d) : rf * (1 + d); return Math.max(0, (h > 0 ? e - sl : sl - e) / e); };
  const cache = {};
  const lotsAt = t => {                                                // copie de lotsAt de l'appli
    if (cache[t]) return cache[t];
    const out = [];
    for (let j = 0; j < NI; j++) { const h = run.HELD[j][t]; if (!h || t < 1) { out.push(0); continue; }
      if (run.RESET[j][t]) out.push(sgn(h) * roundStep(Math.abs(h) * SIZE / vpl(CODES[j], t))); else out.push(lotsAt(lastReset(j, t))[j]); }
    const risk = () => { let s = 0; for (let k = 0; k < NI; k++) if (out[k]) s += Math.abs(out[k]) * vpl(CODES[k], lastReset(k, t)) / SIZE * riskUnit(k, t); return s; };
    let guard = 0, r0 = risk();
    while (r0 > TRIM && guard++ < 300) { let best = -1, bv = 0;
      for (let j = 0; j < NI; j++) if (out[j] && run.RESET[j][t]) { const v = Math.abs(out[j]) * vpl(CODES[j], t) * riskUnit(j, t); if (v > bv) { bv = v; best = j; } }
      if (best < 0) break; out[best] = sgn(out[best]) * Math.max(0, roundStep(Math.abs(out[best]) - STEP)); r0 = risk(); }
    return (cache[t] = out);
  };
  const t = run.T - 1, prev = lotsAt(t - 1), cur = lotsAt(t), hit = {};
  run.events.forEach(e => { if (e.t === t && e.type === 'stop') hit[e.j] = 1; });
  const stop = (j) => { const h = run.HELD[j][t], m = MK[CODES[j]]; let v = h > 0 ? run.REF[j][t] * (1 - run.DIST[j][t]) : run.REF[j][t] * (1 + run.DIST[j][t]);
    if (m.f === 'met' && q[m.spot] && q[m.tv]) v = v * q[m.spot].c / q[m.tv].c; return pxf(CODES[j], v); };
  const lines = [], rank = { close: 0, cut: 1, flip: 2, open: 3, add: 4, stop: 5 }, list = [];
  ORDER.forEach(code => {
    const j = IX[code], b = hit[j] ? 0 : prev[j], a = cur[j];
    if (a === b) { if (a && run.RESET[j][t]) list.push({ type: 'stop', code, j, a, b }); return; }
    list.push({ type: !b ? 'open' : !a ? 'close' : sgn(a) !== sgn(b) ? 'flip' : Math.abs(a) > Math.abs(b) ? 'add' : 'cut', code, j, a, b });
  });
  list.sort((x, y) => rank[x.type] - rank[y.type] || ORDER.indexOf(x.code) - ORDER.indexOf(y.code));
  const moves = list.filter(o => o.type === 'stop'), sigs = list.filter(o => o.type !== 'stop');
  const items = [];
  sigs.forEach(o => {
    const d = roundStep(Math.abs(Math.abs(o.a) - Math.abs(o.b))), sl = o.a ? ' · S/L ' + stop(o.j) : '', n0 = lines.length;
    if (o.type === 'open') lines.push((o.a > 0 ? 'Acheter ' : 'Vendre ') + lotTxt(o.a) + ' ' + o.code + sl);
    else if (o.type === 'close') lines.push('Fermer ' + o.code + ' (' + lotTxt(o.b) + ' lot)');
    else if (o.type === 'flip') lines.push('Retourner ' + o.code + ' : fermer ' + lotTxt(o.b) + ', puis ' + (o.a > 0 ? 'acheter ' : 'vendre ') + lotTxt(o.a) + sl);
    else if (o.type === 'add') lines.push((o.a > 0 ? 'Acheter ' : 'Vendre ') + lotTxt(d) + ' ' + o.code + ' de plus (→ ' + lotTxt(o.a) + ')' + sl);
    else lines.push('Alléger ' + o.code + ' de ' + lotTxt(d) + ' (reste ' + lotTxt(o.a) + ')' + sl);
    items.push({ code: o.code, key: o.type + ' ' + lotTxt(o.b) + '>' + lotTxt(o.a), ligne: lines[n0] });
  });
  moves.forEach(o => items.push({ code: o.code, key: 'stop ' + lotTxt(o.a), ligne: 'Stop ' + o.code + ' → ' + stop(o.j) }));
  if (moves.length) lines.push(moves.length > 3 ? moves.length + ' stops à déplacer (' + moves.map(o => o.code).join(', ') + ')' : moves.map(o => 'Stop ' + o.code + ' → ' + stop(o.j)).join(' ; '));
  const rev = run.isRevision(t), n = list.length;
  return { ok: true, n, revision: rev, officiel: official, items, ordres: sigs.length, stops: moves.length, titre: n ? 'Triade · ' + (sigs.length ? sigs.length + ' ordre' + (sigs.length > 1 ? 's' : '') : '') + (sigs.length && moves.length ? ' + ' : '') + (moves.length ? moves.length + ' stop' + (moves.length > 1 ? 's' : '') : '') : 'Triade · aucun ordre',
    lignes: n ? lines.concat(['Au cours du moment (différé de 10 à 15 min) : vérifie dans l\'appli juste avant la clôture.']) : ['Rien à faire ce soir : les positions restent en place.'] };
}
main().then(o => process.stdout.write(JSON.stringify(o))).catch(e => { process.stdout.write(JSON.stringify({ ok: false, titre: 'Triade', lignes: ['Ordres non calculés (' + String(e.message || e).slice(0, 80) + ') : ouvre l\'appli.'], n: -1 })); });
