# Experiments

The game logic in `src/core/` never touches the DOM, so I can run thousands of
matches in Node with no browser. Everything below comes from

```bash
node research/run.js          # takes a few minutes
node research/run.js --quick  # small samples, ~30 s, numbers will be noisier
```

Every run is seeded, so the same command gives the same numbers. Raw output is in
`research/out/*.json` and the charts are in `research/figures/`.

There are four experiments:

1. Collision: does the ball go through paddles at high speed or low frame rate?
2. Calibration: are the five bot levels actually in order, and how far apart are they?
3. Adaptive difficulty: does the adaptive bot keep games close, and what step size should it use?
4. Ablation: which parts of the Legend bot make it strong?

> **Big caveat.** Experiments 2-4 use *simulated* players. A "human" here is my
> bot controller with human-like settings: slower reactions (0.17-0.30 s),
> and aiming error that grows the further ahead it has to guess
> (`humanParams()` in `src/core/ai.js`). That's a hand-made model, not
> something fitted to real players, and this is not a user study. The point of
> the simulation is to compare designs *against each other* under the same
> assumptions, not to say how real people will feel.

---

## 1. Tunneling

**Question.** The ball moves `speed × dt` each step. If that's bigger than paddle
width + ball diameter (14 + 16 = 30 px), the usual "is the ball overlapping the
paddle?" check can skip right past it. How often does that actually happen?

**Setup.** Put a paddle exactly where the ball will arrive (so every shot
*should* be a hit), fire the ball from mid court, count shots that come out the
back. Frame times jitter ±15% like a real browser. 3000 shots per cell.

Three versions of the update:

- **discrete / per frame**: one step per frame, then check overlap. This is what
  most canvas pong tutorials do.
- **discrete / fixed 120 Hz**: same overlap check, but physics runs in fixed
  1/120 s sub-steps no matter what the frame rate is.
- **swept / per frame**: one step per frame, but check where the ball's path
  *crosses* the paddle face instead of where it ends up.

![tunneling](figures/tunneling.svg)

Percentage of shots that went through:

| ball speed (px/s) | 400 | 800 | 1200 | 1600 | 2000 | 2400 | 3000 |
|---|---|---|---|---|---|---|---|
| discrete, 30 fps | 0 | 0 | 21.5 | 39.9 | 54.2 | 61.0 | 68.3 |
| discrete, 60 fps | 0 | 0 | 0 | 0 | 7.7 | 21.7 | 36.6 |
| discrete, 144 fps | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| discrete, fixed 120 Hz (any fps) | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| swept (any fps) | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

**What this means.** The game's top speed is 1750 px/s. With the naive code,
someone on a laptop that drops to 30 fps would see about 40% of fast shots
go through their paddle. On a 144 Hz monitor it never happens, which is
why this kind of bug is easy to miss if you only test on a fast machine.

Fixed sub-steps fix it up to about 30 px per step (≈ 3600 px/s at 120 Hz).
The swept test fixes it for any speed. The game uses **both**: fixed 120 Hz
steps, so the game plays the same on every monitor (the bots get the same
number of decisions per second, and replays come out identical), plus the
swept test, so speed power-ups can never break it.

---

## 2. Are the levels in order?

**Setup.** Round robin between the 5 levels, 40 matches to 11 for each pair,
sides swapped every match. I fitted a Bradley-Terry model on **points**
instead of matches. Match results are nearly all 100% or 0% between
neighbouring levels, so points are much more informative.

![level matrix](figures/level_point_winrate.svg)

| level | rating (rookie = 1000) | gap to the level below |
|---|---|---|
| rookie | 1000 | - |
| amateur | 1144 | +144 |
| pro | 1298 | +154 |
| expert | 1415 | +117 |
| legend | 1733 | **+318** |

