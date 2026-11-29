import { Match } from '../core/match.js';
import { AIController, AdaptiveDifficulty, LEVELS } from '../core/ai.js';
import { POWERUPS } from '../core/powerups.js';
import { createRng } from '../core/rng.js';
import { Renderer } from './renderer.js';
import { Particles } from './particles.js';
import { Sound } from './audio.js';
import { Input } from './input.js';
import { store } from './storage.js';
import { drawMatchChart } from './chart.js';

const $ = (s) => document.querySelector(s);
const canvas = $('#court');
const renderer = new Renderer(canvas);
const particles = new Particles();
const input = new Input(canvas);
let settings = store.settings();
const sound = new Sound(settings.volume / 100);

let match = null;
let adaptive = null;
let state = 'menu'; // menu | playing | paused | over
let last = performance.now();
let fps = 60;

// ---------- screens ----------

const screens = ['menu', 'settings', 'history', 'pause', 'over'];
function show(name) {
  for (const s of screens) $(`#screen-${s}`).hidden = s !== name;
  $('#hud').hidden = name !== null;
}

function syncControls() {
  document.querySelectorAll('.seg').forEach((seg) => {
    const key = seg.dataset.setting;
    seg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.value === String(settings[key])));
  });
  document.querySelectorAll('[data-setting]:not(.seg)').forEach((el) => {
    const v = settings[el.dataset.setting];
    if (el.type === 'checkbox') el.checked = !!v;
    else el.value = String(v);
  });
  $('#field-level').style.visibility = settings.mode === 'ai' ? 'visible' : 'hidden';
}

document.querySelectorAll('.seg').forEach((seg) => {
  seg.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    settings[seg.dataset.setting] = btn.dataset.value;
    store.saveSettings(settings);
    syncControls();
  });
});

document.querySelectorAll('[data-setting]:not(.seg)').forEach((el) => {
  el.addEventListener('change', () => {
    const k = el.dataset.setting;
    settings[k] = el.type === 'checkbox' ? el.checked : el.type === 'range' || k === 'pointsToWin' ? Number(el.value) : el.value;
    if (k === 'volume') sound.setVolume(settings.volume / 100);
    store.saveSettings(settings);
  });
});

document.querySelectorAll('[data-back]').forEach((b) => b.addEventListener('click', () => show('menu')));
$('#btn-play').addEventListener('click', start);
$('#btn-settings').addEventListener('click', () => show('settings'));
$('#btn-history').addEventListener('click', () => {
  renderHistory();
  show('history');
});
$('#btn-resume').addEventListener('click', resume);
$('#btn-restart').addEventListener('click', start);
$('#btn-quit').addEventListener('click', toMenu);
$('#btn-again').addEventListener('click', start);
$('#btn-menu').addEventListener('click', toMenu);
$('#btn-reset').addEventListener('click', () => {
  if (!confirm('Delete saved settings and match history?')) return;
  store.clear();
  settings = store.settings();
  syncControls();
});

input.on('key', (k) => {
  if (k === 'p' || k === 'escape') {
    if (state === 'playing') pause();
    else if (state === 'paused') resume();
  } else if (k === 'r' && (state === 'playing' || state === 'paused')) {
    start();
  } else if ((k === 'enter' || k === ' ') && (state === 'menu' || state === 'over')) {
    if (!$('#screen-menu').hidden || state === 'over') start();
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && state === 'playing') pause();
});

// ---------- game flow ----------

function start() {
  sound.unlock();
  particles.clear();
  renderer.trails = [];
  const seed = (Math.random() * 2 ** 31) | 0;
  const rng = createRng(seed);
  const mode = settings.mode;
  adaptive = null;

  let right = null;
  if (mode === 'ai') {
    if (settings.level === 'adaptive') {
      adaptive = new AdaptiveDifficulty({ start: store.lastSkill() });
      right = new AIController(adaptive.params(), createRng(seed ^ 0x9e37), 1);
    } else {
      right = new AIController(LEVELS[settings.level], createRng(seed ^ 0x9e37), 1);
    }
  }

  match = new Match({
    mode,
    rng,
    pointsToWin: settings.pointsToWin,
    powerups: settings.powerups && (mode === 'ai' || mode === 'pvp'),
    controllers: [null, right],
    adaptive,
  });
  state = 'playing';
  show(null);
  updateHud();
}

function pause() {
  state = 'paused';
  show('pause');
}

function resume() {
  state = 'playing';
  last = performance.now();
  show(null);
}

function toMenu() {
  state = 'menu';
  match = null;
  syncControls();
  show('menu');
}

function finish() {
  state = 'over';
  const m = match;
  const s = m.stats;
  const avg = s.rallies.length ? s.rallies.reduce((a, b) => a + b, 0) / s.rallies.length : 0;
  let title;
  if (m.isWallMode) title = m.mode === 'survival' ? `Survived ${m.time.toFixed(1)}s` : 'Practice over';
  else if (m.mode === 'pvp') title = m.winner === 0 ? 'Left player wins' : 'Right player wins';
  else title = m.winner === 0 ? 'You win' : 'Bot wins';
  $('#over-title').textContent = title;

  const cells = m.isWallMode
    ? [['Returns', s.returns], ['Longest rally', s.longestRally], ['Top speed', `${s.maxSpeed.toFixed(0)}`], ['Time', `${m.time.toFixed(0)}s`]]
    : [['Score', `${m.score[0]} - ${m.score[1]}`], ['Longest rally', s.longestRally], ['Avg rally', avg.toFixed(1)], ['Top speed', `${s.maxSpeed.toFixed(0)}`]];
  $('#over-stats').innerHTML = cells.map(([k, v]) => `<div><b>${v}</b><small>${k}</small></div>`).join('');

  drawMatchChart($('#over-chart'), m, adaptive);
  if (adaptive) $('#over-note').textContent = 'bars: hits per rally (orange = bot won the point) · line: bot skill after each point';
  else if (m.isWallMode) $('#over-note').textContent = 'your returns before each miss';
  else $('#over-note').textContent = 'hits per rally (orange = right side won the point)';

  store.addMatch({
    date: Date.now(),
    mode: m.mode,
    level: m.mode === 'ai' ? settings.level : null,
    score: m.isWallMode ? [s.returns, 0] : m.score,
    won: m.mode === 'ai' ? m.winner === 0 : null,
    longest: s.longestRally,
    avgRally: +avg.toFixed(2),
    time: Math.round(m.time),
    endSkill: adaptive ? +adaptive.skill.toFixed(3) : null,
  });
  sound.win(m.mode !== 'ai' || m.winner === 0);
  show('over');
}

