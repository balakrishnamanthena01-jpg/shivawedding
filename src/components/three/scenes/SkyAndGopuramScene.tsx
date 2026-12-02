"use client";

import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { getGopuramTierTexture, getStoneFloorTexture, getStripedWallTexture } from "../procedural-textures";
import { useJourneyCore } from "@/lib/journey-store";

interface SkyAndGopuramSceneProps {
  skyTop: THREE.Color;
  skyBottom: THREE.Color;
}

const LANTERN_COUNT = 34;

export function SkyDome({ skyTop, skyBottom }: { skyTop: THREE.Color; skyBottom: THREE.Color }) {
  const matRef = useRef<THREE.ShaderMaterial>(null);

  const uniforms = useMemo(
    () => ({
      uTop: { value: skyTop.clone() },
      uBottom: { value: skyBottom.clone() },
      uNight: { value: 0 },
    }),
    []
  );

  useFrame(() => {
    const mat = matRef.current;
    if (!mat) return;
    const uTop = mat.uniforms.uTop.value as THREE.Color;
    const uBottom = mat.uniforms.uBottom.value as THREE.Color;
    if (
      Math.abs(uTop.r - skyTop.r) < 1e-4 &&
      Math.abs(uTop.g - skyTop.g) < 1e-4 &&
      Math.abs(uTop.b - skyTop.b) < 1e-4 &&
      Math.abs(uBottom.r - skyBottom.r) < 1e-4 &&
      Math.abs(uBottom.g - skyBottom.g) < 1e-4 &&
      Math.abs(uBottom.b - skyBottom.b) < 1e-4
    ) {
      return;
    }
    uTop.copy(skyTop);
    uBottom.copy(skyBottom);
    const lum = skyTop.r * 0.3 + skyTop.g * 0.59 + skyTop.b * 0.11;
    mat.uniforms.uNight.value = Math.max(0, Math.min(1, 1 - lum * 4));
  });

  return (
    <mesh position={[0, 0, -50]} scale={[340, 340, 340]}>
      <sphereGeometry args={[1, 32, 24]} />
      <shaderMaterial
        ref={matRef}
        side={THREE.BackSide}
        depthWrite={false}
        uniforms={uniforms}
        vertexShader={`
          varying vec3 vWorldPos;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = position;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `}
        fragmentShader={`
          uniform vec3 uTop;
          uniform vec3 uBottom;
          uniform float uNight;
          varying vec3 vWorldPos;
          float hash(vec2 p) {
            return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
          }
          void main() {
            float h = clamp(normalize(vWorldPos).y * 0.8 + 0.25, 0.0, 1.0);
            vec3 col = mix(uBottom, uTop, pow(h, 0.85));
            // Subtle stars when sky is dark
            vec2 grid = floor(vWorldPos.xy * 110.0);
            float star = step(0.9965, hash(grid)) * uNight * smoothstep(0.08, 0.55, h);
            col += vec3(1.0, 0.95, 0.82) * star * 0.9;
            gl_FragColor = vec4(col, 1.0);
          }
        `}
      />
    </mesh>
  );
}

