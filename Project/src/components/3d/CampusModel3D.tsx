import React, { Suspense, useRef, useState, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text, Html } from '@react-three/drei';
import * as THREE from 'three';
import { Building } from '../../types';

interface CampusModel3DProps {
  onBuildingClick?: (id: number) => void;
  selectedBuildingId?: number | null;
  buildingData?: Building[];
  isSimulationMode?: boolean;
  simulationImprovements?: {
    electricity_reduction?: number;
    transport_reduction?: number;
    waste_reduction?: number;
    solar_increase?: number;
    greening_factor?: number;
  };
  miniature?: boolean;
  overlayMode?: 'default' | 'emissions' | 'energy' | 'score' | 'stale';
  sceneTheme?: 'emerald' | 'cartographic' | 'cyber';
}

export type ArchitecturalFeature =
  | 'west-ramp'
  | 'east-stairs'
  | 'crest-gate'
  | 'spine-west'
  | 'spine-east'
  | 'annex';

export interface BuildingSpec {
  id: number;
  name: string;
  type: string;
  pos: [number, number, number];
  size: [number, number, number];
  floors: number;
  hasSolar: boolean;
  baseColor: string;
  roofColor: string;
  louverFace?: 'front' | 'both' | 'sides';
  feature?: ArchitecturalFeature;
  rotY?: number;
}

// ── FAITHFUL REAL-CAMPUS ARCHITECTURAL COMPLEX ───────────────────
// Recreates the actual continuous U-shaped university complex:
// 1. Wide seamless Center-North Spine (Engineering Block + Research Lab: x -6.2 -> +6.2 at z -5.0)
// 2. Left West Wing (Science Building: x -7.4, z -1.5, plus exterior diagonal ramp ascending courtyard wall)
// 3. Right East Atrium & Grand Granite Stairs (Library: x +7.4, z -1.4, angled overhang + steps + glass lobby)
// 4. Front-Right Crested Entrance Portal (Administration: x +8.4, z +5.2, gold emblem + black louvered bay)
// 5. Peripheral campus wings tucked cleanly to far sides/rear so the central landscaped courtyard stays wide open!
export const BUILDING_SPECS: BuildingSpec[] = [
  {
    id: 2,
    name: 'Engineering Block',
    type: 'academic',
    pos: [-3.1, 0, -5.0],
    size: [6.2, 3.2, 2.7],
    floors: 4,
    hasSolar: true,
    baseColor: '#eceae4',
    roofColor: '#6d2c28',
    louverFace: 'both',
    feature: 'spine-west',
  },
  {
    id: 9,
    name: 'Research Lab',
    type: 'laboratory',
    pos: [3.1, 0, -5.0],
    size: [6.2, 3.2, 2.7],
    floors: 4,
    hasSolar: true,
    baseColor: '#eceae4',
    roofColor: '#6d2c28',
    louverFace: 'both',
    feature: 'spine-east',
  },
  {
    id: 1,
    name: 'Science Building',
    type: 'laboratory',
    pos: [-7.4, 0, -1.5],
    size: [2.6, 3.2, 6.2],
    floors: 4,
    hasSolar: true,
    baseColor: '#eceae4',
    roofColor: '#6d2c28',
    louverFace: 'sides',
    feature: 'west-ramp',
  },
  {
    id: 3,
    name: 'Library',
    type: 'academic',
    pos: [7.4, 0, -1.4],
    size: [2.6, 3.2, 6.4],
    floors: 4,
    hasSolar: true,
    baseColor: '#eceae4',
    roofColor: '#6d2c28',
    louverFace: 'sides',
    feature: 'east-stairs',
  },
  {
    id: 5,
    name: 'Administration',
    type: 'administrative',
    pos: [8.4, 0, 5.2],
    size: [3.2, 3.0, 2.5],
    floors: 4,
    hasSolar: false,
    baseColor: '#c5c8cc',
    roofColor: '#6d2c28',
    louverFace: 'both',
    feature: 'crest-gate',
  },
  {
    id: 4,
    name: 'Student Center',
    type: 'recreational',
    pos: [-10.2, 0, 0.2],
    size: [3.0, 2.7, 3.8],
    floors: 3,
    hasSolar: true,
    baseColor: '#d0d3d6',
    roofColor: '#6d2c28',
    louverFace: 'sides',
    feature: 'annex',
  },
  {
    id: 8,
    name: 'Cafeteria',
    type: 'dining',
    pos: [-7.4, 0, 3.3],
    size: [2.5, 2.0, 3.4],
    floors: 2,
    hasSolar: false,
    baseColor: '#eceae4',
    roofColor: '#6d2c28',
    louverFace: 'sides',
    feature: 'annex',
  },
  {
    id: 6,
    name: 'Sports Complex',
    type: 'recreational',
    pos: [-13.2, 0, 4.5],
    size: [3.6, 1.9, 4.4],
    floors: 2,
    hasSolar: true,
    baseColor: '#e4e1d9',
    roofColor: '#4a5568',
    louverFace: 'both',
    feature: 'annex',
  },
  {
    id: 7,
    name: 'Dormitory A',
    type: 'residential',
    pos: [-12.6, 0, -5.6],
    size: [3.2, 3.4, 3.2],
    floors: 5,
    hasSolar: true,
    baseColor: '#eceae4',
    roofColor: '#6d2c28',
    louverFace: 'both',
    feature: 'annex',
  },
  {
    id: 10,
    name: 'Auditorium',
    type: 'academic',
    pos: [12.2, 0, -4.4],
    size: [3.4, 2.6, 3.8],
    floors: 3,
    hasSolar: false,
    baseColor: '#e4e1d9',
    roofColor: '#6d2c28',
    louverFace: 'both',
    feature: 'annex',
  },
];

