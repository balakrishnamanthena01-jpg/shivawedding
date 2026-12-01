import { NextRequest, NextResponse } from "next/server";
import { loadBlessingStore, saveBlessingStore, BlessingLamp } from "@/lib/store";

export async function GET() {
  const store = await loadBlessingStore();
  // Return only public fields (no author details)
  const lamps = store.lamps.slice(-24).map((l) => ({
    id: l.id,
    text: l.text,
  }));
  return NextResponse.json({
    count: store.count,
    lamps,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const store = await loadBlessingStore();

    const rawIncrement = Number(body?.increment ?? 0);
    const boundedIncrement = Number.isFinite(rawIncrement)
      ? Math.max(0, Math.min(50, Math.floor(rawIncrement)))
      : 0;

    const rawMessage = typeof body?.message === "string" ? body.message.trim() : "";
    const cleanedMessage = rawMessage.replace(/\s+/g, " ").slice(0, 160);

    if (boundedIncrement === 0 && !cleanedMessage) {
      return NextResponse.json({ accepted: false, error: "Nothing to record." }, { status: 400 });
    }

    store.count += boundedIncrement;

    let newLamp: { id: string; text: string } | null = null;
    if (cleanedMessage) {
      const lampEntry: BlessingLamp = {
        id: `lamp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        text: cleanedMessage,
        createdAt: new Date().toISOString(),
      };
      store.lamps.push(lampEntry);
      if (store.lamps.length > 80) {
        store.lamps = store.lamps.slice(-80);
      }
      store.count += 1;
      newLamp = { id: lampEntry.id, text: lampEntry.text };
    }

    await saveBlessingStore(store);

    return NextResponse.json({
      accepted: true,
      count: store.count,
      lamp: newLamp,
      lamps: store.lamps.slice(-24).map((l) => ({ id: l.id, text: l.text })),
    });
  } catch {
    return NextResponse.json(
      { accepted: false, error: "Could not record blessing right now." },
      { status: 400 }
    );
  }
}
