"use client";

import React, { useState } from "react";
import { RotateCcw, RotateCw, MapPin, Phone, MessageCircle, Plus, Minus, Utensils } from "lucide-react";
import { FEAST_MENU, VENUE_DETAILS } from "@/lib/wedding-data";
import { useFeastState, useJourneyCore } from "@/lib/journey-store";

export const VenueOverlay = React.memo(function VenueOverlay() {
  const { venueRotationRef, unlockFirstGesture } = useJourneyCore();
  const [travelOpen, setTravelOpen] = useState(false);

  const rotateBy = (delta: number) => {
    unlockFirstGesture();
    venueRotationRef.current += delta;
  };

  return (
    <div className="pointer-events-auto mx-auto flex max-h-[calc(100dvh-5.5rem)] w-full max-w-5xl flex-col items-center justify-between gap-4 overflow-y-auto px-4 py-2 lg:max-h-none lg:flex-row lg:items-center lg:overflow-visible">
      {/* Left Diorama Rotation Controls (sits below/beside 3D miniature temple) */}
      <div className="mt-24 flex shrink-0 items-center gap-1.5 self-center rounded-full border border-[#e6c37a]/45 bg-[#1b0c0a]/92 px-2.5 py-1 sm:mt-36 sm:bg-[#1b0c0a]/85 sm:backdrop-blur-md lg:ml-14 lg:mt-64">
        <button
          type="button"
          onClick={() => rotateBy(-Math.PI / 4)}
          aria-label="Rotate temple diorama left"
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[#e6c37a] transition hover:bg-[#e6c37a]/15 focus-visible:outline-2 focus-visible:outline-[#e6c37a]"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
        <span className="px-1 text-[11px] tracking-[0.12em] text-[#f7eed9]/85">
          Drag or tap to rotate
        </span>
        <button
          type="button"
          onClick={() => rotateBy(Math.PI / 4)}
          aria-label="Rotate temple diorama right"
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[#e6c37a] transition hover:bg-[#e6c37a]/15 focus-visible:outline-2 focus-visible:outline-[#e6c37a]"
        >
          <RotateCw className="h-4 w-4" />
        </button>
      </div>

      {/* Right Parchment Venue Card */}
      <div className="w-full max-w-md rounded-2xl border border-[#e6c37a]/50 bg-[#f8efda] p-4 text-[#2b1512] shadow-2xl sm:p-6">
        <p className="font-inscription text-[10px] tracking-[0.22em] text-[#7a4b2a]">
          — {VENUE_DETAILS.eyebrow}
        </p>
        <h2 className="font-serif-display mt-1.5 text-2xl font-medium leading-tight text-[#2b1512] sm:mt-2 sm:text-4xl">
          {VENUE_DETAILS.name}
        </h2>
        <p className="mt-1.5 text-xs text-[#57342b] sm:mt-2 sm:text-sm">{VENUE_DETAILS.address}</p>

        <a
          href={VENUE_DETAILS.mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#6e2423] px-4 py-2.5 text-xs font-semibold tracking-wider text-[#f8efda] transition hover:bg-[#842b2a] sm:mt-5"
        >
          <MapPin className="h-3.5 w-3.5" />
          Open in Google Maps
        </a>

        <div className="mt-2.5 grid grid-cols-2 gap-2.5">
          <a
            href={VENUE_DETAILS.phoneHref}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-[#2b1512]/20 bg-[#f3e6ca] px-3 py-2 text-xs font-semibold text-[#2b1512] transition hover:border-[#6e2423]"
          >
            <Phone className="h-3.5 w-3.5 text-[#6e2423]" />
            Call
          </a>
          <a
            href={VENUE_DETAILS.whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-[#2b1512]/20 bg-[#f3e6ca] px-3 py-2 text-xs font-semibold text-[#2b1512] transition hover:border-[#6e2423]"
          >
            <MessageCircle className="h-3.5 w-3.5 text-[#6e2423]" />
            WhatsApp
          </a>
        </div>

        <p className="mt-3 text-xs text-[#644237] sm:mt-4">{VENUE_DETAILS.contactLine}</p>

        <div className="mt-3 border-t border-[#2b1512]/15 pt-2 sm:mt-4 sm:pt-3">
          <button
            type="button"
            aria-expanded={travelOpen}
            onClick={() => setTravelOpen((o) => !o)}
            className="flex min-h-[44px] w-full items-center justify-between text-xs font-semibold text-[#2b1512]"
          >
            <span>Travel &amp; stay</span>
            {travelOpen ? <Minus className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          </button>
          {travelOpen && (
            <ul className="mt-2 space-y-2 pb-1 text-xs leading-relaxed text-[#4f3028]">
              {VENUE_DETAILS.travelNotes.map((note) => (
                <li key={note.label}>
                  <strong className="text-[#2b1512]">{note.label}:</strong> {note.text}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
});

export const FeastOverlay = React.memo(function FeastOverlay() {
  const { serveNextDish, clearLeaf, unlockFirstGesture } = useJourneyCore();
  const { servedDishesCount } = useFeastState();
  const total = FEAST_MENU.length;
  const isComplete = servedDishesCount >= total;
  const activeDish = servedDishesCount > 0 ? FEAST_MENU[servedDishesCount - 1] : null;

  return (
    <div className="pointer-events-auto mx-auto flex h-[calc(100dvh-5.5rem)] max-h-[700px] w-full max-w-2xl flex-col items-center justify-between px-4 py-2 text-center">
      <div className="rounded-full bg-[#120b08]/84 px-4 py-2 sm:bg-[#120b08]/70 sm:px-5 sm:backdrop-blur-sm">
        <p className="font-inscription text-[11px] tracking-[0.26em] text-[#e6c37a]">VIRUNDHU</p>
        <p className="font-serif-display mt-0.5 text-lg italic text-[#f7eed9] sm:text-2xl">
          {isComplete
            ? "The leaf is full. Please, eat well."
            : "Tap the banana leaf or serve dish by dish."}
        </p>
      </div>

      {/* Live Status Panel at bottom of leaf */}
      <div
        aria-live="polite"
        className="w-full max-w-md rounded-xl border border-[#e6c37a]/45 bg-[#1b0c0a]/94 p-4 shadow-2xl sm:bg-[#1b0c0a]/90 sm:backdrop-blur-md"
      >
        <p className="text-[11px] tracking-[0.2em] text-[#e6c37a]">
          {servedDishesCount} / {total}
        </p>

        {activeDish ? (
          <>
            <h2 className="font-serif-display mt-1 text-2xl text-[#f7eed9] sm:text-3xl">
              {activeDish.name}
            </h2>
            <p className="mt-1 text-xs italic text-[#f7eed9]/80">{activeDish.description}</p>
          </>
        ) : (
          <>
            <h2 className="font-serif-display mt-1 text-2xl text-[#f7eed9] sm:text-3xl">
              The Banana Leaf Awaits
            </h2>
            <p className="mt-1 text-xs text-[#f7eed9]/75">
              Begin with Uppu — a pinch of sea salt. Lunch follows.
            </p>
          </>
        )}

        <div className="mt-3 flex justify-center">
          {isComplete ? (
            <button
              type="button"
              onClick={() => {
                unlockFirstGesture();
                clearLeaf();
              }}
              className="min-h-[44px] rounded-md border border-[#e6c37a]/55 bg-[#2d1511] px-5 py-2 text-xs font-medium tracking-[0.18em] text-[#f7eed9] transition hover:border-[#e6c37a] hover:bg-[#3d1c16]"
            >
              CLEAR THE LEAF
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                unlockFirstGesture();
                serveNextDish();
              }}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#e6c37a] px-5 py-2 text-xs font-semibold tracking-[0.16em] text-[#23100d] transition hover:bg-[#f2d493]"
            >
              <Utensils className="h-3.5 w-3.5" />
              SERVE NEXT DISH
            </button>
          )}
        </div>
      </div>
    </div>
  );
});
