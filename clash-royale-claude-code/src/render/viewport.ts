import { ARENA_H, ARENA_W } from '@/engine/constants';
import type { Vec2 } from '@/engine/types';

/**
 * Maps between engine TILE space and canvas CSS-pixel space.
 *
 * The arena keeps a fixed aspect ratio and is letterboxed inside whatever box
 * the layout gives it, so the game looks identical on a phone and a monitor.
 */
export interface Viewport {
  /** Canvas size in CSS pixels. */
  width: number;
  height: number;
  /** Pixels per tile. */
  tile: number;
  /** Top-left corner of the arena within the canvas, in CSS pixels. */
  originX: number;
  originY: number;
}

export function computeViewport(width: number, height: number): Viewport {
  const tile = Math.min(width / ARENA_W, height / ARENA_H);
  return {
    width,
    height,
    tile,
    originX: (width - ARENA_W * tile) / 2,
    originY: (height - ARENA_H * tile) / 2,
  };
}

export const tileToPxX = (v: Viewport, x: number): number => v.originX + x * v.tile;
export const tileToPxY = (v: Viewport, y: number): number => v.originY + y * v.tile;

/** Converts a canvas-relative pixel point back into tile space. */
export const pxToTile = (v: Viewport, px: number, py: number): Vec2 => ({
  x: (px - v.originX) / v.tile,
  y: (py - v.originY) / v.tile,
});
