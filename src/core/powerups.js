import { COURT } from './config.js';

// Power-ups spawn in the middle of the court and get collected when a ball
// flies through them. Whoever hit that ball last gets the effect.
export const POWERUPS = {
  grow:   { label: 'Big paddle',  color: '#4ade80', duration: 8 },
  shrink: { label: 'Shrink',      color: '#f87171', duration: 6 },
  slow:   { label: 'Slow ball',   color: '#60a5fa', duration: 0 },
  fast:   { label: 'Fast ball',   color: '#fb923c', duration: 0 },
  multi:  { label: 'Multi ball',  color: '#e879f9', duration: 0 },
  shield: { label: 'Shield',      color: '#facc15', duration: 10 },
  freeze: { label: 'Freeze',      color: '#a5f3fc', duration: 1.2 },
};

export const POWERUP_KINDS = Object.keys(POWERUPS);
export const PICKUP_R = 16;

export class PowerUpField {
  constructor(rng) {
    this.rng = rng;
    this.items = [];
    this.timer = this.nextDelay();
    this.effects = []; // { kind, side, left }
  }

  nextDelay() {
    return this.rng.range(7, 13);
  }

  clear() {
    this.items.length = 0;
    this.effects.length = 0;
    this.timer = this.nextDelay();
  }

  update(dt, balls, paddles, onCollect) {
    this.timer -= dt;
    if (this.timer <= 0 && this.items.length < 2) {
      this.items.push({
        kind: this.rng.pick(POWERUP_KINDS),
        x: this.rng.range(COURT.w * 0.35, COURT.w * 0.65),
        y: this.rng.range(60, COURT.h - 60),
        age: 0,
      });
      this.timer = this.nextDelay();
    }

    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.age += dt;
      if (it.age > 12) {
        this.items.splice(i, 1);
        continue;
      }
      for (const b of balls) {
        if (b.lastHit < 0) continue;
        if (Math.hypot(b.x - it.x, b.y - it.y) < PICKUP_R + b.r) {
          this.items.splice(i, 1);
          onCollect(it.kind, b.lastHit, it, b);
          break;
        }
      }
    }

    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];
      e.left -= dt;
      if (e.left <= 0) {
        this.effects.splice(i, 1);
        this.expire(e, paddles);
      }
    }
  }

  // timed effects on paddles. Re-applying refreshes rather than stacks.
  addTimed(kind, targetSide, paddles) {
    const dur = POWERUPS[kind].duration;
    const existing = this.effects.find((e) => e.kind === kind && e.side === targetSide);
    if (existing) {
      existing.left = dur;
      return;
    }
    this.effects.push({ kind, side: targetSide, left: dur });
    const p = paddles[targetSide];
    if (kind === 'grow') p.h = p.baseH * 1.5;
    if (kind === 'shrink') p.h = p.baseH * 0.62;
    if (kind === 'freeze') p.frozen = dur;
    if (kind === 'shield') p.shield = 1;
  }

  expire(e, paddles) {
    const p = paddles[e.side];
    if (e.kind === 'grow' || e.kind === 'shrink') {
      // other size effect might still be running
      const other = this.effects.find((x) => x.side === e.side && (x.kind === 'grow' || x.kind === 'shrink'));
      p.h = other ? p.baseH * (other.kind === 'grow' ? 1.5 : 0.62) : p.baseH;
    }
    if (e.kind === 'freeze') p.frozen = 0;
    if (e.kind === 'shield') p.shield = 0;
  }
}