function ArchitecturalWing({
  spec,
  isSelected,
  onClick,
  liveData,
  isSimulationMode,
  electricityReduction = 0,
  solarIncrease = 0,
  overlayMode = 'default',
  prefersReducedMotion = false,
  sceneTheme = 'emerald',
}: {
  spec: BuildingSpec;
  isSelected: boolean;
  onClick: () => void;
  liveData?: Building;
  isSimulationMode?: boolean;
  electricityReduction?: number;
  solarIncrease?: number;
  overlayMode?: 'default' | 'emissions' | 'energy' | 'score' | 'stale';
  prefersReducedMotion?: boolean;
  sceneTheme?: 'emerald' | 'cartographic' | 'cyber';
}) {
  const [hovered, setHovered] = useState(false);
  const meshRef = useRef<THREE.Group>(null);
  const haloRef = useRef<THREE.Mesh>(null);
  const [w, h, d] = spec.size;

  const edgesGeo = useMemo(() => {
    const box = new THREE.BoxGeometry(w + 0.08, h + 0.08, d + 0.08);
    const edges = new THREE.EdgesGeometry(box);
    box.dispose();
    return edges;
  }, [w, h, d]);

  const score = Number(liveData?.sustainability_score ?? 70);
  const isHighPerformer = score >= 75;
  const hasTelemetry = liveData?.latest_electricity !== null && liveData?.latest_electricity !== undefined;
  const elec = hasTelemetry ? Number(liveData!.latest_electricity) : 0;
  const simulatedActive = Boolean(isSimulationMode && electricityReduction > 0);
  const simulatedStrong = electricityReduction >= 15;

  useFrame(({ clock }, delta) => {
    if (meshRef.current) {
      const targetY = isSelected ? 0.16 : hovered ? 0.08 : 0;
      if (prefersReducedMotion) {
        meshRef.current.position.y = targetY;
      } else {
        meshRef.current.position.y = THREE.MathUtils.damp(meshRef.current.position.y, targetY, 8, delta);
      }
    }
    if (haloRef.current && !prefersReducedMotion) {
      const t = clock.getElapsedTime();
      const pulse = 1 + Math.sin(t * 2.6 + spec.id) * 0.035;
      haloRef.current.scale.set(pulse, pulse, 1);
    }
  });

  const isOverlayActive = overlayMode !== 'default';
  let creamColor = spec.baseColor;
  let slatColor = '#3f464f';
  let crownColor = spec.roofColor;
  let tintEmissive = '#000000';
  let tintIntensity = 0;

  if (overlayMode === 'emissions') {
    if (!hasTelemetry) {
      creamColor = '#475569';
      slatColor = '#334155';
      crownColor = '#1e293b';
    } else if (elec > 13000) {
      creamColor = '#f87171';
      slatColor = '#991b1b';
      crownColor = '#dc2626';
      tintEmissive = '#dc2626';
      tintIntensity = 0.35;
    } else if (elec > 9000) {
      creamColor = '#fbbf24';
      slatColor = '#92400e';
      crownColor = '#d97706';
      tintEmissive = '#d97706';
      tintIntensity = 0.28;
    } else {
      creamColor = '#34d399';
      slatColor = '#065f46';
      crownColor = '#059669';
      tintEmissive = '#10b981';
      tintIntensity = 0.28;
    }
  } else if (overlayMode === 'energy') {
    if (!hasTelemetry) {
      creamColor = '#475569';
      slatColor = '#334155';
    } else if (elec > 10000) {
      creamColor = '#38bdf8';
      slatColor = '#075985';
      crownColor = '#0284c7';
      tintEmissive = '#0ea5e9';
      tintIntensity = 0.3;
    } else if (elec > 6500) {
      creamColor = '#2dd4bf';
      slatColor = '#115e59';
      crownColor = '#0d9488';
      tintEmissive = '#14b8a6';
      tintIntensity = 0.25;
    } else {
      creamColor = '#34d399';
      slatColor = '#065f46';
      crownColor = '#059669';
      tintEmissive = '#10b981';
      tintIntensity = 0.25;
    }
  } else if (overlayMode === 'score') {
    if (score >= 75) {
      creamColor = '#6ee7b7';
      slatColor = '#065f46';
      crownColor = '#059669';
    } else if (score >= 68) {
      creamColor = '#7dd3fc';
      slatColor = '#075985';
      crownColor = '#0284c7';
    } else {
      creamColor = '#fcd34d';
      slatColor = '#92400e';
      crownColor = '#d97706';
    }
  } else if (overlayMode === 'stale') {
    creamColor = hasTelemetry ? '#64748b' : '#fb7185';
    slatColor = hasTelemetry ? '#334155' : '#9f1239';
    crownColor = hasTelemetry ? '#1e293b' : '#e11d48';
  } else if (isSelected) {
    tintEmissive = '#10b981';
    tintIntensity = 0.18;
  } else if (hovered) {
    tintEmissive = '#34d399';
    tintIntensity = 0.12;
  } else if (simulatedStrong) {
    tintEmissive = '#10b981';
    tintIntensity = 0.16;
  }

  // Real photo proportions:
  // ~42% cream lower open corridor levels (Ground + 1st floor)
  // ~40% dark slate vertical brise-soleil louvers (3rd + 4th floors)
  // ~18% tall deep terracotta/burgundy top louvered parapet crown!
  const lowerH = h * 0.42;
  const upperH = h * 0.40;
  const crownH = h * 0.18;

  const isCrestGate = spec.feature === 'crest-gate';
  const showSolarOnRoof =
    isSimulationMode && (solarIncrease > 0 || electricityReduction >= 10);
  const solarEmissiveIntensity = simulatedActive ? 0.65 + Math.min(0.6, electricityReduction / 100) : 0.28;

  const finCountX = Math.max(6, Math.min(12, Math.round(w * 2.0)));
  const finCountZ = Math.max(6, Math.min(12, Math.round(d * 2.0)));
  const isMainSpine = spec.feature === 'spine-west' || spec.feature === 'spine-east';

  return (
    <group
      ref={meshRef}
      position={[spec.pos[0], 0, spec.pos[2]]}
      rotation={[0, spec.rotY || 0, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
    >
      {/* Plinth Concrete Curb */}
      <mesh position={[0, 0.03, 0]} receiveShadow>
        <boxGeometry args={[w * 1.02, 0.06, d * 1.02]} />
        <meshStandardMaterial color="#b4aea2" roughness={0.9} />
      </mesh>

      {isCrestGate ? (
        /* ── IMAGE 2 CRESTED APPROACH BLOCK & ENTRANCE GATE ──────────── */
        <group>
          <mesh position={[0, h / 2 + 0.05, 0]} castShadow receiveShadow>
            <boxGeometry args={[w, h, d]} />
            <meshStandardMaterial
              color={isOverlayActive ? creamColor : '#c6c9cd'}
              emissive={tintEmissive}
              emissiveIntensity={tintIntensity}
              roughness={0.55}
            />
          </mesh>

          {/* Maroon Header Accent Band */}
          <mesh position={[0.15, h - crownH * 0.35, -d / 2 - 0.015]} castShadow>
            <boxGeometry args={[w * 0.8, crownH * 0.9, 0.06]} />
            <meshStandardMaterial color={crownColor} roughness={0.6} />
          </mesh>
          <mesh position={[0.15, h - crownH * 0.35, d / 2 + 0.015]} castShadow>
            <boxGeometry args={[w * 0.8, crownH * 0.9, 0.06]} />
            <meshStandardMaterial color={crownColor} roughness={0.6} />
          </mesh>

          {/* Faces courtyard (-z) AND street (+z) with signature white 3-tier bay + gold crest + black louver box */}
          {[-1, 1].map((dir) => (
            <group key={dir}>
              {/* Vertical White Window Stack Column */}
              <mesh position={[-w * 0.16, h * 0.42, dir * (d / 2 + 0.02)]}>
                <boxGeometry args={[w * 0.32, h * 0.65, 0.05]} />
                <meshStandardMaterial color="#f5f4f0" roughness={0.4} />
              </mesh>
              {[0.24, 0.44, 0.64].map((yf, idx) => (
                <mesh
                  key={idx}
                  position={[-w * 0.16, h * yf, dir * (d / 2 + 0.05)]}
                  rotation={[0, dir === -1 ? Math.PI : 0, 0]}
                >
                  <planeGeometry args={[w * 0.25, h * 0.13]} />
                  <meshStandardMaterial color="#1f2937" roughness={0.15} metalness={0.6} />
                </mesh>
              ))}

              {/* Circular Gold Institutional Emblem Medallion */}
              <mesh position={[-w * 0.16, h * 0.84, dir * (d / 2 + 0.05)]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.18, 0.18, 0.04, 18]} />
                <meshStandardMaterial color="#d4af37" emissive="#b45309" emissiveIntensity={0.22} metalness={0.85} roughness={0.25} />
              </mesh>

              {/* Protruding Charcoal Vertical Louver Bay Box */}
              <mesh position={[w * 0.22, h * 0.62, dir * (d / 2 + 0.12)]} castShadow>
                <boxGeometry args={[w * 0.42, h * 0.38, 0.24]} />
                <meshStandardMaterial color="#f5f4f0" roughness={0.45} />
              </mesh>
              <mesh position={[w * 0.22, h * 0.62, dir * (d / 2 + 0.16)]}>
                <boxGeometry args={[w * 0.37, h * 0.32, 0.2]} />
                <meshStandardMaterial color="#1d2229" roughness={0.65} />
              </mesh>
            </group>
          ))}

          {/* Security Wall & Gate */}
          <mesh position={[-w * 0.72, 0.55, 0]} castShadow>
            <boxGeometry args={[w * 0.65, 1.0, 0.18]} />
            <meshStandardMaterial color="#d1d5db" roughness={0.8} />
          </mesh>
          <mesh position={[-w * 0.72, 0.42, 0.1]}>
            <boxGeometry args={[w * 0.48, 0.75, 0.05]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.7} roughness={0.3} />
          </mesh>
        </group>
      ) : (
        /* ── MAIN U-SHAPE COMPLEX & ARCHITECTURAL WINGS ──────────────── */
        <group>
          {/* 1. Lower Cream Open Corridor Core (Images 1, 3, 4) */}
          <mesh position={[0, lowerH / 2 + 0.05, 0]} castShadow receiveShadow>
            <boxGeometry args={[w * 0.9, lowerH, d * 0.9]} />
            <meshStandardMaterial
              color={isOverlayActive ? slatColor : '#dfdcd4'}
              emissive={tintEmissive}
              emissiveIntensity={tintIntensity * 0.5}
              roughness={0.6}
            />
          </mesh>

          {/* Horizontal Concrete Balcony Gallery Slabs + Stainless Railings */}
          {[0.05, lowerH * 0.52 + 0.05, lowerH + 0.05].map((slabY, idx) => (
            <group key={idx} position={[0, slabY, 0]}>
              <mesh castShadow receiveShadow>
                <boxGeometry args={[w, 0.08, d]} />
                <meshStandardMaterial
                  color={creamColor}
                  emissive={tintEmissive}
                  emissiveIntensity={tintIntensity}
                  roughness={0.45}
                />
              </mesh>
              {idx < 2 && (
                <>
                  <mesh position={[0, 0.22, d / 2 - 0.03]}>
                    <boxGeometry args={[w * 0.98, 0.03, 0.025]} />
                    <meshStandardMaterial color="#64748b" metalness={0.75} roughness={0.25} />
                  </mesh>
                  <mesh position={[0, 0.22, -d / 2 + 0.03]}>
                    <boxGeometry args={[w * 0.98, 0.03, 0.025]} />
                    <meshStandardMaterial color="#64748b" metalness={0.75} roughness={0.25} />
                  </mesh>
                  <mesh position={[w / 2 - 0.03, 0.22, 0]}>
                    <boxGeometry args={[0.025, 0.03, d * 0.98]} />
                    <meshStandardMaterial color="#64748b" metalness={0.75} roughness={0.25} />
                  </mesh>
                  <mesh position={[-w / 2 + 0.03, 0.22, 0]}>
                    <boxGeometry args={[0.025, 0.03, d * 0.98]} />
                    <meshStandardMaterial color="#64748b" metalness={0.75} roughness={0.25} />
                  </mesh>
                </>
              )}
            </group>
          ))}

          {/* Even Classroom Door / Window Portals Along Ground & 1st Floors */}
          {[0.26, 0.74].map((fRatio, fIdx) =>
            Array.from({ length: Math.max(3, Math.round(w * 0.95)) }).map((_, dIdx, arr) => {
              const offsetX = -w * 0.36 + (dIdx / Math.max(1, arr.length - 1)) * (w * 0.72);
              return (
                <mesh
                  key={`${fIdx}-${dIdx}`}
                  position={[offsetX, lowerH * fRatio + 0.05, d * 0.45 + 0.01]}
                >
                  <planeGeometry args={[0.24, lowerH * 0.3]} />
                  <meshStandardMaterial color="#181d23" roughness={0.3} />
                </mesh>
              );
            })
          )}

          {/* 2. Upper Dark Recessed Louver Levels (3rd & 4th Floors) */}
          <mesh position={[0, lowerH + upperH / 2 + 0.05, 0]} castShadow receiveShadow>
            <boxGeometry args={[w * 0.92, upperH, d * 0.92]} />
            <meshStandardMaterial
              color={isOverlayActive ? creamColor : '#1c2128'}
              emissive={tintEmissive}
              emissiveIntensity={tintIntensity * 0.6}
              roughness={0.7}
            />
          </mesh>

          {/* Thin Cream Horizontal Slab Between 3rd & 4th Floors */}
          <mesh position={[0, lowerH + upperH * 0.5 + 0.05, 0]}>
            <boxGeometry args={[w * 1.0, 0.07, d * 1.0]} />
            <meshStandardMaterial color={creamColor} roughness={0.45} />
          </mesh>

          {/* Rhythmic Charcoal Vertical Brise-Soleil Fin Array */}
          {(spec.louverFace === 'both' || isMainSpine) &&
            Array.from({ length: finCountX }).map((_, i) => {
              const x = -w * 0.46 + (i / Math.max(1, finCountX - 1)) * (w * 0.92);
              return (
                <React.Fragment key={`fx-${i}`}>
                  <mesh position={[x, lowerH + upperH / 2 + 0.05, d / 2 - 0.02]}>
                    <boxGeometry args={[0.07, upperH, 0.14]} />
                    <meshStandardMaterial color={slatColor} roughness={0.65} metalness={0.18} />
                  </mesh>
                  <mesh position={[x, lowerH + upperH / 2 + 0.05, -d / 2 + 0.02]}>
                    <boxGeometry args={[0.07, upperH, 0.14]} />
                    <meshStandardMaterial color={slatColor} roughness={0.65} metalness={0.18} />
                  </mesh>
                </React.Fragment>
              );
            })}

          {(spec.louverFace === 'sides' || spec.louverFace === 'both') &&
            Array.from({ length: finCountZ }).map((_, i) => {
              const z = -d * 0.46 + (i / Math.max(1, finCountZ - 1)) * (d * 0.92);
              return (
                <React.Fragment key={`fz-${i}`}>
                  <mesh position={[w / 2 - 0.02, lowerH + upperH / 2 + 0.05, z]}>
                    <boxGeometry args={[0.14, upperH, 0.07]} />
                    <meshStandardMaterial color={slatColor} roughness={0.65} metalness={0.18} />
                  </mesh>
                  <mesh position={[-w / 2 + 0.02, lowerH + upperH / 2 + 0.05, z]}>
                    <boxGeometry args={[0.14, upperH, 0.07]} />
                    <meshStandardMaterial color={slatColor} roughness={0.65} metalness={0.18} />
                  </mesh>
                </React.Fragment>
              );
            })}

          {/* 3. Tall Deep Terracotta-Maroon Roof Parapet Crown (Signature Image 1, 3, 4 Crown) */}
          <mesh position={[0, lowerH + upperH + crownH / 2 + 0.05, 0]} castShadow receiveShadow>
            <boxGeometry args={[w * 1.01, crownH, d * 1.01]} />
            <meshStandardMaterial
              color={crownColor}
              emissive={tintEmissive}
              emissiveIntensity={tintIntensity * 0.45}
              roughness={0.68}
              metalness={0.1}
            />
          </mesh>

          {/* Thin Pale Roof Cornice Edge + Flat Concrete Terrace Roof */}
          <mesh position={[0, lowerH + upperH + crownH + 0.06, 0]}>
            <boxGeometry args={[w * 1.03, 0.05, d * 1.03]} />
            <meshStandardMaterial color="#e5e0d5" roughness={0.5} />
          </mesh>
          <mesh position={[0, lowerH + upperH + crownH + 0.04, 0]}>
            <boxGeometry args={[w * 0.96, 0.04, d * 0.96]} />
            <meshStandardMaterial color="#d2cdc2" roughness={0.75} />
          </mesh>

          {/* ── IMAGE 1 & 3 LEFT WING DIAGONAL EXTERIOR CONCRETE RAMP ── */}
          {spec.feature === 'west-ramp' && (
            <group position={[w / 2 + 0.46, 0.56, 0.5]}>
              <mesh rotation={[-0.25, 0, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.85, 0.18, 4.4]} />
                <meshStandardMaterial color="#f2efe8" roughness={0.5} />
              </mesh>
              <mesh position={[0.4, 0.22, 0]} rotation={[-0.25, 0, 0]}>
                <boxGeometry args={[0.04, 0.26, 4.4]} />
                <meshStandardMaterial color="#94a3b8" metalness={0.7} roughness={0.3} />
              </mesh>
            </group>
          )}

          {/* ── IMAGE 1 RIGHT ATRIUM VESTIBULE, ANGLED OVERHANG & GRANITE STAIRS ── */}
          {spec.feature === 'east-stairs' && (
            <group position={[-w / 2 - 0.1, 0.05, d / 2 - 1.15]}>
              {/* Dark Tinted Glass Entrance Vestibule */}
              <mesh position={[0.45, 0.65, 0.1]} castShadow>
                <boxGeometry args={[1.05, 1.2, 1.6]} />
                <meshStandardMaterial color="#122728" roughness={0.15} metalness={0.85} />
              </mesh>
              {/* Overhanging White Entrance Canopy Fascia */}
              <mesh position={[0.2, 1.32, 0.1]} castShadow>
                <boxGeometry args={[1.6, 0.14, 1.85]} />
                <meshStandardMaterial color="#f4f1ea" roughness={0.4} />
              </mesh>
              {/* Wide Dark Granite Steps Descending into Courtyard */}
              {[0, 1, 2, 3, 4, 5].map((step) => (
                <mesh
                  key={step}
                  position={[-0.24 * step - 0.15, 0.06 * (6 - step), 0.1]}
                  receiveShadow
                >
                  <boxGeometry args={[0.28, 0.09, 1.65]} />
                  <meshStandardMaterial color="#2c3137" roughness={0.7} metalness={0.2} />
                </mesh>
              ))}
            </group>
          )}
        </group>
      )}

      {/* Selection Wireframe Outline */}
      {isSelected && (
        <lineSegments position={[0, h / 2 + 0.05, 0]} geometry={edgesGeo}>
          <lineBasicMaterial color="#10b981" />
        </lineSegments>
      )}

      {/* Ground Decarbonization Halo */}
      {(isSelected || simulatedActive) && (
        <mesh ref={haloRef} position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[Math.max(w, d) * 0.56, Math.max(w, d) * 0.65, 32]} />
          <meshBasicMaterial
            color={simulatedActive ? '#10b981' : '#34d399'}
            transparent
            opacity={isSelected ? 0.72 : Math.min(0.55, 0.18 + electricityReduction / 120)}
          />
        </mesh>
      )}

      {/* Solar PV Arrays (activated smoothly in simulation / overlay) */}
      {showSolarOnRoof && (
        <group position={[0, h + 0.14, 0]}>
          {[-w * 0.24, 0, w * 0.24].map((xOffset, idx) => (
            <mesh key={idx} position={[xOffset, 0, 0]} rotation={[-Math.PI / 9, 0, 0]}>
              <boxGeometry args={[w * 0.2, 0.04, d * 0.42]} />
              <meshStandardMaterial
                color={simulatedActive ? '#0284c7' : '#172554'}
                emissive={simulatedActive ? '#38bdf8' : '#1d4ed8'}
                emissiveIntensity={solarEmissiveIntensity}
                metalness={0.88}
                roughness={0.14}
              />
            </mesh>
          ))}
        </group>
      )}

      {/* Hover / Selected Floating HTML Pill */}
      {(hovered || isSelected) && (
        <Html position={[0, h + 1.05, 0]} center distanceFactor={16}>
          <div className="pointer-events-none px-3 py-1.5 rounded-lg bg-slate-950/95 border border-emerald-500/45 text-emerald-300 text-xs shadow-xl backdrop-blur-md whitespace-nowrap flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${isHighPerformer ? 'bg-emerald-400' : 'bg-amber-400'}`} />
            <span className="font-semibold text-slate-100">{liveData?.name || spec.name}</span>
            <span className="text-emerald-400 font-mono text-[10px]">{score}/100</span>
            <span className="text-slate-400 font-mono text-[10px] border-l border-slate-700 pl-1.5">
              {hasTelemetry ? `${elec.toLocaleString()} kWh` : 'Meter Pending'}
            </span>
            {simulatedActive && (
              <span className="text-teal-300 font-mono text-[10px] bg-emerald-500/20 px-1.5 rounded">
                -{electricityReduction}% Sim
              </span>
            )}
          </div>
        </Html>
      )}

      {/* Subtle Label */}
      <Suspense fallback={null}>
        <Text
          position={[0, 0.055, d / 2 + 0.48]}
          rotation={[-Math.PI / 2, 0, 0]}
          fontSize={0.25}
          color={
            isSelected
              ? '#059669'
              : sceneTheme === 'cartographic'
              ? '#334155'
              : '#94a3b8'
          }
          anchorX="center"
          anchorY="middle"
        >
          {liveData?.name || spec.name}
        </Text>
      </Suspense>
    </group>
  );
}

