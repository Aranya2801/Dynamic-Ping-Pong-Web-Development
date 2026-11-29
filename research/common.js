import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { playMatch } from '../src/core/match.js';
import { AIController } from '../src/core/ai.js';
import { createRng } from '../src/core/rng.js';

export const ROOT = dirname(fileURLToPath(import.meta.url));
export const OUT = join(ROOT, 'out');
export const FIG = join(ROOT, 'figures');
mkdirSync(OUT, { recursive: true });
mkdirSync(FIG, { recursive: true });

export function save(name, data) {
  writeFileSync(join(OUT, name), typeof data === 'string' ? data : JSON.stringify(data, null, 1));
}

export function figure(name, svg) {
  writeFileSync(join(FIG, name), svg);
}

export const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);

// Wilson interval for a proportion, used when reporting win/miss rates
export function wilson(k, n, z = 1.96) {
  if (!n) return [NaN, NaN];
  const p = k / n;
  const d = 1 + (z * z) / n;
  const c = (p + (z * z) / (2 * n)) / d;
  const h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return [c - h, c + h];
}

// left vs right, both bots. Returns per-match summary. Left is always the
// "subject" (a level, or a simulated human).
export function duel(leftParams, rightParams, seed, extra = () => ({})) {
  const r1 = createRng(seed * 2 + 1);
  const r2 = createRng(seed * 2 + 2);
  const left = new AIController(leftParams, r1, 0);
  const right = new AIController(rightParams, r2, 1);
  const m = playMatch({ seed, controllers: [left, right], timeLimit: 900, ...extra(right) });
  return summarize(m);
}

export function summarize(m) {
  const pts = m.stats.points;
  const won = pts.filter((s) => s === 0).length;
  return {
    winner: m.winner,
    score: [...m.score],
    pointsLeft: won,
    points: pts.length,
    margin: m.score[0] - m.score[1],
    meanRally: mean(m.stats.rallies),
    replays: m.stats.replays,
    time: m.time,
  };
}

export function progress(label, i, n) {
  if (process.stdout.isTTY) process.stdout.write(`\r  ${label} ${i}/${n}   `);
  if (i === n && process.stdout.isTTY) process.stdout.write('\n');
}
