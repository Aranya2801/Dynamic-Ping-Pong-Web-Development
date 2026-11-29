// Tiny SVG chart helpers so the research scripts don't need any npm packages.
// Not pretty code, but the output looks fine on GitHub.

const PAL = ['#1f77b4', '#ff7f0e', '#2ca02c', '#d62728', '#9467bd', '#8c564b', '#e377c2', '#7f7f7f'];
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

function ticks(lo, hi, n = 5) {
  const step = niceStep((hi - lo) / n);
  const out = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(+v.toFixed(6));
  return out;
}

function niceStep(raw) {
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const f = raw / p;
  return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p;
}

function frame(W, H, title) {
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Helvetica, Arial, sans-serif" font-size="12">`,
    `<rect width="${W}" height="${H}" fill="#fff"/>`,
    `<text x="${W / 2}" y="22" text-anchor="middle" font-size="15" font-weight="bold">${esc(title)}</text>`,
  ];
}

function axes(out, m, W, H, xs, ys, sx, sy, xLabel, yLabel, fmtX = (v) => v, fmtY = (v) => v) {
  for (const v of ys) {
    const y = sy(v);
    out.push(`<line x1="${m.l}" x2="${W - m.r}" y1="${y}" y2="${y}" stroke="#e5e5e5"/>`);
    out.push(`<text x="${m.l - 6}" y="${y + 4}" text-anchor="end" fill="#444">${fmtY(v)}</text>`);
  }
  for (const v of xs) {
    const x = sx(v);
    out.push(`<line x1="${x}" x2="${x}" y1="${H - m.b}" y2="${H - m.b + 4}" stroke="#444"/>`);
    out.push(`<text x="${x}" y="${H - m.b + 17}" text-anchor="middle" fill="#444">${fmtX(v)}</text>`);
  }
  out.push(`<line x1="${m.l}" x2="${W - m.r}" y1="${H - m.b}" y2="${H - m.b}" stroke="#444"/>`);
  out.push(`<line x1="${m.l}" x2="${m.l}" y1="${m.t}" y2="${H - m.b}" stroke="#444"/>`);
  out.push(`<text x="${(m.l + W - m.r) / 2}" y="${H - 8}" text-anchor="middle">${esc(xLabel)}</text>`);
  out.push(`<text transform="translate(16 ${(m.t + H - m.b) / 2}) rotate(-90)" text-anchor="middle">${esc(yLabel)}</text>`);
}

function legend(out, series, x, y) {
  series.forEach((s, i) => {
    const c = s.color || PAL[i % PAL.length];
    out.push(`<line x1="${x}" x2="${x + 18}" y1="${y + i * 16}" y2="${y + i * 16}" stroke="${c}" stroke-width="2.5"${s.dash ? ' stroke-dasharray="5 4"' : ''}/>`);
    out.push(`<text x="${x + 24}" y="${y + i * 16 + 4}">${esc(s.name)}</text>`);
  });
}

export function lineChart({ title, xLabel, yLabel, series, yMin, yMax, xMin, xMax, W = 720, H = 400, hline, fmtY, legendAt = 'right' }) {
  const m = { l: 60, r: legendAt === 'right' ? 170 : 20, t: 40, b: 46 };
  const all = series.flatMap((s) => s.points);
  const x0 = xMin ?? Math.min(...all.map((p) => p[0]));
  const x1 = xMax ?? Math.max(...all.map((p) => p[0]));
  const y0 = yMin ?? Math.min(...all.map((p) => p[1]));
  const y1 = yMax ?? Math.max(...all.map((p) => p[1]));
  const sx = (v) => m.l + ((v - x0) / (x1 - x0 || 1)) * (W - m.l - m.r);
  const sy = (v) => H - m.b - ((v - y0) / (y1 - y0 || 1)) * (H - m.t - m.b);
  const out = frame(W, H, title);
  axes(out, m, W, H, ticks(x0, x1, 6), ticks(y0, y1, 5), sx, sy, xLabel, yLabel, (v) => v, fmtY);
  if (hline != null) {
    out.push(`<line x1="${m.l}" x2="${W - m.r}" y1="${sy(hline)}" y2="${sy(hline)}" stroke="#999" stroke-dasharray="3 3"/>`);
  }
  series.forEach((s, i) => {
    const c = s.color || PAL[i % PAL.length];
    const d = s.points.map((p, j) => `${j ? 'L' : 'M'}${sx(p[0]).toFixed(1)},${sy(p[1]).toFixed(1)}`).join('');
    out.push(`<path d="${d}" fill="none" stroke="${c}" stroke-width="2.2"${s.dash ? ' stroke-dasharray="5 4"' : ''}/>`);
    if (s.markers !== false && s.points.length < 30) {
      for (const p of s.points) out.push(`<circle cx="${sx(p[0]).toFixed(1)}" cy="${sy(p[1]).toFixed(1)}" r="2.8" fill="${c}"/>`);
    }
  });
  legend(out, series, legendAt === 'right' ? W - m.r + 14 : m.l + 12, m.t + 8);
  out.push('</svg>');
  return out.join('\n');
}

