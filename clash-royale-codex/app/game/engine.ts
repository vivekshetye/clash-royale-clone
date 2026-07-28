import { ARENA, CARDS, DECK } from "./cards";
import type { CardDef, GameState, Point, Side, Tower, Unit } from "./types";

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const rnd = (s: GameState) => {
  s.seed = (s.seed * 1664525 + 1013904223) >>> 0;
  return s.seed / 4294967296;
};

export function createGame(seed = 918273): GameState {
  const towers: Tower[] = [
    { id: "e-left", side: "enemy", role: "guard", x: 235, y: 295, hp: 1800, maxHp: 1800, range: 235, cooldown: 0, active: true, destroyed: false },
    { id: "e-right", side: "enemy", role: "guard", x: 765, y: 295, hp: 1800, maxHp: 1800, range: 235, cooldown: 0, active: true, destroyed: false },
    { id: "e-crown", side: "enemy", role: "crown", x: 500, y: 135, hp: 2800, maxHp: 2800, range: 255, cooldown: 0, active: false, destroyed: false },
    { id: "p-left", side: "player", role: "guard", x: 235, y: 1305, hp: 1800, maxHp: 1800, range: 235, cooldown: 0, active: true, destroyed: false },
    { id: "p-right", side: "player", role: "guard", x: 765, y: 1305, hp: 1800, maxHp: 1800, range: 235, cooldown: 0, active: true, destroyed: false },
    { id: "p-crown", side: "player", role: "crown", x: 500, y: 1465, hp: 2800, maxHp: 2800, range: 255, cooldown: 0, active: false, destroyed: false },
  ];
  return {
    time: 180, phase: "battle", winner: null, paused: false, elixir: { player: 5, enemy: 5 },
    decks: { player: [...DECK], enemy: [...DECK.slice(2), ...DECK.slice(0, 2)] },
    units: [], towers, projectiles: [], particles: [], nextId: 1, aiClock: 1.5, aiPlan: null,
    seed, shake: 0, lastSound: null, message: null, crowns: { player: 0, enemy: 0 },
  };
}

export function canDeploy(state: GameState, card: CardDef, side: Side, p: Point) {
  if (state.phase === "ended" || state.elixir[side] < card.cost) return false;
  if (p.x < 65 || p.x > 935 || p.y < 55 || p.y > 1545) return false;
  if (card.kind === "spell") return true;
  return side === "player" ? p.y > ARENA.riverY + 55 : p.y < ARENA.riverY - 55;
}

function burst(state: GameState, p: Point, color: string, n = 10) {
  for (let i = 0; i < n; i++) {
    const a = rnd(state) * Math.PI * 2, speed = 35 + rnd(state) * 130;
    state.particles.push({ id: state.nextId++, x: p.x, y: p.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life: .35 + rnd(state) * .45, maxLife: .8, color, size: 3 + rnd(state) * 9 });
  }
}

function damageAt(state: GameState, side: Side, p: Point, card: CardDef) {
  const enemies = state.units.filter(u => u.side !== side && dist(u, p) <= (card.splash ?? 100));
  for (const u of enemies) { u.hp -= card.damage; if (card.slow) u.slowUntil = card.slow; }
  for (const t of state.towers.filter(t => t.side !== side && !t.destroyed && dist(t, p) <= (card.splash ?? 100))) hitTower(state, t, card.damage * .72, side);
  burst(state, p, card.id === "frost" ? "#9af5ff" : "#ff8e45", 24);
  state.shake = card.id === "fireball" ? 10 : 4;
  state.lastSound = card.id;
}

export function deploy(state: GameState, side: Side, cardId: string, p: Point) {
  const card = CARDS[cardId];
  if (!card || !canDeploy(state, card, side, p) || state.decks[side][0] !== cardId && !state.decks[side].slice(0, 4).includes(cardId)) return false;
  state.elixir[side] -= card.cost;
  const index = state.decks[side].indexOf(cardId);
  state.decks[side].splice(index, 1); state.decks[side].push(cardId);
  if (card.kind === "spell") damageAt(state, side, p, card);
  else {
    const count = card.count ?? 1;
    for (let i = 0; i < count; i++) {
      const angle = (i - (count - 1) / 2) * .75;
      state.units.push({
        id: state.nextId++, card: card.id, side, x: p.x + Math.sin(angle) * 42, y: p.y + Math.cos(angle) * 30,
        hp: card.hp!, maxHp: card.hp!, radius: card.id === "brute" ? 34 : 23, cooldown: .25 + i * .1,
        slowUntil: 0, charge: card.id === "lancer" ? 1 : 0,
      });
    }
    burst(state, p, side === "player" ? "#64d8ff" : "#ff6682", 13);
    state.lastSound = "deploy";
  }
  return true;
}

