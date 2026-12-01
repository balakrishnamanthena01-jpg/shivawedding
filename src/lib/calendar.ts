import { MUHURTHAM_RECORD } from "./wedding-data";

function toIcsUtcStamp(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    d.getUTCFullYear().toString() +
    pad(d.getUTCMonth() + 1) +
    pad(d.getUTCDate()) +
    "T" +
    pad(d.getUTCHours()) +
    pad(d.getUTCMinutes()) +
    pad(d.getUTCSeconds()) +
    "Z"
  );
}

export function buildGoogleCalendarUrl(): string {
  const start = toIcsUtcStamp(MUHURTHAM_RECORD.startIso);
  const end = toIcsUtcStamp(MUHURTHAM_RECORD.endIso);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: MUHURTHAM_RECORD.title,
    dates: `${start}/${end}`,
    ctz: MUHURTHAM_RECORD.timezone,
    details: MUHURTHAM_RECORD.description,
    location: MUHURTHAM_RECORD.location,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function buildIcsContent(): string {
  const start = toIcsUtcStamp(MUHURTHAM_RECORD.startIso);
  const end = toIcsUtcStamp(MUHURTHAM_RECORD.endIso);
  const now = toIcsUtcStamp(new Date().toISOString());
  const escapeIcs = (s: string) => s.replace(/,/g, "\\,").replace(/;/g, "\\;").replace(/\n/g, "\\n");

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Shivashankar and Tejashwini//Wedding Invitation//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:shivashankar-tejashwini-muhurtham-2026@wedding.local`,
    `DTSTAMP:${now}`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${escapeIcs(MUHURTHAM_RECORD.title)}`,
    `DESCRIPTION:${escapeIcs(MUHURTHAM_RECORD.description)}`,
    `LOCATION:${escapeIcs(MUHURTHAM_RECORD.location)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

export function downloadIcsFile(): void {
  const content = buildIcsContent();
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "shivashankar-tejashwini-sumuhurtham.ics";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
