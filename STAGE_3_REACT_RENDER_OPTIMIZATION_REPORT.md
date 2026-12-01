# Stage 3 — React Render Optimization Report (B3 & B4)

## Checkpoints & Safety

- **Baseline checkpoint**: `12b7c8a` (`chore: baseline checkpoint before Stage 1 image optimization`)
- **Stage 1 checkpoint**: `272384b` (`perf(stage-1): convert images to WebP with explicit dimensions and lazy loading`)
- **Stage 2 checkpoint**: `9dd8a62` (`perf(stage-2): progressive 3D texture loading and Suspense isolation`)
- **Scope**: Only **B3** (JourneyContext, scroll/GSAP loop, React re-renders) and **B4** (`CelebrationsOverlay` mousemove tilt state) were modified. Stage 2 texture loading and B5–B10 were untouched.

---

## B3 & B4 Findings & Root Causes Addressed

### B3 — Monolithic Context & Redundant Scroll/GSAP Loop
1. **Unmemoized monolithic `JourneyContext`**: `JourneyProvider` previously recreated a single `value={{ ... }}` object on every state update combining high-frequency mutable refs/callbacks with every chapter's React state (`activeChapterIndex`, `kolamProgressUi`, `currentStoryMoment`, `galleryOpen`, `litWicks`, `activeCelebrationIdx`, `servedDishesCount`, `blessingsCount`, `blessingLamps`, `lampsWaveStartedAt`, `lampsWaveFinished`, `muted`, `introPhase`). Every interaction anywhere re-rendered the entire `TempleWorldCanvas`, all 4 WebGL scenes, `NavigationChrome`, and all 12 HTML sections.
2. **Canvas subscribed to Celebration hover state**: `CameraAndLightingController` subscribed to React state `activeCelebrationIdx` solely to read `courtyardTint` inside `useFrame`.
3. **Idle per-frame `computeRailPosition` & duplicate scroll listeners**: `WeddingJourneyDocument` registered both `gsap.ticker.add(tick)` and `window.addEventListener("scroll", updateProgress)` simultaneously, running `computeRailPosition(window.scrollY, ...)` on every frame even when `scrollY` was unchanged.
4. **Root document subscribed to chapter-local UI states**: `WeddingJourneyDocument` subscribed directly to `introPhase`, `kolamProgressUi`, and `currentStoryMoment`, causing all 12 chapter sections to re-render when tracing the Kolam or advancing story moments.

### B4 — `CelebrationsOverlay` Per-Pixel `setState` Tilts
- `onMouseMove` on each celebration card called `setTilts(...)`, creating a new object and re-rendering `CelebrationsOverlay` and all 5 `<article>` cards on every mouse movement pixel.

---

## Files Changed