// Tropical Feather Palms matching Image 3 Left Side
function PalmTree({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.85, 0]} rotation={[0.04, 0, 0.03]} castShadow>
        <cylinderGeometry args={[0.06, 0.11, 1.7, 8]} />
        <meshStandardMaterial color="#6e533e" roughness={0.9} />
      </mesh>
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const angle = (i * Math.PI) / 3;
        return (
          <group key={i} position={[0, 1.65, 0]} rotation={[0, angle, 0]}>
            <mesh position={[0.42, -0.04, 0]} rotation={[0, 0, -0.35]}>
              <boxGeometry args={[0.85, 0.035, 0.2]} />
              <meshStandardMaterial color="#2f7a44" roughness={0.75} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

// Young Slender Sapling in Planter Bed (Image 4)
function CourtyardSapling({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.55, 0]}>
        <cylinderGeometry args={[0.035, 0.055, 1.1, 7]} />
        <meshStandardMaterial color="#5c4636" roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.25, 0]} castShadow>
        <dodecahedronGeometry args={[0.4, 0]} />
        <meshStandardMaterial color="#428e48" roughness={0.8} />
      </mesh>
    </group>
  );
}

// Parked Campus Cars & Two-Wheelers along Plaza Apron (Images 1 & 3)
function ParkedCar({
  position,
  color,
  isEVMode = false,
}: {
  position: [number, number, number];
  color: string;
  isEVMode?: boolean;
}) {
  return (
    <group position={position}>
      <mesh position={[0, 0.13, 0]} castShadow>
        <boxGeometry args={[0.48, 0.17, 0.88]} />
        <meshStandardMaterial color={color} metalness={0.55} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0.26, -0.04]}>
        <boxGeometry args={[0.4, 0.13, 0.46]} />
        <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.15} />
      </mesh>
      {isEVMode && (
        <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.4, 0.47, 16]} />
          <meshBasicMaterial color="#22d3ee" transparent opacity={0.85} />
        </mesh>
      )}
    </group>
  );
}

