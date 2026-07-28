import { describe, expect, it } from 'vitest';
import { getCard } from '@/data/cards';
import { ENEMY_DEPLOY_MAX_Y } from '../constants';
import { makeEngine, mut, run, skipCountdown } from './helpers';

/** These tests opt the opponent back in — it is the subject under test. */
const makeAiEngine = () => makeEngine({ aiEnabled: true });

describe('opponent AI', () => {
  it('eventually plays cards once it has elixir', () => {
    const engine = makeAiEngine();
    skipCountdown(engine);
    run(engine, 20);

    expect(engine.state.units.some((u) => u.team === 'enemy')).toBe(true);
    expect(engine.state.enemy.elixirSpent).toBeGreaterThan(0);
  });

  it('never spends elixir it does not have', () => {
    const engine = makeAiEngine();
    skipCountdown(engine);

    for (let i = 0; i < 60 * 60; i++) {
      engine.step(1 / 60);
      expect(engine.state.enemy.elixir).toBeGreaterThanOrEqual(0);
    }
  });

  it('only deploys troops inside its own territory', () => {
    const engine = makeAiEngine();
    skipCountdown(engine);
    run(engine, 45);

    const troops = engine.state.units.filter(
      (u) => u.team === 'enemy' && getCard(u.cardId).role !== 'spell',
    );
    expect(troops.length).toBeGreaterThan(0);

    for (const t of troops) {
      // Allow a small margin: units walk forward after they are placed.
      expect(t.pos.y).toBeLessThan(ENEMY_DEPLOY_MAX_Y + 12);
    }
  });

  it('threatens the player over the course of a match', () => {
    const engine = makeAiEngine();
    skipCountdown(engine);
    run(engine, 90);

    // With the player idle, the AI should be doing real work on the towers.
    expect(engine.state.enemy.towerDamage).toBeGreaterThan(0);
  });

  it('commits more elixir on higher difficulties', () => {
    // Aggregated across seeds: any single match is noisy because the AI's
    // choices depend on what the board happens to look like. The 30s mark is
    // used because by ~45s the AI has usually finished off an idle player,
    // after which spending plateaus and the comparison is meaningless.
    const totalSpend = (difficulty: 'easy' | 'normal' | 'hard') =>
      [1, 2, 3, 4, 5, 6, 7, 8].reduce((sum, seed) => {
        const engine = makeEngine({ aiEnabled: true, difficulty, seed });
        skipCountdown(engine);
        run(engine, 30);
        return sum + engine.state.enemy.elixirSpent;
      }, 0);

    const easy = totalSpend('easy');
    const normal = totalSpend('normal');
    const hard = totalSpend('hard');

    expect(easy).toBeLessThan(normal);
    expect(normal).toBeLessThanOrEqual(hard);
  });

  it('keeps the hand cycle valid after many plays', () => {
    const engine = makeAiEngine();
    skipCountdown(engine);
    run(engine, 120);

    const cycle = engine.state.enemy.hand.cycle;
    expect(cycle).toHaveLength(8);
    expect(new Set(cycle).size).toBe(8);
  });

  it('is fully deterministic for a given seed', () => {
    const play = () => {
      const engine = makeEngine({ aiEnabled: true, seed: 999 });
      skipCountdown(engine);
      run(engine, 40);
      return {
        units: engine.state.units.length,
        spent: engine.state.enemy.elixirSpent,
        damage: engine.state.enemy.towerDamage,
      };
    };

    expect(play()).toEqual(play());
  });

  it('does not act during the pre-match countdown', () => {
    const engine = makeAiEngine();
    run(engine, 2.5);

    expect(engine.state.phase).toBe('countdown');
    expect(engine.state.units).toHaveLength(0);
    expect(mut(engine).enemy.elixirSpent).toBe(0);
  });
});
