"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Lenis from "lenis";
import gsap from "gsap";
import { ArrowDown, Bell, Sparkles, Images, MapPin } from "lucide-react";
import { CHAPTERS, COUPLE, STORY_MOMENTS, VENUE_DETAILS } from "@/lib/wedding-data";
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

const DynamicStoryGalleryModal = dynamic(
  () => import("./StoryGalleryModal").then((mod) => mod.StoryGalleryModal),
  { ssr: false }
);

function LazyStoryGalleryModal() {
  const { galleryOpen } = useStoryState();
  if (!galleryOpen) return null;
  return <DynamicStoryGalleryModal />;
}

const OpeningEntranceButton = React.memo(function OpeningEntranceButton() {
  const { scrollToChapter, enableSound } = useJourneyCore();
  const { introPhase } = useNavState();

  return (
    <button
      type="button"
      disabled={introPhase === "LOADING"}
      onClick={() => {
        enableSound();
        scrollToChapter("gopuram");
      }}
      className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#e6c37a]/60 bg-[#220f0d]/90 px-6 py-2.5 text-xs font-medium tracking-[0.22em] text-[#e6c37a] transition hover:border-[#e6c37a] hover:bg-[#351714] disabled:opacity-60 sm:bg-[#220f0d]/80 sm:backdrop-blur-md"
    >
      <span>{introPhase === "LOADING" ? "PREPARING INVITATION…" : "OPEN THE INVITATION"}</span>
      <ArrowDown className="h-3.5 w-3.5" />
    </button>
  );
});