function ParkedScooter({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.14, 0]} castShadow>
        <boxGeometry args={[0.14, 0.22, 0.42]} />
        <meshStandardMaterial color="#27272a" roughness={0.5} metalness={0.6} />
      </mesh>
    </group>
  );
}

// Tiered Dark-Walled Courtyard Planters with Lush Green Cover (Image 4 Center)
function CourtyardPlantedBeds({ greening = 1 }: { greening?: number }) {
  return (
    <group position={[-0.2, 0, 0.4]}>
      {/* Main Long Geometric Stepped Planter Bed 1 */}
      <group position={[0, 0, -0.5]} rotation={[0, 0.04, 0]}>
        <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
          <boxGeometry args={[6.4, 0.28, 1.35]} />
          <meshStandardMaterial color="#23272c" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.29, 0]}>
          <boxGeometry args={[6.15, 0.03, 1.12]} />
          <meshStandardMaterial color="#5c4230" roughness={0.95} />
        </mesh>
        <mesh position={[0, 0.34, 0]}>
          <boxGeometry args={[5.95, 0.12 * greening, 0.95]} />
          <meshStandardMaterial color="#468b38" roughness={0.85} />
        </mesh>
        <CourtyardSapling position={[-2.4, 0.28, 0.15]} scale={0.95 * greening} />
        <CourtyardSapling position={[2.2, 0.28, -0.1]} scale={0.95 * greening} />
      </group>

      {/* Foreground Stepped Angular Planter Bed 2 (Closest in Image 4) */}
      <group position={[0.4, 0, 1.8]} rotation={[0, -0.05, 0]}>
        <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
          <boxGeometry args={[5.8, 0.28, 1.3]} />
          <meshStandardMaterial color="#23272c" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.29, 0]}>
          <boxGeometry args={[5.55, 0.03, 1.06]} />
          <meshStandardMaterial color="#5c4230" roughness={0.95} />
        </mesh>
        <mesh position={[0, 0.34, 0]}>
          <boxGeometry args={[5.35, 0.12 * greening, 0.88]} />
          <meshStandardMaterial color="#4f963d" roughness={0.85} />
        </mesh>
        <CourtyardSapling position={[-1.9, 0.28, 0]} scale={0.9 * greening} />
        <CourtyardSapling position={[1.9, 0.28, 0.1]} scale={0.9 * greening} />
      </group>
    </group>
  );
}

