import { useEffect, useRef, useCallback, useMemo } from 'react';
import type { RefObject } from 'react';
import type { Transcript } from '../types';
import { usePlayerStore } from '../store/usePlayerStore';

/**
 * Binary search for the word whose time range contains `time`.
 * Operates on a pre-filtered list of real words (no spaces).
 */
export function findActiveWordIndex(words: { start: number; end: number }[], time: number): number {
  let lo = 0;
  let hi = words.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    if (words[mid]!.end <= time) {
      lo = mid + 1;
    } else if (words[mid]!.start > time) {
      hi = mid - 1;
    } else {
      return mid;
    }
  }
  return -1;
}

export function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Build a filtered list of only real words (not spaces) and a mapping
 * from filtered index back to original transcript word index.
 */
function buildWordMap(transcript: Transcript) {
  const realWords: { start: number; end: number }[] = [];
  const filteredToOriginal: number[] = []; // filteredIdx → originalIdx
  for (let i = 0; i < transcript.words.length; i++) {
    const w = transcript.words[i]!;
    if (w.type !== 'space') {
      realWords.push(w);
      filteredToOriginal.push(i);
    }
  }
  return { realWords, filteredToOriginal };
}

export interface SkipRange {
  /** Start time of the first skipped word in a contiguous run. */
  start: number;
  /** Start time of the next non-skipped word to resume at, or null (end of transcript). */
  seekTo: number | null;
}

/** Build sorted skip ranges from contiguous runs of skipped real words. */
export function buildSkipRanges(
  realWords: { start: number; end: number }[],
  filteredToOriginal: number[],
  skipped: Set<number>,
): SkipRange[] {
  const ranges: SkipRange[] = [];
  let i = 0;
  while (i < realWords.length) {
    if (!skipped.has(filteredToOriginal[i]!)) { i++; continue; }
    const runStart = i;
    while (i < realWords.length && skipped.has(filteredToOriginal[i]!)) i++;
    const runEnd = i - 1;
    ranges.push({
      start: realWords[runStart]!.start,
      seekTo: runEnd + 1 < realWords.length ? realWords[runEnd + 1]!.start : null,
    });
  }
  return ranges;
}

export function useVideoSync(
  videoRef: RefObject<HTMLVideoElement | null>,
  transcript: Transcript | null,
  timeDisplayRef: RefObject<HTMLSpanElement | null>,
  progressBarRef: RefObject<HTMLDivElement | null>,
  progressThumbRef: RefObject<HTMLDivElement | null>,
) {
  const rafId = useRef<number>(0);
  const lastWordIndex = useRef<number>(-1);
  const lastFrameTime = useRef(0);
  const frameInterval = useRef(1 / 60); // adaptive; default assumes 60fps

  const wordMap = useMemo(() => {
    if (!transcript) return null;
    return buildWordMap(transcript);
  }, [transcript]);

  // Subscribe so skip ranges recompute on skip/unskip
  const skippedWordIndices = usePlayerStore((s) => s.skippedWordIndices);

  // Precomputed skip ranges — recalculated when skips change
  const skipRanges = useMemo(() => {
    if (!wordMap) return [] as SkipRange[];
    return buildSkipRanges(wordMap.realWords, wordMap.filteredToOriginal, skippedWordIndices);
  }, [wordMap, skippedWordIndices]);

  // Ref so the RAF loop always reads the latest ranges without needing
  // skipRanges as a useCallback dependency (keeps the loop callback stable).
  const skipRangesRef = useRef<SkipRange[]>([]);
  skipRangesRef.current = skipRanges;

  const updateTimeline = useCallback((time: number, duration: number) => {
    const progress = (time / (duration || 1)) * 100;
    if (progressBarRef.current) progressBarRef.current.style.width = `${progress}%`;
    if (progressThumbRef.current) progressThumbRef.current.style.left = `${progress}%`;
    if (timeDisplayRef.current) {
      timeDisplayRef.current.textContent = `${formatTime(time)} / ${formatTime(duration)}`;
    }
  }, [progressBarRef, progressThumbRef, timeDisplayRef]);

  const resolveWord = useCallback((time: number): number => {
    if (!wordMap) return -1;
    const idx = findActiveWordIndex(wordMap.realWords, time);
    return idx >= 0 ? wordMap.filteredToOriginal[idx]! : -1;
  }, [wordMap]);

  const loop = useCallback(() => {
    const video = videoRef.current;
    if (!video || video.paused || !wordMap) return;

    // Measure frame interval for adaptive skip buffer
    const now = performance.now();
    if (lastFrameTime.current > 0) {
      const dt = (now - lastFrameTime.current) / 1000;
      frameInterval.current = 0.8 * frameInterval.current + 0.2 * dt;
    }
    lastFrameTime.current = now;

    updateTimeline(video.currentTime, video.duration);

    // Adaptive buffer: 2 frames of lookahead, clamped to [20ms, 100ms]
    const buffer = Math.max(0.02, Math.min(frameInterval.current * 2, 0.1));
    const currentTime = video.currentTime;
    const ranges = skipRangesRef.current;

    // Check precomputed skip ranges (sorted by start)
    for (const range of ranges) {
      // Already past this range
      if (range.seekTo !== null && currentTime >= range.seekTo) continue;
      // Not yet near this range — since ranges are sorted, no need to check further
      if (currentTime < range.start - buffer) break;
      // We're in the buffer zone or inside the range — skip!
      if (range.seekTo === null) {
        video.pause();
        usePlayerStore.getState().setPlaying(false);
        return;
      }
      video.currentTime = range.seekTo;
      break;
    }

    // Resolve active word (after potential seek)
    const resolvedIdx = resolveWord(video.currentTime);
    if (resolvedIdx !== lastWordIndex.current) {
      lastWordIndex.current = resolvedIdx;
      usePlayerStore.getState().setActiveWordIndex(resolvedIdx);
    }

    rafId.current = requestAnimationFrame(loop);
  }, [videoRef, wordMap, updateTimeline, resolveWord]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const onPlaying = () => {
      lastFrameTime.current = 0; // reset so first frame doesn't measure pause duration
      rafId.current = requestAnimationFrame(loop);
    };
    const onPause = () => { cancelAnimationFrame(rafId.current); };

    const onSeeked = () => {
      updateTimeline(video.currentTime, video.duration);

      // If an external source (e.g. TranscriptPanel click) already updated
      // activeWordIndex, just sync our ref.
      const storeIdx = usePlayerStore.getState().activeWordIndex;
      if (storeIdx !== lastWordIndex.current) {
        lastWordIndex.current = storeIdx;
        return;
      }

      // Otherwise recompute from currentTime (e.g. timeline scrub)
      const originalIdx = resolveWord(video.currentTime);
      if (originalIdx !== lastWordIndex.current) {
        lastWordIndex.current = originalIdx;
        usePlayerStore.getState().setActiveWordIndex(originalIdx);
      }
    };

    video.addEventListener('playing', onPlaying);
    video.addEventListener('pause', onPause);
    video.addEventListener('seeked', onSeeked);

    // If already playing when effect re-runs, restart the RAF loop.
    if (!video.paused) {
      rafId.current = requestAnimationFrame(loop);
    }

    return () => {
      cancelAnimationFrame(rafId.current);
      video.removeEventListener('playing', onPlaying);
      video.removeEventListener('pause', onPause);
      video.removeEventListener('seeked', onSeeked);
    };
  }, [videoRef, loop, updateTimeline, resolveWord]);
}
