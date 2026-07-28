import type { EventBus } from '../events';
import { dist } from '../Vec2';
import type { GameState } from '../types';
import { applyDamage, applySplash } from './combatSystem';
import { findById } from './targetingSystem';

/** Impact is registered when the projectile gets this close, in tiles. */
const IMPACT_EPSILON = 0.35;

/**
 * Projectiles home on their target while it lives. If the target dies in
 * flight, the shot continues to the last known position and fizzles there
 * (splash shots still detonate, which is why Baby Dragon can clean up).
 */
export function updateProjectiles(state: GameState, dt: number, bus: EventBus): void {
  const survivors = [];

  for (const p of state.projectiles) {
    const target = p.targetId !== null ? findById(state, p.targetId) : null;

    if (target && target.hp > 0) {
      p.targetPos.x = target.pos.x;
      p.targetPos.y = target.pos.y;
    } else {
      p.targetId = null;
    }

    const step = p.speed * dt;
    const remaining = dist(p.pos, p.targetPos);

    if (remaining <= Math.max(step, IMPACT_EPSILON)) {
      p.pos.x = p.targetPos.x;
      p.pos.y = p.targetPos.y;
      detonate(state, p, bus, target && target.hp > 0 ? target.id : null);
      continue;
    }

    p.pos.x += ((p.targetPos.x - p.pos.x) / remaining) * step;
    p.pos.y += ((p.targetPos.y - p.pos.y) / remaining) * step;
    survivors.push(p);
  }

  state.projectiles = survivors;
}

function detonate(
  state: GameState,
  p: GameState['projectiles'][number],
  bus: EventBus,
  liveTargetId: number | null,
): void {
  if (p.splashRadius > 0) {
    applySplash(state, p.pos, p.splashRadius, p.damage, p.team, bus, p.sourceId, true);
    bus.emit({
      type: 'spellImpact',
      team: p.team,
      cardId: p.style,
      pos: { x: p.pos.x, y: p.pos.y },
      radius: p.splashRadius,
    });
    return;
  }

  // Single-target shots only connect if the intended victim is still alive.
  if (liveTargetId === null) return;
  const victim = findById(state, liveTargetId);
  if (victim) applyDamage(state, victim, p.damage, p.team, bus, p.sourceId);
}