function pickTarget(state: GameState, u: Unit) {
  const card = CARDS[u.card];
  const enemyUnits = card.target === "tower" ? [] : state.units.filter(v => v.side !== u.side && v.hp > 0 && (CARDS[v.card].flying ? card.id === "rangers" || card.id === "mage" || CARDS[u.card].flying : true));
  const aggro = enemyUnits.filter(v => dist(u, v) < 230).sort((a, b) => dist(u, a) - dist(u, b))[0];
  if (aggro) return aggro;
  const towers = state.towers.filter(t => t.side !== u.side && !t.destroyed);
  return towers.sort((a, b) => {
    const aLane = Math.abs(a.x - u.x) + Math.abs(a.y - u.y);
    const bLane = Math.abs(b.x - u.x) + Math.abs(b.y - u.y);
    return aLane - bLane;
  })[0];
}

function moveToward(u: Unit, target: Point, amount: number) {
  const card = CARDS[u.card];
  let tx = target.x, ty = target.y;
  const crossing = (u.side === "player" && u.y > ARENA.riverY && ty < ARENA.riverY) || (u.side === "enemy" && u.y < ARENA.riverY && ty > ARENA.riverY);
  if (!card.flying && crossing && Math.abs(u.y - ARENA.riverY) > 55) {
    tx = Math.abs(u.x - 280) < Math.abs(u.x - 720) ? 280 : 720; ty = ARENA.riverY + (u.side === "player" ? 35 : -35);
  }
  const dx = tx - u.x, dy = ty - u.y, d = Math.hypot(dx, dy) || 1;
  u.x += dx / d * amount; u.y += dy / d * amount;
}

function hitTower(state: GameState, tower: Tower, amount: number, side: Side) {
  tower.hp -= amount;
  if (tower.role === "crown") tower.active = true;
  if (tower.hp <= 0 && !tower.destroyed) {
    tower.hp = 0; tower.destroyed = true; state.crowns[side] += tower.role === "crown" ? 3 : 1;
    burst(state, tower, tower.side === "player" ? "#5cd7ff" : "#ff687c", 45);
    state.shake = 18; state.lastSound = "tower";
    const crown = state.towers.find(t => t.side === tower.side && t.role === "crown");
    if (crown) crown.active = true;
    if (tower.role === "crown") endMatch(state, side);
  }
}

function endMatch(state: GameState, winner?: Side) {
  if (!winner) {
    if (state.crowns.player !== state.crowns.enemy) winner = state.crowns.player > state.crowns.enemy ? "player" : "enemy";
    else {
      const hp = (side: Side) => state.towers.filter(t => t.side === side).reduce((n, t) => n + Math.max(0, t.hp), 0);
      const p = hp("player"), e = hp("enemy");
      state.winner = p === e ? "draw" : p > e ? "player" : "enemy";
    }
  }
  state.winner ??= winner ?? "draw"; state.phase = "ended"; state.paused = false; state.lastSound = state.winner === "player" ? "victory" : "defeat";
}

function updateAI(state: GameState, dt: number) {
  if (state.aiPlan) {
    state.aiPlan.delay -= dt;
    if (state.aiPlan.delay <= 0) {
      deploy(state, "enemy", state.aiPlan.cardId, state.aiPlan);
      state.aiPlan = null; state.aiClock = 1.25 + rnd(state) * 1.2;
    }
    return;
  }
  state.aiClock -= dt;
  if (state.aiClock > 0) return;
  const hand = state.decks.enemy.slice(0, 4).filter(id => CARDS[id].cost <= state.elixir.enemy);
  if (!hand.length) { state.aiClock = .5; return; }
  const threats = state.units.filter(u => u.side === "player").sort((a, b) => a.y - b.y);
  let cardId = hand[Math.floor(rnd(state) * hand.length)];
  const card = CARDS[cardId];
  const x = threats[0]?.x ?? (rnd(state) < .5 ? 270 : 730);
  let y = card.kind === "spell" ? (threats[0]?.y ?? 1120) : 400 + rnd(state) * 150;
  if (card.kind === "spell" && !threats.length) { cardId = hand.find(id => CARDS[id].kind === "troop") ?? cardId; y = 430; }
  state.aiPlan = { cardId, x: Math.max(120, Math.min(880, x)), y, delay: .55 };
  state.lastSound = "warning";
}

