import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

// ── Atmosphere Shader (Fresnel rim glow) ────────────────────────
const atmosphereVertexShader = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vPosition;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    vPosition = (modelViewMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const atmosphereFragmentShader = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vPosition;

  void main() {
    float intensity = pow(1.0 - abs(dot(vNormal, vec3(0.0, 0.0, 1.0))), 2.1);
    vec3 emerald = vec3(0.063, 0.725, 0.506);
    gl_FragColor = vec4(emerald, intensity * 0.65);
  }
`;

// ── Procedural Eco-Continent & Grid Canvas Texture ──────────────
function createEarthDataTexture(): THREE.CanvasTexture {
  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Deep ocean gradient
  const ocean = ctx.createLinearGradient(0, 0, 0, height);
  ocean.addColorStop(0, '#04141d');
  ocean.addColorStop(0.5, '#071c2c');
  ocean.addColorStop(1, '#04121b');
  ctx.fillStyle = ocean;
  ctx.fillRect(0, 0, width, height);

  // Stylized landmass clusters (deterministic procedural continents)
  const continents: Array<[number, number, number, number, string]> = [
    [115, 86, 54, 34, 'rgba(16, 185, 129, 0.24)'],   // North America
    [146, 165, 32, 42, 'rgba(5, 150, 105, 0.26)'],   // South America
    [258, 78, 34, 24, 'rgba(52, 211, 153, 0.22)'],   // Europe
    [275, 134, 40, 44, 'rgba(16, 185, 129, 0.24)'],  // Africa
    [355, 88, 72, 42, 'rgba(16, 185, 129, 0.25)'],   // Asia
    [408, 178, 34, 22, 'rgba(52, 211, 153, 0.22)'],  // Oceania
  ];

  for (const [cx, cy, rx, ry, fill] of continents) {
    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, Math.max(rx, ry));
    grad.addColorStop(0, fill);
    grad.addColorStop(0.7, 'rgba(6, 95, 70, 0.16)');
    grad.addColorStop(1, 'rgba(6, 95, 70, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle lat/lon telemetry grid lines
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.12)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= width; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 0; y <= height; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Glowing regional eco-hub dots
  ctx.fillStyle = 'rgba(110, 231, 183, 0.85)';
  const hubs: Array<[number, number]> = [
    [118, 92], [255, 80], [358, 108], [285, 132], [148, 160], [412, 176],
  ];
  for (const [hx, hy] of hubs) {
    ctx.beginPath();
    ctx.arc(hx, hy, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

// ── Orbiting Data Points ────────────────────────────────────────
function OrbitingPoints({ count, radius }: { count: number; radius: number }) {
  const pointsRef = useRef<THREE.Points>(null);

  const { positions, speeds, offsets } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const spd = new Float32Array(count);
    const off = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = radius + (Math.random() - 0.5) * 0.28;

      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      pos[i * 3 + 2] = r * Math.cos(phi);

      spd[i] = 0.0003 + Math.random() * 0.001;
      off[i * 3] = (Math.random() - 0.5) * 0.1;
      off[i * 3 + 1] = (Math.random() - 0.5) * 0.1;
      off[i * 3 + 2] = (Math.random() - 0.5) * 0.1;
    }

    return { positions: pos, speeds: spd, offsets: off };
  }, [count, radius]);

  useFrame((_state, delta) => {
    if (!pointsRef.current) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const posArray = pointsRef.current.geometry.attributes.position.array as Float32Array;
    const clampedDelta = Math.min(delta, 0.1);

    for (let i = 0; i < count; i++) {
      const idx = i * 3;
      const x = posArray[idx];
      const y = posArray[idx + 1];
      const z = posArray[idx + 2];

      const speed = speeds[i] * clampedDelta * 60;
      const cosS = Math.cos(speed);
      const sinS = Math.sin(speed);

      posArray[idx] = x * cosS - z * sinS + offsets[idx] * 0.001;
      posArray[idx + 1] = y + offsets[idx + 1] * 0.001;
      posArray[idx + 2] = x * sinS + z * cosS + offsets[idx + 2] * 0.001;
    }

    pointsRef.current.geometry.attributes.position.needsUpdate = true;
  });

  const pointTexture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 32;
    const ctx = canvas.getContext('2d')!;
    const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    gradient.addColorStop(0, 'rgba(110, 231, 183, 1)');
    gradient.addColorStop(0.4, 'rgba(110, 231, 183, 0.6)');
    gradient.addColorStop(1, 'rgba(110, 231, 183, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 32, 32);
    return new THREE.CanvasTexture(canvas);
  }, []);

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        size={0.045}
        map={pointTexture}
        transparent
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        opacity={0.9}
        sizeAttenuation
      />
    </points>
  );
}

// ── Main Earth3D Component ──────────────────────────────────────
export default function Earth3D({
  scale = 1,
  rotationSpeed = 0.001,
  showAtmosphere = true,
  showTelemetryRings = true,
}: {
  scale?: number;
  rotationSpeed?: number;
  showAtmosphere?: boolean;
  showTelemetryRings?: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const wireframeRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  const prefersReducedMotion = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  const effectiveSpeed = prefersReducedMotion ? 0 : rotationSpeed;

  const dataTexture = useMemo(() => createEarthDataTexture(), []);
  const baseSphereGeo = useMemo(() => new THREE.SphereGeometry(1, 56, 56), []);
  const wireframeSphereGeo = useMemo(() => new THREE.SphereGeometry(1.008, 28, 28), []);
  const atmosphereSphereGeo = useMemo(() => new THREE.SphereGeometry(1.13, 48, 48), []);
  const innerGlowGeo = useMemo(() => new THREE.SphereGeometry(1.04, 48, 48), []);

  const atmosphereMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: atmosphereVertexShader,
        fragmentShader: atmosphereFragmentShader,
        side: THREE.BackSide,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    []
  );

  const innerGlowMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: atmosphereVertexShader,
        fragmentShader: /* glsl */ `
          varying vec3 vNormal;
          varying vec3 vPosition;
          void main() {
            float intensity = pow(1.0 - abs(dot(vNormal, vec3(0.0, 0.0, 1.0))), 3.0);
            vec3 emerald = vec3(0.063, 0.725, 0.506);
            gl_FragColor = vec4(emerald, intensity * 0.28);
          }
        `,
        side: THREE.FrontSide,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    []
  );

  useFrame((_state, delta) => {
    if (!groupRef.current) return;
    const clampedDelta = Math.min(delta, 0.1);
    groupRef.current.rotation.y += effectiveSpeed * clampedDelta * 60;

    if (wireframeRef.current) {
      wireframeRef.current.rotation.y -= effectiveSpeed * 0.25 * clampedDelta * 60;
    }
    if (ringRef.current) {
      ringRef.current.rotation.z += effectiveSpeed * 0.5 * clampedDelta * 60;
    }
  });

  return (
    <group ref={groupRef} scale={scale}>
      {/* Ocean + Procedural Continent Data Globe */}
      <mesh geometry={baseSphereGeo}>
        <meshStandardMaterial
          map={dataTexture}
          roughness={0.78}
          metalness={0.18}
          emissive="#042f2e"
          emissiveIntensity={0.28}
        />
      </mesh>

      {/* Primary Emerald Wireframe Grid */}
      <mesh ref={wireframeRef} geometry={wireframeSphereGeo}>
        <meshBasicMaterial
          color="#10b981"
          wireframe
          transparent
          opacity={0.14}
          depthWrite={false}
        />
      </mesh>

      {/* Inclined Telemetry Orbital Rings */}
      {showTelemetryRings && (
        <group>
          <mesh ref={ringRef} rotation={[Math.PI / 2.4, 0.22, 0]}>
            <torusGeometry args={[1.32, 0.008, 12, 96]} />
            <meshBasicMaterial color="#34d399" transparent opacity={0.45} />
          </mesh>
          <mesh rotation={[-Math.PI / 3.2, -0.35, 0.2]}>
            <torusGeometry args={[1.45, 0.005, 10, 96]} />
            <meshBasicMaterial color="#38bdf8" transparent opacity={0.28} />
          </mesh>
        </group>
      )}

      {/* Atmosphere Fresnel Glow */}
      {showAtmosphere && (
        <>
          <mesh geometry={atmosphereSphereGeo} material={atmosphereMaterial} />
          <mesh geometry={innerGlowGeo} material={innerGlowMaterial} />
        </>
      )}

      {/* Orbiting Carbon Data Particles */}
      <OrbitingPoints count={42} radius={1.52} />
    </group>
  );
}
