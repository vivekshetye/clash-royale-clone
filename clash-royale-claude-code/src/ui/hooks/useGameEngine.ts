import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GameEngine } from '@/engine/GameEngine';
import type { ReadonlyGameState } from '@/engine/types';
import type { Difficulty } from '@/data/decks';
import { connectAudio } from '@/audio/sfx';

/**
 * Bridges the imperative engine into React.
 *
 * React must NOT re-render at 60fps — the canvas already draws every frame. So
 * the engine is held in a ref and the HUD is refreshed on a throttled interval
 * (~20Hz), which is far more than enough for an elixir bar and a clock while
 * costing almost nothing.
 */
const HUD_HZ = 20;

export interface GameEngineApi {
  engine: GameEngine;
  /** A snapshot that changes identity on each HUD tick, driving re-renders. */
  snapshot: ReadonlyGameState;
  paused: boolean;
  togglePause: () => void;
  pause: () => void;
  resume: () => void;
  restart: () => void;
  setDifficulty: (d: Difficulty) => void;
}

export function useGameEngine(difficulty: Difficulty): GameEngineApi {
  // Created once; difficulty changes are applied imperatively below.
  const engine = useMemo(() => new GameEngine({ difficulty }), []);
  const [, forceRender] = useState(0);
  const pausedRef = useRef(false);

  // Audio is wired to the engine for the engine's whole lifetime.
  useEffect(() => connectAudio(engine), [engine]);

  useEffect(() => {
    engine.setDifficulty(difficulty);
  }, [engine, difficulty]);

  useEffect(() => {
    const id = window.setInterval(() => forceRender((n) => n + 1), 1000 / HUD_HZ);
    return () => window.clearInterval(id);
  }, []);

  // Auto-pause when the tab is hidden, so the player never returns to a
  // match that continued without them.
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden && !engine.paused) {
        engine.pause();
        pausedRef.current = true;
        forceRender((n) => n + 1);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [engine]);

  const togglePause = useCallback(() => {
    engine.togglePause();
    forceRender((n) => n + 1);
  }, [engine]);

  const pause = useCallback(() => {
    engine.pause();
    forceRender((n) => n + 1);
  }, [engine]);

  const resume = useCallback(() => {
    engine.resume();
    forceRender((n) => n + 1);
  }, [engine]);

  const restart = useCallback(() => {
    engine.restart();
    forceRender((n) => n + 1);
  }, [engine]);

  const setDifficulty = useCallback(
    (d: Difficulty) => {
      engine.setDifficulty(d);
    },
    [engine],
  );

  return {
    engine,
    snapshot: engine.state,
    paused: engine.paused,
    togglePause,
    pause,
    resume,
    restart,
    setDifficulty,
  };
}
