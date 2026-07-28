import { getCard, type Archetype, type CardDefinition } from '@/data/cards';
import { DIFFICULTY, type Difficulty, type DifficultySettings } from '@/data/decks';
import { ARENA_H, ARENA_W, LANE_X, RIVER_TOP } from '../constants';
import type { GameState, Lane, Unit, Vec2 } from '../types';
import { clampToDeployZone } from '../systems/deploySystem';
import type { Rng } from '@/utils/rng';

export interface AiDecision {
  handIndex: number;
  pos: Vec2;
}

/**
 * A small utility-scoring opponent.
 *
 * Each think tick it evaluates every card currently in hand against the board
 * and plays the highest-scoring option — but only if that score clears a bar,
 * so it banks elixir instead of dumping cards the moment it can afford them.
 */
export class OpponentAI {
  private settings: DifficultySettings;
  private cooldown = 0;

  constructor(
    difficulty: Difficulty,
    private rng: Rng,
  ) {
    this.settings = DIFFICULTY[difficulty];
  }

  get elixirRateMultiplier(): number {
    return this.settings.elixirRate;
  }

  setDifficulty(difficulty: Difficulty): void {
    this.settings = DIFFICULTY[difficulty];
  }

  reset(): void {
    this.cooldown = this.settings.thinkInterval;
  }

  /** Returns a play to make this tick, or null to keep saving. */
  update(state: GameState, dt: number): AiDecision | null {
    if (state.phase === 'countdown' || state.phase === 'finished') return null;

    this.cooldown -= dt;
    if (this.cooldown > 0) return null;
    this.cooldown = this.settings.thinkInterval;

    const hand = state.enemy.hand.cycle.slice(0, 4);
    const threats = this.threats(state);

    let bestScore = 0;
    let best: AiDecision | null = null;

    for (let i = 0; i < hand.length; i++) {
      const card = getCard(hand[i]);
      if (card.cost > state.enemy.elixir) continue;

      const { score, pos } = this.evaluate(state, card, threats);
      if (score > bestScore) {
        bestScore = score;
        best = { handIndex: i, pos };
      }
    }

    if (!best) return null;

    // Hold the line: don't spend down to zero unless the play is clearly good.
    const card = getCard(hand[best.handIndex]);
    const leftover = state.enemy.elixir - card.cost;
    const urgent = threats.length > 0 && bestScore > 6;
    if (leftover < this.settings.reserve && !urgent) return null;

    // Difficulty-scaled sloppiness in placement.
    const err = this.settings.placementError;
    const jittered: Vec2 = {
      x: best.pos.x + this.rng.range(-err, err),
      y: best.pos.y + this.rng.range(-err, err),
    };
    best.pos = clampToDeployZone(state, 'enemy', card.id, jittered);

    return best;
  }

  /** Player units on the enemy's half or approaching it. */
  private threats(state: GameState): Unit[] {
    return state.units.filter((u) => u.team === 'player' && u.hp > 0 && u.pos.y < RIVER_TOP + 6);
  }

  /**
   * Scores one card. Higher is better; 0 means "don't play this".
   *
   * The two modes are defensive (something is pushing at us — answer it) and
   * offensive (board is clear — start a push on the weaker lane).
   */
  private evaluate(
    state: GameState,
    card: CardDefinition,
    threats: Unit[],
  ): { score: number; pos: Vec2 } {
    if (threats.length > 0 && this.rng.next() < this.settings.reactivity) {
      return this.evaluateDefense(card, threats);
    }
    return this.evaluateOffense(state, card);
  }

