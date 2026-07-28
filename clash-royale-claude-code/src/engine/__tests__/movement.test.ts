import { describe, expect, it } from 'vitest';
import { BRIDGE_X, RIVER_BOTTOM, RIVER_TOP } from '../constants';
import { makeEngine, placeUnit, run, skipCountdown } from './helpers';

describe('movement', () => {
  it('advances a troop toward the enemy side', () => {
    const engine = makeEngine();
    skipCountdown(engine);

    const unit = placeUnit(engine, { team: 'player', pos: { x: BRIDGE_X.left, y: 24 } });
    const startY = unit.pos.y;

    run(engine, 2);
    expect(unit.pos.y).toBeLessThan(startY);
  });

  it('routes ground troops onto a bridge to cross the river', () => {
    const engine = makeEngine();
    skipCountdown(engine);

    // Start away from either bridge; the unit must divert to one.
    const unit = placeUnit(engine, { team: 'player', pos: { x: 9, y: 20 } });
    run(engine, 8);

    const nearBridge =
      Math.min(
        Math.abs(unit.pos.x - BRIDGE_X.left),
        Math.abs(unit.pos.x - BRIDGE_X.right),
      ) < 1.6;
    expect(nearBridge).toBe(true);
  });

  it('never leaves a ground troop stranded in open water', () => {
    const engine = makeEngine();
    skipCountdown(engine);

    const unit = placeUnit(engine, { team: 'player', pos: { x: 9, y: 20 } });
    run(engine, 12);

    const inRiver = unit.pos.y > RIVER_TOP && unit.pos.y < RIVER_BOTTOM;
    const onBridge =
      Math.abs(unit.pos.x - BRIDGE_X.left) < 1.4 || Math.abs(unit.pos.x - BRIDGE_X.right) < 1.4;

    expect(inRiver && !onBridge).toBe(false);
  });

  it('lets air units fly straight over the river', () => {
    const engine = makeEngine();
    skipCountdown(engine);

    const flyer = placeUnit(engine, {
      team: 'player',
      pos: { x: 9, y: 18 },
      domain: 'air',
      targets: 'both',
      speed: 2.3,
    });

    run(engine, 4);

    // It should have crossed without detouring toward a bridge.
    expect(flyer.pos.y).toBeLessThan(RIVER_TOP);
    expect(Math.abs(flyer.pos.x - 9)).toBeLessThan(4);
  });

  it('holds units frozen while they are still deploying', () => {
    const engine = makeEngine();
    skipCountdown(engine);

    const unit = placeUnit(engine, {
      team: 'player',
      pos: { x: BRIDGE_X.left, y: 24 },
      deployTimer: 1,
    });

    run(engine, 0.5);
    expect(unit.pos.y).toBeCloseTo(24, 1);

    run(engine, 1.5);
    expect(unit.pos.y).toBeLessThan(24);
  });

  it('separates stacked units so they do not occupy one point', () => {
    const engine = makeEngine();
    skipCountdown(engine);

    const a = placeUnit(engine, { team: 'player', pos: { x: 4, y: 24 } });
    const b = placeUnit(engine, { team: 'player', pos: { x: 4, y: 24 } });

    run(engine, 0.5);

    const gap = Math.hypot(a.pos.x - b.pos.x, a.pos.y - b.pos.y);
    expect(gap).toBeGreaterThan(0.1);
  });

  it('keeps units inside the arena bounds', () => {
    const engine = makeEngine();
    skipCountdown(engine);

    const unit = placeUnit(engine, { team: 'player', pos: { x: 0.6, y: 29 } });
    run(engine, 6);

    expect(unit.pos.x).toBeGreaterThanOrEqual(0);
    expect(unit.pos.y).toBeGreaterThanOrEqual(0);
    expect(unit.pos.x).toBeLessThanOrEqual(18);
    expect(unit.pos.y).toBeLessThanOrEqual(30);
  });
});