export function SkyLanterns() {
  const { progressRef, reducedMotion } = useJourneyCore();
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const reducedStaticDoneRef = useRef(false);

  const seeds = useMemo(() => {
    return Array.from({ length: LANTERN_COUNT }, (_, i) => ({
      x: ((i * 19) % 44) - 22 + Math.sin(i) * 2.5,
      yBase: 24 + ((i * 13) % 24),
      z: 18 + ((i * 11) % 34),
      speed: 0.45 + (i % 5) * 0.14,
      phase: i * 1.37,
      scale: 0.65 + (i % 4) * 0.16,
    }));
  }, []);

  useFrame(({ clock }) => {
    if (!meshRef.current) return;
    const p = progressRef.current;
    meshRef.current.visible = p < 1.6;
    if (!meshRef.current.visible) return;
    if (reducedMotion && reducedStaticDoneRef.current) return;

    const t = reducedMotion ? 0 : clock.getElapsedTime();
    for (let i = 0; i < LANTERN_COUNT; i++) {
      const s = seeds[i];
      const rise = ((t * s.speed + s.phase * 4) % 26);
      dummy.position.set(
        s.x + Math.sin(t * 0.5 + s.phase) * 0.8,
        s.yBase + rise - 4,
        s.z + Math.cos(t * 0.4 + s.phase) * 0.6
      );
      dummy.rotation.set(0, t * 0.25 + s.phase, Math.sin(t + s.phase) * 0.06);
      dummy.scale.setScalar(s.scale);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
    if (reducedMotion) {
      reducedStaticDoneRef.current = true;
    } else {
      reducedStaticDoneRef.current = false;
    }
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, LANTERN_COUNT]}>
      <cylinderGeometry args={[0.45, 0.3, 0.82, 12]} />
      <meshStandardMaterial
        color="#ffdfa0"
        emissive="#ff9c38"
        emissiveIntensity={1.6}
        roughness={0.5}
      />
    </instancedMesh>
  );
}

function CloudBank() {
  const { progressRef } = useJourneyCore();
  const groupRef = useRef<THREE.Group>(null);
  const puffs = useMemo(
    () => [
      [-14, 24, 34, 6.5],
      [-7, 22, 38, 7.2],
      [2, 23, 32, 6.8],
      [11, 24, 36, 7.5],
      [18, 25, 31, 6.0],
      [-12, 20, 22, 8.0],
      [8, 19, 24, 8.2],
      [-2, 18, 28, 7.4],
    ],
    []
  );

  useFrame(() => {
    if (!groupRef.current) return;
    groupRef.current.visible = progressRef.current < 1.3;
  });

  return (
    <group ref={groupRef}>
      {puffs.map(([x, y, z, s], idx) => (
        <mesh key={idx} position={[x, y, z]} scale={[s * 1.4, s * 0.48, s * 0.9]}>
          <sphereGeometry args={[1, 14, 12]} />
          <meshStandardMaterial color="#f8f5ef" transparent opacity={0.58} roughness={1} />
        </mesh>
      ))}
    </group>
  );
}

function PalmTree({ position, lean = 0.12 }: { position: [number, number, number]; lean?: number }) {
  const fronds = useMemo(() => [0, 1, 2, 3, 4, 5, 6], []);
  return (
    <group position={position} rotation={[0, 0, lean]}>
      {/* Trunk */}
      <mesh position={[0, 5.2, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.28, 10.4, 8]} />
        <meshStandardMaterial color="#6e5742" roughness={0.92} />
      </mesh>
      {/* Crown fronds */}
      <group position={[0, 10.3, 0]}>
        {fronds.map((i) => {
          const angle = (i / fronds.length) * Math.PI * 2;
          return (
            <group key={i} rotation={[0, angle, 0]}>
              <mesh position={[1.4, -0.2, 0]} rotation={[0, 0, -0.35]}>
                <boxGeometry args={[2.9, 0.06, 0.75]} />
                <meshStandardMaterial color="#3c6631" roughness={0.85} />
              </mesh>
            </group>
          );
        })}
      </group>
    </group>
  );
}

