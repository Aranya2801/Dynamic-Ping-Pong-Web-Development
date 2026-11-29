// Experiment 3: does the adaptive opponent keep games close for everyone,
// and how should the step size eta be set?
import { Match } from '../src/core/match.js';
import { AIController, AdaptiveDifficulty, LEVELS, LEVEL_NAMES, humanParams } from '../src/core/ai.js';
import { PHYSICS } from '../src/core/config.js';
import { createRng } from '../src/core/rng.js';
import { save, figure, mean, summarize, progress } from './common.js';
import { lineChart, barChart } from './svg.js';

const SKILLS = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
const START = 0.35; // same default the game uses for a new player

function playAdaptive(humanSkill, cfg, seed, startSkill = START) {
  const dda = new AdaptiveDifficulty({ start: startSkill, eta: cfg.eta, gapGain: cfg.gapGain ?? 0.015 });
  const left = new AIController(humanParams(humanSkill), createRng(seed * 2 + 1), 0);
  const right = new AIController(dda.params(), createRng(seed * 2 + 2), 1);
  const m = new Match({ mode: 'sim', seed, controllers: [left, right], adaptive: dda });
  while (!m.over && m.time < 900) m.step(PHYSICS.dt);
  return { ...summarize(m), endSkill: dda.skill, trace: dda.history };
}

function playFixed(humanSkill, level, seed) {
  const left = new AIController(humanParams(humanSkill), createRng(seed * 2 + 1), 0);
  const right = new AIController(LEVELS[level], createRng(seed * 2 + 2), 1);
  const m = new Match({ mode: 'sim', seed, controllers: [left, right] });
  while (!m.over && m.time < 900) m.step(PHYSICS.dt);
  return summarize(m);
}

function aggregate(results) {
  const pts = results.reduce((s, r) => s + r.pointsLeft, 0);
  const tot = results.reduce((s, r) => s + r.points, 0);
  return {
    pointRate: pts / tot,
    matchRate: results.filter((r) => r.winner === 0).length / results.length,
    absMargin: mean(results.map((r) => Math.abs(r.margin))),
    close: results.filter((r) => Math.abs(r.margin) <= 2).length / results.length,
  };
}

export const CONDITIONS = [
  ...LEVEL_NAMES.map((l) => ({ name: l, fixed: l })),
  { name: 'adaptive eta=0.02', eta: 0.02 },
  { name: 'adaptive eta=0.06', eta: 0.06 },
  { name: 'adaptive eta=0.06, no gap term', eta: 0.06, gapGain: 0 },
  { name: 'adaptive eta=0.15', eta: 0.15 },
  { name: 'adaptive eta=0.30', eta: 0.3 },
];

export function runAdaptive({ matches = 30, sessions = 12, seed = 500 } = {}) {
  // --- A: one match from a cold start, every condition x every skill
  const table = {};
  let done = 0;
  for (const c of CONDITIONS) {
    table[c.name] = SKILLS.map((s, si) => {
      const rs = [];
      for (let k = 0; k < matches; k++) {
        const sd = seed + si * 1000 + k;
        rs.push(c.fixed ? playFixed(s, c.fixed, sd) : playAdaptive(s, c, sd));
      }
      return { skill: s, ...aggregate(rs), endSkill: c.fixed ? null : mean(rs.map((r) => r.endSkill)) };
    });
    progress('conditions', ++done, CONDITIONS.length);
  }

  const summary = CONDITIONS.map((c) => {
    const rows = table[c.name];
    return {
      name: c.name,
      meanAbsMargin: mean(rows.map((r) => r.absMargin)),
      closeShare: mean(rows.map((r) => r.close)),
      worstPointRate: Math.min(...rows.map((r) => Math.min(r.pointRate, 1 - r.pointRate))),
      skillsInBand: rows.filter((r) => r.pointRate >= 0.4 && r.pointRate <= 0.6).length,
    };
  });

  const shown = ['rookie', 'pro', 'legend', 'adaptive eta=0.15'];
  figure('adaptive_point_rate.svg', lineChart({
    title: 'Points won by the player, one match from a cold start',
    xLabel: 'simulated player skill', yLabel: 'share of points won',
    series: shown.map((n, i) => ({
      name: n, dash: n.startsWith('adaptive') ? false : true,
      color: n.startsWith('adaptive') ? '#d62728' : ['#9ecae1', '#4292c6', '#08519c'][i],
      points: table[n].map((r) => [r.skill, r.pointRate]),
    })),
    yMin: 0, yMax: 1, hline: 0.5,
  }));
  figure('adaptive_close_games.svg', barChart({
    title: 'Matches decided by 2 points or fewer (avg over all skills)',
    yLabel: 'share of matches', groups: summary.map((s) => s.name.replace('adaptive eta=0', 'A ').replace(', no gap term', '*')),
    series: [{ name: 'close matches', values: summary.map((s) => s.closeShare), color: '#4292c6' }],
    yMax: 1, W: 820,
  }));

  // --- B: a player keeps coming back. Skill carries over between matches
  // like it does in the browser (localStorage).
  const sessionRes = {};
  for (const eta of [0.02, 0.06, 0.15, 0.3]) {
    const perMatch = Array.from({ length: 6 }, () => []);
    for (const s of SKILLS) {
      for (let k = 0; k < sessions; k++) {
        let start = START;
        for (let g = 0; g < 6; g++) {
          const r = playAdaptive(s, { eta }, seed * 3 + Math.round(s * 100) * 97 + k * 13 + g, start);
          start = r.endSkill;
          perMatch[g].push(Math.abs(r.pointsLeft / r.points - 0.5));
        }
      }
    }
    sessionRes[eta] = perMatch.map(mean);
    progress('sessions', Object.keys(sessionRes).length, 4);
  }
  figure('adaptive_sessions.svg', lineChart({
    title: 'Repeat visits: how far from 50/50 each match is',
    xLabel: 'match number (skill carried over)', yLabel: 'mean |player point share - 0.5|',
    series: Object.entries(sessionRes).map(([eta, v]) => ({ name: `eta = ${eta}`, points: v.map((x, i) => [i + 1, x]) })),
    yMin: 0,
  }));

  // --- C: a player who improves. Skill goes 0.1 -> 0.9 across 10 matches.
  const learning = {};
  for (const eta of [0.02, 0.06, 0.15]) {
    let start = START;
    const trace = [];
    const shares = [];
    for (let g = 0; g < 10; g++) {
      const s = 0.1 + (0.8 * g) / 9;
      const r = playAdaptive(s, { eta }, seed * 5 + g, start);
      start = r.endSkill;
      trace.push(...(trace.length ? r.trace.slice(1) : r.trace));
      shares.push(r.pointsLeft / r.points);
    }
    learning[eta] = { trace, shares };
  }
  figure('adaptive_learning_player.svg', lineChart({
    title: 'Bot skill while the player improves over 10 matches',
    xLabel: 'points played', yLabel: 'adaptive bot skill',
    series: Object.entries(learning).map(([eta, v]) => ({ name: `eta = ${eta}`, markers: false, points: v.trace.map((y, i) => [i, y]) })),
    yMin: 0, yMax: 1,
  }));

  const result = { matches, sessions, start: START, table, summary, sessionRes, learning: Object.fromEntries(Object.entries(learning).map(([k, v]) => [k, { shares: v.shares, finalSkill: v.trace.at(-1), points: v.trace.length - 1 }])) };
  save('adaptive.json', result);
  return result;
}
