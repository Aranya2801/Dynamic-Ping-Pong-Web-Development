// Experiment 1: does the ball go through the paddle?
//
// Stationary paddle placed so the ball WILL arrive inside it. Fire the ball at
// different speeds and frame rates and count how often it passes straight
// through. Three ways of doing the step:
//   discrete/frame  - move by one frame dt, then check overlap (typical tutorial code)
//   discrete/fixed  - same check, but physics runs in fixed 1/120 s substeps
//   swept/frame     - one step per frame, but test where the path crosses the face
import { COURT, PHYSICS } from '../src/core/config.js';
import {
  createBall, createPaddle, integrateBall, sweptPaddleHit, discretePaddleHit, predictY, paddleFace,
} from '../src/core/physics.js';
import { createRng } from '../src/core/rng.js';
import { save, figure, wilson } from './common.js';
import { lineChart } from './svg.js';

const SPEEDS = [400, 800, 1200, 1600, 2000, 2400, 3000];
const FPS = [30, 60, 144];
const METHODS = ['discrete/frame', 'discrete/fixed', 'swept/frame'];

function trial(rng, speed, fps, method) {
  const p = createPaddle(0);
  const ang = rng.range(-0.5, 0.5);
  const b = createBall(rng.range(500, 700), rng.range(80, COURT.h - 80), -speed * Math.cos(ang), speed * Math.sin(ang));
  const face = paddleFace(p) + b.r;
  // put the paddle where the ball is going to land, with some offset so we
  // also test edge contacts
  p.y = Math.min(COURT.h - p.h / 2, Math.max(p.h / 2, predictY(b, face) + rng.range(-0.9, 0.9) * (p.h / 2)));
  const target = predictY(b, face);
  if (Math.abs(target - p.y) > p.h / 2) return null; // clamped at the wall, skip

  let t = 0;
  while (t < 3) {
    // frame times jitter a bit like a real browser
    const frameDt = (1 / fps) * rng.range(0.85, 1.15);
    t += frameDt;
    if (method === 'discrete/fixed') {
      let left = frameDt;
      while (left > 1e-9) {
        const dt = Math.min(PHYSICS.dt, left);
        left -= dt;
        integrateBall(b, dt);
        if (discretePaddleHit(b, p)) return 'hit';
      }
    } else {
      const px = b.x;
      const py = b.y;
      integrateBall(b, frameDt);
      const hit = method === 'swept/frame' ? sweptPaddleHit(b, px, py, p) : discretePaddleHit(b, p);
      if (hit) return 'hit';
    }
    if (b.x < 0) return 'tunnel';
  }
  return 'timeout';
}

export function runTunneling({ trials = 2000, seed = 7 } = {}) {
  const rng = createRng(seed);
  const rows = [];
  for (const method of METHODS) {
    for (const fps of FPS) {
      for (const speed of SPEEDS) {
        let tun = 0;
        let n = 0;
        for (let i = 0; i < trials; i++) {
          const r = trial(rng, speed, fps, method);
          if (!r) continue;
          n++;
          if (r === 'tunnel') tun++;
        }
        const [lo, hi] = wilson(tun, n);
        rows.push({ method, fps, speed, n, tunnel: tun, rate: tun / n, lo, hi });
      }
    }
  }
  save('tunneling.json', rows);

  // one chart per method would be a lot of files; plot discrete/frame for all
  // fps plus the two fixes at 30fps (worst case)
  const series = FPS.map((fps) => ({
    name: `discrete, ${fps} fps`,
    points: rows.filter((r) => r.method === 'discrete/frame' && r.fps === fps).map((r) => [r.speed, r.rate * 100]),
  }));
  series.push({
    name: 'fixed 120 Hz, 30 fps',
    dash: true,
    points: rows.filter((r) => r.method === 'discrete/fixed' && r.fps === 30).map((r) => [r.speed, r.rate * 100]),
  });
  series.push({
    name: 'swept, 30 fps',
    dash: true,
    points: rows.filter((r) => r.method === 'swept/frame' && r.fps === 30).map((r) => [r.speed, r.rate * 100]),
  });
  figure('tunneling.svg', lineChart({
    title: 'Ball passing through a correctly placed paddle',
    xLabel: 'ball speed (px/s)', yLabel: '% of shots that tunnel', series, yMin: 0, yMax: 100,
  }));
  return rows;
}
