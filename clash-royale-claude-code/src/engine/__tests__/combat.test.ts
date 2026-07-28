import { describe, expect, it } from 'vitest';
import { EventBus } from '../events';
import { applyDamage, applySplash } from '../systems/combatSystem';
import { makeEngine, mut, placeUnit, run, skipCountdown, towerOf } from './helpers';

describe('combat', () => {
  it('clamps damage so hp never goes negative', () => {
    const engine = makeEngine();
    const bus = new EventBus();
    const victim = placeUnit(engine, { team: 'enemy', pos: { x: 5, y: 20 }, hp: 50, maxHp: 50 });

    applyDamage(mut(engine), victim, 500, 'player', bus);
    expect(victim.hp).toBe(0);
  });

  it('credits damage to the attacker', () => {
    const engine = makeEngine();
    const bus = new EventBus();
    const attacker = placeUnit(engine, { team: 'player', pos: { x: 5, y: 20 } });
    const victim = placeUnit(engine, { team: 'enemy', pos: { x: 6, y: 20 }, hp: 300, maxHp: 300 });

    applyDamage(mut(engine), victim, 120, 'player', bus, attacker.id);
    expect(attacker.damageDealt).toBe(120);
  });

  it('splash hits every enemy in radius but spares friendlies', () => {
    const engine = makeEngine();
    const bus = new EventBus();

    const foeA = placeUnit(engine, { team: 'enemy', pos: { x: 5, y: 20 }, hp: 400, maxHp: 400 });
    const foeB = placeUnit(engine, { team: 'enemy', pos: { x: 5.8, y: 20 }, hp: 400, maxHp: 400 });
    const foeFar = placeUnit(engine, { team: 'enemy', pos: { x: 12, y: 20 }, hp: 400, maxHp: 400 });
    const friend = placeUnit(engine, { team: 'player', pos: { x: 5.2, y: 20 }, hp: 400, maxHp: 400 });

    applySplash(mut(engine), { x: 5, y: 20 }, 1.5, 100, 'player', bus, undefined, false);

    expect(foeA.hp).toBe(300);
    expect(foeB.hp).toBe(300);
    expect(foeFar.hp).toBe(400);
    expect(friend.hp).toBe(400);
  });

  it('records tower damage against the attacking side', () => {
    const engine = makeEngine();
    const bus = new EventBus();
    const tower = towerOf(engine, 'enemy', 'princess', 'left')!;

    applyDamage(mut(engine), tower, 250, 'player', bus);
    expect(engine.state.player.towerDamage).toBe(250);
  });

  it('a melee unit adjacent to a tower actually damages it', () => {
    const engine = makeEngine();
    skipCountdown(engine);
    const tower = towerOf(engine, 'enemy', 'princess', 'left')!;
    const startHp = tower.hp;

    placeUnit(engine, {
      team: 'player',
      pos: { x: tower.pos.x, y: tower.pos.y + tower.radius + 0.9 },
      damage: 100,
      attackSpeed: 0.5,
      speed: 0,
      targets: 'buildings',
    });

    run(engine, 2);
    expect(tower.hp).toBeLessThan(startHp);
  });

  it('projectiles travel and deal damage on impact', () => {
    const engine = makeEngine();
    skipCountdown(engine);

    const victim = placeUnit(engine, {
      team: 'enemy',
      pos: { x: 5, y: 19 },
      hp: 2000,
      maxHp: 2000,
      speed: 0,
    });

    placeUnit(engine, {
      team: 'player',
      pos: { x: 5, y: 22 },
      damage: 150,
      attackSpeed: 1,
      range: 5,
      speed: 0,
      projectileSpeed: 10,
      targets: 'both',
    });

    run(engine, 1.5);
    expect(victim.hp).toBeLessThan(2000);
  });

  it('kills units whose lifetime expires (buildings)', () => {
    const engine = makeEngine();
    skipCountdown(engine);

    placeUnit(engine, {
      team: 'player',
      kind: 'building',
      cardId: 'cannon',
      pos: { x: 9, y: 22 },
      speed: 0,
      lifetime: 1,
    });

    expect(engine.state.units).toHaveLength(1);
    run(engine, 1.5);
    expect(engine.state.units).toHaveLength(0);
  });
});
