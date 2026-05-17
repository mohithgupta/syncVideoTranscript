import { useEffect, useRef, useState } from 'react';
import { usePlayerStore } from '../../store/usePlayerStore';
import { fetchTranscript, fetchVideoMetadata } from '../../api/mockApi';
import { useKeyboardShortcuts } from '../../hooks/useKeyboardShortcuts';
import { PlayerCanvas } from '../Player/PlayerCanvas';
import { TranscriptPanel } from '../Sidebar/TranscriptPanel';
import { ControlsPanel } from '../Sidebar/ControlsPanel';
import { PlaybackControls } from '../PlaybackControls/PlaybackControls';
import styles from './App.module.css';

export function App() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  useKeyboardShortcuts(videoRef);

  const isLoading = usePlayerStore((s) => s.isLoading);
  const videoMetadata = usePlayerStore((s) => s.videoMetadata);
  const padding = usePlayerStore((s) => s.padding);
  const borderRadius = usePlayerStore((s) => s.borderRadius);
  const setTranscript = usePlayerStore((s) => s.setTranscript);
  const setVideoMetadata = usePlayerStore((s) => s.setVideoMetadata);

  useEffect(() => {
    Promise.all([fetchTranscript(), fetchVideoMetadata()]).then(
      ([transcript, metadata]) => {
        setTranscript(transcript);
        setVideoMetadata(metadata);
      },
    );
  }, [setTranscript, setVideoMetadata]);

  if (isLoading || !videoMetadata) {
    return (
      <div className={styles.loading}>
        <div className={styles.spinner} />
      </div>
    );
  }

  return (
    <div className={styles.layout}>
      {/* Hidden video element */}
      <video
        ref={videoRef}
        src={videoMetadata.src}
        playsInline
        crossOrigin="anonymous"
        preload="metadata"
        style={{ display: 'none' }}
      />

      {/* Left Sidebar */}
      <aside className={`${styles.sidebar}`}>
          <>
            <TranscriptPanel videoRef={videoRef} />
            <ControlsPanel />
          </>
      </aside>

      {/* Right Panel */}
      <main className={styles.main}>
        <div className={styles.canvasContainer}>
          <PlayerCanvas
            videoRef={videoRef}
            backgroundSrc={videoMetadata.backgroundSrc}
            padding={padding}
            borderRadius={borderRadius}
          />
        </div>
        <PlaybackControls videoRef={videoRef} />
      </main>
    </div>
  );
}