export function step(state: GameState, dt: number) {
  if (state.paused || state.phase === "ended") return;
  state.time -= dt;
  if (state.time <= 0) {
    if (state.phase === "battle" && state.crowns.player === state.crowns.enemy) { state.phase = "overtime"; state.time = 60; state.message = "Sudden death!"; state.lastSound = "overtime"; }
    else endMatch(state);
  }
  const double = state.phase === "overtime" || (state.phase === "battle" && state.time <= 60);
  const regen = dt / (double ? 1.4 : 2.8);
  (["player", "enemy"] as Side[]).forEach(s => state.elixir[s] = Math.min(10, state.elixir[s] + regen));
  updateAI(state, dt);

  for (const u of state.units) {
    if (u.hp <= 0) continue;
    u.cooldown -= dt; u.slowUntil = Math.max(0, u.slowUntil - dt);
    const target = pickTarget(state, u);
    if (!target) continue;
    const card = CARDS[u.card], reach = (card.range ?? 35) + ("radius" in target ? target.radius : 48);
    const d = dist(u, target);
    if (d <= reach) {
      if (u.cooldown <= 0) {
        const amount = card.damage * (u.charge > 0 && card.id === "lancer" ? 1.75 : 1);
        u.charge = 0; u.cooldown = card.cooldown ?? 1;
        if (card.range! > 80) state.projectiles.push({ id: state.nextId++, x: u.x, y: u.y, side: u.side, targetId: target.id, damage: amount, speed: 520, color: card.id === "mage" ? "#ff8b45" : "#ffe9a3", splash: card.splash ?? 0 });
        else {
          if ("role" in target) hitTower(state, target, amount, u.side); else target.hp -= amount;
          burst(state, target, card.color, 5); state.lastSound = "hit";
        }
      }
    } else {
      const slow = u.slowUntil > 0 ? .55 : 1;
      moveToward(u, target, (card.speed ?? 50) * slow * dt);
      if (card.id === "lancer" && d > 230) u.charge = 1;
    }
  }

  for (const tower of state.towers) {
    if (!tower.active || tower.destroyed) continue;
    tower.cooldown -= dt;
    const target = state.units.filter(u => u.side !== tower.side && u.hp > 0 && dist(u, tower) <= tower.range).sort((a,b) => dist(a,tower)-dist(b,tower))[0];
    if (target && tower.cooldown <= 0) {
      tower.cooldown = .82;
      state.projectiles.push({ id: state.nextId++, x: tower.x, y: tower.y, side: tower.side, targetId: target.id, damage: tower.role === "crown" ? 92 : 74, speed: 590, color: tower.side === "player" ? "#6eeaff" : "#ff6f82", splash: 0 });
    }
  }
  for (const p of state.projectiles) {
    const target = state.units.find(u => u.id === p.targetId) ?? state.towers.find(t => t.id === p.targetId);
    if (!target || ("hp" in target && target.hp <= 0)) { p.damage = -1; continue; }
    const d = dist(p, target), move = p.speed * dt;
    if (d <= move + 8) {
      if ("role" in target) hitTower(state, target, p.damage, p.side); else {
        target.hp -= p.damage;
        if (p.splash) for (const u of state.units) if (u.side !== p.side && u !== target && dist(u, target) < p.splash) u.hp -= p.damage * .55;
      }
      burst(state, target, p.color, 7); p.damage = -1; state.lastSound = "hit";
    } else { p.x += (target.x - p.x) / d * move; p.y += (target.y - p.y) / d * move; }
  }
  for (const p of state.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 90 * dt; p.life -= dt; }
  state.units = state.units.filter(u => { if (u.hp <= 0) burst(state, u, CARDS[u.card].color, 8); return u.hp > 0; });
  state.projectiles = state.projectiles.filter(p => p.damage >= 0);
  state.particles = state.particles.filter(p => p.life > 0);
  state.shake = Math.max(0, state.shake - dt * 35);
}
