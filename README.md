# Dynamic Ping Pong

[![Live demo](https://img.shields.io/badge/live%20demo-play%20now-ff6b35)](https://aranya2801.github.io/Dynamic-Ping-Pong-Web-Development/)

Pong in the browser, written in plain JavaScript with no libraries and no build
step. I added spin, five bot levels, and an **adaptive opponent** that changes its
skill between points so that games stay close whatever your level.

The game logic runs without a browser, so I could also play tens of thousands of
bot-vs-bot matches in Node and measure things: whether the ball goes through
paddles at low frame rates, whether the difficulty levels are actually in order,
and how the adaptive bot should be tuned. The write-up is in
**[research/RESULTS.md](research/RESULTS.md)**.

**Live demo:** [aranya2801.github.io/Dynamic-Ping-Pong-Web-Development](https://aranya2801.github.io/Dynamic-Ping-Pong-Web-Development/)
(runs in the browser, works on phones too)

[![menu](docs/menu.png)](https://aranya2801.github.io/Dynamic-Ping-Pong-Web-Development/)

## Running it

It's a static site, but it uses ES modules, which browsers won't load from
`file://`. You need some kind of local server:

```bash
git clone https://github.com/Aranya2801/Dynamic-Ping-Pong-Web-Development.git
cd Dynamic-Ping-Pong-Web-Development
python3 -m http.server 8080      # or: npx serve .
# open http://localhost:8080
```

Tests and experiments only need Node 18+ (no `npm install`, there are no dependencies):

```bash
npm test                 # unit tests (node:test)
npm run research:quick   # all experiments, small samples (~30 s)
npm run research         # full run, regenerates research/figures and research/out
```

## Controls

| | |
|---|---|
| `W` / `S` | left paddle (arrow keys also work in 1-player modes) |
| `↑` / `↓` | right paddle in 2-player mode |
| mouse | move over the court to steer your paddle, press a key to switch back |
| touch | drag on your half of the court (both halves in 2-player mode) |
| `P` / `Esc` | pause |
| `R` | restart |

## Modes

- **vs Bot**: Rookie, Amateur, Pro, Expert, Legend, or **Adaptive**. The adaptive
  bot remembers where it ended up (localStorage), so the next match starts at your level.
- **2 Players**: same keyboard, or two thumbs on a tablet.
- **Practice**: a wall on the other side, no score.
- **Survival**: three lives, and the ball gets faster every 10 seconds.

Power-ups (can be turned off in Settings) appear in the middle of the court, and
whoever hit the ball last gets them: big paddle, shrink the other paddle, slow ball,
fast ball, multi-ball, shield, freeze.

There's a debug overlay in Settings that shows FPS, ball speed and spin, the bot's
predicted intercept, and the adaptive bot's current skill.

## How it works

```
src/core/         no DOM, runs in Node too
  config.js       every tuning constant in one place
  physics.js      ball/paddle movement, spin, swept collision, intercept prediction
  ai.js           bot controller, the 5 levels, AdaptiveDifficulty, simulated players
  match.js        rules, scoring, modes, serve, fixed-step loop
  powerups.js
  rng.js          seeded RNG so a match can be replayed exactly
src/game/         browser only
  main.js         menus, game loop, wiring
  renderer.js     canvas drawing (with interpolation between physics steps)
  particles.js    pooled particles
  audio.js        Web Audio, all sounds are generated
  input.js        keyboard, mouse, touch
  storage.js      settings + match history in localStorage
  chart.js        the little post-match chart
research/         the experiments (see RESULTS.md)
tests/
```

A few decisions that are worth explaining:

**Fixed time step.** Physics always runs at 120 steps per second. The browser
frame loop just runs as many steps as fit in the frame time, then draws
in between the last two states. Speeds are in px/s, not px/frame, so the game
plays the same at 30 fps and at 144 fps. Bots also get the same number of
decisions per second on every machine.

**Swept collision.** Instead of asking "is the ball overlapping the paddle?"
after it moves, the game checks where the ball's path crossed the paddle's face
during the step. With the overlap check, about 40% of fast shots went through
the paddle at 30 fps (experiment 1 in RESULTS.md).

**Bots are just numbers.** Every bot is the same controller with 7 parameters:
reaction delay, speed, aiming error, how much the error grows when it has to read
the ball further ahead, whether it predicts bounces, whether it accounts for spin,
and how often it goes for an angled shot. The reaction delay is real: the bot
sees the ball as it was `reaction` seconds ago. Lower levels don't predict
wall bounces, which is why a sharp angle beats them.

**Spin.** Moving the paddle as you hit puts spin on the ball, and spin turns the
velocity vector a little each step (it doesn't add speed). The ball has a small
arc drawn on it that rotates so you can see the spin.

**Adaptive difficulty.** After every point:
`skill += eta * (playerWonPoint - 0.5)`, plus a small extra push when the score
gap reaches 4. `skill` blends every bot parameter between Rookie and Legend. It
only changes between points, never in the middle of a rally. The step size
(`eta = 0.15`) was chosen from experiment 3.

## Results in short

From [research/RESULTS.md](research/RESULTS.md):

- The naive overlap check lets **40% of shots at 1600 px/s tunnel through at
  30 fps** (22% at 1200). With fixed sub-steps or the swept test it's 0% at every
  speed I tried.
- The five levels are strictly ordered on points (ratings 1000 / 1144 / 1298 / 1415 / 1733),
  but Legend is a big step above Expert.
- Each fixed level is only a fair match (35-65% of points) for a narrow band of
  simulated players. Over a whole match, small per-point edges become near-certain wins or losses.
- Across all simulated skill levels, the adaptive bot (eta 0.15) gives **35% close
  matches vs 10-16% for the best fixed levels**, and the average final score gap drops
  from 6-10 points to 3.6. Higher eta gets closer games but makes the bot visibly
  jump around after each point.
- Ablation: Legend's "aim for the edge" behaviour is the only reason it ever misses.
  Without it, it didn't lose a point.

The experiments use simulated players, not real people. The limitations are
listed at the end of RESULTS.md.

![gameplay](docs/gameplay.png)

## Ideas / todo

- [ ] warm-up schedule for the adaptive bot (big steps for a new player's first points, then smaller)
- [ ] a level between Expert and Legend
- [ ] online 2-player (WebRTC data channel, the sim is already deterministic)
- [ ] replays: store seed + inputs, the match can be re-simulated exactly
- [ ] log real matches (opt-in) to check the simulated-player results

## License

MIT, see [LICENSE](LICENSE).

Aranya Ghosh · [aranyaghosh.org](https://aranyaghosh.org)
