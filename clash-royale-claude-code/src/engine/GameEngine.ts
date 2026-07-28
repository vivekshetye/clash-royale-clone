import { getCard } from '@/data/cards';
import { ENEMY_DECK, HAND_SIZE, PLAYER_DECK, type Difficulty } from '@/data/decks';
import { Rng } from '@/utils/rng';
import { ELIXIR_START, FIXED_DT, MAX_STEPS_PER_FRAME } from './constants';
import { EventBus } from './events';
import { OpponentAI } from './ai/OpponentAI';
import { trySpend, updateElixir } from './systems/elixirSystem';
import { updateCombat, updateLifetimes } from './systems/combatSystem';
import { canDeployAt } from './systems/deploySystem';
import { initialClock, updateMatch } from './systems/matchSystem';
import { updateMovement } from './systems/movementSystem';
import { updateProjectiles } from './systems/projectileSystem';
import { spawnCard } from './systems/spawnSystem';
import { updateSpells } from './systems/spellSystem';
import { createTowers, updateTowers } from './systems/towerSystem';
import type { GameState, HandState, PlayerState, ReadonlyGameState, Team, Vec2 } from './types';

export interface EngineOptions {
  difficulty?: Difficulty;
  seed?: number;
  playerDeck?: string[];
  enemyDeck?: string[];
  /**
   * Set false to stop the opponent from playing cards. Used by tests that need
   * to assert on the clock or on a hand-placed board without the AI adding
   * units or ending the match early.
   */
  aiEnabled?: boolean;
}

export type DeployFailure = 'not-enough-elixir' | 'illegal-position' | 'bad-hand-index' | 'match-over';

export type DeployOutcome = { ok: true } | { ok: false; reason: DeployFailure };

/**
 * Owns the entire simulation.
 *
 * The engine is deliberately free of DOM, React, and timers: callers pump it
 * with `advance(realDt)` and read `state`. Everything the presentation layer
 * needs to react to arrives through `bus`.
 */
export class GameEngine {
  readonly bus = new EventBus();

  private _state!: GameState;
  private rng!: Rng;
  private ai!: OpponentAI;
  private accumulator = 0;
  private _paused = false;
  private options: Required<EngineOptions>;

  constructor(options: EngineOptions = {}) {
    this.options = {
      difficulty: options.difficulty ?? 'normal',
      seed: options.seed ?? (Date.now() >>> 0),
      playerDeck: options.playerDeck ?? PLAYER_DECK,
      enemyDeck: options.enemyDeck ?? ENEMY_DECK,
      aiEnabled: options.aiEnabled ?? true,
    };
    this.reset();
  }

  get state(): ReadonlyGameState {
    return this._state;
  }

  get paused(): boolean {
    return this._paused;
  }

  pause(): void {
    this._paused = true;
  }

  resume(): void {
    this._paused = false;
    this.accumulator = 0;
  }

  togglePause(): void {
    if (this._paused) this.resume();
    else this.pause();
  }

  setDifficulty(difficulty: Difficulty): void {
    this.options.difficulty = difficulty;
    this.ai.setDifficulty(difficulty);
  }

  /** Tears down and rebuilds the whole match. */
  reset(options: EngineOptions = {}): void {
    Object.assign(this.options, options);

    this.rng = new Rng(this.options.seed);
    this.ai = new OpponentAI(this.options.difficulty, this.rng);
    this.ai.reset();
    this.accumulator = 0;
    this._paused = false;

    const { towers, nextId } = createTowers(1);

    this._state = {
      ...initialClock(),
      units: [],
      towers,
      projectiles: [],
      spells: [],
      player: createPlayer('player', this.options.playerDeck, this.rng),
      enemy: createPlayer('enemy', this.options.enemyDeck, this.rng),
      nextId,
      tick: 0,
    };
  }

  /** Re-runs the match with a fresh seed, keeping decks and difficulty. */
  restart(): void {
    this.reset({ seed: (Math.random() * 0xffffffff) >>> 0 });
  }

