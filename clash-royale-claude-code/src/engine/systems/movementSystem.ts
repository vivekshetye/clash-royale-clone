import {
  ARENA_H,
  ARENA_W,
  ATTACK_STICKINESS,
  BRIDGE_X,
  RIVER_BOTTOM,
  RIVER_TOP,
  SEPARATION_STRENGTH,
} from '../constants';
import { angleDelta, dist, direction } from '../Vec2';
import { clamp } from '@/utils/clamp';
import type { Combatant, GameState, Unit, Vec2 } from '../types';
import { findById, gapBetween, isInRange } from './targetingSystem';

/** Which bank of the river a y-coordinate sits on. `0` means on the river. */
function bank(y: number): -1 | 0 | 1 {
  if (y < RIVER_TOP) return -1; // enemy side
  if (y >= RIVER_BOTTOM) return 1; // player side
  return 0;
}

/** Picks the bridge that costs the least total travel for this unit. */
function chooseBridge(from: Vec2, to: Vec2): Vec2 {
  let best: Vec2 = { x: BRIDGE_X.left, y: 0 };
  let bestCost = Infinity;
  for (const key of ['left', 'right'] as const) {
    const gate: Vec2 = { x: BRIDGE_X[key], y: from.y < RIVER_TOP ? RIVER_TOP : RIVER_BOTTOM };
    const cost = dist(from, gate) + dist(gate, to);
    if (cost < bestCost) {
      bestCost = cost;
      best = gate;
    }
  }
  return best;
}

/**
 * Resolves the next waypoint for a unit.
 *
 * Ground units may only cross the river at a bridge, so when the target is on
 * the far bank we steer to the bridge mouth first and only then at the target.
 * Air units ignore the river entirely and fly straight.
 */
function computeWaypoint(unit: Unit, target: Combatant): Vec2 {
  if (unit.domain === 'air') return target.pos;

  const from = bank(unit.pos.y);
  const to = bank(target.pos.y);

  // Same bank, or we are already mid-crossing: go direct.
  if (from === to || from === 0) return target.pos;

  const gate = chooseBridge(unit.pos, target.pos);

  // Once we are lined up with the bridge mouth, aim across it rather than at it,
  // otherwise units bunch up and stall on the near lip.
  if (Math.abs(unit.pos.x - gate.x) < 0.6) {
    return { x: gate.x, y: from === -1 ? RIVER_BOTTOM + 0.5 : RIVER_TOP - 0.5 };
  }
  return gate;
}

/**
 * Soft body separation. Units push each other apart when their hitboxes
 * overlap so a spawned group fans out instead of stacking into one pixel.
 * Air and ground never push each other, since they are on different planes.
 */
function separation(state: GameState, unit: Unit): Vec2 {
  let dx = 0;
  let dy = 0;
  for (const other of state.units) {
    if (other === unit) continue;
    if (other.domain !== unit.domain) continue;
    if (other.speed === 0 && unit.speed === 0) continue;

    const ox = unit.pos.x - other.pos.x;
    const oy = unit.pos.y - other.pos.y;
    const d = Math.hypot(ox, oy);
    const minD = unit.radius + other.radius;
    if (d >= minD || d < 1e-4) continue;

    const push = (minD - d) / minD;
    dx += (ox / d) * push;
    dy += (oy / d) * push;
  }
  return { x: dx * SEPARATION_STRENGTH, y: dy * SEPARATION_STRENGTH };
}

export function updateMovement(state: GameState, dt: number): void {
  for (const unit of state.units) {
    if (unit.hp <= 0) continue;

    // Deploying units are frozen but still get pushed apart, so a group of
    // skeletons has already fanned out by the time it can move.
    if (unit.deployTimer > 0) {
      unit.deployTimer -= dt;
      applySeparationOnly(state, unit, dt);
      continue;
    }

    if (unit.speed === 0) {
      unit.waypoint = null;
      continue;
    }

    const target = unit.targetId !== null ? findById(state, unit.targetId) : null;
    if (!target) {
      unit.waypoint = null;
      applySeparationOnly(state, unit, dt);
      continue;
    }

    // Stop closing once the target is comfortably inside weapon range.
    if (isInRange(unit, target) && gapBetween(unit, target) <= unit.range - ATTACK_STICKINESS) {
      unit.waypoint = null;
      faceToward(unit, target.pos, dt);
      applySeparationOnly(state, unit, dt);
      continue;
    }

    const waypoint = computeWaypoint(unit, target);
    unit.waypoint = waypoint;

    const dir = direction(unit.pos, waypoint);
    const sep = separation(state, unit);

    let vx = dir.x * unit.speed + sep.x;
    let vy = dir.y * unit.speed + sep.y;

    // Never let separation exceed the unit's own speed, or crowds explode.
    const vmag = Math.hypot(vx, vy);
    const cap = unit.speed * 1.6;
    if (vmag > cap) {
      vx = (vx / vmag) * cap;
      vy = (vy / vmag) * cap;
    }

    unit.pos.x += vx * dt;
    unit.pos.y += vy * dt;

    blockRiver(unit);
    clampToArena(unit);
    faceToward(unit, waypoint, dt);
  }
}

function applySeparationOnly(state: GameState, unit: Unit, dt: number): void {
  const sep = separation(state, unit);
  if (sep.x === 0 && sep.y === 0) return;
  unit.pos.x += sep.x * dt * 0.5;
  unit.pos.y += sep.y * dt * 0.5;
  blockRiver(unit);
  clampToArena(unit);
}

/**
 * Ground units may only be inside the river band while within a bridge. If
 * separation shoves one into the water off-bridge, snap it back to the nearer
 * bank rather than letting it swim.
 */
function blockRiver(unit: Unit): void {
  if (unit.domain === 'air') return;
  if (unit.pos.y <= RIVER_TOP || unit.pos.y >= RIVER_BOTTOM) return;

  const onBridge =
    Math.abs(unit.pos.x - BRIDGE_X.left) < 1.3 || Math.abs(unit.pos.x - BRIDGE_X.right) < 1.3;
  if (onBridge) return;

  const midpoint = (RIVER_TOP + RIVER_BOTTOM) / 2;
  unit.pos.y = unit.pos.y < midpoint ? RIVER_TOP - 0.01 : RIVER_BOTTOM + 0.01;
}

function clampToArena(unit: Unit): void {
  unit.pos.x = clamp(unit.pos.x, unit.radius, ARENA_W - unit.radius);
  unit.pos.y = clamp(unit.pos.y, unit.radius, ARENA_H - unit.radius);
}

/** Smoothly rotates a unit toward a point so sprites do not snap around. */
function faceToward(unit: Unit, point: Vec2, dt: number): void {
  const desired = Math.atan2(point.y - unit.pos.y, point.x - unit.pos.x);
  const delta = angleDelta(unit.facing, desired);
  unit.facing += delta * Math.min(1, dt * 12);
}
