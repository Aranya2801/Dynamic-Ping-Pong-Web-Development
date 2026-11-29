// Experiment 2: are the five difficulty levels actually ordered, and how far
// apart are they? Then: which "human" skill range does each level suit?
import { LEVELS, LEVEL_NAMES, humanParams } from '../src/core/ai.js';
import { save, figure, duel, mean, progress } from './common.js';
import { heatmap, lineChart } from './svg.js';

// Bradley-Terry on point outcomes (MM algorithm), reported on the Elo scale.
// Points are a lot less noisy than whole matches.
function bradleyTerry(names, wins) {
  const n = names.length;
  let p = new Array(n).fill(1);
  for (let it = 0; it < 500; it++) {
    const next = p.map((_, i) => {
      let w = 0;
      let d = 0;
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const nij = wins[i][j] + wins[j][i];
        if (!nij) continue;
        w += wins[i][j];
        d += nij / (p[i] + p[j]);
      }
      return d ? Math.max(w, 0.5) / d : p[i];
    });
    const g = Math.exp(mean(next.map(Math.log)));
    p = next.map((v) => v / g);
  }
  // anchor rookie at 1000
  return p.map((v) => 1000 + 400 * Math.log10(v / p[0]));
}

export function runCalibration({ matches = 30, seed = 100 } = {}) {
  const n = LEVEL_NAMES.length;
  const pointWins = LEVEL_NAMES.map(() => new Array(n).fill(0));
  const matchRate = LEVEL_NAMES.map(() => new Array(n).fill(null));
  const pointRate = LEVEL_NAMES.map(() => new Array(n).fill(null));
  const rally = LEVEL_NAMES.map(() => new Array(n).fill(null));
  let replays = 0;
  let done = 0;
  const total = (n * (n - 1)) / 2;

  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const res = [];
      for (let k = 0; k < matches; k++) {
        // swap sides every other match so serving/side doesn't bias anything
        const flip = k % 2 === 1;
        const a = LEVELS[LEVEL_NAMES[flip ? j : i]];
        const b = LEVELS[LEVEL_NAMES[flip ? i : j]];
        const r = duel(a, b, seed + i * 1000 + j * 100 + k, () => ({}));
        const iPts = flip ? r.points - r.pointsLeft : r.pointsLeft;
        const iWon = flip ? r.winner === 1 : r.winner === 0;
        res.push({ iPts, jPts: r.points - iPts, iWon, rally: r.meanRally, decided: r.winner >= 0 });
        replays += r.replays;
      }
      const ip = res.reduce((s, r) => s + r.iPts, 0);
      const jp = res.reduce((s, r) => s + r.jPts, 0);
      pointWins[i][j] += ip;
      pointWins[j][i] += jp;
      const decided = res.filter((r) => r.decided);
      matchRate[i][j] = decided.filter((r) => r.iWon).length / (decided.length || 1);
      matchRate[j][i] = 1 - matchRate[i][j];
      pointRate[i][j] = ip / (ip + jp);
      pointRate[j][i] = jp / (ip + jp);
      rally[i][j] = rally[j][i] = mean(res.map((r) => r.rally).filter(Number.isFinite));
      progress('levels', ++done, total);
    }
  }

  const elo = bradleyTerry(LEVEL_NAMES, pointWins);
  figure('level_point_winrate.svg', heatmap({
    title: 'P(row wins a point against column)',
    rows: LEVEL_NAMES, cols: LEVEL_NAMES, values: pointRate,
  }));

  // simulated humans vs each level
  const skills = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
  const human = {};
  done = 0;
  for (const lv of LEVEL_NAMES) {
    human[lv] = skills.map((s, si) => {
      let pts = 0;
      let tot = 0;
      let mw = 0;
      for (let k = 0; k < matches; k++) {
        const r = duel(humanParams(s), LEVELS[lv], seed * 7 + si * 100 + k, () => ({}));
        pts += r.pointsLeft;
        tot += r.points;
        if (r.winner === 0) mw++;
      }
      return { skill: s, pointRate: pts / tot, matchRate: mw / matches };
    });
    progress('humans', ++done, LEVEL_NAMES.length);
  }

  // for each level, the skill band where the human wins 35-65% of points
  const bands = {};
  for (const lv of LEVEL_NAMES) {
    const ok = human[lv].filter((r) => r.pointRate >= 0.35 && r.pointRate <= 0.65).map((r) => r.skill);
    bands[lv] = ok.length ? [Math.min(...ok), Math.max(...ok)] : null;
  }

  figure('human_vs_levels.svg', lineChart({
    title: 'Simulated player vs each fixed level',
    xLabel: 'simulated player skill', yLabel: 'share of points won by player',
    series: LEVEL_NAMES.map((lv) => ({ name: lv, points: human[lv].map((r) => [r.skill, r.pointRate]) })),
    yMin: 0, yMax: 1, hline: 0.5,
  }));
  figure('human_vs_levels_match.svg', lineChart({
    title: 'Same thing, whole matches to 11',
    xLabel: 'simulated player skill', yLabel: 'matches won by player',
    series: LEVEL_NAMES.map((lv) => ({ name: lv, points: human[lv].map((r) => [r.skill, r.matchRate]) })),
    yMin: 0, yMax: 1, hline: 0.5,
  }));

  const result = { matches, levels: LEVEL_NAMES, elo, pointRate, matchRate, rally, replays, human, bands };
  save('calibration.json', result);
  return result;
}
