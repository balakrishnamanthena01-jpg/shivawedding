export interface ChapterDef {
  id: string;
  index: number;
  title: string;
  tamilSubtitle: string;
  heightVh: number;
  hasStickySpan?: boolean;
}

export interface StoryMoment {
  id: string;
  location: string;
  year: string;
  title: string;
  copy: string;
  photo: string;
  width: number;
  height: number;
  alt: string;
}

export interface CelebrationEvent {
  id: string;
  name: string;
  meaning: string;
  dateLabel: string;
  timeLabel: string;
  venue: string;
  dressCode: string;
  swatches: { name: string; hex: string }[];
  courtyardTint: string;
  image: string;
  imageWidth: number;
  imageHeight: number;
}

export interface FeastDish {
  id: string;
  name: string;
  description: string;
  /** Normalized position on the banana leaf: x in [-1, 1], z in [-0.55, 0.55] */
  leafPos: [number, number];
  color: string;
  accent: string;
  shape: "rice" | "mound" | "cup" | "vada" | "appalam" | "ladle" | "sweet";
}

export interface MedallionInfo {
  id: string;
  label: string;
  primary: string;
  secondary: string;
  detail: string;
}

export const COUPLE = {
  groomFirst: "SHIVASHANKAR",
  brideFirst: "TEJASHWINI",
  monogram: "S & T",
  blessingsLine: "Sreerasthu ! · Shubhamasthu !! · Kalyanamastu !!!",
  tagline: "We solicit your gracious presence",
  dateShort: "12 DECEMBER 2026 · 08:47 AM · KARIMNAGAR",
  dateLong: "SATURDAY · 12 DECEMBER, 2026 · 08:47 AM · KARIMNAGAR",
  nakshatramLine: "Utharashada Nakshatram · Dhanur Lagnam",
  venueShort: "MAHALAXMI FUNCTION HALL (CONVENTION A/C) · CHOPPADANDI RD, THEEGALAGUTTAPALLI, KARIMNAGAR",
  city: "Karimnagar",
  groomFamily: {
    heading: "THE GROOM'S FAMILY",
    fullName: "Chi. Shivashankar Chary",
    surname: "B.Tech. (Software)",
    relation: "ELDEST SON OF",
    parents: "Smt. & Sri Manthena Vijaya,\nBhoolaxmi - Ravinder Chary (Rajayogi)",
    grandRelation: "BLESSINGS & WITH BEST REGARDS",
    grandparents:
      "Late Sri Manthena Krishtayya & Late Smt. Varalaxmi\nCo-Invited: Smt. & Sri Poloju Varalaxmi - Charana Charyulu\nWith best Regards: Manthena Mallikharjun Chary\nWith best compliments from Near & Dear",
  },
  brideFamily: {
    heading: "THE BRIDE'S FAMILY",
    fullName: "Chi. La. Sow. Tejashwini",
    surname: "MBA, Finance",
    relation: "ONLY DAUGHTER OF",
    parents: "Sri Nampalli Damodhara Chary\n& Smt. Vimala",
    grandRelation: "NAMPALLI FAMILY",
    grandparents: "Warmly welcoming your gracious presence\nwith family and friends",
  },
};

export const MUHURTHAM_RECORD = {
  title: "Shivashankar & Tejashwini — Sumuhurtham",
  description:
    "We solicit your gracious presence on the auspicious occasion of the wedding ceremony of Chi. Shivashankar Chary (B.Tech. Software) with Chi. La. Sow. Tejashwini (MBA, Finance). Utharashada Nakshatram, Dhanur Lagnam. Lunch follows.",
  location:
    "Mahalaxmi Convention Hall A/C, Choppadandi Road, Theegalaguttapalli, Karimnagar, Telangana",
  timezone: "Asia/Kolkata",
  startIso: "2026-12-12T08:47:00+05:30",
  endIso: "2026-12-12T10:30:00+05:30",
};

export const MUHURTHAM_MEDALLIONS: MedallionInfo[] = [
  {
    id: "day",
    label: "DAY",
    primary: "Sat",
    secondary: "Saturday",
    detail: "Utharashada Nakshatram",
  },
  {
    id: "date",
    label: "DATE",
    primary: "12",
    secondary: "Twelfth",
    detail: "Margasira Shu. Thadiya",
  },
  {
    id: "month",
    label: "MONTH",
    primary: "Dec",
    secondary: "Margasira",
    detail: "Parabhava Nama Samvatsara",
  },
  {
    id: "year",
    label: "YEAR",
    primary: "2026",
    secondary: "MMXXVI",
    detail: "Dhanur Lagnam",
  },
  {
    id: "time",
    label: "SUMUHURTHAM",
    primary: "8:47",
    secondary: "AM IST",
    detail: "Lunch follows after ceremony",
  },
];

