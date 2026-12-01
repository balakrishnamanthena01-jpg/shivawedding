import * as THREE from "three";

export interface CameraPose {
  position: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
}

interface KeyframePose {
  progress: number;
  pos: [number, number, number];
  target: [number, number, number];
  fov: number;
}

const KEYFRAMES: KeyframePose[] = [
  // -1: Lantern Opening above clouds
  { progress: -1.0, pos: [0, 36, 58], target: [0, 36, 26], fov: 50 },
  // 0: Gopuram Arrival
  { progress: 0.0, pos: [0, 7.2, 42], target: [0, 7.4, 12], fov: 46 },
  { progress: 0.85, pos: [0, 5.2, 30], target: [0, 7.2, 12], fov: 46 },
  // 1: Gopuram Ascent (up tiers, then down to doorway)
  { progress: 1.0, pos: [0, 6.2, 27], target: [0, 9.5, 12], fov: 45 },
  { progress: 1.5, pos: [0, 15.5, 23], target: [0, 16.5, 12], fov: 44 },
  { progress: 1.95, pos: [0, 3.6, 17.5], target: [0, 3.1, 6], fov: 46 },
  // 2: The Threshold (Kolam & Doors)
  { progress: 2.0, pos: [0, 3.7, 9.8], target: [0, 0.35, 3.4], fov: 46 },
  { progress: 2.75, pos: [0, 3.2, 7.2], target: [0, 1.4, 1.2], fov: 46 },
  { progress: 2.98, pos: [0, 3.0, 2.2], target: [0, 2.4, -12], fov: 48 },
  // 3: Pillar Hall -> Olai -> Family Scrolls
  { progress: 3.05, pos: [0, 3.1, -2.5], target: [0, 2.6, -24], fov: 48 },
  { progress: 3.45, pos: [0, 2.8, -15.5], target: [0, 2.3, -25.5], fov: 46 },
  { progress: 3.72, pos: [0, 2.35, -21.5], target: [0, 1.45, -25.5], fov: 44 }, // Olai stand
  { progress: 3.95, pos: [0, 3.0, -24.5], target: [0, 2.95, -31.5], fov: 46 }, // Family scrolls
  // 4: Our Story (Sunlit Courtyard)
  { progress: 4.05, pos: [0, 3.1, -39], target: [0, 2.9, -54], fov: 48 },
  { progress: 4.9, pos: [0, 3.1, -48], target: [0, 2.9, -62], fov: 48 },
  // 5: Muhurtham (Dusk Kuthuvilakku)
  { progress: 5.05, pos: [0, 2.85, -62.5], target: [0, 2.4, -71], fov: 46 },
  { progress: 5.9, pos: [0, 2.65, -64.5], target: [0, 2.2, -71], fov: 45 },
  // 6: The Celebrations (Night Courtyard)
  { progress: 6.05, pos: [0, 3.1, -76], target: [0, 3.2, -90], fov: 48 },
  { progress: 6.95, pos: [0, 3.1, -78], target: [0, 3.2, -90], fov: 48 },
  // 7: The Venue (Miniature Diorama)
  { progress: 7.1, pos: [1.3, 3.1, -90.5], target: [-0.9, 1.95, -96.2], fov: 42 },
  { progress: 7.95, pos: [1.3, 3.1, -90.5], target: [-0.9, 1.95, -96.2], fov: 42 },
  // 8: The Feast (Banana Leaf)
  { progress: 8.1, pos: [0, 4.15, -104.2], target: [0, 1.25, -107.2], fov: 42 },
  { progress: 8.95, pos: [0, 4.15, -104.2], target: [0, 1.25, -107.2], fov: 42 },
  // 9: Your Reply (RSVP Shrine)
  { progress: 9.1, pos: [0, 2.6, -114.5], target: [0, 2.45, -122], fov: 45 },
  { progress: 9.95, pos: [0, 2.6, -114.5], target: [0, 2.45, -122], fov: 45 },
  // 10: Shower Your Blessings (Temple Tank Shrine)
  { progress: 10.1, pos: [0, 3.0, -127.5], target: [0, 2.55, -137], fov: 46 },
  { progress: 10.95, pos: [0, 3.0, -127.5], target: [0, 2.55, -137], fov: 46 },
  // 11..12: A Thousand Lamps (Courtyard & Finale)
  { progress: 11.1, pos: [0, 4.2, -142], target: [0, 1.2, -156], fov: 48 },
  { progress: 12.0, pos: [0, 5.2, -144], target: [0, 1.5, -160], fov: 50 },
];

const _pA = new THREE.Vector3();
const _pB = new THREE.Vector3();
const _tA = new THREE.Vector3();
const _tB = new THREE.Vector3();

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

