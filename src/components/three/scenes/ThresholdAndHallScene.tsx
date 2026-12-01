"use client";

import React, { useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import {
  getFamilyScrollTexture,
  getOlaiTexture,
  getStoneFloorTexture,
} from "../procedural-textures";
import { useJourneyCore } from "@/lib/journey-store";
import { templeAudio } from "@/lib/audio";

export const ThresholdAndHallScene = React.memo(function ThresholdAndHallScene() {
  const {
    progressRef,
    pointerRef,
    kolamTraceRef,
    setKolamProgressUi,
    scrollUnfurlRef,
    bellImpulseRef,
    reducedMotion,
  } = useJourneyCore();

  const groupRef = useRef<THREE.Group>(null);
  const leftDoorRef = useRef<THREE.Group>(null);
  const rightDoorRef = useRef<THREE.Group>(null);
  const leftBellRef = useRef<THREE.Group>(null);
  const rightBellRef = useRef<THREE.Group>(null);
  const pointerLightRef = useRef<THREE.PointLight>(null);
  const groomScrollMeshRef = useRef<THREE.Mesh>(null);
  const brideScrollMeshRef = useRef<THREE.Mesh>(null);
  const lampFlamesRef = useRef<(THREE.Mesh | null)[]>([]);
  const pulliInstancedRef = useRef<THREE.InstancedMesh>(null);
  const kolamInstancedRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const kolamLastProgressSync = useRef<number>(0);
  const [hallTexturesArmed, setHallTexturesArmed] = useState(false);
  const hallArmedRef = useRef(false);

  const stoneTex = useMemo(
    () => (hallTexturesArmed ? getStoneFloorTexture(6, 18) : undefined),
    [hallTexturesArmed]
  );
  const olaiTex = useMemo(
    () => (hallTexturesArmed ? getOlaiTexture() : undefined),
    [hallTexturesArmed]
  );
  const groomScrollTex = useMemo(
    () => (hallTexturesArmed ? getFamilyScrollTexture("groom") : undefined),
    [hallTexturesArmed]
  );
  const brideScrollTex = useMemo(
    () => (hallTexturesArmed ? getFamilyScrollTexture("bride") : undefined),
    [hallTexturesArmed]
  );

  // Pre-baked Kolam stroke segments (continuous lotus & pulli geometry)
  const kolamSegments = useMemo(() => {
    const segs: { pos: [number, number, number]; rotY: number; len: number }[] = [];
    const pts: [number, number][] = [];
    // Parametric rose-kolam loop around 4x4 pulli grid
    const steps = 48;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const r = 1.05 + 0.38 * Math.cos(4 * a);
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, z1] = pts[i];
      const [x2, z2] = pts[i + 1];
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz) + 0.02;
      segs.push({
        pos: [(x1 + x2) / 2, 0.03, 4.9 + (z1 + z2) / 2],
        rotY: -Math.atan2(dz, dx),
        len,
      });
    }
    return segs;
  }, []);

  const pulliDots = useMemo(() => {
    const dots: [number, number, number][] = [];
    for (let gx = -1.5; gx <= 1.5; gx += 1) {
      for (let gz = -1.5; gz <= 1.5; gz += 1) {
        dots.push([gx * 0.52, 0.03, 4.9 + gz * 0.52]);
      }
    }
    return dots;
  }, []);

  const bellSwingState = useRef([0, 0]);
  const bellVelState = useRef([0, 0]);

  useLayoutEffect(() => {
    if (pulliInstancedRef.current) {
      for (let i = 0; i < pulliDots.length; i++) {
        const pos = pulliDots[i];
        dummy.position.set(pos[0], pos[1], pos[2]);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        pulliInstancedRef.current.setMatrixAt(i, dummy.matrix);
      }
      pulliInstancedRef.current.instanceMatrix.needsUpdate = true;
      pulliInstancedRef.current.computeBoundingSphere();
    }

    if (kolamInstancedRef.current) {
      for (let i = 0; i < kolamSegments.length; i++) {
        const seg = kolamSegments[i];
        dummy.position.set(seg.pos[0], seg.pos[1], seg.pos[2]);
        dummy.rotation.set(-Math.PI / 2, 0, seg.rotY);
        dummy.scale.set(seg.len, 1, 1);
        dummy.updateMatrix();
        kolamInstancedRef.current.setMatrixAt(i, dummy.matrix);
      }
      kolamInstancedRef.current.instanceMatrix.needsUpdate = true;
      kolamInstancedRef.current.computeBoundingSphere();
      kolamInstancedRef.current.count = 1;
    }
  }, [pulliDots, kolamSegments, dummy]);

  useFrame(({ clock }, delta) => {
    if (!groupRef.current) return;
    const p = progressRef.current;
    if (!hallArmedRef.current && p >= 0.35) {
      hallArmedRef.current = true;
      setHallTexturesArmed(true);
    }
    // Active from approach through entry to courtyard
    groupRef.current.visible = p > 0.6 && p < 5.6;
    if (!groupRef.current.visible) return;

    // 1. Kolam scroll + pointer reveal (chapter 2: progress 2..3)
    const thresholdP = Math.max(0, Math.min(1, p - 2.0));
    const scrollReveal = Math.min(1, thresholdP / 0.55);
    const activeReveal = Math.max(scrollReveal, kolamTraceRef.current);

    if (kolamInstancedRef.current) {
      const visibleCount = Math.min(
        kolamSegments.length,
        Math.floor(activeReveal * kolamSegments.length + 1e-9) + 1
      );
      kolamInstancedRef.current.count = visibleCount;
    }

    if (Math.abs(activeReveal - kolamLastProgressSync.current) > 0.04) {
      kolamLastProgressSync.current = activeReveal;
      setKolamProgressUi(activeReveal);
    }

    // 2. Heavy wooden doors open from thresholdP 0.45 -> 0.95
    const doorOpen = Math.max(0, Math.min(1, (thresholdP - 0.45) / 0.45));
    const angle = doorOpen * (Math.PI * 0.46);
    if (leftDoorRef.current) leftDoorRef.current.rotation.y = -angle;
    if (rightDoorRef.current) rightDoorRef.current.rotation.y = angle;

    // 3. Bell pendulum impulse
    const dt = Math.min(delta, 0.05);
    for (let idx = 0; idx < 2; idx++) {
      if (bellImpulseRef.current[idx] !== 0) {
        bellVelState.current[idx] += bellImpulseRef.current[idx];
        bellImpulseRef.current[idx] = 0;
      }
      const accel = -18 * bellSwingState.current[idx] - 2.2 * bellVelState.current[idx];
      bellVelState.current[idx] += accel * dt;
      bellSwingState.current[idx] += bellVelState.current[idx] * dt;
      const targetRef = idx === 0 ? leftBellRef.current : rightBellRef.current;
      if (targetRef) {
        targetRef.rotation.z = reducedMotion ? 0 : bellSwingState.current[idx];
      }
    }

    // 4. Hall pointer grazing warm light & aisle lamps (chapter 3: progress 3..4)
    const hallP = Math.max(0, Math.min(1, p - 3.0));
    if (pointerLightRef.current) {
      pointerLightRef.current.position.set(
        pointerRef.current.nx * 4.5,
        2.5 + pointerRef.current.ny * 1.4,
        -4 - hallP * 24
      );
      pointerLightRef.current.intensity = p >= 2.7 && p <= 4.1 ? 14 : 0;
    }

    const elapsed = clock.getElapsedTime();
    for (let idx = 0; idx < lampFlamesRef.current.length; idx++) {
      const flame = lampFlamesRef.current[idx];
      if (!flame) continue;
      const lightAt = 0.05 + idx * 0.08;
      const lit = hallP >= lightAt || p > 4;
      flame.visible = lit;
      if (lit && !reducedMotion) {
        const flicker = 0.9 + Math.sin(elapsed * 9 + idx) * 0.14;
        flame.scale.setScalar(flicker);
      }
    }

    // 5. Family scrolls unfurl (hallP 0.65 -> 0.95 or user gesture)
    const baseUnfurl = Math.max(0.18, Math.min(1, (hallP - 0.62) / 0.28));
    const groomUnfurl = Math.max(baseUnfurl, scrollUnfurlRef.current[0]);
    const brideUnfurl = Math.max(baseUnfurl, scrollUnfurlRef.current[1]);
    if (groomScrollMeshRef.current) {
      groomScrollMeshRef.current.scale.y = groomUnfurl;
      groomScrollMeshRef.current.position.y = 3.9 - groomUnfurl * 1.15;
    }
    if (brideScrollMeshRef.current) {
      brideScrollMeshRef.current.scale.y = brideUnfurl;
      brideScrollMeshRef.current.position.y = 3.9 - brideUnfurl * 1.15;
    }
  });

  const triggerBell = (idx: 0 | 1) => {
    bellImpulseRef.current[idx] = idx === 0 ? 3.2 : -3.2;
    templeAudio.unlock();
    templeAudio.playBellChime(idx === 0 ? 587.33 : 659.25);
  };

  const traceKolam = () => {
    kolamTraceRef.current = Math.min(1, kolamTraceRef.current + 0.08);
    templeAudio.unlock();
    templeAudio.playSoftTap(520);
  };

  const unfurlScroll = (idx: 0 | 1) => {
    scrollUnfurlRef.current[idx] = Math.min(1, Math.max(scrollUnfurlRef.current[idx], 0.3) + 0.35);
    templeAudio.unlock();
    templeAudio.playSoftTap(410);
  };

  const hallPillars = useMemo(() => [-3, -8, -13, -18, -23, -28], []);

  return (
    <group ref={groupRef}>
      {/* Threshold Stone Floor & Steps */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 5.2]} receiveShadow>
        <planeGeometry args={[12, 11]} />
        <meshStandardMaterial
          key={hallTexturesArmed ? "stone-armed" : "stone-base"}
          map={stoneTex}
          color={stoneTex ? "#ffffff" : "#6c5746"}
          roughness={0.88}
        />
      </mesh>

      {/* Interactive Kolam Surface (tap or move pointer to trace) */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.02, 4.9]}
        onPointerMove={(e) => {
          if (e.buttons > 0 || progressRef.current >= 1.8) {
            kolamTraceRef.current = Math.min(1, kolamTraceRef.current + 0.016);
          }
        }}
        onClick={(e) => {
          e.stopPropagation();
          traceKolam();
        }}
      >
        <planeGeometry args={[4.2, 4.2]} />
        <meshStandardMaterial transparent opacity={0} />
      </mesh>

      {/* Kolam Pulli Dots (Instanced: 1 draw call for all 16 dots) */}
      <instancedMesh
        ref={pulliInstancedRef}
        args={[undefined, undefined, pulliDots.length]}
        frustumCulled={false}
      >
        <circleGeometry args={[0.045, 10]} />
        <meshStandardMaterial color="#fbf6ea" emissive="#f4e6c4" emissiveIntensity={0.35} />
      </instancedMesh>

      {/* Kolam Baked Strokes (Instanced: 1 draw call with dynamic count reveal) */}
      <instancedMesh
        ref={kolamInstancedRef}
        args={[undefined, undefined, kolamSegments.length]}
        frustumCulled={false}
      >
        <planeGeometry args={[1, 0.055]} />
        <meshStandardMaterial color="#fcf8ee" emissive="#fff0cb" emissiveIntensity={0.4} />
      </instancedMesh>

      {/* Guardian Pedestals & Steps into Hall */}
      {[-3.1, 3.1].map((x, idx) => (
        <group key={idx} position={[x, 0, 1.5]}>
          <mesh position={[0, 0.65, 0]} castShadow>
            <boxGeometry args={[1.6, 1.3, 1.6]} />
            <meshStandardMaterial color="#8c7a64" roughness={0.88} />
          </mesh>
          <mesh position={[0, 1.75, 0]} castShadow>
            <boxGeometry args={[0.95, 1.1, 1.1]} />
            <meshStandardMaterial color="#6d5d4b" roughness={0.9} />
          </mesh>
        </group>
      ))}

      {/* Doorway Frame & Heavy Wooden Doors at z = 0 */}
      <group position={[0, 0, 0]}>
        <mesh position={[-3.3, 2.4, 0]}>
          <boxGeometry args={[2.6, 4.8, 1.1]} />
          <meshStandardMaterial color="#594637" roughness={0.9} />
        </mesh>
        <mesh position={[3.3, 2.4, 0]}>
          <boxGeometry args={[2.6, 4.8, 1.1]} />
          <meshStandardMaterial color="#594637" roughness={0.9} />
        </mesh>
        <mesh position={[0, 4.5, 0]}>
          <boxGeometry args={[9.2, 0.9, 1.2]} />
          <meshStandardMaterial color="#4b3a2c" roughness={0.9} />
        </mesh>

        {/* Left & Right Hinged Carved Doors */}
        <group ref={leftDoorRef} position={[-2.0, 2.0, 0.2]}>
          <mesh position={[1.0, 0, 0]}>
            <boxGeometry args={[2.0, 4.0, 0.16]} />
            <meshStandardMaterial color="#422114" roughness={0.75} />
          </mesh>
          <mesh position={[1.7, 0, 0.12]}>
            <sphereGeometry args={[0.1, 10, 10]} />
            <meshStandardMaterial color="#d8a84e" metalness={0.8} roughness={0.3} />
          </mesh>
        </group>

        <group ref={rightDoorRef} position={[2.0, 2.0, 0.2]}>
          <mesh position={[-1.0, 0, 0]}>
            <boxGeometry args={[2.0, 4.0, 0.16]} />
            <meshStandardMaterial color="#422114" roughness={0.75} />
          </mesh>
          <mesh position={[-1.7, 0, 0.12]}>
            <sphereGeometry args={[0.1, 10, 10]} />
            <meshStandardMaterial color="#d8a84e" metalness={0.8} roughness={0.3} />
          </mesh>
        </group>

        {/* Interactive Brass Temple Bells */}
        {[
          { ref: leftBellRef, x: -1.15, idx: 0 as const },
          { ref: rightBellRef, x: 1.15, idx: 1 as const },
        ].map(({ ref, x, idx }) => (
          <group
            key={idx}
            ref={ref}
            position={[x, 3.85, 0.75]}
            onPointerOver={() => triggerBell(idx)}
            onClick={(e) => {
              e.stopPropagation();
              triggerBell(idx);
            }}
          >
            <mesh position={[0, -0.3, 0]}>
              <cylinderGeometry args={[0.02, 0.02, 0.6, 8]} />
              <meshStandardMaterial color="#b48a3e" metalness={0.7} roughness={0.35} />
            </mesh>
            <mesh position={[0, -0.72, 0]}>
              <coneGeometry args={[0.24, 0.42, 16]} />
              <meshStandardMaterial color="#dfaf52" metalness={0.85} roughness={0.25} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Mandapam Corridor (z = 0 to -33) */}
      <group position={[0, 0, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -16.5]} receiveShadow>
          <planeGeometry args={[12, 34]} />
          <meshStandardMaterial
            key={hallTexturesArmed ? "corridor-armed" : "corridor-base"}
            map={stoneTex}
            color={stoneTex ? "#ffffff" : "#6c5746"}
            roughness={0.86}
          />
        </mesh>

        {/* Ceiling with painted timber rafters */}
        <mesh position={[0, 5.4, -16.5]}>
          <boxGeometry args={[12.5, 0.4, 34]} />
          <meshStandardMaterial color="#2f1c14" roughness={0.85} />
        </mesh>

        {/* Left & Right Stone Corridor Walls + Sunlit Lattice Windows */}
        <mesh position={[-5.9, 2.7, -16.5]}>
          <boxGeometry args={[0.6, 5.4, 34]} />
          <meshStandardMaterial color="#3c2a20" roughness={0.92} />
        </mesh>
        <mesh position={[5.9, 2.7, -16.5]}>
          <boxGeometry args={[0.6, 5.4, 34]} />
          <meshStandardMaterial color="#3c2a20" roughness={0.92} />
        </mesh>

        {[-6, -14, -22].map((wz, i) => (
          <React.Fragment key={i}>
            <mesh position={[-5.55, 3.6, wz]}>
              <planeGeometry args={[1.4, 1.3]} />
              <meshStandardMaterial color="#ffe9b8" emissive="#ffd180" emissiveIntensity={1.5} />
            </mesh>
            <mesh position={[5.55, 3.6, wz]} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[1.4, 1.3]} />
              <meshStandardMaterial color="#ffe9b8" emissive="#ffd180" emissiveIntensity={1.5} />
            </mesh>
          </React.Fragment>
        ))}

        {/* Carved Granite Pillars + Aisle Floor Lamps */}
        {hallPillars.map((pz, i) => (
          <React.Fragment key={i}>
            {[-3.4, 3.4].map((px, side) => (
              <group key={side} position={[px, 0, pz]}>
                <mesh position={[0, 0.4, 0]}>
                  <boxGeometry args={[1.1, 0.8, 1.1]} />
                  <meshStandardMaterial color="#4e3b2e" roughness={0.9} />
                </mesh>
                <mesh position={[0, 2.7, 0]}>
                  <boxGeometry args={[0.72, 3.8, 0.72]} />
                  <meshStandardMaterial color="#5b4535" roughness={0.88} />
                </mesh>
                <mesh position={[0, 4.9, 0]}>
                  <boxGeometry args={[1.15, 0.55, 1.15]} />
                  <meshStandardMaterial color="#48362a" roughness={0.9} />
                </mesh>

                {/* Floor Oil Lamp */}
                <mesh position={[side === 0 ? 1.1 : -1.1, 0.08, 0]}>
                  <cylinderGeometry args={[0.14, 0.09, 0.12, 10]} />
                  <meshStandardMaterial color="#8f3b24" roughness={0.7} />
                </mesh>
                <mesh
                  ref={(el) => {
                    lampFlamesRef.current[i * 2 + side] = el;
                  }}
                  position={[side === 0 ? 1.1 : -1.1, 0.22, 0]}
                >
                  <coneGeometry args={[0.05, 0.16, 8]} />
                  <meshStandardMaterial color="#ffec9f" emissive="#ff9f2e" emissiveIntensity={2.5} />
                </mesh>
              </group>
            ))}
          </React.Fragment>
        ))}

        {/* Pointer-grazing Warm Lamp */}
        <pointLight ref={pointerLightRef} color="#ffbe6b" intensity={12} distance={14} decay={1.6} />

        {/* Olai Chuvadi Palm-Leaf Invitation Stand (z = -25.4) */}
        <group position={[0, 0, -25.4]}>
          <mesh position={[0, 0.6, 0]}>
            <cylinderGeometry args={[0.08, 0.22, 1.2, 12]} />
            <meshStandardMaterial color="#2a160c" roughness={0.75} />
          </mesh>
          <mesh position={[0, 1.25, 0]} rotation={[-0.45, 0, 0]}>
            <boxGeometry args={[2.1, 0.58, 0.12]} />
            <meshStandardMaterial color="#2b170d" roughness={0.7} />
          </mesh>
          <mesh position={[0, 1.28, 0.08]} rotation={[-0.45, 0, 0]}>
            <planeGeometry args={[1.9, 0.46]} />
            <meshStandardMaterial
              key={hallTexturesArmed ? "olai-armed" : "olai-base"}
              map={olaiTex}
              color={olaiTex ? "#ffffff" : "#c79e63"}
              roughness={0.65}
            />
          </mesh>
          <pointLight position={[0, 2.2, 0.8]} color="#ffd494" intensity={6} distance={6} />
        </group>

        {/* Two Maroon Silk Family Scrolls (z = -28.4) */}
        <group position={[-1.95, 0, -28.4]}>
          <mesh position={[0, 4.05, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.09, 0.09, 2.2, 12]} />
            <meshStandardMaterial color="#d8a84e" metalness={0.75} roughness={0.3} />
          </mesh>
          <mesh
            ref={groomScrollMeshRef}
            position={[0, 2.75, 0]}
            onClick={(e) => {
              e.stopPropagation();
              unfurlScroll(0);
            }}
          >
            <planeGeometry args={[1.95, 2.3]} />
            <meshStandardMaterial
              key={hallTexturesArmed ? "groom-scroll-armed" : "groom-scroll-base"}
              map={groomScrollTex}
              color={groomScrollTex ? "#ffffff" : "#561a23"}
              roughness={0.65}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>

        <group position={[1.95, 0, -28.4]}>
          <mesh position={[0, 4.05, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.09, 0.09, 2.2, 12]} />
            <meshStandardMaterial color="#d8a84e" metalness={0.75} roughness={0.3} />
          </mesh>
          <mesh
            ref={brideScrollMeshRef}
            position={[0, 2.75, 0]}
            onClick={(e) => {
              e.stopPropagation();
              unfurlScroll(1);
            }}
          >
            <planeGeometry args={[1.95, 2.3]} />
            <meshStandardMaterial
              key={hallTexturesArmed ? "bride-scroll-armed" : "bride-scroll-base"}
              map={brideScrollTex}
              color={brideScrollTex ? "#ffffff" : "#561a23"}
              roughness={0.65}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>

        {/* Hall End Shrine Pedestal (z = -31.5) */}
        <group position={[0, 0, -31.5]}>
          <mesh position={[0, 0.6, 0]}>
            <boxGeometry args={[2.2, 1.2, 1.5]} />
            <meshStandardMaterial color="#7b6550" roughness={0.85} />
          </mesh>
          <mesh position={[-0.3, 1.65, 0]}>
            <cylinderGeometry args={[0.2, 0.28, 0.9, 12]} />
            <meshStandardMaterial color="#c49f6c" roughness={0.65} />
          </mesh>
          <mesh position={[0.35, 1.5, 0]}>
            <cylinderGeometry args={[0.16, 0.22, 0.65, 12]} />
            <meshStandardMaterial color="#c49f6c" roughness={0.65} />
          </mesh>
          <pointLight position={[0, 2.5, 1.2]} color="#ffbe6b" intensity={7} distance={8} />
        </group>
      </group>
    </group>
  );
});
