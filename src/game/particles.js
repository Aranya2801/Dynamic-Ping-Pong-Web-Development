// Fixed-size pool, nothing gets allocated during play.
const MAX = 600;

export class Particles {
  constructor() {
    this.pool = Array.from({ length: MAX }, () => ({ alive: false }));
    this.cursor = 0;
  }

  spawn(x, y, vx, vy, life, size, color) {
    // round robin; if the pool is full the oldest one gets reused, which is fine
    const p = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % MAX;
    p.alive = true;
    p.x = x; p.y = y; p.vx = vx; p.vy = vy;
    p.life = p.max = life;
    p.size = size;
    p.color = color;
  }

  burst(x, y, n, color, speed = 220, dirX = 0) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.3 + Math.random() * 0.7);
      this.spawn(x, y, Math.cos(a) * s + dirX * speed * 0.6, Math.sin(a) * s,
        0.25 + Math.random() * 0.35, 1.5 + Math.random() * 2.5, color);
    }
  }

  update(dt) {
    for (const p of this.pool) {
      if (!p.alive) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.alive = false;
        continue;
      }
      p.vx *= 1 - 3 * dt;
      p.vy *= 1 - 3 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  draw(ctx) {
    for (const p of this.pool) {
      if (!p.alive) continue;
      ctx.globalAlpha = p.life / p.max;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  clear() {
    for (const p of this.pool) p.alive = false;
  }
}
