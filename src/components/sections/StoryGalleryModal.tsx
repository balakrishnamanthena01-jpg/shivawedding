"use client";

import React, { useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { STORY_MOMENTS } from "@/lib/wedding-data";
import { useJourneyCore, useStoryState } from "@/lib/journey-store";

export const StoryGalleryModal = React.memo(function StoryGalleryModal() {
  const { setGalleryPhotoIndex, closeGallery } = useJourneyCore();
  const { galleryOpen, galleryPhotoIndex } = useStoryState();
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!galleryOpen) return;
    closeBtnRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeGallery();
      } else if (e.key === "ArrowLeft") {
        setGalleryPhotoIndex((i) => (i - 1 + STORY_MOMENTS.length) % STORY_MOMENTS.length);
      } else if (e.key === "ArrowRight") {
        setGalleryPhotoIndex((i) => (i + 1) % STORY_MOMENTS.length);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [galleryOpen, closeGallery, setGalleryPhotoIndex]);

  if (!galleryOpen) return null;
  const moment = STORY_MOMENTS[galleryPhotoIndex] ?? STORY_MOMENTS[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Photograph gallery: ${moment.title}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d0605]/90 p-3 backdrop-blur-md sm:p-4"
    >
      <div className="relative max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#e6c37a]/40 bg-[#1d0f0c] shadow-2xl">
        <button
          ref={closeBtnRef}
          type="button"
          onClick={closeGallery}
          aria-label="Close gallery"
          className="absolute right-3 top-3 z-10 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[#e6c37a]/40 bg-[#1a0c09]/85 p-2 text-[#f7eed9] transition hover:border-[#e6c37a] hover:text-[#e6c37a] focus-visible:outline-2 focus-visible:outline-[#e6c37a]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="relative aspect-[4/3] w-full bg-[#120907]">
          <img
            src={moment.photo}
            alt={moment.alt}
            width={moment.width}
            height={moment.height}
            decoding="async"
            className="h-full w-full object-cover"
          />
        </div>

        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div>
            <p className="font-inscription text-[11px] tracking-[0.2em] text-[#e6c37a]">
              {moment.location} · {moment.year}
            </p>
            <h3 className="font-serif-display text-xl text-[#f7eed9] sm:text-2xl">{moment.title}</h3>
            <p className="mt-1 text-xs text-[#f7eed9]/80 sm:text-sm">{moment.copy}</p>
          </div>

          <div className="flex shrink-0 items-center justify-end gap-2">
            <button
              type="button"
              onClick={() =>
                setGalleryPhotoIndex((i) => (i - 1 + STORY_MOMENTS.length) % STORY_MOMENTS.length)
              }
              aria-label="Previous photograph"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[#e6c37a]/35 bg-[#291410] px-3 py-2 text-xs text-[#f7eed9] hover:border-[#e6c37a]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[3rem] text-center text-xs text-[#e6c37a]">
              {galleryPhotoIndex + 1} / {STORY_MOMENTS.length}
            </span>
            <button
              type="button"
              onClick={() => setGalleryPhotoIndex((i) => (i + 1) % STORY_MOMENTS.length)}
              aria-label="Next photograph"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[#e6c37a]/35 bg-[#291410] px-3 py-2 text-xs text-[#f7eed9] hover:border-[#e6c37a]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});
