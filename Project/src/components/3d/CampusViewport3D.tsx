import React, { useMemo } from 'react';
import CanvasContainer from './CanvasContainer';
import SceneSetup from './SceneSetup';
import FloatingParticles from './FloatingParticles';
import CampusModel3D, { BUILDING_SPECS } from './CampusModel3D';
import { Building } from '../../types';

interface CampusViewport3DProps {
  buildings: Building[];
  selectedBuildingId?: number | null;
  onBuildingClick?: (id: number) => void;
  isSimulationMode?: boolean;
  overlayMode?: 'default' | 'emissions' | 'energy' | 'score' | 'stale';
  sceneTheme?: 'emerald' | 'cartographic' | 'cyber';
  simulationImprovements?: {
    electricity_reduction?: number;
    transport_reduction?: number;
    waste_reduction?: number;
    solar_increase?: number;
    greening_factor?: number;
  };
  particleCount?: number;
  enableStars?: boolean;
  cameraPosition?: [number, number, number];
  fallbackText?: string;
  staticFallback?: React.ReactNode;
}

export default function CampusViewport3D({
  buildings,
  selectedBuildingId,
  onBuildingClick,
  isSimulationMode = false,
  overlayMode = 'default',
  sceneTheme = 'emerald',
  simulationImprovements,
  particleCount = 70,
  enableStars = true,
  cameraPosition = [4.5, 5.4, 14.5],
  fallbackText = 'Loading 3D Campus Twin...',
  staticFallback,
}: CampusViewport3DProps) {
  const focusTarget = useMemo<[number, number, number]>(() => {
    if (!selectedBuildingId) return [0, 1.1, -1.6];
    const spec = BUILDING_SPECS.find((b) => b.id === selectedBuildingId);
    return spec ? [spec.pos[0] * 0.42, 1.0, spec.pos[2] * 0.42] : [0, 1.1, -1.6];
  }, [selectedBuildingId]);

  const isDaylight = sceneTheme === 'cartographic';

  return (
    <CanvasContainer
      className="w-full h-full"
      camera={{ position: cameraPosition, fov: 42 }}
      shadows={true}
      fallbackText={fallbackText}
      staticFallback={staticFallback}
    >
      <SceneSetup
        enableControls={true}
        enableStars={isDaylight ? false : enableStars}
        fog={true}
        lightMode={isDaylight ? 'daylight' : 'night'}
        minDistance={5}
        maxDistance={36}
        targetPosition={focusTarget}
      />
      <FloatingParticles count={isDaylight ? Math.min(particleCount, 24) : particleCount} area={22} speed={0.18} />
      <CampusModel3D
        onBuildingClick={onBuildingClick}
        selectedBuildingId={selectedBuildingId}
        buildingData={buildings}
        isSimulationMode={isSimulationMode}
        overlayMode={overlayMode}
        sceneTheme={sceneTheme}
        simulationImprovements={simulationImprovements}
      />
    </CanvasContainer>
  );
}
