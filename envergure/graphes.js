/* Envergure · graphiques en SVG, à la largeur de leur carte, avec une bulle au survol ou au toucher.
   Courbes (une seule échelle), barres (gains vers le haut, pertes vers le bas), calendrier mois par mois. window.EnvGraphes */
(function (root) {
  'use strict';
  var U = root.EnvSocle, nf = U.nf, esc = U.esc, MOIS = U.MOIS, DAY = U.DAY, yearOf = U.yearOf;
  var kfmt = function (v) {
    var a = Math.abs(v), s = v < 0 ? '−' : '';
    if (a >= 1e6) return s + nf(a / 1e6, a >= 1e7 ? 0 : 1) + ' M$';
    if (a >= 1000) return s + nf(a / 1000, Math.abs(a % 1000) < 1e-6 ? 0 : 1) + ' k$';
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
  if (root.addEventListener) root.addEventListener('resize', function () {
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
    if (n < 2) return '';
    if (xd[n - 1] - xd[0] > 800) {
      for (i = 1; i < n; i++) if (yearOf(xd[i]) !== yearOf(xd[i - 1])) { pos.push(i); lab.push(yearOf(xd[i])); }
      var k = 1; while (pos.length / k * 44 > W - 80) k++;
      pos.forEach(function (p, j) { if (lab[j] % k === 0) out += '<text x="' + X(p).toFixed(1) + '" y="' + y + '" text-anchor="middle">' + lab[j] + '</text>'; });
    } else if (xd[n - 1] - xd[0] > 40) {
      for (i = 1; i < n; i++) { var a = new Date(xd[i] * DAY), b = new Date(xd[i - 1] * DAY); if (a.getUTCMonth() !== b.getUTCMonth()) { pos.push(i); lab.push(a.getUTCMonth() + 12 * a.getUTCFullYear()); } }
      var mm = [1, 2, 3, 6, 12].filter(function (q) { return pos.length / q * 58 <= W - 80; })[0] || 12;
      pos.forEach(function (p, j) { var mo = lab[j] % 12; if (mo % mm === 0) out += '<text x="' + X(p).toFixed(1) + '" y="' + y + '" text-anchor="middle">' + MOIS[mo] + (mo === 0 ? ' ' + Math.floor(lab[j] / 12) : '') + '</text>'; });
    } else {
      var every = Math.max(1, Math.ceil(n * 56 / (W - 60)));
      for (i = 0; i < n; i += every) out += '<text x="' + X(i).toFixed(1) + '" y="' + y + '" text-anchor="middle">' + U.shortDay(xd[i]) + '</text>';
    }
    return out;
  }
  /* courbes : o = { x: jours, ys: [{ v, col, w, area, dash }], h, zero, hl: [{ v, col }], bands: [{ a, b, fill }], marks: [{ i, v, col }], tip(i), yfmt, label } */
  function lineChart(el, o) {
    var W = Math.max(260, Math.round(el.clientWidth)), H = o.h || 220, pl0 = o.pl || 52, pr = 10, pt = 8, pb = 24, n = o.x.length, lo = Infinity, hi = -Infinity;
    o.ys.forEach(function (s) { for (var i = 0; i < n; i++) { var v = s.v[i]; if (v === v) { if (v < lo) lo = v; if (v > hi) hi = v; } } });
    (o.hl || []).forEach(function (h) { lo = Math.min(lo, h.v); hi = Math.max(hi, h.v); });
    (o.marks || []).forEach(function (m) { lo = Math.min(lo, m.v); hi = Math.max(hi, m.v); });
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
      if (n === 1) g += '<circle cx="' + X(0).toFixed(1) + '" cy="' + Y(s.v[0]).toFixed(1) + '" r="4" style="fill:' + s.col + '"/>';
    });
    (o.marks || []).forEach(function (mk) { g += '<circle cx="' + X(mk.i).toFixed(1) + '" cy="' + Y(mk.v).toFixed(1) + '" r="' + (mk.r || 4.5) + '" style="fill:' + mk.col + ';stroke:var(--card)" stroke-width="2"/>'; });
    var dots = o.ys.map(function (s) { return '<circle class="hd" r="4.5" cx="0" cy="0" style="fill:' + s.col + ';stroke:var(--card);display:none" stroke-width="2"/>'; }).join('');
    el.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.label || '') + '">' + g + '<line class="xh" x1="0" x2="0" y1="' + pt + '" y2="' + (pt + ih) + '" style="display:none"/>' + dots +
      '<rect x="' + pl0 + '" y="0" width="' + iw + '" height="' + H + '" fill="transparent"/></svg><div class="tip"></div>';
    if (!o.tip) return;
    hover(el, W, H, function (px) { if (px < pl0 - 6) return null; return Math.max(0, Math.min(n - 1, Math.round((px - pl0) / iw * (n - 1)))); }, function (i, svg) {
      var x = X(i).toFixed(1), xh = svg.querySelector('.xh'); xh.setAttribute('x1', x); xh.setAttribute('x2', x); xh.style.display = '';
      svg.querySelectorAll('.hd').forEach(function (c, k) { var v = o.ys[k].v[i]; c.setAttribute('cx', x); c.setAttribute('cy', v === v ? Y(v).toFixed(1) : 0); c.style.display = v === v ? '' : 'none'; });
      return { x: X(i), html: o.tip(i) };
    }, function (svg) { svg.querySelector('.xh').style.display = 'none'; svg.querySelectorAll('.hd').forEach(function (c) { c.style.display = 'none'; }); });
  }
  /* barres : o = { labels, series: [{ col (texte ou fonction(i)), v }], tot, h, tip(i), yfmt, xlab(i), lw } ; gains vers le haut, pertes vers le bas */
  function barChart(el, o) {
    var W = Math.max(260, Math.round(el.clientWidth)), H = o.h || 240, pl0 = o.pl || 52, pr = 6, pt = 8, pb = 24, n = o.labels.length, lo = 0, hi = 0, i;
    for (i = 0; i < n; i++) { var p = 0, q = 0; o.series.forEach(function (s) { var v = s.v[i] || 0; if (v > 0) p += v; else q += v; }); hi = Math.max(hi, p, o.tot ? o.tot[i] : 0); lo = Math.min(lo, q, o.tot ? o.tot[i] : 0); }
    var tk = niceTicks(lo, hi, H >= 200 ? 4 : 3); lo = tk[0]; hi = tk[tk.length - 1];
    var iw = W - pl0 - pr, ih = H - pt - pb, band = iw / Math.max(1, n), bw = Math.max(2, Math.min(34, band * (n > 30 ? 0.86 : 0.62)));
    var X = function (k) { return pl0 + band * (k + 0.5); }, Y = function (v) { return pt + (hi - v) / (hi - lo) * ih; }, g = '';
    tk.forEach(function (v) { var y = Y(v).toFixed(1); g += '<line class="gl' + (v === 0 ? ' z' : '') + '" x1="' + pl0 + '" x2="' + (W - pr) + '" y1="' + y + '" y2="' + y + '"/><text x="' + (pl0 - 8) + '" y="' + y + '" dy=".32em" text-anchor="end">' + (o.yfmt || kfmt)(v) + '</text>'; });
    var every = Math.max(1, Math.ceil(n * (o.lw || 34) / iw));
    for (i = 0; i < n; i++) {
      var up = 0, dn0 = 0, b = '<g class="bc" data-i="' + i + '">';
      o.series.forEach(function (s) {
        var v = s.v[i] || 0, col = typeof s.col === 'function' ? s.col(i) : s.col; if (!v) return;
        var y0 = v > 0 ? Y(up + v) : Y(dn0), hh = Math.abs(Y(0) - Y(Math.abs(v)));
        if (v > 0) up += v; else dn0 += v;
        b += '<rect x="' + (X(i) - bw / 2).toFixed(1) + '" y="' + y0.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(0.8, hh).toFixed(1) + '" rx="' + (bw > 10 ? 3 : 0.8) + '" style="fill:' + col + ';stroke:var(--card)" stroke-width="' + (n > 30 ? 0 : 1.5) + '"/>';
      });
      if (o.tot) b += '<circle cx="' + X(i).toFixed(1) + '" cy="' + Y(o.tot[i]).toFixed(1) + '" r="4" style="fill:var(--ink);stroke:var(--card)" stroke-width="2"/>';
      g += b + '</g>';
      if (i % every === 0) g += '<text x="' + X(i).toFixed(1) + '" y="' + (H - 5) + '" text-anchor="middle">' + (o.xlab ? o.xlab(i) : o.labels[i]) + '</text>';
    }
    el.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.label || '') + '">' + g + '<rect x="' + pl0 + '" y="0" width="' + iw + '" height="' + H + '" fill="transparent"/></svg><div class="tip"></div>';
    if (!o.tip) return;
    hover(el, W, H, function (px) { var k = Math.floor((px - pl0) / band); return k >= 0 && k < n ? k : null; }, function (k, svg) {
      svg.querySelectorAll('.bc').forEach(function (gg) { gg.classList.toggle('dim', +gg.dataset.i !== k); });
      return { x: X(k), html: o.tip(k) };
    }, function (svg) { svg.querySelectorAll('.bc').forEach(function (gg) { gg.classList.remove('dim'); }); });
  }
  /* calendrier mois par mois : o = { rows: [années], val(r, c), max, tip(r, c) } ; couleur divergente gain / perte */
  var divCol = function (v, max) { var f = Math.min(1, Math.abs(v) / (max || 1)); return 'color-mix(in srgb,' + (v >= 0 ? 'var(--div-pos)' : 'var(--div-neg)') + ' ' + Math.round(14 + 86 * Math.sqrt(f)) + '%,var(--div-mid))'; };
  function heatChart(el, o) {
    var W = Math.max(260, Math.round(el.clientWidth)), pl0 = 42, pt = 18, cw = (W - pl0) / 12, ch = Math.max(18, Math.min(26, cw * 0.56)), nr = o.rows.length, H = pt + nr * ch + 2, g = '';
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

  root.EnvGraphes = { kfmt: kfmt, plot: plot, lineChart: lineChart, barChart: barChart, heatChart: heatChart, tipRow: tipRow, legend: legend };
})(this);
