"use client";

import React, { createContext, useContext, useRef, useState, useCallback, useEffect } from "react";
import { CHAPTERS } from "./wedding-data";
import { templeAudio } from "./audio";

export type IntroPhase = "LOADING" | "REVEALING" | "EXPLORING";

export interface SectionBound {
  id: string;
  index: number;
  start: number;
  end: number;
  stickyEnd: number;
  hasStickySpan: boolean;
}

export interface BlessingLampItem {
  id: string;
  text: string;
}

export interface RiceBurst {
  id: number;
  nx: number; // -1..1
  ny: number; // -1..1
}

interface JourneyContextValue {
  // Mutable high-frequency refs (avoid re-renders at 60fps)
  progressRef: React.MutableRefObject<number>;
  pointerRef: React.MutableRefObject<{ nx: number; ny: number; down: boolean }>;
  sectionBoundsRef: React.MutableRefObject<SectionBound[]>;
  kolamTraceRef: React.MutableRefObject<number>;
  scrollUnfurlRef: React.MutableRefObject<[number, number]>;
  bellImpulseRef: React.MutableRefObject<[number, number]>;
  venueRotationRef: React.MutableRefObject<number>;
  registerSectionEl: (id: string, el: HTMLElement | null) => void;
  recomputeBounds: () => void;
  scrollToChapter: (chapterId: string) => void;
  scrollToTop: () => void;

  // UI reactive state
  activeChapterIndex: number;
  setActiveChapterIndex: (idx: number) => void;
  introPhase: IntroPhase;
  setIntroPhase: (phase: IntroPhase) => void;
  templeReady: boolean;
  setTempleReady: (ready: boolean) => void;
  reducedMotion: boolean;
  muted: boolean;
  toggleMute: () => void;
  unlockFirstGesture: () => void;

  // Chapter interactions
  kolamProgressUi: number;
  setKolamProgressUi: (v: number) => void;
  currentStoryMoment: number;
  setCurrentStoryMoment: (idx: number) => void;
  galleryOpen: boolean;
  galleryPhotoIndex: number;
  openGallery: (index: number) => void;
  closeGallery: () => void;
  setGalleryPhotoIndex: React.Dispatch<React.SetStateAction<number>>;

  litWicks: number[];
  lightWick: (wickIndex: number) => void;
  lightNextWick: () => void;

  activeCelebrationIdx: number;
  setActiveCelebrationIdx: (idx: number) => void;

  servedDishesCount: number;
  serveNextDish: () => void;
  clearLeaf: () => void;

  blessingsCount: number;
  blessingLamps: BlessingLampItem[];
  burstsRef: React.MutableRefObject<RiceBurst[]>;
  showerBlessing: (nx: number, ny: number) => void;
  submitWrittenBlessing: (text: string) => Promise<boolean>;

  lampsWaveStartedAt: number | null;
  lampsWaveFinished: boolean;
  triggerThousandLamps: () => void;
  markThousandLampsFinished: () => void;
}

const JourneyContext = createContext<JourneyContextValue | null>(null);

function mapRange(value: number, inMin: number, inMax: number, outMin: number, outMax: number): number {
  if (inMax === inMin) return outMin;
  const t = Math.max(0, Math.min(1, (value - inMin) / (inMax - inMin)));
  return outMin + t * (outMax - outMin);
}

export function computeRailPosition(scrollY: number, bounds: SectionBound[]): number {
  if (bounds.length === 0) return -1;
  const first = bounds[0];
  if (scrollY < first.start) {
    return mapRange(scrollY, 0, first.start, -1, 0);
  }
  let active = bounds[0];
  for (let i = 0; i < bounds.length; i++) {
    if (bounds[i].start <= scrollY) {
      active = bounds[i];
    } else {
      break;
    }
  }
  if (active.hasStickySpan) {
    if (scrollY <= active.stickyEnd) {
      return active.index + mapRange(scrollY, active.start, active.stickyEnd, 0, 0.9);
    }
    return active.index + mapRange(scrollY, active.stickyEnd, active.end, 0.9, 1);
  }
  return active.index + mapRange(scrollY, active.start, active.end, 0, 1);
}

