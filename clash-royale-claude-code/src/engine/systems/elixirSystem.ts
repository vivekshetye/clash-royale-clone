import { ELIXIR_MAX, ELIXIR_PERIOD, ELIXIR_RATE_BY_PHASE } from '../constants';
import type { EventBus } from '../events';
import type { GameState, PlayerState } from '../types';

/**
 * Elixir accrues continuously (not in discrete pips) so the bar animates
 * smoothly, and is capped at ELIXIR_MAX. Rate is driven entirely by the match
 * phase, so double/triple elixir needs no special-casing elsewhere.
 */
export function updateElixir(state: GameState, dt: number, bus: EventBus, enemyRateMultiplier: number): void {
  const rate = ELIXIR_RATE_BY_PHASE[state.phase];
  if (rate === 0) return;

  accrue(state.player, (dt / ELIXIR_PERIOD) * rate, 'player', bus);
  accrue(state.enemy, (dt / ELIXIR_PERIOD) * rate * enemyRateMultiplier, 'enemy', bus);
}

function accrue(p: PlayerState, amount: number, team: 'player' | 'enemy', bus: EventBus): void {
  if (p.elixir >= ELIXIR_MAX) return;
  const before = p.elixir;
  p.elixir = Math.min(ELIXIR_MAX, p.elixir + amount);
  if (before < ELIXIR_MAX && p.elixir >= ELIXIR_MAX) {
    bus.emit({ type: 'elixirFull', team });
  }
}

/** Returns true and debits the cost when affordable; false otherwise. */
export function trySpend(p: PlayerState, cost: number): boolean {
  if (p.elixir < cost) return false;
  p.elixir -= cost;
  p.elixirSpent += cost;
  return true;
}
