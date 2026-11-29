// All units are pixels and seconds. Moving things "per frame" (like a lot of
// canvas tutorials do) makes the ball literally faster on a 144Hz monitor, so
// everything here is per second and the sim runs on a fixed step.

export const COURT = { w: 960, h: 540 };

export const PADDLE = {
  w: 14,
  h: 96,
  inset: 36,        // gap between court edge and the paddle's back
  maxSpeed: 640,    // px/s
  accel: 7000,      // px/s^2, so paddles feel snappy but not teleporting
};

export const BALL = {
  r: 8,
  serveSpeed: 430,
  minSpeed: 360,
  maxSpeed: 1750,
  speedup: 1.045,   // per paddle hit
  maxBounce: (60 * Math.PI) / 180,
};

export const PHYSICS = {
  dt: 1 / 120,          // fixed simulation step
  curve: 0.085,         // how strongly spin bends the ball (rad per spin unit per s)
  spinDecay: 0.9,       // exponential decay rate, 1/s
  spinTransfer: 0.011,  // paddle velocity -> spin
  maxSpin: 9,
  wallSpinKeep: 0.6,
  drag: 0.015,
};

export const MATCH = {
  pointsToWin: 11,
  winByTwo: true,
  serveDelay: 0.8,
  maxRallyHits: 400,   // only matters for bot-vs-bot sims; replays the point
};