// Wind Turbine placed neatly at far perimeter edge
function WindTurbine({
  position,
  scale = 1,
  speedBoost = 1,
  prefersReducedMotion = false,
}: {
  position: [number, number, number];
  scale?: number;
  speedBoost?: number;
  prefersReducedMotion?: boolean;
}) {
  const bladesRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (bladesRef.current && !prefersReducedMotion) {
      bladesRef.current.rotation.z += 1.6 * speedBoost * Math.min(delta, 0.1);
    }
  });

  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 2.5, 0]}>
        <cylinderGeometry args={[0.07, 0.15, 5, 10]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.6} roughness={0.3} />
      </mesh>
      <mesh position={[0, 5, 0]}>
        <boxGeometry args={[0.38, 0.32, 0.55]} />
        <meshStandardMaterial color="#94a3b8" />
      </mesh>
      <group ref={bladesRef} position={[0, 5, 0.32]}>
        {[0, (2 * Math.PI) / 3, (4 * Math.PI) / 3].map((angle, idx) => (
          <group key={idx} rotation={[0, 0, angle]}>
            <mesh position={[0, 1.15, 0]}>
              <boxGeometry args={[0.09, 2.2, 0.03]} />
              <meshStandardMaterial color="#f8fafc" />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

function RoadNetwork({
  transportReduction = 0,
  sceneTheme = 'emerald',
}: {
  transportReduction?: number;
  sceneTheme?: 'emerald' | 'cartographic' | 'cyber';
}) {
  const cleanTransit = transportReduction >= 15;
  const roadColor =
    sceneTheme === 'cartographic' ? '#9b9589' : sceneTheme === 'cyber' ? '#1e1b4b' : '#26303d';
  const plazaColor =
    sceneTheme === 'cartographic' ? '#dfd8c7' : sceneTheme === 'cyber' ? '#151238' : '#2d3741';
  const stripColor = cleanTransit
    ? '#22d3ee'
    : sceneTheme === 'cartographic'
    ? '#c7bea9'
    : sceneTheme === 'cyber'
    ? '#06b6d4'
    : '#10b981';

  return (
    <group position={[0, 0.01, 0]}>
      {/* Sweeping Warm Sandstone Open Courtyard Quad (Images 1, 3, 4) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -0.5]} receiveShadow>
        <planeGeometry args={[12.8, 8.8]} />
        <meshStandardMaterial color={plazaColor} roughness={0.88} />
      </mesh>

      {/* Main Exterior Approach Lane (Image 2 Driveway) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 4.8]} receiveShadow>
        <planeGeometry args={[28, 1.8]} />
        <meshStandardMaterial color={roadColor} roughness={0.9} />
      </mesh>

      {/* Perimeter Connector Roads */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, -7.9]} receiveShadow>
        <planeGeometry args={[28, 1.2]} />
        <meshStandardMaterial color={roadColor} roughness={0.9} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-9.2, 0.004, -1]} receiveShadow>
        <planeGeometry args={[1.2, 18]} />
        <meshStandardMaterial color={roadColor} roughness={0.9} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[9.8, 0.004, -1]} receiveShadow>
        <planeGeometry args={[1.2, 18]} />
        <meshStandardMaterial color={roadColor} roughness={0.9} />
      </mesh>

      {/* Eco-Transit Median Strip */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 4.8]}>
        <planeGeometry args={[26, 0.09]} />
        <meshStandardMaterial
          color={stripColor}
          emissive={stripColor}
          emissiveIntensity={cleanTransit ? 1.15 : 0.3}
        />
      </mesh>
    </group>
  );
}

