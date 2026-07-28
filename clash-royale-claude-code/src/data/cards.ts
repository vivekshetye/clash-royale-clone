import type { Domain, TargetType } from '@/engine/types';

/**
 * Every card in the game is a plain data object. Adding a new card means
 * adding one entry here plus one `drawX` function in `render/sprites.ts` —
 * no engine changes required.
 */

export type CardRole = 'troop' | 'building' | 'spell';

/** Broad archetype, used by the AI to reason about counters. */
export type Archetype = 'tank' | 'melee' | 'ranged' | 'swarm' | 'air' | 'splash' | 'building' | 'spell';

export interface CardDefinition {
  id: string;
  name: string;
  cost: number;
  role: CardRole;
  archetype: Archetype;
  /** Accent colour used by the card face and the unit's team-neutral trim. */
  color: string;

  // --- troop / building stats (ignored for spells) ---
  /** How many bodies this card spawns. */
  count?: number;
  hp?: number;
  damage?: number;
  /** Seconds between attacks. */
  attackSpeed?: number;
  /** Tiles, edge-to-edge. */
  range?: number;
  /** Tiles per second. 0 for buildings. */
  speed?: number;
  radius?: number;
  domain?: Domain;
  targets?: TargetType;
  splashRadius?: number;
  projectileSpeed?: number;
  /** Buildings expire after this many seconds. */
  lifetime?: number;

  // --- spell stats (ignored for troops) ---
  spellRadius?: number;
  spellDamage?: number;
  /** Spells hit towers for a fraction of their listed damage. */
  towerDamageFactor?: number;
  /** Seconds between cast and impact. */
  fuse?: number;

  /** One-line flavour shown on the card tooltip. */
  blurb: string;
}

const troop = (c: CardDefinition): CardDefinition => ({
  count: 1,
  radius: 0.45,
  domain: 'ground',
  targets: 'ground',
  splashRadius: 0,
  projectileSpeed: 0,
  lifetime: Infinity,
  ...c,
});

