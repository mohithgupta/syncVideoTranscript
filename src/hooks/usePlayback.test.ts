/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { usePlayback } from './usePlayback';
import { usePlayerStore } from '../store/usePlayerStore';

function createMockVideo(): HTMLVideoElement {
  const video = document.createElement('video');
  // Mock play/pause — real ones throw in jsdom
  video.play = vi.fn().mockResolvedValue(undefined);
  video.pause = vi.fn();
  Object.defineProperty(video, 'currentTime', {
    value: 0,
    writable: true,
    configurable: true,
  });
  return video;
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
    selectedWordRange: null,
    isLoading: true,
    skipHistory: [{ skippedWordIndices: new Set<number>() }],
    skipHistoryIndex: 0,
  });
});

describe('usePlayback', () => {
  it('returns isPlaying as false initially', () => {
    const video = createMockVideo();
    const ref = { current: video };
    const { result } = renderHook(() => usePlayback(ref));
    expect(result.current.isPlaying).toBe(false);
  });

  it('play() calls video.play and sets isPlaying true', () => {
    const video = createMockVideo();
    const ref = { current: video };
    const { result } = renderHook(() => usePlayback(ref));

    act(() => result.current.play());

    expect(video.play).toHaveBeenCalled();
    expect(usePlayerStore.getState().isPlaying).toBe(true);
  });

  it('pause() calls video.pause and sets isPlaying false', () => {
    const video = createMockVideo();
    const ref = { current: video };
    usePlayerStore.setState({ isPlaying: true });

    const { result } = renderHook(() => usePlayback(ref));

    act(() => result.current.pause());

    expect(video.pause).toHaveBeenCalled();
    expect(usePlayerStore.getState().isPlaying).toBe(false);
  });

  it('toggle() switches between play and pause', () => {
    const video = createMockVideo();
    const ref = { current: video };
    const { result } = renderHook(() => usePlayback(ref));

    // Initially not playing → toggle should play
    act(() => result.current.toggle());
    expect(video.play).toHaveBeenCalledTimes(1);
    expect(usePlayerStore.getState().isPlaying).toBe(true);
  });

  it('seek() sets video.currentTime', () => {
    const video = createMockVideo();
    const ref = { current: video };
    const { result } = renderHook(() => usePlayback(ref));

    act(() => result.current.seek(10.5));
    expect(video.currentTime).toBe(10.5);
  });

  it('seek() is no-op when videoRef is null', () => {
    const ref = { current: null };
    const { result } = renderHook(() => usePlayback(ref));

    // Should not throw
    act(() => result.current.seek(5));
  });

  it('sets isPlaying false when video ends', () => {
    const video = createMockVideo();
    const ref = { current: video };
    usePlayerStore.setState({ isPlaying: true });

    renderHook(() => usePlayback(ref));

    // Simulate video 'ended' event
    act(() => {
      video.dispatchEvent(new Event('ended'));
    });

    expect(usePlayerStore.getState().isPlaying).toBe(false);
  });
});
