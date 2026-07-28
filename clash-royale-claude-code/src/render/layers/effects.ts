import { ARENA_H, ARENA_W } from '@/engine/constants';
import { getCard } from '@/data/cards';
import type { GameState, Team, Vec2 } from '@/engine/types';
import { deployFrontier, laneOf } from '@/engine/systems/deploySystem';
import type { ParticleSystem } from '../ParticleSystem';
import { THEME } from '../theme';
import { spriteFor } from '../sprites';
import { tileToPxX, tileToPxY, type Viewport } from '../viewport';

/** Live drag state handed down from the UI so the canvas can preview a drop. */
export interface DragPreview {
  cardId: string;
  /** Pointer position in tile space. */
  pos: Vec2;
  legal: boolean;
}

/**
 * Highlights where the player is allowed to drop the card they are dragging.
 * The frontier is asked of the engine per lane, so a conquered lane visibly
 * opens up the moment the tower falls.
 */
export function drawDeployZone(
  ctx: CanvasRenderingContext2D,
  v: Viewport,
  state: GameState,
  drag: DragPreview,
  time: number,
): void {
  const card = getCard(drag.cardId);
  ctx.save();

  if (card.role === 'spell') {
    // Spells are legal everywhere, so just tint the whole board faintly.
    ctx.fillStyle = 'rgba(255, 220, 140, 0.07)';
    ctx.fillRect(tileToPxX(v, 0), tileToPxY(v, 0), ARENA_W * v.tile, ARENA_H * v.tile);
  } else {
    // Each lane can have a different frontier once a tower has fallen.
    for (const lane of ['left', 'right'] as const) {
      const frontier = deployFrontier(state, 'player', lane);
      const x = lane === 'left' ? 0 : ARENA_W / 2;
      const w = (ARENA_W / 2) * v.tile;

      ctx.fillStyle = THEME.deployOk;
      ctx.fillRect(
        tileToPxX(v, x),
        tileToPxY(v, frontier),
        w,
        (ARENA_H - frontier) * v.tile,
      );

      ctx.strokeStyle = THEME.deployOkLine;
      ctx.lineWidth = Math.max(2, v.tile * 0.08);
      ctx.setLineDash([v.tile * 0.4, v.tile * 0.3]);
      ctx.lineDashOffset = -time * v.tile * 1.5;
      ctx.beginPath();
      ctx.moveTo(tileToPxX(v, x), tileToPxY(v, frontier));
      ctx.lineTo(tileToPxX(v, x) + w, tileToPxY(v, frontier));
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  drawGhost(ctx, v, drag, time);
  ctx.restore();
}

/** The translucent unit that follows the pointer during a drag. */
function drawGhost(
  ctx: CanvasRenderingContext2D,
  v: Viewport,
  drag: DragPreview,
  time: number,
): void {
  const card = getCard(drag.cardId);
  const px = tileToPxX(v, drag.pos.x);
  const py = tileToPxY(v, drag.pos.y);

  ctx.save();
  ctx.globalAlpha = drag.legal ? 0.85 : 0.4;

  // Landing marker.
  const radius = card.role === 'spell' ? (card.spellRadius ?? 2) : 1.1;
  ctx.strokeStyle = drag.legal ? THEME.deployOkLine : THEME.deployBadLine;
  ctx.fillStyle = drag.legal ? THEME.deployOk : THEME.deployBad;
  ctx.lineWidth = Math.max(2, v.tile * 0.09);
  ctx.beginPath();
  ctx.arc(px, py, radius * v.tile, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (card.role !== 'spell') {
    const count = card.count ?? 1;
    const spread = (card.radius ?? 0.45) * 1.9;
    for (let i = 0; i < count; i++) {
      const a = count === 1 ? 0 : (i / count) * Math.PI * 2;
      const ox = count === 1 ? 0 : Math.cos(a) * spread;
      const oy = count === 1 ? 0 : Math.sin(a) * spread;

      ctx.save();
      ctx.translate(px + ox * v.tile, py + oy * v.tile);
      ctx.scale(v.tile, v.tile);
      ctx.globalAlpha = drag.legal ? 0.7 : 0.3;
      spriteFor(card.id)({ ctx, bob: (time * 2) % 1, swing: 0, team: 'player', flip: 1 });
      ctx.restore();
    }
  }

  if (!drag.legal) {
    // Unambiguous "no" marker.
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = '#ff6b6b';
    ctx.lineWidth = Math.max(3, v.tile * 0.14);
    const d = v.tile * 0.5;
    ctx.beginPath();
    ctx.moveTo(px - d, py - d);
    ctx.lineTo(px + d, py + d);
    ctx.moveTo(px + d, py - d);
    ctx.lineTo(px - d, py + d);
    ctx.stroke();
  }

  ctx.restore();
}

/** Renders every live particle. Text particles are drawn last, upright. */
export function drawParticles(
  ctx: CanvasRenderingContext2D,
  v: Viewport,
  particles: ParticleSystem,
): void {
  ctx.save();
  particles.forEach((p) => {
    const t = p.life / p.maxLife; // 1 -> 0 over the particle's life
    const px = tileToPxX(v, p.x);
    const py = tileToPxY(v, p.y);
    const size = (p.size + (p.sizeEnd - p.size) * (1 - t)) * v.tile;

    ctx.globalAlpha = p.shape === 'ring' ? t * 0.7 : Math.min(1, t * 1.6);

    if (p.shape === 'text') {
      // `size` is already in CSS pixels (tile units × pixels-per-tile), so it
      // is the font size directly — scaling it again would be enormous.
      ctx.font = `700 ${Math.max(10, size)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.strokeText(p.text, px, py);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, px, py);
      return;
    }

    if (p.shape === 'ring') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(1.5, v.tile * 0.08 * t);
      ctx.beginPath();
      ctx.arc(px, py, Math.max(0, size), 0, Math.PI * 2);
      ctx.stroke();
      return;
    }

    ctx.fillStyle = p.color;
    if (p.shape === 'shard') {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(p.rotation);
      ctx.fillRect(-size / 2, -size / 4, size, size / 2);
      ctx.restore();
      return;
    }

    // 'spark' and 'puff'
    ctx.beginPath();
    ctx.arc(px, py, Math.max(0.5, size), 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
}

/**
 * A brief team-tinted vignette when a tower falls, so a big moment reads even
 * if the player is looking elsewhere on the board.
 */
export function drawFlash(
  ctx: CanvasRenderingContext2D,
  v: Viewport,
  strength: number,
  team: Team,
): void {
  if (strength <= 0) return;
  const g = ctx.createRadialGradient(
    v.width / 2,
    v.height / 2,
    Math.min(v.width, v.height) * 0.3,
    v.width / 2,
    v.height / 2,
    Math.max(v.width, v.height) * 0.75,
  );
  const color = team === 'player' ? '96, 200, 255' : '255, 110, 110';
  g.addColorStop(0, `rgba(${color}, 0)`);
  g.addColorStop(1, `rgba(${color}, ${0.5 * strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, v.width, v.height);
}

/** Lane helper re-exported for the UI's tap-to-deploy hit testing. */
export { laneOf };
