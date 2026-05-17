import { useEffect } from 'react';
import type { RefObject } from 'react';
import { usePlayerStore } from '../store/usePlayerStore';
import { buildSkipRanges } from './useVideoSync';
import type { SkipRange } from './useVideoSync';

function getSkipRanges() {
  const { transcript, skippedWordIndices } = usePlayerStore.getState();
  if (!transcript || skippedWordIndices.size === 0) return [];
  const realWords: { start: number; end: number }[] = [];
  const filteredToOriginal: number[] = [];
  for (let i = 0; i < transcript.words.length; i++) {
    const w = transcript.words[i]!;
    if (w.type !== 'space') { realWords.push(w); filteredToOriginal.push(i); }
  }
  return buildSkipRanges(realWords, filteredToOriginal, skippedWordIndices);
}

/** Seek backward by `seconds` of non-skipped content, jumping over skip ranges. */
function seekBack(from: number, seconds: number, ranges: SkipRange[]): number {
  let remaining = seconds;
  let pos = from;

  // Walk backward through ranges (iterate in reverse since they're sorted by start)
  for (let i = ranges.length - 1; i >= 0; i--) {
    const range = ranges[i]!;
    const rangeEnd = range.seekTo ?? pos; // open-ended ranges end at current pos or beyond
    // Skip range is entirely ahead of us
    if (range.start >= pos) continue;
    // How much non-skipped content is between us and this range's end?
    if (rangeEnd < pos) {
      // We're past this range — subtract non-skipped content from pos down to rangeEnd
      const nonSkipped = pos - rangeEnd;
      if (nonSkipped >= remaining) return pos - remaining;
      remaining -= nonSkipped;
      // Jump over the skip range
      pos = range.start;
    } else {
      // We're inside this range — jump to its start
      pos = range.start;
    }
  }
  // Subtract any remaining from the content before all ranges
  return Math.max(0, pos - remaining);
}

export function useKeyboardShortcuts(videoRef: RefObject<HTMLVideoElement | null>) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't intercept when typing in inputs
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const video = videoRef.current;
      const store = usePlayerStore.getState();

      switch (true) {
        // Space — play/pause
        case e.code === 'Space' && !e.ctrlKey && !e.metaKey: {
          e.preventDefault();
          if (video) {
            if (video.paused) {
              video.play();
              store.setPlaying(true);
            } else {
              video.pause();
              store.setPlaying(false);
            }
          }
          break;
        }

        // ArrowLeft — seek back 5s of non-skipped content
        case e.code === 'ArrowLeft' && !e.ctrlKey && !e.metaKey: {
          e.preventDefault();
          if (video) {
            video.currentTime = seekBack(video.currentTime, 5, getSkipRanges());
          }
          break;
        }

        // ArrowRight — seek forward 5s
        case e.code === 'ArrowRight' && !e.ctrlKey && !e.metaKey: {
          e.preventDefault();
          if (video) {
            video.currentTime = Math.min(video.duration || 0, video.currentTime + 5);
          }
          break;
        }

        // Escape — clear selection
        case e.code === 'Escape': {
          e.preventDefault();
          store.setSelectedWordRange(null);
          window.getSelection()?.removeAllRanges();
          break;
        }

        // Ctrl+Z — undo
        case e.code === 'KeyZ' && (e.ctrlKey || e.metaKey) && !e.shiftKey: {
          e.preventDefault();
          store.undo();
          break;
        }

        // Ctrl+Shift+Z or Ctrl+Y — redo
        case (e.code === 'KeyZ' && (e.ctrlKey || e.metaKey) && e.shiftKey) ||
             (e.code === 'KeyY' && (e.ctrlKey || e.metaKey)): {
          e.preventDefault();
          store.redo();
          break;
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [videoRef]);
}
