import { describe, expect, it } from 'vitest';
import { canTarget, selectTarget } from '../systems/targetingSystem';
import { makeEngine, placeUnit, skipCountdown, towerOf } from './helpers';

describe('targeting', () => {
  it('never targets a friendly unit', () => {
    const engine = makeEngine();
    const a = placeUnit(engine, { team: 'player', pos: { x: 5, y: 20 } });
    const b = placeUnit(engine, { team: 'player', pos: { x: 6, y: 20 } });
    expect(canTarget(a, b)).toBe(false);
  });

  it('ground-only attackers cannot target air units', () => {
    const engine = makeEngine();
    const ground = placeUnit(engine, { team: 'player', pos: { x: 5, y: 20 }, targets: 'ground' });
    const flyer = placeUnit(engine, { team: 'enemy', pos: { x: 6, y: 20 }, domain: 'air' });

    expect(canTarget(ground, flyer)).toBe(false);
    expect(selectTarget(engine.state, ground)).not.toBe(flyer.id);
  });

  it("'both' attackers can target air and ground alike", () => {
    const engine = makeEngine();
    const shooter = placeUnit(engine, { team: 'player', pos: { x: 5, y: 20 }, targets: 'both' });
    const flyer = placeUnit(engine, { team: 'enemy', pos: { x: 6, y: 20 }, domain: 'air' });
    const walker = placeUnit(engine, { team: 'enemy', pos: { x: 7, y: 20 } });

    expect(canTarget(shooter, flyer)).toBe(true);
    expect(canTarget(shooter, walker)).toBe(true);
  });

  it('building-targeting troops ignore troops entirely', () => {
    const engine = makeEngine();
    const giant = placeUnit(engine, {
      team: 'player',
      pos: { x: 3.5, y: 18 },
      targets: 'buildings',
    });
    placeUnit(engine, { team: 'enemy', pos: { x: 4, y: 18 } });

    const targetId = selectTarget(engine.state, giant);
    const target = engine.state.towers.find((t) => t.id === targetId);

    // It must have picked a structure, not the adjacent enemy troop.
    expect(target).toBeDefined();
    expect(target?.team).toBe('enemy');
  });

  it('prefers a nearby enemy troop over a distant tower', () => {
    const engine = makeEngine();
    const knight = placeUnit(engine, { team: 'player', pos: { x: 3.5, y: 17 } });
    const foe = placeUnit(engine, { team: 'enemy', pos: { x: 3.8, y: 16.6 } });

    expect(selectTarget(engine.state, knight)).toBe(foe.id);
  });

  it('falls back to a tower when no troop is in aggro range', () => {
    const engine = makeEngine();
    const knight = placeUnit(engine, { team: 'player', pos: { x: 3.5, y: 13 } });

    const targetId = selectTarget(engine.state, knight);
    const enemyPrincess = towerOf(engine, 'enemy', 'princess', 'left');

    expect(targetId).toBe(enemyPrincess?.id);
  });

  it('towers do not shoot units that are still deploying', () => {
    const engine = makeEngine();
    skipCountdown(engine);
    const tower = towerOf(engine, 'enemy', 'princess', 'left')!;

    placeUnit(engine, {
      team: 'player',
      pos: { x: tower.pos.x, y: tower.pos.y + 2 },
      deployTimer: 1,
    });

    engine.step(1 / 60);
    expect(tower.targetId).toBeNull();
  });
});
