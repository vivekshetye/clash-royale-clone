import { describe, expect, it } from 'vitest';
import { DOUBLE_ELIXIR_AT, OVERTIME_SECONDS, REGULATION_SECONDS } from '../constants';
import { makeEngine, mut, run, skipCountdown, towerOf } from './helpers';

describe('match flow', () => {
  it('opens in the countdown phase and then starts the battle', () => {
    const engine = makeEngine();
    expect(engine.state.phase).toBe('countdown');

    skipCountdown(engine);
    expect(engine.state.phase).toBe('normal');
    expect(engine.state.timeRemaining).toBeCloseTo(REGULATION_SECONDS, 0);
  });

  it('enters double elixir partway through regulation', () => {
    const engine = makeEngine();
    skipCountdown(engine);

    run(engine, DOUBLE_ELIXIR_AT - 1);
    expect(engine.state.phase).toBe('normal');

    run(engine, 2);
    expect(engine.state.phase).toBe('double');
  });

  it('a destroyed king tower ends the match immediately', () => {
    const engine = makeEngine();
    skipCountdown(engine);

    towerOf(engine, 'enemy', 'king')!.hp = 0;
    run(engine, 1 / 60);

    expect(engine.state.phase).toBe('finished');
    expect(engine.state.result).toBe('player');
  });

  it('losing your own king is a defeat', () => {
    const engine = makeEngine();
    skipCountdown(engine);

    towerOf(engine, 'player', 'king')!.hp = 0;
    run(engine, 1 / 60);

    expect(engine.state.result).toBe('enemy');
  });

  it('a crown lead at full time wins without overtime', () => {
    const engine = makeEngine();
    skipCountdown(engine);

    mut(engine).player.crowns = 1;
    run(engine, REGULATION_SECONDS + 0.5);

    expect(engine.state.phase).toBe('finished');
    expect(engine.state.result).toBe('player');
  });

  it('a tie at full time goes to sudden death', () => {
    const engine = makeEngine();
    skipCountdown(engine);
    run(engine, REGULATION_SECONDS + 0.5);

    expect(engine.state.phase).toBe('overtime');
    expect(engine.state.timeRemaining).toBeGreaterThan(0);
    expect(engine.state.timeRemaining).toBeLessThanOrEqual(OVERTIME_SECONDS);
  });

  it('breaks a still-tied overtime on tower damage', () => {
    const engine = makeEngine();
    skipCountdown(engine);
    run(engine, REGULATION_SECONDS + 0.5);
    expect(engine.state.phase).toBe('overtime');

    // Neither side has a crown, but the player chipped more tower health.
    mut(engine).player.towerDamage = 900;
    mut(engine).enemy.towerDamage = 400;
    run(engine, OVERTIME_SECONDS + 0.5);

    expect(engine.state.phase).toBe('finished');
    expect(engine.state.result).toBe('player');
  });

  it('declares a draw when overtime settles nothing at all', () => {
    const engine = makeEngine();
    skipCountdown(engine);
    run(engine, REGULATION_SECONDS + 0.5);

    mut(engine).player.towerDamage = 0;
    mut(engine).enemy.towerDamage = 0;
    mut(engine).player.crowns = 0;
    mut(engine).enemy.crowns = 0;
    run(engine, OVERTIME_SECONDS + 0.5);

    expect(engine.state.result).toBe('draw');
  });

  it('refuses deploys once the match is over', () => {
    const engine = makeEngine();
    skipCountdown(engine);
    towerOf(engine, 'enemy', 'king')!.hp = 0;
    run(engine, 1 / 60);

    expect(engine.deployFromHand('player', 0, { x: 4, y: 22 })).toEqual({
      ok: false,
      reason: 'match-over',
    });
  });

  it('pausing stops the simulation advancing', () => {
    const engine = makeEngine();
    skipCountdown(engine);
    engine.pause();

    const before = engine.state.elapsed;
    engine.advance(1);
    expect(engine.state.elapsed).toBe(before);

    engine.resume();
    engine.advance(0.5);
    expect(engine.state.elapsed).toBeGreaterThan(before);
  });

  it('restart clears the board and resets the clock', () => {
    const engine = makeEngine();
    skipCountdown(engine);
    mut(engine).player.elixir = 10;
    engine.deployFromHand('player', 0, { x: 4, y: 22 });
    run(engine, 5);

    expect(engine.state.units.length).toBeGreaterThan(0);

    engine.restart();

    expect(engine.state.units).toHaveLength(0);
    expect(engine.state.towers).toHaveLength(6);
    expect(engine.state.phase).toBe('countdown');
    expect(engine.state.player.crowns).toBe(0);
    expect(engine.state.result).toBeNull();
  });

  it('rejects an out-of-range hand index', () => {
    const engine = makeEngine();
    skipCountdown(engine);
    expect(engine.deployFromHand('player', 9, { x: 4, y: 22 })).toEqual({
      ok: false,
      reason: 'bad-hand-index',
    });
  });
});