export const CARDS: Record<string, CardDefinition> = {
  knight: troop({
    id: 'knight',
    name: 'Knight',
    cost: 3,
    role: 'troop',
    archetype: 'melee',
    color: '#8b6ad6',
    hp: 1400,
    damage: 160,
    attackSpeed: 1.2,
    range: 0.6,
    speed: 1.6,
    radius: 0.5,
    blurb: 'A tough melee brawler. Reliable answer to single big troops.',
  }),

  giant: troop({
    id: 'giant',
    name: 'Giant',
    cost: 5,
    role: 'troop',
    archetype: 'tank',
    color: '#d98f3f',
    hp: 3200,
    damage: 210,
    attackSpeed: 1.5,
    range: 0.8,
    speed: 1.1,
    radius: 0.78,
    targets: 'buildings',
    blurb: 'Slow, enormous, and only interested in your buildings.',
  }),

  valkyrie: troop({
    id: 'valkyrie',
    name: 'Valkyrie',
    cost: 4,
    role: 'troop',
    archetype: 'splash',
    color: '#e0644f',
    hp: 1800,
    damage: 190,
    attackSpeed: 1.4,
    range: 0.75,
    speed: 1.6,
    radius: 0.56,
    splashRadius: 1.5,
    blurb: 'Spinning axe hits every ground troop around her.',
  }),

  archers: troop({
    id: 'archers',
    name: 'Archers',
    cost: 3,
    role: 'troop',
    archetype: 'ranged',
    color: '#4fb0e0',
    count: 2,
    hp: 320,
    damage: 105,
    attackSpeed: 1.1,
    range: 5.0,
    speed: 1.5,
    radius: 0.34,
    targets: 'both',
    projectileSpeed: 11,
    blurb: 'A pair of fragile shooters that hit air and ground.',
  }),

  musketeer: troop({
    id: 'musketeer',
    name: 'Musketeer',
    cost: 4,
    role: 'troop',
    archetype: 'ranged',
    color: '#c95fa8',
    hp: 720,
    damage: 200,
    attackSpeed: 1.0,
    range: 6.5,
    speed: 1.4,
    radius: 0.4,
    targets: 'both',
    projectileSpeed: 16,
    blurb: 'Long range, heavy single-target damage. Keep her protected.',
  }),

  minions: troop({
    id: 'minions',
    name: 'Minions',
    cost: 3,
    role: 'troop',
    archetype: 'air',
    color: '#7fd36b',
    count: 3,
    hp: 220,
    damage: 90,
    attackSpeed: 0.9,
    range: 1.4,
    speed: 2.3,
    radius: 0.32,
    domain: 'air',
    targets: 'both',
    blurb: 'Three fast flyers. Shreds anything that cannot shoot up.',
  }),

  skeletons: troop({
    id: 'skeletons',
    name: 'Skeletons',
    cost: 1,
    role: 'troop',
    archetype: 'swarm',
    color: '#d8d4c8',
    count: 4,
    hp: 90,
    damage: 75,
    attackSpeed: 0.9,
    range: 0.5,
    speed: 2.1,
    radius: 0.28,
    blurb: 'Cheap, brittle, and excellent at distracting big threats.',
  }),

  babyDragon: troop({
    id: 'babyDragon',
    name: 'Baby Dragon',
    cost: 4,
    role: 'troop',
    archetype: 'air',
    color: '#5fd0c2',
    hp: 1150,
    damage: 130,
    attackSpeed: 1.5,
    range: 3.5,
    speed: 1.7,
    radius: 0.6,
    domain: 'air',
    targets: 'both',
    splashRadius: 1.4,
    projectileSpeed: 9,
    blurb: 'Flying splash damage. Melts swarms from a safe distance.',
  }),

  pekka: troop({
    id: 'pekka',
    name: 'P.E.K.K.A',
    cost: 6,
    role: 'troop',
    archetype: 'tank',
    color: '#4a4fa8',
    hp: 3000,
    damage: 640,
    attackSpeed: 1.8,
    range: 0.8,
    speed: 1.2,
    radius: 0.72,
    blurb: 'Enormous single-target damage. Deletes tanks, hates swarms.',
  }),

  cannon: troop({
    id: 'cannon',
    name: 'Cannon',
    cost: 3,
    role: 'building',
    archetype: 'building',
    color: '#9aa3ad',
    hp: 800,
    damage: 130,
    attackSpeed: 0.9,
    range: 5.5,
    speed: 0,
    radius: 0.6,
    projectileSpeed: 13,
    lifetime: 30,
    blurb: 'Defensive building. Pulls ground pushes away from your towers.',
  }),

  fireball: {
    id: 'fireball',
    name: 'Fireball',
    cost: 4,
    role: 'spell',
    archetype: 'spell',
    color: '#ff7a3d',
    spellRadius: 2.6,
    spellDamage: 620,
    towerDamageFactor: 0.32,
    fuse: 0.55,
    blurb: 'A rolling ball of fire. Wipes mid-health groups instantly.',
  },

  arrows: {
    id: 'arrows',
    name: 'Arrows',
    cost: 3,
    role: 'spell',
    archetype: 'spell',
    color: '#b9c6d6',
    spellRadius: 4.0,
    spellDamage: 250,
    towerDamageFactor: 0.2,
    fuse: 0.7,
    blurb: 'A wide volley. The classic answer to swarms.',
  },

  zap: {
    id: 'zap',
    name: 'Zap',
    cost: 2,
    role: 'spell',
    archetype: 'spell',
    color: '#ffe14d',
    spellRadius: 2.4,
    spellDamage: 160,
    towerDamageFactor: 0.2,
    fuse: 0.12,
    blurb: 'Instant, cheap, and just enough to finish off skeletons.',
  },
};

export const getCard = (id: string): CardDefinition => {
  const card = CARDS[id];
  if (!card) throw new Error(`Unknown card: ${id}`);
  return card;
};

export const ALL_CARD_IDS = Object.keys(CARDS);
