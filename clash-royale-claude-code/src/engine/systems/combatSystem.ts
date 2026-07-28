import type { EventBus } from '../events';
import { dist } from '../Vec2';
import type { Combatant, GameState, Projectile, Team, Unit } from '../types';
import { findById, isInRange, selectTarget, selectTowerTarget } from './targetingSystem';

/**
 * Applies damage, attributes it to the attacker, and emits the events the
 * presentation layers turn into numbers, flashes, and sounds.
 *
 * This is the ONLY place hp is reduced, which keeps damage accounting (and the
 * end-of-match stats) honest.
 */
export function applyDamage(
  state: GameState,
  victim: Combatant,
  amount: number,
  attackerTeam: Team,
  bus: EventBus,
  attackerId?: number,
): void {
  if (victim.hp <= 0 || amount <= 0) return;

  const dealt = Math.min(victim.hp, amount);
  victim.hp -= dealt;
  victim.hitFlash = 0.12;

  if (attackerId !== undefined) {
    const attacker = findById(state, attackerId);
    if (attacker) attacker.damageDealt += dealt;
  }

  // Tower damage is the tiebreaker when a match runs out the clock.
  if (victim.kind === 'tower') {
    const side = attackerTeam === 'player' ? state.player : state.enemy;
    side.towerDamage += dealt;

    // Damaging a king tower wakes it up, even through a spell.
    const tower = victim as { role?: string; active?: boolean };
    if (tower.role === 'king') tower.active = true;
  }

  bus.emit({
    type: 'hit',
    team: attackerTeam,
    pos: { x: victim.pos.x, y: victim.pos.y },
    damage: dealt,
    crit: dealt >= 300,
  });
}

/** Splash hits everything hostile to `team` within `radius` of `center`. */
export function applySplash(
  state: GameState,
  center: { x: number; y: number },
  radius: number,
  damage: number,
  team: Team,
  bus: EventBus,
  attackerId: number | undefined,
  includeStructures: boolean,
  structureFactor = 1,
): void {
  for (const u of state.units) {
    if (u.team === team || u.hp <= 0) continue;
    if (dist(u.pos, center) > radius + u.radius) continue;
    const isStructure = u.kind === 'building';
    if (isStructure && !includeStructures) continue;
    applyDamage(state, u, damage * (isStructure ? structureFactor : 1), team, bus, attackerId);
  }
  if (!includeStructures) return;
  for (const t of state.towers) {
    if (t.team === team || t.hp <= 0) continue;
    if (dist(t.pos, center) > radius + t.radius) continue;
    applyDamage(state, t, damage * structureFactor, team, bus, attackerId);
  }
}

function spawnProjectile(state: GameState, attacker: Combatant, target: Combatant): void {
  const style: Projectile['style'] =
    attacker.kind === 'tower'
      ? 'bolt'
      : attacker.splashRadius > 0
        ? 'fireball'
        : attacker.kind === 'building'
          ? 'cannonball'
          : 'arrow';

  state.projectiles.push({
    id: state.nextId++,
    team: attacker.team,
    pos: { x: attacker.pos.x, y: attacker.pos.y },
    targetId: target.id,
    targetPos: { x: target.pos.x, y: target.pos.y },
    speed: attacker.projectileSpeed,
    damage: attacker.damage,
    splashRadius: attacker.splashRadius,
    sourceId: attacker.id,
    style,
  });
}

/** Resolves one attack from `attacker` against `target`, ranged or melee. */
function fire(state: GameState, attacker: Combatant, target: Combatant, bus: EventBus): void {
  attacker.attackCooldown = attacker.attackSpeed;

  bus.emit({
    type: 'attack',
    team: attacker.team,
    pos: { x: attacker.pos.x, y: attacker.pos.y },
    melee: attacker.projectileSpeed === 0,
  });

  if (attacker.projectileSpeed > 0) {
    spawnProjectile(state, attacker, target);
    return;
  }

  // Melee resolves instantly.
  if (attacker.splashRadius > 0) {
    applySplash(
      state,
      target.pos,
      attacker.splashRadius,
      attacker.damage,
      attacker.team,
      bus,
      attacker.id,
      true,
    );
  } else {
    applyDamage(state, target, attacker.damage, attacker.team, bus, attacker.id);
  }
}

export function updateCombat(state: GameState, dt: number, bus: EventBus): void {
  // --- troops and buildings ---
  for (const unit of state.units) {
    if (unit.hp <= 0) continue;
    unit.attackAnim = Math.max(0, unit.attackAnim - dt);
    unit.hitFlash = Math.max(0, unit.hitFlash - dt);
    if (unit.deployTimer > 0) continue;

    unit.attackCooldown = Math.max(0, unit.attackCooldown - dt);
    unit.targetId = selectTarget(state, unit);

    const target = unit.targetId !== null ? findById(state, unit.targetId) : null;
    if (!target || !isInRange(unit, target)) continue;

    if (unit.attackCooldown <= 0) {
      fire(state, unit, target, bus);
      unit.attackAnim = 0.25;
    }
  }

  // --- towers ---
  for (const tower of state.towers) {
    if (tower.hp <= 0) continue;
    tower.hitFlash = Math.max(0, tower.hitFlash - dt);
    if (!tower.active) continue;

    tower.attackCooldown = Math.max(0, tower.attackCooldown - dt);
    tower.targetId = selectTowerTarget(state, tower);

    const target = tower.targetId !== null ? findById(state, tower.targetId) : null;
    if (!target) continue;

    if (tower.attackCooldown <= 0) {
      fire(state, tower, target, bus);
    }
  }
}

/** Ticks down finite-lifetime entities such as the Cannon. */
export function updateLifetimes(state: GameState, dt: number): void {
  for (const unit of state.units as Unit[]) {
    if (unit.lifetime === Infinity) continue;
    unit.lifetime -= dt;
    if (unit.lifetime <= 0) unit.hp = 0;
  }
}