The order is strict (every level beats every level below it on points), and
the first four are spaced fairly evenly. Legend is way out on its own. That's
partly on purpose (it's meant to be nearly unbeatable), but it does mean there's
a gap between Expert and Legend where a sixth level could go.

Average rally length (hits per point) grows quickly with level: rookie-vs-amateur
rallies average 2.2 hits, expert-vs-legend average 70.8. In 14 of the 400 matches
a single rally hit the 400-hit cap and the point was replayed.

### Which level suits whom?

Then I played each level against simulated players with skill from 0 to 1:

![human vs levels](figures/human_vs_levels.svg)

The skill range where the player wins 35-65% of points against each level:

| level | suits simulated skill |
|---|---|
| rookie | 0.0 - 0.3 |
| amateur | 0.2 - 0.6 |
| pro | 0.6 - 0.9 |
| expert | 0.9 - 1.0 |
| legend | nobody |

Every fixed level is only a fair match for a narrow band of players. Over a
whole match it's even harsher, because small per-point edges add up over 11+
points ([match-level chart](figures/human_vs_levels_match.svg)). A player who wins
40% of points loses almost every match. That's the reason for experiment 3.

---

## 3. Adaptive difficulty

**How it works.** The adaptive bot has one number, `skill` from 0 to 1, which
blends every bot parameter between Rookie (0) and Legend (1). After each
point (never during a rally, which would feel like cheating) it updates:

```
skill <- skill + eta * (playerWonPoint - 0.5)          // aim for 50% of points
        + 0.015 * sign(gap)   if |score gap| >= 4      // react faster to a blowout
```

It's a basic stochastic-approximation update. If the player wins more than half
the points, the bot gets better, and the other way round. The end skill is saved
in localStorage, so the next match starts where the last one finished.

The only real design choice is **eta**, the step size. Small eta is smooth but
slow. Big eta reacts fast but the bot visibly jumps around.

### 3a. One match from a cold start

Every simulated skill level (0, 0.1, ..., 1) plays 30 matches against every
fixed level and every adaptive setting. The adaptive bot starts at 0.35 like a
new player in the browser.

| opponent | mean \|final score gap\| | matches decided by ≤2 | skills with 40-60% point share | worst point share |
|---|---|---|---|---|
| rookie | 6.87 | 13% | 3/11 | 0.04 |
| amateur | 6.06 | 16% | 3/11 | 0.11 |
| pro | 6.72 | 12% | 3/11 | 0.12 |
| expert | 7.64 | 10% | 1/11 | 0.09 |
| legend | 10.32 | 0% | 0/11 | 0.01 |
| adaptive, eta 0.02 | 5.18 | 22% | 4/11 | 0.15 |
| adaptive, eta 0.06 | 4.64 | 27% | 5/11 | 0.21 |
| adaptive, eta 0.06, no gap term | 5.00 | 22% | 4/11 | 0.18 |
| **adaptive, eta 0.15** (game default) | **3.61** | **35%** | **7/11** | **0.35** |
| adaptive, eta 0.30 | 3.01 | 54% | 9/11 | 0.37 |

("worst point share" = how lopsided the most lopsided skill level was. 0.5 would be perfect.)

![adaptive point share](figures/adaptive_point_rate.svg)
![close games](figures/adaptive_close_games.svg)

Every adaptive setting beats every fixed level on every column. The gap term
helps a bit (0.06 with it vs without: 27% vs 22% close games).

### 3b. Coming back for more matches

The cold-start numbers above aren't really fair to small eta, since 11 points
isn't enough time to get anywhere. So here each simulated player plays 6
matches in a row, with the skill carried over (10 sessions per skill level).
The chart shows how far from 50/50 the points were in each match:

![sessions](figures/adaptive_sessions.svg)

| eta | match 1 | match 2 | match 6 |
|---|---|---|---|
| 0.02 | 0.183 | 0.121 | 0.095 |
| 0.06 | 0.158 | 0.087 | 0.085 |
| 0.15 | 0.107 | 0.073 | 0.077 |
| 0.30 | 0.086 | 0.068 | 0.079 |

From match 2 on, **0.15 and 0.30 are the same** (about 0.07-0.08 off 50/50,
which is mostly just the luck of 20ish points). The only place 0.30 wins is
the very first match.

### 3c. A player who gets better

Here the simulated player's skill goes from 0.1 to 0.9 over 10 matches.

![learning player](figures/adaptive_learning_player.svg)

All three settings follow the player up. But look at eta 0.15: it swings by
0.3-0.4 within a few points, sometimes hitting 0. Each point moves the skill
by `eta / 2`, so that's 7.5% of the whole Rookie-to-Legend range per point at
0.15, and 15% at 0.30. At that size you would probably notice: lose a point
and the bot gets clearly sloppier straight away, which is the "rubber-band"
feeling people complain about in racing games.

**What I picked:** eta = 0.15. After the first match it's as good as 0.30,
and the bot moves half as much per point. eta = 0.06 is the "smoother but a bit
slower" option if the swings bother you. An obvious improvement would be a big
eta for the first ~10 points of a brand new player, then smaller. I haven't done
that yet.

---

## 4. What makes Legend strong?

Take Legend, change one thing, and play it against Expert and against the best
simulated player (skill 1.0). 40 matches each; brackets in the JSON are 95%
Wilson intervals, about ±0.03-0.04 here.

![ablation](figures/ablation.svg)

| variant | points won vs expert | vs best sim. player |
|---|---|---|
| legend (full) | 0.85 | 0.88 |
| no spin reading | 0.88 | 0.88 |
| no aiming | **1.00** | **1.00** |
| no prediction (just chase the ball) | 0.24 | 0.15 |
| 3× slower reaction | 0.63 | 0.63 |
| 3× aiming error | 0.22 | 0.14 |

The surprises:

- **Aiming makes the bot weaker.** Without it, Legend didn't lose a single point.
  Aiming means deliberately hitting with the edge of the paddle to get a sharp
  angle, and at Legend's accuracy that's the only way it ever misses. So in
  practice `aim` is a risk knob, and it's the main thing that makes the top
  levels beatable. I've left it in because a bot that never misses is no fun,
  but it should probably be renamed to something like `risk`.
- **Spin reading doesn't matter** (0.85 vs 0.88, inside the error bars). Spin
  in this game comes from moving your paddle as you hit, and the curve is
  small enough that the simple straight-line prediction is nearly as good.
  Either spin should be stronger or the spin-aware prediction (which costs
  some CPU) isn't worth it.
- Prediction and accuracy matter by far the most. Reaction time matters less
  than I expected.

---

## Limitations / things I'd do next

- Simulated players are not people. The next step is logging real matches
  (the game already keeps point-by-point history in localStorage) and checking
  that the adaptive bot really lands near 50% for real players.
- 50% of points is a guess at "fun". Some people would rather win most of the
  time. `target` is a parameter of `AdaptiveDifficulty`, but there's no UI for it yet.
- Only one kind of adaptation was tried (a single global skill value). Changing
  specific weaknesses (e.g. "this player is bad at high balls") would be more
  interesting.
- The 400-hit rally cap only matters for bot-vs-bot games, but it does nudge the
  expert/legend numbers a little.
