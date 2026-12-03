import { NextRequest, NextResponse } from "next/server";
import { validateRsvpInput } from "@/lib/rsvp-validation";
import {
  getGoogleSheetsConfig,
  getMissingGoogleEnvVars,
  upsertRsvpToGoogleSheets,
} from "@/lib/google-sheets";

export const runtime = "nodejs";

const RATE_WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS_PER_IP = 12;
const ipHits = new Map<string, number[]>();
const recentMobileSubmissions = new Map<string, number>();

function getClientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) {
    return fwd.split(",")[0]?.trim() || "unknown";
  }
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const cutoff = now - RATE_WINDOW_MS;
  const recent = (ipHits.get(ip) || []).filter((ts) => ts > cutoff);
  if (recent.length >= MAX_REQUESTS_PER_IP) {
    ipHits.set(ip, recent);
    return true;
  }
  recent.push(now);
  ipHits.set(ip, recent);
  return false;
}

export async function POST(req: NextRequest) {
  try {
    const clientIp = getClientIp(req);
    if (isRateLimited(clientIp)) {
      return NextResponse.json(
        {
          accepted: false,
          error: "Too many RSVP attempts in a short time. Please wait a few minutes and try again.",
        },
        { status: 429 }
      );
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { accepted: false, error: "Invalid request payload. Please try again." },
        { status: 400 }
      );
    }

    const validation = validateRsvpInput(body);
    if (!validation.ok) {
      return NextResponse.json(
        { accepted: false, error: validation.error, field: validation.field },
        { status: 400 }
      );
    }

    const { data } = validation;

    // Prevent rapid accidental double-clicks for the same mobile number within 5 seconds
    const lastMobileTs = recentMobileSubmissions.get(data.mobileDigits) || 0;
    if (Date.now() - lastMobileTs < 5000) {
      return NextResponse.json(
        {
          accepted: false,
          error: "Your RSVP was just submitted. Please wait a moment before updating again.",
        },
        { status: 429 }
      );
    }

    const config = getGoogleSheetsConfig();
    if (!config) {
      const missingVars = getMissingGoogleEnvVars();
      console.error(
        `[/api/rsvp] Google Sheets integration disabled — missing server env var(s): ${missingVars.join(", ")}`
      );
      return NextResponse.json(
        {
          accepted: false,
          error:
            process.env.NODE_ENV === "development"
              ? `RSVP storage is not configured locally. Add ${missingVars.join(", ")} to .env.local and restart the dev server.`
              : "RSVP storage is not configured on the server yet. Please contact the hosts directly.",
          ...(process.env.NODE_ENV === "development" ? { missingEnv: missingVars } : {}),
        },
        { status: 503 }
      );
    }

    const result = await upsertRsvpToGoogleSheets(data, config);
    recentMobileSubmissions.set(data.mobileDigits, Date.now());

    return NextResponse.json({
      accepted: true,
      id: result.rsvpId,
      updated: result.action === "updated",
      attending: data.attending,
      guestCount: data.guestCount,
      submittedAtIst: result.timestampIst,
    });
  } catch (err) {
    console.error("[/api/rsvp] Failed to persist RSVP:", err instanceof Error ? err.message : "Unknown error");
    return NextResponse.json(
      {
        accepted: false,
        error: "Unable to save your reply to Google Sheets right now. Please retry or message us on WhatsApp.",
      },
      { status: 502 }
    );
  }
}
