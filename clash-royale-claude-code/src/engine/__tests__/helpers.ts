import { GameEngine } from '../GameEngine';
import { FIXED_DT } from '../constants';
import type { GameState, Team, Unit } from '../types';

/**
 * Test helpers.
 *
 * Every test uses a fixed seed so runs are deterministic, and drives the engine
 * through `step()` at the fixed timestep rather than `advance()` — that keeps
 * assertions about elapsed time exact.
 */

/**
 * The AI is off by default here. Tests stage their own boards, and an opponent
 * playing cards in the background would add units and end matches early.
 * Pass `aiEnabled: true` explicitly to exercise the AI itself.
 */
export function makeEngine(overrides: ConstructorParameters<typeof GameEngine>[0] = {}) {
  return new GameEngine({ seed: 12345, difficulty: 'normal', aiEnabled: false, ...overrides });
}

/** Runs the simulation forward by `seconds` of game time. */
export function run(engine: GameEngine, seconds: number): void {
  const steps = Math.round(seconds / FIXED_DT);
  for (let i = 0; i < steps; i++) engine.step(FIXED_DT);
}

/** Skips the pre-match countdown so tests start in the 'normal' phase. */
export function skipCountdown(engine: GameEngine): void {
  run(engine, 3.1);
}

/** Mutable access to state — tests need to stage scenarios directly. */
export const mut = (engine: GameEngine): GameState => engine.state as GameState;

/** Drops a bare-bones unit into the world without paying elixir. */
export function placeUnit(
  engine: GameEngine,
  partial: Partial<Unit> & { team: Team; pos: { x: number; y: number } },
): Unit {
  const state = mut(engine);
  const unit: Unit = {
    id: state.nextId++,
    kind: 'troop',
    cardId: 'knight',
    hp: 100,
    maxHp: 100,
    radius: 0.45,
    domain: 'ground',
    targets: 'ground',
    damage: 10,
    attackSpeed: 1,
    range: 0.6,
    attackCooldown: 0,
    targetId: null,
    splashRadius: 0,
    projectileSpeed: 0,
    deployTimer: 0,
    lifetime: Infinity,
    hitFlash: 0,
    damageDealt: 0,
    speed: 1.5,
    lane: 'left',
    facing: 0,
    attackAnim: 0,
    waypoint: null,
    ...partial,
  };
  // Copy the position so the caller's literal is never mutated by the engine.
  unit.pos = { ...partial.pos };
  state.units.push(unit);
  return unit;
}

export const towerOf = (engine: GameEngine, team: Team, role: 'king' | 'princess', lane?: 'left' | 'right') =>
  engine.state.towers.find(
    (t) => t.team === team && t.role === role && (lane === undefined || t.lane === lane),
  );
