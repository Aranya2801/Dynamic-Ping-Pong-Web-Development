// Small post-match chart: one bar per point (height = rally length), and the
// adaptive bot's skill as a line on top if it was used.
export function drawMatchChart(canvas, match, adaptive) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const W = 560;
  const H = 150;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);

  const rallies = match.stats.rallies;
  const winners = match.stats.points;
  if (!rallies.length) return;

  const pad = { l: 28, r: 8, t: 10, b: 18 };
  const w = W - pad.l - pad.r;
  const h = H - pad.t - pad.b;
  const maxR = Math.max(4, ...rallies);
  const bw = w / rallies.length;

  ctx.strokeStyle = '#2a2f39';
  ctx.fillStyle = '#8a8f99';
  ctx.font = '10px ui-monospace, monospace';
  ctx.textAlign = 'right';
  for (const v of [0, Math.round(maxR / 2), maxR]) {
    const y = pad.t + h - (v / maxR) * h;
    ctx.beginPath();
    ctx.moveTo(pad.l, y);
    ctx.lineTo(W - pad.r, y);
    ctx.stroke();
    ctx.fillText(String(v), pad.l - 4, y + 3);
  }

  rallies.forEach((r, i) => {
    const bh = (r / maxR) * h;
    ctx.fillStyle = winners[i] === 1 ? '#ff6b3d' : '#e9e6df';
    ctx.globalAlpha = 0.85;
    ctx.fillRect(pad.l + i * bw + 1, pad.t + h - bh, Math.max(1, bw - 2), bh);
  });
  ctx.globalAlpha = 1;

  if (adaptive && adaptive.history.length > 1) {
    const hist = adaptive.history;
    ctx.strokeStyle = '#3dd6c6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    hist.forEach((s, i) => {
      const x = pad.l + (i / (hist.length - 1)) * w;
      const y = pad.t + h - s * h;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    });
    ctx.stroke();
  }

  ctx.fillStyle = '#8a8f99';
  ctx.textAlign = 'left';
  ctx.fillText('point →', pad.l, H - 4);
}