export const GopuramAndApproach = React.memo(function GopuramAndApproach() {
  const { progressRef } = useJourneyCore();
  const groupRef = useRef<THREE.Group>(null);
  const stoneTex = useMemo(() => getStoneFloorTexture(8, 14), []);
  const stripeTex = useMemo(() => getStripedWallTexture(16), []);
  const tierTex = useMemo(() => getGopuramTierTexture(), []);

  useFrame(() => {
    if (!groupRef.current) return;
    // Keep Gopuram visible across arrival, ascent, and also visible in background from courtyard!
    const p = progressRef.current;
    groupRef.current.visible = p > -1.1 && p < 12.2;
  });

  const tiers = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const w = 10.2 - i * 0.92;
      const d = 5.4 - i * 0.48;
      const y = 5.5 + i * 2.25;
      return { w, d, y, idx: i };
    });
  }, []);

  return (
    <group ref={groupRef}>
      <CloudBank />

      {/* Outer approach earth + stone walkway */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.04, 30]} receiveShadow>
        <planeGeometry args={[140, 56]} />
        <meshStandardMaterial color="#7a5338" roughness={0.96} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 24]} receiveShadow>
        <planeGeometry args={[8.5, 44]} />
        <meshStandardMaterial map={stoneTex} roughness={0.88} />
      </mesh>

      {/* Iconic Red & White Striped Tamil Temple Compound Walls */}
      <mesh position={[-24, 2.2, 13]} receiveShadow>
        <boxGeometry args={[36, 4.4, 0.9]} />
        <meshStandardMaterial map={stripeTex} roughness={0.85} />
      </mesh>
      <mesh position={[24, 2.2, 13]} receiveShadow>
        <boxGeometry args={[36, 4.4, 0.9]} />
        <meshStandardMaterial map={stripeTex} roughness={0.85} />
      </mesh>

      {/* Coconut palms flanking the approach */}
      <PalmTree position={[-12, 0, 26]} lean={0.14} />
      <PalmTree position={[-16, 0, 19]} lean={0.08} />
      <PalmTree position={[13, 0, 25]} lean={-0.16} />
      <PalmTree position={[17, 0, 18]} lean={-0.1} />
      <PalmTree position={[-20, 0, 9]} lean={0.07} />
      <PalmTree position={[20, 0, 9]} lean={-0.09} />

      {/* Main Gopuram Structure at z = 12 (with open central passage) */}
      <group position={[0, 0, 12]}>
        {/* Left & Right stone base piers leaving a 4.2m wide central archway */}
        <mesh position={[-4.2, 2.3, 0]} castShadow receiveShadow>
          <boxGeometry args={[4.2, 4.6, 5.8]} />
          <meshStandardMaterial color="#8d7860" roughness={0.9} />
        </mesh>
        <mesh position={[4.2, 2.3, 0]} castShadow receiveShadow>
          <boxGeometry args={[4.2, 4.6, 5.8]} />
          <meshStandardMaterial color="#8d7860" roughness={0.9} />
        </mesh>
        {/* Lintel bridge above archway */}
        <mesh position={[0, 4.3, 0]} castShadow>
          <boxGeometry args={[12.8, 1.3, 5.9]} />
          <meshStandardMaterial color="#9e876d" roughness={0.85} />
        </mesh>

        {/* Flower toranam garland over doorway */}
        <mesh position={[0, 3.55, 2.98]}>
          <boxGeometry args={[4.2, 0.35, 0.15]} />
          <meshStandardMaterial color="#e8922d" roughness={0.6} />
        </mesh>

        {/* Painted Sculpted Tiers */}
        {tiers.map((t) => (
          <mesh key={t.idx} position={[0, t.y, 0]} castShadow>
            <boxGeometry args={[t.w, 2.15, t.d]} />
            <meshStandardMaterial map={tierTex} roughness={0.78} />
          </mesh>
        ))}

        {/* Barrel-vaulted Sala Roof + Golden Kalasams */}
        <mesh position={[0, 20.6, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[1.65, 1.8, 4.4, 16]} />
          <meshStandardMaterial map={tierTex} roughness={0.7} />
        </mesh>

        {[-1.5, -0.75, 0, 0.75, 1.5].map((kx, i) => (
          <mesh key={i} position={[kx, 22.6, 0]}>
            <coneGeometry args={[0.18, 0.85, 10]} />
            <meshStandardMaterial color="#f2c464" metalness={0.85} roughness={0.22} />
          </mesh>
        ))}
      </group>
    </group>
  );
});
