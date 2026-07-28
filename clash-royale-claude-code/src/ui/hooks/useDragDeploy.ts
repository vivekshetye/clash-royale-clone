import { useCallback, useEffect, useRef, useState } from 'react';
import type { GameEngine } from '@/engine/GameEngine';
import type { ArenaRenderer } from '@/render/ArenaRenderer';
import { canDeployAt } from '@/engine/systems/deploySystem';
import { audio } from '@/audio/AudioEngine';
import { sfx } from '@/audio/sfx';

/**
 * Card deployment via Pointer Events.
 *
 * Pointer Events unify mouse, touch, and pen behind one code path, so mobile
 * needs no separate implementation. Two interaction models are supported:
 *
 *  1. Drag  — press a card, drag onto the arena, release to deploy.
 *  2. Tap   — tap a card to select it, then tap the arena. This is the
 *             accessible path and also what the 1–4 hotkeys use.
 */

export interface DragState {
  handIndex: number;
  cardId: string;
  /** Pointer position in CSS pixels, for the floating card visual. */
  screen: { x: number; y: number };
  /** True once the pointer has moved far enough to count as a drag. */
  dragging: boolean;
  legal: boolean;
}

const DRAG_THRESHOLD_PX = 6;

export interface DragDeployApi {
  drag: DragState | null;
  /** Currently armed card for tap-to-deploy, or null. */
  selected: number | null;
  /** Attach to each card element. */
  onCardPointerDown: (handIndex: number, cardId: string, e: React.PointerEvent) => void;
  /** Attach to the arena wrapper. */
  onArenaPointerDown: (e: React.PointerEvent) => void;
  selectCard: (handIndex: number | null) => void;
}

export function useDragDeploy(
  engine: GameEngine,
  rendererRef: React.RefObject<ArenaRenderer | null>,
  enabled: boolean,
): DragDeployApi {
  const [drag, setDrag] = useState<DragState | null>(null);
  const [selected, setSelected] = useState<number | null>(null);

  // Mutable mirrors so the window-level pointer handlers never go stale.
  const dragRef = useRef<DragState | null>(null);
  const originRef = useRef({ x: 0, y: 0 });

  const updateDrag = useCallback((next: DragState | null) => {
    dragRef.current = next;
    setDrag(next);
  }, []);

  /** Feeds the canvas its ghost preview, or clears it. */
  const syncRenderer = useCallback(
    (state: DragState | null) => {
      const renderer = rendererRef.current;
      if (!renderer) return;
      if (!state || !state.dragging) {
        renderer.setDrag(null);
        return;
      }
      const pos = renderer.clientToTile(state.screen.x, state.screen.y);
      renderer.setDrag({ cardId: state.cardId, pos, legal: state.legal });
    },
    [rendererRef],
  );

  /** Attempts the deploy and reports whether it landed. */
  const commit = useCallback(
    (handIndex: number, clientX: number, clientY: number): boolean => {
      const renderer = rendererRef.current;
      if (!renderer) return false;
      const pos = renderer.clientToTile(clientX, clientY);
      const result = engine.deployFromHand('player', handIndex, pos);
      if (!result.ok) sfx.denied();
      return result.ok;
    },
    [engine, rendererRef],
  );

  // --- window-level move/up, installed only while a drag is live ---
  useEffect(() => {
    if (!drag) return;

    const onMove = (e: PointerEvent) => {
      const current = dragRef.current;
      if (!current) return;

      const moved =
        Math.hypot(e.clientX - originRef.current.x, e.clientY - originRef.current.y) >
        DRAG_THRESHOLD_PX;

      const renderer = rendererRef.current;
      let legal = false;
      if (renderer) {
        const pos = renderer.clientToTile(e.clientX, e.clientY);
        legal = canDeployAt(engine.state, 'player', current.cardId, pos);
      }

      const next: DragState = {
        ...current,
        screen: { x: e.clientX, y: e.clientY },
        dragging: current.dragging || moved,
        legal,
      };
      updateDrag(next);
      syncRenderer(next);
    };

    const onUp = (e: PointerEvent) => {
      const current = dragRef.current;
      updateDrag(null);
      syncRenderer(null);
      if (!current) return;

      if (current.dragging) {
        commit(current.handIndex, e.clientX, e.clientY);
        setSelected(null);
      } else {
        // A tap on the card arms it for a follow-up tap on the arena.
        setSelected((prev) => (prev === current.handIndex ? null : current.handIndex));
      }
    };

    const onCancel = () => {
      updateDrag(null);
      syncRenderer(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
    };
  }, [drag, engine, rendererRef, commit, syncRenderer, updateDrag]);

  const onCardPointerDown = useCallback(
    (handIndex: number, cardId: string, e: React.PointerEvent) => {
      if (!enabled) return;
      e.preventDefault();
      // The first gesture of the session is what unlocks Web Audio.
      audio.unlock();
      sfx.cardPickup();

      originRef.current = { x: e.clientX, y: e.clientY };
      const state: DragState = {
        handIndex,
        cardId,
        screen: { x: e.clientX, y: e.clientY },
        dragging: false,
        legal: false,
      };
      updateDrag(state);
    },
    [enabled, updateDrag],
  );

  const onArenaPointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (!enabled) return;
      audio.unlock();
      if (selected === null) return;
      e.preventDefault();
      if (commit(selected, e.clientX, e.clientY)) setSelected(null);
    },
    [enabled, selected, commit],
  );

  const selectCard = useCallback((handIndex: number | null) => {
    setSelected(handIndex);
  }, []);

  // Clearing selection when play stops avoids a stale armed card on resume.
  useEffect(() => {
    if (!enabled) {
      setSelected(null);
      updateDrag(null);
      syncRenderer(null);
    }
  }, [enabled, updateDrag, syncRenderer]);

  return { drag, selected, onCardPointerDown, onArenaPointerDown, selectCard };
}
