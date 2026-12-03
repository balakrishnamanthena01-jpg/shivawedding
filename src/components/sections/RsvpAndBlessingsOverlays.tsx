"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, Flame, Loader2, Sparkles, Send } from "lucide-react";
import { COUPLE } from "@/lib/wedding-data";
import { normalizeIndianMobile, validateRsvpInput } from "@/lib/rsvp-validation";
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
  const [mobile, setMobile] = useState("");
  const [attending, setAttending] = useState(true);
  const [guestCount, setGuestCount] = useState(2);
  const [wishes, setWishes] = useState("");
  const [status, setStatus] = useState<RsvpStatus>("IDLE");
  const [errorMsg, setErrorMsg] = useState("");
  const [confirmedMeta, setConfirmedMeta] = useState<{
    id: string;
    updated: boolean;
    mobileFormatted: string;
  } | null>(null);
  const [holdProgress, setHoldProgress] = useState(0);

  const nameInputRef = useRef<HTMLInputElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);
  const holdTimerRef = useRef<number | null>(null);
  const holdStartRef = useRef<number>(0);
  const submittingRef = useRef<boolean>(false);

  // Prefill from ?invite= or ?guest= only while empty
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const inviteName = params.get("invite") || params.get("guest") || "";
    if (inviteName.trim()) {
      setName((curr) => (curr.trim() === "" ? inviteName.trim() : curr));
    }
  }, []);

  const validateCurrentFields = () => {
    const check = validateRsvpInput({
      name,
      mobile,
      attending,
      guestCount: attending ? guestCount : 0,
      wishes,
    });
    if (!check.ok) {
      setErrorMsg(check.error);
      if (check.field === "name") nameInputRef.current?.focus();
      if (check.field === "mobile") mobileInputRef.current?.focus();
      return null;
    }
    return check.data;
  };

  const submitReply = async () => {
    if (submittingRef.current || status === "SENDING") return;
    const validated = validateCurrentFields();
    if (!validated) return;

    submittingRef.current = true;
    setErrorMsg("");
    setStatus("SENDING");

    try {
      const res = await fetch("/api/rsvp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: validated.name,
          mobile: validated.mobileE164,
          attending: validated.attending,
          guestCount: validated.guestCount,
          wishes: validated.wishes,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.accepted) {
        setStatus("RETRY");
        setErrorMsg(data?.error || "Could not seal your reply. Please try again.");
        return;
      }

      const normMobile = normalizeIndianMobile(mobile);
      setConfirmedMeta({
        id: typeof data.id === "string" ? data.id : "",
        updated: Boolean(data.updated),
        mobileFormatted: normMobile.valid ? normMobile.formatted : validated.mobileFormatted,
      });
      setStatus("CONFIRMED");
      templeAudio.unlock();
      templeAudio.playSealEffect();
    } catch {
      setStatus("RETRY");
      setErrorMsg("Network error while sending your reply. Your entries are saved — please retry.");
    } finally {
      submittingRef.current = false;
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
    if (submittingRef.current || status === "SENDING" || status === "CONFIRMED") return;
    if (!validateCurrentFields()) return;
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
    <div className="pointer-events-auto mx-auto w-full max-w-lg px-4">
      <div className="max-h-[calc(100dvh-5.5rem)] overflow-y-auto rounded-2xl border border-[#e6c37a]/55 bg-[#1c0e0c]/95 p-4 text-center shadow-2xl sm:bg-[#1c0e0c]/92 sm:p-7 sm:backdrop-blur-md">
        <h2 className="font-serif-display text-3xl text-[#f7eed9] sm:text-4xl">Your Reply</h2>

        {status === "CONFIRMED" ? (
          <div className="mt-5 space-y-3 py-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#e6c37a] bg-[#8b1e24] text-[#f7eed9] shadow-lg">
              <Check className="h-7 w-7" />
            </div>
            <h3 className="font-serif-display text-2xl text-[#e6c37a]">
              {confirmedMeta?.updated
                ? "Your reply has been updated"
                : attending
                ? "Your seat is sealed with warmth"
                : "Thank you for letting us know"}
            </h3>
            <p className="text-sm text-[#f7eed9]/85">
              {attending
                ? `We look forward to welcoming ${name.trim()} (${guestCount} ${
                    guestCount === 1 ? "guest" : "guests"
                  }) in Karimnagar.`
                : `We will carry your warm wishes with us, ${name.trim()}.`}
            </p>
            {confirmedMeta && (
              <p className="text-[11px] tracking-[0.12em] text-[#e6c37a]/85">
                {confirmedMeta.mobileFormatted}
                {confirmedMeta.id ? ` · Ref: ${confirmedMeta.id}` : ""}
              </p>
            )}
            <button
              type="button"
              onClick={() => setStatus("IDLE")}
              className="mt-2 inline-flex min-h-[44px] items-center px-3 text-xs underline decoration-[#e6c37a]/50 underline-offset-4 text-[#e6c37a] hover:text-[#f7eed9]"
            >
              Update your reply
            </button>
          </div>
        ) : (
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              submitReply();
            }}
            className="mt-4 space-y-4"
          >
            {/* Palm-leaf style Guest Name & Mobile Number */}
            <div className="mx-auto w-full max-w-xs space-y-2.5">
              <div>
                <label htmlFor="rsvp-name" className="sr-only">
                  Guest Name
                </label>
                <input
                  ref={nameInputRef}
                  id="rsvp-name"
                  type="text"
                  required
                  maxLength={100}
                  disabled={busy}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (errorMsg) setErrorMsg("");
                  }}
                  placeholder="Guest name *"
                  className="font-serif-display min-h-[44px] w-full rounded-full border border-[#e6c37a]/60 bg-gradient-to-b from-[#d8b47c] to-[#be9356] px-5 py-2 text-center text-lg font-medium text-[#2b1512] placeholder-[#4a2b17]/75 shadow-inner focus:outline-2 focus:outline-[#f7eed9]"
                />
              </div>

              <div>
                <label htmlFor="rsvp-mobile" className="sr-only">
                  Mobile Number
                </label>
                <input
                  ref={mobileInputRef}
                  id="rsvp-mobile"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  required
                  maxLength={18}
                  disabled={busy}
                  value={mobile}
                  onChange={(e) => {
                    setMobile(e.target.value);
                    if (errorMsg) setErrorMsg("");
                  }}
                  placeholder="Mobile number (+91 / 10 digits) *"
                  className="min-h-[44px] w-full rounded-full border border-[#e6c37a]/55 bg-[#2a1512] px-5 py-2 text-center text-sm tracking-wide text-[#f7eed9] placeholder-[#e6c37a]/60 shadow-inner focus:outline-2 focus:outline-[#e6c37a]"
                />
              </div>
            </div>

            {/* Attendance Toggle */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setAttending(true);
                  if (guestCount < 1) setGuestCount(1);
                }}
                className={`min-h-[44px] rounded-md border px-3 py-2 text-xs font-semibold transition ${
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
                className={`min-h-[44px] rounded-md border px-3 py-2 text-xs font-semibold transition ${
                  !attending
                    ? "border-[#e6c37a] bg-[#d6b376] text-[#24110e]"
                    : "border-[#e6c37a]/30 bg-[#2a1512] text-[#f7eed9]/80"
                }`}
              >
                Regretfully miss
              </button>
            </div>

            {attending && (
              <div>
                <p className="font-inscription text-[10px] tracking-[0.22em] text-[#e6c37a]">
                  A LAMP FOR EACH GUEST (1–8 · INCLUDING YOU)
                </p>
                <div className="mt-2.5 grid grid-cols-4 gap-2 sm:grid-cols-8 sm:gap-1.5">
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
                        className={`flex min-h-[44px] flex-col items-center justify-center rounded-md border py-1.5 text-xs transition ${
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
            )}

            {/* Optional Wishes / Message */}
            <div>
              <label htmlFor="rsvp-wishes" className="sr-only">
                Wishes or message (optional)
              </label>
              <textarea
                id="rsvp-wishes"
                rows={2}
                maxLength={400}
                disabled={busy}
                value={wishes}
                onChange={(e) => setWishes(e.target.value)}
                placeholder="Wishes or message for the couple (optional)"
                className="w-full resize-none rounded-xl border border-[#e6c37a]/35 bg-[#22110e] px-3.5 py-2.5 text-xs text-[#f7eed9] placeholder-[#f7eed9]/50 focus:outline-2 focus:outline-[#e6c37a]"
              />
            </div>

            {errorMsg && (
              <p role="alert" className="rounded-lg border border-[#ff9f96]/35 bg-[#3a1210]/70 px-3 py-2 text-xs font-medium text-[#ff9f96]">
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
                className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-[#e6c37a]/70 bg-[#9b2226] text-xs font-semibold text-[#f8efda] shadow-lg transition hover:scale-105 focus-visible:outline-2 focus-visible:outline-[#e6c37a] disabled:opacity-50"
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
                {busy ? (
                  <Loader2 className="h-5 w-5 animate-spin text-[#f8efda]" />
                ) : (
                  <span className="font-serif-display text-sm">{COUPLE.monogram}</span>
                )}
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
    <div className="pointer-events-none mx-auto flex h-[calc(100dvh-5.5rem)] max-h-[760px] w-full max-w-3xl flex-col items-center justify-between gap-2 px-4 text-center">
      <div className="pointer-events-auto rounded-xl bg-[#120b08]/82 px-4 py-2 sm:bg-[#120b08]/65 sm:px-5 sm:py-2.5 sm:backdrop-blur-sm">
        <p className="font-inscription text-[11px] tracking-[0.26em] text-[#e6c37a]">AKSHATHAI</p>
        <h2 className="font-serif-display mt-0.5 text-2xl text-[#f7eed9] sm:text-4xl">
          {blessingsCount.toLocaleString("en-IN")} <span className="italic">blessings showered</span>
        </h2>
        <p className="mt-1 text-[10px] tracking-[0.16em] text-[#f7eed9]/80 sm:text-[11px]">
          TAP OR DRAG ANYWHERE TO SHOWER RICE &amp; PETALS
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
        className="pointer-events-auto my-auto flex min-h-[100px] w-full max-w-lg flex-1 cursor-crosshair items-center justify-center rounded-2xl border border-transparent transition hover:border-[#e6c37a]/20 focus-visible:outline-2 focus-visible:outline-[#e6c37a]"
      >
        <span className="sr-only">Click or press Enter to shower rice and petals</span>
      </div>

      {/* Written Blessing -> Floating Lamp Form + Recent Lamps */}
      <div className="pointer-events-auto w-full max-w-xl space-y-2">
        {blessingLamps.length > 0 && (
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
            {blessingLamps.slice(-6).reverse().map((lamp) => (
              <div
                key={lamp.id}
                className="shrink-0 rounded-full border border-[#e6c37a]/30 bg-[#1a0d0b]/92 px-3 py-1 text-[11px] italic text-[#f7eed9]/85 sm:bg-[#1a0d0b]/85 sm:backdrop-blur-sm"
              >
                <Sparkles className="mr-1 inline h-3 w-3 text-[#ffbe55]" />
                &ldquo;{lamp.text}&rdquo;
              </div>
            ))}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-2 rounded-xl border border-[#e6c37a]/45 bg-[#1b0c0a]/94 p-2 sm:flex-row sm:bg-[#1b0c0a]/90 sm:backdrop-blur-md"
        >
          <input
            type="text"
            maxLength={160}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Write a blessing — it becomes a lamp on the water"
            aria-label="Write a blessing"
            className="min-h-[44px] flex-1 bg-transparent px-3 py-2 text-sm italic text-[#f7eed9] placeholder-[#f7eed9]/55 focus:outline-none"
          />
          <button
            type="submit"
            disabled={submitting || !draft.trim()}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-[#e6c37a] px-4 py-2 text-xs font-semibold tracking-[0.14em] text-[#23100d] transition hover:bg-[#f2d493] disabled:opacity-45"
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
    <div className="pointer-events-auto mx-auto flex min-h-[calc(100dvh-5.5rem)] max-h-[780px] w-full max-w-2xl flex-col items-center justify-between gap-3 overflow-y-auto px-4 py-2 text-center">
      <div>
        <p className="font-inscription text-[11px] tracking-[0.26em] text-[#e6c37a]">
          A THOUSAND LAMPS
        </p>
        <h2 className="font-serif-display mt-1 text-2xl text-[#f7eed9] sm:text-5xl">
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
            className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#e6c37a] bg-[#2a120f]/90 px-5 py-2.5 text-xs font-semibold tracking-[0.16em] text-[#e6c37a] shadow-xl transition hover:bg-[#3e1a15]"
          >
            <Flame className="h-4 w-4 text-[#ffaa3b]" />
            LIGHT THE FIRST LAMP
          </button>
        )}
      </div>

      {/* Finale Sign-off, Credits & Return to Gopuram */}
      <div
        className={`w-full rounded-2xl border border-[#e6c37a]/40 bg-[#160a08]/93 p-4 transition-opacity duration-700 sm:bg-[#160a08]/88 sm:p-6 sm:backdrop-blur-md ${
          lampsWaveFinished || lampsWaveStartedAt !== null ? "opacity-100" : "opacity-90"
        }`}
      >
        <p className="font-serif-display text-2xl uppercase tracking-[0.05em] text-[#f7e3b5] sm:text-4xl">
          {COUPLE.groomFirst} &amp; {COUPLE.brideFirst}
        </p>
        <p className="mt-1 text-[11px] tracking-[0.18em] text-[#e6c37a] sm:text-xs sm:tracking-[0.22em]">
          {COUPLE.dateLong}
        </p>
        <p className="mt-2.5 text-xs text-[#f7eed9]/80 sm:mt-3 sm:text-sm">
          Invited by Smt. &amp; Sri Manthena Vijaya, Bhoolaxmi-Ravinder Chary · Co-Invited by Smt. &amp; Sri Poloju Varalaxmi-Charana Charyulu.
        </p>
        <p className="mt-1 text-xs text-[#e6c37a]/90">
          With best regards: Manthena Mallikharjun Chary &amp; Near &amp; Dear
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-3 sm:mt-5">
          <button
            type="button"
            onClick={scrollToTop}
            className="min-h-[44px] rounded-lg bg-[#e6c37a] px-5 py-2.5 text-xs font-semibold tracking-[0.16em] text-[#23100d] transition hover:bg-[#f2d493]"
          >
            REVISIT THE GOPURAM
          </button>
        </div>

        <p className="mt-3 text-[10px] leading-relaxed text-[#f7eed9]/50 sm:mt-4">
          Mahalaxmi Function Hall (Convention A/C) · Choppadandi Road, Theegalaguttapalli, Karimnagar.
        </p>
      </div>
    </div>
  );
});
