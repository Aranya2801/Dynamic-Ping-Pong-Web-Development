import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COURT, BALL } from '../src/core/config.js';
import {
  createBall, createPaddle, integrateBall, sweptPaddleHit, discretePaddleHit,
  bounceOffPaddle, predictY, simulateToX, speedOf, paddleFace, movePaddle,
} from '../src/core/physics.js';

test('ball bounces off the top wall and stays inside', () => {
  const b = createBall(400, 10, 300, -600);
  integrateBall(b, 1 / 30);
  assert.ok(b.y >= b.r, `y=${b.y}`);
  assert.ok(b.vy > 0);
});

test('spin bends the path but does not change speed', () => {
  const b = createBall(480, 270, 600, 0);
  b.spin = 5;
  const s0 = speedOf(b);
  for (let i = 0; i < 30; i++) integrateBall(b, 1 / 120);
  assert.notEqual(b.vy, 0);
  // only drag should have touched the speed
  assert.ok(Math.abs(speedOf(b) - s0) / s0 < 0.01);
});

test('swept collision catches a very fast ball in one big step', () => {
  const p = createPaddle(0);
  p.y = 270;
  const b = createBall(200, 270, -3000, 0);
  const px = b.x;
  const py = b.y;
  integrateBall(b, 1 / 15); // moves 200px, jumps right over the paddle
  assert.equal(discretePaddleHit(b, p), null, 'naive check should miss here');
  const hit = sweptPaddleHit(b, px, py, p);
  assert.ok(hit);
  assert.ok(Math.abs(hit.y - 270) < 1);
});

test('swept collision ignores a ball moving away', () => {
  const p = createPaddle(0);
  const b = createBall(paddleFace(p) + 20, p.y, 500, 0);
  assert.equal(sweptPaddleHit(b, paddleFace(p) - 5, p.y, p), null);
});

test('hit angle follows where the ball lands on the paddle', () => {
  const p = createPaddle(0);
  p.y = 270;
  const centre = createBall(0, 270, -500, 0);
  bounceOffPaddle(centre, p, 270);
  assert.ok(Math.abs(centre.vy) < 1e-9);
  assert.ok(centre.vx > 0);

  const edge = createBall(0, 270, -500, 0);
  bounceOffPaddle(edge, p, 270 + p.h / 2);
  const ang = Math.atan2(edge.vy, edge.vx);
  assert.ok(ang > 0.8 && ang <= BALL.maxBounce + 1e-9, `angle ${ang}`);
});

test('ball speeds up on hits but never past the cap', () => {
  const p = createPaddle(1);
  const b = createBall(0, p.y, 500, 0);
  for (let i = 0; i < 100; i++) {
    b.vx = Math.abs(b.vx);
    bounceOffPaddle(b, p, p.y);
  }
  assert.ok(speedOf(b) <= BALL.maxSpeed + 1e-6);
  assert.ok(speedOf(b) > BALL.maxSpeed * 0.99);
});

test('moving paddle puts spin on the ball', () => {
  const p = createPaddle(0);
  p.vy = 600;
  const b = createBall(0, p.y, -500, 0);
  bounceOffPaddle(b, p, p.y);
  assert.ok(Math.abs(b.spin) > 1);
});

test('predictY matches brute-force simulation when there is no spin', () => {
  for (const [vx, vy] of [[700, 300], [500, -900], [1200, 1100], [-800, 400]]) {
    const b = createBall(480, 200, vx, vy);
    const target = vx > 0 ? 900 : 60;
    const sim = simulateToX({ ...b, }, target, 1 / 2000);
    // drag is tiny but not zero, so allow a few px
    assert.ok(Math.abs(predictY(b, target) - sim.y) < 6, `${vx},${vy}: ${predictY(b, target)} vs ${sim.y}`);
  }
});

test('paddle stays inside the court', () => {
  const p = createPaddle(0);
  for (let i = 0; i < 500; i++) movePaddle(p, 1, 1 / 120);
  assert.equal(p.y, COURT.h - p.h / 2);
  for (let i = 0; i < 500; i++) movePaddle(p, -1, 1 / 120);
  assert.equal(p.y, p.h / 2);
});

test('frozen paddle does not move', () => {
  const p = createPaddle(1);
  p.frozen = 1;
  const y = p.y;
  movePaddle(p, 1, 0.1);
  assert.equal(p.y, y);
});
