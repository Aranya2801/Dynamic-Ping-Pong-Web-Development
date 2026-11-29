import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Match, playMatch } from '../src/core/match.js';
import { AIController, AdaptiveDifficulty, LEVELS, paramsForSkill } from '../src/core/ai.js';
import { createRng } from '../src/core/rng.js';
import { PHYSICS } from '../src/core/config.js';

const bots = (a, b, seed) => [
  new AIController(LEVELS[a], createRng(seed), 0),
  new AIController(LEVELS[b], createRng(seed + 1), 1),
];

test('rng is reproducible', () => {
  const a = createRng(42);
  const b = createRng(42);
  for (let i = 0; i < 100; i++) assert.equal(a.next(), b.next());
});

test('same seed -> exactly the same match', () => {
  const m1 = playMatch({ seed: 3, controllers: bots('pro', 'expert', 9), pointsToWin: 5 });
  const m2 = playMatch({ seed: 3, controllers: bots('pro', 'expert', 9), pointsToWin: 5 });
  assert.deepEqual(m1.score, m2.score);
  assert.deepEqual(m1.stats.points, m2.stats.points);
  assert.equal(m1.time, m2.time);
});

test('match ends at 11 with a two point lead', () => {
  const m = playMatch({ seed: 1, controllers: bots('amateur', 'amateur', 5) });
  const [a, b] = m.score;
  assert.ok(m.winner === 0 || m.winner === 1);
  assert.ok(Math.max(a, b) >= 11);
  assert.ok(Math.abs(a - b) >= 2);
});

test('legend beats rookie', () => {
  let wins = 0;
  for (let s = 0; s < 5; s++) {
    const m = playMatch({ seed: s, controllers: bots('rookie', 'legend', s * 10), pointsToWin: 5 });
    if (m.winner === 1) wins++;
  }
  assert.equal(wins, 5);
});

test('idle player loses every point to a bot', () => {
  const m = new Match({ mode: 'ai', seed: 2, pointsToWin: 3, controllers: [null, new AIController(LEVELS.pro, createRng(1), 1)] });
  while (!m.over && m.time < 120) m.step(PHYSICS.dt, [0, 0]);
  assert.deepEqual(m.score, [0, 3]);
});

test('survival ends after three misses', () => {
  const m = new Match({ mode: 'survival', seed: 4 });
  while (!m.over && m.time < 300) m.step(PHYSICS.dt, [0, 0]);
  assert.ok(m.over);
  assert.equal(m.lives, 0);
  assert.equal(m.stats.misses, 3);
});

test('advance() runs fixed steps regardless of frame time', () => {
  const a = new Match({ mode: 'sim', seed: 8, controllers: bots('pro', 'pro', 1) });
  const b = new Match({ mode: 'sim', seed: 8, controllers: bots('pro', 'pro', 1) });
  for (let i = 0; i < 600; i++) a.advance(1 / 60);   // 10s at 60fps
  for (let i = 0; i < 250; i++) b.advance(1 / 25);   // 10s at 25fps
  assert.ok(Math.abs(a.time - b.time) < PHYSICS.dt * 1.5);
  assert.deepEqual(a.score, b.score);
  assert.ok(Math.abs(a.balls[0].x - b.balls[0].x) < 1e-6);
});

test('power-ups spawn and get collected over a long match', () => {
  const m = new Match({ mode: 'sim', seed: 11, powerups: true, controllers: bots('expert', 'expert', 4), pointsToWin: 21 });
  const kinds = new Set();
  while (!m.over && m.time < 600) {
    m.step(PHYSICS.dt);
    for (const e of m.drainEvents()) if (e.type === 'powerup') kinds.add(e.kind);
  }
  assert.ok(kinds.size >= 3, `only saw ${[...kinds]}`);
  assert.ok(m.balls.length <= 3);
});

test('adaptive difficulty moves towards the player', () => {
  const d = new AdaptiveDifficulty({ start: 0.5, eta: 0.1 });
  for (let i = 0; i < 10; i++) d.update(false, -i); // player keeps losing
  assert.ok(d.skill < 0.5);
  const low = d.skill;
  for (let i = 0; i < 10; i++) d.update(true, i);
  assert.ok(d.skill > low);
  assert.ok(d.skill >= 0 && d.skill <= 1);
});

test('skill 0 and 1 map to rookie-ish and legend', () => {
  assert.ok(Math.abs(paramsForSkill(1).reaction - LEVELS.legend.reaction) < 1e-9);
  assert.ok(Math.abs(paramsForSkill(0).reaction - LEVELS.rookie.reaction) < 1e-9);
  assert.ok(paramsForSkill(0.5).speedScale > paramsForSkill(0.2).speedScale);
});
