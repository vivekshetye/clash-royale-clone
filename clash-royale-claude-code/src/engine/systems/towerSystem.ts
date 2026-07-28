import { ARENA_H, ARENA_W, KING_TOWER, PRINCESS_TOWER, TOWER_LAYOUT } from '../constants';
import type { EventBus } from '../events';
import type { GameState, Lane, Team, Tower } from '../types';

/**
 * Builds the six towers. The player defends the bottom of the arena (high y),
 * the enemy the top (low y); everything is mirrored about the arena midline.
 */
export function createTowers(startId: number): { towers: Tower[]; nextId: number } {
  const towers: Tower[] = [];
  let id = startId;

  const princess = (team: Team, lane: Lane): Tower => {
    const x = lane === 'left' ? TOWER_LAYOUT.princessOffsetX : ARENA_W - TOWER_LAYOUT.princessOffsetX;
    const y = team === 'enemy' ? TOWER_LAYOUT.princessY : ARENA_H - TOWER_LAYOUT.princessY;
    return {
      id: id++,
      kind: 'tower',
      role: 'princess',
      team,
      lane,
      pos: { x, y },
      hp: PRINCESS_TOWER.hp,
      maxHp: PRINCESS_TOWER.hp,
      radius: PRINCESS_TOWER.radius,
      domain: 'ground',
      targets: 'both',
      damage: PRINCESS_TOWER.damage,
      attackSpeed: PRINCESS_TOWER.attackSpeed,
      range: PRINCESS_TOWER.range,
      attackCooldown: 0,
      targetId: null,
      splashRadius: 0,
      projectileSpeed: PRINCESS_TOWER.projectileSpeed,
      deployTimer: 0,
      lifetime: Infinity,
      hitFlash: 0,
      damageDealt: 0,
      active: true,
    };
  };

  const king = (team: Team): Tower => ({
    id: id++,
    kind: 'tower',
    role: 'king',
    team,
    lane: null,
    pos: { x: ARENA_W / 2, y: team === 'enemy' ? TOWER_LAYOUT.kingY : ARENA_H - TOWER_LAYOUT.kingY },
    hp: KING_TOWER.hp,
    maxHp: KING_TOWER.hp,
    radius: KING_TOWER.radius,
    domain: 'ground',
    targets: 'both',
    damage: KING_TOWER.damage,
    attackSpeed: KING_TOWER.attackSpeed,
    range: KING_TOWER.range,
    attackCooldown: 0,
    targetId: null,
    splashRadius: 0,
    projectileSpeed: KING_TOWER.projectileSpeed,
    deployTimer: 0,
    lifetime: Infinity,
    hitFlash: 0,
    damageDealt: 0,
    // King towers sleep until a friendly princess falls or they take a hit.
    active: false,
  });

  for (const team of ['enemy', 'player'] as const) {
    towers.push(princess(team, 'left'), princess(team, 'right'), king(team));
  }

  return { towers, nextId: id };
}

/**
 * Removes destroyed towers, awards crowns, and wakes the king tower on the
 * side that just lost a princess.
 */
export function updateTowers(state: GameState, bus: EventBus): void {
  const survivors: Tower[] = [];
  const kingsToWake = new Set<Team>();

  for (const tower of state.towers) {
    if (tower.hp > 0) {
      survivors.push(tower);
      continue;
    }

    bus.emit({
      type: 'towerDestroyed',
      team: tower.team,
      pos: { x: tower.pos.x, y: tower.pos.y },
      role: tower.role,
    });

    // A crown goes to whoever the tower did NOT belong to.
    const scorer = tower.team === 'player' ? state.enemy : state.player;
    scorer.crowns += 1;

    if (tower.role === 'princess') kingsToWake.add(tower.team);
  }

  if (kingsToWake.size > 0) {
    for (const tower of survivors) {
      if (tower.role === 'king' && kingsToWake.has(tower.team)) tower.active = true;
    }
  }

  state.towers = survivors;
}

/** True when `team` still has the given princess tower standing. */
export function hasPrincess(state: GameState, team: Team, lane: Lane): boolean {
  return state.towers.some(
    (t) => t.team === team && t.role === 'princess' && t.lane === lane && t.hp > 0,
  );
}

export function kingAlive(state: GameState, team: Team): boolean {
  return state.towers.some((t) => t.team === team && t.role === 'king' && t.hp > 0);
}
