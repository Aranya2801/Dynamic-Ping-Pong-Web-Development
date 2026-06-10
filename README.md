# 🏓 Dynamic Ping Pong — Advanced Web Development

<div align="center">

![Dynamic Ping Pong Banner](https://img.shields.io/badge/Dynamic%20Ping%20Pong-v3.0.0-00f5ff?style=for-the-badge&logo=data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxMDAgMTAwIj48dGV4dCB5PSIuOWVtIiBmb250LXNpemU9IjkwIj7wn5OjPC90ZXh0Pjwvc3ZnPg==)

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](LICENSE)
[![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/HTML)
[![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/CSS)
[![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
[![Web Audio API](https://img.shields.io/badge/Web%20Audio%20API-FF4088?style=for-the-badge&logo=webaudio&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API)
[![Canvas API](https://img.shields.io/badge/Canvas%20API-00D4FF?style=for-the-badge)](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API)

**A physics-powered, AI-driven, particle-rich Ping Pong game built entirely with vanilla web technologies.**  
Zero dependencies · Zero frameworks · 100% Browser-native

[▶ Play Now](#-quick-start) · [📖 Documentation](#-architecture) · [🎮 Features](#-features) · [🤝 Contributing](#-contributing)

</div>

---

## 📸 Preview

```
┌─────────────────────────────────────────────────────────────────┐
│  PLAYER 1         ●──────────────────            AI OPPONENT    │
│  Score: 5    ╔═══════════════════════════╗    Score: 3          │
│              ║  ╔═══╗                   ║                       │
│  Rally: 12   ║  ║ ▌ ║   ·· ·  ··       ║    Hits: 47           │
│  Speed: 8.4  ║  ╚═══╝     ●            ║    Max Speed: 14.2    │
│              ║                   ╔═══╗  ║                       │
│  Power-ups:  ║                   ║ ▌ ║  ║    Live Speed Chart   │
│  ⚡ 🛡️        ╚═══════════════════╚═══╝══╝    📊                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## ✨ Features

### 🎮 Six Game Modes

| Mode | Description | Highlights |
|------|-------------|------------|
| **VS AI** | Battle adaptive artificial intelligence | 5 difficulty levels, learning behavior |
| **2 Players** | Local multiplayer on same keyboard | W/S vs ↑/↓ controls |
| **Survival** | Endless escalating challenge | Speed ramps up every 10 seconds |
| **Practice** | Train reflexes against a wall | Perfect for beginners |
| **Tournament** | Best-of-5 sets with full stats | Professional match format |
| **Chaos Mode** | Random gravity shifts, multi-ball, events | Wild and unpredictable |

### 🤖 Advanced AI System
- **5 Difficulty Levels**: Rookie → Amateur → Pro → Expert → Legend
- **Physics-Based Prediction**: AI simulates ball trajectory including Magnus effect curves
- **Adaptive Behavior**: AI adjusts aggression after consecutive wins/losses
- **Error Injection**: Lower difficulties have realistic reaction delays and aiming errors
- **Smart Returns**: Expert+ AI aims for specific paddle positions to control shot angles

### ⚙️ Physics Engine
- **Ball Spin (Magnus Effect)**: Spinning balls curve through the air
- **Air Drag Simulation**: Realistic velocity decay
- **Restitution Control**: Configurable bounciness
- **Velocity-Based Paddle Hit Angles**: Hit position determines return trajectory
- **Spin Impartation**: Paddle velocity adds spin to the ball
- **Trajectory Prediction**: Recursive bounce simulation for AI

### 💥 Power-Up System (8 Types)

| Power-Up | Effect | Duration |
|----------|--------|----------|
| ⬛ Big Paddle | Your paddle grows 2× | 5 seconds |
| ▬ Mini Paddle | Opponent's paddle shrinks | ~3 seconds |
| ⚡ Speed Boost | Ball speed +50% | ~4 seconds |
| 🐌 Slow Ball | Ball speed −40% | ~4 seconds |
| 🔴 Multi Ball | Spawn extra ball | ~6 seconds |
| 👻 Ghost Ball | Ball becomes invisible briefly | ~3 seconds |
| 🛡️ Shield | Block one missed shot | ~7 seconds |
| ❄️ Freeze | Freeze opponent's paddle | 2 seconds |

### 🎨 Visual System
- **Motion Blur**: Trailing afterimage effect for speed sensation
- **Particle Engine**: 800-particle pool with spark, orb, star, confetti types
- **Ball Trail**: Dynamic color trail based on current speed
- **Screen Shake**: Intensity-scaled impact feedback
- **Dynamic Glow**: Ball glow color shifts with speed (cyan → red)
- **Court Lighting**: Ambient glow follows ball position
- **Dark/Light Theme**: Full CSS variable-driven theming

### 🔊 Procedural Audio (Web Audio API)
- **Paddle Hit**: Pitch varies with ball speed, distinct edge-hit tone
- **Wall Bounce**: Deep bass thud
- **Score Fanfare**: Major/minor scale based on who scored
- **Power-Up Chimes**: Unique tone per power-up type
- **High-Speed Whoosh**: White noise burst at max velocity
- **Win Fanfare**: Full melodic sequence

### 📊 Analytics & Statistics
- **Live Speed Chart**: Real-time ball velocity visualization (60-frame rolling window)
- **Radar Performance Chart**: 6-axis post-match analysis (Speed, Accuracy, Rally, Power, Defense, Stamina)
- **Persistent Leaderboard**: LocalStorage-backed top-50 match history
- **Global Stats**: Total games, win streak, average rally length, playtime
- **Match Stats**: Max rally, average rally, total hits, duration, max speed

---

## 🚀 Quick Start

### Option 1 — Open Directly
```bash
# Clone the repository
git clone https://github.com/Aranya2801/Dynamic-Ping-Pong-Web-Development.git

# Open in browser (no server needed!)
cd Dynamic-Ping-Pong-Web-Development
open index.html    # macOS
start index.html   # Windows
xdg-open index.html  # Linux
```

### Option 2 — Local Dev Server
```bash
# Using Python
python -m http.server 8080
# Then open http://localhost:8080

# Using Node.js (npx)
npx serve .
# Then open http://localhost:3000

# Using VS Code Live Server extension
# Right-click index.html → Open with Live Server
```

### Option 3 — GitHub Pages
Deploy by pushing to `gh-pages` branch or enabling Pages in repository settings.

---

## 🎮 Controls

### Player 1 (Left Paddle)
| Key | Action |
|-----|--------|
| `W` | Move Up |
| `S` | Move Down |

### Player 2 (Right Paddle — 2P Mode)
| Key | Action |
|-----|--------|
| `↑` | Move Up |
| `↓` | Move Down |

### Game Controls
| Key | Action |
|-----|--------|
| `P` or `ESC` | Pause / Resume |
| `R` | Restart Current Game |

---

## 🏗️ Architecture

```
Dynamic-Ping-Pong-Web-Development/
│
├── index.html                  # Entry point — full game UI structure
│
├── src/
│   ├── css/
│   │   ├── main.css            # Design system, layout, components
│   │   ├── animations.css      # All keyframe animations
│   │   └── hud.css             # HUD-specific styles
│   │
│   └── js/
│       ├── physics.js          # Vec2 math + PhysicsEngine (spin, drag, Magnus)
│       ├── ai.js               # AIEngine — 5 levels + adaptive behavior
│       ├── particles.js        # ParticleSystem — pooled 800-particle engine
│       ├── powerups.js         # PowerUpManager — 8 types + timed effects
│       ├── renderer.js         # Renderer — canvas draw calls, glow, motion blur
│       ├── audio.js            # AudioEngine — Web Audio API procedural SFX
│       ├── charts.js           # SpeedChart + RadarChart — live analytics
│       ├── storage.js          # StorageManager — localStorage persistence
│       ├── game.js             # Game — main loop, state machine, all modes
│       ├── ui.js               # UIManager — screens, modals, leaderboard
│       └── main.js             # App — bootstrap, splash, system wiring
│
├── docs/
│   ├── PHYSICS.md              # Physics engine documentation
│   ├── AI_SYSTEM.md            # AI architecture documentation
│   └── API.md                  # Module API reference
│
├── tests/
│   ├── physics.test.js         # Physics engine unit tests
│   ├── ai.test.js              # AI behavior tests
│   └── storage.test.js         # Storage module tests
│
├── config/
│   └── game.config.js          # Default configuration values
│
├── LICENSE                     # MIT License
├── README.md                   # This file
└── .gitignore                  # Git ignore rules
```

### Module Dependency Graph
```
main.js (App bootstrap)
    ├── StorageManager   — settings, stats, leaderboard persistence
    ├── AudioEngine      — Web Audio API procedural sound
    ├── UIManager        — screen management, modals, bindings
    └── Game             — core game loop & state machine
            ├── Renderer        — canvas rendering pipeline
            ├── ParticleSystem  — GPU-style particle pool
            ├── PhysicsEngine   — ball physics & collision math
            ├── AIEngine        — adaptive opponent AI
            ├── PowerUpManager  — pickup system & timed effects
            ├── SpeedChart      — live velocity visualization
            └── RadarChart      — post-match analytics chart
```

---

## 🔬 Technical Deep-Dive

### Physics Engine (`physics.js`)

The ball simulation uses a multi-force model updated every frame:

```
F_total = F_magnus + F_drag + F_gravity

Magnus:  F = k_magnus × spin × vel_perp
Drag:    F = -k_drag × speed × vel
Gravity: F = (0, g)  [disabled by default, enabled in Chaos mode]
```

**Paddle collision** uses normalized hit position (−1 to +1) to calculate bounce angle up to ±75°:
```javascript
bounceAngle = hitPosition × (75° × π/180)
newVelX = dir × speed × cos(bounceAngle)
newVelY = speed × sin(bounceAngle)
```

**AI trajectory prediction** recursively simulates wall bounces to compute where the ball will arrive at the AI's paddle X position.

### AI Architecture (`ai.js`)

Each difficulty level has a full behavioral profile:

| Attribute | Rookie | Amateur | Pro | Expert | Legend |
|-----------|--------|---------|-----|--------|--------|
| Reaction Delay (frames) | 25 | 18 | 10 | 4 | 0 |
| Max Speed | 2.5 | 3.5 | 5.0 | 6.5 | 8.0 |
| Prediction Accuracy | 20% | 45% | 72% | 90% | 99% |
| Error Range (px) | ±80 | ±50 | ±28 | ±10 | ±2 |
| Smart Return | ✗ | ✗ | ✓ | ✓ | ✓ |
| Power-Up Aware | ✗ | ✗ | ✓ | ✓ | ✓ |

Adaptive behavior tracks consecutive wins/losses and applies an `adaptiveBoost` multiplier to speed and aggression.

### Particle System (`particles.js`)

Uses an **object pool** pattern to avoid GC pressure:
- Pre-allocates 800 particle objects at startup
- Acquires from pool on spawn, returns on `life ≤ 0`
- 5 particle types: `spark`, `orb`, `star`, `confetti`, `dust`
- Ball trail rendered as a separate gradient-filled polyline

---

## 📐 Settings Reference

| Setting | Range | Default | Description |
|---------|-------|---------|-------------|
| Ball Speed | 3–12 | 6 | Initial ball speed (px/frame) |
| Paddle Size | 40–120 | 80 | Paddle height in pixels |
| Points to Win | 5–21 | 11 | Score needed to win a game |
| Trail Length | 0–20 | 10 | Number of trail history frames |
| Volume | 0–100% | 70% | Master audio volume |

---

## 🧪 Tests

```bash
# Run tests with Node.js (no test runner required)
node tests/physics.test.js
node tests/ai.test.js
node tests/storage.test.js
```

---

## 🤝 Contributing

1. **Fork** the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Commit changes: `git commit -m 'feat: add amazing feature'`
4. Push to branch: `git push origin feature/amazing-feature`
5. Open a **Pull Request**

### Code Style
- Vanilla ES6+ JavaScript — no frameworks, no bundlers
- Each module is a self-contained class exported via `module.exports`
- JSDoc comments on all public methods
- `'use strict'` in all JS files

---

## 🗺️ Roadmap

- [ ] **WebSocket Multiplayer** — real-time online 2-player via WebSocket
- [ ] **Touch Controls** — mobile swipe gestures for tablet play
- [ ] **Replay System** — record and replay match with full state
- [ ] **Custom Court Skins** — unlockable visual themes
- [ ] **WebGL Renderer** — GPU-accelerated rendering with Three.js (optional)
- [ ] **PWA Support** — installable Progressive Web App with offline mode
- [ ] **AI Training Mode** — watch the AI play itself at Legend difficulty
- [ ] **Accessibility Mode** — color-blind palettes, reduced motion

---

## 📜 License

This project is licensed under the **MIT License** — see [LICENSE](LICENSE) for full text.

---

## 👤 Author

**Aranya2801**  
GitHub: [@Aranya2801](https://github.com/Aranya2801)

---

<div align="center">

**Built with 💙 using pure HTML, CSS & JavaScript**

*Zero dependencies · Zero frameworks · Maximum performance*

⭐ Star this repo if you found it useful!

</div>
