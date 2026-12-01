# Performance Optimization Report

## Baseline Checkpoint

- **Git checkpoint**: `12b7c8a` (`chore: baseline checkpoint before Stage 1 image optimization`)
- **Framework**: Next.js `15.5.29` (App Router), React `19.3.1`, Three.js `0.187.0`, `@react-three/fiber` `9.8.2`

---

## Stage 1 — Image Optimization (Completed)

### Files Modified

- `src/lib/wedding-data.ts` — Added explicit `width`/`height` (`StoryMoment`) and `imageWidth`/`imageHeight` (`CelebrationEvent`) metadata; updated image paths from `.png` to `.webp`.
- `src/components/sections/CelebrationsOverlay.tsx` — Added explicit `width={ev.imageWidth}`, `height={ev.imageHeight}`, `loading="lazy"`, and `decoding="async"` on all 5 celebration card `<img>` elements.
- `src/components/sections/StoryGalleryModal.tsx` — Added explicit `width={moment.width}`, `height={moment.height}`, and `decoding="async"` on the gallery dialog `<img>` element (modal only renders on user open, so eager decode on open is preserved).
- `src/components/three/scenes/CourtyardRitualsScene.tsx` — Updated tank shrine portrait texture path from `/images/story/story-4.png` to `/images/story/story-4.webp` so it shares the same cached asset as `STORY_MOMENTS[3]`.

### Assets Converted (Original PNG Backups Preserved)

Encoded using `sharp` (`0.35.6`, `libwebp` `1.6.0`) with `quality: 84, effort: 6, smartSubsample: true`, preserving exact pixel dimensions and aspect ratios:

| Asset | Dimensions | Original PNG | Optimized WebP | Reduction |
| --- | --- | --- | --- | --- |
| `public/images/celebrations/mappillai-azhaippu` | `1376×768` | `1855.7 KB` | `163.1 KB` | `-91.2%` |
| `public/images/celebrations/muhurtham` | `1376×768` | `1775.2 KB` | `154.2 KB` | `-91.3%` |
| `public/images/celebrations/nalangu` | `1376×768` | `1643.4 KB` | `108.8 KB` | `-93.4%` |
| `public/images/celebrations/nichayathartham` | `1376×768` | `1645.4 KB` | `100.8 KB` | `-93.9%` |
| `public/images/celebrations/reception` | `1376×768` | `1741.2 KB` | `136.7 KB` | `-92.1%` |
| `public/images/story/story-1` | `1200×896` | `1707.9 KB` | `151.2 KB` | `-91.1%` |
| `public/images/story/story-2` | `896×1200` | `1752.9 KB` | `120.0 KB` | `-93.2%` |
| `public/images/story/story-3` | `1200×896` | `2041.8 KB` | `242.2 KB` | `-88.1%` |
| `public/images/story/story-4` | `896×1200` | `1769.8 KB` | `144.9 KB` | `-91.8%` |
| **Total (9 images)** | **Preserved** | **15.56 MB** | **1.29 MB** | **-91.7%** |

### Performance & Build Results

- **Total image payload**: Reduced from **15.56 MB** to **1.29 MB** (`-14.27 MB`, `-91.7%`).
- **Below-the-fold lazy loading**: Celebration cards (`Chapter 6`) now include `loading="lazy"` and `decoding="async"`, preventing eager download on initial Lantern Opening load.
- **TypeScript (`npx tsc --noEmit`)**: Passed with 0 errors.
- **Production build (`npm run build`)**: Passed (`/` `315 kB`, First Load JS `418 kB`, `/api/blessings` and `/api/rsvp` dynamic routes intact).
- **Local HTTP verification**: `http://localhost:3001/images/celebrations/nichayathartham.webp` and `http://localhost:3001/images/story/story-2.webp` returned `HTTP/1.1 200 OK`; rendered SSR HTML references `nichayathartham.webp`.

### Visual & Functional Regression Results

- **Visual check (asset comparison)**: Inspected `nichayathartham.webp` vs `.png` and `story-2.webp` vs `.png` directly — identical framing, dimensions, brass/silk/floral detail, and color fidelity.
- **Automated live browser / mobile viewport check**: Not executed in this environment (`lighthouse`, `google-chrome`, and `DevToolsActivePort` are unavailable here).

### Remaining Bottlenecks (Queued for Later Stages)

- **Stage 2 (B2)**: WebGL textures (`story-1..4.webp`) still load eagerly via `useLoader` in `CourtyardStoryScene` and `CourtyardRitualsScene` at mount rather than staging ahead of the camera.
- **Stage 3 (B3, B4)**: `JourneyProvider` context updates, double-invoked scroll/ticker progress loop, and `CelebrationsOverlay` `setTilts` mousemove state updates.
- **Stage 4 (B7)**: Per-frame `240 × 2` instanced lamp matrix updates in `CourtyardRitualsScene` and 64 individual Kolam draw calls in `ThresholdAndHallScene`.
- **Additional (B5, B6, B8–B10)**: `TempleWorldCanvas` bundle code-splitting, external Google Fonts stylesheet, always-on countdown interval, artificial readiness timeout, and mobile `backdrop-blur` layering.
