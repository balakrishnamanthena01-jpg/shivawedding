"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, Flame, Sparkles, Send } from "lucide-react";
import { CELEBRATIONS, COUPLE, DIETARY_OPTIONS, DietaryOption } from "@/lib/wedding-data";
import {
  useBlessingsState,
  useJourneyCore,
  useLampsFinaleState,
} from "@/lib/journey-store";
import { templeAudio } from "@/lib/audio";

type RsvpStatus = "IDLE" | "SENDING" | "CONFIRMED" | "RETRY";

export const RsvpOverlay = React.memo(function RsvpOverlay() {
  const { unlockFirstGesture } = useJourneyCore();
  const [name, setName] = useState("");
  const [attending, setAttending] = useState(true);
  const [guestCount, setGuestCount] = useState(2);
  const [selectedEvents, setSelectedEvents] = useState<string[]>(
    CELEBRATIONS.map((c) => c.id)
  );
  const [mealPreference, setMealPreference] = useState<DietaryOption>("Vegetarian");
  const [status, setStatus] = useState<RsvpStatus>("IDLE");
  const [errorMsg, setErrorMsg] = useState("");
  const [holdProgress, setHoldProgress] = useState(0);

  const nameInputRef = useRef<HTMLInputElement>(null);
  const holdTimerRef = useRef<number | null>(null);
  const holdStartRef = useRef<number>(0);

  // Prefill from ?invite= or ?guest= only while empty
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const inviteName = params.get("invite") || params.get("guest") || "";
    if (inviteName.trim()) {
      setName((curr) => (curr.trim() === "" ? inviteName.trim() : curr));
    }
  }, []);

  const toggleEvent = (id: string) => {
    setSelectedEvents((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const submitReply = async () => {
    if (status === "SENDING") return;
    const trimmed = name.trim();
    if (!trimmed) {
      setErrorMsg("Please enter your name before sealing your reply.");
      nameInputRef.current?.focus();
      return;
    }

    setErrorMsg("");
    setStatus("SENDING");

    const payload = {
      name: trimmed,
      attending,
      guestCount: attending ? guestCount : 0,
      events: attending ? selectedEvents : [],
      mealPreference,
    };

    try {
      const res = await fetch("/api/rsvp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data?.accepted) {
        setStatus("RETRY");
        setErrorMsg(data?.error || "Could not seal your reply. Please try again.");
        return;
      }
      setStatus("CONFIRMED");
      templeAudio.unlock();
      templeAudio.playSealEffect();
    } catch {
      setStatus("RETRY");
      setErrorMsg("Network error while sending your reply. Your entries are saved — please retry.");
    }
  };

  const cancelHold = () => {
    if (holdTimerRef.current !== null) {
      cancelAnimationFrame(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setHoldProgress(0);
  };

  const startHold = () => {
    unlockFirstGesture();
    if (status === "SENDING" || status === "CONFIRMED") return;
    if (!name.trim()) {
      setErrorMsg("Please enter your name before sealing your reply.");
      nameInputRef.current?.focus();
      return;
    }
    setErrorMsg("");
    holdStartRef.current = performance.now();
    const duration = 700;

    const tick = () => {
      const elapsed = performance.now() - holdStartRef.current;
      const pct = Math.min(1, elapsed / duration);
      setHoldProgress(pct);
      if (pct >= 1) {
        holdTimerRef.current = null;
        setHoldProgress(0);
        submitReply();
      } else {
        holdTimerRef.current = requestAnimationFrame(tick);
      }
    };
    holdTimerRef.current = requestAnimationFrame(tick);
  };

  const busy = status === "SENDING";

  return (
    <div className="pointer-events-auto mx-auto w-full max-w-xl px-4">
      <div className="rounded-2xl border border-[#e6c37a]/55 bg-[#1c0e0c]/92 p-5 text-center shadow-2xl backdrop-blur-md sm:p-7">
        <h2 className="font-serif-display text-3xl text-[#f7eed9] sm:text-4xl">Your Reply</h2>

        {status === "CONFIRMED" ? (
          <div className="mt-6 space-y-3 py-6">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#e6c37a] bg-[#8b1e24] text-[#f7eed9] shadow-lg">
              <Check className="h-7 w-7" />
            </div>
            <h3 className="font-serif-display text-2xl text-[#e6c37a]">
              {attending ? "Your seat is sealed with warmth" : "Thank you for letting us know"}
            </h3>
            <p className="text-sm text-[#f7eed9]/80">
              {attending
                ? `We look forward to welcoming ${name.trim()} (${guestCount} ${
                    guestCount === 1 ? "guest" : "guests"
                  }) in Karimnagar.`
                : `We will carry your warm wishes with us, ${name.trim()}.`}
            </p>
            <button
              type="button"
              onClick={() => setStatus("IDLE")}
              className="mt-2 text-xs underline decoration-[#e6c37a]/50 underline-offset-4 text-[#e6c37a] hover:text-[#f7eed9]"
            >
              Update your reply
            </button>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitReply();
            }}
            className="mt-4 space-y-5"
          >
            {/* Palm-leaf style Name Input */}
            <div>
              <label htmlFor="rsvp-name" className="sr-only">
                Your name
              </label>
              <input
                ref={nameInputRef}
                id="rsvp-name"
                type="text"
                disabled={busy}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="font-serif-display w-full max-w-xs rounded-full border border-[#e6c37a]/60 bg-gradient-to-b from-[#d8b47c] to-[#be9356] px-5 py-2 text-center text-lg font-medium text-[#2b1512] placeholder-[#4a2b17]/70 shadow-inner focus:outline-2 focus:outline-[#f7eed9]"
              />
            </div>

            {/* Attendance Toggle */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => setAttending(true)}
                className={`rounded-md border px-3 py-2 text-xs font-semibold transition ${
                  attending
                    ? "border-[#e6c37a] bg-[#d6b376] text-[#24110e]"
                    : "border-[#e6c37a]/30 bg-[#2a1512] text-[#f7eed9]/80"
                }`}
              >
                Joyfully attend
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setAttending(false)}
                className={`rounded-md border px-3 py-2 text-xs font-semibold transition ${
                  !attending
                    ? "border-[#e6c37a] bg-[#d6b376] text-[#24110e]"
                    : "border-[#e6c37a]/30 bg-[#2a1512] text-[#f7eed9]/80"
                }`}
              >
                Regretfully miss
              </button>
            </div>

            {attending && (
              <>
                {/* Guest Count Lamps (1..8) */}
                <div>
                  <p className="font-inscription text-[10px] tracking-[0.22em] text-[#e6c37a]">
                    A LAMP FOR EACH GUEST
                  </p>
                  <div className="mt-2 grid grid-cols-8 gap-1.5">
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => {
                      const lit = n <= guestCount;
                      return (
                        <button
                          key={n}
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            unlockFirstGesture();
                            setGuestCount(n);
                            templeAudio.playLampSpark(n - 1);
                          }}
                          aria-label={`${n} ${n === 1 ? "guest" : "guests"}`}
                          aria-pressed={guestCount === n}
                          className={`flex flex-col items-center rounded-md border py-1.5 text-xs transition ${
                            guestCount === n
                              ? "border-[#e6c37a] bg-[#3b1b16] text-[#f9e5b4]"
                              : "border-[#e6c37a]/20 bg-[#22110e] text-[#f7eed9]/70 hover:border-[#e6c37a]/50"
                          }`}
                        >
                          <Flame
                            className={`h-3.5 w-3.5 ${
                              lit ? "text-[#ffaf38]" : "text-[#573a32]"
                            }`}
                          />
                          <span className="mt-0.5 text-[11px]">{n}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Celebrations to Attend */}
                <div>
                  <p className="font-inscription text-[10px] tracking-[0.22em] text-[#e6c37a]">
                    CELEBRATIONS TO ATTEND
                  </p>
                  <div className="mt-2 flex flex-wrap justify-center gap-2">
                    {CELEBRATIONS.map((c) => {
                      const active = selectedEvents.includes(c.id);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          disabled={busy}
                          onClick={() => toggleEvent(c.id)}
                          aria-pressed={active}
                          className={`rounded-md border px-2.5 py-1.5 text-[11px] transition ${
                            active
                              ? "border-[#e6c37a] bg-[#e6c37a]/20 text-[#f9e7be]"
                              : "border-[#e6c37a]/20 bg-[#23110e] text-[#f7eed9]/55"
                          }`}
                        >
                          {c.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Dietary Preferences */}
                <div>
                  <p className="font-inscription text-[10px] tracking-[0.22em] text-[#e6c37a]">
                    AT THE FEAST
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {DIETARY_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        disabled={busy}
                        onClick={() => setMealPreference(opt)}
                        aria-pressed={mealPreference === opt}
                        className={`rounded-md border px-2 py-1.5 text-[11px] transition ${
                          mealPreference === opt
                            ? "border-[#e6c37a] bg-[#e6c37a]/20 text-[#f9e7be]"
                            : "border-[#e6c37a]/25 bg-[#23110e] text-[#f7eed9]/75"
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {errorMsg && (
              <p role="alert" className="text-xs font-medium text-[#ff9f96]">
                {errorMsg}
              </p>
            )}

            {/* Wax Seal Hold-to-Submit (pointer hold) / Instant Submit (keyboard Enter/Space) */}
            <div className="flex items-center justify-center gap-3 pt-1">
              <button
                type="button"
                disabled={busy}
                onPointerDown={startHold}
                onPointerUp={cancelHold}
                onPointerLeave={cancelHold}
                onPointerCancel={cancelHold}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    submitReply();
                  }
                }}
                aria-label="Hold to seal your reply (or press Enter to submit)"
                className="relative flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#e6c37a]/70 bg-[#9b2226] text-xs font-semibold text-[#f8efda] shadow-lg transition hover:scale-105 focus-visible:outline-2 focus-visible:outline-[#e6c37a] disabled:opacity-50"
              >
                <svg className="absolute -inset-1.5 h-[64px] w-[64px] -rotate-90" viewBox="0 0 64 64">
                  <circle
                    cx="32"
                    cy="32"
                    r="28"
                    fill="none"
                    stroke="#e6c37a"
                    strokeWidth="3"
                    strokeDasharray={176}
                    strokeDashoffset={176 * (1 - holdProgress)}
                  />
                </svg>
                <span className="font-serif-display text-sm">{COUPLE.monogram}</span>
              </button>
              <span className="text-xs text-[#f7eed9]/85">
                {busy
                  ? "Sealing your reply…"
                  : status === "RETRY"
                  ? "Hold seal to retry"
                  : "Hold to seal your reply"}
              </span>
            </div>
          </form>
        )}
      </div>
    </div>
  );
});

export const BlessingsOverlay = React.memo(function BlessingsOverlay() {
  const { showerBlessing, submitWrittenBlessing, unlockFirstGesture } = useJourneyCore();
  const { blessingsCount, blessingLamps } = useBlessingsState();
  const [draft, setDraft] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

  const handlePointerShower = (e: React.PointerEvent<HTMLDivElement>) => {
    unlockFirstGesture();
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ny = -(((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);
    showerBlessing(nx, ny);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || submitting) return;
    unlockFirstGesture();
    setSubmitting(true);
    setStatusMsg("");
    const ok = await submitWrittenBlessing(draft);
    setSubmitting(false);
    if (ok) {
      setDraft("");
      setStatusMsg("Your lamp is now floating on the temple tank.");
    } else {
      setStatusMsg("Unable to float lamp right now — please try again.");
    }
  };

  return (
    <div className="pointer-events-none mx-auto flex h-[82vh] w-full max-w-3xl flex-col items-center justify-between px-4 text-center">
      <div className="pointer-events-auto rounded-xl bg-[#120b08]/65 px-5 py-2.5 backdrop-blur-sm">
        <p className="font-inscription text-[11px] tracking-[0.26em] text-[#e6c37a]">AKSHATHAI</p>
        <h2 className="font-serif-display mt-0.5 text-3xl text-[#f7eed9] sm:text-4xl">
          {blessingsCount.toLocaleString("en-IN")} <span className="italic">blessings showered</span>
        </h2>
        <p className="mt-1 text-[11px] tracking-[0.18em] text-[#f7eed9]/80">
          CLICK OR DRAG ANYWHERE TO SHOWER RICE &amp; PETALS
        </p>
      </div>

      {/* Interactive Shower Catch Zone over the Shrine & Tank */}
      <div
        onPointerDown={handlePointerShower}
        onPointerMove={(e) => {
          if (e.buttons > 0) handlePointerShower(e);
        }}
        role="button"
        tabIndex={0}
        aria-label="Shower akshathai rice and flower petals"
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            showerBlessing(0, 0.2);
          }
        }}
        className="pointer-events-auto my-auto flex h-44 w-full max-w-lg cursor-crosshair items-center justify-center rounded-2xl border border-transparent transition hover:border-[#e6c37a]/20 focus-visible:outline-2 focus-visible:outline-[#e6c37a]"
      >
        <span className="sr-only">Click or press Enter to shower rice and petals</span>
      </div>

      {/* Written Blessing -> Floating Lamp Form + Recent Lamps */}
      <div className="pointer-events-auto w-full max-w-xl space-y-2.5">
        {blessingLamps.length > 0 && (
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
            {blessingLamps.slice(-6).reverse().map((lamp) => (
              <div
                key={lamp.id}
                className="shrink-0 rounded-full border border-[#e6c37a]/30 bg-[#1a0d0b]/85 px-3 py-1 text-[11px] italic text-[#f7eed9]/85 backdrop-blur-sm"
              >
                <Sparkles className="mr-1 inline h-3 w-3 text-[#ffbe55]" />
                &ldquo;{lamp.text}&rdquo;
              </div>
            ))}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-2 rounded-xl border border-[#e6c37a]/45 bg-[#1b0c0a]/90 p-2 backdrop-blur-md sm:flex-row"
        >
          <input
            type="text"
            maxLength={160}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Write a blessing — it becomes a lamp on the water"
            aria-label="Write a blessing"
            className="flex-1 bg-transparent px-3 py-2 text-sm italic text-[#f7eed9] placeholder-[#f7eed9]/55 focus:outline-none"
          />
          <button
            type="submit"
            disabled={submitting || !draft.trim()}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#e6c37a] px-4 py-2 text-xs font-semibold tracking-[0.14em] text-[#23100d] transition hover:bg-[#f2d493] disabled:opacity-45"
          >
            <Send className="h-3.5 w-3.5" />
            FLOAT A LAMP
          </button>
        </form>
        {statusMsg && (
          <p aria-live="polite" className="text-xs text-[#e6c37a]">
            {statusMsg}
          </p>
        )}
      </div>
    </div>
  );
});

export const ThousandLampsOverlay = React.memo(function ThousandLampsOverlay() {
  const { triggerThousandLamps, scrollToTop, unlockFirstGesture } = useJourneyCore();
  const { lampsWaveStartedAt, lampsWaveFinished } = useLampsFinaleState();

  return (
    <div className="pointer-events-auto mx-auto flex h-[80vh] w-full max-w-2xl flex-col items-center justify-between px-4 text-center">
      <div>
        <p className="font-inscription text-[11px] tracking-[0.26em] text-[#e6c37a]">
          A THOUSAND LAMPS
        </p>
        <h2 className="font-serif-display mt-1 text-3xl text-[#f7eed9] sm:text-5xl">
          {lampsWaveFinished
            ? "The courtyard is aglow with your wishes"
            : "Light one agal deepam to begin"}
        </h2>
        {lampsWaveStartedAt === null && (
          <button
            type="button"
            onClick={() => {
              unlockFirstGesture();
              triggerThousandLamps();
            }}
            className="mt-4 inline-flex items-center gap-2 rounded-full border border-[#e6c37a] bg-[#2a120f]/90 px-5 py-2.5 text-xs font-semibold tracking-[0.16em] text-[#e6c37a] shadow-xl transition hover:bg-[#3e1a15]"
          >
            <Flame className="h-4 w-4 text-[#ffaa3b]" />
            LIGHT THE FIRST LAMP
          </button>
        )}
      </div>

      {/* Finale Sign-off, Credits & Return to Gopuram */}
      <div
        className={`w-full rounded-2xl border border-[#e6c37a]/40 bg-[#160a08]/88 p-6 backdrop-blur-md transition-opacity duration-700 ${
          lampsWaveFinished || lampsWaveStartedAt !== null ? "opacity-100" : "opacity-90"
        }`}
      >
        <p className="font-serif-display text-4xl text-[#f7e3b5] sm:text-5xl">
          {COUPLE.groomFirst} &amp; {COUPLE.brideFirst}
        </p>
        <p className="mt-1 text-xs tracking-[0.22em] text-[#e6c37a]">{COUPLE.dateLong}</p>
        <p className="mt-3 text-sm text-[#f7eed9]/80">
          Invited by Smt. &amp; Sri Manthena Vijaya, Bhoolaxmi-Ravinder Chary · Co-Invited by Smt. &amp; Sri Poloju Varalaxmi-Charana Charyulu.
        </p>
        <p className="mt-1 text-xs text-[#e6c37a]/90">
          With best regards: Manthena Mallikharjun Chary &amp; Near &amp; Dear
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={scrollToTop}
            className="rounded-lg bg-[#e6c37a] px-5 py-2.5 text-xs font-semibold tracking-[0.16em] text-[#23100d] transition hover:bg-[#f2d493]"
          >
            REVISIT THE GOPURAM
          </button>
        </div>

        <p className="mt-4 text-[10px] leading-relaxed text-[#f7eed9]/50">
          Mahalaxmi Convention Hall A/C · Choppadandi Road, Theegalaguttapalli, Karimnagar.
        </p>
      </div>
    </div>
  );
});
