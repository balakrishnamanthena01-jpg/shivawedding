import { NextRequest, NextResponse } from "next/server";
import { CELEBRATIONS, DIETARY_OPTIONS } from "@/lib/wedding-data";
import { saveRsvpRecord, RsvpRecord } from "@/lib/store";

const ALLOWED_EVENT_IDS = new Set(CELEBRATIONS.map((c) => c.id));
const ALLOWED_DIETARY = new Set<string>(DIETARY_OPTIONS);

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const rawName = typeof body?.name === "string" ? body.name.trim() : "";
    if (!rawName || rawName.length > 100) {
      return NextResponse.json(
        { accepted: false, error: "Please share your name before sealing your reply." },
        { status: 400 }
      );
    }

    const attending = Boolean(body?.attending);
    const guestCount = attending
      ? Math.max(1, Math.min(8, Math.round(Number(body?.guestCount) || 1)))
      : 0;

    const events: string[] = attending && Array.isArray(body?.events)
      ? Array.from(
          new Set(
            body.events
              .filter((e: unknown): e is string => typeof e === "string")
              .filter((e: string) => ALLOWED_EVENT_IDS.has(e))
          )
        )
      : [];

    const rawMeal = typeof body?.mealPreference === "string" ? body.mealPreference : "Vegetarian";
    const mealPreference = ALLOWED_DIETARY.has(rawMeal) ? rawMeal : "Vegetarian";

    const record: RsvpRecord = {
      id: `rsvp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: rawName,
      attending,
      guestCount,
      events,
      mealPreference,
      submittedAt: new Date().toISOString(),
    };

    let forwarded = false;
    const webhookUrl = process.env.RSVP_WEBHOOK_URL;
    if (webhookUrl) {
      try {
        const res = await fetch(webhookUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(record),
        });
        forwarded = res.ok;
      } catch {
        forwarded = false;
      }
    }

    if (!forwarded) {
      await saveRsvpRecord(record);
    }

    return NextResponse.json({
      accepted: true,
      id: record.id,
      attending: record.attending,
      guestCount: record.guestCount,
      events: record.events,
    });
  } catch {
    return NextResponse.json(
      { accepted: false, error: "Unable to process your reply right now. Please try again." },
      { status: 400 }
    );
  }
}
