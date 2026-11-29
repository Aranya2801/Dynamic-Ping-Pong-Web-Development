import { COURT, PADDLE, BALL, PHYSICS } from './config.js';

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export function createBall(x = COURT.w / 2, y = COURT.h / 2, vx = 0, vy = 0) {
  return { x, y, vx, vy, spin: 0, r: BALL.r, lastHit: -1, ghost: 0 };
}

export function speedOf(b) {
  return Math.hypot(b.vx, b.vy);
}

export function setSpeed(b, s) {
  const cur = speedOf(b) || 1;
  b.vx *= s / cur;
  b.vy *= s / cur;
}

export function createPaddle(side) {
  const x = side === 0 ? PADDLE.inset : COURT.w - PADDLE.inset - PADDLE.w;
  return {
    side,
    x,
    y: COURT.h / 2, // centre
    vy: 0,
    h: PADDLE.h,
    baseH: PADDLE.h,
    speedScale: 1,
    frozen: 0,
    shield: 0,
  };
}

// x coordinate of the face the ball actually touches
export function paddleFace(p) {
  return p.side === 0 ? p.x + PADDLE.w : p.x;
}

export function movePaddle(p, intent, dt) {
  if (p.frozen > 0) {
    p.vy = 0;
    return;
  }
  const target = clamp(intent, -1, 1) * PADDLE.maxSpeed * p.speedScale;
  const dv = clamp(target - p.vy, -PADDLE.accel * dt, PADDLE.accel * dt);
  p.vy += dv;
  p.y += p.vy * dt;
  const half = p.h / 2;
  if (p.y < half) {
    p.y = half;
    p.vy = 0;
  } else if (p.y > COURT.h - half) {
    p.y = COURT.h - half;
    p.vy = 0;
  }
}

// Integrate free flight: spin curves the path (velocity gets rotated, so it
// doesn't add energy), light drag, then top/bottom walls. Returns true if the
// ball touched a wall this step.
export function integrateBall(b, dt) {
  if (b.spin !== 0) {
    const a = PHYSICS.curve * b.spin * dt;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const vx = b.vx * c - b.vy * s;
    b.vy = b.vx * s + b.vy * c;
    b.vx = vx;
    b.spin *= Math.exp(-PHYSICS.spinDecay * dt);
    if (Math.abs(b.spin) < 0.01) b.spin = 0;
  }

  const sp = speedOf(b);
  if (sp > BALL.minSpeed) setSpeed(b, Math.max(BALL.minSpeed, sp * (1 - PHYSICS.drag * dt)));

  b.x += b.vx * dt;
  b.y += b.vy * dt;

  let wall = false;
  if (b.y < b.r) {
    b.y = 2 * b.r - b.y;
    b.vy = Math.abs(b.vy);
    wall = true;
  } else if (b.y > COURT.h - b.r) {
    b.y = 2 * (COURT.h - b.r) - b.y;
    b.vy = -Math.abs(b.vy);
    wall = true;
  }
  if (wall) b.spin *= PHYSICS.wallSpinKeep;

  // the angle can drift towards vertical through spin; don't let the ball
  // bounce top-to-bottom forever
  const minVx = 0.25 * speedOf(b);
  if (Math.abs(b.vx) < minVx) {
    const sign = b.vx < 0 ? -1 : 1;
    const s = speedOf(b);
    b.vx = sign * minVx;
    b.vy = Math.sign(b.vy || 1) * Math.sqrt(Math.max(0, s * s - minVx * minVx));
  }
  return wall;
}

// Swept test against the paddle face plane. prevX/prevY are the ball centre
// before this step. Works for any speed because we look at where the path
// crosses the plane instead of checking overlap at the end of the step.
export function sweptPaddleHit(b, prevX, prevY, p) {
  const face = paddleFace(p);
  const dir = p.side === 0 ? -1 : 1; // direction the ball travels to reach paddle
  if (Math.sign(b.vx) !== dir && b.vx !== 0) return null;

  const before = p.side === 0 ? prevX - b.r : prevX + b.r;
  const after = p.side === 0 ? b.x - b.r : b.x + b.r;
  const crossed = p.side === 0 ? before >= face && after < face : before <= face && after > face;
  if (!crossed) return null;

  const t = (before - face) / (before - after);
  const yAt = prevY + (b.y - prevY) * t;
  if (Math.abs(yAt - p.y) > p.h / 2 + b.r) return null;
  return { t, y: yAt };
}

// The naive check most pong tutorials use: is the
// ball overlapping the paddle rectangle right now? Kept only so the research
// script can compare against it.
export function discretePaddleHit(b, p) {
  const dir = p.side === 0 ? -1 : 1;
  if (Math.sign(b.vx) !== dir) return null;
  const overlapX = b.x + b.r > p.x && b.x - b.r < p.x + PADDLE.w;
  const overlapY = Math.abs(b.y - p.y) <= p.h / 2 + b.r;
  return overlapX && overlapY ? { t: 1, y: b.y } : null;
}

// Apply the bounce. Where you hit the paddle decides the angle, how fast the
// paddle was moving decides the spin.
export function bounceOffPaddle(b, p, hitY) {
  const face = paddleFace(p);
  const out = p.side === 0 ? 1 : -1;
  const offset = clamp((hitY - p.y) / (p.h / 2 + b.r), -1, 1);
  const angle = offset * BALL.maxBounce;

  let speed = Math.min(BALL.maxSpeed, Math.max(BALL.serveSpeed, speedOf(b)) * BALL.speedup);
  if (Math.abs(offset) > 0.85) speed = Math.min(BALL.maxSpeed, speed * 1.06); // edge hits are a bit punchier

  b.vx = out * speed * Math.cos(angle);
  b.vy = speed * Math.sin(angle);
  b.x = face + out * (b.r + 0.01);
  b.y = hitY;

  const spin = b.spin * 0.35 + -out * p.vy * PHYSICS.spinTransfer;
  b.spin = clamp(spin, -PHYSICS.maxSpin, PHYSICS.maxSpin);
  b.lastHit = p.side;
  return { offset, speed };
}

// Where will the ball cross x = targetX? Unfolds the wall reflections
// analytically. Ignores spin - that's the point, lower AI levels get fooled
// by curve balls.
export function predictY(b, targetX) {
  if (b.vx === 0) return b.y;
  const t = (targetX - b.x) / b.vx;
  if (t < 0) return b.y;
  const lo = b.r;
  const span = COURT.h - 2 * b.r;
  let y = b.y + b.vy * t - lo;
  y = ((y % (2 * span)) + 2 * span) % (2 * span);
  if (y > span) y = 2 * span - y;
  return y + lo;
}

// Spin-aware prediction: just run the integrator forward on a copy.
export function simulateToX(b, targetX, dt = PHYSICS.dt, maxT = 4) {
  const c = { ...b };
  const dir = Math.sign(c.vx);
  let t = 0;
  while (t < maxT) {
    const px = c.x;
    const py = c.y;
    integrateBall(c, dt);
    t += dt;
    if ((dir < 0 && c.x <= targetX) || (dir > 0 && c.x >= targetX)) {
      const f = (px - targetX) / (px - c.x || 1);
      return { y: py + (c.y - py) * f, t };
    }
  }
  return { y: c.y, t };
}
