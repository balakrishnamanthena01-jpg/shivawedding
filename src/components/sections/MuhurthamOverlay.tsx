"use client";

import React, { useEffect, useState } from "react";
import { Calendar, Download, Flame } from "lucide-react";
import { MUHURTHAM_MEDALLIONS, MUHURTHAM_RECORD } from "@/lib/wedding-data";
import { buildGoogleCalendarUrl, downloadIcsFile } from "@/lib/calendar";
import { useJourneyCore, useMuhurthamState } from "@/lib/journey-store";

interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

function computeCountdown(): CountdownParts {
  const target = new Date(MUHURTHAM_RECORD.startIso).getTime();
  const diff = Math.max(0, target - Date.now());
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return { days, hours, minutes, seconds };
}

export const MuhurthamOverlay = React.memo(function MuhurthamOverlay() {
  const { lightNextWick, unlockFirstGesture } = useJourneyCore();
  const { litWicks } = useMuhurthamState();
  const [flipped, setFlipped] = useState<Record<string, boolean>>({});
  const [countdown, setCountdown] = useState<CountdownParts>(() => computeCountdown());

  useEffect(() => {
    const id = setInterval(() => setCountdown(computeCountdown()), 1000);
    return () => clearInterval(id);
  }, []);

  const allLit = litWicks.length >= 5;

  return (
    <div className="pointer-events-auto mx-auto flex w-full max-w-3xl flex-col items-center px-4 text-center">
      <p className="font-inscription text-[11px] tracking-[0.26em] text-[#e6c37a]">
        SUMUHURTHAM · KUTHUVILAKKU
      </p>
      <h2 className="font-serif-display mt-1 text-3xl text-[#f7eed9] sm:text-4xl">
        Light the five wicks at dusk
      </h2>

      {!allLit && (
        <button
          type="button"
          onClick={() => {
            unlockFirstGesture();
            lightNextWick();
          }}
          className="mt-3 inline-flex items-center gap-2 rounded-full border border-[#e6c37a]/55 bg-[#2a120f]/90 px-4 py-2 text-xs tracking-[0.16em] text-[#e6c37a] shadow-lg transition hover:border-[#e6c37a] hover:bg-[#3c1a15]"
        >
          <Flame className="h-3.5 w-3.5 text-[#ffb443]" />
          LIGHT WICK ({litWicks.length} / 5)
        </button>
      )}

      {/* Five Revealed Date Medallions */}
      <div className="mt-5 grid w-full max-w-xl grid-cols-3 gap-2.5 sm:grid-cols-5 sm:gap-3">
        {MUHURTHAM_MEDALLIONS.map((m, idx) => {
          const revealed = idx < litWicks.length;
          const isFlipped = Boolean(flipped[m.id]);
          return (
            <button
              key={m.id}
              type="button"
              disabled={!revealed}
              onClick={() => setFlipped((prev) => ({ ...prev, [m.id]: !prev[m.id] }))}
              aria-label={`${m.label}: ${m.primary} ${m.secondary}`}
              className={`group relative flex min-h-[118px] flex-col items-center justify-center rounded-t-full rounded-b-lg border px-2 py-3 transition-all duration-500 ${
                revealed
                  ? "border-[#e6c37a] bg-gradient-to-b from-[#6e1f27]/95 to-[#441117]/95 text-[#f7eed9] shadow-[0_0_20px_rgba(230,195,122,0.22)]"
                  : "border-[#e6c37a]/20 bg-[#1a0d0b]/50 text-[#f7eed9]/25"
              }`}
            >
              <span className="text-[9px] font-semibold tracking-[0.22em] text-[#e6c37a]">
                {m.label}
              </span>
              {revealed ? (
                isFlipped ? (
                  <span className="mt-2 text-[11px] leading-snug text-[#f7eed9]/90">{m.detail}</span>
                ) : (
                  <>
                    <span className="font-serif-display mt-1 text-2xl font-medium text-[#f9e7be] sm:text-3xl">
                      {m.primary}
                    </span>
                    <span className="font-serif-display text-xs italic text-[#e6c37a]">
                      {m.secondary}
                    </span>
                  </>
                )
              ) : (
                <span className="mt-2 text-xs italic opacity-50">Unlit</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Countdown & Calendar Actions once all 5 wicks are lit */}
      {allLit && (
        <div className="mt-5 w-full max-w-md rounded-xl border border-[#e6c37a]/45 bg-[#1b0c0a]/90 p-4 shadow-2xl backdrop-blur-md">
          <div className="grid grid-cols-4 gap-2 border-b border-[#e6c37a]/20 pb-3">
            {[
              ["Days", countdown.days],
              ["Hours", countdown.hours],
              ["Minutes", countdown.minutes],
              ["Seconds", countdown.seconds],
            ].map(([label, val]) => (
              <div key={String(label)} className="flex flex-col items-center">
                <span className="font-serif-display text-2xl text-[#f9e7be] sm:text-3xl">
                  {String(val).padStart(2, "0")}
                </span>
                <span className="text-[10px] tracking-[0.16em] text-[#e6c37a]/80">{label}</span>
              </div>
            ))}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <a
              href={buildGoogleCalendarUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#e6c37a] px-3 py-2 text-xs font-semibold text-[#23100d] transition hover:bg-[#f2d493]"
            >
              <Calendar className="h-3.5 w-3.5" />
              Google Calendar
            </a>
            <button
              type="button"
              onClick={downloadIcsFile}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#e6c37a]/45 bg-[#2a1410] px-3 py-2 text-xs font-medium text-[#f7eed9] transition hover:border-[#e6c37a]"
            >
              <Download className="h-3.5 w-3.5 text-[#e6c37a]" />
              Download .ics
            </button>
          </div>
        </div>
      )}
    </div>
  );
});
