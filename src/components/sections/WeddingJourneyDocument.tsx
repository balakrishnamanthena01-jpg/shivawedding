"use client";

import React, { useEffect, useState } from "react";
import Lenis from "lenis";
import gsap from "gsap";
import { ArrowDown, Bell, Sparkles, Images } from "lucide-react";
import { CHAPTERS, COUPLE, STORY_MOMENTS } from "@/lib/wedding-data";
import {
  computeRailPosition,
  useJourneyCore,
  useKolamProgressUi,
  useNavState,
  useStoryState,
} from "@/lib/journey-store";
import { templeAudio } from "@/lib/audio";
import { MuhurthamOverlay } from "./MuhurthamOverlay";
import { CelebrationsOverlay } from "./CelebrationsOverlay";
import { VenueOverlay, FeastOverlay } from "./VenueAndFeastOverlays";
import { RsvpOverlay, BlessingsOverlay, ThousandLampsOverlay } from "./RsvpAndBlessingsOverlays";
import { StoryGalleryModal } from "./StoryGalleryModal";

const OpeningEntranceButton = React.memo(function OpeningEntranceButton() {
  const { scrollToChapter, unlockFirstGesture } = useJourneyCore();
  const { introPhase } = useNavState();

  return (
    <button
      type="button"
      disabled={introPhase === "LOADING"}
      onClick={() => {
        unlockFirstGesture();
        scrollToChapter("gopuram");
      }}
      className="inline-flex items-center gap-2 rounded-full border border-[#e6c37a]/60 bg-[#220f0d]/80 px-6 py-2.5 text-xs font-medium tracking-[0.22em] text-[#e6c37a] backdrop-blur-md transition hover:border-[#e6c37a] hover:bg-[#351714] disabled:opacity-60"
    >
      <span>{introPhase === "LOADING" ? "PREPARING TEMPLE…" : "ENTER THE TEMPLE"}</span>
      <ArrowDown className="h-3.5 w-3.5" />
    </button>
  );
});

const ThresholdHud = React.memo(function ThresholdHud() {
  const { kolamTraceRef, bellImpulseRef, unlockFirstGesture } = useJourneyCore();
  const kolamProgressUi = useKolamProgressUi();

  return (
    <div className="pointer-events-auto max-w-lg rounded-2xl border border-[#e6c37a]/35 bg-[#160b09]/80 px-6 py-4 backdrop-blur-md">
      <p className="font-inscription text-[11px] tracking-[0.24em] text-[#e6c37a]">
        TRACE THE KOLAM WITH YOUR LIGHT
      </p>
      <p className="font-serif-display mt-1 text-lg italic text-[#f7eed9] sm:text-xl">
        A kolam of rice flour welcomes every guest at the threshold.
      </p>

      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#3a1f19]">
        <div
          className="h-full bg-[#e6c37a] transition-all duration-200"
          style={{ width: `${Math.round(kolamProgressUi * 100)}%` }}
        />
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-center gap-2.5">
        <button
          type="button"
          onClick={() => {
            unlockFirstGesture();
            kolamTraceRef.current = Math.min(1, kolamTraceRef.current + 0.2);
            templeAudio.playSoftTap(520);
          }}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#e6c37a]/50 bg-[#2b1410] px-3.5 py-1.5 text-xs text-[#f7eed9] hover:border-[#e6c37a]"
        >
          <Sparkles className="h-3.5 w-3.5 text-[#e6c37a]" />
          Trace Kolam
        </button>
        <button
          type="button"
          onClick={() => {
            unlockFirstGesture();
            bellImpulseRef.current[0] = 3.2;
            bellImpulseRef.current[1] = -3.2;
            templeAudio.playBellChime(587.33);
          }}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#e6c37a]/50 bg-[#2b1410] px-3.5 py-1.5 text-xs text-[#f7eed9] hover:border-[#e6c37a]"
        >
          <Bell className="h-3.5 w-3.5 text-[#e6c37a]" />
          Ring Temple Bells
        </button>
      </div>
    </div>
  );
});

