import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { audio } from '@/audio/AudioEngine';
import { sfx } from '@/audio/sfx';
import { COUNTDOWN_SECONDS } from '@/engine/constants';
import type { MatchResult } from '@/engine/types';
import type { ArenaRenderer } from '@/render/ArenaRenderer';
import { Arena } from './ui/components/Arena';
import { CardHand } from './ui/components/CardHand';
import { DragGhost } from './ui/components/DragGhost';
import { ElixirBar } from './ui/components/ElixirBar';
import { GameOverScreen } from './ui/components/GameOverScreen';
import { MainMenu } from './ui/components/MainMenu';
import { PauseOverlay } from './ui/components/PauseOverlay';
import { TopBar } from './ui/components/TopBar';
import { useDragDeploy } from './ui/hooks/useDragDeploy';
import { useGameEngine } from './ui/hooks/useGameEngine';
import { useKeyboardShortcuts } from './ui/hooks/useKeyboardShortcuts';
import { useSettings } from './ui/hooks/useSettings';

type Screen = 'menu' | 'playing';

/**
 * Top-level screen router and the single place where the engine, renderer,
 * input, audio, and persistence are wired together.
 */
export default function App() {
  const { settings, update, toggleMute, recordResult } = useSettings();
  const [screen, setScreen] = useState<Screen>('menu');

  const { engine, snapshot, paused, resume, togglePause, restart } = useGameEngine(
    settings.difficulty,
  );

  const rendererRef = useRef<ArenaRenderer | null>(null);
  const onRenderer = useCallback((r: ArenaRenderer | null) => {
    rendererRef.current = r;
  }, []);

  const inMatch = screen === 'playing';
  const finished = snapshot.phase === 'finished';
  const interactive = inMatch && !paused && !finished;

  const { drag, selected, onCardPointerDown, onArenaPointerDown, selectCard } = useDragDeploy(
    engine,
    rendererRef,
    interactive,
  );

  // --- record the result exactly once per match ---
  const recordedFor = useRef<MatchResult | null>(null);
  useEffect(() => {
    if (!finished || !snapshot.result) {
      if (!finished) recordedFor.current = null;
      return;
    }
    if (recordedFor.current === snapshot.result) return;
    recordedFor.current = snapshot.result;
    recordResult(snapshot.result);
  }, [finished, snapshot.result, recordResult]);

  // --- countdown ticks ---
  const lastTick = useRef(-1);
  useEffect(() => {
    if (snapshot.phase !== 'countdown') {
      lastTick.current = -1;
      return;
    }
    const n = Math.ceil(snapshot.timeRemaining);
    if (n !== lastTick.current && n > 0) {
      lastTick.current = n;
      sfx.countdownTick();
    }
  }, [snapshot.phase, snapshot.timeRemaining]);

  // --- actions ---

  const startMatch = useCallback(() => {
    audio.unlock();
    sfx.uiClick();
    engine.reset({ difficulty: settings.difficulty, seed: (Math.random() * 0xffffffff) >>> 0 });
    rendererRef.current?.reset();
    setScreen('playing');
  }, [engine, settings.difficulty]);

  const rematch = useCallback(() => {
    sfx.uiClick();
    restart();
    rendererRef.current?.reset();
  }, [restart]);

  const quitToMenu = useCallback(() => {
    sfx.uiClick();
    setScreen('menu');
    resume();
  }, [resume]);

  const handleRestartKey = useCallback(() => {
    if (!inMatch) return;
    rematch();
  }, [inMatch, rematch]);

  const handleMuteToggle = useCallback(() => {
    audio.unlock();
    toggleMute();
  }, [toggleMute]);

  const handlePauseToggle = useCallback(() => {
    if (!inMatch || finished) return;
    sfx.uiClick();
    togglePause();
  }, [inMatch, finished, togglePause]);

  const shortcuts = useMemo(
    () => ({
      onPauseToggle: handlePauseToggle,
      onSelectCard: (i: number) => {
        if (!interactive) return;
        audio.unlock();
        selectCard(selected === i ? null : i);
      },
      onMuteToggle: handleMuteToggle,
      onRestart: handleRestartKey,
    }),
    [handlePauseToggle, interactive, selectCard, selected, handleMuteToggle, handleRestartKey],
  );

  useKeyboardShortcuts(shortcuts, inMatch);

  // --- centre banner ---
  const banner = useMemo(() => {
    if (!inMatch) return null;
    if (snapshot.phase === 'countdown') {
      const n = Math.ceil(snapshot.timeRemaining);
      return n > 0 ? String(Math.min(n, COUNTDOWN_SECONDS)) : 'FIGHT!';
    }
    return null;
  }, [inMatch, snapshot.phase, snapshot.timeRemaining]);

  if (screen === 'menu') {
    return <MainMenu settings={settings} onChangeSettings={update} onStart={startMatch} />;
  }

  return (
    <div className="app">
      <TopBar
        playerCrowns={snapshot.player.crowns}
        enemyCrowns={snapshot.enemy.crowns}
        timeRemaining={snapshot.timeRemaining}
        phase={snapshot.phase}
        muted={settings.muted}
        onPause={handlePauseToggle}
        onToggleMute={handleMuteToggle}
      />

      <Arena
        engine={engine}
        onRenderer={onRenderer}
        onPointerDown={onArenaPointerDown}
        banner={banner}
      />

      <div className="dock">
        <ElixirBar elixir={snapshot.player.elixir} phase={snapshot.phase} />
        <CardHand
          cycle={snapshot.player.hand.cycle}
          elixir={snapshot.player.elixir}
          selected={selected}
          draggingIndex={drag?.dragging ? drag.handIndex : null}
          onCardPointerDown={onCardPointerDown}
        />
      </div>

      <DragGhost drag={drag} />

      {paused && !finished && (
        <PauseOverlay
          settings={settings}
          onChangeSettings={update}
          onResume={handlePauseToggle}
          onRestart={rematch}
          onQuit={quitToMenu}
        />
      )}

      {finished && snapshot.result && (
        <GameOverScreen
          result={snapshot.result}
          state={snapshot}
          onRematch={rematch}
          onQuit={quitToMenu}
        />
      )}
    </div>
  );
}
