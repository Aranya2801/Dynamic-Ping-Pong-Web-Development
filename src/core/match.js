import { COURT, BALL, PHYSICS, MATCH } from './config.js';
import {
  createBall, createPaddle, movePaddle, integrateBall, sweptPaddleHit,
  discretePaddleHit, bounceOffPaddle, speedOf, setSpeed,
} from './physics.js';
import { PowerUpField, POWERUPS } from './powerups.js';
import { createRng } from './rng.js';

// Modes:
//   ai       - player (left) vs bot (right)
//   pvp      - two humans on one keyboard
//   practice - right side is a wall, no score limit
//   survival - wall, ball speeds up over time, 3 lives
//   sim      - bot vs bot (used by tests and research)
export const MODES = ['ai', 'pvp', 'practice', 'survival', 'sim'];
const WALL_X = COURT.w - 24;

export class Match {
  constructor(opts = {}) {
    this.mode = opts.mode || 'ai';
    this.rng = opts.rng || createRng(opts.seed ?? 1);
    this.pointsToWin = opts.pointsToWin ?? MATCH.pointsToWin;
    this.winByTwo = opts.winByTwo ?? MATCH.winByTwo;
    this.collision = opts.collision || 'swept';
    this.controllers = opts.controllers || [null, null];
    this.adaptive = opts.adaptive || null; // AdaptiveDifficulty driving controllers[1]
    this.serveSpeed = opts.serveSpeed ?? BALL.serveSpeed;
    this.powerups = opts.powerups ? new PowerUpField(this.rng) : null;

    this.paddles = [createPaddle(0), createPaddle(1)];
    this.balls = [createBall()];
    this.score = [0, 0];
    this.lives = this.mode === 'survival' ? 3 : Infinity;
    this.winner = -1;
    this.time = 0;
    this.acc = 0;
    this.prev = null;
    this.events = [];
    this.phase = 'serve';
    this.serveTimer = MATCH.serveDelay;
    this.serveTo = this.rng.chance(0.5) ? 0 : 1;
    if (this.isWallMode) this.serveTo = 1;
    this.speedMul = 1; // survival ramp

    this.rally = 0;
    this.stats = {
      hits: [0, 0], rallies: [], longestRally: 0, maxSpeed: 0,
      points: [], replays: 0, returns: 0, misses: 0,
    };
  }

  get isWallMode() {
    return this.mode === 'practice' || this.mode === 'survival';
  }

  get over() {
    return this.winner >= 0;
  }

  emit(e) {
    this.events.push(e);
  }

  drainEvents() {
    const e = this.events;
    this.events = [];
    return e;
  }

  // For the browser: feed real frame time, run as many fixed steps as fit.
  // Returns the leftover fraction for interpolation.
  advance(frameDt, intents) {
    this.acc += Math.min(frameDt, 0.25); // don't spiral after a tab switch
    while (this.acc >= PHYSICS.dt) {
      this.prev = this.capture();
      this.step(PHYSICS.dt, intents);
      this.acc -= PHYSICS.dt;
      if (this.over) break;
    }
    return this.acc / PHYSICS.dt;
  }

  // positions before the last step, the renderer blends between this and now
  capture() {
    return {
      balls: this.balls.map((b) => ({ x: b.x, y: b.y })),
      paddles: this.paddles.map((p) => p.y),
    };
  }

  step(dt, intents = [0, 0]) {
    if (this.over) return;
    this.time += dt;
    const main = this.balls[0];

    for (let i = 0; i < 2; i++) {
      const p = this.paddles[i];
      if (p.frozen > 0) p.frozen = Math.max(0, p.frozen - dt);
      if (i === 1 && this.isWallMode) continue;
      const ctrl = this.controllers[i];
      // bots track the ball that's closest to reaching them
      const intent = ctrl ? ctrl.decide(p, this.threatFor(i), dt) : intents[i] || 0;
      movePaddle(p, intent, dt);
    }

    if (this.phase === 'serve') {
      main.x = COURT.w / 2;
      main.y = COURT.h / 2;
      this.serveTimer -= dt;
      if (this.serveTimer <= 0) this.serve();
      return;
    }

    if (this.mode === 'survival') {
      this.speedMul = 1 + 0.07 * Math.floor(this.time / 10);
    }

    for (let i = this.balls.length - 1; i >= 0; i--) {
      if (this.stepBall(this.balls[i], dt)) return; // a point ended the rally
    }

    if (this.powerups) {
      this.powerups.update(dt, this.balls, this.paddles, (kind, side, item, ball) =>
        this.applyPowerup(kind, side, item, ball));
    }
  }

  threatFor(side) {
    if (this.balls.length === 1) return this.balls[0];
    let best = this.balls[0];
    let bestT = Infinity;
    for (const b of this.balls) {
      const toward = side === 0 ? b.vx < 0 : b.vx > 0;
      if (!toward) continue;
      const px = this.paddles[side].x;
      const t = Math.abs((px - b.x) / (b.vx || 1));
      if (t < bestT) {
        bestT = t;
        best = b;
      }
    }
    return best;
  }

  serve() {
    const b = this.balls[0];
    const ang = this.rng.range(-0.42, 0.42);
    const dir = this.serveTo === 0 ? -1 : 1;
    const s = this.serveSpeed * this.speedMul;
    b.vx = dir * s * Math.cos(ang);
    b.vy = s * Math.sin(ang);
    b.spin = 0;
    b.lastHit = -1;
    this.phase = 'play';
    this.rally = 0;
    for (const c of this.controllers) c && c.reset();
    this.emit({ type: 'serve', dir });
  }

