import { useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';

interface BackgroundPlaneProps {
  src: string;
}

export function BackgroundPlane({ src }: BackgroundPlaneProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const { viewport } = useThree();
  const texture = useTexture(src);

  // Cover the entire viewport
  const imageAspect = texture.image
    ? (texture.image.width || texture.image.naturalWidth || 1280) /
      (texture.image.height || texture.image.naturalHeight || 720)
    : 16 / 9;
  const viewportAspect = viewport.width / viewport.height;

  let scaleX: number, scaleY: number;
  if (viewportAspect > imageAspect) {
    scaleX = viewport.width;
    scaleY = viewport.width / imageAspect;
  } else {
    scaleY = viewport.height;
    scaleX = viewport.height * imageAspect;
  }

  return (
    <mesh ref={meshRef} position={[0, 0, 0]} scale={[scaleX, scaleY, 1]}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial map={texture} />
    </mesh>
  );
}
