import { createPortal } from 'react-dom';
import { Card } from './Card';
import type { DragState } from '../hooks/useDragDeploy';

/**
 * The card that follows the pointer during a drag.
 *
 * Portalled to <body> so it escapes the dock's stacking context and can float
 * freely over the arena.
 */
export function DragGhost({ drag }: { drag: DragState | null }) {
  if (!drag || !drag.dragging) return null;

  return createPortal(
    <div className="drag-ghost" style={{ left: drag.screen.x, top: drag.screen.y }}>
      <Card cardId={drag.cardId} handIndex={null} affordable selected={false} dragging={false} />
    </div>,
    document.body,
  );
}
