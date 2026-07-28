# ⚔️ Clash Arena

A polished, fully client-side real-time lane battler in the spirit of Clash Royale. Drag cards onto the arena, watch your troops fight automatically, and knock down more towers than your opponent before the clock runs out.

**No backend. No binary assets. No network calls after page load.** All artwork is drawn procedurally on canvas and every sound effect is synthesized at runtime with the Web Audio API.

```bash
npm install
npm run dev
```

Then open <http://localhost:5173>.

---

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| **Language** | TypeScript 5.6 (strict) | The engine is pure TS with no DOM lib usage — types are the contract between simulation and presentation. |
| **Build / dev server** | Vite 7 (`@vitejs/plugin-react`) | Instant HMR in dev, a single static bundle in `dist/` for prod. |
| **UI** | React 18 (`react` / `react-dom`) | HUD only — TopBar, elixir bar, card hand, overlays. Never in the render hot path. |
| **Rendering** | Canvas 2D (`CanvasRenderingContext2D`) | Own `requestAnimationFrame` loop, DPR-aware scaling, procedural vector sprites — no image assets, no WebGL, no game framework. |
| **Audio** | Web Audio API | Every sound synthesized at runtime from oscillators and noise buffers — no audio files. |
| **Input** | Pointer Events | One code path for mouse, touch, and pen. |
| **Layout** | Plain CSS (`tokens.css` + `game.css`) | Custom properties for theming; no CSS framework or preprocessor. |
| **Testing** | Vitest 3 | 56 specs against the engine, running in plain Node with no DOM shim. |
| **Persistence** | `localStorage` | Settings only. No backend, no database, no network calls after page load. |

No game engine, no state-management library, no UI kit, no asset pipeline. Runtime dependencies are React and React DOM; everything else is a dev dependency.

---

## Gameplay

| | |
|---|---|
| **Goal** | Destroy more enemy towers than they destroy of yours before time expires. |
| **Towers** | Two Princess Towers and one King Tower per side. The King is dormant until one of its Princess Towers falls — or until it takes a hit directly. |
| **Elixir** | Regenerates continuously up to 10. Doubles for the last 60 seconds of regulation, triples in overtime. |
| **Hand** | Four playable cards drawn from an eight-card cycle. Playing a card sends it to the back and slides the next one in. |
| **Territory** | You may only deploy on your own half — until you destroy an enemy Princess Tower, which opens up that lane for forward deployment. |
| **Clock** | 3 minutes of regulation. A crown lead wins outright; a tie goes to 60 seconds of sudden death, then breaks on tower damage. |

### Controls

| Input | Action |
|---|---|
| Drag a card onto the arena | Deploy |
| Tap a card, then tap the arena | Deploy (touch / accessible path) |
| <kbd>1</kbd>–<kbd>4</kbd> | Select a hand slot |
| <kbd>Esc</kbd> / <kbd>P</kbd> | Pause |
| <kbd>M</kbd> | Mute |
| <kbd>R</kbd> | Restart the match |

Deployment uses Pointer Events, so mouse, touch, and pen all run through one code path — mobile needs no separate implementation.

---

## Architecture

The organising principle is a hard one-way dependency:

```
engine/  ──emits events──▶  render/ · audio/ · ui/
   ▲                              │
   └──────── method calls ────────┘
```

**`src/engine/` is pure TypeScript.** It imports no DOM, no React, no timers, and no audio. It cannot draw, and it cannot make a sound. Instead it emits typed events on an `EventBus`, and the presentation layers subscribe. That is what makes the whole simulation unit-testable in plain Node, and it is why the 56-test suite runs in well under a second.

