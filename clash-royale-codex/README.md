# Crownfall Arena

An original, browser-based fantasy tactics game built with React and the HTML
Canvas API. Deploy cards, manage elixir, and destroy the rival crown tower
before time runs out.

## Tech Stack

- **React 19 and Next.js 16** — component-based UI using the App Router
- **TypeScript 5.9** — typed game state, cards, combat engine, and rendering
- **HTML Canvas 2D API** — arena, towers, troops, projectiles, and particle
  effects
- **Web Audio API** — procedural in-game sound effects
- **CSS and Tailwind CSS 4** — responsive layout, controls, cards, and overlays
- **vinext, Vite 8, and Cloudflare Workers** — local development and bundling
  runtime
- **Vitest and Node.js test runner** — game-engine and rendered-output tests
- **Drizzle ORM with optional Cloudflare D1 support** — persistence tooling
  included in the project but not required to play the game

## Prerequisites

- Node.js `>=22.13.0`

## Quick Start

```bash
npm install
npm run dev
npm run build
```

Open [http://localhost:3000](http://localhost:3000) after starting the
development server.

## Included Shape

- edit site code under `app/`
- `vite.config.ts` simulates declared bindings for local development
- `db/schema.ts` starts intentionally empty
- `examples/d1/` contains an optional D1 example surface
- `drizzle.config.ts` supports local migration generation when needed

## Useful Commands

- `npm run dev`: start local development
- `npm run build`: verify the local production build
- `npm test`: build the starter and verify its rendered loading skeleton
- `npm run db:generate`: generate Drizzle migrations after schema changes

## Learn More

- [vinext Documentation](https://github.com/cloudflare/vinext)
- [Drizzle D1 Guide](https://orm.drizzle.team/docs/get-started/d1-new)
