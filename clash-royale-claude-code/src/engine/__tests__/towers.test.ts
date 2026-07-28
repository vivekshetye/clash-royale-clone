import { describe, expect, it } from 'vitest';
import { EventBus } from '../events';
import { applyDamage } from '../systems/combatSystem';
import { canDeployAt, deployFrontier } from '../systems/deploySystem';
import { PLAYER_DEPLOY_MIN_Y, TERRITORY_PUSH } from '../constants';
import { makeEngine, mut, run, skipCountdown, towerOf } from './helpers';

describe('towers', () => {
  it('creates three towers per side', () => {
    const engine = makeEngine();
    const player = engine.state.towers.filter((t) => t.team === 'player');
    const enemy = engine.state.towers.filter((t) => t.team === 'enemy');

    expect(player).toHaveLength(3);
    expect(enemy).toHaveLength(3);
    expect(player.filter((t) => t.role === 'princess')).toHaveLength(2);
    expect(player.filter((t) => t.role === 'king')).toHaveLength(1);
  });

  it('king towers start dormant', () => {
    const engine = makeEngine();
    expect(towerOf(engine, 'player', 'king')!.active).toBe(false);
    expect(towerOf(engine, 'enemy', 'king')!.active).toBe(false);
  });

  it('a king tower wakes when it takes direct damage', () => {
    const engine = makeEngine();
    const king = towerOf(engine, 'enemy', 'king')!;

    applyDamage(mut(engine), king, 10, 'player', new EventBus());
    expect(king.active).toBe(true);
  });

  it('a king tower wakes when its own princess tower falls', () => {
    const engine = makeEngine();
    skipCountdown(engine);

    const princess = towerOf(engine, 'enemy', 'princess', 'left')!;
    const king = towerOf(engine, 'enemy', 'king')!;
    expect(king.active).toBe(false);

    princess.hp = 0;
    run(engine, 1 / 60);

    expect(king.active).toBe(true);
  });

  it('awards a crown to the opposing side when a tower falls', () => {
    const engine = makeEngine();
    skipCountdown(engine);

    towerOf(engine, 'enemy', 'princess', 'left')!.hp = 0;
    run(engine, 1 / 60);

    expect(engine.state.player.crowns).toBe(1);
    expect(engine.state.enemy.crowns).toBe(0);
    expect(engine.state.towers.filter((t) => t.team === 'enemy')).toHaveLength(2);
  });

  it('confines the player to their own half by default', () => {
    const engine = makeEngine();
    expect(deployFrontier(engine.state, 'player', 'left')).toBe(PLAYER_DEPLOY_MIN_Y);
    expect(canDeployAt(engine.state, 'player', 'knight', { x: 3.5, y: 8 })).toBe(false);
    expect(canDeployAt(engine.state, 'player', 'knight', { x: 3.5, y: 22 })).toBe(true);
  });

  it('opens forward deployment in a lane once its tower is destroyed', () => {
    const engine = makeEngine();
    skipCountdown(engine);

    towerOf(engine, 'enemy', 'princess', 'left')!.hp = 0;
    run(engine, 1 / 60);

    // The conquered lane pushes forward...
    expect(deployFrontier(engine.state, 'player', 'left')).toBe(
      PLAYER_DEPLOY_MIN_Y - TERRITORY_PUSH,
    );
    expect(canDeployAt(engine.state, 'player', 'knight', { x: 3.5, y: 8 })).toBe(true);

    // ...while the untouched lane stays locked.
    expect(deployFrontier(engine.state, 'player', 'right')).toBe(PLAYER_DEPLOY_MIN_Y);
    expect(canDeployAt(engine.state, 'player', 'knight', { x: 14.5, y: 8 })).toBe(false);
  });

  it('lets spells be cast anywhere on the board', () => {
    const engine = makeEngine();
    expect(canDeployAt(engine.state, 'player', 'fireball', { x: 3.5, y: 4 })).toBe(true);
  });
});
