export type Side = "player" | "enemy";
export type CardKind = "troop" | "spell";
export type TargetKind = "any" | "ground" | "tower";

export interface CardDef {
  id: string; name: string; icon: string; color: string; cost: number; kind: CardKind;
  hp?: number; damage: number; speed?: number; range?: number; cooldown?: number;
  count?: number; flying?: boolean; splash?: number; slow?: number; target?: TargetKind;
}
export interface Point { x: number; y: number }
export interface Unit extends Point {
  id: number; card: string; side: Side; hp: number; maxHp: number; radius: number;
  cooldown: number; slowUntil: number; charge: number;
}
export interface Tower extends Point {
  id: string; side: Side; role: "crown" | "guard"; hp: number; maxHp: number;
  range: number; cooldown: number; active: boolean; destroyed: boolean;
}
export interface Projectile extends Point {
  id: number; side: Side; targetId: number | string; damage: number; speed: number;
  color: string; splash: number;
}
export interface Particle extends Point {
  id: number; vx: number; vy: number; life: number; maxLife: number; color: string; size: number;
}
export interface AiPlan { cardId: string; x: number; y: number; delay: number }
export type MatchPhase = "battle" | "overtime" | "ended";
export interface GameState {
  time: number; phase: MatchPhase; winner: Side | "draw" | null; paused: boolean;
  elixir: Record<Side, number>; decks: Record<Side, string[]>; units: Unit[];
  towers: Tower[]; projectiles: Projectile[]; particles: Particle[];
  nextId: number; aiClock: number; aiPlan: AiPlan | null; seed: number;
  shake: number; lastSound: string | null; message: string | null; crowns: Record<Side, number>;
}
