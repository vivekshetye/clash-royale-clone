import type { Team, Vec2 } from './types';

/**
 * The engine never touches audio or particles directly — it emits typed events
 * and the presentation layers subscribe. This is what keeps `engine/` free of
 * DOM and audio dependencies.
 */
export type GameEvent =
  | { type: 'deploy'; team: Team; cardId: string; pos: Vec2 }
  | { type: 'attack'; team: Team; pos: Vec2; melee: boolean }
  | { type: 'hit'; team: Team; pos: Vec2; damage: number; crit: boolean }
  | { type: 'death'; team: Team; pos: Vec2; cardId: string; radius: number }
  | { type: 'spellImpact'; team: Team; cardId: string; pos: Vec2; radius: number }
  | { type: 'towerDestroyed'; team: Team; pos: Vec2; role: 'king' | 'princess' }
  | { type: 'elixirFull'; team: Team }
  | { type: 'phaseChange'; phase: 'normal' | 'double' | 'overtime' | 'finished' }
  | { type: 'matchEnd'; result: 'player' | 'enemy' | 'draw' };

export type GameEventType = GameEvent['type'];

type Listener<T extends GameEventType> = (event: Extract<GameEvent, { type: T }>) => void;

/**
 * Minimal typed pub/sub. Listeners are stored per event type so emitting is a
 * single array walk with no filtering in the hot path.
 */
export class EventBus {
  private listeners = new Map<GameEventType, Set<(e: GameEvent) => void>>();

  on<T extends GameEventType>(type: T, fn: Listener<T>): () => void {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(fn as (e: GameEvent) => void);
    return () => this.off(type, fn);
  }

  off<T extends GameEventType>(type: T, fn: Listener<T>): void {
    this.listeners.get(type)?.delete(fn as (e: GameEvent) => void);
  }

  emit(event: GameEvent): void {
    const set = this.listeners.get(event.type);
    if (!set) return;
    for (const fn of set) fn(event);
  }

  clear(): void {
    this.listeners.clear();
  }
}
