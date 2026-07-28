import type { CardDef } from "./types";

export const CARDS: Record<string, CardDef> = {
  vanguard: { id: "vanguard", name: "Vanguard", icon: "🛡️", color: "#328cd1", cost: 3, kind: "troop", hp: 560, damage: 76, speed: 62, range: 38, cooldown: .88, target: "ground" },
  rangers: { id: "rangers", name: "Twin Rangers", icon: "🏹", color: "#e36b48", cost: 3, kind: "troop", hp: 180, damage: 58, speed: 57, range: 205, cooldown: 1.05, count: 2 },
  brute: { id: "brute", name: "Stone Brute", icon: "🗿", color: "#76859b", cost: 5, kind: "troop", hp: 1250, damage: 132, speed: 37, range: 43, cooldown: 1.35, target: "tower" },
  mage: { id: "mage", name: "Ember Mage", icon: "🔥", color: "#c95248", cost: 4, kind: "troop", hp: 330, damage: 94, speed: 48, range: 190, cooldown: 1.25, splash: 72 },
  skylings: { id: "skylings", name: "Skylings", icon: "🪽", color: "#805dd7", cost: 3, kind: "troop", hp: 110, damage: 46, speed: 86, range: 34, cooldown: .72, count: 3, flying: true },
  lancer: { id: "lancer", name: "Sun Lancer", icon: "☀️", color: "#e6a936", cost: 4, kind: "troop", hp: 430, damage: 102, speed: 91, range: 42, cooldown: 1.08 },
  fireball: { id: "fireball", name: "Fire Orb", icon: "☄️", color: "#df563c", cost: 4, kind: "spell", damage: 280, splash: 122 },
  frost: { id: "frost", name: "Frost Bloom", icon: "❄️", color: "#43b9d6", cost: 3, kind: "spell", damage: 92, splash: 148, slow: 3.5 },
};

export const DECK = ["vanguard", "rangers", "brute", "mage", "skylings", "lancer", "fireball", "frost"];
export const ARENA = { width: 1000, height: 1600, riverY: 800, bridgeXs: [280, 720] };
