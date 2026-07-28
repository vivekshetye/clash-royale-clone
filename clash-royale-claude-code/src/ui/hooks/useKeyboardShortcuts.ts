import { useEffect } from 'react';

export interface ShortcutHandlers {
  onPauseToggle: () => void;
  onSelectCard: (handIndex: number) => void;
  onMuteToggle: () => void;
  onRestart: () => void;
}

/**
 * Global keyboard controls.
 *
 *   1-4  select the card in that hand slot (then click the arena to deploy)
 *   Esc / P  pause and resume
 *   M    mute
 *   R    restart the match
 *
 * Ignores keystrokes aimed at form controls so sliders and buttons still work.
 */
export function useKeyboardShortcuts(handlers: ShortcutHandlers, enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      switch (e.key) {
        case '1':
        case '2':
        case '3':
        case '4':
          e.preventDefault();
          handlers.onSelectCard(Number(e.key) - 1);
          break;
        case 'Escape':
        case 'p':
        case 'P':
          e.preventDefault();
          handlers.onPauseToggle();
          break;
        case 'm':
        case 'M':
          e.preventDefault();
          handlers.onMuteToggle();
          break;
        case 'r':
        case 'R':
          e.preventDefault();
          handlers.onRestart();
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlers, enabled]);
}
