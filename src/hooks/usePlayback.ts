import { useEffect, useCallback } from 'react';
import type { RefObject } from 'react';
import { usePlayerStore } from '../store/usePlayerStore';

export function usePlayback(videoRef: RefObject<HTMLVideoElement | null>) {
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const setPlaying = usePlayerStore((s) => s.setPlaying);

  const play = useCallback(() => {
    videoRef.current?.play();
    setPlaying(true);
  }, [videoRef, setPlaying]);

  const pause = useCallback(() => {
    videoRef.current?.pause();
    setPlaying(false);
  }, [videoRef, setPlaying]);

  const toggle = useCallback(() => {
    if (isPlaying) {
      pause();
    } else {
      play();
    }
  }, [isPlaying, play, pause]);

  const seek = useCallback((time: number) => {
    if (videoRef.current) {
      videoRef.current.currentTime = time;
    }
  }, [videoRef]);

  // Sync state when video ends
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const onEnded = () => setPlaying(false);
    video.addEventListener('ended', onEnded);
    return () => video.removeEventListener('ended', onEnded);
  }, [videoRef, setPlaying]);

  return { play, pause, toggle, seek, isPlaying };
}