const StoryHud = React.memo(function StoryHud() {
  const { setCurrentStoryMoment, openGallery, unlockFirstGesture } = useJourneyCore();
  const { currentStoryMoment } = useStoryState();
  const activeStory = STORY_MOMENTS[currentStoryMoment] ?? STORY_MOMENTS[0];

  return (
    <div className="pointer-events-auto max-w-xl rounded-2xl border border-[#e6c37a]/35 bg-[#190d0a]/80 px-6 py-5 backdrop-blur-md">
      <p className="font-inscription text-[11px] tracking-[0.24em] text-[#e6c37a]">
        {activeStory.location} · {activeStory.year}
      </p>
      <h2 className="font-serif-display mt-1 text-3xl text-[#f7eed9] sm:text-5xl">
        {activeStory.title}
      </h2>
      <p className="mt-2 text-sm text-[#f7eed9]/90">{activeStory.copy}</p>

      {/* Looping timeline indicator */}
      <div className="mt-4 flex items-center justify-center gap-2">
        {STORY_MOMENTS.map((m, idx) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setCurrentStoryMoment(idx)}
            aria-label={`Moment ${idx + 1}: ${m.title}`}
            className={`h-2 rounded-full transition-all ${
              idx === currentStoryMoment
                ? "w-7 bg-[#b8292b]"
                : "w-2 bg-[#e6c37a]/45 hover:bg-[#e6c37a]"
            }`}
          />
        ))}
      </div>

      <button
        type="button"
        onClick={() => {
          unlockFirstGesture();
          openGallery(currentStoryMoment);
        }}
        className="mt-4 inline-flex items-center gap-2 rounded-md border border-[#e6c37a]/55 bg-[#291310] px-5 py-2 text-xs font-medium tracking-[0.18em] text-[#f7eed9] transition hover:border-[#e6c37a] hover:bg-[#3a1a16]"
      >
        <Images className="h-3.5 w-3.5 text-[#e6c37a]" />
        VIEW PHOTOGRAPHS
      </button>
    </div>
  );
});

const AscentHud = React.memo(function AscentHud({ ascentBeat }: { ascentBeat: 0 | 1 }) {
  return (
    <div className="sticky top-1/3 max-w-xl rounded-xl bg-[#140a08]/55 px-6 py-4 backdrop-blur-sm transition-opacity duration-500">
      {ascentBeat === 0 ? (
        <p className="font-serif-display text-2xl italic text-[#f7eed9] sm:text-4xl">
          Carved in painted tiers reaching toward the Karimnagar morning.
        </p>
      ) : (
        <p className="font-serif-display text-2xl italic text-[#f7eed9] sm:text-4xl">
          Step beneath the kalasams toward the temple threshold.
        </p>
      )}
    </div>
  );
});

