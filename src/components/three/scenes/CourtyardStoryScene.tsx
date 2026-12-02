"use client";

import React, { Suspense, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import { TextureLoader } from "three";
import { STORY_MOMENTS } from "@/lib/wedding-data";
import { getStoneFloorTexture } from "../procedural-textures";
import { useJourneyCore } from "@/lib/journey-store";
import { templeAudio } from "@/lib/audio";

function FallbackPhotoSurface() {
  return (
    <mesh position={[0, 0, 0.046]}>
      <planeGeometry args={[1.82, 1.32]} />
      <meshStandardMaterial color="#422a1d" roughness={0.65} />
    </mesh>
  );
}

function PhotoSurface({ photoUrl }: { photoUrl: string }) {
  const tex = useLoader(TextureLoader, photoUrl);
  const { gl } = useThree();
  useMemo(() => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(16, gl.capabilities.getMaxAnisotropy());
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
  }, [tex, gl]);
  return (
    <mesh position={[0, 0, 0.046]}>
      <planeGeometry args={[1.82, 1.32]} />
      <meshStandardMaterial map={tex} roughness={0.45} />
    </mesh>
  );
}

function HangingPhotoFrame({
  photoUrl,
  position,
  index,
  texturesArmed,
  onSelect,
}: {
  photoUrl: string;
  position: [number, number, number];
  index: number;
  texturesArmed: boolean;
  onSelect: (idx: number) => void;
}) {
  const frameRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);
  const swayOffset = useRef(0);
  const swayVel = useRef(0);

  useFrame(({ clock }, delta) => {
    if (!frameRef.current) return;
    const dt = Math.min(delta, 0.05);
    const wind = Math.sin(clock.getElapsedTime() * 1.1 + index * 1.4) * 0.03;
    const accel = -22 * swayOffset.current - 3 * swayVel.current;
    swayVel.current += accel * dt;
    swayOffset.current += swayVel.current * dt;
    frameRef.current.rotation.z = wind + swayOffset.current;
  });

  return (
    <group position={position}>
      {/* Hanging wires */}
      <mesh position={[-0.6, 0.85, 0]}>
        <cylinderGeometry args={[0.01, 0.01, 1.2, 6]} />
        <meshStandardMaterial color="#d8b878" metalness={0.6} roughness={0.4} />
      </mesh>
      <mesh position={[0.6, 0.85, 0]}>
        <cylinderGeometry args={[0.01, 0.01, 1.2, 6]} />
        <meshStandardMaterial color="#d8b878" metalness={0.6} roughness={0.4} />
      </mesh>

      <group
        ref={frameRef}
        onPointerOver={() => {
          setHovered(true);
          swayVel.current += 0.8;
        }}
        onPointerOut={() => setHovered(false)}
        onPointerMove={(e) => {
          if (e.buttons > 0) {
            swayVel.current += e.movementX * 0.03;
          }
        }}
        onClick={(e) => {
          e.stopPropagation();
          templeAudio.unlock();
          templeAudio.playSoftTap(540);
          onSelect(index);
        }}
      >
        {/* Brass Frame */}
        <mesh>
          <boxGeometry args={[2.0, 1.5, 0.08]} />
          <meshStandardMaterial
            color={hovered ? "#f5cf7a" : "#c89643"}
            emissive={hovered ? "#d49b3b" : "#000000"}
            emissiveIntensity={hovered ? 0.35 : 0}
            metalness={0.8}
            roughness={0.3}
          />
        </mesh>
        {/* Photo plane */}
        {texturesArmed ? (
          <Suspense fallback={<FallbackPhotoSurface />}>
            <PhotoSurface photoUrl={photoUrl} />
          </Suspense>
        ) : (
          <FallbackPhotoSurface />
        )}
      </group>
    </group>
  );
}

