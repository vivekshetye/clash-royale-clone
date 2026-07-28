import { memo, useEffect, useRef } from 'react';
import { getCard } from '@/data/cards';
import { spriteFor } from '@/render/sprites';

/**
 * A single card face.
 *
 * The artwork is the same procedural sprite the arena uses, drawn once into a
 * small canvas — so a card and the unit it spawns can never drift out of sync.
 */
interface CardProps {
  cardId: string;
  /** Hand slot 0-3, or null for the "next card" preview. */
  handIndex: number | null;
  affordable: boolean;
  selected: boolean;
  dragging: boolean;
  onPointerDown?: (e: React.PointerEvent) => void;
}

const ART_SIZE = 96;

export const Card = memo(function Card({
  cardId,
  handIndex,
  affordable,
  selected,
  dragging,
  onPointerDown,
}: CardProps) {
  const card = getCard(cardId);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = ART_SIZE * dpr;
    canvas.height = ART_SIZE * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, ART_SIZE, ART_SIZE);

    // Card-coloured backdrop so spells (which have no sprite) still read well.
    const g = ctx.createRadialGradient(
      ART_SIZE / 2,
      ART_SIZE * 0.45,
      2,
      ART_SIZE / 2,
      ART_SIZE * 0.45,
      ART_SIZE * 0.62,
    );
    g.addColorStop(0, `${card.color}55`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, ART_SIZE, ART_SIZE);

    ctx.save();
    ctx.translate(ART_SIZE / 2, ART_SIZE * 0.56);

    if (card.role === 'spell') {
      drawSpellIcon(ctx, card.id, card.color, ART_SIZE * 0.3);
    } else {
      // Scale so even the Giant fits comfortably inside the frame.
      const scale = ART_SIZE * 0.42 * (card.id === 'giant' || card.id === 'pekka' ? 0.62 : 0.9);
      ctx.scale(scale, scale);
      spriteFor(card.id)({ ctx, bob: 0.25, swing: 0, team: 'player', flip: 1 });
    }
    ctx.restore();
  }, [card]);

  const className = [
    'card',
    !affordable && 'card--locked',
    selected && 'card--selected',
    dragging && 'card--dragging',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={className}
      onPointerDown={onPointerDown}
      role={handIndex !== null ? 'button' : undefined}
      tabIndex={handIndex !== null ? 0 : undefined}
      aria-label={
        handIndex !== null
          ? `${card.name}, ${card.cost} elixir. ${affordable ? 'Ready' : 'Not enough elixir'}`
          : `Next card: ${card.name}`
      }
      aria-pressed={handIndex !== null ? selected : undefined}
      title={`${card.name} — ${card.blurb}`}
    >
      <span className="card__cost">{card.cost}</span>
      {handIndex !== null && <span className="card__key">{handIndex + 1}</span>}
      <div className="card__art">
        <canvas ref={canvasRef} style={{ width: ART_SIZE, height: ART_SIZE }} aria-hidden />
      </div>
      <div className="card__name">{card.name}</div>
    </div>
  );
});

/** Spells get a bespoke glyph rather than a troop sprite. */
function drawSpellIcon(
  ctx: CanvasRenderingContext2D,
  id: string,
  color: string,
  r: number,
): void {
  if (id === 'fireball') {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, '#fff3c4');
    g.addColorStop(0.45, '#ff9a3d');
    g.addColorStop(1, 'rgba(255,90,30,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (id === 'zap') {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-r * 0.3, -r);
    ctx.lineTo(r * 0.35, -r * 0.1);
    ctx.lineTo(r * 0.02, -r * 0.1);
    ctx.lineTo(r * 0.35, r);
    ctx.lineTo(-r * 0.4, r * 0.05);
    ctx.lineTo(-r * 0.05, r * 0.05);
    ctx.closePath();
    ctx.fill();
    return;
  }

  // Arrows: a small fan of shafts.
  ctx.strokeStyle = color;
  ctx.lineWidth = r * 0.16;
  ctx.lineCap = 'round';
  for (const a of [-0.5, 0, 0.5]) {
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(0, r);
    ctx.lineTo(0, -r);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-r * 0.28, -r * 0.6);
    ctx.lineTo(0, -r);
    ctx.lineTo(r * 0.28, -r * 0.6);
    ctx.stroke();
    ctx.restore();
  }
}
