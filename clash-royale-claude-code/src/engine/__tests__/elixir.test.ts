import { describe, expect, it } from 'vitest';
import {
  DOUBLE_ELIXIR_AT,
  ELIXIR_MAX,
  ELIXIR_PERIOD,
  ELIXIR_START,
  REGULATION_SECONDS,
} from '../constants';
import { makeEngine, mut, run, skipCountdown } from './helpers';

describe('elixir', () => {
  it('starts at the configured amount', () => {
    const engine = makeEngine();
    expect(engine.state.player.elixir).toBe(ELIXIR_START);
    expect(engine.state.enemy.elixir).toBe(ELIXIR_START);
  });

  it('accrues one elixir per ELIXIR_PERIOD at base rate', () => {
    const engine = makeEngine();
    skipCountdown(engine);

    const before = engine.state.player.elixir;
    run(engine, ELIXIR_PERIOD);

    expect(engine.state.player.elixir).toBeCloseTo(Math.min(ELIXIR_MAX, before + 1), 1);
  });

  it('never exceeds the cap', () => {
    const engine = makeEngine();
    skipCountdown(engine);
    run(engine, 60);
    expect(engine.state.player.elixir).toBeLessThanOrEqual(ELIXIR_MAX);
  });

  it('doubles the rate once the match passes DOUBLE_ELIXIR_AT', () => {
    const engine = makeEngine();
    skipCountdown(engine);

    // Get to just past the double-elixir threshold, then drain the bar so
    // regeneration is not masked by the cap.
    run(engine, DOUBLE_ELIXIR_AT + 0.5);
    expect(engine.state.phase).toBe('double');

    mut(engine).player.elixir = 0;
    run(engine, ELIXIR_PERIOD);
    expect(engine.state.player.elixir).toBeCloseTo(2, 1);
  });

  it('triples the rate in overtime', () => {
    const engine = makeEngine();
    skipCountdown(engine);
    run(engine, REGULATION_SECONDS + 0.5);

    expect(engine.state.phase).toBe('overtime');

    mut(engine).player.elixir = 0;
    run(engine, ELIXIR_PERIOD);
    expect(engine.state.player.elixir).toBeCloseTo(3, 1);
  });

  it('debits the card cost and cycles the hand on a successful deploy', () => {
    const engine = makeEngine();
    skipCountdown(engine);

    const cycleBefore = [...engine.state.player.hand.cycle];
    const played = cycleBefore[0];

    // Guarantee affordability regardless of which card the shuffle dealt.
    mut(engine).player.elixir = ELIXIR_MAX;
    const result = engine.deployFromHand('player', 0, { x: 4, y: 22 });

    expect(result.ok).toBe(true);
    expect(engine.state.player.elixir).toBeLessThan(ELIXIR_MAX);
    // The played card moves to the back; the rest shift forward by one.
    expect(engine.state.player.hand.cycle[0]).toBe(cycleBefore[1]);
    expect(engine.state.player.hand.cycle.at(-1)).toBe(played);
  });

  it('refuses a deploy that cannot be paid for', () => {
    const engine = makeEngine();
    skipCountdown(engine);
    mut(engine).player.elixir = 0;

    const result = engine.deployFromHand('player', 0, { x: 4, y: 22 });
    expect(result).toEqual({ ok: false, reason: 'not-enough-elixir' });
    expect(engine.state.units).toHaveLength(0);
  });
});
