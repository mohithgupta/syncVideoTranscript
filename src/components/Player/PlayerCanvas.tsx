import { Canvas } from '@react-three/fiber';
import type { RefObject } from 'react';
import { BackgroundPlane } from './BackgroundPlane';
import { VideoPlane } from './VideoPlane';
import styles from './PlayerCanvas.module.css';

interface PlayerCanvasProps {
  videoRef: RefObject<HTMLVideoElement | null>;
  backgroundSrc: string;
  padding: number;
  borderRadius: number;
}

export function PlayerCanvas({ videoRef, backgroundSrc, padding, borderRadius }: PlayerCanvasProps) {
  return (
    <div className={styles.container}>
      <Canvas
        orthographic
        camera={{ position: [0, 0, 5], zoom: 1, near: 0.1, far: 100 }}
        gl={{ alpha: false, antialias: true }}
      >
        <BackgroundPlane src={backgroundSrc} />
        <VideoPlane videoRef={videoRef} padding={padding} borderRadius={borderRadius} />
      </Canvas>
    </div>
  );
}
