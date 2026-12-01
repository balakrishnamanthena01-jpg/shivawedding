import { promises as fs } from "fs";
import path from "path";

export interface RsvpRecord {
  id: string;
  name: string;
  attending: boolean;
  guestCount: number;
  events: string[];
  mealPreference: string;
  submittedAt: string;
}

export interface BlessingLamp {
  id: string;
  text: string;
  createdAt: string;
}

export interface BlessingStore {
  count: number;
  lamps: BlessingLamp[];
}

const DATA_DIR = path.join(process.cwd(), "data");
const RSVP_FILE = path.join(DATA_DIR, "rsvps.json");
const BLESSINGS_FILE = path.join(DATA_DIR, "blessings.json");

const INITIAL_BLESSINGS: BlessingStore = {
  count: 2202,
  lamps: [
    {
      id: "lamp-seed-1",
      text: "May your home always be filled with jasmine, laughter, and warm filter coffee.",
      createdAt: "2026-11-28T09:00:00.000Z",
    },
    {
      id: "lamp-seed-2",
      text: "Wishing Shivashankar and Tejashwini a lifetime of grace, warmth, and joy in Karimnagar.",
      createdAt: "2026-11-29T14:20:00.000Z",
    },
    {
      id: "lamp-seed-3",
      text: "May every season bring deeper kindness and bright lamps to your courtyard.",
      createdAt: "2026-11-30T18:15:00.000Z",
    },
  ],
};

async function ensureDir(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

export async function loadRsvps(): Promise<RsvpRecord[]> {
  await ensureDir();
  try {
    const raw = await fs.readFile(RSVP_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveRsvpRecord(record: RsvpRecord): Promise<void> {
  await ensureDir();
  const list = await loadRsvps();
  list.push(record);
  await fs.writeFile(RSVP_FILE, JSON.stringify(list, null, 2), "utf8");
}

export async function loadBlessingStore(): Promise<BlessingStore> {
  await ensureDir();
  try {
    const raw = await fs.readFile(BLESSINGS_FILE, "utf8");
    const parsed = JSON.parse(raw);
    if (typeof parsed?.count === "number" && Array.isArray(parsed?.lamps)) {
      return parsed;
    }
  } catch {
    // Initialize below
  }
  await fs.writeFile(BLESSINGS_FILE, JSON.stringify(INITIAL_BLESSINGS, null, 2), "utf8");
  return INITIAL_BLESSINGS;
}

export async function saveBlessingStore(store: BlessingStore): Promise<void> {
  await ensureDir();
  await fs.writeFile(BLESSINGS_FILE, JSON.stringify(store, null, 2), "utf8");
}
