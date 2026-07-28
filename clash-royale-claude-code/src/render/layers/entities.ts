import type { Combatant, GameState, Tower, Unit } from '@/engine/types';
import { THEME, teamColors } from '../theme';
import { spriteFor } from '../sprites';
import { tileToPxX, tileToPxY, type Viewport } from '../viewport';

/**
 * Draws every living thing on the battlefield.
 *
 * Entities are painted in y order so units nearer the bottom of the screen
 * overlap those behind them, which is what sells the fake 3D depth.
 */
export function drawEntities(
  ctx: CanvasRenderingContext2D,
  v: Viewport,
  state: GameState,
  time: number,
): void {
  const drawList: Combatant[] = [...state.towers, ...state.units];
  drawList.sort((a, b) => a.pos.y - b.pos.y);

  for (const e of drawList) {
    if (e.kind === 'tower') drawTower(ctx, v, e as Tower, time);
    else drawUnit(ctx, v, e as Unit, time);
  }

  drawProjectiles(ctx, v, state, time);
  drawSpells(ctx, v, state);
}

// ---------------------------------------------------------------------------
// Units
// ---------------------------------------------------------------------------

function drawUnit(ctx: CanvasRenderingContext2D, v: Viewport, unit: Unit, time: number): void {
  const px = tileToPxX(v, unit.pos.x);
  const py = tileToPxY(v, unit.pos.y);
  const scale = v.tile;

  // Air units float above their shadow, which stays on the ground.
  const hover = unit.domain === 'air' ? 0.55 + Math.sin(time * 3 + unit.id) * 0.06 : 0;

  drawShadow(ctx, px, py, unit.radius * scale * 1.1, unit.domain === 'air' ? 0.45 : 0.75);

  ctx.save();
  ctx.translate(px, py - hover * scale);

  // Deploying units fade and scale in from a spawn ring.
  if (unit.deployTimer > 0) {
    const t = 1 - unit.deployTimer / 1.0;
    ctx.globalAlpha = Math.min(1, t * 1.6);
    ctx.scale(0.6 + t * 0.4, 0.6 + t * 0.4);
  }

  ctx.scale(scale, scale);

  // Mirror horizontally to face the travel direction. Applied to the sprite
  // only, so text and bars stay upright.
  const flip: 1 | -1 = Math.cos(unit.facing) < 0 ? -1 : 1;
  ctx.save();
  ctx.scale(flip, 1);
  spriteFor(unit.cardId)({
    ctx,
    bob: (time * 2.2 + unit.id * 0.37) % 1,
    swing: unit.attackAnim > 0 ? 1 - unit.attackAnim / 0.25 : 0,
    team: unit.team,
    flip,
  });
  ctx.restore();

  // White flash on damage.
  if (unit.hitFlash > 0) {
    ctx.globalAlpha = (unit.hitFlash / 0.12) * 0.55;
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, unit.radius * 1.15, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // Health bar, only once damaged, to keep a clean board.
  if (unit.hp < unit.maxHp && unit.deployTimer <= 0) {
    drawHealthBar(
      ctx,
      px,
      py - (unit.radius + 0.28 + hover) * scale,
      unit.radius * 2.1 * scale,
      Math.max(3, scale * 0.13),
      unit.hp / unit.maxHp,
      unit.team,
    );
  }
}

function drawShadow(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  r: number,
  alpha: number,
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = THEME.shadow;
  ctx.beginPath();
  ctx.ellipse(px, py + r * 0.32, r, r * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Towers
// ---------------------------------------------------------------------------

function drawTower(ctx: CanvasRenderingContext2D, v: Viewport, tower: Tower, time: number): void {
  const px = tileToPxX(v, tower.pos.x);
  const py = tileToPxY(v, tower.pos.y);
  const s = v.tile;
  const r = tower.radius;
  const isKing = tower.role === 'king';
  const c = teamColors(tower.team);

  drawShadow(ctx, px, py, r * s * 1.05, 0.7);

  ctx.save();
  ctx.translate(px, py);
  ctx.scale(s, s);

  // Stone base, tapering upward.
  ctx.fillStyle = THEME.towerStoneDark;
  ctx.beginPath();
  ctx.roundRect(-r, -r * 0.2, r * 2, r * 1.1, r * 0.16);
  ctx.fill();

  ctx.fillStyle = THEME.towerStone;
  ctx.beginPath();
  ctx.roundRect(-r * 0.82, -r * 1.15, r * 1.64, r * 1.3, r * 0.14);
  ctx.fill();

  // Battlements.
  ctx.fillStyle = THEME.towerStoneDark;
  const merlons = isKing ? 5 : 4;
  for (let i = 0; i < merlons; i++) {
    const w = (r * 1.64) / (merlons * 2 - 1);
    const x = -r * 0.82 + i * w * 2;
    ctx.fillRect(x, -r * 1.42, w, r * 0.3);
  }

  // Roof — team-coloured so ownership is obvious at a glance.
  // The apex is kept within ~2r of centre so the tower fits inside the arena
  // at the positions defined by TOWER_LAYOUT.
  const apex = isKing ? 2.0 : 1.9;
  ctx.fillStyle = tower.team === 'player' ? THEME.towerRoofPlayer : THEME.towerRoofEnemy;
  ctx.beginPath();
  ctx.moveTo(-r * 0.95, -r * 1.4);
  ctx.lineTo(r * 0.95, -r * 1.4);
  ctx.lineTo(0, -r * apex);
  ctx.closePath();
  ctx.fill();

  // King towers get a crown finial, gold once awake.
  if (isKing) {
    ctx.fillStyle = tower.active ? '#ffd85e' : '#8f8a75';
    ctx.beginPath();
    ctx.moveTo(-r * 0.26, -r * apex);
    ctx.lineTo(r * 0.26, -r * apex);
    ctx.lineTo(r * 0.2, -r * (apex + 0.3));
    ctx.lineTo(0, -r * (apex + 0.14));
    ctx.lineTo(-r * 0.2, -r * (apex + 0.3));
    ctx.closePath();
    ctx.fill();
  }

  // A dormant king tower is dimmed rather than boxed over, so its silhouette
  // and team colour stay readable.
  if (isKing && !tower.active) {
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = '#0d1426';
    ctx.beginPath();
    ctx.roundRect(-r * 1.05, -r * (apex + 0.35), r * 2.1, r * (apex + 1.35), r * 0.2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Charge glow as the tower's shot comes off cooldown.
  if (tower.active && tower.targetId !== null) {
    const charge = 1 - tower.attackCooldown / tower.attackSpeed;
    ctx.globalAlpha = 0.25 + charge * 0.5;
    ctx.fillStyle = c.light;
    ctx.beginPath();
    ctx.arc(0, -r * 1.5, r * (0.14 + charge * 0.12), 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  if (tower.hitFlash > 0) {
    ctx.globalAlpha = (tower.hitFlash / 0.12) * 0.5;
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(-r, -r * 2.2, r * 2, r * 3.2, r * 0.2);
    ctx.fill();
  }

  ctx.restore();

  // Towers always show their health — it is the win condition. The bar sits
  // just clear of the roof apex so it never overlaps the artwork.
  drawHealthBar(
    ctx,
    px,
    py - (r * (apex + (isKing ? 0.45 : 0.2)) + 0.22) * s,
    r * 2.2 * s,
    Math.max(4, s * 0.2),
    tower.hp / tower.maxHp,
    tower.team,
    true,
  );

  // Sleeping king towers get a gentle pulse so the player understands why it
  // is not shooting.
  if (isKing && !tower.active) {
    ctx.save();
    ctx.globalAlpha = 0.25 + Math.sin(time * 2) * 0.12;
    ctx.strokeStyle = '#c9d4ff';
    ctx.lineWidth = Math.max(1, s * 0.06);
    ctx.setLineDash([s * 0.25, s * 0.2]);
    ctx.beginPath();
    ctx.arc(px, py, r * s * 1.25, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// Shared bits
// ---------------------------------------------------------------------------

function drawHealthBar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  width: number,
  height: number,
  ratio: number,
  team: 'player' | 'enemy',
  outlined = false,
): void {
  const r = Math.max(0, Math.min(1, ratio));
  const x = cx - width / 2;

  ctx.save();
  ctx.fillStyle = THEME.hpBack;
  ctx.beginPath();
  ctx.roundRect(x - 1, cy - 1, width + 2, height + 2, height);
  ctx.fill();

  // Colour signals urgency; the team tint keeps sides distinguishable.
  ctx.fillStyle = r > 0.55 ? THEME.hpGood : r > 0.25 ? THEME.hpMid : THEME.hpLow;
  if (team === 'enemy' && r > 0.55) ctx.fillStyle = '#fca5a5';
  ctx.beginPath();
  ctx.roundRect(x, cy, Math.max(0, width * r), height, height / 2);
  ctx.fill();

  if (outlined) {
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x - 1, cy - 1, width + 2, height + 2, height);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Projectiles and spells
// ---------------------------------------------------------------------------

function drawProjectiles(
  ctx: CanvasRenderingContext2D,
  v: Viewport,
  state: GameState,
  time: number,
): void {
  for (const p of state.projectiles) {
    const px = tileToPxX(v, p.pos.x);
    const py = tileToPxY(v, p.pos.y);
    const angle = Math.atan2(p.targetPos.y - p.pos.y, p.targetPos.x - p.pos.x);
    const c = teamColors(p.team);

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(angle);
    ctx.scale(v.tile, v.tile);

    if (p.style === 'arrow') {
      ctx.fillStyle = '#e8dfc8';
      ctx.fillRect(-0.22, -0.022, 0.44, 0.044);
      ctx.fillStyle = '#4a4a52';
      ctx.beginPath();
      ctx.moveTo(0.22, 0);
      ctx.lineTo(0.1, -0.08);
      ctx.lineTo(0.1, 0.08);
      ctx.closePath();
      ctx.fill();
    } else if (p.style === 'fireball') {
      const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 0.26);
      glow.addColorStop(0, 'rgba(255,240,180,1)');
      glow.addColorStop(0.5, 'rgba(255,150,60,0.9)');
      glow.addColorStop(1, 'rgba(255,90,30,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 0.26, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.style === 'cannonball') {
      ctx.fillStyle = '#2f333a';
      ctx.beginPath();
      ctx.arc(0, 0, 0.13, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Tower bolt: a bright team-coloured lozenge with a trailing streak.
      ctx.fillStyle = c.light;
      ctx.beginPath();
      ctx.ellipse(0, 0, 0.2, 0.075, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.35 + Math.sin(time * 30) * 0.1;
      ctx.fillStyle = c.primary;
      ctx.beginPath();
      ctx.ellipse(-0.22, 0, 0.22, 0.05, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

function drawSpells(ctx: CanvasRenderingContext2D, v: Viewport, state: GameState): void {
  for (const spell of state.spells) {
    const px = tileToPxX(v, spell.pos.x);
    const py = tileToPxY(v, spell.pos.y);
    const r = spell.radius * v.tile;

    ctx.save();
    if (!spell.resolved) {
      // Telegraph the landing zone while the fuse burns.
      const t = 1 - Math.max(0, spell.fuse) / 0.7;
      ctx.globalAlpha = 0.35 + t * 0.3;
      ctx.strokeStyle = spell.team === 'player' ? '#7dd3fc' : '#fca5a5';
      ctx.lineWidth = Math.max(2, v.tile * 0.1);
      ctx.setLineDash([v.tile * 0.35, v.tile * 0.25]);
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      const t = Math.max(0, spell.afterglow) / 0.45;
      const glow = ctx.createRadialGradient(px, py, 0, px, py, r);
      glow.addColorStop(0, `rgba(255, 240, 190, ${0.75 * t})`);
      glow.addColorStop(0.55, `rgba(255, 140, 60, ${0.5 * t})`);
      glow.addColorStop(1, 'rgba(255, 90, 30, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
