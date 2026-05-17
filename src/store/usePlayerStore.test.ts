import { describe, it, expect, beforeEach } from 'vitest';
import { usePlayerStore } from './usePlayerStore';

// Reset store before each test
beforeEach(() => {
  usePlayerStore.setState({
    transcript: null,
    videoMetadata: null,
    isPlaying: false,
    activeWordIndex: -1,
    padding: 0,
    borderRadius: 0,
    skippedWordIndices: new Set(),
    selectedWordRange: null,
    isLoading: true,
    skipHistory: [{ skippedWordIndices: new Set<number>() }],
    skipHistoryIndex: 0,
  });
});

describe('usePlayerStore', () => {
  describe('setTranscript & setVideoMetadata', () => {
    it('sets loading false only when both transcript and metadata are loaded', () => {
      const { setTranscript, setVideoMetadata } = usePlayerStore.getState();
      const transcript = { text: 'hello world', words: [{ text: 'hello', start: 0, end: 1, type: 'word' as const }, { text: 'world', start: 1, end: 2, type: 'word' as const }] };
      const metadata = { src: '/video.mp4', duration: 10, width: 1920, height: 1080, backgroundSrc: '/bg.svg' };

      setTranscript(transcript);
      expect(usePlayerStore.getState().isLoading).toBe(true); // metadata still null

      setVideoMetadata(metadata);
      expect(usePlayerStore.getState().isLoading).toBe(false);
    });
  });

  describe('padding & borderRadius', () => {
    it('clamps padding to 0-32 range', () => {
      const { setPadding } = usePlayerStore.getState();
      setPadding(-5);
      expect(usePlayerStore.getState().padding).toBe(0);
      setPadding(50);
      expect(usePlayerStore.getState().padding).toBe(32);
      setPadding(16);
      expect(usePlayerStore.getState().padding).toBe(16);
    });

    it('clamps borderRadius to 0-32 range', () => {
      const { setBorderRadius } = usePlayerStore.getState();
      setBorderRadius(-10);
      expect(usePlayerStore.getState().borderRadius).toBe(0);
      setBorderRadius(100);
      expect(usePlayerStore.getState().borderRadius).toBe(32);
    });
  });

  describe('activeWordIndex write-gating', () => {
    it('only updates when index actually changes', () => {
      const { setActiveWordIndex } = usePlayerStore.getState();
      let updateCount = 0;
      const unsub = usePlayerStore.subscribe(() => { updateCount++; });

      setActiveWordIndex(5);
      expect(updateCount).toBe(1);

      setActiveWordIndex(5); // same value
      expect(updateCount).toBe(1); // no extra update

      setActiveWordIndex(6);
      expect(updateCount).toBe(2);

      unsub();
    });
  });

  describe('skip / unskip words', () => {
    it('skips selected word range and clears selection', () => {
      const store = usePlayerStore.getState();
      store.setSelectedWordRange([2, 5]);
      store.skipSelectedWords();

      const state = usePlayerStore.getState();
      expect(state.skippedWordIndices.has(2)).toBe(true);
      expect(state.skippedWordIndices.has(3)).toBe(true);
      expect(state.skippedWordIndices.has(4)).toBe(true);
      expect(state.skippedWordIndices.has(5)).toBe(true);
      expect(state.skippedWordIndices.has(1)).toBe(false);
      expect(state.selectedWordRange).toBeNull();
    });

    it('unskips a single word', () => {
      const store = usePlayerStore.getState();
      store.setSelectedWordRange([0, 2]);
      store.skipSelectedWords();
      expect(usePlayerStore.getState().skippedWordIndices.has(1)).toBe(true);

      usePlayerStore.getState().unskipWord(1);
      expect(usePlayerStore.getState().skippedWordIndices.has(1)).toBe(false);
      expect(usePlayerStore.getState().skippedWordIndices.has(0)).toBe(true); // others remain
    });

    it('does nothing when no selection', () => {
      const store = usePlayerStore.getState();
      store.skipSelectedWords();
      expect(usePlayerStore.getState().skippedWordIndices.size).toBe(0);
    });

    it('unskips a selected range', () => {
      const store = usePlayerStore.getState();
      // Skip words 0-4
      store.setSelectedWordRange([0, 4]);
      store.skipSelectedWords();
      expect(usePlayerStore.getState().skippedWordIndices.size).toBe(5);

      // Unskip words 1-3
      usePlayerStore.getState().setSelectedWordRange([1, 3]);
      usePlayerStore.getState().unskipSelectedWords();

      const state = usePlayerStore.getState();
      expect(state.skippedWordIndices.has(0)).toBe(true);  // still skipped
      expect(state.skippedWordIndices.has(1)).toBe(false);  // unskipped
      expect(state.skippedWordIndices.has(2)).toBe(false);  // unskipped
      expect(state.skippedWordIndices.has(3)).toBe(false);  // unskipped
      expect(state.skippedWordIndices.has(4)).toBe(true);  // still skipped
      expect(state.selectedWordRange).toBeNull();
    });

    it('unskipSelectedWords does nothing when no selection', () => {
      const store = usePlayerStore.getState();
      store.setSelectedWordRange([0, 2]);
      store.skipSelectedWords();

      usePlayerStore.getState().setSelectedWordRange(null);
      usePlayerStore.getState().unskipSelectedWords();
      expect(usePlayerStore.getState().skippedWordIndices.size).toBe(3); // unchanged
    });
  });

  describe('undo / redo', () => {
    it('undoes a skip operation', () => {
      const store = usePlayerStore.getState();
      store.setSelectedWordRange([0, 2]);
      store.skipSelectedWords();
      expect(usePlayerStore.getState().skippedWordIndices.size).toBe(3);

      usePlayerStore.getState().undo();
      expect(usePlayerStore.getState().skippedWordIndices.size).toBe(0);
    });

    it('redoes after undo', () => {
      const store = usePlayerStore.getState();
      store.setSelectedWordRange([0, 2]);
      store.skipSelectedWords();

      usePlayerStore.getState().undo();
      expect(usePlayerStore.getState().skippedWordIndices.size).toBe(0);

      usePlayerStore.getState().redo();
      expect(usePlayerStore.getState().skippedWordIndices.size).toBe(3);
    });

    it('truncates redo history when new skip happens after undo', () => {
      const store = usePlayerStore.getState();
      // Skip [0,2], then skip [5,6]
      store.setSelectedWordRange([0, 2]);
      store.skipSelectedWords();
      usePlayerStore.getState().setSelectedWordRange([5, 6]);
      usePlayerStore.getState().skipSelectedWords();

      // Undo back to first skip
      usePlayerStore.getState().undo();
      expect(usePlayerStore.getState().skippedWordIndices.size).toBe(3);

      // New skip — should truncate redo history
      usePlayerStore.getState().setSelectedWordRange([8, 9]);
      usePlayerStore.getState().skipSelectedWords();

      // Can't redo to the old [5,6] skip anymore
      expect(usePlayerStore.getState().canRedo()).toBe(false);
    });

    it('undo does nothing at history start', () => {
      expect(usePlayerStore.getState().canUndo()).toBe(false);
      usePlayerStore.getState().undo();
      expect(usePlayerStore.getState().skippedWordIndices.size).toBe(0);
    });

    it('redo does nothing at history end', () => {
      expect(usePlayerStore.getState().canRedo()).toBe(false);
      usePlayerStore.getState().redo();
      expect(usePlayerStore.getState().skippedWordIndices.size).toBe(0);
    });
  });

  describe('playback state', () => {
    it('toggles playback', () => {
      const { togglePlayback } = usePlayerStore.getState();
      expect(usePlayerStore.getState().isPlaying).toBe(false);
      togglePlayback();
      expect(usePlayerStore.getState().isPlaying).toBe(true);
      togglePlayback();
      expect(usePlayerStore.getState().isPlaying).toBe(false);
    });
  });
});
