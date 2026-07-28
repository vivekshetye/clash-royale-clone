/**
 * Tuning constants for the whole simulation.
 *
 * The arena is measured in TILES. Tile (0,0) is the top-left corner; +y points
 * DOWN toward the player's side. The enemy defends the top, the player the
 * bottom. Only the renderer converts tiles to pixels.
 */

/** Arena width in tiles. */
export const ARENA_W = 18;
/** Arena height in tiles. */
export const ARENA_H = 30;

/** The river occupies rows [RIVER_TOP, RIVER_BOTTOM). */
export const RIVER_TOP = 14;
export const RIVER_BOTTOM = 16;
export const RIVER_MID = (RIVER_TOP + RIVER_BOTTOM) / 2;

/** Bridge centre x-coordinates — the only crossings over the river. */
export const BRIDGE_X: Record<'left' | 'right', number> = {
  left: 3.5,
  right: 14.5,
};
export const BRIDGE_HALF_WIDTH = 1.4;

/** Lane centre lines that units walk along before/after the bridge. */
export const LANE_X: Record<'left' | 'right', number> = {
  left: 3.5,
  right: 14.5,
};

/** Tower placements, mirrored across the arena midline. */
/**
 * Tower placements, mirrored across the arena midline.
 *
 * `kingY` must leave room for the king's artwork, which rises roughly 3.5
 * tiles above its centre — placing it any closer to the baseline clips the
 * roof against the arena edge.
 */
export const TOWER_LAYOUT = {
  princessOffsetX: 3.5, // distance from each side wall
  princessY: 7.5, // rows from that side's baseline
  kingY: 4.2,
} as const;

// ---------------------------------------------------------------------------
// Tower stats
// ---------------------------------------------------------------------------

export const PRINCESS_TOWER = {
  hp: 2400,
  damage: 90,
  attackSpeed: 0.8,
  range: 7.5,
  radius: 1.5,
  projectileSpeed: 14,
} as const;

export const KING_TOWER = {
  hp: 4000,
  damage: 110,
  attackSpeed: 1.0,
  range: 7.0,
  radius: 1.9,
  projectileSpeed: 14,
} as const;

// ---------------------------------------------------------------------------
// Elixir
// ---------------------------------------------------------------------------

export const ELIXIR_MAX = 10;
/** Seconds per elixir at 1x rate. */
export const ELIXIR_PERIOD = 2.8;
export const ELIXIR_START = 5;

// ---------------------------------------------------------------------------
// Match clock
// ---------------------------------------------------------------------------

/** Seconds of "3, 2, 1, FIGHT!" before the clock starts. */
export const COUNTDOWN_SECONDS = 3;
/** Regulation time, in seconds. */
export const REGULATION_SECONDS = 180;
/** Elixir goes 2x for the final stretch of regulation. */
export const DOUBLE_ELIXIR_AT = 120;
/** Sudden-death overtime length, in seconds. */
export const OVERTIME_SECONDS = 60;

export const ELIXIR_RATE_BY_PHASE = {
  countdown: 1,
  normal: 1,
  double: 2,
  overtime: 3,
  finished: 0,
} as const;

// ---------------------------------------------------------------------------
// Simulation
// ---------------------------------------------------------------------------

/** Fixed simulation step, in seconds. The engine always advances by this. */
export const FIXED_DT = 1 / 60;
/** Never simulate more than this many steps in one frame (tab-restore guard). */
export const MAX_STEPS_PER_FRAME = 5;

/** Seconds a freshly deployed unit spends materialising before it can act. */
export const DEPLOY_TIME = 1.0;

/** How strongly units push each other apart, in tiles/second per overlap tile. */
export const SEPARATION_STRENGTH = 6;

/** Units this far (tiles) from their target stop closing in. */
export const ATTACK_STICKINESS = 0.15;

/**
 * A unit only abandons its current target for a new one when the new target is
 * this many tiles closer, which prevents jittery target thrash.
 */
export const RETARGET_HYSTERESIS = 0.75;

/** Radius (tiles) within which a troop will divert to attack a nearby enemy. */
export const AGGRO_RANGE = 5.5;

// ---------------------------------------------------------------------------
// Deployment rules
// ---------------------------------------------------------------------------

/** Player may normally deploy anywhere at or below this row. */
export const PLAYER_DEPLOY_MIN_Y = RIVER_BOTTOM;
/** Enemy may normally deploy anywhere at or above this row. */
export const ENEMY_DEPLOY_MAX_Y = RIVER_TOP;
/**
 * Destroying a princess tower opens up the territory it was guarding, letting
 * you deploy this many rows past the river on that side.
 */
export const TERRITORY_PUSH = 9;