export default function CampusModel3D({
  onBuildingClick,
  selectedBuildingId,
  buildingData = [],
  isSimulationMode = false,
  simulationImprovements = {},
  miniature = false,
  overlayMode = 'default',
  sceneTheme = 'emerald',
}: CampusModel3DProps) {
  const prefersReducedMotion = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  const dataMap = useMemo(() => {
    const map = new Map<number, Building>();
    buildingData.forEach((b) => map.set(b.id, b));
    return map;
  }, [buildingData]);

  const palms = useMemo(
    () =>
      [
        [-5.2, 0, 2.2],
        [-5.4, 0, 0.4],
        [-5.3, 0, -1.6],
        [4.8, 0, 3.6],
        [10.2, 0, 4.2],
      ] as [number, number, number][],
    []
  );

  const elecRed = simulationImprovements.electricity_reduction || 0;
  const transRed = simulationImprovements.transport_reduction || 0;
  const solarInc = simulationImprovements.solar_increase || 0;
  const greening = simulationImprovements.greening_factor || 1.0;

  const groundColor =
    sceneTheme === 'cartographic' ? '#cfc9b8' : sceneTheme === 'cyber' ? '#09051d' : '#0b1c1f';
  const gridMainColor =
    sceneTheme === 'cartographic' ? '#a6b19f' : sceneTheme === 'cyber' ? '#22d3ee' : '#059669';
  const gridSubColor =
    sceneTheme === 'cartographic' ? '#bec2b3' : sceneTheme === 'cyber' ? '#312e81' : '#064e3b';

  return (
    <group scale={miniature ? 0.43 : 1}>
      {/* Campus Ground Base */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]} receiveShadow>
        <planeGeometry args={[36, 28]} />
        <meshStandardMaterial color={groundColor} roughness={0.92} metalness={0.05} />
      </mesh>

      {/* Architectural Coordinate Grid */}
      <gridHelper args={[32, 32, gridMainColor, gridSubColor]} position={[0, 0.002, 0]} />

      {/* Open Sandstone Plaza & Roads */}
      <RoadNetwork transportReduction={isSimulationMode ? transRed : 0} sceneTheme={sceneTheme} />

      {/* Iconic Central Stepped Courtyard Landscaping Beds (Image 4) */}
      <CourtyardPlantedBeds greening={greening} />

      {/* Parked Campus Cars & Scooters along North Corridor Apron (Images 1 & 3) */}
      <group>
        <ParkedCar position={[-2.2, 0.02, -3.0]} color="#f8fafc" isEVMode={isSimulationMode && transRed > 0} />
        <ParkedCar position={[-0.6, 0.02, -3.0]} color="#4b5563" isEVMode={isSimulationMode && transRed > 0} />
        <ParkedCar position={[0.4, 0.02, -3.0]} color="#f1f5f9" isEVMode={isSimulationMode && transRed > 0} />
        <ParkedCar position={[1.4, 0.02, -3.0]} color="#dc2626" isEVMode={isSimulationMode && transRed > 0} />
        <ParkedCar position={[2.3, 0.02, -3.0]} color="#d1d5db" isEVMode={isSimulationMode && transRed > 0} />
        <ParkedCar position={[3.2, 0.02, -3.0]} color="#1f2937" isEVMode={isSimulationMode && transRed > 0} />
        {/* Two-Wheelers right next to East Stairs (Image 1) */}
        <ParkedScooter position={[4.1, 0.02, -3.0]} />
        <ParkedScooter position={[4.4, 0.02, -3.0]} />
        <ParkedScooter position={[4.7, 0.02, -3.0]} />
        <ParkedScooter position={[5.0, 0.02, -3.0]} />
      </group>

      {/* Left Edge Palm Promenade & Approach Foliage (Images 2 & 3) */}
      {palms.map((pos, idx) => (
        <PalmTree key={idx} position={pos} scale={(0.88 + (idx % 3) * 0.12) * greening} />
      ))}

      {/* U-Shaped Campus Architectural Complex + Campus Blocks */}
      {BUILDING_SPECS.map((spec) => (
        <ArchitecturalWing
          key={spec.id}
          spec={spec}
          isSelected={selectedBuildingId === spec.id}
          onClick={() => onBuildingClick?.(spec.id)}
          liveData={dataMap.get(spec.id)}
          isSimulationMode={isSimulationMode}
          overlayMode={overlayMode}
          sceneTheme={sceneTheme}
          electricityReduction={
            selectedBuildingId === spec.id || !selectedBuildingId ? elecRed : Math.round(elecRed * 0.7)
          }
          solarIncrease={solarInc}
          prefersReducedMotion={prefersReducedMotion}
        />
      ))}

      {/* Perimeter Renewable Wind Turbines (set cleanly back on outer horizon) */}
      <WindTurbine
        position={[-14.5, 0, -10.5]}
        scale={0.9}
        speedBoost={isSimulationMode && elecRed > 0 ? 1.45 : 1}
        prefersReducedMotion={prefersReducedMotion}
      />
      <WindTurbine
        position={[14.5, 0, -10.5]}
        scale={0.9}
        speedBoost={isSimulationMode && elecRed > 0 ? 1.45 : 1}
        prefersReducedMotion={prefersReducedMotion}
      />
    </group>
  );
}
