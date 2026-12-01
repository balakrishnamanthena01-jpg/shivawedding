# Stage 4 — GPU & Animation Optimization Report (B7)

## 1. Executive Summary

Stage 4 eliminated redundant per-frame `InstancedMesh` matrix computations and GPU buffer uploads, consolidated the Threshold Kolam from **64** separate meshes/materials/geometries into **2** `InstancedMesh` draw calls (`-62` draw calls), and removed per-frame heap/closure allocations inside `useFrame` and `sampleDaylight`—while preserving every scene geometry, material, texture, lighting curve, camera path, and animation behavior intact.

---

## 2. Files Inspected

- [src/components/three/TempleWorldCanvas.tsx](file:///Users/balakrishna/wedding%20template/src/components/three/TempleWorldCanvas.tsx)
- [src/components/three/camera-path.ts](file:///Users/balakrishna/wedding%20template/src/components/three/camera-path.ts)
- [src/components/three/procedural-textures.ts](file:///Users/balakrishna/wedding%20template/src/components/three/procedural-textures.ts)
- [src/components/three/scenes/SkyAndGopuramScene.tsx](file:///Users/balakrishna/wedding%20template/src/components/three/scenes/SkyAndGopuramScene.tsx)
- [src/components/three/scenes/ThresholdAndHallScene.tsx](file:///Users/balakrishna/wedding%20template/src/components/three/scenes/ThresholdAndHallScene.tsx)
- [src/components/three/scenes/CourtyardStoryScene.tsx](file:///Users/balakrishna/wedding%20template/src/components/three/scenes/CourtyardStoryScene.tsx)
- [src/components/three/scenes/CourtyardRitualsScene.tsx](file:///Users/balakrishna/wedding%20template/src/components/three/scenes/CourtyardRitualsScene.tsx)

---

## 3. Original Performance Problems (Observed)

1. **Static `agalBowlsRef` (`240` instances) recalculated every frame (`CourtyardRitualsScene.tsx`)**: Whenever `progress > 4.4` (Chapters 5–12), `useFrame` computed and uploaded `240` static terracotta bowl matrices (`setMatrixAt` + `instanceMatrix.needsUpdate = true`) every frame despite fixed `[lamp.x, 0.06, lamp.z]` positions.
2. **Inactive `agalFlamesRef` (`240` instances) uploaded every frame before ignition (`CourtyardRitualsScene.tsx`)**: Across Chapters 5–10 (before the ignition wave started, `effectiveWave < 0`), `useFrame` still looped `240` times writing hidden matrices (`y = -5, scale = 0.001`) and uploading the GPU buffer every frame, and continued updating when `reducedMotion && allLit`.
3. **Idle `petalMeshRef` (`90` instances) uploaded every frame (`CourtyardRitualsScene.tsx`)**: Across Chapters 5–12 even with zero active Akshathai bursts, `useFrame` looped `90` times writing hidden matrices and uploading `instanceMatrix` every frame.
4. **Static `SkyLanterns` (`34` instances) uploaded every frame under `reducedMotion` (`SkyAndGopuramScene.tsx`)**: When `reducedMotion` was active (`t = 0`), `useFrame` still recomputed and re-uploaded all `34` matrices every frame.
5. **`64` individual Kolam meshes (`ThresholdAndHallScene.tsx`)**: `16` pulli dots + `48` stroke segments each rendered as an independent `<mesh>` with its own geometry and `<meshStandardMaterial>` (`64` draw calls, `64` geometries, `64` materials), with all `48` stroke meshes toggled per frame.
6. **Per-frame heap & closure allocations in `useFrame`**:
   - `TempleWorldCanvas.tsx`: created a fresh `lightingState` object every frame.
   - `camera-path.ts`: allocated `new THREE.Color("#a84b3e")` (Chapter 5 dusk) and `new THREE.Color(celebrationTintHex)` (Chapter 6) every frame inside `sampleDaylight()`.
   - `ThresholdAndHallScene.tsx`: allocated a `[0, 1]` array and `.forEach(...)` closures for bells and aisle lamp flames every frame.

---

## 4. Exact Changes Implemented

- Moved static `agalBowlsRef` (`240`), `pulliInstancedRef` (`16`), and `kolamInstancedRef` (`48`) matrix initialization into `useLayoutEffect` with `computeBoundingSphere()`.
- Gated `petalMeshRef` (`90`) updates behind `hadNewBursts || particlesActiveRef.current` and `visible = anyActive`.
- Gated `agalFlamesRef` (`240`) updates behind `effectiveWave >= 0` (`visible = false` prior to wave start) and settled `reducedMotion && allLit` state.
- Gated `SkyLanterns` (`34`) updates once when `reducedMotion === true`.
- Replaced `lightingState` per-frame literal in `TempleWorldCanvas.tsx` with `useMemo`; hoisted `DUSK_HORIZON_WARM` and `_tintColor` in `camera-path.ts`; replaced `.forEach` closures in `ThresholdAndHallScene.tsx` with indexed `for` loops.

---

## 5. `InstancedMesh` Optimization Details

| InstancedMesh | Count | Classification | Before (`useFrame`) | After |
| --- | --- | --- | --- | --- |
| `agalBowlsRef` | 240 | Static | 240 matrix builds + GPU upload every frame (`p > 4.4`) | Uploaded once in `useLayoutEffect`; `0` work in `useFrame` |
| `agalFlamesRef` | 240 | Chapter-active dynamic | 240 matrix builds + GPU upload every frame (`p > 4.4`) | `visible = false` & skipped until wave starts; skips re-upload once `reducedMotion && allLit` |
| `petalMeshRef` | 90 | Event-driven dynamic | 90 matrix builds + GPU upload every frame (`p > 4.4`) | `visible = false` & skipped unless bursts/particles are active |
| `SkyLanterns` | 34 | Dynamic (`!reducedMotion`) / Static (`reducedMotion`) | 34 matrix builds + GPU upload every frame (`p < 1.6`) | Dynamic when `!reducedMotion`; uploaded once when `reducedMotion` |
| `pulliInstancedRef` | 16 | Static (new) | 16 separate `<mesh>` draw calls | 1 `InstancedMesh` uploaded once in `useLayoutEffect` |
| `kolamInstancedRef` | 48 | Prefix-reveal static geometry (new) | 48 separate `<mesh>` draw calls | 1 `InstancedMesh` baked once; prefix count updated via `.count` |

---

## 6. Kolam Optimization Details

- **Compatibility verified**: All `16` pulli dots share `circleGeometry(0.045, 10)` and `meshStandardMaterial({ color: "#fbf6ea", emissive: "#f4e6c4", emissiveIntensity: 0.35 })`. All `48` stroke segments share `planeGeometry(1, 0.055)` (with X-scale `seg.len`) and `meshStandardMaterial({ color: "#fcf8ee", emissive: "#fff0cb", emissiveIntensity: 0.4 })`, identical Euler order (`XYZ`: `[-Math.PI / 2, 0, seg.rotY]`), and monotonic prefix reveal (`i / 48 <= activeReveal`).
- **Implementation**: Baked all `16` dot matrices and `48` stroke matrices once in `useLayoutEffect` and controlled stroke reveal via `kolamInstancedRef.current.count = Math.min(kolamSegments.length, Math.floor(activeReveal * kolamSegments.length + 1e-9) + 1)`.
- **Draw-call & resource reduction (architectural)**: `64` Kolam meshes/geometries/materials → **2** `InstancedMesh` draw calls (`-62` draw calls).

---

## 7. Before / After Measurements

- **Code-level & Structural (Observed)**:
  - Kolam draw calls: **64 → 2** (`-96.9%`).
  - Static per-frame `InstancedMesh` matrix writes across Chapters 5–10 (idle particles + unlit agal bowls/flames): **570 matrices/frame** (`240 + 240 + 90`) → **0 matrices/frame** while idle/pre-wave.
  - Per-frame `new THREE.*` / `.forEach` allocations inside `useFrame` & `sampleDaylight`: **0** remaining (verified via `grep -rnE "new THREE\.|forEach" src/components/three/`).
- **Runtime WebGL GPU Profiling**: Not measured in a live browser (Chrome DevTools / WebGL inspector unavailable in this environment; frame time, FPS, and VRAM numbers are intentionally not fabricated).

---

## 8. TypeScript & Production Build Results

- `npx tsc --noEmit`: Passed (`0` errors).
- `rm -rf .next && npm run build`: Passed cleanly (`/` `315 kB`, First Load JS `418 kB`, `/api/blessings` and `/api/rsvp` dynamic routes intact).

---

## 9. HTTP Verification Results

Tested against live production server (`next start -p 3001`):
- `GET http://localhost:3001/` → `HTTP 200`
- `GET http://localhost:3001/api/blessings` → `HTTP 200` (valid JSON, `count: 2202`)
- `POST http://localhost:3001/api/rsvp` → `HTTP 200` (`{"accepted":true,...}`; temporary test file cleaned afterwards)

---

## 10. Visual Testing Status

- **Live browser / GPU visual inspection**: Not performed in this environment because `google-chrome`, `lighthouse`, and Chrome DevTools (`DevToolsActivePort`) are unavailable here.

---

## 11. Unverified Risks & Limitations

- Live WebGL rendering of `InstancedMesh` Kolam (`Euler` rotation `[-Math.PI/2, 0, seg.rotY]` + `scale.x = seg.len`), `agalBowlsRef`, `agalFlamesRef`, and `petalMeshRef` across Chapters 2–12 has not yet been visually inspected in Chrome/Safari.
- Remaining bottlenecks **B5, B6, B8, B9, B10** were strictly untouched per Stage 4 scope.

---

## 12. Files Changed

- [src/components/three/TempleWorldCanvas.tsx](file:///Users/balakrishna/wedding%20template/src/components/three/TempleWorldCanvas.tsx)
- [src/components/three/camera-path.ts](file:///Users/balakrishna/wedding%20template/src/components/three/camera-path.ts)
- [src/components/three/scenes/SkyAndGopuramScene.tsx](file:///Users/balakrishna/wedding%20template/src/components/three/scenes/SkyAndGopuramScene.tsx)
- [src/components/three/scenes/ThresholdAndHallScene.tsx](file:///Users/balakrishna/wedding%20template/src/components/three/scenes/ThresholdAndHallScene.tsx)
- [src/components/three/scenes/CourtyardRitualsScene.tsx](file:///Users/balakrishna/wedding%20template/src/components/three/scenes/CourtyardRitualsScene.tsx)
- [STAGE_4_GPU_ANIMATION_OPTIMIZATION_REPORT.md](file:///Users/balakrishna/wedding%20template/STAGE_4_GPU_ANIMATION_OPTIMIZATION_REPORT.md)

---

## 13. Git Commit Hash

- Stage 4 code commit: `48bd6ff` (`perf(stage-4): eliminate static InstancedMesh uploads, instance Kolam, and remove per-frame allocations`)

---

## 14. Visual Fidelity Confirmation

Confirmed: no temple geometry, textures, materials, colors, lighting, fog, camera paths, object transforms, chapter timings, audio, gallery, RSVP, or blessings functionality were intentionally altered.
