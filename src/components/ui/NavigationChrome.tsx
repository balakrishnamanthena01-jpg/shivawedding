"use client";

import React, { useState } from "react";
import { Volume2, VolumeX, Menu, X, Compass } from "lucide-react";
import { CHAPTERS, COUPLE } from "@/lib/wedding-data";
import { useJourneyCore, useNavState } from "@/lib/journey-store";

export const NavigationChrome = React.memo(function NavigationChrome() {
  const { scrollToChapter, scrollToTop, toggleMute, unlockFirstGesture } = useJourneyCore();
  const { activeChapterIndex, muted } = useNavState();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <>
      {/* Top Bar */}
      <header className="safe-top-pad pointer-events-none fixed inset-x-0 top-0 z-40 flex items-center justify-between px-4 pb-2 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] sm:px-7 sm:py-5">
        <button
          type="button"
          onClick={() => {
            unlockFirstGesture();
            setMenuOpen((o) => !o);
          }}
          aria-expanded={menuOpen}
          aria-label="Open chapter menu"
          className="pointer-events-auto inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-md border border-[#e6c37a]/40 bg-[#220f0d]/85 px-3.5 py-2 text-xs font-medium tracking-[0.2em] text-[#e6c37a] backdrop-blur-md transition hover:border-[#e6c37a] hover:bg-[#331613] focus-visible:outline-2 focus-visible:outline-[#e6c37a]"
        >
          {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          <span className="font-serif-display text-sm tracking-[0.18em]">{COUPLE.monogram}</span>
        </button>

        <button
          type="button"
          onClick={toggleMute}
          aria-pressed={!muted}
          aria-label={muted ? "Turn temple audio on" : "Mute temple audio"}
          className="pointer-events-auto inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-md border border-[#e6c37a]/40 bg-[#220f0d]/85 px-3.5 py-2 text-[11px] font-medium tracking-[0.18em] text-[#f7eed9] backdrop-blur-md transition hover:border-[#e6c37a] hover:bg-[#331613] focus-visible:outline-2 focus-visible:outline-[#e6c37a]"
        >
          {muted ? (
            <VolumeX className="h-4 w-4 text-[#e6c37a]/70" />
          ) : (
            <Volume2 className="h-4 w-4 text-[#e6c37a]" />
          )}
          <span>{muted ? "SOUND OFF" : "SOUND ON"}</span>
        </button>
      </header>

      {/* Chapter Drawer */}
      {menuOpen && (
        <nav
          aria-label="Wedding chapters"
          className="fixed left-4 top-[max(4.25rem,calc(env(safe-area-inset-top)+3.5rem))] z-50 flex max-h-[calc(100dvh-5.25rem)] w-72 max-w-[calc(100vw-2rem)] flex-col rounded-xl border border-[#e6c37a]/40 bg-[#1c0c0a]/95 p-4 shadow-2xl backdrop-blur-xl sm:left-7"
        >
          <div className="mb-2.5 flex shrink-0 items-center justify-between border-b border-[#e6c37a]/20 pb-2">
            <span className="font-inscription text-[11px] tracking-[0.22em] text-[#e6c37a]">
              TEMPLE JOURNEY
            </span>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="inline-flex min-h-[36px] items-center gap-1 px-2 text-[11px] tracking-wider text-[#f7eed9]/75 hover:text-[#e6c37a]"
            >
              <Compass className="h-3.5 w-3.5" /> Sky
            </button>
          </div>
          <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-1">
            {CHAPTERS.map((ch) => {
              const active = activeChapterIndex === ch.index;
              return (
                <li key={ch.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      scrollToChapter(ch.id);
                    }}
                    className={`flex min-h-[42px] w-full items-center justify-between rounded-lg px-3 py-2 text-left transition ${
                      active
                        ? "bg-[#e6c37a]/20 text-[#e6c37a]"
                        : "text-[#f7eed9]/80 hover:bg-[#e6c37a]/10 hover:text-[#f7eed9]"
                    }`}
                  >
                    <span className="font-serif-display text-base">{ch.title}</span>
                    <span className="text-[10px] uppercase tracking-[0.18em] opacity-65">
                      {ch.tamilSubtitle}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              scrollToTop();
            }}
            className="mt-3 min-h-[42px] w-full shrink-0 rounded-md border border-[#e6c37a]/35 py-2 text-center text-[11px] uppercase tracking-[0.18em] text-[#e6c37a] hover:bg-[#e6c37a]/15"
          >
            Revisit the Gopuram
          </button>
        </nav>
      )}

      {/* Right-Edge Vertical Chapter Rail */}
      <aside
        aria-label="Chapter progress rail"
        className="pointer-events-auto fixed right-3 top-1/2 z-30 hidden -translate-y-1/2 flex-col items-center gap-2.5 sm:flex md:right-5"
      >
        <div className="absolute bottom-2 top-2 w-px bg-[#e6c37a]/25" aria-hidden="true" />
        {CHAPTERS.map((ch) => {
          const active = activeChapterIndex === ch.index;
          return (
            <button
              key={ch.id}
              type="button"
              onClick={() => {
                unlockFirstGesture();
                scrollToChapter(ch.id);
              }}
              aria-label={`Jump to ${ch.title}`}
              title={ch.title}
              className="group relative flex h-4 w-4 items-center justify-center focus-visible:outline-none"
            >
              <span
                className={`block rounded-full border transition-all duration-300 ${
                  active
                    ? "h-2.5 w-2.5 border-[#f7eed9] bg-[#e6c37a] shadow-[0_0_10px_rgba(230,195,122,0.9)]"
                    : "h-2 w-2 border-[#e6c37a]/60 bg-[#1a0d0a] group-hover:scale-125 group-hover:border-[#e6c37a]"
                }`}
              />
              <span className="pointer-events-none absolute right-6 whitespace-nowrap rounded bg-[#1c0c0a]/90 px-2 py-0.5 text-[10px] tracking-[0.16em] text-[#e6c37a] opacity-0 transition group-hover:opacity-100">
                {ch.title}
              </span>
            </button>
          );
        })}
      </aside>
    </>
  );
});