export function sampleCameraPose(progress: number, aspect: number, out: CameraPose): void {
  const clamped = Math.max(-1, Math.min(12, progress));
  let k0 = KEYFRAMES[0];
  let k1 = KEYFRAMES[KEYFRAMES.length - 1];

  for (let i = 0; i < KEYFRAMES.length - 1; i++) {
    if (clamped >= KEYFRAMES[i].progress && clamped <= KEYFRAMES[i + 1].progress) {
      k0 = KEYFRAMES[i];
      k1 = KEYFRAMES[i + 1];
      break;
    }
  }

  const span = k1.progress - k0.progress;
  const t = span > 0 ? smoothstep((clamped - k0.progress) / span) : 0;

  _pA.set(...k0.pos);
  _pB.set(...k1.pos);
  _tA.set(...k0.target);
  _tB.set(...k1.target);

  out.position.lerpVectors(_pA, _pB, t);
  out.target.lerpVectors(_tA, _tB, t);
  out.fov = k0.fov + (k1.fov - k0.fov) * t;

  // Portrait phone framing adjustment
  if (aspect < 0.85) {
    const portraitFactor = Math.min(1, (0.85 - aspect) / 0.4);
    out.position.z += portraitFactor * 5.2;
    out.position.y += portraitFactor * 0.45;
    out.fov = Math.min(62, out.fov + portraitFactor * 9);

    // Extra pull-back for twin Family Scrolls in Pillar Hall (3.55..4.15) so both scrolls fit inside narrow screens
    if (clamped >= 3.55 && clamped <= 4.15) {
      const scrollWeight = Math.min(1, Math.min(clamped - 3.55, 4.15 - clamped) / 0.2);
      out.position.z += portraitFactor * 3.8 * scrollWeight;
    }

    // Center the miniature Venue diorama horizontally on narrow portrait screens
    if (clamped >= 6.8 && clamped <= 8.2) {
      const venueWeight = Math.min(1, Math.min(clamped - 6.8, 8.2 - clamped) / 0.35);
      out.position.x = THREE.MathUtils.lerp(out.position.x, -0.1, venueWeight);
      out.target.x = THREE.MathUtils.lerp(out.target.x, -1.1, venueWeight);
    }
  }
}

export interface DaylightPalette {
  skyTop: THREE.Color;
  skyBottom: THREE.Color;
  fogColor: THREE.Color;
  fogNear: number;
  fogFar: number;
  ambientIntensity: number;
  sunColor: THREE.Color;
  sunIntensity: number;
  sunPosition: [number, number, number];
}

const DAWN_SKY_TOP = new THREE.Color("#29539b");
const DAWN_SKY_BOTTOM = new THREE.Color("#9bc2e6");
const DAY_SKY_TOP = new THREE.Color("#2658a6");
const DAY_SKY_BOTTOM = new THREE.Color("#b4d5ec");
const HALL_DARK = new THREE.Color("#140b07");
const DUSK_SKY_TOP = new THREE.Color("#3b1c47");
const DUSK_SKY_BOTTOM = new THREE.Color("#e88c5d");
const DUSK_HORIZON_WARM = new THREE.Color("#a84b3e");
const NIGHT_SKY_TOP = new THREE.Color("#070d24");
const NIGHT_SKY_BOTTOM = new THREE.Color("#132046");
const _tintColor = new THREE.Color();

export function sampleDaylight(
  progress: number,
  celebrationTintHex: string | null,
  out: {
    skyTop: THREE.Color;
    skyBottom: THREE.Color;
    fogColor: THREE.Color;
    fogNear: number;
    fogFar: number;
    ambientIntensity: number;
    sunColor: THREE.Color;
    sunIntensity: number;
  }
): void {
  if (progress < 2.8) {
    // Dawn -> bright morning courtyard
    const t = Math.max(0, Math.min(1, (progress + 1) / 3.8));
    out.skyTop.lerpColors(DAWN_SKY_TOP, DAY_SKY_TOP, t);
    out.skyBottom.lerpColors(DAWN_SKY_BOTTOM, DAY_SKY_BOTTOM, t);
    out.fogColor.copy(out.skyBottom);
    out.fogNear = 28;
    out.fogFar = 120;
    out.ambientIntensity = 0.85 + t * 0.25;
    out.sunColor.set("#fff2d6");
    out.sunIntensity = 1.65;
  } else if (progress < 3.98) {
    // Inside Pillar Hall (warm moody granite)
    out.skyTop.copy(HALL_DARK);
    out.skyBottom.set("#28160d");
    out.fogColor.set("#1a0e08");
    out.fogNear = 8;
    out.fogFar = 45;
    out.ambientIntensity = 0.35;
    out.sunColor.set("#ffb86c");
    out.sunIntensity = 0.7;
  } else if (progress < 5.0) {
    // Our Story bright sunlit courtyard
    out.skyTop.copy(DAY_SKY_TOP);
    out.skyBottom.copy(DAY_SKY_BOTTOM);
    out.fogColor.copy(DAY_SKY_BOTTOM);
    out.fogNear = 26;
    out.fogFar = 115;
    out.ambientIntensity = 1.05;
    out.sunColor.set("#fff4dd");
    out.sunIntensity = 1.85;
  } else if (progress < 6.0) {
    // Muhurtham dusk
    const t = Math.max(0, Math.min(1, progress - 5.0));
    out.skyTop.lerpColors(DUSK_SKY_TOP, NIGHT_SKY_TOP, t * 0.5);
    out.skyBottom.lerpColors(DUSK_SKY_BOTTOM, DUSK_HORIZON_WARM, t * 0.6);
    out.fogColor.set("#2f1826");
    out.fogNear = 18;
    out.fogFar = 95;
    out.ambientIntensity = 0.55;
    out.sunColor.set("#ff9b54");
    out.sunIntensity = 1.1;
  } else {
    // Night celebrations, venue, feast, RSVP, tank, thousand lamps
    out.skyTop.copy(NIGHT_SKY_TOP);
    out.skyBottom.copy(NIGHT_SKY_BOTTOM);
    if (progress >= 6 && progress < 7 && celebrationTintHex) {
      _tintColor.set(celebrationTintHex);
      out.skyBottom.lerp(_tintColor, 0.55);
    }
    out.fogColor.copy(out.skyBottom).multiplyScalar(0.55);
    out.fogNear = 16;
    out.fogFar = 95;
    out.ambientIntensity = 0.42;
    out.sunColor.set("#ffd39b");
    out.sunIntensity = 0.65;
  }
}