  /**
   * Advances the simulation by `realDt` real seconds using a fixed timestep, so
   * behaviour is identical on a 60Hz and a 144Hz display. Excess time beyond
   * MAX_STEPS_PER_FRAME is discarded rather than causing a spiral of death
   * after the tab has been backgrounded.
   */
  advance(realDt: number): void {
    if (this._paused || this._state.phase === 'finished') return;

    this.accumulator += Math.min(realDt, FIXED_DT * MAX_STEPS_PER_FRAME);

    let steps = 0;
    while (this.accumulator >= FIXED_DT && steps < MAX_STEPS_PER_FRAME) {
      this.step(FIXED_DT);
      this.accumulator -= FIXED_DT;
      steps++;
    }
  }

  /**
   * One fixed simulation tick. Order matters: intent (elixir, AI) resolves
   * before motion, motion before combat, and cleanup last so nothing acts on a
   * corpse within the same tick.
   */
  step(dt: number): void {
    const s = this._state;
    s.tick++;

    updateElixir(s, dt, this.bus, this.ai.elixirRateMultiplier);
    this.runAi(dt);
    updateMovement(s, dt);
    updateCombat(s, dt, this.bus);
    updateProjectiles(s, dt, this.bus);
    updateSpells(s, dt, this.bus);
    updateLifetimes(s, dt);
    this.cullDead();
    updateTowers(s, this.bus);
    updateMatch(s, dt, this.bus);
  }

  private runAi(dt: number): void {
    if (!this.options.aiEnabled) return;
    const decision = this.ai.update(this._state, dt);
    if (!decision) return;
    this.deployFromHand('enemy', decision.handIndex, decision.pos);
  }

  /** Removes dead units, emitting a death event for each so effects can fire. */
  private cullDead(): void {
    const s = this._state;
    if (!s.units.some((u) => u.hp <= 0)) return;

    const survivors = [];
    for (const u of s.units) {
      if (u.hp > 0) {
        survivors.push(u);
        continue;
      }
      this.bus.emit({
        type: 'death',
        team: u.team,
        pos: { x: u.pos.x, y: u.pos.y },
        cardId: u.cardId,
        radius: u.radius,
      });
    }
    s.units = survivors;
  }

  /**
   * Plays the card at `handIndex` for `team` at `pos`.
   *
   * Validates elixir and legality first, so callers can pass raw user input
   * without pre-checking. On success the card is cycled to the back of the
   * rotation and the next card slides into hand.
   */
  deployFromHand(team: Team, handIndex: number, pos: Vec2): DeployOutcome {
    const s = this._state;
    if (s.phase === 'finished') return { ok: false, reason: 'match-over' };

    const side: PlayerState = team === 'player' ? s.player : s.enemy;
    if (handIndex < 0 || handIndex >= HAND_SIZE) return { ok: false, reason: 'bad-hand-index' };

    const cardId = side.hand.cycle[handIndex];
    if (!cardId) return { ok: false, reason: 'bad-hand-index' };

    if (!canDeployAt(s, team, cardId, pos)) return { ok: false, reason: 'illegal-position' };

    const cost = getCard(cardId).cost;
    if (!trySpend(side, cost)) return { ok: false, reason: 'not-enough-elixir' };

    spawnCard(s, cardId, team, pos, this.bus, this.rng);
    cycleCard(side.hand, handIndex);
    return { ok: true };
  }

  /** True when the given hand slot is affordable right now. */
  canAfford(team: Team, handIndex: number): boolean {
    const side = team === 'player' ? this._state.player : this._state.enemy;
    const cardId = side.hand.cycle[handIndex];
    if (!cardId) return false;
    return side.elixir >= getCard(cardId).cost;
  }
}

function createPlayer(team: Team, deck: string[], rng: Rng): PlayerState {
  return {
    team,
    elixir: ELIXIR_START,
    hand: { cycle: rng.shuffle(deck) },
    crowns: 0,
    towerDamage: 0,
    elixirSpent: 0,
  };
}

/**
 * Moves the played card to the back of the cycle. Because the hand is just the
 * first four entries of `cycle`, this single splice both removes the card from
 * hand and promotes the next one — no separate draw pile needed.
 */
function cycleCard(hand: HandState, handIndex: number): void {
  const [played] = hand.cycle.splice(handIndex, 1);
  hand.cycle.push(played);
}
