import type { EventBus } from '../events';
import type { GameState } from '../types';
import { applySplash } from './combatSystem';

/**
 * Spells detonate once their fuse expires, then linger briefly as a visual
 * before being culled. Damage to towers is scaled by `towerDamageFactor` so a
 * player cannot simply spell a tower down.
 */
export function updateSpells(state: GameState, dt: number, bus: EventBus): void {
  const survivors = [];

  for (const spell of state.spells) {
    if (!spell.resolved) {
      spell.fuse -= dt;
      if (spell.fuse <= 0) {
        spell.resolved = true;
        applySplash(
          state,
          spell.pos,
          spell.radius,
          spell.damage,
          spell.team,
          bus,
          undefined,
          true,
          spell.towerDamageFactor,
        );
        bus.emit({
          type: 'spellImpact',
          team: spell.team,
          cardId: spell.cardId,
          pos: { x: spell.pos.x, y: spell.pos.y },
          radius: spell.radius,
        });
      }
    } else {
      spell.afterglow -= dt;
    }

    if (spell.afterglow > 0) survivors.push(spell);
  }

  state.spells = survivors;
}
