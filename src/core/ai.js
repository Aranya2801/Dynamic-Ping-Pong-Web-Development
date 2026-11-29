import { COURT } from './config.js';
import { clamp, paddleFace, predictY, simulateToX } from './physics.js';

// An opponent is described by a handful of numbers. Same controller is used
// for the fixed difficulty levels, the adaptive opponent and the "simulated
// human" players in research/.
//
//  reaction    - seconds of delay between what happens and what the bot sees
//  speedScale  - fraction of max paddle speed it's allowed to use
//  noise       - std dev (px) of aiming error, sampled once per incoming ball
//  noiseGrowth - extra px of error per second until impact (long reads are harder)
//  predict     - 0 = chase the ball's current y, 1 = go to predicted intercept
//  spinAware   - use the full integrator for prediction (sees curve balls)
//  aim         - 0..1, how much it tries to hit with the paddle edge to make angles
export const LEVELS = {
  rookie:  { reaction: 0.26, speedScale: 0.60, noise: 24, noiseGrowth: 18, predict: 0.25, spinAware: false, aim: 0.0 },
  amateur: { reaction: 0.20, speedScale: 0.72, noise: 17, noiseGrowth: 14, predict: 0.6, spinAware: false, aim: 0.1 },
  pro:     { reaction: 0.15, speedScale: 0.80, noise: 12, noiseGrowth: 10, predict: 1.0, spinAware: false, aim: 0.3 },
  expert:  { reaction: 0.09, speedScale: 0.92, noise: 8,  noiseGrowth: 6,  predict: 1.0, spinAware: false, aim: 0.6 },
  legend:  { reaction: 0.05, speedScale: 1.00, noise: 5,  noiseGrowth: 3,  predict: 1.0, spinAware: true,  aim: 0.9 },
};

export const LEVEL_NAMES = Object.keys(LEVELS);

const lerp = (a, b, t) => a + (b - a) * t;

// Continuous skill in [0,1] -> parameters. 0 is rookie, 1 is legend. Used by
// the adaptive opponent so difficulty isn't stuck on 5 steps.
export function paramsForSkill(s) {
  s = clamp(s, 0, 1);
  const a = LEVELS.rookie;
  const b = LEVELS.legend;
  return {
    reaction: lerp(a.reaction, b.reaction, s),
    speedScale: lerp(a.speedScale, b.speedScale, s),
    noise: lerp(a.noise, b.noise, s),
    noiseGrowth: lerp(a.noiseGrowth, b.noiseGrowth, s),
    predict: clamp(0.25 + s * 1.5, 0, 1),
    spinAware: s > 0.85,
    aim: clamp((s - 0.3) * 1.3, 0, 0.9),
  };
}

// Rough model of a human player for the experiments. Humans react slower than
// my bots but their error grows a lot more with how far ahead they have to read.
export function humanParams(skill) {
  const s = clamp(skill, 0, 1);
  return {
    reaction: lerp(0.30, 0.17, s),
    speedScale: lerp(0.62, 0.96, s),
    noise: lerp(17, 5, s),
    noiseGrowth: lerp(28, 7, s),
    predict: lerp(0.6, 1.0, s),
    spinAware: false,
    aim: lerp(0, 0.4, s),
  };
}

export class AIController {
  constructor(params, rng, side) {
    this.side = side;
    this.rng = rng;
    this.setParams(params);
    this.buf = [];
    this.time = 0;
    this.approaching = false;
    this.err = 0;
    this.aimOffset = 0;
    this.home = COURT.h / 2;
    this.since = 0;
    this.cached = COURT.h / 2;
  }

  setParams(p) {
    this.p = { ...p };
  }

  // remember what the ball looked like, so we can hand out a delayed view
  observe(ball, dt) {
    this.time += dt;
    this.buf.push({ t: this.time, b: { ...ball } });
    const cutoff = this.time - this.p.reaction - 0.05;
    let drop = 0;
    while (drop < this.buf.length - 1 && this.buf[drop + 1].t <= cutoff) drop++;
    if (drop) this.buf.splice(0, drop);
  }

  delayedBall() {
    const want = this.time - this.p.reaction;
    for (let i = this.buf.length - 1; i >= 0; i--) {
      if (this.buf[i].t <= want) return this.buf[i].b;
    }
    return this.buf.length ? this.buf[0].b : null;
  }

  reset() {
    this.buf.length = 0;
    this.approaching = false;
  }

  // returns an intent in [-1, 1]
  decide(paddle, ball, dt) {
    this.observe(ball, dt);
    const b = this.delayedBall();
    if (!b) return 0;

    const toward = this.side === 0 ? b.vx < 0 : b.vx > 0;
    let target;

    if (toward) {
      const face = paddleFace(paddle) + (this.side === 0 ? b.r : -b.r);
      let predicted;
      const tti = Math.abs((face - b.x) / (b.vx || 1));
      if (this.p.spinAware) {
        // running the integrator every tick is slow, refresh it a few times
        // a second (or when the ball state we see jumps, e.g. after a hit)
        this.since += dt;
        if (!this.approaching || this.since > 0.06) {
          this.cached = simulateToX(b, face).y;
          this.since = 0;
        }
        predicted = this.cached;
      } else {
        predicted = predictY(b, face);
      }

      if (!this.approaching) {
        // new incoming ball: decide how wrong we'll be this time, and where
        // on the paddle we'd like to hit it
        this.approaching = true;
        const sd = this.p.noise + this.p.noiseGrowth * Math.min(tti, 2);
        this.err = this.rng.gauss() * sd;
        this.aimOffset = 0;
        if (this.p.aim > 0 && this.rng.chance(this.p.aim)) {
          const edge = (paddle.h / 2) * this.rng.range(0.45, 0.8);
          this.aimOffset = this.rng.chance(0.5) ? edge : -edge;
        }
      }
      const read = this.p.predict * predicted + (1 - this.p.predict) * b.y;
      target = read + this.err - this.aimOffset;
    } else {
      this.approaching = false;
      // drift back to the middle while the ball is away
      target = this.home;
    }

    const diff = target - paddle.y;
    const deadzone = toward ? 3 : 18;
    if (Math.abs(diff) < deadzone) return 0;
    return clamp(diff / 36, -1, 1) * this.p.speedScale;
  }
}

// Adaptive difficulty. Between points (never mid rally - that feels like
// cheating) nudge the bot's skill so the player wins about `target` of points.
// It's a plain stochastic-approximation update:
//     s <- s + eta * (playerWonPoint - target)
// plus a small push when the score gap gets big so it reacts faster to a
// blowout. See research/RESULTS.md for how eta was picked.
export class AdaptiveDifficulty {
  constructor({ start = 0.5, eta = 0.15, target = 0.5, gapGain = 0.015 } = {}) {
    this.skill = start;
    this.eta = eta;
    this.target = target;
    this.gapGain = gapGain;
    this.history = [start];
  }

  update(playerWon, scoreGap) {
    let step = this.eta * ((playerWon ? 1 : 0) - this.target);
    // scoreGap = player score - bot score
    if (Math.abs(scoreGap) >= 4) step += this.gapGain * Math.sign(scoreGap);
    this.skill = clamp(this.skill + step, 0, 1);
    this.history.push(this.skill);
    return this.skill;
  }

  params() {
    return paramsForSkill(this.skill);
  }
}
