/**
 * Starting decks. Each deck is exactly 8 cards; the first four are the opening
 * hand and the rest form the cycle behind them.
 */

export const DECK_SIZE = 8;
export const HAND_SIZE = 4;

/** Balanced beginner deck: a win condition, defence, air answers, and a spell. */
export const PLAYER_DECK: string[] = [
  'knight',
  'archers',
  'giant',
  'minions',
  'fireball',
  'skeletons',
  'musketeer',
  'cannon',
];

/** The AI's deck deliberately mirrors the player's archetypes for fair trades. */
export const ENEMY_DECK: string[] = [
  'valkyrie',
  'musketeer',
  'giant',
  'minions',
  'arrows',
  'skeletons',
  'babyDragon',
  'zap',
];

export type Difficulty = 'easy' | 'normal' | 'hard';

export interface DifficultySettings {
  /** Multiplier on the AI's elixir regeneration. */
  elixirRate: number;
  /** Seconds the AI waits between considering a play. */
  thinkInterval: number;
  /** Elixir the AI likes to keep banked for defence. */
  reserve: number;
  /** 0..1 chance the AI reacts to a threat rather than playing greedily. */
  reactivity: number;
  /** Tiles of random error added to the AI's placement. */
  placementError: number;
}

export const DIFFICULTY: Record<Difficulty, DifficultySettings> = {
  easy: { elixirRate: 0.85, thinkInterval: 2.4, reserve: 1, reactivity: 0.45, placementError: 2.2 },
  normal: { elixirRate: 1.0, thinkInterval: 1.4, reserve: 2, reactivity: 0.75, placementError: 1.1 },
  hard: { elixirRate: 1.15, thinkInterval: 0.8, reserve: 3, reactivity: 0.95, placementError: 0.4 },
};