const HallHud = React.memo(function HallHud({ hallBeat }: { hallBeat: 0 | 1 | 2 }) {
  const { scrollUnfurlRef, unlockFirstGesture } = useJourneyCore();

  return (
    <div className="sticky top-0 flex h-screen flex-col items-center justify-between px-4 py-20 text-center">
      <div className="mt-2">
        {hallBeat === 1 && (
          <div className="rounded-xl bg-[#140a08]/65 px-5 py-3 backdrop-blur-sm">
            <h2 className="font-serif-display text-3xl text-[#e6c37a] sm:text-5xl">THE OLAI</h2>
            <p className="font-serif-display mt-1 text-lg italic text-[#f7eed9]">
              An invitation written the old way — on palm leaves.
            </p>
          </div>
        )}
        {hallBeat === 2 && (
          <h2 className="font-serif-display text-3xl text-[#e6c37a] drop-shadow sm:text-5xl">
            THE TWO FAMILIES
          </h2>
        )}
      </div>

      {hallBeat === 0 && (
        <p className="font-serif-display my-auto max-w-xl text-2xl italic text-[#f7eed9] drop-shadow-[0_2px_12px_rgba(0,0,0,0.85)] sm:text-4xl">
          Every step, a blessing from those who walked before us.
        </p>
      )}

      {/* Accessible & Mobile-friendly Family Lineage Summary at Beat 2 */}
      {hallBeat === 2 ? (
        <div className="pointer-events-auto w-full max-w-3xl space-y-3">
          <div className="grid grid-cols-1 gap-3 text-left sm:grid-cols-2">
            {[COUPLE.groomFamily, COUPLE.brideFamily].map((fam) => (
              <div
                key={fam.heading}
                className="rounded-xl border border-[#e6c37a]/45 bg-[#46161d]/90 p-4 text-[#f7eed9] shadow-xl backdrop-blur-md"
              >
                <p className="font-inscription text-[10px] tracking-[0.2em] text-[#e6c37a]">
                  {fam.heading}
                </p>
                <p className="font-serif-display mt-1 text-2xl text-[#f9e7be]">
                  {fam.fullName} <span className="italic">{fam.surname}</span>
                </p>
                <p className="mt-1.5 text-[10px] tracking-[0.16em] text-[#e6c37a]/80">
                  {fam.relation}
                </p>
                <p className="whitespace-pre-line text-xs text-[#f7eed9]/90">{fam.parents}</p>
                <p className="mt-1.5 text-[10px] tracking-[0.16em] text-[#e6c37a]/80">
                  {fam.grandRelation}
                </p>
                <p className="whitespace-pre-line text-xs italic text-[#f7eed9]/80">
                  {fam.grandparents}
                </p>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              unlockFirstGesture();
              scrollUnfurlRef.current = [1, 1];
              templeAudio.playSoftTap(420);
            }}
            className="rounded-full border border-[#e6c37a]/45 bg-[#1b0c0a]/85 px-4 py-1.5 text-xs text-[#e6c37a] hover:border-[#e6c37a]"
          >
            Unroll Family Scrolls Fully
          </button>
        </div>
      ) : (
        <div />
      )}
    </div>
  );
});

export function WeddingJourneyDocument() {
  const {
    progressRef,
    sectionBoundsRef,
    registerSectionEl,
    recomputeBounds,
    setActiveChapterIndex,
    reducedMotion,
  } = useJourneyCore();

  const [hallBeat, setHallBeat] = useState<0 | 1 | 2>(0);
  const [ascentBeat, setAscentBeat] = useState<0 | 1>(0);

  useEffect(() => {
    recomputeBounds();

    let lastScrollY = -1;
    let lastChapterIdx = -2;
    let lastAscentBeat: 0 | 1 = 0;
    let lastHallBeat: 0 | 1 | 2 = 0;

    const updateProgress = () => {
      const y = window.scrollY;
      if (y === lastScrollY) return;
      lastScrollY = y;

      const p = computeRailPosition(y, sectionBoundsRef.current);
      progressRef.current = p;

      const idx = p < 0 ? -1 : Math.min(CHAPTERS.length - 1, Math.floor(p));
      if (idx !== lastChapterIdx) {
        lastChapterIdx = idx;
        setActiveChapterIndex(idx);
      }

      if (idx === 1) {
        const nextAscent: 0 | 1 = p - 1 < 0.48 ? 0 : 1;
        if (nextAscent !== lastAscentBeat) {
          lastAscentBeat = nextAscent;
          setAscentBeat(nextAscent);
        }
      }
      if (idx === 3) {
        const local = p - 3;
        const nextHall: 0 | 1 | 2 = local < 0.42 ? 0 : local < 0.7 ? 1 : 2;
        if (nextHall !== lastHallBeat) {
          lastHallBeat = nextHall;
          setHallBeat(nextHall);
        }
      }
    };

    updateProgress();

    if (reducedMotion) {
      window.addEventListener("scroll", updateProgress, { passive: true });
      return () => {
        window.removeEventListener("scroll", updateProgress);
      };
    }

    const lenis = new Lenis({
      duration: 1.15,
      smoothWheel: true,
    });

    lenis.on("scroll", updateProgress);

    const tick = (time: number) => {
      lenis.raf(time * 1000);
      updateProgress();
    };

    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      lenis.off("scroll", updateProgress);
      lenis.destroy();
    };
  }, [
    recomputeBounds,
    progressRef,
    sectionBoundsRef,
    setActiveChapterIndex,
    reducedMotion,
  ]);

  return (
    <main className="relative z-10 w-full">
      {/* ==================== OPENING: SKY LANTERNS ==================== */}
      <section
        aria-label="Lantern Opening"
        className="pointer-events-none relative flex min-h-[115vh] flex-col items-center justify-center px-4 text-center"
      >
        <div className="pointer-events-auto max-w-4xl">
          <div className="mb-3 flex items-center justify-center gap-4 text-[11px] tracking-[0.24em] text-[#f7eed9]/85">
            <span className="hidden h-px w-10 bg-[#e6c37a]/60 sm:block" />
            <span>{COUPLE.blessingsLine}</span>
            <span className="hidden h-px w-10 bg-[#e6c37a]/60 sm:block" />
          </div>

          <h1 className="font-serif-display text-5xl font-normal tracking-wide text-[#f7e7c4] drop-shadow-[0_4px_24px_rgba(18,11,8,0.45)] sm:text-7xl">
            {COUPLE.groomFirst} <span className="italic text-[#e6c37a]">&amp;</span> {COUPLE.brideFirst}
          </h1>

          <p className="font-serif-display mt-3 text-2xl italic text-[#f9f1df] drop-shadow sm:text-3xl">
            {COUPLE.tagline}
          </p>
          <p className="mt-2 text-xs font-medium tracking-[0.22em] text-[#f7eed9]/90">
            {COUPLE.dateShort}
          </p>
          <p className="mt-1 text-[11px] tracking-[0.18em] text-[#e6c37a]/90">
            {COUPLE.nakshatramLine}
          </p>

          <div className="mt-8 flex flex-col items-center gap-3">
            <OpeningEntranceButton />
            <p className="text-[10px] tracking-[0.24em] text-[#f7eed9]/75">
              SOUND ON FOR THE FULL EXPERIENCE
            </p>
          </div>
        </div>
      </section>

      {/* ==================== CHAPTER 0: GOPURAM ARRIVAL ==================== */}
      <section
        id="gopuram"
        ref={(el) => registerSectionEl("gopuram", el)}
        aria-label="The Gopuram"
        style={{ minHeight: `${CHAPTERS[0].heightVh}vh` }}
        className="pointer-events-none relative flex flex-col items-center justify-between px-4 py-24 text-center"
      >
        <div className="mt-4">
          <p className="text-[11px] font-semibold tracking-[0.26em] text-[#281512] drop-shadow-[0_1px_6px_rgba(255,255,255,0.65)]">
            WEDDING INVITATION · MANTHENA &amp; NAMPALLI FAMILIES
          </p>
          <p className="font-serif-display mt-1 text-4xl text-[#fbf3e1] drop-shadow-[0_4px_18px_rgba(0,0,0,0.55)] sm:text-6xl">
            {COUPLE.groomFirst} <span className="italic text-[#e6c37a]">&amp;</span> {COUPLE.brideFirst}
          </p>
        </div>

        <div className="mb-10 rounded-xl bg-[#180c09]/65 px-6 py-3 backdrop-blur-sm">
          <p className="font-serif-display text-xl italic text-[#f7eed9] sm:text-2xl">
            on the auspicious occasion of their wedding ceremony
          </p>
          <p className="mt-1 text-[11px] tracking-[0.2em] text-[#e6c37a]">
            {COUPLE.dateLong}
          </p>
          <p className="mt-1 text-[10px] tracking-[0.2em] text-[#f7eed9]/80">
            {COUPLE.nakshatramLine}
          </p>
          <p className="mt-2 text-[10px] tracking-[0.28em] text-[#f7eed9]/75">SCROLL ON</p>
        </div>
      </section>

      {/* ==================== CHAPTER 1: GOPURAM ASCENT ==================== */}
      <section
        id="ascent"
        ref={(el) => registerSectionEl("ascent", el)}
        aria-label="Gopuram Ascent"
        style={{ minHeight: `${CHAPTERS[1].heightVh}vh` }}
        className="pointer-events-none relative flex items-center justify-center px-4 text-center"
      >
        <AscentHud ascentBeat={ascentBeat} />
      </section>

      {/* ==================== CHAPTER 2: THE THRESHOLD (KOLAM & BELLS) ==================== */}
      <section
        id="threshold"
        ref={(el) => registerSectionEl("threshold", el)}
        aria-label="The Threshold"
        style={{ minHeight: `${CHAPTERS[2].heightVh}vh` }}
        className="pointer-events-none relative"
      >
        <div className="sticky top-0 flex h-screen flex-col items-center justify-end pb-12 px-4 text-center">
          <ThresholdHud />
        </div>
      </section>

      {/* ==================== CHAPTER 3: THE PILLAR HALL, OLAI & FAMILY SCROLLS ==================== */}
      <section
        id="hall"
        ref={(el) => registerSectionEl("hall", el)}
        aria-label="The Pillar Hall"
        style={{ minHeight: `${CHAPTERS[3].heightVh}vh` }}
        className="pointer-events-none relative"
      >
        <HallHud hallBeat={hallBeat} />
      </section>

      {/* ==================== CHAPTER 4: OUR STORY ==================== */}
      <section
        id="story"
        ref={(el) => registerSectionEl("story", el)}
        aria-label="Our Story"
        style={{ minHeight: `${CHAPTERS[4].heightVh}vh` }}
        className="pointer-events-none relative"
      >
        <div className="sticky top-0 flex h-screen flex-col items-center justify-end px-4 pb-12 text-center">
          <StoryHud />
        </div>
      </section>

      {/* ==================== CHAPTER 5: MUHURTHAM ==================== */}
      <section
        id="muhurtham"
        ref={(el) => registerSectionEl("muhurtham", el)}
        aria-label="Muhurtham"
        style={{ minHeight: `${CHAPTERS[5].heightVh}vh` }}
        className="pointer-events-none relative"
      >
        <div className="sticky top-0 flex h-screen items-center justify-center pt-10">
          <MuhurthamOverlay />
        </div>
      </section>

      {/* ==================== CHAPTER 6: THE CELEBRATIONS ==================== */}
      <section
        id="celebrations"
        ref={(el) => registerSectionEl("celebrations", el)}
        aria-label="The Celebrations"
        style={{ minHeight: `${CHAPTERS[6].heightVh}vh` }}
        className="pointer-events-none relative"
      >
        <div className="sticky top-0 flex h-screen items-center justify-center">
          <CelebrationsOverlay />
        </div>
      </section>

      {/* ==================== CHAPTER 7: THE VENUE ==================== */}
      <section
        id="venue"
        ref={(el) => registerSectionEl("venue", el)}
        aria-label="The Venue"
        style={{ minHeight: `${CHAPTERS[7].heightVh}vh` }}
        className="pointer-events-none relative"
      >
        <div className="sticky top-0 flex h-screen items-center justify-center">
          <VenueOverlay />
        </div>
      </section>

      {/* ==================== CHAPTER 8: THE FEAST ==================== */}
      <section
        id="feast"
        ref={(el) => registerSectionEl("feast", el)}
        aria-label="The Feast"
        style={{ minHeight: `${CHAPTERS[8].heightVh}vh` }}
        className="pointer-events-none relative"
      >
        <div className="sticky top-0 flex h-screen items-center justify-center">
          <FeastOverlay />
        </div>
      </section>

      {/* ==================== CHAPTER 9: YOUR REPLY (RSVP) ==================== */}
      <section
        id="rsvp"
        ref={(el) => registerSectionEl("rsvp", el)}
        aria-label="Your Reply"
        style={{ minHeight: `${CHAPTERS[9].heightVh}vh` }}
        className="pointer-events-none relative"
      >
        <div className="sticky top-0 flex h-screen items-center justify-center">
          <RsvpOverlay />
        </div>
      </section>

      {/* ==================== CHAPTER 10: SHOWER YOUR BLESSINGS ==================== */}
      <section
        id="blessings"
        ref={(el) => registerSectionEl("blessings", el)}
        aria-label="Shower Your Blessings"
        style={{ minHeight: `${CHAPTERS[10].heightVh}vh` }}
        className="pointer-events-none relative"
      >
        <div className="sticky top-0 flex h-screen items-center justify-center">
          <BlessingsOverlay />
        </div>
      </section>

      {/* ==================== CHAPTER 11: A THOUSAND LAMPS ==================== */}
      <section
        id="lamps"
        ref={(el) => registerSectionEl("lamps", el)}
        aria-label="A Thousand Lamps"
        style={{ minHeight: `${CHAPTERS[11].heightVh}vh` }}
        className="pointer-events-none relative"
      >
        <div className="sticky top-0 flex h-screen items-center justify-center">
          <ThousandLampsOverlay />
        </div>
      </section>

      <StoryGalleryModal />
    </main>
  );
}