export function JourneyProvider({ children }: { children: React.ReactNode }) {
  const progressRef = useRef<number>(-1);
  const pointerRef = useRef<{ nx: number; ny: number; down: boolean }>({ nx: 0, ny: 0, down: false });
  const sectionBoundsRef = useRef<SectionBound[]>([]);
  const sectionElsRef = useRef<Map<string, HTMLElement>>(new Map());

  const kolamTraceRef = useRef<number>(0);
  const scrollUnfurlRef = useRef<[number, number]>([0, 0]);
  const bellImpulseRef = useRef<[number, number]>([0, 0]);
  const venueRotationRef = useRef<number>(0);
  const burstsRef = useRef<RiceBurst[]>([]);
  const pendingBlessingCountRef = useRef<number>(0);
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const returnFocusElRef = useRef<HTMLElement | null>(null);

  const [activeChapterIndex, setActiveChapterIndex] = useState<number>(-1);
  const [introPhase, setIntroPhase] = useState<IntroPhase>("LOADING");
  const [templeReady, setTempleReady] = useState<boolean>(false);
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(true);
  const [kolamProgressUi, setKolamProgressUi] = useState<number>(0);
  const [currentStoryMoment, setCurrentStoryMoment] = useState<number>(0);
  const [galleryOpen, setGalleryOpen] = useState<boolean>(false);
  const [galleryPhotoIndex, setGalleryPhotoIndex] = useState<number>(0);
  const [litWicks, setLitWicks] = useState<number[]>([]);
  const [activeCelebrationIdx, setActiveCelebrationIdx] = useState<number>(0);
  const [servedDishesCount, setServedDishesCount] = useState<number>(0);
  const [blessingsCount, setBlessingsCount] = useState<number>(2202);
  const [blessingLamps, setBlessingLamps] = useState<BlessingLampItem[]>([]);
  const [lampsWaveStartedAt, setLampsWaveStartedAt] = useState<number | null>(null);
  const [lampsWaveFinished, setLampsWaveFinished] = useState<boolean>(false);

  // Check prefers-reduced-motion
  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  // Readiness lifecycle (Lantern opening -> Gopuram reveal)
  useEffect(() => {
    const start = performance.now();
    const minDuration = reducedMotion ? 350 : 950;
    const readinessTimeout = setTimeout(() => {
      setTempleReady(true);
      setIntroPhase((prev) => (prev === "LOADING" ? "REVEALING" : prev));
    }, 1450);

    const revealTimer = setTimeout(() => {
      if (performance.now() - start >= minDuration) {
        setTempleReady(true);
        setIntroPhase((prev) => (prev === "LOADING" ? "REVEALING" : prev));
      }
    }, minDuration + 150);

    return () => {
      clearTimeout(readinessTimeout);
      clearTimeout(revealTimer);
    };
  }, [reducedMotion]);

  useEffect(() => {
    if (introPhase === "REVEALING") {
      const t = setTimeout(() => setIntroPhase("EXPLORING"), reducedMotion ? 200 : 750);
      return () => clearTimeout(t);
    }
  }, [introPhase, reducedMotion]);

  // Load initial public blessings
  useEffect(() => {
    fetch("/api/blessings")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.count === "number") {
          setBlessingsCount(data.count);
          if (Array.isArray(data.lamps)) {
            setBlessingLamps(data.lamps);
          }
        }
      })
      .catch(() => {});
  }, []);

  const recomputeBounds = useCallback(() => {
    if (typeof window === "undefined") return;
    const vh = window.innerHeight || 800;
    const next: SectionBound[] = [];
    for (const ch of CHAPTERS) {
      const el = sectionElsRef.current.get(ch.id);
      if (!el) continue;
      const start = el.offsetTop;
      const height = el.offsetHeight || vh;
      const end = start + height;
      const stickyEnd = ch.hasStickySpan ? start + Math.max(height - vh * 0.45, height * 0.72) : end;
      next.push({
        id: ch.id,
        index: ch.index,
        start,
        end,
        stickyEnd,
        hasStickySpan: Boolean(ch.hasStickySpan),
      });
    }
    next.sort((a, b) => a.index - b.index);
    sectionBoundsRef.current = next;
  }, []);

  const registerSectionEl = useCallback(
    (id: string, el: HTMLElement | null) => {
      if (el) {
        sectionElsRef.current.set(id, el);
      } else {
        sectionElsRef.current.delete(id);
      }
      recomputeBounds();
    },
    [recomputeBounds]
  );

  useEffect(() => {
    recomputeBounds();
    window.addEventListener("resize", recomputeBounds);
    return () => window.removeEventListener("resize", recomputeBounds);
  }, [recomputeBounds]);

  const scrollToChapter = useCallback((chapterId: string) => {
    const el = sectionElsRef.current.get(chapterId);
    if (!el) return;
    const top = el.offsetTop + 12;
    window.scrollTo({ top, behavior: reducedMotion ? "auto" : "smooth" });
  }, [reducedMotion]);

  const scrollToTop = useCallback(() => {
    const gopuramEl = sectionElsRef.current.get("gopuram");
    const target = gopuramEl ? gopuramEl.offsetTop + 12 : 0;
    window.scrollTo({ top: target, behavior: reducedMotion ? "auto" : "smooth" });
  }, [reducedMotion]);

  const unlockFirstGesture = useCallback(() => {
    templeAudio.unlock();
  }, []);

  const toggleMute = useCallback(() => {
    const nextMuted = templeAudio.toggleMute();
    setMuted(nextMuted);
  }, []);

  const openGallery = useCallback((index: number) => {
    if (typeof document !== "undefined") {
      returnFocusElRef.current = document.activeElement as HTMLElement | null;
    }
    setGalleryPhotoIndex(index);
    setGalleryOpen(true);
  }, []);

  const closeGallery = useCallback(() => {
    setGalleryOpen(false);
    setTimeout(() => {
      returnFocusElRef.current?.focus?.();
    }, 10);
  }, []);

  const lightWick = useCallback((wickIndex: number) => {
    setLitWicks((prev) => {
      if (prev.includes(wickIndex)) return prev;
      templeAudio.playLampSpark(prev.length);
      return [...prev, wickIndex];
    });
  }, []);

  const lightNextWick = useCallback(() => {
    setLitWicks((prev) => {
      for (let i = 0; i < 5; i++) {
        if (!prev.includes(i)) {
          templeAudio.playLampSpark(prev.length);
          return [...prev, i];
        }
      }
      return prev;
    });
  }, []);

  const serveNextDish = useCallback(() => {
    setServedDishesCount((c) => {
      if (c >= 11) return c;
      templeAudio.playSoftTap(440 + c * 28);
      return c + 1;
    });
  }, []);

  const clearLeaf = useCallback(() => {
    templeAudio.playSoftTap(330);
    setServedDishesCount(0);
  }, []);

  const flushBlessingBatch = useCallback(() => {
    flushTimerRef.current = null;
    const added = pendingBlessingCountRef.current;
    if (added <= 0) return;
    pendingBlessingCountRef.current = 0;

    fetch("/api/blessings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ increment: added }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.count === "number") {
          setBlessingsCount((curr) => Math.max(curr, data.count));
        }
      })
      .catch(() => {});
  }, []);

  const showerBlessing = useCallback(
    (nx: number, ny: number) => {
      burstsRef.current.push({ id: Date.now() + Math.random(), nx, ny });
      if (burstsRef.current.length > 24) {
        burstsRef.current.shift();
      }
      setBlessingsCount((c) => c + 1);
      pendingBlessingCountRef.current += 1;
      templeAudio.playSoftTap(660 + Math.random() * 140);
      if (!flushTimerRef.current) {
        flushTimerRef.current = setTimeout(flushBlessingBatch, 650);
      }
    },
    [flushBlessingBatch]
  );

  const submitWrittenBlessing = useCallback(async (rawText: string): Promise<boolean> => {
    const text = rawText.trim();
    if (!text) return false;
    try {
      const res = await fetch("/api/blessings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      });
      if (!res.ok) return false;
      const data = await res.json();
      if (typeof data.count === "number") {
        setBlessingsCount((curr) => Math.max(curr, data.count));
      }
      if (Array.isArray(data.lamps)) {
        setBlessingLamps(data.lamps);
      }
      templeAudio.playLampSpark(3);
      return true;
    } catch {
      return false;
    }
  }, []);

  const triggerThousandLamps = useCallback(() => {
    setLampsWaveStartedAt((prev) => {
      if (prev !== null) return prev;
      templeAudio.playBellChime(523.25);
      return performance.now();
    });
  }, []);

  const markThousandLampsFinished = useCallback(() => {
    setLampsWaveFinished(true);
  }, []);

  return (
    <JourneyContext.Provider
      value={{
        progressRef,
        pointerRef,
        sectionBoundsRef,
        kolamTraceRef,
        scrollUnfurlRef,
        bellImpulseRef,
        venueRotationRef,
        registerSectionEl,
        recomputeBounds,
        scrollToChapter,
        scrollToTop,
        activeChapterIndex,
        setActiveChapterIndex,
        introPhase,
        setIntroPhase,
        templeReady,
        setTempleReady,
        reducedMotion,
        muted,
        toggleMute,
        unlockFirstGesture,
        kolamProgressUi,
        setKolamProgressUi,
        currentStoryMoment,
        setCurrentStoryMoment,
        galleryOpen,
        galleryPhotoIndex,
        openGallery,
        closeGallery,
        setGalleryPhotoIndex,
        litWicks,
        lightWick,
        lightNextWick,
        activeCelebrationIdx,
        setActiveCelebrationIdx,
        servedDishesCount,
        serveNextDish,
        clearLeaf,
        blessingsCount,
        blessingLamps,
        burstsRef,
        showerBlessing,
        submitWrittenBlessing,
        lampsWaveStartedAt,
        lampsWaveFinished,
        triggerThousandLamps,
        markThousandLampsFinished,
      }}
    >
      {children}
    </JourneyContext.Provider>
  );
}

export function useJourney() {
  const ctx = useContext(JourneyContext);
  if (!ctx) throw new Error("useJourney must be used within JourneyProvider");
  return ctx;
}