export const CHAPTERS: ChapterDef[] = [
  { id: "gopuram", index: 0, title: "The Gopuram", tamilSubtitle: "Arrival", heightVh: 140 },
  { id: "ascent", index: 1, title: "Gopuram Ascent", tamilSubtitle: "Tower", heightVh: 150 },
  { id: "threshold", index: 2, title: "The Threshold", tamilSubtitle: "Kolam & Bells", heightVh: 170, hasStickySpan: true },
  { id: "hall", index: 3, title: "The Pillar Hall", tamilSubtitle: "Mandapam", heightVh: 190, hasStickySpan: true },
  { id: "story", index: 4, title: "Our Story", tamilSubtitle: "Courtyard", heightVh: 230, hasStickySpan: true },
  { id: "muhurtham", index: 5, title: "Sumuhurtham", tamilSubtitle: "Kuthuvilakku", heightVh: 165, hasStickySpan: true },
  { id: "celebrations", index: 6, title: "The Celebrations", tamilSubtitle: "Events", heightVh: 160, hasStickySpan: true },
  { id: "venue", index: 7, title: "The Venue", tamilSubtitle: "Directions", heightVh: 150, hasStickySpan: true },
  { id: "feast", index: 8, title: "Wedding Lunch", tamilSubtitle: "Vindhu", heightVh: 170, hasStickySpan: true },
  { id: "rsvp", index: 9, title: "Your Reply", tamilSubtitle: "RSVP", heightVh: 170, hasStickySpan: true },
  { id: "blessings", index: 10, title: "Shower Blessings", tamilSubtitle: "Akshathai", heightVh: 165, hasStickySpan: true },
  { id: "lamps", index: 11, title: "A Thousand Lamps", tamilSubtitle: "Deepam", heightVh: 190, hasStickySpan: true },
];

export const STORY_MOMENTS: StoryMoment[] = [
  {
    id: "engagement-garlands",
    location: "KARIMNAGAR",
    year: "NISHCHITARTHAM",
    title: "Garlands of Promise",
    copy: "Chi. Shivashankar Chary and Chi. La. Sow. Tejashwini exchanged rose garlands and warm vows beneath the floral mandapam.",
    photo: "/images/story/ppa00058.webp",
    width: 2047,
    height: 1365,
    alt: "Shivashankar and Tejashwini wearing red rose garlands beneath the floral mandapam",
  },
  {
    id: "manthena-blessings",
    location: "MANTHENA FAMILY",
    year: "BLESSINGS",
    title: "With Elders' Grace",
    copy: "Surrounded by Smt. & Sri Manthena Vijaya, Bhoolaxmi-Ravinder Chary (Rajayogi), Mallikharjun Chary, and loved ones.",
    photo: "/images/story/shivafamily.webp",
    width: 2047,
    height: 1365,
    alt: "Shivashankar and Tejashwini with the Manthena family and elders at the engagement ceremony",
  },
  {
    id: "nampalli-union",
    location: "NAMPALLI FAMILY",
    year: "TOGETHER",
    title: "Two Families, One Home",
    copy: "Joined by Sri Nampalli Damodhara Chary, Smt. Vimala, and dear family celebrating the joyful union of two homes.",
    photo: "/images/story/ppa09781.webp",
    width: 2047,
    height: 1365,
    alt: "Shivashankar and Tejashwini with the Nampalli family and loved ones",
  },
  {
    id: "toward-sumuhurtham",
    location: "12 DEC 2026 · 08:47 AM",
    year: "KARIMNAGAR",
    title: "Toward Sumuhurtham",
    copy: "Hand in hand toward Utharashada Nakshatram, Dhanur Lagnam at Mahalaxmi Convention Hall A/C, Theegalaguttapalli.",
    photo: "/images/story/hh_05242.webp",
    width: 2047,
    height: 1365,
    alt: "Shivashankar and Tejashwini holding hands in an evening sky portrait",
  },
];

export const CELEBRATIONS: CelebrationEvent[] = [
  {
    id: "haldi",
    name: "Haldi & Pelli koduku",
    meaning: "Turmeric, laughter and playful blessings between both families.",
    dateLabel: "Friday, 11 December",
    timeLabel: "10:00 AM",
    venue: "Courtyard Pavilion, Karimnagar",
    dressCode: "Light Cotton or Silk · Turmeric & Marigold",
    swatches: [
      { name: "Haldi Gold", hex: "#DFA024" },
      { name: "Banana Leaf", hex: "#4D6E2E" },
      { name: "Ivory", hex: "#F4EAD5" },
    ],
    courtyardTint: "#4d3616",
    image: "/images/celebrations/nalangu.webp",
    imageWidth: 1376,
    imageHeight: 768,
  },
];

