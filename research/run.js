// node research/run.js            full run (takes a few minutes)
// node research/run.js --quick    small sample sizes, just to check it works
// node research/run.js tunneling  run only one experiment
import { runTunneling } from './tunneling.js';
import { runCalibration } from './calibration.js';
import { runAdaptive } from './adaptive.js';
import { runAblation } from './ablation.js';

const args = process.argv.slice(2);
const quick = args.includes('--quick');
const only = args.filter((a) => !a.startsWith('--'));
const want = (name) => !only.length || only.includes(name);

const t0 = Date.now();
const lap = (name) => console.log(`${name} done in ${((Date.now() - t0) / 1000).toFixed(1)}s`);

if (want('tunneling')) {
  const rows = runTunneling({ trials: quick ? 300 : 3000 });
  const worst = rows.filter((r) => r.method === 'discrete/frame' && r.fps === 30);
  console.log('discrete @30fps tunnel rate by speed:', worst.map((r) => `${r.speed}:${(r.rate * 100).toFixed(1)}%`).join(' '));
  lap('tunneling');
}
if (want('calibration')) {
  const r = runCalibration({ matches: quick ? 6 : 40 });
  console.log('elo:', r.levels.map((l, i) => `${l}=${r.elo[i].toFixed(0)}`).join(' '));
  lap('calibration');
}
if (want('adaptive')) {
  const r = runAdaptive({ matches: quick ? 4 : 30, sessions: quick ? 2 : 10 });
  for (const s of r.summary) console.log(`${s.name.padEnd(32)} |margin| ${s.meanAbsMargin.toFixed(2)}  close ${(s.closeShare * 100).toFixed(0)}%  skills in 40-60 band ${s.skillsInBand}/11`);
  lap('adaptive');
}
if (want('ablation')) {
  runAblation({ matches: quick ? 6 : 40 });
  lap('ablation');
}
