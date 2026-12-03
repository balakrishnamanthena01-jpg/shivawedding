export interface MobileValidationResult {
  valid: boolean;
  digits: string;
  e164: string;
  formatted: string;
  error?: string;
}

export interface ValidatedRsvpInput {
  name: string;
  mobileDigits: string;
  mobileE164: string;
  mobileFormatted: string;
  attending: boolean;
  guestCount: number;
  wishes: string;
}

export type RsvpField = "name" | "mobile" | "attending" | "guestCount" | "wishes";

export type RsvpValidationResult =
  | { ok: true; data: ValidatedRsvpInput }
  | { ok: false; error: string; field: RsvpField };

/**
 * Strips unsafe control characters and collapses extraneous whitespace.
 */
export function sanitizeSingleLineText(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

/**
 * Sanitizes multi-line optional wishes while normalizing line breaks and length.
 */
export function sanitizeWishesText(value: unknown, maxLen = 400): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, maxLen);
}

/**
 * Validates Indian 10-digit mobile numbers (optional +91, 91, or leading 0).
 */
export function normalizeIndianMobile(raw: unknown): MobileValidationResult {
  if (typeof raw !== "string" || !raw.trim()) {
    return {
      valid: false,
      digits: "",
      e164: "",
      formatted: "",
      error: "Please enter your 10-digit mobile number.",
    };
  }

  // Strip allowed punctuation (spaces, dashes, parentheses)
  const compact = raw.trim().replace(/[\s\-().]/g, "");
  let candidate = compact;

  if (candidate.startsWith("+91")) {
    candidate = candidate.slice(3);
  } else if (candidate.startsWith("91") && candidate.length === 12) {
    candidate = candidate.slice(2);
  } else if (candidate.startsWith("0") && candidate.length === 11) {
    candidate = candidate.slice(1);
  }

  if (!/^[6-9]\d{9}$/.test(candidate)) {
    return {
      valid: false,
      digits: "",
      e164: "",
      formatted: "",
      error: "Please enter a valid 10-digit Indian mobile number (optional +91 prefix).",
    };
  }

  return {
    valid: true,
    digits: candidate,
    e164: `+91${candidate}`,
    formatted: `+91 ${candidate.slice(0, 5)} ${candidate.slice(5)}`,
  };
}

/**
 * Validates and normalizes an incoming RSVP submission payload.
 */
export function validateRsvpInput(body: unknown): RsvpValidationResult {
  const payload = typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};

  const name = sanitizeSingleLineText(payload.name, 100);
  if (!name) {
    return {
      ok: false,
      field: "name",
      error: "Please enter your name before sealing your reply.",
    };
  }

  const mobile = normalizeIndianMobile(payload.mobile);
  if (!mobile.valid) {
    return {
      ok: false,
      field: "mobile",
      error: mobile.error || "Please enter a valid 10-digit Indian mobile number.",
    };
  }

  if (typeof payload.attending !== "boolean") {
    return {
      ok: false,
      field: "attending",
      error: "Please select whether you will joyfully attend or regretfully miss.",
    };
  }

  const attending = payload.attending;
  let guestCount = 0;

  if (attending) {
    const rawCount = Number(payload.guestCount);
    if (!Number.isInteger(rawCount) || rawCount < 1 || rawCount > 8) {
      return {
        ok: false,
        field: "guestCount",
        error: "Please select between 1 and 8 guests.",
      };
    }
    guestCount = rawCount;
  }

  const wishes = sanitizeWishesText(payload.wishes, 400);

  return {
    ok: true,
    data: {
      name,
      mobileDigits: mobile.digits,
      mobileE164: mobile.e164,
      mobileFormatted: mobile.formatted,
      attending,
      guestCount,
      wishes,
    },
  };
}
