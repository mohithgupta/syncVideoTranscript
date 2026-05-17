import { useRef, useState, useEffect, useCallback } from 'react';
import type { RefObject } from 'react';
import { usePlayback } from '../../hooks/usePlayback';
import { useVideoSync } from '../../hooks/useVideoSync';
import { usePlayerStore } from '../../store/usePlayerStore';
import styles from './PlaybackControls.module.css';

interface PlaybackControlsProps {
  videoRef: RefObject<HTMLVideoElement | null>;
}

export function PlaybackControls({ videoRef }: PlaybackControlsProps) {
  const transcript = usePlayerStore((s) => s.transcript);
  const { toggle, seek, isPlaying } = usePlayback(videoRef);

  const timeDisplayRef = useRef<HTMLSpanElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const progressThumbRef = useRef<HTMLDivElement>(null);
  const timelineRef = useRef<HTMLDivElement>(null);
  const hoverTooltipRef = useRef<HTMLDivElement>(null);

  const [duration, setDuration] = useState(() => videoRef.current?.duration || 0);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    // If already loaded, grab it now
    if (video.duration && !Number.isNaN(video.duration)) {
      setDuration(video.duration);
    }
    const onMeta = () => setDuration(video.duration || 0);
    video.addEventListener('loadedmetadata', onMeta);
    video.addEventListener('durationchange', onMeta);
    return () => {
      video.removeEventListener('loadedmetadata', onMeta);
      video.removeEventListener('durationchange', onMeta);
    };
  }, [videoRef]);

  useVideoSync(videoRef, transcript, timeDisplayRef, progressBarRef, progressThumbRef);

  const handleTimelineClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!timelineRef.current || !videoRef.current) return;
    const rect = timelineRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const ratio = Math.max(0, Math.min(1, x / rect.width));
    const time = ratio * (videoRef.current.duration || 0);
    seek(time);
  }, [videoRef, seek]);

  const handleTimelineMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!timelineRef.current || !hoverTooltipRef.current || !duration) return;
    const rect = timelineRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const ratio = Math.max(0, Math.min(1, x / rect.width));
    const time = ratio * duration;
    const mins = Math.floor(time / 60);
    const secs = Math.floor(time % 60);
    const label = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    hoverTooltipRef.current.textContent = label;
    hoverTooltipRef.current.style.left = `${x}px`;
    hoverTooltipRef.current.style.opacity = '1';
  }, [duration]);

  const handleTimelineMouseLeave = useCallback(() => {
    if (hoverTooltipRef.current) {
      hoverTooltipRef.current.style.opacity = '0';
    }
  }, []);

  const markers = generateTimeMarkers(duration);

  return (
    <div className={styles.controls}>
      <div className={styles.topRow}>
        <button className={styles.playButton} onClick={toggle} aria-label={isPlaying ? 'Pause' : 'Play'}>
          {isPlaying ? (
            <svg width="16" height="16" viewBox="0 0 16 16" fill="white">
              <rect x="3" y="2" width="4" height="12" rx="1" />
              <rect x="9" y="2" width="4" height="12" rx="1" />
            </svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 16 16" fill="white">
              <path d="M4 2l10 6-10 6V2z" />
            </svg>
          )}
        </button>
        <span ref={timeDisplayRef} className={styles.timeDisplay}>00:00 / 00:00</span>
      </div>
      <div
        className={styles.timeline}
        ref={timelineRef}
        onClick={handleTimelineClick}
        onMouseMove={handleTimelineMouseMove}
        onMouseLeave={handleTimelineMouseLeave}
      >
        <div ref={hoverTooltipRef} className={styles.hoverTooltip} />
        <div className={styles.track}>
          <div ref={progressBarRef} className={styles.trackFill} style={{ width: '0%' }} />
          <div ref={progressThumbRef} className={styles.thumb} style={{ left: '0%' }} />
        </div>
        <div className={styles.markers}>
          {markers.map((marker) => (
            <span
              key={marker.time}
              className={styles.marker}
              style={{ left: `${(marker.time / (duration || 1)) * 100}%` }}
            >
              {marker.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function generateTimeMarkers(duration: number): { time: number; label: string }[] {
  if (!duration || duration <= 0) return [];
  const interval = duration <= 30 ? 5 : duration <= 120 ? 15 : 30;
  const markers: { time: number; label: string }[] = [];
  for (let t = 0; t <= duration; t += interval) {
    const mins = Math.floor(t / 60);
    const secs = Math.floor(t % 60);
    markers.push({
      time: t,
      label: `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`,
    });
  }
  return markers;
}
