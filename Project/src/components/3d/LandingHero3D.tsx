import React, { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import gsap from 'gsap';
import CanvasContainer from './CanvasContainer';
import SceneSetup from './SceneSetup';
import FloatingParticles from './FloatingParticles';
import Earth3D from './Earth3D';
import CampusModel3D from './CampusModel3D';
import { Building } from '../../types';

export type LandingViewMode = 'hybrid' | 'earth' | 'campus';

function LandingCameraRig({ viewMode }: { viewMode: LandingViewMode }) {
  const { camera } = useThree();

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const targetPos: [number, number, number] =
      viewMode === 'earth'
        ? [0, 0.3, 4.1]
        : viewMode === 'campus'
        ? [10.5, 8.2, 10.5]
        : [2.2, 3.6, 9.2];

    if (prefersReducedMotion) {
      camera.position.set(...targetPos);
      return;
    }

    const tween = gsap.to(camera.position, {
      x: targetPos[0],
      y: targetPos[1],
      z: targetPos[2],
      duration: 1.35,
      ease: 'power3.out',
    });

    return () => {
      tween.kill();
    };
  }, [viewMode, camera]);

  return null;
}

export default function LandingHero3D({
  viewMode,
  buildings,
  onBuildingClick,
}: {
  viewMode: LandingViewMode;
  buildings: Building[];
  onBuildingClick: (id: number) => void;
}) {
  const targetLook: [number, number, number] =
    viewMode === 'earth'
      ? [0, 0, 0]
      : viewMode === 'campus'
      ? [0, -0.5, 0]
      : [0.4, -0.4, 0];

  return (
    <CanvasContainer
      className="w-full h-full"
      camera={{ position: [2.2, 3.6, 9.2], fov: 44 }}
      fallbackText="Initializing 3D Environmental World..."
      staticFallback={
        <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-950 via-emerald-950/30 to-slate-950">
          <div className="text-center p-6 rounded-2xl border border-emerald-500/20 bg-slate-900/70 backdrop-blur-md">
            <p className="text-emerald-400 font-mono text-xs uppercase tracking-widest mb-1">
              2D Environmental Telemetry Mode
            </p>
            <p className="text-slate-400 text-xs max-w-sm">
              Hardware 3D acceleration is unavailable on this browser; all campus analytics and tools remain active below.
            </p>
          </div>
        </div>
      }
    >
      <LandingCameraRig viewMode={viewMode} />
      <SceneSetup
        enableControls={true}
        enableStars={true}
        fog={viewMode !== 'earth'}
        autoRotate={viewMode === 'campus' || viewMode === 'hybrid'}
        minDistance={2.4}
        maxDistance={28}
        targetPosition={targetLook}
      />

      <FloatingParticles count={110} area={18} speed={0.28} />

      {viewMode === 'hybrid' && (
        <>
          <group position={[-3.2, 1.8, -3.5]}>
            <Earth3D scale={1.55} rotationSpeed={0.0014} showAtmosphere={true} showTelemetryRings={true} />
          </group>
          <group position={[2.2, -1.7, 1.4]}>
            <CampusModel3D
              miniature={true}
              buildingData={buildings}
              onBuildingClick={onBuildingClick}
            />
          </group>
        </>
      )}

      {viewMode === 'earth' && (
        <Earth3D scale={1.38} rotationSpeed={0.0018} showAtmosphere={true} showTelemetryRings={true} />
      )}

      {viewMode === 'campus' && (
        <group position={[0, -0.8, 0]}>
          <CampusModel3D
            miniature={true}
            buildingData={buildings}
            onBuildingClick={onBuildingClick}
          />
        </group>
      )}
    </CanvasContainer>
  );
}