```
src/
├─ engine/                    # pure simulation — no DOM, no React
│  ├─ GameEngine.ts           # owns state; advance() / step() / deployFromHand()
│  ├─ types.ts                # Unit, Tower, Projectile, SpellCast, GameState
│  ├─ constants.ts            # arena dimensions, stats, timings — all tunable here
│  ├─ Vec2.ts                 # vector helpers
│  ├─ events.ts               # typed pub/sub the presentation layers listen to
│  ├─ systems/                # one file per concern, run in a fixed order
│  │  ├─ elixirSystem.ts      # regen, ×2 / ×3 phases, spending
│  │  ├─ spawnSystem.ts       # card → unit instances, spawn formations
│  │  ├─ targetingSystem.ts   # target selection, aggro, retarget hysteresis
│  │  ├─ movementSystem.ts    # bridge pathing, unit separation, river blocking
│  │  ├─ combatSystem.ts      # attack cooldowns, damage, splash
│  │  ├─ projectileSystem.ts  # homing shots and impact
│  │  ├─ spellSystem.ts       # fused area damage
│  │  ├─ deploySystem.ts      # territory rules and drop legality
│  │  ├─ towerSystem.ts       # tower construction, crowns, king activation
│  │  └─ matchSystem.ts       # clock, phases, win/lose/draw
│  ├─ ai/OpponentAI.ts        # utility-scoring opponent with difficulty tiers
│  └─ __tests__/              # 56 vitest specs
│
├─ data/
│  ├─ cards.ts                # every card as a plain data object
│  └─ decks.ts                # starting decks + difficulty settings
│
├─ render/                    # canvas only; reads engine state, never mutates it
│  ├─ ArenaRenderer.ts        # rAF loop, DPR scaling, engine→particle wiring
│  ├─ ParticleSystem.ts       # pre-allocated pool, zero alloc during play
│  ├─ sprites.ts              # procedural vector art for every unit
│  ├─ viewport.ts             # tile ⇄ pixel conversion
│  └─ layers/                 # arena backdrop, entities, effects
│
├─ audio/
│  ├─ AudioEngine.ts          # one lazily-unlocked AudioContext
│  └─ sfx.ts                  # synthesized sound palette + engine wiring
│
├─ ui/                        # React: HUD only, never the hot path
│  ├─ components/             # TopBar, ElixirBar, CardHand, overlays
│  ├─ hooks/                  # useGameEngine, useDragDeploy, shortcuts, settings
│  └─ styles/                 # tokens.css + game.css
│
└─ utils/                     # seeded rng, clamp, localStorage
```

### Three decisions worth knowing

**Everything is measured in tiles, not pixels.** The arena is 18 × 30 tiles. Only `render/viewport.ts` knows how big a tile is on screen. Responsive layout therefore costs nothing: the same simulation drives a 375px phone and a 1440px monitor, letterboxed to a fixed aspect ratio.

**The simulation runs on a fixed 60 Hz timestep.** `advance(realDt)` accumulates real time and steps the engine in exact `1/60` increments, capped at five steps per frame. Behaviour is identical on a 60 Hz and a 144 Hz display, and a backgrounded tab cannot cause a spiral of death on return.

**React never renders at 60 fps.** The canvas has its own `requestAnimationFrame` loop. React re-renders the HUD on a throttled ~20 Hz interval — plenty for an elixir bar and a clock, and it keeps reconciliation entirely out of the frame budget.

---

## Adding a card

Add one entry to `src/data/cards.ts`:

```ts
hogRider: troop({
  id: 'hogRider',
  name: 'Hog Rider',
  cost: 4,
  role: 'troop',
  archetype: 'tank',
  color: '#c0703a',
  hp: 1400,
  damage: 260,
  attackSpeed: 1.6,
  range: 0.8,
  speed: 2.6,
  targets: 'buildings',
  blurb: 'Fast building-seeker that vaults the river.',
}),
```

Then add it to a deck in `src/data/decks.ts`. That is the whole job — the engine, AI, HUD, and card face all read from the definition. Optionally add a `drawHogRider` function to `src/render/sprites.ts` and register it in the `DRAWERS` map; without one the card falls back to a generic sprite rather than breaking.

---

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Vite dev server with HMR |
| `npm run build` | Typecheck, then production build to `dist/` |
| `npm run preview` | Serve the production build |
| `npm test` | Run the engine test suite |
| `npm run test:watch` | Tests in watch mode |
| `npm run typecheck` | Typecheck only |

## Testing

The test suite covers the simulation, not the pixels:

- **elixir** — accrual rate, the ×2 and ×3 phase multipliers, the cap, spending and hand cycling
- **targeting** — air/ground rules, buildings-only troops, aggro preference, tower fallback, deploy immunity
- **combat** — damage clamping, attribution, splash friendly-fire safety, projectile travel, building lifetimes
- **towers** — construction, king-tower activation on both triggers, crown awards, territory unlocking
- **match** — phase transitions, all win/lose/draw paths, pause, restart, invalid deploys
- **ai** — legality of its plays, elixir safety, determinism under a fixed seed, difficulty scaling

Tests construct the engine with `aiEnabled: false` by default so they can stage a board without an opponent adding units underneath them; the AI suite opts back in explicitly.

## Browser support

Modern evergreen browsers. Requires `CanvasRenderingContext2D.roundRect` (Chrome/Edge 99+, Safari 16+, Firefox 112+), Pointer Events, and `ResizeObserver`. Audio degrades silently to no sound if the Web Audio API is unavailable.
