"use client";

import React, { useRef, useState } from "react";
import { RotateCw } from "lucide-react";
import { CELEBRATIONS } from "@/lib/wedding-data";
import { useJourneyCore } from "@/lib/journey-store";

export const CelebrationsOverlay = React.memo(function CelebrationsOverlay() {
  const { activeCelebrationIdxRef, setActiveCelebrationIdx, reducedMotion } = useJourneyCore();
  const [flipped, setFlipped] = useState<Record<string, boolean>>({});
  const cardTiltRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const resetCardTilt = (id: string) => {
    const el = cardTiltRefs.current[id];
    if (!el) return;
    el.style.setProperty("--tilt-rx", "0deg");
    el.style.setProperty("--tilt-ry", "0deg");
  };

  return (
    <div className="pointer-events-auto mx-auto flex max-h-[calc(100dvh-5.5rem)] w-full max-w-4xl flex-col items-center justify-center overflow-y-auto px-4 py-2">
      <div className="mb-4 text-center sm:mb-6">
        <h2 className="font-serif-display text-3xl text-[#f7eed9] sm:text-5xl">
          The Celebrations
        </h2>
        <p className="mt-1 text-xs text-[#f7eed9]/80 sm:text-sm">
          Turn the card for the venue and dress code.
        </p>
      </div>

      {/* Centered single celebration card across mobile, tablet, and desktop */}
      <div className="flex w-full justify-center">
        {CELEBRATIONS.map((ev, idx) => {
          const isFlipped = Boolean(flipped[ev.id]);

          return (
            <article
              key={ev.id}
              onMouseEnter={() => {
                if (idx !== activeCelebrationIdxRef.current) {
                  setActiveCelebrationIdx(idx);
                }
              }}
              onFocusCapture={() => {
                if (idx !== activeCelebrationIdxRef.current) {
                  setActiveCelebrationIdx(idx);
                }
              }}
              onPointerMove={(e) => {
                if (e.pointerType !== "mouse" || reducedMotion || isFlipped) return;
                const tiltEl = cardTiltRefs.current[ev.id];
                if (!tiltEl) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const nx = (e.clientX - rect.left) / rect.width - 0.5;
                const ny = (e.clientY - rect.top) / rect.height - 0.5;
                tiltEl.style.setProperty("--tilt-rx", `${(-ny * 7).toFixed(2)}deg`);
                tiltEl.style.setProperty("--tilt-ry", `${(nx * 9).toFixed(2)}deg`);
              }}
              onPointerLeave={() => resetCardTilt(ev.id)}
              className="perspective-1200 w-full max-w-[330px] sm:max-w-[360px]"
            >
              <div
                ref={(el) => {
                  cardTiltRefs.current[ev.id] = el;
                }}
                style={{
                  transform: isFlipped
                    ? "rotateX(0deg) rotateY(180deg)"
                    : "rotateX(var(--tilt-rx, 0deg)) rotateY(var(--tilt-ry, 0deg))",
                }}
                className="preserve-3d relative h-[350px] w-full transition-transform duration-500 sm:h-[385px]"
              >
                {/* FRONT FACE */}
                <div className="backface-hidden absolute inset-0 flex flex-col overflow-hidden rounded-xl border border-[#e6c37a]/55 bg-[#f8efda] text-[#2b1512] shadow-xl">
                  <div className="h-36 w-full shrink-0 overflow-hidden bg-[#2b1512] sm:h-40">
                    <img
                      src={ev.image}
                      alt={ev.name}
                      width={ev.imageWidth}
                      height={ev.imageHeight}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <h3 className="font-serif-display text-2xl font-medium leading-tight text-[#2b1512]">
                        {ev.name}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#4f3028]">
                        {ev.meaning}
                      </p>
                    </div>

                    <div className="mt-2 border-t border-[#2b1512]/15 pt-2">
                      <p className="text-[11px] font-semibold text-[#2b1512]">{ev.dateLabel}</p>
                      <p className="text-[11px] text-[#5c3930]">{ev.timeLabel}</p>
                      <button
                        type="button"
                        onClick={() => {
                          resetCardTilt(ev.id);
                          setFlipped((prev) => ({ ...prev, [ev.id]: true }));
                        }}
                        className="mt-2 inline-flex min-h-[44px] w-full items-center justify-between border-t border-[#2b1512]/15 pt-1 text-left text-xs font-semibold text-[#6e1f27] hover:text-[#9c2b36] focus-visible:outline-2 focus-visible:outline-[#6e1f27]"
                      >
                        <span>Venue &amp; dress code</span>
                        <RotateCw className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* BACK FACE */}
                <div className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between overflow-y-auto rounded-xl border border-[#e6c37a] bg-[#2a120f] p-4 text-[#f7eed9] shadow-xl sm:p-5">
                  <div>
                    <p className="font-inscription text-[10px] tracking-[0.2em] text-[#e6c37a]">
                      {ev.name.toUpperCase()}
                    </p>
                    <h4 className="font-serif-display mt-2 text-lg text-[#f7eed9]">Venue</h4>
                    <p className="mt-1 text-xs leading-relaxed text-[#f7eed9]/85">{ev.venue}</p>

                    <h4 className="font-serif-display mt-3.5 text-lg text-[#f7eed9]">Dress Code</h4>
                    <p className="mt-1 text-xs leading-relaxed text-[#f7eed9]/85">
                      {ev.dressCode}
                    </p>

                    <div className="mt-3.5">
                      <p className="text-[10px] tracking-[0.16em] text-[#e6c37a]">SILK PALETTE</p>
                      <div className="mt-2 flex items-center gap-3">
                        {ev.swatches.map((sw) => (
                          <div key={sw.name} className="flex flex-col items-center gap-1">
                            <span
                              className="h-6 w-6 rounded-full border border-[#e6c37a]/60"
                              style={{ backgroundColor: sw.hex }}
                              title={sw.name}
                            />
                            <span className="text-[9px] text-[#f7eed9]/75">{sw.name}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      resetCardTilt(ev.id);
                      setFlipped((prev) => ({ ...prev, [ev.id]: false }));
                    }}
                    className="mt-2 inline-flex min-h-[44px] w-full items-center justify-between border-t border-[#e6c37a]/25 pt-1 text-xs font-medium text-[#e6c37a] hover:text-[#f7eed9] focus-visible:outline-2 focus-visible:outline-[#e6c37a]"
                  >
                    <span>Meaning &amp; schedule</span>
                    <RotateCw className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
});
