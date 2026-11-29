// localStorage can throw (Safari private mode, storage full, sandboxed iframe)
// so every access is wrapped. If it fails the game still works, it just
// won't remember anything.
const KEY = 'dpp.v1';

export const DEFAULT_SETTINGS = {
  mode: 'ai',
  level: 'adaptive',
  pointsToWin: 11,
  powerups: true,
  trail: true,
  shake: true,
  debug: false,
  volume: 60,
};

function read() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}

function write(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* ignore */
  }
}

export const store = {
  settings() {
    return { ...DEFAULT_SETTINGS, ...(read().settings || {}) };
  },
  saveSettings(s) {
    const d = read();
    d.settings = s;
    write(d);
  },
  history() {
    return read().history || [];
  },
  addMatch(m) {
    const d = read();
    d.history = [m, ...(d.history || [])].slice(0, 40);
    // remember where the adaptive bot ended up so next game starts there
    if (m.endSkill != null) d.skill = m.endSkill;
    write(d);
  },
  lastSkill() {
    const s = read().skill;
    return typeof s === 'number' ? s : 0.35;
  },
  clear() {
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
  },
};
