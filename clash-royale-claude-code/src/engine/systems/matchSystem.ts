import {
  COUNTDOWN_SECONDS,
  DOUBLE_ELIXIR_AT,
  OVERTIME_SECONDS,
  REGULATION_SECONDS,
} from '../constants';
import type { EventBus } from '../events';
import type { GameState, MatchResult } from '../types';
import { kingAlive } from './towerSystem';

/**
 * Drives the match clock and decides when the game is over.
 *
 * Phases: countdown -> normal -> double (last 60s of regulation) -> overtime
 * (sudden death, only if tied) -> finished.
 */
export function updateMatch(state: GameState, dt: number, bus: EventBus): void {
  if (state.phase === 'finished') return;

  // A destroyed king ends the match immediately, in any phase.
  const playerKing = kingAlive(state, 'player');
  const enemyKing = kingAlive(state, 'enemy');
  if (!playerKing || !enemyKing) {
    finish(state, !enemyKing && playerKing ? 'player' : !playerKing && enemyKing ? 'enemy' : 'draw', bus);
    return;
  }

  if (state.phase === 'countdown') {
    state.timeRemaining -= dt;
    if (state.timeRemaining <= 0) {
      state.phase = 'normal';
      state.timeRemaining = REGULATION_SECONDS;
      state.elapsed = 0;
      bus.emit({ type: 'phaseChange', phase: 'normal' });
    }
    return;
  }

  state.elapsed += dt;
  state.timeRemaining -= dt;

  if (state.phase === 'normal' && state.elapsed >= DOUBLE_ELIXIR_AT) {
    state.phase = 'double';
    bus.emit({ type: 'phaseChange', phase: 'double' });
  }

  if (state.timeRemaining > 0) return;

  // --- a period just expired ---
  if (state.phase === 'overtime') {
    finish(state, decideByCrownsThenDamage(state), bus);
    return;
  }

  // Regulation over: a crown lead wins outright, otherwise sudden death.
  if (state.player.crowns !== state.enemy.crowns) {
    finish(state, state.player.crowns > state.enemy.crowns ? 'player' : 'enemy', bus);
    return;
  }

  state.phase = 'overtime';
  state.timeRemaining = OVERTIME_SECONDS;
  bus.emit({ type: 'phaseChange', phase: 'overtime' });
}

/**
 * Overtime tiebreak: crowns first, then raw tower damage dealt. A true tie on
 * both is an honest draw.
 */
function decideByCrownsThenDamage(state: GameState): MatchResult {
  if (state.player.crowns !== state.enemy.crowns) {
    return state.player.crowns > state.enemy.crowns ? 'player' : 'enemy';
  }
  const diff = state.player.towerDamage - state.enemy.towerDamage;
  if (Math.abs(diff) < 1) return 'draw';
  return diff > 0 ? 'player' : 'enemy';
}

function finish(state: GameState, result: MatchResult, bus: EventBus): void {
  state.phase = 'finished';
  state.result = result;
  state.timeRemaining = 0;
  bus.emit({ type: 'phaseChange', phase: 'finished' });
  bus.emit({ type: 'matchEnd', result });
}

/** Initial clock values for a fresh match. */
export function initialClock(): Pick<GameState, 'phase' | 'timeRemaining' | 'elapsed' | 'result'> {
  return {
    phase: 'countdown',
    timeRemaining: COUNTDOWN_SECONDS,
    elapsed: 0,
    result: null,
  };
}