  private evaluateDefense(card: CardDefinition, threats: Unit[]): { score: number; pos: Vec2 } {
    // Focus on the most dangerous cluster: deepest push, weighted by hp.
    const anchor = threats.reduce((a, b) => (b.pos.y + b.hp / 800 > a.pos.y + a.hp / 800 ? b : a));
    const anyAir = threats.some((t) => t.domain === 'air');
    const swarmSize = threats.length;
    const totalHp = threats.reduce((s, t) => s + t.hp, 0);

    let score = 0;

    if (card.role === 'spell') {
      // Spells want clustered, low-health groups. Never worth it on one tank.
      const clustered = threats.filter((t) => Math.hypot(t.pos.x - anchor.pos.x, t.pos.y - anchor.pos.y) < (card.spellRadius ?? 2)).length;
      const killable = threats.filter((t) => t.hp <= (card.spellDamage ?? 0)).length;
      score = clustered * 1.6 + killable * 3.2;
      if (clustered < 2) score *= 0.3;
      return { score, pos: { x: anchor.pos.x, y: anchor.pos.y } };
    }

    // Can this card even hit what is coming?
    const canHitAir = card.targets === 'air' || card.targets === 'both';
    if (anyAir && !canHitAir) return { score: 0, pos: anchor.pos };
    if (card.targets === 'buildings') return { score: 0, pos: anchor.pos };

    score = 3;
    score += Math.min(4, totalHp / 900); // bigger pushes deserve a response
    if (anyAir && canHitAir) score += 3;
    if (swarmSize >= 3 && (card.splashRadius ?? 0) > 0) score += 4;
    if (swarmSize <= 1 && anchor.hp > 1500 && this.archetypeIs(card, 'tank')) score += 3;
    if (swarmSize >= 3 && this.archetypeIs(card, 'swarm')) score += 1.5;

    // Cheap cards are good defensive value; expensive ones need to be worth it.
    score -= card.cost * 0.45;

    // Place the counter between the threat and our towers, pulled slightly back
    // so it isn't in range of whatever is escorting the push.
    const pos: Vec2 = {
      x: anchor.pos.x + (anchor.pos.x < ARENA_W / 2 ? 0.8 : -0.8),
      y: Math.max(2.5, anchor.pos.y - 2.4),
    };

    return { score, pos };
  }

  private evaluateOffense(state: GameState, card: CardDefinition): { score: number; pos: Vec2 } {
    const lane = this.weakestLane(state);
    const x = LANE_X[lane];

    // Spells are rarely worth casting with nothing to hit.
    if (card.role === 'spell') return { score: 0.4, pos: { x, y: ARENA_H - 8 } };

    // Buildings belong at home, not on offence.
    if (card.role === 'building') {
      return { score: 1.2, pos: { x: ARENA_W / 2 + (lane === 'left' ? -2 : 2), y: 6 } };
    }

    let score = 2;
    if (this.archetypeIs(card, 'tank')) score += 3.5; // tanks lead the push
    if (card.targets === 'buildings') score += 1.5;

    // Support troops are much better behind an existing tank.
    const ourPush = state.units.filter(
      (u) => u.team === 'enemy' && u.hp > 0 && u.pos.y > RIVER_TOP - 4,
    );
    const haveTank = ourPush.some((u) => u.maxHp >= 1800);
    if (haveTank && (this.archetypeIs(card, 'ranged') || this.archetypeIs(card, 'splash'))) {
      score += 3.5;
    }
    if (!haveTank && this.archetypeIs(card, 'ranged')) score -= 1;

    score -= card.cost * 0.3;

    // Big pushes start at the back so support has time to catch up; cheap
    // troops go straight to the bridge.
    const y = card.cost >= 5 ? 3.5 : RIVER_TOP - 2.5;
    return { score, pos: { x, y } };
  }

  /** The player lane with the least tower hp is the one worth attacking. */
  private weakestLane(state: GameState): Lane {
    let leftHp = Infinity;
    let rightHp = Infinity;
    for (const t of state.towers) {
      if (t.team !== 'player' || t.role !== 'princess') continue;
      if (t.lane === 'left') leftHp = t.hp;
      else if (t.lane === 'right') rightHp = t.hp;
    }
    if (leftHp === rightHp) return this.rng.next() < 0.5 ? 'left' : 'right';
    return leftHp < rightHp ? 'left' : 'right';
  }

  private archetypeIs(card: CardDefinition, a: Archetype): boolean {
    return card.archetype === a;
  }
}
