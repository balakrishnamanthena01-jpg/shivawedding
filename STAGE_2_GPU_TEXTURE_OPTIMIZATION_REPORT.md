# Stage 2 — GPU Texture Optimization Report (B2)

## Checkpoints & Safety

- **Baseline checkpoint**: `12b7c8a` (`chore: baseline checkpoint before Stage 1 image optimization`)
- **Stage 1 checkpoint**: `272384b` (`perf(stage-1): convert images to WebP with explicit dimensions and lazy loading`)
- **Backup assets**: All 9 original `.png` files in `public/images/` remain untouched on disk alongside the Stage 1 `.webp` assets.
- **Scope**: Only **B2** (GPU texture loading & canvas texture generation) was modified; B3–B10 were left untouched.

---

## Files Changed

1. [src/components/three/procedural-textures.ts](file:///Users/balakrishna/wedding%20template/src/components/three/procedural-textures.ts)
   - Added `canvasCache` (`cachedCanvas`) so repeated calls to `getStoneFloorTexture(repeatX, repeatY)` and `getStripedWallTexture(repeatX)` share a single pre-drawn `HTMLCanvasElement` instead of re-running pixel loops (`2400` stone grain iterations per instance) on CPU.
2. [src/components/three/scenes/ThresholdAndHallScene.tsx](file:///Users/balakrishna/wedding%20template/src/components/three/scenes/ThresholdAndHallScene.tsx)
   - Deferred `getStoneFloorTexture`, `getOlaiTexture`, and `getFamilyScrollTexture("groom" | "bride")` generation via a one-way `hallTexturesArmed` latch triggered in `useFrame` once `progress >= 0.35` (approaching Threshold / Hall, well ahead of visibility at `progress > 0.6`).
   - Added `key` transitions on `<meshStandardMaterial>` so Three.js compiles the `USE_MAP` shader cleanly when textures arm, with matching base stone/parchment/maroon colors before arming.
3. [src/components/three/scenes/CourtyardStoryScene.tsx](file:///Users/balakrishna/wedding%20template/src/components/three/scenes/CourtyardStoryScene.tsx)
   - Isolated `useLoader(TextureLoader, photoUrl)` inside `<PhotoSurface>` wrapped in `<Suspense fallback={<FallbackPhotoSurface />}>` so WebP story textures never suspend the opening `<Canvas>`.
   - Gated story photo textures and courtyard `stoneTex` behind a one-way `storyTexturesArmed` latch at `progress >= 1.5` (Gopuram Ascent — 2.5 chapters before `Our Story` at `progress = 4.0`, ahead of courtyard visibility at `progress > 2.8`).
4. [src/components/three/scenes/CourtyardRitualsScene.tsx](file:///Users/balakrishna/wedding%20template/src/components/three/scenes/CourtyardRitualsScene.tsx)
   - Isolated `useLoader(TextureLoader, "/images/story/story-4.webp")` inside `<ShrinePortrait>` wrapped in `<Suspense fallback={<FallbackShrinePortrait />}>`.
   - Gated `ShrinePortrait` behind a one-way `blessingsTextureArmed` latch at `progress >= 7.0` (3 full chapters ahead of Chapter 10 `Shower Your Blessings`).
   - Gated procedural `bananaTex`, `woodTex`, `tierTex`, and `stripeTex` behind a one-way `ritualTexturesArmed` latch at `progress >= 3.8` (ahead of `CourtyardRitualsScene` visibility at `progress > 4.4`).
5. [src/components/three/TempleWorldCanvas.tsx](file:///Users/balakrishna/wedding%20template/src/components/three/TempleWorldCanvas.tsx)
   - Wrapped `<CourtyardStoryScene />` and `<CourtyardRitualsScene />` in `<Suspense fallback={null}>` inside `<Canvas>` as a defensive boundary so `SkyLanterns` and `GopuramAndApproach` can never be suspended by downstream scenes.

---

## Original vs. Optimized Texture-Loading Behavior

### Before (Startup at `progress = -1`, Lantern Opening)
- **4 WebP photo textures loaded eagerly via `useLoader`**: `story-1.webp` (`1200×896`), `story-2.webp` (`896×1200`), `story-3.webp` (`1200×896`), `story-4.webp` (`896×1200`) — ~`658 KB` compressed WebP network requests and **~22.8 MB** uncompressed RGBA + mipmap GPU memory allocated immediately on mount, while suspending R3F `<Canvas>` until all 4 finished decoding.
- **10 procedural `CanvasTexture` builds ran synchronously on mount**: including `olaiTex` (`1024×256`), `groomScrollTex` (`768×1024`), `brideScrollTex` (`768×1024`), `bananaTex` (`1024×512`), `woodTex` (`512×512`), and 3 separate `512×512` stone floor canvas renders (**~14 MB** GPU memory for later-chapter procedural textures + repeated CPU canvas loops).

### After (Progressive Approach-Triggered Loading)
- **At initial load (`progress = -1`, Lantern Opening)**:
  - **0 network image textures** are requested by WebGL (`0 KB` WebGL image fetch, **0 MB** photo VRAM).
  - Only the 3 approach/gopuram procedural canvases (`stoneTex` `512×512`, `stripeTex` `256×256`, `tierTex` `512×512`, **~3.15 MB** VRAM) initialize immediately.
- **On approach (`progress >= 0.35`)**: `ThresholdAndHallScene` arms `stoneTex` (shared base canvas), `olaiTex`, `groomScrollTex`, and `brideScrollTex` before visibility (`p > 0.6`).
- **On Gopuram ascent (`progress >= 1.5`)**: `CourtyardStoryScene` arms `story-1..4.webp` inside isolated `<Suspense>` frames (`2.5` chapters ahead of Chapter 4 `Our Story`).
- **On Courtyard transition (`progress >= 3.8`)**: `CourtyardRitualsScene` arms `bananaTex`, `woodTex`, `tierTex`, and `stripeTex` before visibility (`p > 4.4`).
- **On Venue chapter (`progress >= 7.0`)**: `CourtyardRitualsScene` arms `ShrinePortrait` (`story-4.webp`) inside `<Suspense>` (`3` chapters ahead of `Shower Your Blessings`).
- **Reverse scrolling & chapter jumps**: All armed latches are **one-way** (`false → true` once) and cached in Three.js `TextureLoader` / `procedural-textures` maps, so scrolling backward or jumping via the chapter menu never unloads, re-suspends, or causes texture flicker.

---

## Build & Verification Results

- **TypeScript (`npx tsc --noEmit`)**: Passed (`0` errors).
- **Production build (`npm run build`)**: Passed cleanly (`/` `314 kB`, First Load JS `417 kB`, `/api/blessings` and `/api/rsvp` dynamic routes intact).
- **Backup verification**: `9` original `.png` backup files verified present in `public/images/`.
- **Local HTTP check (`next start -p 3001`)**: `http://localhost:3001/`, `http://localhost:3001/api/blessings`, and `http://localhost:3001/images/story/story-4.webp` all responded `HTTP 200`.

### Visual & Functional Regression Check / Limitations
- **Static & architecture verification**: Scene geometry, UVs, material roughness/metalness, lighting, camera keyframes, chapter visibility thresholds, audio, gallery modal, RSVP, and blessings logic were preserved unchanged.
- **Automated live browser WebGL/console testing**: Not executed in this environment because `lighthouse`, `google-chrome`, and Chrome DevTools (`DevToolsActivePort`) are unavailable here. Live WebGL console verification across forward/backward scrolling and chapter jumps remains to be visually confirmed in a desktop/mobile browser.

---

## Remaining Risks & Queued Work

- Direct menu jump straight from Lantern Opening (`p = -1`) to Chapter 10 (`Blessings`) before `story-4.webp` finishes decoding will briefly show `<FallbackShrinePortrait />` (`#422a1d` matte plane) inside the gold frame until the `144.9 KB` WebP resolves (does not block `<Canvas>` or other scenes).
- Remaining bottlenecks **B3–B10** (`JourneyProvider` re-renders, scroll/GSAP ticker loop, `CelebrationsOverlay` mousemove tilts, `240×2` per-frame agal matrix updates, 64 Kolam draw calls, bundle code-splitting, external font CSS) were intentionally left untouched in Stage 2.
