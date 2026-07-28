# Claude Code (Opus 5) vs Codex (GPT-5.6) — building a Clash Royale clone from scratch

Two top-tier coding agents, the same one-shot prompt, an empty folder each. This repo holds both results so you can run them side by side and judge for yourself.

📺 **Watch the full comparison:** [youtu.be/qkjrt8a16Po](https://youtu.be/qkjrt8a16Po)

## The experiment

Claude Code (running Opus 5) and Codex (running GPT-5.6) were each given the exact same brief — no starter project, no follow-up prompts, just one message — to build a playable, Clash Royale–inspired strategy game. The brief required:

- An arena with lanes and towers
- Drag-and-drop troop deployment
- Automatic combat
- Continuous elixir generation
- Six towers (two Princess Towers + one King Tower per side)
- Attacking projectiles
- Sound

Both agents asked a handful of clarifying questions before writing any code (art style, deployment input method, tech stack), then built the entire project autonomously from there.

## The prompt used

> Build a polished browser-based Clash Royale inspired strategy game. The game should include drag-and-drop card deployment, automatic combat, elixir generation, one arena, three towers per side, responsive UI, particle effects, sound effects, pause/restart functionality, mobile support, and clean project architecture. The application should run immediately after installation without requiring any backend.

Feel free to reuse this prompt yourself and see what your agent of choice comes up with.

## Repo structure

| Folder                                                   | Built by             | Stack                                                                                                                                                                           |
| -------------------------------------------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`clash-royale-claude-code/`](clash-royale-claude-code/) | Claude Code — Opus 5 | Vite + React 18 + TypeScript, pure Canvas 2D rendering with procedural vector sprites, Web Audio for synthesized SFX. No backend, no image/audio assets.                        |
| [`clash-royale-codex/`](clash-royale-codex/)             | Codex — GPT-5.6      | Next.js 16 + React 19 + TypeScript, Canvas 2D rendering, Tailwind CSS 4, Cloudflare Workers/vinext dev & build tooling, with optional Drizzle ORM + D1 persistence scaffolding. |

Each project has its own detailed README with architecture notes, controls, and gameplay rules — worth a look if you want to dig into how each agent structured its code.

## How to run each

**Claude Code's version** (Vite dev server on port 5173):

```bash
cd clash-royale-claude-code
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

**Codex's version** (Next.js dev server on port 3000):

```bash
cd clash-royale-codex
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Verdict from the video

| Category                                                                                                  | Edge                                                                              |
| --------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Instruction following                                                                                     | Tie — both shipped every requested feature with no serious gameplay-breaking bugs |
| Arena / overall visual presentation                                                                       | Codex (GPT-5.6)                                                                   |
| Unit/character visual identity (archers with bows, musketeers with guns, cannons, giants, flying minions) | Claude Code (Opus 5)                                                              |
| Core gameplay mechanics and game feel                                                                     | Claude Code (Opus 5)                                                              |

Neither model was declared an outright winner overall — the video breaks down the reasoning category by category, so watch it for the full comparison, then run both projects yourself and see which one you'd pick.

## Got a comparison you want to see next?

Drop it in the comments on the [video](https://youtu.be/qkjrt8a16Po) — always looking for the next head-to-head to run.