export const VENUE_DETAILS = {
  eyebrow: "THE VENUE",
  name: "Mahalaxmi Function Hall (Convention A/C)",
  address: "Choppadandi Road, Theegalaguttapalli, Karimnagar, Telangana",
  mapsUrl:
    "https://maps.google.com/?q=Mahalaxmi+Convention+Hall+Choppadandi+Road+Theegalaguttapalli+Karimnagar",
  phoneHref: "tel:+919542738765",
  whatsappHref:
    "https://wa.me/919542738765?text=Hello%2C%20I%20have%20a%20question%20about%20Shivashankar%20and%20Tejashwini%27s%20wedding%20at%20Mahalaxmi%20Function%20Hall%2C%20Karimnagar.",
  contactLine:
    "Invited by Smt. & Sri Manthena Vijaya, Bhoolaxmi-Ravinder Chary · Regards: Manthena Mallikharjun Chary.",
  travelNotes: [
    {
      label: "By Road",
      text: "Located directly on Choppadandi Road in Theegalaguttapalli, ~15 minutes north of Karimnagar Tower Circle and Bus Stand.",
    },
    {
      label: "By Rail",
      text: "Karimnagar Railway Station (KRMR) is approximately 6 km away — a quick 15-minute auto or cab ride.",
    },
    {
      label: "By Air",
      text: "Rajiv Gandhi International Airport, Hyderabad (HYD) is ~3 hours via Rajiv Rahadari (SH-1).",
    },
  ],
};

export const FEAST_MENU: FeastDish[] = [
  {
    id: "salt",
    name: "Uppu",
    description: "A pinch of sea salt — the auspicious start to the wedding Vindhu.",
    leafPos: [-0.88, -0.25],
    color: "#f4f2ee",
    accent: "#ffffff",
    shape: "mound",
  },
  {
    id: "pickle",
    name: "Avakaya Pachadi",
    description: "Classic Telangana & Andhra sun-cured mango pickle with mustard and sesame oil.",
    leafPos: [-0.62, -0.35],
    color: "#9f231b",
    accent: "#d1412c",
    shape: "mound",
  },
  {
    id: "kobbari-pachadi",
    name: "Kobbari Pachadi",
    description: "Fresh coconut chutney tempered with roasted chana dal, curry leaves and chillies.",
    leafPos: [-0.36, -0.38],
    color: "#e8e3cf",
    accent: "#7a9e48",
    shape: "mound",
  },
  {
    id: "dondakaya-fry",
    name: "Dondakaya Kaju Fry",
    description: "Crisp ivy gourd tossed with roasted cashews, cumin and curry leaves.",
    leafPos: [-0.08, -0.37],
    color: "#809c44",
    accent: "#d9b46c",
    shape: "mound",
  },
  {
    id: "gutti-vankaya",
    name: "Gutti Vankaya Kura",
    description: "Stuffed baby brinjals simmered in toasted sesame, peanut and tamarind masala.",
    leafPos: [0.22, -0.35],
    color: "#7e3120",
    accent: "#6c8c3a",
    shape: "mound",
  },
  {
    id: "perugu-pachadi",
    name: "Perugu Pachadi",
    description: "Chilled curd raita whisked with cucumber, pomegranate and mustard tempering.",
    leafPos: [0.54, -0.34],
    color: "#f6efe4",
    accent: "#9a2a33",
    shape: "cup",
  },
  {
    id: "garelu",
    name: "Minapa Garelu",
    description: "Golden crispy black-gram vadas served warm off the kitchen stove.",
    leafPos: [-0.74, 0.08],
    color: "#b97329",
    accent: "#d4923f",
    shape: "vada",
  },
  {
    id: "appadam",
    name: "Appadam",
    description: "Light crisp papad roasted to pair with warm dal and ghee.",
    leafPos: [-0.42, 0.14],
    color: "#ebdab0",
    accent: "#d2b67d",
    shape: "appalam",
  },
  {
    id: "annam-neyyi",
    name: "Vedi Annam, Mudda Pappu & Neyyi",
    description: "Steaming Sona Masoori rice crowned with warm toor dal and pure cow ghee.",
    leafPos: [0.06, 0.12],
    color: "#f8f4ec",
    accent: "#e3ab2f",
    shape: "rice",
  },
  {
    id: "sambar",
    name: "Pappucharu & Sambar",
    description: "Slow-simmered drumsticks, shallots and tamarind tempered with hing.",
    leafPos: [0.46, 0.14],
    color: "#a74c1d",
    accent: "#5e7d2e",
    shape: "ladle",
  },
  {
    id: "payasam",
    name: "Semiya Payasam",
    description: "Warm vermicelli in saffron milk with cardamom and cashews — lunch follows.",
    leafPos: [0.78, -0.02],
    color: "#edd39b",
    accent: "#8f5922",
    shape: "sweet",
  },
];

export const DIETARY_OPTIONS = ["Vegetarian", "Jain", "Vegan", "No onion & garlic"] as const;
export type DietaryOption = (typeof DIETARY_OPTIONS)[number];
