import { COURT, PADDLE, BALL } from '../core/config.js';
import { POWERUPS, PICKUP_R } from '../core/powerups.js';
import { speedOf, predictY, paddleFace } from '../core/physics.js';

const INK = '#e9e6df';
const MUTED = '#2a2f39';
const ACCENT = [255, 107, 61];
const COOL = [233, 230, 223];

const mix = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`;
const lerp = (a, b, t) => a + (b - a) * t;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.trails = [];
    this.shake = 0;
    this.flash = 0;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  // keep the backing store at device resolution so it isn't blurry on
  // retina screens; draw calls still use the 960x540 court coordinates
  resize() {
    const r = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(r.width * dpr));
    const h = Math.max(1, Math.round(r.height * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.scale = w / COURT.w;
  }

  kick(amount) {
    this.shake = Math.min(14, this.shake + amount);
  }

  draw(match, alpha, opts, particles, dt) {
    const ctx = this.ctx;
    ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);

    let sx = 0;
    let sy = 0;
    if (opts.shake && this.shake > 0.1) {
      sx = (Math.random() - 0.5) * this.shake;
      sy = (Math.random() - 0.5) * this.shake;
      this.shake *= Math.exp(-12 * dt);
    } else this.shake = 0;
    ctx.translate(sx, sy);

    ctx.fillStyle = '#14171d';
    ctx.fillRect(-20, -20, COURT.w + 40, COURT.h + 40);
    if (this.flash > 0) {
      ctx.fillStyle = `rgba(255,107,61,${this.flash * 0.12})`;
      ctx.fillRect(0, 0, COURT.w, COURT.h);
      this.flash = Math.max(0, this.flash - dt * 3);
    }

    this.drawCourt(ctx, match);
    if (!match) return;

    this.drawScore(ctx, match);
    if (match.powerups) this.drawPickups(ctx, match.powerups.items, match.time);

    const prev = match.prev;
    match.paddles.forEach((p, i) => {
      if (i === 1 && match.isWallMode) return;
      const y = prev ? lerp(prev.paddles[i], p.y, alpha) : p.y;
      this.drawPaddle(ctx, p, y);
    });
    if (match.isWallMode) {
      ctx.fillStyle = MUTED;
      ctx.fillRect(COURT.w - 24, 0, 24, COURT.h);
    }

    match.balls.forEach((b, i) => {
      const pb = prev && prev.balls.length === match.balls.length ? prev.balls[i] : null;
      const x = pb ? lerp(pb.x, b.x, alpha) : b.x;
      const y = pb ? lerp(pb.y, b.y, alpha) : b.y;
      this.drawBall(ctx, b, x, y, i, opts.trail, match.phase === 'serve');
    });

    particles.draw(ctx);

    if (match.phase === 'serve' && !match.over) {
      ctx.fillStyle = 'rgba(233,230,223,.35)';
      ctx.font = '600 14px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(match.serveTo === 0 ? '← serve' : 'serve →', COURT.w / 2, COURT.h / 2 + 36);
    }

    if (opts.debug) this.drawDebug(ctx, match, opts);
  }

  drawCourt(ctx) {
    ctx.strokeStyle = MUTED;
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 14]);
    ctx.beginPath();
    ctx.moveTo(COURT.w / 2, 0);
    ctx.lineTo(COURT.w / 2, COURT.h);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeRect(1, 1, COURT.w - 2, COURT.h - 2);
  }

  drawScore(ctx, m) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = '800 72px Inter, system-ui, sans-serif';
    ctx.fillStyle = 'rgba(233,230,223,.08)';
    if (m.isWallMode) {
      ctx.fillText(String(m.stats.returns), COURT.w / 2, 30);
      if (m.mode === 'survival') {
        ctx.font = '600 16px Inter, system-ui, sans-serif';
        ctx.fillStyle = 'rgba(233,230,223,.35)';
        ctx.fillText('●'.repeat(Math.max(0, m.lives)) + '○'.repeat(3 - Math.max(0, m.lives)), COURT.w / 2, 110);
      }
    } else {
      ctx.fillText(String(m.score[0]), COURT.w / 2 - 90, 30);
      ctx.fillText(String(m.score[1]), COURT.w / 2 + 90, 30);
    }
    ctx.textBaseline = 'alphabetic';
  }

  drawPaddle(ctx, p, y) {
    const top = y - p.h / 2;
    if (p.shield) {
      ctx.fillStyle = POWERUPS.shield.color;
      ctx.globalAlpha = 0.6;
      ctx.fillRect(p.side === 0 ? 2 : COURT.w - 6, 0, 4, COURT.h);
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = p.frozen > 0 ? POWERUPS.freeze.color : INK;
    roundRect(ctx, p.x, top, PADDLE.w, p.h, 4);
    ctx.fill();
  }

  drawBall(ctx, b, x, y, i, trail, waiting) {
    const t = Math.min(1, Math.max(0, (speedOf(b) - BALL.serveSpeed) / (BALL.maxSpeed - BALL.serveSpeed)));
    const color = mix(COOL, ACCENT, t);
    const tr = (this.trails[i] ||= []);
    if (!waiting) {
      tr.push(x, y);
      if (tr.length > 24) tr.splice(0, 2);
    } else tr.length = 0;

    if (trail && tr.length > 4) {
      for (let k = 0; k < tr.length - 2; k += 2) {
        const a = k / tr.length;
        ctx.globalAlpha = a * 0.35;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(tr[k], tr[k + 1], b.r * (0.4 + a * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    if (b.ghost > 0) ctx.globalAlpha = 0.15;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, b.r, 0, Math.PI * 2);
    ctx.fill();

    // little line so you can actually see the spin direction
    if (Math.abs(b.spin) > 1) {
      ctx.strokeStyle = 'rgba(20,23,29,.7)';
      ctx.lineWidth = 2;
      const a0 = performance.now() * 0.002 * b.spin;
      ctx.beginPath();
      ctx.arc(x, y, b.r * 0.55, a0, a0 + 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  drawPickups(ctx, items, time) {
    for (const it of items) {
      const def = POWERUPS[it.kind];
      const pulse = 1 + Math.sin(time * 5 + it.x) * 0.08;
      const fade = it.age > 10 ? (12 - it.age) / 2 : Math.min(1, it.age * 3);
      ctx.globalAlpha = Math.max(0, fade);
      ctx.strokeStyle = def.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(it.x, it.y, PICKUP_R * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = def.color;
      ctx.font = '700 12px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(GLYPH[it.kind], it.x, it.y + 1);
      ctx.textBaseline = 'alphabetic';
    }
    ctx.globalAlpha = 1;
  }

  drawDebug(ctx, m, opts) {
    const b = m.balls[0];
    const bot = m.paddles[1];
    if (b.vx > 0 && !m.isWallMode) {
      const face = paddleFace(bot) - b.r;
      const y = predictY(b, face);
      ctx.strokeStyle = 'rgba(61,214,198,.8)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(face - 10, y);
      ctx.lineTo(face + 10, y);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(61,214,198,.9)';
    ctx.font = '11px ui-monospace, monospace';
    ctx.textAlign = 'left';
    const lines = [
      `fps ${opts.fps.toFixed(0)}  step 1/120s`,
      `speed ${speedOf(b).toFixed(0)} px/s  spin ${b.spin.toFixed(2)}`,
      `rally ${m.rally}  balls ${m.balls.length}`,
    ];
    if (opts.skill != null) lines.push(`bot skill ${opts.skill.toFixed(3)}`);
    lines.forEach((l, i) => ctx.fillText(l, 10, COURT.h - 12 - (lines.length - 1 - i) * 14));
  }
}

const GLYPH = { grow: '+', shrink: '\u2212', slow: '~', fast: '!', multi: '2', shield: 'S', freeze: '*' };

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
