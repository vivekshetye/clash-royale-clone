import {
  ARENA_H,
  ARENA_W,
  BRIDGE_HALF_WIDTH,
  BRIDGE_X,
  RIVER_BOTTOM,
  RIVER_TOP,
} from '@/engine/constants';
import { THEME } from '../theme';
import { tileToPxX, tileToPxY, type Viewport } from '../viewport';

/**
 * Static arena backdrop: grass, river, bridges.
 *
 * This layer is expensive relative to how rarely it changes, so it is rendered
 * once into an offscreen canvas and blitted each frame; it is only re-rendered
 * when the viewport size changes.
 */
let cache: HTMLCanvasElement | null = null;
let cacheKey = '';

export function drawArena(ctx: CanvasRenderingContext2D, v: Viewport, time: number): void {
  const key = `${Math.round(v.width)}x${Math.round(v.height)}x${v.tile.toFixed(2)}`;
  if (!cache || cacheKey !== key) {
    cache = renderStatic(v);
    cacheKey = key;
  }
  ctx.drawImage(cache, 0, 0, v.width, v.height);
  drawWaterShimmer(ctx, v, time);
}

function renderStatic(v: Viewport): HTMLCanvasElement {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(v.width * dpr));
  canvas.height = Math.max(1, Math.round(v.height * dpr));
  const c = canvas.getContext('2d')!;
  c.scale(dpr, dpr);

  const x0 = tileToPxX(v, 0);
  const y0 = tileToPxY(v, 0);
  const w = ARENA_W * v.tile;
  const h = ARENA_H * v.tile;

  // --- grass, with mown stripes for depth ---
  const grass = c.createLinearGradient(0, y0, 0, y0 + h);
  grass.addColorStop(0, THEME.grassDark);
  grass.addColorStop(0.5, THEME.grassLight);
  grass.addColorStop(1, THEME.grassDark);
  c.fillStyle = grass;
  c.fillRect(x0, y0, w, h);

  c.fillStyle = THEME.grassStripe;
  for (let i = 0; i < ARENA_W; i += 2) {
    c.fillRect(x0 + i * v.tile, y0, v.tile, h);
  }

  // --- river ---
  const ry = tileToPxY(v, RIVER_TOP);
  const rh = (RIVER_BOTTOM - RIVER_TOP) * v.tile;
  const water = c.createLinearGradient(0, ry, 0, ry + rh);
  water.addColorStop(0, THEME.waterDeep);
  water.addColorStop(0.5, THEME.water);
  water.addColorStop(1, THEME.waterDeep);
  c.fillStyle = water;
  c.fillRect(x0, ry, w, rh);

  // Foam lips along both banks.
  c.fillStyle = 'rgba(255,255,255,0.28)';
  c.fillRect(x0, ry, w, v.tile * 0.09);
  c.fillRect(x0, ry + rh - v.tile * 0.09, w, v.tile * 0.09);

  // --- bridges ---
  for (const key of ['left', 'right'] as const) {
    drawBridge(c, v, BRIDGE_X[key]);
  }

  // --- arena border ---
  c.strokeStyle = THEME.arenaEdge;
  c.lineWidth = Math.max(2, v.tile * 0.16);
  c.strokeRect(x0, y0, w, h);

  return canvas;
}

function drawBridge(c: CanvasRenderingContext2D, v: Viewport, centerX: number): void {
  const bx = tileToPxX(v, centerX - BRIDGE_HALF_WIDTH);
  const bw = BRIDGE_HALF_WIDTH * 2 * v.tile;
  // Bridges overhang the banks slightly so they read as resting on the ground.
  const by = tileToPxY(v, RIVER_TOP - 0.35);
  const bh = (RIVER_BOTTOM - RIVER_TOP + 0.7) * v.tile;

  c.fillStyle = THEME.bridgePlank;
  c.fillRect(bx, by, bw, bh);

  // Planks running across the span.
  c.fillStyle = THEME.bridgePlankDark;
  const plank = Math.max(2, v.tile * 0.26);
  for (let y = by; y < by + bh; y += plank * 2) {
    c.fillRect(bx, y, bw, plank * 0.55);
  }

  // Rails.
  c.fillStyle = THEME.bridgeRail;
  const rail = Math.max(2, v.tile * 0.16);
  c.fillRect(bx, by, rail, bh);
  c.fillRect(bx + bw - rail, by, rail, bh);
}

/** Cheap animated highlight so the water is not a flat slab. */
function drawWaterShimmer(ctx: CanvasRenderingContext2D, v: Viewport, time: number): void {
  const ry = tileToPxY(v, RIVER_TOP);
  const rh = (RIVER_BOTTOM - RIVER_TOP) * v.tile;

  ctx.save();
  ctx.beginPath();
  ctx.rect(tileToPxX(v, 0), ry, ARENA_W * v.tile, rh);
  ctx.clip();

  ctx.strokeStyle = THEME.waterFoam;
  ctx.lineWidth = Math.max(1, v.tile * 0.05);
  ctx.globalAlpha = 0.28;

  for (let i = 0; i < 5; i++) {
    const phase = time * 0.35 + i * 0.9;
    const y = ry + rh * (0.2 + 0.6 * ((Math.sin(phase) + 1) / 2));
    const drift = ((time * 22 + i * 90) % (ARENA_W * v.tile + 120)) - 60;
    ctx.beginPath();
    ctx.moveTo(tileToPxX(v, 0) + drift, y);
    ctx.lineTo(tileToPxX(v, 0) + drift + v.tile * 1.6, y);
    ctx.stroke();
  }

  ctx.restore();
}

/** Called when the window resizes so the cached backdrop is rebuilt. */
export function invalidateArenaCache(): void {
  cache = null;
  cacheKey = '';
}
