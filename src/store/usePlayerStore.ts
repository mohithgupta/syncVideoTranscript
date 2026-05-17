import { create } from 'zustand';
import type { Transcript, VideoMetadata } from '../types';

interface SkipSnapshot {
  skippedWordIndices: Set<number>;
}

interface PlayerState {
  transcript: Transcript | null;
  videoMetadata: VideoMetadata | null;
  isPlaying: boolean;
  activeWordIndex: number;
  padding: number;
  borderRadius: number;
  skippedWordIndices: Set<number>;
  selectedWordRange: [number, number] | null;
  isLoading: boolean;
  // Undo/redo history for skip operations
  skipHistory: SkipSnapshot[];
  skipHistoryIndex: number;
}

interface PlayerActions {
  setTranscript: (transcript: Transcript) => void;
  setVideoMetadata: (metadata: VideoMetadata) => void;
  setPlaying: (playing: boolean) => void;
  togglePlayback: () => void;
  setActiveWordIndex: (index: number) => void;
  setPadding: (value: number) => void;
  setBorderRadius: (value: number) => void;
  skipSelectedWords: () => void;
  unskipSelectedWords: () => void;
  unskipWord: (index: number) => void;
  setSelectedWordRange: (range: [number, number] | null) => void;
  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;
}

function pushSkipHistory(state: PlayerState, newSkipped: Set<number>): Partial<PlayerState> {
  // Truncate any future history after current index
  const history = state.skipHistory.slice(0, state.skipHistoryIndex + 1);
  history.push({ skippedWordIndices: new Set(newSkipped) });
  return {
    skippedWordIndices: newSkipped,
    skipHistory: history,
    skipHistoryIndex: history.length - 1,
  };
}

export const usePlayerStore = create<PlayerState & PlayerActions>((set, get) => ({
  // State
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

  // Actions
  setTranscript: (transcript) => {
    set((state) => ({
      transcript,
      isLoading: state.videoMetadata === null,
    }));
  },

  setVideoMetadata: (metadata) => {
    set((state) => ({
      videoMetadata: metadata,
      isLoading: state.transcript === null,
    }));
  },

  setPlaying: (playing) => set({ isPlaying: playing }),

  togglePlayback: () => set((state) => ({ isPlaying: !state.isPlaying })),

  setActiveWordIndex: (index) => {
    if (get().activeWordIndex !== index) {
      set({ activeWordIndex: index });
    }
  },

  setPadding: (value) => set({ padding: Math.max(0, Math.min(32, value)) }),

  setBorderRadius: (value) => set({ borderRadius: Math.max(0, Math.min(32, value)) }),

  skipSelectedWords: () => {
    const { selectedWordRange, skippedWordIndices, transcript } = get();
    if (!selectedWordRange || !transcript) return;

    const [start, end] = selectedWordRange;
    const newSkipped = new Set(skippedWordIndices);
    for (let i = start; i <= end; i++) {
      if (transcript.words[i]?.type !== 'space') newSkipped.add(i);
    }
    set((state) => ({
      ...pushSkipHistory(state, newSkipped),
      selectedWordRange: null,
    }));
  },

  unskipSelectedWords: () => {
    const { selectedWordRange, skippedWordIndices, transcript } = get();
    if (!selectedWordRange || !transcript) return;

    const [start, end] = selectedWordRange;
    const newSkipped = new Set(skippedWordIndices);
    for (let i = start; i <= end; i++) {
      if (transcript.words[i]?.type !== 'space') newSkipped.delete(i);
    }
    set((state) => ({
      ...pushSkipHistory(state, newSkipped),
      selectedWordRange: null,
    }));
  },

  unskipWord: (index) => {
    const newSkipped = new Set(get().skippedWordIndices);
    newSkipped.delete(index);
    set((state) => pushSkipHistory(state, newSkipped));
  },

  setSelectedWordRange: (range) => set({ selectedWordRange: range }),

  undo: () => {
    const { skipHistoryIndex, skipHistory } = get();
    if (skipHistoryIndex <= 0) return;
    const newIndex = skipHistoryIndex - 1;
    const snapshot = skipHistory[newIndex]!;
    set({
      skippedWordIndices: new Set(snapshot.skippedWordIndices),
      skipHistoryIndex: newIndex,
      selectedWordRange: null,
    });
  },

  redo: () => {
    const { skipHistoryIndex, skipHistory } = get();
    if (skipHistoryIndex >= skipHistory.length - 1) return;
    const newIndex = skipHistoryIndex + 1;
    const snapshot = skipHistory[newIndex]!;
    set({
      skippedWordIndices: new Set(snapshot.skippedWordIndices),
      skipHistoryIndex: newIndex,
      selectedWordRange: null,
    });
  },

  canUndo: () => get().skipHistoryIndex > 0,
  canRedo: () => get().skipHistoryIndex < get().skipHistory.length - 1,
}));
