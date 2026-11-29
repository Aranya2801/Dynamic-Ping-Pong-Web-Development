// Experiment 4: which parts of the Legend bot actually make it strong?
// Take Legend, remove one thing at a time, play it against Expert and against
// the strongest simulated human.
import { LEVELS, humanParams } from '../src/core/ai.js';
import { save, figure, duel, wilson } from './common.js';
import { barChart } from './svg.js';

const L = LEVELS.legend;
export const VARIANTS = [
  { name: 'legend (full)', p: L },
  { name: 'no spin reading', p: { ...L, spinAware: false } },
  { name: 'no aiming', p: { ...L, aim: 0 } },
  { name: 'no prediction', p: { ...L, predict: 0, spinAware: false } },
  { name: 'reaction x3', p: { ...L, reaction: L.reaction * 3 } },
  { name: 'aim error x3', p: { ...L, noise: L.noise * 3, noiseGrowth: L.noiseGrowth * 3 } },
];

export function runAblation({ matches = 40, seed = 900 } = {}) {
  const opponents = [
    { name: 'vs expert bot', p: LEVELS.expert },
    { name: 'vs best simulated human', p: humanParams(1) },
  ];
  const rows = [];
  for (const v of VARIANTS) {
    const row = { name: v.name };
    for (const o of opponents) {
      let pts = 0;
      let tot = 0;
      for (let k = 0; k < matches; k++) {
        // variant plays on the right here so it's the "bot" like in the game
        const r = duel(o.p, v.p, seed + k, () => ({}));
        pts += r.points - r.pointsLeft;
        tot += r.points;
      }
      const [lo, hi] = wilson(pts, tot);
      row[o.name] = { rate: pts / tot, lo, hi, points: tot };
    }
    rows.push(row);
  }
  save('ablation.json', rows);
  figure('ablation.svg', barChart({
    title: 'Legend with one component removed: share of points it wins',
    yLabel: 'points won by the bot', groups: rows.map((r) => r.name),
    series: opponents.map((o, i) => ({ name: o.name, values: rows.map((r) => r[o.name].rate), color: ['#4292c6', '#d94801'][i] })),
    yMax: 1, W: 860,
  }));
  return rows;
}
