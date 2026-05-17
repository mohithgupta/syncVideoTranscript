/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useKeyboardShortcuts } from './useKeyboardShortcuts';
import { usePlayerStore } from '../store/usePlayerStore';

function createMockVideo(): HTMLVideoElement {
  const video = document.createElement('video');
  video.play = vi.fn().mockResolvedValue(undefined);
  video.pause = vi.fn();
  Object.defineProperty(video, 'paused', {
    value: true,
    writable: true,
    configurable: true,
  });
  Object.defineProperty(video, 'currentTime', {
    value: 10,
    writable: true,
    configurable: true,
  });
  Object.defineProperty(video, 'duration', {
    value: 60,
    writable: true,
    configurable: true,
  });
  return video;
}

function fireKey(code: string, opts: Partial<KeyboardEventInit> = {}) {
  const event = new KeyboardEvent('keydown', {
    code,
    bubbles: true,
    cancelable: true,
    ...opts,
  });
  document.dispatchEvent(event);
}

beforeEach(() => {
  usePlayerStore.setState({
    isPlaying: false,
    transcript: null,
    videoMetadata: null,
    activeWordIndex: -1,
    padding: 0,
    borderRadius: 0,
    skippedWordIndices: new Set(),
    selectedWordRange: [2, 5],
    isLoading: true,
    skipHistory: [{ skippedWordIndices: new Set<number>() }],
    skipHistoryIndex: 0,
  });
});

describe('useKeyboardShortcuts', () => {
  it('Space toggles play when video is paused', () => {
    const video = createMockVideo();
    const ref = { current: video };
    renderHook(() => useKeyboardShortcuts(ref));

    fireKey('Space');

    expect(video.play).toHaveBeenCalled();
    expect(usePlayerStore.getState().isPlaying).toBe(true);
  });

  it('Space toggles pause when video is playing', () => {
    const video = createMockVideo();
    Object.defineProperty(video, 'paused', { value: false, writable: true });
    const ref = { current: video };
    usePlayerStore.setState({ isPlaying: true });

    renderHook(() => useKeyboardShortcuts(ref));

    fireKey('Space');

    expect(video.pause).toHaveBeenCalled();
    expect(usePlayerStore.getState().isPlaying).toBe(false);
  });

  it('ArrowLeft seeks back 5 seconds', () => {
    const video = createMockVideo();
    const ref = { current: video };
    renderHook(() => useKeyboardShortcuts(ref));

    fireKey('ArrowLeft');

    expect(video.currentTime).toBe(5); // 10 - 5
  });

  it('ArrowLeft does not go below 0', () => {
    const video = createMockVideo();
    Object.defineProperty(video, 'currentTime', { value: 2, writable: true, configurable: true });
    const ref = { current: video };
    renderHook(() => useKeyboardShortcuts(ref));

    fireKey('ArrowLeft');

    expect(video.currentTime).toBe(0);
  });

  it('ArrowRight seeks forward 5 seconds', () => {
    const video = createMockVideo();
    const ref = { current: video };
    renderHook(() => useKeyboardShortcuts(ref));

    fireKey('ArrowRight');

    expect(video.currentTime).toBe(15); // 10 + 5
  });

  it('ArrowRight does not exceed duration', () => {
    const video = createMockVideo();
    Object.defineProperty(video, 'currentTime', { value: 58, writable: true, configurable: true });
    const ref = { current: video };
    renderHook(() => useKeyboardShortcuts(ref));

    fireKey('ArrowRight');

    expect(video.currentTime).toBe(60); // capped at duration
  });

  it('Escape clears selectedWordRange', () => {
    const video = createMockVideo();
    const ref = { current: video };
    expect(usePlayerStore.getState().selectedWordRange).toEqual([2, 5]);

    renderHook(() => useKeyboardShortcuts(ref));

    fireKey('Escape');

    expect(usePlayerStore.getState().selectedWordRange).toBeNull();
  });

  it('Ctrl+Z triggers undo', () => {
    const video = createMockVideo();
    const ref = { current: video };

    // Create some skip history to undo
    usePlayerStore.getState().setSelectedWordRange([0, 2]);
    usePlayerStore.getState().skipSelectedWords();
    expect(usePlayerStore.getState().skippedWordIndices.size).toBe(3);

    renderHook(() => useKeyboardShortcuts(ref));

    fireKey('KeyZ', { ctrlKey: true });

    expect(usePlayerStore.getState().skippedWordIndices.size).toBe(0);
  });

  it('Ctrl+Shift+Z triggers redo', () => {
    const video = createMockVideo();
    const ref = { current: video };

    // Skip then undo
    usePlayerStore.getState().setSelectedWordRange([0, 2]);
    usePlayerStore.getState().skipSelectedWords();
    usePlayerStore.getState().undo();
    expect(usePlayerStore.getState().skippedWordIndices.size).toBe(0);

    renderHook(() => useKeyboardShortcuts(ref));

    fireKey('KeyZ', { ctrlKey: true, shiftKey: true });

    expect(usePlayerStore.getState().skippedWordIndices.size).toBe(3);
  });

  it('Ctrl+Y also triggers redo', () => {
    const video = createMockVideo();
    const ref = { current: video };

    usePlayerStore.getState().setSelectedWordRange([0, 2]);
    usePlayerStore.getState().skipSelectedWords();
    usePlayerStore.getState().undo();

    renderHook(() => useKeyboardShortcuts(ref));

    fireKey('KeyY', { ctrlKey: true });

    expect(usePlayerStore.getState().skippedWordIndices.size).toBe(3);
  });

  it('ignores shortcuts when target is an INPUT', () => {
    const video = createMockVideo();
    const ref = { current: video };
    renderHook(() => useKeyboardShortcuts(ref));

    const input = document.createElement('input');
    document.body.appendChild(input);

    const event = new KeyboardEvent('keydown', {
      code: 'Space',
      bubbles: true,
      cancelable: true,
    });
    // Override target to be the input
    Object.defineProperty(event, 'target', { value: input });
    document.dispatchEvent(event);

    // Should NOT have toggled play
    expect(video.play).not.toHaveBeenCalled();

    document.body.removeChild(input);
  });
});
