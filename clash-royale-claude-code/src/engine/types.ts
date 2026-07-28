/**
 * Core domain types for the battle simulation.
 *
 * Everything in `engine/` is pure TypeScript: no DOM, no React, no timers.
 * All positions are expressed in ARENA TILE UNITS (see `constants.ts`), never
 * pixels — the renderer is the only layer that knows about pixels.
 */

export type Team = 'player' | 'enemy';

/** What an attacker is willing to point its weapon at. */
export type TargetType = 'ground' | 'air' | 'both' | 'buildings';

/** How an entity occupies space; drives what can hit it. */
export type Domain = 'ground' | 'air';

export type EntityKind = 'troop' | 'building' | 'tower';

export type TowerRole = 'king' | 'princess';

export type Lane = 'left' | 'right';

export interface Vec2 {
  x: number;
  y: number;
}

/** Base fields shared by every damageable thing on the battlefield. */
export interface Combatant {
  id: number;
  kind: EntityKind;
  team: Team;
  pos: Vec2;
  hp: number;
  maxHp: number;
  /** Collision/─visual radius in tiles. */
  radius: number;
  domain: Domain;
  targets: TargetType;
  damage: number;
  /** Seconds between attacks. */
  attackSpeed: number;
  /** Distance from edge-to-edge at which an attack can land, in tiles. */
  range: number;
  /** Counts down to 0; attack fires at 0 and resets to `attackSpeed`. */
  attackCooldown: number;
  /** Id of the current target, or null when searching. */
  targetId: number | null;
  /** Splash damage radius in tiles; 0 means single-target. */
  splashRadius: number;
  /** Non-zero means attacks spawn a travelling projectile at this speed. */
  projectileSpeed: number;
  /** Seconds remaining before this entity may act (deploy animation). */
  deployTimer: number;
  /** Seconds of life remaining; Infinity for permanent entities. */
  lifetime: number;
  /** Purely cosmetic: seconds remaining on the white "just got hit" flash. */
  hitFlash: number;
  /** Cumulative damage dealt — surfaced in the end-of-match stats. */
  damageDealt: number;
}

export interface Unit extends Combatant {
  kind: 'troop' | 'building';
  /** Card this unit was spawned from, for art + AI counter logic. */
  cardId: string;
  /** Tiles per second. Buildings are 0. */
  speed: number;
  /** Which side of the arena this unit walks up. */
  lane: Lane;
  /** Facing angle in radians, smoothed for rendering. */
  facing: number;
  /** Set while the unit is actively swinging, for the attack animation. */
  attackAnim: number;
  /**
   * Waypoint the unit is currently walking toward. Recomputed by the movement
   * system; kept on the unit so the renderer can debug-draw it if needed.
   */
  waypoint: Vec2 | null;
}

export interface Tower extends Combatant {
  kind: 'tower';
  role: TowerRole;
  /**
   * King towers start dormant and only begin firing once a friendly princess
   * tower falls or the king itself takes damage.
   */
  active: boolean;
  lane: Lane | null;
}

export interface Projectile {
  id: number;
  team: Team;
  pos: Vec2;
  /** Live target; projectiles home until impact. */
  targetId: number | null;
  /** Last known target position — used if the target dies mid-flight. */
  targetPos: Vec2;
  speed: number;
  damage: number;
  splashRadius: number;
  /** Id of the entity that fired, so damage is attributed correctly. */
  sourceId: number;
  /** Visual variant. */
  style: 'arrow' | 'bolt' | 'fireball' | 'cannonball';
}

/** A queued area-effect from a spell card, resolved on a delay. */
export interface SpellCast {
  id: number;
  team: Team;
  cardId: string;
  pos: Vec2;
  radius: number;
  damage: number;
  /** Fraction of `damage` applied to towers (spells are weak to towers). */
  towerDamageFactor: number;
  /** Seconds until impact. */
  fuse: number;
  /** Seconds the visual effect lingers after impact. */
  afterglow: number;
  /** Set true once damage has been applied, so it only resolves once. */
  resolved: boolean;
}

export type MatchPhase = 'countdown' | 'normal' | 'double' | 'overtime' | 'finished';

export type MatchResult = 'player' | 'enemy' | 'draw';

/** A player's card cycle. Hand is the first 4 of `cycle`. */
export interface HandState {
  /** Full 8-card rotation. Index 0..3 are in hand, index 4 is "next". */
  cycle: string[];
}

export interface PlayerState {
  team: Team;
  elixir: number;
  hand: HandState;
  crowns: number;
  /** Total damage this side has dealt to enemy towers. */
  towerDamage: number;
  elixirSpent: number;
}

export interface GameState {
  /** Seconds elapsed since the match clock started. */
  elapsed: number;
  /** Seconds remaining in the current period. */
  timeRemaining: number;
  phase: MatchPhase;
  result: MatchResult | null;
  units: Unit[];
  towers: Tower[];
  projectiles: Projectile[];
  spells: SpellCast[];
  player: PlayerState;
  enemy: PlayerState;
  /** Monotonic id source for every spawned thing. */
  nextId: number;
  /** Ticks since match start; used by the AI for cheap periodic work. */
  tick: number;
}

/** A read-only view handed to the renderer and React. */
export type ReadonlyGameState = Readonly<GameState>;
