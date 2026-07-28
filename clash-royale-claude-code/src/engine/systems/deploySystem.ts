import { getCard } from '@/data/cards';
import {
  ARENA_H,
  ARENA_W,
  ENEMY_DEPLOY_MAX_Y,
  PLAYER_DEPLOY_MIN_Y,
  TERRITORY_PUSH,
} from '../constants';
import type { GameState, Lane, Team, Vec2 } from '../types';
import { hasPrincess } from './towerSystem';

/**
 * Which lane a given x-coordinate belongs to. Used to work out whether the
 * player has earned forward deployment on this side of the arena.
 */
export const laneOf = (x: number): Lane => (x < ARENA_W / 2 ? 'left' : 'right');

/**
 * The frontier row a team may deploy up to.
 *
 * Normally you are confined to your own half. Knocking out an enemy princess
 * tower opens up that lane, letting you deploy `TERRITORY_PUSH` rows deeper on
 * that side only — the mechanic that makes a first tower so valuable.
 */
export function deployFrontier(state: GameState, team: Team, lane: Lane): number {
  const enemyTeam: Team = team === 'player' ? 'enemy' : 'player';
  const conquered = !hasPrincess(state, enemyTeam, lane);

  if (team === 'player') {
    return conquered ? PLAYER_DEPLOY_MIN_Y - TERRITORY_PUSH : PLAYER_DEPLOY_MIN_Y;
  }
  return conquered ? ENEMY_DEPLOY_MAX_Y + TERRITORY_PUSH : ENEMY_DEPLOY_MAX_Y;
}

/**
 * Is `pos` a legal drop point for `team` playing `cardId`?
 *
 * Spells may be cast anywhere on the board; troops and buildings are bound by
 * the territory frontier.
 */
export function canDeployAt(state: GameState, team: Team, cardId: string, pos: Vec2): boolean {
  if (state.phase === 'finished') return false;
  if (pos.x < 0.5 || pos.x > ARENA_W - 0.5 || pos.y < 0.5 || pos.y > ARENA_H - 0.5) return false;

  if (getCard(cardId).role === 'spell') return true;

  const frontier = deployFrontier(state, team, laneOf(pos.x));
  return team === 'player' ? pos.y >= frontier : pos.y <= frontier;
}

/** Nudges an out-of-bounds drop to the nearest legal point, for forgiving UX. */
export function clampToDeployZone(state: GameState, team: Team, cardId: string, pos: Vec2): Vec2 {
  const x = Math.min(Math.max(pos.x, 0.6), ARENA_W - 0.6);
  if (getCard(cardId).role === 'spell') {
    return { x, y: Math.min(Math.max(pos.y, 0.6), ARENA_H - 0.6) };
  }

  const frontier = deployFrontier(state, team, laneOf(x));
  const y =
    team === 'player'
      ? Math.min(Math.max(pos.y, frontier), ARENA_H - 0.6)
      : Math.max(Math.min(pos.y, frontier), 0.6);
  return { x, y };
}