export const CourtyardStoryScene = React.memo(function CourtyardStoryScene() {
  const { progressRef, openGallery, setCurrentStoryMoment } = useJourneyCore();
  const groupRef = useRef<THREE.Group>(null);
  const [storyTexturesArmed, setStoryTexturesArmed] = useState(false);
  const storyArmedRef = useRef(false);
  const stoneTex = useMemo(
    () => (storyTexturesArmed ? getStoneFloorTexture(14, 24) : undefined),
    [storyTexturesArmed]
  );
  const lastMomentRef = useRef<number>(-1);

  useFrame(() => {
    if (!groupRef.current) return;
    const p = progressRef.current;
    if (!storyArmedRef.current && p >= 1.5) {
      storyArmedRef.current = true;
      setStoryTexturesArmed(true);
    }
    // Courtyard architecture spans chapters 4..12 (-34 to -168)
    groupRef.current.visible = p > 2.8;

    if (p >= 4.0 && p <= 5.0) {
      const storyP = Math.max(0, Math.min(0.999, p - 4.0));
      const idx = Math.floor(storyP * STORY_MOMENTS.length);
      if (idx !== lastMomentRef.current) {
        lastMomentRef.current = idx;
        setCurrentStoryMoment(idx);
      }
    }
  });

  const framePositions: [number, number, number][] = useMemo(
    () => [
      [-4.2, 2.85, -47.5],
      [-1.4, 2.85, -49.5],
      [1.4, 2.85, -51.5],
      [4.2, 2.85, -53.5],
    ],
    []
  );

  const garlandBeads = useMemo(() => {
    return Array.from({ length: 28 }, (_, i) => {
      const t = i / 27;
      const x = -7.2 + t * 14.4;
      const sag = Math.sin(t * Math.PI) * -0.45;
      return {
        pos: [x, 4.35 + sag, -47.2 - t * 6.4] as [number, number, number],
        isMarigold: i % 5 === 0,
      };
    });
  }, []);

  const sideColonadeZ = useMemo(() => Array.from({ length: 16 }, (_, i) => -38 - i * 8), []);

  return (
    <group ref={groupRef}>
      {/* Main Temple Courtyard Stone Floor (z = -34 to -170) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, -102]} receiveShadow>
        <planeGeometry args={[46, 140]} />
        <meshStandardMaterial
          key={storyTexturesArmed ? "courtyard-stone-armed" : "courtyard-stone-base"}
          map={stoneTex}
          color={stoneTex ? "#ffffff" : "#6c5746"}
          roughness={0.85}
        />
      </mesh>

      {/* Left & Right Colonnaded Courtyard Walls */}
      {sideColonadeZ.map((z, i) => (
        <React.Fragment key={i}>
          {[-14, 14].map((x, s) => (
            <group key={s} position={[x, 0, z]}>
              <mesh position={[0, 2.2, 0]}>
                <boxGeometry args={[0.75, 4.4, 0.75]} />
                <meshStandardMaterial color="#4c392c" roughness={0.9} />
              </mesh>
              <mesh position={[s === 0 ? -1.4 : 1.4, 2.4, 0]}>
                <boxGeometry args={[0.6, 4.8, 8.0]} />
                <meshStandardMaterial color="#3c2b21" roughness={0.92} />
              </mesh>
              {/* Hanging tiny courtyard corridor diya */}
              <mesh position={[0, 3.3, 0]}>
                <sphereGeometry args={[0.08, 8, 8]} />
                <meshStandardMaterial color="#ffd584" emissive="#ff9f36" emissiveIntensity={1.5} />
              </mesh>
            </group>
          ))}
        </React.Fragment>
      ))}

      {/* Jasmine & Marigold Garland + Brass Photo Frames (Chapter 4: Our Story) */}
      <group>
        {garlandBeads.map((b, i) => (
          <mesh key={i} position={b.pos}>
            <sphereGeometry args={[b.isMarigold ? 0.14 : 0.09, 8, 8]} />
            <meshStandardMaterial
              color={b.isMarigold ? "#ea8e21" : "#f7f3e6"}
              roughness={0.65}
            />
          </mesh>
        ))}

        {STORY_MOMENTS.map((m, idx) => (
          <HangingPhotoFrame
            key={m.id}
            photoUrl={m.photo}
            position={framePositions[idx]}
            index={idx}
            texturesArmed={storyTexturesArmed}
            onSelect={openGallery}
          />
        ))}
      </group>
    </group>
  );
});
