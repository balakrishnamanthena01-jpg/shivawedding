"use client";

import React, { Suspense, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import { TextureLoader } from "three";
import { FEAST_MENU } from "@/lib/wedding-data";
import {
  getBananaLeafTexture,
  getGopuramTierTexture,
  getStripedWallTexture,
  getWoodTableTexture,
} from "../procedural-textures";
import {
  useBlessingLamps,
  useFeastState,
  useJourneyCore,
  useLampsFinaleState,
  useMuhurthamState,
} from "@/lib/journey-store";
import { templeAudio } from "@/lib/audio";

function FallbackShrinePortrait() {
  return (
    <mesh position={[0, 2.1, 0.1]}>
      <planeGeometry args={[1.45, 1.95]} />
      <meshStandardMaterial color="#422a1d" roughness={0.65} />
    </mesh>
  );
}

function ShrinePortrait() {
  const portraitTex = useLoader(TextureLoader, "/images/story/story-4.webp");
  const { gl } = useThree();
  useLayoutEffect(() => {
    portraitTex.colorSpace = THREE.SRGBColorSpace;
    portraitTex.anisotropy = Math.min(16, gl.capabilities.getMaxAnisotropy());
    portraitTex.minFilter = THREE.LinearMipmapLinearFilter;
    portraitTex.magFilter = THREE.LinearFilter;
    portraitTex.needsUpdate = true;
  }, [portraitTex, gl]);

  return (
    <mesh position={[0, 2.1, 0.1]}>
      <planeGeometry args={[1.45, 1.95]} />
      <meshBasicMaterial map={portraitTex} toneMapped={false} fog={false} />
    </mesh>
  );
}

export const CourtyardRitualsScene = React.memo(function CourtyardRitualsScene() {
  const {
    progressRef,
    venueRotationRef,
    lightWick,
    lightNextWick,
    serveNextDish,
    burstsRef,
    triggerThousandLamps,
    markThousandLampsFinished,
    reducedMotion,
  } = useJourneyCore();
  const { litWicks } = useMuhurthamState();
  const { servedDishesCount } = useFeastState();
  const blessingLamps = useBlessingLamps();
  const { lampsWaveStartedAt, lampsWaveFinished } = useLampsFinaleState();

  const groupRef = useRef<THREE.Group>(null);
  const dioramaRef = useRef<THREE.Group>(null);
  const agalFlamesRef = useRef<THREE.InstancedMesh>(null);
  const agalBowlsRef = useRef<THREE.InstancedMesh>(null);
  const petalMeshRef = useRef<THREE.InstancedMesh>(null);
  const [ritualTexturesArmed, setRitualTexturesArmed] = useState(false);
  const [blessingsTextureArmed, setBlessingsTextureArmed] = useState(false);
  const ritualArmedRef = useRef(false);
  const blessingsArmedRef = useRef(false);

  const bananaTex = useMemo(
    () => (ritualTexturesArmed ? getBananaLeafTexture() : undefined),
    [ritualTexturesArmed]
  );
  const woodTex = useMemo(
    () => (ritualTexturesArmed ? getWoodTableTexture() : undefined),
    [ritualTexturesArmed]
  );
  const tierTex = useMemo(
    () => (ritualTexturesArmed ? getGopuramTierTexture() : undefined),
    [ritualTexturesArmed]
  );
  const stripeTex = useMemo(
    () => (ritualTexturesArmed ? getStripedWallTexture(6) : undefined),
    [ritualTexturesArmed]
  );

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const autoLightTimerRef = useRef<number>(0);
  const autoWaveDelayRef = useRef<number>(0);
  const particlesActiveRef = useRef<boolean>(false);
  const reducedWaveSettledRef = useRef<boolean>(false);

  // 5 wick positions around the Kuthuvilakku crown (z = -71)
  const wickOffsets = useMemo(
    () =>
      [0, 1, 2, 3, 4].map((i) => {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        return [Math.cos(a) * 0.34, 2.02, Math.sin(a) * 0.34] as [number, number, number];
      }),
    []
  );

  // 240 instanced courtyard agal deepam lamps (Chapter 13)
  const courtyardLamps = useMemo(() => {
    const lamps: { x: number; z: number; dist: number }[] = [];
    const originX = 0;
    const originZ = -148;
    for (let row = 0; row < 12; row++) {
      for (let col = 0; col < 20; col++) {
        const x = (col - 9.5) * 1.15 + ((row % 2) * 0.45);
        const z = -149.2 - row * 1.15;
        const dist = Math.hypot(x - originX, z - originZ);
        lamps.push({ x, z, dist });
      }
    }
    return lamps;
  }, []);

  // Rice & petal particle pool for Chapter 12 (Shower Your Blessings)
  const PETAL_COUNT = 90;
  const particles = useMemo(
    () =>
      Array.from({ length: PETAL_COUNT }, () => ({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        isRice: false,
      })),
    []
  );
  const nextParticleIdx = useRef(0);

  // Initialize static agal bowls once and hide dynamic flames/particles until active
  useLayoutEffect(() => {
    if (agalBowlsRef.current) {
      for (let i = 0; i < courtyardLamps.length; i++) {
        const lamp = courtyardLamps[i];
        dummy.position.set(lamp.x, 0.06, lamp.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        agalBowlsRef.current.setMatrixAt(i, dummy.matrix);
      }
      agalBowlsRef.current.instanceMatrix.needsUpdate = true;
      agalBowlsRef.current.computeBoundingSphere();
    }

    if (agalFlamesRef.current) {
      agalFlamesRef.current.visible = false;
    }

    if (petalMeshRef.current) {
      petalMeshRef.current.visible = false;
    }
  }, [courtyardLamps, dummy]);

  useFrame(({ clock }, delta) => {
    if (!groupRef.current) return;
    const p = progressRef.current;
    if (!ritualArmedRef.current && p >= 3.8) {
      ritualArmedRef.current = true;
      setRitualTexturesArmed(true);
    }
    if (!blessingsArmedRef.current && p >= 7.0) {
      blessingsArmedRef.current = true;
      setBlessingsTextureArmed(true);
    }
    groupRef.current.visible = p > 4.4;
    if (!groupRef.current.visible) return;

    const dt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();

    // Chapter 7 (Muhurtham): auto-light remaining wicks gently as user progresses
    if (p >= 5.2 && p <= 6.2 && litWicks.length < 5) {
      autoLightTimerRef.current += dt;
      if (autoLightTimerRef.current > 1.15 || p > 5.3 + litWicks.length * 0.11) {
        autoLightTimerRef.current = 0;
        lightNextWick();
      }
    }

    // Chapter 9 (Venue Diorama): damped rotation
    if (dioramaRef.current) {
      const target = venueRotationRef.current;
      dioramaRef.current.rotation.y = THREE.MathUtils.damp(
        dioramaRef.current.rotation.y,
        target,
        6,
        dt
      );
    }

    // Chapter 12 (Blessings): consume bursts and animate falling rice + petals only while active
    const hadNewBursts = burstsRef.current.length > 0;
    while (burstsRef.current.length > 0) {
      const b = burstsRef.current.shift()!;
      for (let k = 0; k < 14; k++) {
        const pt = particles[nextParticleIdx.current];
        nextParticleIdx.current = (nextParticleIdx.current + 1) % PETAL_COUNT;
        pt.active = true;
        pt.x = b.nx * 3.2 + (Math.random() - 0.5) * 1.1;
        pt.y = 3.2 + b.ny * 1.2 + Math.random() * 0.6;
        pt.z = -134.5 + (Math.random() - 0.5) * 2.2;
        pt.vx = (Math.random() - 0.5) * 1.4;
        pt.vy = -0.8 - Math.random() * 1.3;
        pt.vz = -0.5 + (Math.random() - 0.5) * 1.2;
        pt.life = 2.4;
        pt.isRice = k % 2 === 0;
      }
    }

    if (petalMeshRef.current && (hadNewBursts || particlesActiveRef.current)) {
      let anyActive = false;
      for (let i = 0; i < PETAL_COUNT; i++) {
        const pt = particles[i];
        if (pt.active) {
          pt.life -= dt;
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.z += pt.vz * dt;
          pt.vy -= 1.2 * dt;
          if (pt.y < 0.05 || pt.life <= 0) {
            pt.active = false;
            dummy.position.set(0, -10, 0);
            dummy.scale.setScalar(0.001);
          } else {
            anyActive = true;
            dummy.position.set(pt.x, pt.y, pt.z);
            dummy.rotation.set(t * 2 + i, t + i, 0);
            dummy.scale.set(
              pt.isRice ? 0.035 : 0.08,
              pt.isRice ? 0.08 : 0.02,
              pt.isRice ? 0.035 : 0.06
            );
          }
        } else {
          dummy.position.set(0, -10, 0);
          dummy.scale.setScalar(0.001);
        }
        dummy.updateMatrix();
        petalMeshRef.current.setMatrixAt(i, dummy.matrix);
      }
      petalMeshRef.current.instanceMatrix.needsUpdate = true;
      petalMeshRef.current.visible = anyActive;
      particlesActiveRef.current = anyActive;
    }

    // Chapter 13 (A Thousand Lamps): bowls are static; animate flame wave only once wave starts
    if (p >= 11.2 && lampsWaveStartedAt === null) {
      autoWaveDelayRef.current += dt;
      if (autoWaveDelayRef.current > 2.2 || p > 11.45) {
        triggerThousandLamps();
      }
    }

    if (agalFlamesRef.current) {
      const waveElapsed =
        lampsWaveStartedAt !== null ? (performance.now() - lampsWaveStartedAt) / 1000 : -1;
      const scrollWaveTime = p > 11.2 ? Math.max(0, (p - 11.2) * 8) : 0;
      const effectiveWave = Math.max(waveElapsed, lampsWaveStartedAt !== null ? scrollWaveTime : -1);

      if (effectiveWave < 0) {
        agalFlamesRef.current.visible = false;
        reducedWaveSettledRef.current = false;
      } else {
        agalFlamesRef.current.visible = true;
        if (!(reducedMotion && reducedWaveSettledRef.current)) {
          const waveSpeed = 6.2; // meters/sec
          let allLit = true;

          for (let i = 0; i < courtyardLamps.length; i++) {
            const lamp = courtyardLamps[i];
            const ignitionTime = lamp.dist / waveSpeed;
            const lit = effectiveWave >= ignitionTime;
            if (!lit) allLit = false;

            if (lit) {
              const flicker = reducedMotion ? 1 : 0.88 + Math.sin(t * 10 + i * 0.7) * 0.16;
              dummy.position.set(lamp.x, 0.19, lamp.z);
              dummy.rotation.set(0, 0, 0);
              dummy.scale.set(1, flicker, 1);
            } else {
              dummy.position.set(lamp.x, -5, lamp.z);
              dummy.rotation.set(0, 0, 0);
              dummy.scale.setScalar(0.001);
            }
            dummy.updateMatrix();
            agalFlamesRef.current.setMatrixAt(i, dummy.matrix);
          }
          agalFlamesRef.current.instanceMatrix.needsUpdate = true;

          if (allLit) {
            if (reducedMotion) reducedWaveSettledRef.current = true;
            if (!lampsWaveFinished) markThousandLampsFinished();
          }
        }
      }
    }
  });

  return (
    <group ref={groupRef}>
      {/* ==================== CHAPTER 7: MUHURTHAM KUTHUVILAKKU (z = -71) ==================== */}
      <group position={[0, 0, -71]}>
        {/* Kolam Ring Under Lamp */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <ringGeometry args={[1.2, 1.35, 32]} />
          <meshStandardMaterial color="#f5e7c9" />
        </mesh>

        {/* Brass Stand */}
        <mesh position={[0, 0.15, 0]}>
          <cylinderGeometry args={[0.35, 0.62, 0.3, 18]} />
          <meshStandardMaterial color="#cfa044" metalness={0.85} roughness={0.25} />
        </mesh>
        <mesh position={[0, 1.05, 0]}>
          <cylinderGeometry args={[0.09, 0.14, 1.6, 14]} />
          <meshStandardMaterial color="#dfaf52" metalness={0.88} roughness={0.22} />
        </mesh>
        {/* Oil Bowl */}
        <mesh position={[0, 1.88, 0]}>
          <cylinderGeometry args={[0.44, 0.2, 0.22, 16]} />
          <meshStandardMaterial color="#e4b65c" metalness={0.86} roughness={0.22} />
        </mesh>
        {/* Kalasam Top */}
        <mesh position={[0, 2.25, 0]}>
          <coneGeometry args={[0.14, 0.45, 12]} />
          <meshStandardMaterial color="#f2c464" metalness={0.9} roughness={0.2} />
        </mesh>

        {/* 5 Interactive Wicks */}
        {wickOffsets.map((pos, idx) => {
          const isLit = litWicks.includes(idx);
          return (
            <group
              key={idx}
              position={pos}
              onPointerOver={() => lightWick(idx)}
              onClick={(e) => {
                e.stopPropagation();
                templeAudio.unlock();
                lightWick(idx);
              }}
            >
              {/* Invisible generous hit sphere for easy mobile/pointer tapping */}
              <mesh visible={false}>
                <sphereGeometry args={[0.25, 8, 8]} />
                <meshBasicMaterial />
              </mesh>
              <mesh position={[0, -0.05, 0]}>
                <cylinderGeometry args={[0.04, 0.04, 0.1, 8]} />
                <meshStandardMaterial color="#3b2615" />
              </mesh>
              {isLit && (
                <mesh position={[0, 0.08, 0]}>
                  <coneGeometry args={[0.065, 0.22, 10]} />
                  <meshStandardMaterial
                    color="#fff0b3"
                    emissive="#ff9f24"
                    emissiveIntensity={3.2}
                  />
                </mesh>
              )}
            </group>
          );
        })}

        <pointLight
          position={[0, 2.4, 0.3]}
          color="#ffaa42"
          intensity={3 + litWicks.length * 3.5}
          distance={14}
        />
      </group>

      {/* ==================== CHAPTER 9: VENUE DIORAMA (x = -1.1, z = -96.2) ==================== */}
      <group position={[-1.1, 0, -96.2]}>
        {/* Turned Pedestal Table */}
        <mesh position={[0, 0.45, 0]}>
          <cylinderGeometry args={[0.8, 1.15, 0.9, 24]} />
          <meshStandardMaterial color="#2c160d" roughness={0.55} />
        </mesh>
        <mesh position={[0, 0.94, 0]}>
          <cylinderGeometry args={[1.38, 1.38, 0.08, 32]} />
          <meshStandardMaterial color="#d8a84e" metalness={0.82} roughness={0.28} />
        </mesh>

        {/* Rotatable Miniature Temple & Mandapam Diorama */}
        <group
          ref={dioramaRef}
          position={[0, 1.04, 0]}
          onPointerMove={(e) => {
            if (e.buttons > 0) {
              venueRotationRef.current += e.movementX * 0.014;
            }
          }}
        >
          {/* Base Slab */}
          <mesh position={[0, 0.06, 0]}>
            <boxGeometry args={[2.1, 0.12, 1.85]} />
            <meshStandardMaterial color="#9e8564" roughness={0.85} />
          </mesh>
          {/* Mini Striped Compound Walls */}
          <mesh position={[0, 0.26, 0.85]}>
            <boxGeometry args={[2.0, 0.28, 0.08]} />
            <meshStandardMaterial
              key={ritualTexturesArmed ? "stripe-1-armed" : "stripe-1-base"}
              map={stripeTex}
              color={stripeTex ? "#ffffff" : "#9b221e"}
            />
          </mesh>
          <mesh position={[-0.96, 0.26, 0]}>
            <boxGeometry args={[0.08, 0.28, 1.7]} />
            <meshStandardMaterial
              key={ritualTexturesArmed ? "stripe-2-armed" : "stripe-2-base"}
              map={stripeTex}
              color={stripeTex ? "#ffffff" : "#9b221e"}
            />
          </mesh>
          <mesh position={[0.96, 0.26, 0]}>
            <boxGeometry args={[0.08, 0.28, 1.7]} />
            <meshStandardMaterial
              key={ritualTexturesArmed ? "stripe-3-armed" : "stripe-3-base"}
              map={stripeTex}
              color={stripeTex ? "#ffffff" : "#9b221e"}
            />
          </mesh>
          {/* Mini Gopuram */}
          {[0, 1, 2, 3].map((tier) => (
            <mesh key={tier} position={[-0.45, 0.32 + tier * 0.34, -0.35]}>
              <boxGeometry args={[0.76 - tier * 0.12, 0.32, 0.56 - tier * 0.08]} />
              <meshStandardMaterial
                key={ritualTexturesArmed ? `tier-${tier}-armed` : `tier-${tier}-base`}
                map={tierTex}
                color={tierTex ? "#ffffff" : "#b99c7b"}
              />
            </mesh>
          ))}
          {/* Mini Kalyana Mandapam Hall */}
          <mesh position={[0.45, 0.45, -0.25]}>
            <boxGeometry args={[0.85, 0.45, 0.7]} />
            <meshStandardMaterial color="#8a7256" roughness={0.82} />
          </mesh>
          {/* Mini Temple Tank */}
          <mesh position={[0.45, 0.13, 0.42]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.7, 0.45]} />
            <meshStandardMaterial color="#2b6e7f" roughness={0.2} metalness={0.3} />
          </mesh>
          {/* Red Map Pin Marker */}
          <mesh position={[0.45, 0.92, -0.25]}>
            <sphereGeometry args={[0.1, 14, 14]} />
            <meshStandardMaterial color="#e04338" emissive="#c4281e" emissiveIntensity={0.6} />
          </mesh>
        </group>
        <pointLight position={[0.5, 3.2, 1.2]} color="#ffe1b0" intensity={8} distance={8} />
      </group>

      {/* ==================== CHAPTER 10: THE FEAST / VIRUNDHU (z = -107.2) ==================== */}
      <group position={[0, 0, -107.2]}>
        {/* Timber Table */}
        <mesh position={[0, 0.55, 0]}>
          <boxGeometry args={[4.4, 1.1, 2.5]} />
          <meshStandardMaterial
            key={ritualTexturesArmed ? "wood-armed" : "wood-base"}
            map={woodTex}
            color={woodTex ? "#ffffff" : "#4d2312"}
            roughness={0.55}
          />
        </mesh>

        {/* Brass Water Tumbler */}
        <mesh position={[1.75, 1.25, -0.65]}>
          <cylinderGeometry args={[0.11, 0.09, 0.3, 14]} />
          <meshStandardMaterial color="#d99f45" metalness={0.82} roughness={0.25} />
        </mesh>

        {/* Banana Leaf */}
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 1.12, 0.08]}
          onClick={(e) => {
            e.stopPropagation();
            templeAudio.unlock();
            serveNextDish();
          }}
        >
          <planeGeometry args={[2.95, 1.48]} />
          <meshStandardMaterial
            key={ritualTexturesArmed ? "banana-armed" : "banana-base"}
            map={bananaTex}
            color={bananaTex ? "#ffffff" : "#5a8e36"}
            roughness={0.48}
          />
        </mesh>

        {/* Served Dishes */}
        {FEAST_MENU.slice(0, servedDishesCount).map((dish) => {
          const x = dish.leafPos[0] * 1.25;
          const z = 0.08 + dish.leafPos[1] * 1.0;
          return (
            <group key={dish.id} position={[x, 1.15, z]}>
              {dish.shape === "rice" && (
                <>
                  <mesh position={[0, 0.05, 0]}>
                    <sphereGeometry args={[0.27, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
                    <meshStandardMaterial color={dish.color} roughness={0.85} />
                  </mesh>
                  <mesh position={[0, 0.16, 0]}>
                    <cylinderGeometry args={[0.1, 0.14, 0.03, 12]} />
                    <meshStandardMaterial color={dish.accent} roughness={0.3} />
                  </mesh>
                </>
              )}
              {dish.shape === "mound" && (
                <mesh position={[0, 0.02, 0]}>
                  <sphereGeometry args={[0.13, 12, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
                  <meshStandardMaterial color={dish.color} roughness={0.75} />
                </mesh>
              )}
              {dish.shape === "vada" && (
                <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
                  <torusGeometry args={[0.09, 0.045, 10, 16]} />
                  <meshStandardMaterial color={dish.color} roughness={0.7} />
                </mesh>
              )}
              {dish.shape === "appalam" && (
                <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
                  <circleGeometry args={[0.18, 20]} />
                  <meshStandardMaterial color={dish.color} roughness={0.65} />
                </mesh>
              )}
              {(dish.shape === "cup" || dish.shape === "sweet") && (
                <>
                  <mesh position={[0, 0.05, 0]}>
                    <cylinderGeometry args={[0.13, 0.1, 0.1, 14]} />
                    <meshStandardMaterial color="#3c2817" metalness={0.6} roughness={0.35} />
                  </mesh>
                  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.09, 0]}>
                    <circleGeometry args={[0.11, 14]} />
                    <meshStandardMaterial color={dish.color} roughness={0.35} />
                  </mesh>
                </>
              )}
              {dish.shape === "ladle" && (
                <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
                  <circleGeometry args={[0.2, 18]} />
                  <meshStandardMaterial color={dish.color} roughness={0.35} />
                </mesh>
              )}
            </group>
          );
        })}

        <pointLight position={[0, 3.6, 0.8]} color="#ffe2b5" intensity={9} distance={9} />
      </group>

      {/* ==================== CHAPTER 11: RSVP STONE SHRINE (z = -122) ==================== */}
      <group position={[0, 0, -122]}>
        {/* Shrine Columns & Roof */}
        <mesh position={[-2.9, 2.2, 0]}>
          <boxGeometry args={[0.7, 4.4, 0.9]} />
          <meshStandardMaterial color="#2f2018" roughness={0.88} />
        </mesh>
        <mesh position={[2.9, 2.2, 0]}>
          <boxGeometry args={[0.7, 4.4, 0.9]} />
          <meshStandardMaterial color="#2f2018" roughness={0.88} />
        </mesh>
        <mesh position={[0, 4.5, 0]}>
          <boxGeometry args={[6.8, 0.65, 1.3]} />
          <meshStandardMaterial color="#251812" roughness={0.88} />
        </mesh>
        {/* Backing Slab */}
        <mesh position={[0, 2.2, -0.35]}>
          <boxGeometry args={[5.4, 4.2, 0.25]} />
          <meshStandardMaterial color="#1d110e" roughness={0.92} />
        </mesh>
        {/* Flanking Lit Brass Lamps */}
        {[-2.3, 2.3].map((lx, i) => (
          <group key={i} position={[lx, 0, 0.7]}>
            <mesh position={[0, 0.8, 0]}>
              <cylinderGeometry args={[0.06, 0.2, 1.6, 12]} />
              <meshStandardMaterial color="#dfa94a" metalness={0.85} roughness={0.25} />
            </mesh>
            <mesh position={[0, 1.65, 0]}>
              <coneGeometry args={[0.08, 0.22, 10]} />
              <meshStandardMaterial color="#ffea9f" emissive="#ff9f26" emissiveIntensity={3} />
            </mesh>
          </group>
        ))}
        <pointLight position={[0, 2.8, 1.6]} color="#ffb866" intensity={9} distance={10} />
      </group>

      {/* ==================== CHAPTER 12: TEMPLE TANK & BLESSINGS SHRINE (z = -137) ==================== */}
      <group position={[0, 0, -137]}>
        {/* Shimmering Temple Tank Water */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
          <planeGeometry args={[24, 15]} />
          <meshStandardMaterial color="#16515c" roughness={0.18} metalness={0.45} />
        </mesh>

        {/* Central Pillared Shrine over Tank */}
        <group position={[0, 0, 0]}>
          <mesh position={[0, 0.45, 0]}>
            <boxGeometry args={[3.6, 0.9, 2.8]} />
            <meshStandardMaterial color="#7d6751" roughness={0.85} />
          </mesh>
          {[
            [-1.3, -1.0],
            [1.3, -1.0],
            [-1.3, 1.0],
            [1.3, 1.0],
          ].map(([px, pz], i) => (
            <mesh key={i} position={[px, 2.15, pz]}>
              <boxGeometry args={[0.38, 2.5, 0.38]} />
              <meshStandardMaterial color="#9b8368" roughness={0.84} />
            </mesh>
          ))}
          <mesh position={[0, 3.55, 0]}>
            <boxGeometry args={[4.0, 0.45, 3.2]} />
            <meshStandardMaterial color="#8c7358" roughness={0.84} />
          </mesh>
          <mesh position={[0, 4.0, 0]}>
            <sphereGeometry args={[0.9, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#9c8266" roughness={0.82} />
          </mesh>

          {/* Gold-framed Portrait inside Shrine */}
          <mesh position={[0, 2.1, 0.05]}>
            <boxGeometry args={[1.65, 2.15, 0.08]} />
            <meshStandardMaterial color="#dfb056" metalness={0.82} roughness={0.28} />
          </mesh>
          {blessingsTextureArmed ? (
            <Suspense fallback={<FallbackShrinePortrait />}>
              <ShrinePortrait />
            </Suspense>
          ) : (
            <FallbackShrinePortrait />
          )}
          <pointLight position={[0, 2.5, 1.4]} color="#ffd08a" intensity={9} distance={9} />
        </group>

        {/* Floating Blessing Lamps on the Water */}
        {blessingLamps.slice(0, 18).map((lamp, idx) => {
          const angle = idx * 2.1;
          const rad = 3.2 + (idx % 5) * 1.45;
          const x = Math.cos(angle) * rad * 1.6;
          const z = Math.sin(angle) * rad * 0.85;
          return (
            <group key={lamp.id} position={[x, 0.08, z]}>
              <mesh>
                <cylinderGeometry args={[0.14, 0.09, 0.08, 10]} />
                <meshStandardMaterial color="#a64b2a" roughness={0.6} />
              </mesh>
              <mesh position={[0, 0.12, 0]}>
                <coneGeometry args={[0.045, 0.14, 8]} />
                <meshStandardMaterial color="#ffea9e" emissive="#ff9c28" emissiveIntensity={3} />
              </mesh>
            </group>
          );
        })}

        {/* Falling Akshathai Rice & Petals Instanced Mesh */}
        <instancedMesh
          ref={petalMeshRef}
          args={[undefined, undefined, PETAL_COUNT]}
          position={[0, 0, 137]} // Particles use absolute world Z
          frustumCulled={false}
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="#f9dca4" emissive="#f4b553" emissiveIntensity={0.45} />
        </instancedMesh>
      </group>

      {/* ==================== CHAPTER 13: A THOUSAND LAMPS (z = -148..-164) ==================== */}
      <group>
        {/* Foreground Interactive Trigger Agal Deepam */}
        <group
          position={[0, 0.08, -148]}
          onClick={(e) => {
            e.stopPropagation();
            templeAudio.unlock();
            triggerThousandLamps();
          }}
        >
          <mesh>
            <cylinderGeometry args={[0.26, 0.16, 0.14, 14]} />
            <meshStandardMaterial color="#b24d29" roughness={0.65} />
          </mesh>
          <mesh position={[0, 0.2, 0]}>
            <coneGeometry args={[0.09, 0.28, 10]} />
            <meshStandardMaterial color="#fff0ab" emissive="#ff9f24" emissiveIntensity={3.4} />
          </mesh>
          <pointLight position={[0, 0.6, 0]} color="#ffaa42" intensity={6} distance={7} />
        </group>

        {/* Instanced Bowls & Ignition Wave Flames */}
        <instancedMesh ref={agalBowlsRef} args={[undefined, undefined, courtyardLamps.length]}>
          <cylinderGeometry args={[0.13, 0.08, 0.08, 8]} />
          <meshStandardMaterial color="#8f3d21" roughness={0.75} />
        </instancedMesh>

        <instancedMesh
          ref={agalFlamesRef}
          args={[undefined, undefined, courtyardLamps.length]}
          frustumCulled={false}
        >
          <coneGeometry args={[0.055, 0.17, 7]} />
          <meshStandardMaterial color="#ffefb3" emissive="#ff9d28" emissiveIntensity={3.2} />
        </instancedMesh>
      </group>
    </group>
  );
});