const ThresholdHud = React.memo(function ThresholdHud() {
  const { kolamTraceRef, bellImpulseRef, unlockFirstGesture } = useJourneyCore();
  const kolamProgressUi = useKolamProgressUi();

  return (
    <div className="pointer-events-auto w-full max-w-lg rounded-2xl border border-[#e6c37a]/35 bg-[#160b09]/90 px-4 py-3.5 sm:bg-[#160b09]/80 sm:px-6 sm:py-4 sm:backdrop-blur-md">
      <p className="font-inscription text-[11px] tracking-[0.22em] text-[#e6c37a]">
        TRACE THE KOLAM WITH YOUR LIGHT
      </p>
      <p className="font-serif-display mt-1 text-base italic text-[#f7eed9] sm:text-xl">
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
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#e6c37a]/50 bg-[#2b1410] px-4 py-2 text-xs text-[#f7eed9] hover:border-[#e6c37a]"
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
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#e6c37a]/50 bg-[#2b1410] px-4 py-2 text-xs text-[#f7eed9] hover:border-[#e6c37a]"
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
    <div className="pointer-events-auto w-full max-w-xl rounded-2xl border border-[#e6c37a]/35 bg-[#190d0a]/90 px-4 py-4 sm:bg-[#190d0a]/80 sm:px-6 sm:py-5 sm:backdrop-blur-md">
      <p className="font-inscription text-[11px] tracking-[0.24em] text-[#e6c37a]">
        {activeStory.location} · {activeStory.year}
      </p>
      <h2 className="font-serif-display mt-1 text-2xl text-[#f7eed9] sm:text-5xl">
        {activeStory.title}
      </h2>
      <p className="mt-1.5 text-xs text-[#f7eed9]/90 sm:mt-2 sm:text-sm">{activeStory.copy}</p>

      {/* Looping timeline indicator (generous touch target around visual pill) */}
      <div className="mt-2.5 flex items-center justify-center gap-1 sm:mt-3">
        {STORY_MOMENTS.map((m, idx) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setCurrentStoryMoment(idx)}
            aria-label={`Moment ${idx + 1}: ${m.title}`}
            className="inline-flex min-h-[36px] items-center justify-center px-1.5"
          >
            <span
              className={`block h-2 rounded-full transition-all ${
                idx === currentStoryMoment
                  ? "w-7 bg-[#b8292b]"
                  : "w-2 bg-[#e6c37a]/45 hover:bg-[#e6c37a]"
              }`}
            />
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={() => {
          unlockFirstGesture();
          openGallery(currentStoryMoment);
        }}
        className="mt-2 inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[#e6c37a]/55 bg-[#291310] px-5 py-2 text-xs font-medium tracking-[0.18em] text-[#f7eed9] transition hover:border-[#e6c37a] hover:bg-[#3a1a16]"
      >
        <Images className="h-3.5 w-3.5 text-[#e6c37a]" />
        VIEW PHOTOGRAPHS
      </button>
    </div>
  );
});

const AscentHud = React.memo(function AscentHud({ ascentBeat }: { ascentBeat: 0 | 1 }) {
  return (
    <div className="sticky top-1/3 max-w-xl rounded-xl bg-[#140a08]/78 px-6 py-4 transition-opacity duration-500 sm:bg-[#140a08]/55 sm:backdrop-blur-sm">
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
    <div className="sticky top-0 flex h-[100dvh] flex-col items-center justify-between px-4 pb-5 pt-16 text-center sm:py-20">
      <div className="mt-1 shrink-0">
        {hallBeat === 1 && (
          <div className="rounded-xl bg-[#140a08]/82 px-5 py-3 sm:bg-[#140a08]/65 sm:backdrop-blur-sm">
            <h2 className="font-serif-display text-2xl text-[#e6c37a] sm:text-5xl">THE OLAI</h2>
            <p className="font-serif-display mt-1 text-base italic text-[#f7eed9] sm:text-lg">
              An invitation written the old way — on palm leaves.
            </p>
          </div>
        )}
        {hallBeat === 2 && (
          <h2 className="font-serif-display text-2xl text-[#e6c37a] drop-shadow sm:text-5xl">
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
        <div className="pointer-events-auto max-h-[calc(100dvh-10rem)] w-full max-w-3xl space-y-3 overflow-y-auto py-1">
          <div className="grid grid-cols-1 gap-3 text-left sm:grid-cols-2">
            {[COUPLE.groomFamily, COUPLE.brideFamily].map((fam) => (
              <div
                key={fam.heading}
                className="rounded-xl border border-[#e6c37a]/45 bg-[#46161d]/94 p-3.5 text-[#f7eed9] shadow-xl sm:bg-[#46161d]/90 sm:p-4 sm:backdrop-blur-md"
              >
                <p className="font-inscription text-[10px] tracking-[0.2em] text-[#e6c37a]">
                  {fam.heading}
                </p>
                <p className="font-serif-display mt-1 text-xl text-[#f9e7be] sm:text-2xl">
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
            className="min-h-[44px] rounded-full border border-[#e6c37a]/45 bg-[#1b0c0a]/85 px-5 py-2 text-xs text-[#e6c37a] hover:border-[#e6c37a]"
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
        className="pointer-events-none relative flex min-h-[115dvh] flex-col items-center justify-center px-4 pt-16 text-center"
      >
        <div className="pointer-events-auto max-w-4xl">
          <div className="mb-3 flex items-center justify-center gap-3 text-[10px] tracking-[0.2em] text-[#f7eed9]/85 sm:gap-4 sm:text-[11px] sm:tracking-[0.24em]">
            <span className="hidden h-px w-10 bg-[#e6c37a]/60 sm:block" />
            <span>{COUPLE.blessingsLine}</span>
            <span className="hidden h-px w-10 bg-[#e6c37a]/60 sm:block" />
          </div>

          <h1 className="font-serif-display select-none bg-transparent text-[clamp(1.7rem,6.8vw,4.15rem)] font-normal uppercase leading-[1.12] tracking-[0.06em] text-[#f7e7c4] [text-shadow:0_2px_10px_rgba(18,11,8,0.45)]">
            {COUPLE.groomFirst} <span className="italic text-[#e6c37a]">&amp;</span> {COUPLE.brideFirst}
          </h1>

          <p className="font-serif-display mt-3 text-xl italic text-[#f9f1df] drop-shadow sm:text-3xl">
            {COUPLE.tagline}
          </p>
          <p className="mt-2 text-[11px] font-medium tracking-[0.18em] text-[#f7eed9]/90 sm:text-xs sm:tracking-[0.22em]">
            {COUPLE.dateShort}
          </p>
          <p className="mt-1 text-[10px] tracking-[0.16em] text-[#e6c37a]/90 sm:text-[11px] sm:tracking-[0.18em]">
            {COUPLE.nakshatramLine}
          </p>
          <a
            href={VENUE_DETAILS.mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2.5 inline-flex max-w-full items-center justify-center gap-1.5 rounded-full border border-[#e6c37a]/35 bg-[#1b0c0a]/55 px-3.5 py-1.5 text-[10px] font-medium tracking-[0.12em] text-[#f7eed9]/95 transition hover:border-[#e6c37a] hover:text-[#e6c37a] sm:text-[11px] sm:tracking-[0.15em]"
          >
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#e6c37a]" />
            <span>{COUPLE.venueShort}</span>
          </a>

          <div className="mt-7 flex flex-col items-center gap-3 sm:mt-8">
            <OpeningEntranceButton />
            <p className="rounded-full bg-[#180c09]/70 px-3.5 py-1 text-[10px] tracking-[0.18em] text-[#f7eed9]/90 sm:backdrop-blur-sm">
              OR SCROLL DOWN TO OPEN THE INVITATION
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
        className="pointer-events-none relative flex flex-col items-center justify-between px-4 pb-12 pt-20 text-center sm:py-24"
      >
        <div className="mt-2 sm:mt-4">
          <p className="inline-block rounded-full border border-[#e6c37a]/35 bg-[#180c09]/78 px-4 py-1 text-[10px] font-semibold tracking-[0.2em] text-[#e6c37a] shadow-md sm:text-[11px] sm:tracking-[0.24em]">
            WEDDING INVITATION FROM MANTHENA &amp; NAMPALLI FAMILIES
          </p>
          <p className="font-serif-display mt-1.5 select-none bg-transparent text-[clamp(1.6rem,6vw,3.45rem)] uppercase leading-tight tracking-[0.05em] text-[#fbf3e1] [text-shadow:0_2px_12px_rgba(0,0,0,0.55)]">
            {COUPLE.groomFirst} <span className="italic text-[#e6c37a]">&amp;</span> {COUPLE.brideFirst}
          </p>
        </div>

        <div className="mb-6 max-w-xl rounded-xl bg-[#180c09]/82 px-5 py-3 sm:mb-10 sm:bg-[#180c09]/65 sm:px-6 sm:backdrop-blur-sm">
          <p className="font-serif-display text-lg italic text-[#f7eed9] sm:text-2xl">
            on the auspicious occasion of their wedding ceremony
          </p>
          <p className="mt-1 text-[10px] tracking-[0.16em] text-[#e6c37a] sm:text-[11px] sm:tracking-[0.2em]">
            {COUPLE.dateLong}
          </p>
          <p className="mt-1 text-[10px] tracking-[0.16em] text-[#f7eed9]/80 sm:tracking-[0.2em]">
            {COUPLE.nakshatramLine}
          </p>
          <a
            href={VENUE_DETAILS.mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="pointer-events-auto mt-1.5 inline-flex items-center justify-center gap-1 text-[10px] tracking-[0.12em] text-[#e6c37a]/95 underline decoration-[#e6c37a]/40 underline-offset-4 hover:text-[#f7eed9] sm:text-[11px]"
          >
            <MapPin className="h-3 w-3 shrink-0" />
            <span>{VENUE_DETAILS.name} · {VENUE_DETAILS.address}</span>
          </a>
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
        <div className="safe-bottom-pad sticky top-0 flex h-[100dvh] flex-col items-center justify-end px-4 pb-8 pt-16 text-center sm:pb-12">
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
        <div className="safe-bottom-pad sticky top-0 flex h-[100dvh] flex-col items-center justify-end px-4 pb-8 pt-16 text-center sm:pb-12">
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
        <div className="safe-bottom-pad sticky top-0 flex h-[100dvh] items-center justify-center pt-16">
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
        <div className="safe-bottom-pad sticky top-0 flex h-[100dvh] items-center justify-center pt-16">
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
        <div className="safe-bottom-pad sticky top-0 flex h-[100dvh] items-center justify-center pt-14">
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
        <div className="safe-bottom-pad sticky top-0 flex h-[100dvh] items-center justify-center pt-16">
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
        <div className="safe-bottom-pad sticky top-0 flex h-[100dvh] items-center justify-center pt-16">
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
        <div className="safe-bottom-pad sticky top-0 flex h-[100dvh] items-center justify-center pt-16">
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
        <div className="safe-bottom-pad sticky top-0 flex h-[100dvh] items-center justify-center pt-16">
          <ThousandLampsOverlay />
        </div>
      </section>

      <LazyStoryGalleryModal />
    </main>
  );
}
