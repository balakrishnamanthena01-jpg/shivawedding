"use client";

import React, { Suspense, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { CELEBRATIONS } from "@/lib/wedding-data";
import { useJourneyCore } from "@/lib/journey-store";
import { sampleCameraPose, sampleDaylight, CameraPose } from "./camera-path";
import { GopuramAndApproach, SkyDome, SkyLanterns } from "./scenes/SkyAndGopuramScene";
import { ThresholdAndHallScene } from "./scenes/ThresholdAndHallScene";
import { CourtyardStoryScene } from "./scenes/CourtyardStoryScene";
import { CourtyardRitualsScene } from "./scenes/CourtyardRitualsScene";

function CameraAndLightingController({
  initialDpr,
  onDprChange,
}: {
  initialDpr: number;
  onDprChange: (dpr: number) => void;
}) {
  const { camera, size } = useThree();
  const { progressRef, activeCelebrationIdxRef, reducedMotion } = useJourneyCore();

  const targetPose = useMemo<CameraPose>(
    () => ({
      position: new THREE.Vector3(0, 36, 58),
      target: new THREE.Vector3(0, 36, 26),
      fov: 50,
    }),
    []
  );
  const currentLookAt = useRef(new THREE.Vector3(0, 36, 26));

  const skyTop = useMemo(() => new THREE.Color("#29539b"), []);
  const skyBottom = useMemo(() => new THREE.Color("#9bc2e6"), []);
  const fogColor = useMemo(() => new THREE.Color("#9bc2e6"), []);
  const sunColor = useMemo(() => new THREE.Color("#fff2d6"), []);
  const lightingState = useMemo(
    () => ({
      skyTop,
      skyBottom,
      fogColor,
      fogNear: 24,
      fogFar: 115,
      ambientIntensity: 0.85,
      sunColor,
      sunIntensity: 1.5,
    }),
    [skyTop, skyBottom, fogColor, sunColor]
  );

  const ambientRef = useRef<THREE.AmbientLight>(null);
  const sunRef = useRef<THREE.DirectionalLight>(null);
  const fogRef = useRef<THREE.Fog>(null);

  // Sustained frame-time DPR adaptation
  const slowFrames = useRef(0);
  const fastFrames = useRef(0);
  const currentDpr = useRef(initialDpr);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const p = progressRef.current;
    const aspect = size.width / Math.max(1, size.height);

    // Adaptive DPR only after sustained heavy frame drops — keep Retina clarity intact
    if (delta > 0.048) {
      slowFrames.current += 1;
      fastFrames.current = 0;
      if (slowFrames.current > 45 && currentDpr.current > 1.35) {
        currentDpr.current = Math.max(1.35, currentDpr.current - 0.15);
        onDprChange(currentDpr.current);
        slowFrames.current = 0;
      }
    } else if (delta < 0.022) {
      fastFrames.current += 1;
      slowFrames.current = 0;
      const nativeCap = typeof window !== "undefined" ? Math.min(2, window.devicePixelRatio || 1.5) : 2;
      const maxDpr = size.width < 768 ? Math.min(1.75, nativeCap) : nativeCap;
      if (fastFrames.current > 60 && currentDpr.current < maxDpr) {
        currentDpr.current = Math.min(maxDpr, currentDpr.current + 0.25);
        onDprChange(currentDpr.current);
        fastFrames.current = 0;
      }
    }

    // Sample camera path
    sampleCameraPose(p, aspect, targetPose);
    const dampSpeed = reducedMotion ? 25 : 6.5;
    camera.position.x = THREE.MathUtils.damp(camera.position.x, targetPose.position.x, dampSpeed, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, targetPose.position.y, dampSpeed, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, targetPose.position.z, dampSpeed, dt);

    currentLookAt.current.x = THREE.MathUtils.damp(currentLookAt.current.x, targetPose.target.x, dampSpeed, dt);
    currentLookAt.current.y = THREE.MathUtils.damp(currentLookAt.current.y, targetPose.target.y, dampSpeed, dt);
    currentLookAt.current.z = THREE.MathUtils.damp(currentLookAt.current.z, targetPose.target.z, dampSpeed, dt);
    camera.lookAt(currentLookAt.current);

    if (camera instanceof THREE.PerspectiveCamera) {
      const nextFov = THREE.MathUtils.damp(camera.fov, targetPose.fov, dampSpeed, dt);
      if (Math.abs(nextFov - camera.fov) > 0.02) {
        camera.fov = nextFov;
        camera.updateProjectionMatrix();
      }
    }

    // Daylight + celebration courtyard tint interpolation
    const tint = CELEBRATIONS[activeCelebrationIdxRef.current]?.courtyardTint ?? null;
    sampleDaylight(p, tint, lightingState);

    if (ambientRef.current) {
      ambientRef.current.intensity = lightingState.ambientIntensity;
    }
    if (sunRef.current) {
      sunRef.current.color.copy(lightingState.sunColor);
      sunRef.current.intensity = lightingState.sunIntensity;
    }
    if (fogRef.current) {
      fogRef.current.color.copy(lightingState.fogColor);
      fogRef.current.near = lightingState.fogNear;
      fogRef.current.far = lightingState.fogFar;
    }
  });

  return (
    <>
      <fog ref={fogRef} attach="fog" args={["#9bc2e6", 24, 115]} />
      <ambientLight ref={ambientRef} intensity={0.85} color="#fff6e6" />
      <directionalLight
        ref={sunRef}
        position={[18, 32, 24]}
        intensity={1.5}
        color="#fff2d6"
      />
      <SkyDome skyTop={skyTop} skyBottom={skyBottom} />
    </>
  );
}

export const TempleWorldCanvas = React.memo(function TempleWorldCanvas() {
  const { pointerRef, unlockFirstGesture } = useJourneyCore();
  const [dpr, setDpr] = useState(() => {
    if (typeof window === "undefined") return 1.5;
    const nativeDpr = window.devicePixelRatio || 1.5;
    return window.innerWidth < 768 ? Math.min(1.75, nativeDpr) : Math.min(2, nativeDpr);
  });

  return (
    <div
      className="fixed inset-0 z-0"
      onPointerMove={(e) => {
        const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
        const ny = -((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
        pointerRef.current.nx = nx;
        pointerRef.current.ny = ny;
      }}
      onPointerDown={() => {
        pointerRef.current.down = true;
        unlockFirstGesture();
      }}
      onPointerUp={() => {
        pointerRef.current.down = false;
      }}
    >
      <Canvas
        dpr={dpr}
        camera={{ position: [0, 36, 58], fov: 50, near: 0.1, far: 450 }}
        gl={{
          antialias: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
        }}
      >
        <CameraAndLightingController initialDpr={dpr} onDprChange={setDpr} />
        <SkyLanterns />
        <GopuramAndApproach />
        <ThresholdAndHallScene />
        <Suspense fallback={null}>
          <CourtyardStoryScene />
          <CourtyardRitualsScene />
        </Suspense>
      </Canvas>
    </div>
  );
});
