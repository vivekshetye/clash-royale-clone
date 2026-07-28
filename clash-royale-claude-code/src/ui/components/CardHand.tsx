import { memo } from 'react';
import { getCard } from '@/data/cards';
import { HAND_SIZE } from '@/data/decks';
import { Card } from './Card';

/**
 * The four playable cards plus the "next up" preview.
 *
 * Hand slots are the first four entries of the player's cycle, so this
 * component simply slices the cycle rather than tracking its own state.
 */
interface CardHandProps {
  cycle: string[];
  elixir: number;
  selected: number | null;
  draggingIndex: number | null;
  onCardPointerDown: (handIndex: number, cardId: string, e: React.PointerEvent) => void;
}

export const CardHand = memo(function CardHand({
  cycle,
  elixir,
  selected,
  draggingIndex,
  onCardPointerDown,
}: CardHandProps) {
  const hand = cycle.slice(0, HAND_SIZE);
  const next = cycle[HAND_SIZE];

  return (
    <div className="hand">
      <div className="next-card">
        <span className="next-card__label">Next</span>
        {next && (
          <Card cardId={next} handIndex={null} affordable selected={false} dragging={false} />
        )}
      </div>

      {hand.map((cardId, i) => (
        <Card
          key={`${cardId}-${i}`}
          cardId={cardId}
          handIndex={i}
          affordable={elixir >= getCard(cardId).cost}
          selected={selected === i}
          dragging={draggingIndex === i}
          onPointerDown={(e) => onCardPointerDown(i, cardId, e)}
        />
      ))}
    </div>
  );
});
