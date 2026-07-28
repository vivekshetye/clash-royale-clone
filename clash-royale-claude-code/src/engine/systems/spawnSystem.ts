import { getCard, type CardDefinition } from '@/data/cards';
import { DEPLOY_TIME, LANE_X } from '../constants';
import type { EventBus } from '../events';
import type { GameState, Lane, SpellCast, Team, Unit, Vec2 } from '../types';
import type { Rng } from '@/utils/rng';

/**
 * Arranges `count` bodies in a tidy formation around the drop point so a
 * 4-skeleton card does not spawn as one overlapping blob.
 */
function formationOffsets(count: number, spread: number): Vec2[] {
  if (count === 1) return [{ x: 0, y: 0 }];
  if (count === 2) {
    return [
      { x: -spread, y: 0 },
      { x: spread, y: 0 },
    ];
  }
  if (count === 3) {
    return [
      { x: -spread, y: spread * 0.6 },
      { x: spread, y: spread * 0.6 },
      { x: 0, y: -spread * 0.7 },
    ];
  }
  // 4+ bodies: an even ring.
  return Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2;
    return { x: Math.cos(a) * spread, y: Math.sin(a) * spread };
  });
}

const laneFor = (x: number): Lane => (x < (LANE_X.left + LANE_X.right) / 2 ? 'left' : 'right');

function buildUnit(card: CardDefinition, team: Team, pos: Vec2, id: number): Unit {
  const hp = card.hp ?? 100;
  return {
    id,
    kind: card.role === 'building' ? 'building' : 'troop',
    cardId: card.id,
    team,
    pos: { x: pos.x, y: pos.y },
    hp,
    maxHp: hp,
    radius: card.radius ?? 0.45,
    domain: card.domain ?? 'ground',
    targets: card.targets ?? 'ground',
    damage: card.damage ?? 0,
    attackSpeed: card.attackSpeed ?? 1,
    range: card.range ?? 0.6,
    attackCooldown: card.attackSpeed ?? 1,
    targetId: null,
    splashRadius: card.splashRadius ?? 0,
    projectileSpeed: card.projectileSpeed ?? 0,
    deployTimer: DEPLOY_TIME,
    lifetime: card.lifetime ?? Infinity,
    hitFlash: 0,
    damageDealt: 0,
    speed: card.speed ?? 0,
    lane: laneFor(pos.x),
    // Troops start facing the enemy side so they never spawn back-to-front.
    facing: team === 'player' ? -Math.PI / 2 : Math.PI / 2,
    attackAnim: 0,
    waypoint: null,
  };
}

/**
 * Materialises a card at `pos`. Troops and buildings push `Unit`s into the
 * world; spells queue a `SpellCast` that resolves after its fuse.
 */
export function spawnCard(
  state: GameState,
  cardId: string,
  team: Team,
  pos: Vec2,
  bus: EventBus,
  rng: Rng,
): void {
  const card = getCard(cardId);

  bus.emit({ type: 'deploy', team, cardId, pos: { x: pos.x, y: pos.y } });

  if (card.role === 'spell') {
    const cast: SpellCast = {
      id: state.nextId++,
      team,
      cardId,
      pos: { x: pos.x, y: pos.y },
      radius: card.spellRadius ?? 2,
      damage: card.spellDamage ?? 0,
      towerDamageFactor: card.towerDamageFactor ?? 0.25,
      fuse: card.fuse ?? 0.5,
      afterglow: 0.45,
      resolved: false,
    };
    state.spells.push(cast);
    return;
  }

  const count = card.count ?? 1;
  const spread = (card.radius ?? 0.45) * 1.9;
  for (const off of formationOffsets(count, spread)) {
    const jitter = 0.08;
    const p: Vec2 = {
      x: pos.x + off.x + rng.range(-jitter, jitter),
      y: pos.y + off.y + rng.range(-jitter, jitter),
    };
    state.units.push(buildUnit(card, team, p, state.nextId++));
  }
}
