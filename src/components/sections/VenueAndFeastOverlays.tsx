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
    <div className="pointer-events-auto mx-auto flex w-full max-w-5xl flex-col items-end justify-between gap-6 px-4 lg:flex-row lg:items-center">
      {/* Left Diorama Rotation Controls (sits below/beside 3D miniature temple) */}
      <div className="mt-40 flex items-center gap-2 self-center rounded-full border border-[#e6c37a]/45 bg-[#1b0c0a]/85 px-3 py-1.5 backdrop-blur-md lg:mt-64 lg:ml-14">
        <button
          type="button"
          onClick={() => rotateBy(-Math.PI / 4)}
          aria-label="Rotate temple diorama left"
          className="rounded-full p-1.5 text-[#e6c37a] transition hover:bg-[#e6c37a]/15 focus-visible:outline-2 focus-visible:outline-[#e6c37a]"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
        <span className="text-[11px] tracking-[0.14em] text-[#f7eed9]/85">
          Drag or tap to rotate
        </span>
        <button
          type="button"
          onClick={() => rotateBy(Math.PI / 4)}
          aria-label="Rotate temple diorama right"
          className="rounded-full p-1.5 text-[#e6c37a] transition hover:bg-[#e6c37a]/15 focus-visible:outline-2 focus-visible:outline-[#e6c37a]"
        >
          <RotateCw className="h-4 w-4" />
        </button>
      </div>

      {/* Right Parchment Venue Card */}
      <div className="w-full max-w-md rounded-2xl border border-[#e6c37a]/50 bg-[#f8efda] p-6 text-[#2b1512] shadow-2xl">
        <p className="font-inscription text-[10px] tracking-[0.22em] text-[#7a4b2a]">
          — {VENUE_DETAILS.eyebrow}
        </p>
        <h2 className="font-serif-display mt-2 text-3xl font-medium leading-tight text-[#2b1512] sm:text-4xl">
          {VENUE_DETAILS.name}
        </h2>
        <p className="mt-2 text-sm text-[#57342b]">{VENUE_DETAILS.address}</p>

        <a
          href={VENUE_DETAILS.mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#6e2423] px-4 py-2.5 text-xs font-semibold tracking-wider text-[#f8efda] transition hover:bg-[#842b2a]"
        >
          <MapPin className="h-3.5 w-3.5" />
          Open in Google Maps
        </a>

        <div className="mt-2.5 grid grid-cols-2 gap-2.5">
          <a
            href={VENUE_DETAILS.phoneHref}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#2b1512]/20 bg-[#f3e6ca] px-3 py-2 text-xs font-semibold text-[#2b1512] transition hover:border-[#6e2423]"
          >
            <Phone className="h-3.5 w-3.5 text-[#6e2423]" />
            Call
          </a>
          <a
            href={VENUE_DETAILS.whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#2b1512]/20 bg-[#f3e6ca] px-3 py-2 text-xs font-semibold text-[#2b1512] transition hover:border-[#6e2423]"
          >
            <MessageCircle className="h-3.5 w-3.5 text-[#6e2423]" />
            WhatsApp
          </a>
        </div>

        <p className="mt-4 text-xs text-[#644237]">{VENUE_DETAILS.contactLine}</p>

        <div className="mt-4 border-t border-[#2b1512]/15 pt-3">
          <button
            type="button"
            aria-expanded={travelOpen}
            onClick={() => setTravelOpen((o) => !o)}
            className="flex w-full items-center justify-between text-xs font-semibold text-[#2b1512]"
          >
            <span>Travel &amp; stay</span>
            {travelOpen ? <Minus className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          </button>
          {travelOpen && (
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-[#4f3028]">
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
    <div className="pointer-events-auto mx-auto flex h-[78vh] w-full max-w-2xl flex-col items-center justify-between px-4 text-center">
      <div className="rounded-full bg-[#120b08]/70 px-5 py-2 backdrop-blur-sm">
        <p className="font-inscription text-[11px] tracking-[0.26em] text-[#e6c37a]">VIRUNDHU</p>
        <p className="font-serif-display mt-0.5 text-2xl italic text-[#f7eed9]">
          {isComplete
            ? "The leaf is full. Please, eat well."
            : "Tap the banana leaf or serve dish by dish."}
        </p>
      </div>

      {/* Live Status Panel at bottom of leaf */}
      <div
        aria-live="polite"
        className="w-full max-w-md rounded-xl border border-[#e6c37a]/45 bg-[#1b0c0a]/90 p-4 shadow-2xl backdrop-blur-md"
      >
        <p className="text-[11px] tracking-[0.2em] text-[#e6c37a]">
          {servedDishesCount} / {total}
        </p>

        {activeDish ? (
          <>
            <h2 className="font-serif-display mt-1 text-3xl text-[#f7eed9]">{activeDish.name}</h2>
            <p className="mt-1 text-xs italic text-[#f7eed9]/80">{activeDish.description}</p>
          </>
        ) : (
          <>
            <h2 className="font-serif-display mt-1 text-3xl text-[#f7eed9]">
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
              className="rounded-md border border-[#e6c37a]/55 bg-[#2d1511] px-5 py-2 text-xs font-medium tracking-[0.18em] text-[#f7eed9] transition hover:border-[#e6c37a] hover:bg-[#3d1c16]"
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
              className="inline-flex items-center gap-2 rounded-md bg-[#e6c37a] px-5 py-2 text-xs font-semibold tracking-[0.16em] text-[#23100d] transition hover:bg-[#f2d493]"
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
