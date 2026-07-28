import { useEffect, useRef } from 'react';
import type { GameEngine } from '@/engine/GameEngine';
import { ArenaRenderer } from '@/render/ArenaRenderer';

interface ArenaProps {
  engine: GameEngine;
  /** Receives the renderer once mounted, so hooks can hit-test the canvas. */
  onRenderer: (renderer: ArenaRenderer | null) => void;
  onPointerDown: (e: React.PointerEvent) => void;
  /** Centre banner text: countdown numbers, "FIGHT!", phase callouts. */
  banner: string | null;
}

/**
 * Hosts the canvas and owns the renderer's lifecycle.
 *
 * React renders this element exactly once per match; everything inside the
 * canvas is driven by the renderer's own rAF loop.
 */
export function Arena({ engine, onRenderer, onPointerDown, banner }: ArenaProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const renderer = new ArenaRenderer(canvas, engine);
    renderer.start();
    onRenderer(renderer);

    return () => {
      onRenderer(null);
      renderer.destroy();
    };
  }, [engine, onRenderer]);

  return (
    <div className="arena" onPointerDown={onPointerDown}>
      <canvas ref={canvasRef} className="arena__canvas" />
      {banner && (
        <div className="arena__banner" aria-live="polite">
          <span className="arena__banner-text" key={banner}>
            {banner}
          </span>
        </div>
      )}
    </div>
  );
}