function updateHud() {
  if (!match) return;
  const m = match;
  const label = { ai: 'vs bot', pvp: '2 players', practice: 'practice', survival: 'survival' }[m.mode];
  let right = '';
  if (m.mode === 'ai') right = settings.level === 'adaptive' && adaptive ? `adaptive · ${(adaptive.skill * 100).toFixed(0)}%` : settings.level;
  const fx = m.powerups ? m.powerups.effects.map((e) => `${POWERUPS[e.kind].label} (${e.side ? 'R' : 'L'})`).join(', ') : '';
  $('#hud-left').textContent = label;
  $('#hud-mid').textContent = fx;
  $('#hud-right').textContent = right;
}

function handleEvents(events) {
  for (const e of events) {
    switch (e.type) {
      case 'hit': {
        const edge = Math.abs(e.offset) > 0.85;
        sound.hit(e.speed, edge);
        particles.burst(e.x, e.y, edge ? 14 : 7, edge ? '#ff6b3d' : '#e9e6df', 160 + e.speed * 0.1, e.side === 0 ? 1 : -1);
        renderer.kick(edge ? 5 : 1.5);
        break;
      }
      case 'wall':
        sound.wall();
        particles.burst(e.x, e.y, 4, '#8a8f99', 90);
        break;
      case 'score':
      case 'miss':
        sound.score(e.type === 'score' && (match.mode !== 'ai' || e.side === 0));
        renderer.kick(8);
        renderer.flash = 1;
        break;
      case 'powerup':
        sound.pickup();
        particles.burst(e.x, e.y, 22, POWERUPS[e.kind].color, 240);
        break;
      case 'shield':
        sound.wall();
        renderer.kick(4);
        break;
      default:
        break;
    }
  }
}

// ---------- main loop ----------

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  fps += (1 / Math.max(dt, 1e-3) - fps) * 0.05;

  let alpha = 1;
  if (match && state === 'playing') {
    const two = match.mode === 'pvp';
    const intents = [input.intent(0, match.paddles[0], two), two ? input.intent(1, match.paddles[1], true) : 0];
    alpha = match.advance(dt, intents);
    const ev = match.drainEvents();
    if (ev.length) {
      handleEvents(ev);
      updateHud();
    }
    if (match.over) finish();
  }
  if (state !== 'paused') particles.update(dt);

  renderer.draw(match || attract, alpha, {
    trail: settings.trail,
    shake: settings.shake,
    debug: settings.debug,
    fps,
    skill: adaptive ? adaptive.skill : null,
  }, particles, dt);

  if (!match) {
    attract.advance(dt, [0, 0]);
    attract.drainEvents();
    if (attract.over) attract = makeAttract();
  }
  requestAnimationFrame(frame);
}

// two bots playing behind the menu
function makeAttract() {
  const r = createRng((Math.random() * 1e9) | 0);
  return new Match({
    mode: 'sim',
    rng: r,
    pointsToWin: 99,
    controllers: [new AIController(LEVELS.pro, r, 0), new AIController(LEVELS.expert, r, 1)],
  });
}
let attract = makeAttract();

// ---------- history ----------

function renderHistory() {
  const h = store.history();
  const vsBot = h.filter((m) => m.mode === 'ai');
  const wins = vsBot.filter((m) => m.won).length;
  const longest = h.reduce((a, m) => Math.max(a, m.longest || 0), 0);
  $('#history-summary').innerHTML = [
    ['Matches', h.length],
    ['Win rate vs bot', vsBot.length ? `${Math.round((wins / vsBot.length) * 100)}%` : '-'],
    ['Longest rally', longest],
    ['Adaptive level', `${Math.round(store.lastSkill() * 100)}%`],
  ].map(([k, v]) => `<div><b>${v}</b><small>${k}</small></div>`).join('');

  if (!h.length) {
    $('#history-table').innerHTML = '<tr><td>No matches yet.</td></tr>';
    return;
  }
  const rows = h.map((m) => {
    const d = new Date(m.date);
    const res = m.won == null ? '' : m.won ? 'win' : 'loss';
    const score = m.mode === 'practice' || m.mode === 'survival' ? `${m.score[0]} returns` : `${m.score[0]} - ${m.score[1]}`;
    return `<tr><td>${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td>
      <td>${m.mode}${m.level ? ' / ' + m.level : ''}</td><td class="${res}">${score}</td>
      <td>${m.longest}</td><td>${m.time}s</td></tr>`;
  });
  $('#history-table').innerHTML = '<tr><th>When</th><th>Mode</th><th>Result</th><th>Best rally</th><th>Length</th></tr>' + rows.join('');
}

syncControls();
show('menu');
requestAnimationFrame(frame);
