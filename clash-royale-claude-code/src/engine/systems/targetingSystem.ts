import { AGGRO_RANGE, RETARGET_HYSTERESIS } from '../constants';
import { dist } from '../Vec2';
import type { Combatant, GameState, TargetType, Tower, Unit } from '../types';

/** Can `attacker` legally shoot at `victim`, ignoring distance? */
export function canTarget(attacker: Combatant, victim: Combatant): boolean {
  if (victim.team === attacker.team) return false;
  if (victim.hp <= 0) return false;

  const rule: TargetType = attacker.targets;
  if (rule === 'buildings') {
    return victim.kind === 'tower' || victim.kind === 'building';
  }
  if (rule === 'ground') return victim.domain === 'ground';
  if (rule === 'air') return victim.domain === 'air';
  return true; // 'both'
}

/** Edge-to-edge distance; negative values mean the hitboxes overlap. */
export function gapBetween(a: Combatant, b: Combatant): number {
  return dist(a.pos, b.pos) - a.radius - b.radius;
}

export function isInRange(attacker: Combatant, victim: Combatant): boolean {
  return gapBetween(attacker, victim) <= attacker.range;
}

/**
 * All living things an attacker could conceivably hit. Kept as a generator-free
 * array build because it is called once per unit per tick.
 */
function candidates(state: GameState, attacker: Combatant): Combatant[] {
  const out: Combatant[] = [];
  for (const u of state.units) {
    if (canTarget(attacker, u)) out.push(u);
  }
  for (const t of state.towers) {
    if (canTarget(attacker, t)) out.push(t);
  }
  return out;
}

export function findById(state: GameState, id: number): Combatant | null {
  for (const u of state.units) if (u.id === id) return u;
  for (const t of state.towers) if (t.id === id) return t;
  return null;
}

/**
 * Picks a target for `attacker`.
 *
 * Troops prefer nearby enemy troops within AGGRO_RANGE — that is what makes
 * pushes actually collide instead of walking past each other — and otherwise
 * commit to the nearest structure. `RETARGET_HYSTERESIS` stops units from
 * flip-flopping between two equidistant enemies every frame.
 */
export function selectTarget(state: GameState, attacker: Combatant): number | null {
  const options = candidates(state, attacker);
  if (options.length === 0) return null;

  const current = attacker.targetId !== null ? findById(state, attacker.targetId) : null;
  const currentValid = current !== null && current.hp > 0 && canTarget(attacker, current);
  const currentGap = currentValid ? gapBetween(attacker, current) : Infinity;

  // Buildings-only attackers (Giant) and towers never get distracted.
  const distractible = attacker.targets !== 'buildings';

  let best: Combatant | null = null;
  let bestScore = Infinity;

  for (const c of options) {
    const gap = gapBetween(attacker, c);
    const isStructure = c.kind === 'tower' || c.kind === 'building';

    // Mobile troops outside aggro range are not worth chasing; keep pushing.
    if (distractible && !isStructure && gap > AGGRO_RANGE && !isInRange(attacker, c)) continue;

    // Prefer troops over structures by discounting their effective distance.
    const score = isStructure && distractible ? gap + AGGRO_RANGE : gap;
    if (score < bestScore) {
      bestScore = score;
      best = c;
    }
  }

  if (!best) return currentValid ? attacker.targetId : null;
  if (currentValid && bestScore > currentGap - RETARGET_HYSTERESIS) return attacker.targetId;
  return best.id;
}

/** Towers use a simpler rule: always the nearest thing they can legally hit. */
export function selectTowerTarget(state: GameState, tower: Tower): number | null {
  let best: Unit | null = null;
  let bestGap = Infinity;
  for (const u of state.units) {
    if (!canTarget(tower, u)) continue;
    if (u.deployTimer > 0) continue; // don't shoot units still materialising
    const gap = gapBetween(tower, u);
    if (gap <= tower.range && gap < bestGap) {
      bestGap = gap;
      best = u;
    }
  }
  return best ? best.id : null;
}