  // returns true if the rally ended
  stepBall(b, dt) {
    const px = b.x;
    const py = b.y;
    if (integrateBall(b, dt)) this.emit({ type: 'wall', x: b.x, y: b.y, speed: speedOf(b) });
    if (b.ghost > 0) b.ghost -= dt;

    for (const p of this.paddles) {
      if (p.side === 1 && this.isWallMode) continue;
      const hit = this.collision === 'swept' ? sweptPaddleHit(b, px, py, p) : discretePaddleHit(b, p);
      if (!hit) continue;
      const { offset, speed } = bounceOffPaddle(b, p, hit.y);
      if (this.speedMul > 1) setSpeed(b, Math.min(BALL.maxSpeed * 1.2, speed * Math.sqrt(this.speedMul)));
      this.rally++;
      this.stats.hits[p.side]++;
      this.stats.maxSpeed = Math.max(this.stats.maxSpeed, speedOf(b));
      if (this.isWallMode && p.side === 0) this.stats.returns++;
      this.emit({ type: 'hit', side: p.side, x: b.x, y: b.y, offset, speed: speedOf(b) });
      if (this.rally >= MATCH.maxRallyHits) {
        // bot-vs-bot can rally forever at the top levels; replay the point
        this.stats.replays++;
        this.resetForServe(this.serveTo);
        return true;
      }
    }

    if (this.isWallMode && b.x + b.r > WALL_X && b.vx > 0) {
      b.x = WALL_X - b.r;
      b.vx = -Math.abs(b.vx);
      // nudge the angle so it's not the same bounce every time
      const s = speedOf(b);
      const ang = Math.atan2(b.vy, -b.vx) + this.rng.range(-0.25, 0.25);
      const a = Math.max(-1.0, Math.min(1.0, ang));
      b.vx = -s * Math.cos(a);
      b.vy = s * Math.sin(a);
      this.emit({ type: 'wall', x: b.x, y: b.y, speed: s, back: true });
    }

    // shields catch one ball that got past
    for (const p of this.paddles) {
      if (!p.shield) continue;
      if (p.side === 0 && b.x - b.r < 4 && b.vx < 0) {
        b.vx = Math.abs(b.vx);
        b.x = 4 + b.r;
        this.consumeShield(p);
      } else if (p.side === 1 && b.x + b.r > COURT.w - 4 && b.vx > 0) {
        b.vx = -Math.abs(b.vx);
        b.x = COURT.w - 4 - b.r;
        this.consumeShield(p);
      }
    }

    if (b.x < -b.r * 2) return this.pointTo(1);
    if (b.x > COURT.w + b.r * 2) return this.pointTo(0);
    return false;
  }

  consumeShield(p) {
    p.shield = 0;
    if (this.powerups) {
      this.powerups.effects = this.powerups.effects.filter((e) => !(e.kind === 'shield' && e.side === p.side));
    }
    this.emit({ type: 'shield', side: p.side });
  }

  pointTo(side) {
    this.stats.rallies.push(this.rally);
    this.stats.longestRally = Math.max(this.stats.longestRally, this.rally);

    if (this.isWallMode) {
      this.stats.misses++;
      this.emit({ type: 'miss' });
      if (this.mode === 'survival') {
        this.lives--;
        if (this.lives <= 0) {
          this.winner = 1;
          this.emit({ type: 'gameover', returns: this.stats.returns, time: this.time });
          return true;
        }
      }
      this.resetForServe(1);
      return true;
    }

    this.score[side]++;
    this.stats.points.push(side);
    this.emit({ type: 'score', side, score: [...this.score], rally: this.rally });

    if (this.adaptive) {
      const skill = this.adaptive.update(side === 0, this.score[0] - this.score[1]);
      this.controllers[1].setParams(this.adaptive.params());
      this.emit({ type: 'adapt', skill });
    }

    const [a, b] = this.score;
    const lead = Math.abs(a - b);
    if (Math.max(a, b) >= this.pointsToWin && (!this.winByTwo || lead >= 2)) {
      this.winner = a > b ? 0 : 1;
      this.emit({ type: 'win', side: this.winner });
      return true;
    }
    this.resetForServe(side === 0 ? 1 : 0); // serve to whoever lost the point
    return true;
  }

  resetForServe(serveTo) {
    this.balls = [createBall()];
    this.phase = 'serve';
    this.serveTimer = MATCH.serveDelay;
    this.serveTo = this.isWallMode ? 1 : serveTo;
    this.rally = 0;
  }

  applyPowerup(kind, side, item, ball) {
    const other = 1 - side;
    this.emit({ type: 'powerup', kind, side, x: item.x, y: item.y });
    const f = this.powerups;
    switch (kind) {
      case 'grow':
      case 'shield':
        f.addTimed(kind, side, this.paddles);
        break;
      case 'shrink':
      case 'freeze':
        f.addTimed(kind, other, this.paddles);
        break;
      case 'slow':
        setSpeed(ball, Math.max(BALL.minSpeed, speedOf(ball) * 0.7));
        break;
      case 'fast':
        setSpeed(ball, Math.min(BALL.maxSpeed, speedOf(ball) * 1.3));
        break;
      case 'multi': {
        if (this.balls.length >= 3) break;
        const nb = createBall(ball.x, ball.y, ball.vx, -ball.vy);
        nb.lastHit = ball.lastHit;
        this.balls.push(nb);
        break;
      }
    }
  }
}

export { POWERUPS };

// Run a whole bot-vs-bot match without a browser. Used by tests + research.
export function playMatch(opts) {
  const m = new Match({ mode: 'sim', ...opts });
  const limit = opts.timeLimit ?? 60 * 60;
  while (!m.over && m.time < limit) m.step(PHYSICS.dt);
  return m;
}
