import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { OrbitControls, Stars } from '@react-three/drei';
import * as THREE from 'three';

interface SceneSetupProps {
  enableControls?: boolean;
  enableStars?: boolean;
  fog?: boolean;
  autoRotate?: boolean;
  minDistance?: number;
  maxDistance?: number;
  targetPosition?: [number, number, number];
  lightMode?: 'night' | 'daylight';
}

export default function SceneSetup({
  enableControls = true,
  enableStars = true,
  fog = true,
  autoRotate = false,
  minDistance = 3,
  maxDistance = 35,
  targetPosition,
  lightMode = 'night',
}: SceneSetupProps) {
  const pointLightRef = useRef<THREE.PointLight>(null);
  const controlsRef = useRef<any>(null);

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useFrame(({ clock }, delta) => {
    if (prefersReducedMotion) {
      if (controlsRef.current && targetPosition) {
        controlsRef.current.target.set(...targetPosition);
        controlsRef.current.update();
      }
      return;
    }

    if (pointLightRef.current) {
      const t = clock.getElapsedTime();
      pointLightRef.current.intensity = 0.45 + Math.sin(t * 0.8) * 0.1;
    }

    if (controlsRef.current && targetPosition) {
      controlsRef.current.target.x = THREE.MathUtils.damp(controlsRef.current.target.x, targetPosition[0], 5, delta);
      controlsRef.current.target.y = THREE.MathUtils.damp(controlsRef.current.target.y, targetPosition[1], 5, delta);
      controlsRef.current.target.z = THREE.MathUtils.damp(controlsRef.current.target.z, targetPosition[2], 5, delta);
      controlsRef.current.update();
    }
  });

  return (
    <>
      {lightMode === 'daylight' && <color attach="background" args={['#dbe7ef']} />}
      <ambientLight intensity={lightMode === 'daylight' ? 0.85 : 0.48} color="#ffffff" />
      {lightMode === 'daylight' && (
        <hemisphereLight args={['#f0f7fc', '#dfd5c3', 0.6]} />
      )}

      <directionalLight
        position={[10, 14, 11]}
        intensity={lightMode === 'daylight' ? 1.3 : 1.05}
        color={lightMode === 'daylight' ? '#fff7ed' : '#ffffff'}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-far={55}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
        shadow-bias={-0.0001}
      />

      <pointLight
        ref={pointLightRef}
        position={[0, 5, 0]}
        color={lightMode === 'daylight' ? '#fef3c7' : '#10b981'}
        intensity={lightMode === 'daylight' ? 0.25 : 0.5}
        distance={28}
        decay={2}
      />

      {fog && (
        <fog
          attach="fog"
          args={lightMode === 'daylight' ? ['#e6ebe3', 28, 72] : ['#030712', 20, 58]}
        />
      )}

      {enableStars && (
        <Stars
          radius={100}
          depth={50}
          count={1800}
          factor={4}
          fade
          speed={prefersReducedMotion ? 0 : 0.7}
        />
      )}

      {enableControls && (
        <OrbitControls
          ref={controlsRef}
          enableDamping
          dampingFactor={0.05}
          minDistance={minDistance}
          maxDistance={maxDistance}
          maxPolarAngle={Math.PI / 2.15}
          autoRotate={autoRotate && !prefersReducedMotion}
          autoRotateSpeed={0.55}
        />
      )}
    </>
  );
}