1. [src/lib/journey-store.tsx](file:///Users/balakrishna/wedding%20template/src/lib/journey-store.tsx)
   - Split `JourneyProvider` into memoized `JourneyCoreContext` (all mutable refs including `activeCelebrationIdxRef`, plus `useCallback`-stabilized actions) and isolated slice contexts (`NavStateContext`, `ThresholdUiContext`, `StoryStateContext`, `MuhurthamStateContext`, `CelebrationsStateContext`, `FeastStateContext`, `BlessingsCountContext`, `BlessingLampsContext`, `LampsFinaleStateContext`).
   - Added targeted hooks (`useJourneyCore`, `useNavState`, `useKolamProgressUi`, `useStoryState`, `useMuhurthamState`, `useCelebrationIdx`, `useFeastState`, `useBlessingsCount`, `useBlessingLamps`, `useBlessingsState`, `useLampsFinaleState`) while preserving `useJourney()` as a backwards-compatible facade.
2. [src/components/sections/WeddingJourneyDocument.tsx](file:///Users/balakrishna/wedding%20template/src/components/sections/WeddingJourneyDocument.tsx)
   - Added `lastScrollY`, `lastChapterIdx`, `lastAscentBeat`, and `lastHallBeat` guards so `computeRailPosition` skips idle frames and React `setState` only triggers on actual chapter/beat transitions.
   - Eliminated duplicate `window` scroll + `gsap.ticker` updates (`lenis.on("scroll", updateProgress)` + `gsap.ticker` when `!reducedMotion`, native passive `scroll` listener when `reducedMotion`).
   - Extracted `React.memo`-wrapped `OpeningEntranceButton`, `AscentHud`, `ThresholdHud`, `HallHud`, and `StoryHud` so Kolam tracing and Story moment transitions only re-render their own small HUD card.
3. [src/components/sections/CelebrationsOverlay.tsx](file:///Users/balakrishna/wedding%20template/src/components/sections/CelebrationsOverlay.tsx)
   - Replaced `tilts` React state with direct DOM CSS custom properties (`--tilt-rx`, `--tilt-ry`) updated only on `onPointerMove` when `e.pointerType === "mouse"`, `!reducedMotion`, and `!isFlipped`, resetting cleanly on `onPointerLeave` and card flip.
   - Read `activeCelebrationIdxRef.current` instead of subscribing to `activeCelebrationIdx`, preventing re-renders on hover/focus/scroll.
4. [src/components/three/TempleWorldCanvas.tsx](file:///Users/balakrishna/wedding%20template/src/components/three/TempleWorldCanvas.tsx), [SkyAndGopuramScene.tsx](file:///Users/balakrishna/wedding%20template/src/components/three/scenes/SkyAndGopuramScene.tsx), [ThresholdAndHallScene.tsx](file:///Users/balakrishna/wedding%20template/src/components/three/scenes/ThresholdAndHallScene.tsx), [CourtyardStoryScene.tsx](file:///Users/balakrishna/wedding%20template/src/components/three/scenes/CourtyardStoryScene.tsx), [CourtyardRitualsScene.tsx](file:///Users/balakrishna/wedding%20template/src/components/three/scenes/CourtyardRitualsScene.tsx)
   - Migrated all 3D scenes to `useJourneyCore()` (plus only the specific `CourtyardRitualsScene` slice hooks `useMuhurthamState`, `useFeastState`, `useBlessingLamps`, `useLampsFinaleState`) and wrapped components in `React.memo`.
   - Updated `CameraAndLightingController` to read `activeCelebrationIdxRef.current` inside `useFrame`.
5. [src/components/ui/NavigationChrome.tsx](file:///Users/balakrishna/wedding%20template/src/components/ui/NavigationChrome.tsx), [StoryGalleryModal.tsx](file:///Users/balakrishna/wedding%20template/src/components/sections/StoryGalleryModal.tsx), [MuhurthamOverlay.tsx](file:///Users/balakrishna/wedding%20template/src/components/sections/MuhurthamOverlay.tsx), [VenueAndFeastOverlays.tsx](file:///Users/balakrishna/wedding%20template/src/components/sections/VenueAndFeastOverlays.tsx), [RsvpAndBlessingsOverlays.tsx](file:///Users/balakrishna/wedding%20template/src/components/sections/RsvpAndBlessingsOverlays.tsx)
   - Switched each overlay to its targeted slice hook(s) + `useJourneyCore()` and wrapped in `React.memo`.

---

## Measurable Architectural & Build Verification

- **Monolithic `useJourney()` consumers**: `grep -rn "useJourney(" src/` confirms **0** remaining component consumers of the combined hook.
- **Re-render isolation (structural)**:
  - `TempleWorldCanvas`, `SkyLanterns`, `CloudBank`, `GopuramAndApproach`, `ThresholdAndHallScene`, and `CourtyardStoryScene` now consume **only** `JourneyCoreContext` (stable refs + callbacks), eliminating React re-renders during scroll, Kolam trace, Story moment transitions, Celebration card hover/tilt, Feast serving, Muhurtham countdowns, and Akshathai shower taps.
  - `CelebrationsOverlay` triggers **0** React re-renders during mousemove card tilting (CSS variables `--tilt-rx`/`--tilt-ry` updated directly on the inner 3D card wrapper).
  - `WeddingJourneyDocument` skips `computeRailPosition` whenever `window.scrollY === lastScrollY`.
- **TypeScript (`npx tsc --noEmit`)**: Passed (`0` errors).
- **Clean Production Build (`rm -rf .next && npm run build`)**: Passed (`/` `315 kB`, First Load JS `418 kB`, `/api/blessings` and `/api/rsvp` dynamic routes intact).
- **Production Server (`next start -p 3001`)**: Returned `HTTP 200` on `/` and valid JSON on `/api/blessings`.

---

## Visual & Functional Regression Limitations

- **Live Browser / Mobile / Console Verification**: Not executed in this environment because `lighthouse`, `google-chrome`, and Chrome DevTools (`DevToolsActivePort`) are unavailable here. Live browser verification of scroll smoothness, Celebration card CSS-var tilt/flip on desktop & touch, and WebGL console output remains unverified until tested in Chrome/Safari.

---

## Remaining Risks & Queued Work

- Remaining bottlenecks **B5–B10** (`TempleWorldCanvas` dynamic code-splitting, external Google Fonts CSS, `240×2` per-frame agal matrix updates & 64 Kolam draw calls in Stage 4 / B7, always-on countdown interval, readiness timeout, mobile `backdrop-blur`) were intentionally untouched in Stage 3.
