import { useRef, useMemo } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { RefObject } from 'react';
import { vertexShader, fragmentShader } from './shaders/roundedVideo';

interface VideoPlaneProps {
  videoRef: RefObject<HTMLVideoElement | null>;
  padding: number;
  borderRadius: number;
}

export function VideoPlane({ videoRef, padding, borderRadius }: VideoPlaneProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const { viewport } = useThree();

  const videoTexture = useMemo(() => {
    if (!videoRef.current) return null;
    const texture = new THREE.VideoTexture(videoRef.current);
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.format = THREE.RGBAFormat;
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }, [videoRef]);

  const uniforms = useMemo(() => ({
    uVideoTexture: { value: videoTexture },
    uBorderRadius: { value: 0 },
    uAspect: { value: 16 / 9 },
  }), [videoTexture]);

  // Update uniforms each frame
  useFrame(() => {
    if (meshRef.current) {
      const material = meshRef.current.material as THREE.ShaderMaterial;
      if (material.uniforms) {
        material.uniforms.uBorderRadius!.value = (borderRadius / 32) * 0.3;
        if (videoTexture) {
          videoTexture.needsUpdate = true;
        }
      }

      // Update scale based on padding
      const paddingFactor = 1 - (padding / 32) * 0.4;
      const videoAspect = 16 / 9;
      const viewportAspect = viewport.width / viewport.height;

      let scaleX: number, scaleY: number;
      if (viewportAspect > videoAspect) {
        scaleY = viewport.height * 0.92 * paddingFactor;
        scaleX = scaleY * videoAspect;
      } else {
        scaleX = viewport.width * 0.92 * paddingFactor;
        scaleY = scaleX / videoAspect;
      }

      meshRef.current.scale.set(scaleX, scaleY, 1);
    }
  });

  if (!videoTexture) return null;

  return (
    <mesh ref={meshRef} position={[0, 0, 1]}>
      <planeGeometry args={[1, 1]} />
      <shaderMaterial
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniforms}
        transparent={true}
      />
    </mesh>
  );
}