export function barChart({ title, yLabel, groups, series, W = 720, H = 380, yMax, fmtY }) {
  // groups: x categories, series: [{name, values: [...] per group}]
  const m = { l: 60, r: series.length > 1 ? 170 : 20, t: 40, b: 46 };
  const y1 = yMax ?? Math.max(...series.flatMap((s) => s.values)) * 1.1;
  const sy = (v) => H - m.b - (v / y1) * (H - m.t - m.b);
  const gw = (W - m.l - m.r) / groups.length;
  const bw = (gw * 0.8) / series.length;
  const out = frame(W, H, title);
  for (const v of ticks(0, y1, 5)) {
    out.push(`<line x1="${m.l}" x2="${W - m.r}" y1="${sy(v)}" y2="${sy(v)}" stroke="#e5e5e5"/>`);
    out.push(`<text x="${m.l - 6}" y="${sy(v) + 4}" text-anchor="end" fill="#444">${fmtY ? fmtY(v) : v}</text>`);
  }
  groups.forEach((g, gi) => {
    series.forEach((s, si) => {
      const v = s.values[gi];
      const x = m.l + gi * gw + gw * 0.1 + si * bw;
      out.push(`<rect x="${x.toFixed(1)}" y="${sy(v).toFixed(1)}" width="${(bw - 1).toFixed(1)}" height="${(H - m.b - sy(v)).toFixed(1)}" fill="${s.color || PAL[si % PAL.length]}"/>`);
    });
    out.push(`<text x="${m.l + gi * gw + gw / 2}" y="${H - m.b + 17}" text-anchor="middle" fill="#444">${esc(g)}</text>`);
  });
  out.push(`<line x1="${m.l}" x2="${W - m.r}" y1="${H - m.b}" y2="${H - m.b}" stroke="#444"/>`);
  out.push(`<text transform="translate(16 ${(m.t + H - m.b) / 2}) rotate(-90)" text-anchor="middle">${esc(yLabel)}</text>`);
  if (series.length > 1) legend(out, series, W - m.r + 14, m.t + 8);
  out.push('</svg>');
  return out.join('\n');
}

export function heatmap({ title, rows, cols, values, W = 520, H = 460, fmt = (v) => v.toFixed(2), xLabel = '', yLabel = '' }) {
  const m = { l: 90, r: 20, t: 46, b: 60 };
  const cw = (W - m.l - m.r) / cols.length;
  const ch = (H - m.t - m.b) / rows.length;
  const out = frame(W, H, title);
  values.forEach((row, i) => {
    row.forEach((v, j) => {
      if (v == null) return;
      // white -> blue
      const t = Math.max(0, Math.min(1, v));
      const r = Math.round(255 - t * 224);
      const g = Math.round(255 - t * 136);
      const b = Math.round(255 - t * 75);
      out.push(`<rect x="${m.l + j * cw}" y="${m.t + i * ch}" width="${cw}" height="${ch}" fill="rgb(${r},${g},${b})" stroke="#fff"/>`);
      out.push(`<text x="${m.l + j * cw + cw / 2}" y="${m.t + i * ch + ch / 2 + 4}" text-anchor="middle" fill="${t > 0.6 ? '#fff' : '#222'}">${fmt(v)}</text>`);
    });
  });
  rows.forEach((r, i) => out.push(`<text x="${m.l - 8}" y="${m.t + i * ch + ch / 2 + 4}" text-anchor="end">${esc(r)}</text>`));
  cols.forEach((c, j) => out.push(`<text x="${m.l + j * cw + cw / 2}" y="${H - m.b + 18}" text-anchor="middle">${esc(c)}</text>`));
  out.push(`<text x="${(m.l + W - m.r) / 2}" y="${H - 14}" text-anchor="middle">${esc(xLabel)}</text>`);
  out.push(`<text transform="translate(16 ${(m.t + H - m.b) / 2}) rotate(-90)" text-anchor="middle">${esc(yLabel)}</text>`);
  out.push('</svg>');
  return out.join('\n');
}
