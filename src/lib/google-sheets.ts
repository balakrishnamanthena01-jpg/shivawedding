import crypto from "node:crypto";
import { normalizeIndianMobile, ValidatedRsvpInput } from "./rsvp-validation";

const SHEETS_SCOPE = "https://www.googleapis.com/auth/spreadsheets";
const OAUTH_TOKEN_URL = "https://oauth2.googleapis.com/token";
const SHEETS_API_BASE = "https://sheets.googleapis.com/v4/spreadsheets";

export const RSVP_SHEET_TAB = "RSVP_Responses";
export const DASHBOARD_SHEET_TAB = "Dashboard";
export const RSVP_HEADER_ROW = 4;
export const RSVP_DATA_START_ROW = 5;

const RSVP_TITLE_MAIN = "SHIVASHANKAR & TEJASHWI";
const RSVP_TITLE_SUB = "WEDDING RSVP REGISTER · 2026";
const RSVP_TITLE_NOTE = "Guest confirmations and attendance records.";

const DASHBOARD_TITLE_SUB = "WEDDING RSVP MANAGEMENT";
const DASHBOARD_TITLE_NOTE = "Guest confirmations and attendance overview · 2026 · Karimnagar";

const RSVP_HEADERS = [
  "RSVP ID",
  "Guest Name",
  "Mobile Number",
  "Attendance",
  "Guest Count",
  "Wishes / Message",
  "Submission Timestamp",
  "RSVP Status",
];

const COLUMN_WIDTHS_PX = [165, 210, 165, 145, 115, 300, 205, 130];
const DASHBOARD_COLUMN_WIDTHS_PX = [165, 210, 165, 160, 135, 210];

const rgb = (r: number, g: number, b: number) => ({
  red: Number((r / 255).toFixed(4)),
  green: Number((g / 255).toFixed(4)),
  blue: Number((b / 255).toFixed(4)),
});

const COLORS = {
  burgundy: rgb(41, 19, 17), // #291311
  champagneGold: rgb(216, 183, 121), // #D8B779
  warmIvory: rgb(247, 241, 231), // #F7F1E7
  white: rgb(255, 253, 248), // #FFFDF8
  mutedGreen: rgb(220, 235, 221), // #DCEBDD
  darkGreenInk: rgb(27, 77, 43), // #1B4D2B
  mutedRed: rgb(243, 222, 218), // #F3DEDA
  darkRedInk: rgb(122, 36, 29), // #7A241D
  textInk: rgb(56, 37, 30), // #38251E
  subtleBorder: rgb(228, 213, 190), // #E4D5BE
};

interface CachedToken {
  accessToken: string;
  expiresAtMs: number;
}

let cachedToken: CachedToken | null = null;
let verifiedSpreadsheetId: string | null = null;
let verifiedDashboardSpreadsheetId: string | null = null;

export interface GoogleSheetsConfig {
  email: string;
  privateKey: string;
  spreadsheetId: string;
}

export interface RsvpUpsertResult {
  action: "created" | "updated";
  rsvpId: string;
  timestampIst: string;
}

function stripSurroundingQuotes(raw: string): string {
  const s = raw.trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return s.slice(1, -1).trim();
  }
  return s;
}

function normalizePrivateKey(raw: string): string {
  const key = stripSurroundingQuotes(raw);
  return key.replace(/\\r\\n/g, "\n").replace(/\\n/g, "\n").replace(/\r\n/g, "\n").trim();
}

/**
 * Returns the names of any missing required Google Sheets server environment variables.
 */
export function getMissingGoogleEnvVars(): string[] {
  const missing: string[] = [];
  if (!stripSurroundingQuotes(process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL || "")) {
    missing.push("GOOGLE_SERVICE_ACCOUNT_EMAIL");
  }
  if (!stripSurroundingQuotes(process.env.GOOGLE_PRIVATE_KEY || "")) {
    missing.push("GOOGLE_PRIVATE_KEY");
  }
  if (!stripSurroundingQuotes(process.env.GOOGLE_SHEET_ID || "")) {
    missing.push("GOOGLE_SHEET_ID");
  }
  return missing;
}

/**
 * Reads Google Service Account configuration strictly from server environment variables.
 */
export function getGoogleSheetsConfig(): GoogleSheetsConfig | null {
  const email = stripSurroundingQuotes(process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL || "");
  const rawKey = process.env.GOOGLE_PRIVATE_KEY?.trim() || "";
  const spreadsheetId = stripSurroundingQuotes(process.env.GOOGLE_SHEET_ID || "");

  if (!email || !rawKey || !spreadsheetId) {
    return null;
  }

  return {
    email,
    privateKey: normalizePrivateKey(rawKey),
    spreadsheetId,
  };
}

/**
 * Formats a Date into chronological Indian Standard Time (`YYYY-MM-DD HH:mm:ss IST`).
 */
export function formatIstTimestamp(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const map: Record<string, string> = {};
  for (const part of parts) {
    map[part.type] = part.value;
  }
  const hour = map.hour === "24" ? "00" : map.hour;
  return `${map.year}-${map.month}-${map.day} ${hour}:${map.minute}:${map.second} IST`;
}

/**
 * Generates a unique readable RSVP identifier.
 */
export function generateRsvpId(date: Date = new Date()): string {
  const istDate = formatIstTimestamp(date).slice(0, 10).replace(/-/g, "");
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `ST-${istDate}-${suffix}`;
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

/**
 * Obtains and caches a Google OAuth2 bearer token using the service account JWT grant.
 */
export async function getGoogleAccessToken(
  config: GoogleSheetsConfig,
  fetchImpl: typeof fetch = fetch
): Promise<string> {
  const nowSec = Math.floor(Date.now() / 1000);
  if (cachedToken && cachedToken.expiresAtMs > Date.now() + 60_000) {
    return cachedToken.accessToken;
  }

  const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claimSet = base64UrlEncode(
    JSON.stringify({
      iss: config.email,
      scope: SHEETS_SCOPE,
      aud: OAUTH_TOKEN_URL,
      exp: nowSec + 3600,
      iat: nowSec,
    })
  );

  const signingInput = `${header}.${claimSet}`;
  let signature: string;
  try {
    const signer = crypto.createSign("RSA-SHA256");
    signer.update(signingInput);
    signer.end();
    signature = base64UrlEncode(signer.sign(config.privateKey));
  } catch {
    throw new Error("Invalid GOOGLE_PRIVATE_KEY format (unable to sign JWT)");
  }
  const assertion = `${signingInput}.${signature}`;

  const tokenRes = await fetchImpl(OAUTH_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }).toString(),
  });

  if (!tokenRes.ok) {
    let reason = `${tokenRes.status}`;
    try {
      const errBody = (await tokenRes.json()) as { error?: string; error_description?: string };
      if (errBody?.error || errBody?.error_description) {
        reason = `${tokenRes.status} ${errBody.error || ""} ${errBody.error_description || ""}`.trim();
      }
    } catch {
      // Ignore unparseable OAuth body
    }
    throw new Error(`Google OAuth failed (${reason})`);
  }

  const tokenJson = (await tokenRes.json()) as { access_token?: string; expires_in?: number };
  if (!tokenJson.access_token) {
    throw new Error("Google OAuth response missing access_token");
  }

  const ttlMs = Math.max(120, Number(tokenJson.expires_in) || 3600) * 1000;
  cachedToken = {
    accessToken: tokenJson.access_token,
    expiresAtMs: Date.now() + ttlMs,
  };
  return tokenJson.access_token;
}

async function sheetsRequest<T>(
  url: string,
  token: string,
  init: RequestInit = {},
  fetchImpl: typeof fetch = fetch
): Promise<T> {
  const res = await fetchImpl(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
  });

  if (!res.ok) {
    let reason = `HTTP ${res.status}`;
    try {
      const errJson = (await res.json()) as { error?: { status?: string; message?: string } };
      if (errJson?.error?.status || errJson?.error?.message) {
        reason = `${res.status} ${errJson.error.status || ""} ${errJson.error.message || ""}`.trim();
      }
    } catch {
      // Ignore unparseable response body
    }
    throw new Error(`Google Sheets API error (${reason})`);
  }

  return (await res.json()) as T;
}

interface SheetMeta {
  properties?: {
    sheetId?: number;
    title?: string;
    gridProperties?: {
      rowCount?: number;
      columnCount?: number;
      frozenRowCount?: number;
      hideGridlines?: boolean;
    };
  };
  bandedRanges?: Array<{ bandedRangeId?: number }>;
  conditionalFormats?: unknown[];
  charts?: Array<{ chartId?: number }>;
}

function buildDataRowFormatRequests(
  sheetId: number,
  startRowIndex: number,
  endRowIndex: number
): Record<string, unknown>[] {
  const rowBorder = { style: "SOLID", width: 1, color: COLORS.subtleBorder };
  return [
    {
      repeatCell: {
        range: { sheetId, startRowIndex, endRowIndex, startColumnIndex: 0, endColumnIndex: 8 },
        cell: {
          userEnteredFormat: {
            textFormat: {
              fontFamily: "Georgia",
              fontSize: 10,
              bold: false,
              foregroundColor: COLORS.burgundy,
            },
            verticalAlignment: "MIDDLE",
            wrapStrategy: "WRAP",
            borders: {
              top: rowBorder,
              bottom: rowBorder,
              left: rowBorder,
              right: rowBorder,
            },
          },
        },
        fields:
          "userEnteredFormat(textFormat,verticalAlignment,wrapStrategy,borders)",
      },
    },
    // Center RSVP ID, Mobile Number, Attendance, Guest Count, Timestamp, RSVP Status
    {
      repeatCell: {
        range: { sheetId, startRowIndex, endRowIndex, startColumnIndex: 0, endColumnIndex: 1 },
        cell: { userEnteredFormat: { horizontalAlignment: "CENTER" } },
        fields: "userEnteredFormat.horizontalAlignment",
      },
    },
    {
      repeatCell: {
        range: { sheetId, startRowIndex, endRowIndex, startColumnIndex: 2, endColumnIndex: 5 },
        cell: { userEnteredFormat: { horizontalAlignment: "CENTER" } },
        fields: "userEnteredFormat.horizontalAlignment",
      },
    },
    {
      repeatCell: {
        range: { sheetId, startRowIndex, endRowIndex, startColumnIndex: 6, endColumnIndex: 8 },
        cell: { userEnteredFormat: { horizontalAlignment: "CENTER" } },
        fields: "userEnteredFormat.horizontalAlignment",
      },
    },
    // Left-align Guest Name & Wishes
    {
      repeatCell: {
        range: { sheetId, startRowIndex, endRowIndex, startColumnIndex: 1, endColumnIndex: 2 },
        cell: { userEnteredFormat: { horizontalAlignment: "LEFT" } },
        fields: "userEnteredFormat.horizontalAlignment",
      },
    },
    {
      repeatCell: {
        range: { sheetId, startRowIndex, endRowIndex, startColumnIndex: 5, endColumnIndex: 6 },
        cell: { userEnteredFormat: { horizontalAlignment: "LEFT" } },
        fields: "userEnteredFormat.horizontalAlignment",
      },
    },
    // Preserve Mobile Number (+91...) strictly as plain text
    {
      repeatCell: {
        range: { sheetId, startRowIndex, endRowIndex, startColumnIndex: 2, endColumnIndex: 3 },
        cell: {
          userEnteredFormat: {
            numberFormat: { type: "TEXT", pattern: "@" },
          },
        },
        fields: "userEnteredFormat.numberFormat",
      },
    },
    // Format Guest Count column as integer
    {
      repeatCell: {
        range: { sheetId, startRowIndex, endRowIndex, startColumnIndex: 4, endColumnIndex: 5 },
        cell: {
          userEnteredFormat: {
            numberFormat: { type: "NUMBER", pattern: "0" },
          },
        },
        fields: "userEnteredFormat.numberFormat",
      },
    },
    // Comfortable data row height
    {
      updateDimensionProperties: {
        range: { sheetId, dimension: "ROWS", startIndex: startRowIndex, endIndex: endRowIndex },
        properties: { pixelSize: 34 },
        fields: "pixelSize",
      },
    },
  ];
}

/**
 * Ensures `RSVP_Responses` exists with the luxury title block, styled headers,
 * banding, conditional formatting, frozen rows, filters, widths, and gridline hiding
 * without modifying, clearing, or overwriting existing guest records.
 */
export async function ensureSpreadsheetSetup(
  spreadsheetId: string,
  token: string,
  fetchImpl: typeof fetch = fetch
): Promise<number> {
  const meta = await sheetsRequest<{ sheets?: SheetMeta[] }>(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}?fields=sheets(properties(sheetId,title,gridProperties),bandedRanges(bandedRangeId),conditionalFormats,charts(chartId))`,
    token,
    { method: "GET" },
    fetchImpl
  );

  let rsvpSheet = (meta.sheets || []).find((s) => s.properties?.title === RSVP_SHEET_TAB);

  if (!rsvpSheet) {
    const addRes = await sheetsRequest<{
      replies?: Array<{ addSheet?: { properties?: SheetMeta["properties"] } }>;
    }>(
      `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
      token,
      {
        method: "POST",
        body: JSON.stringify({
          requests: [{ addSheet: { properties: { title: RSVP_SHEET_TAB } } }],
        }),
      },
      fetchImpl
    );
    rsvpSheet = { properties: addRes.replies?.[0]?.addSheet?.properties };
  }

  const sheetId = rsvpSheet?.properties?.sheetId;
  if (typeof sheetId !== "number") {
    throw new Error("Could not resolve RSVP_Responses sheetId");
  }

  const rowCount = Math.max(1000, rsvpSheet?.properties?.gridProperties?.rowCount ?? 1000);
  const gridProps = rsvpSheet?.properties?.gridProperties;

  // Read top 5 rows strictly to detect layout non-destructively
  const topCheckRange = encodeURIComponent(`${RSVP_SHEET_TAB}!A1:H5`);
  const topRows = await sheetsRequest<{ values?: string[][] }>(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${topCheckRange}`,
    token,
    { method: "GET" },
    fetchImpl
  );

  const vals = topRows.values || [];
  const a1 = (vals[0]?.[0] || "").trim();
  const a4 = (vals[3]?.[0] || "").trim();

  const hasTitleArea = a1 === RSVP_TITLE_MAIN && a4 === RSVP_HEADERS[0];
  const isLegacyLayout = a1 === RSVP_HEADERS[0];

  const isAlreadyStyled =
    hasTitleArea &&
    gridProps?.frozenRowCount === RSVP_HEADER_ROW &&
    gridProps?.hideGridlines === true &&
    (rsvpSheet?.bandedRanges?.length ?? 0) > 0 &&
    (rsvpSheet?.conditionalFormats?.length ?? 0) >= 3;

  if (isAlreadyStyled) {
    verifiedSpreadsheetId = spreadsheetId;
    const existingDashSheet = (meta.sheets || []).find(
      (s) => s.properties?.title === DASHBOARD_SHEET_TAB
    );
    if (existingDashSheet) {
      await ensureDashboardSetup(spreadsheetId, token, existingDashSheet, fetchImpl);
    }
    return sheetId;
  }

  // Safely shift legacy unstyled sheet down 3 rows so existing Row 1 header moves to Row 4
  // and Row 2+ guest records move to Row 5+ without losing or overwriting a single cell.
  if (isLegacyLayout && !hasTitleArea) {
    await sheetsRequest(
      `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
      token,
      {
        method: "POST",
        body: JSON.stringify({
          requests: [
            {
              insertDimension: {
                range: {
                  sheetId,
                  dimension: "ROWS",
                  startIndex: 0,
                  endIndex: 3,
                },
                inheritFromBefore: false,
              },
            },
          ],
        }),
      },
      fetchImpl
    );
  }

  // Write title block (Rows 1–3) if missing
  if (a1 !== RSVP_TITLE_MAIN) {
    const titleRange = encodeURIComponent(`${RSVP_SHEET_TAB}!A1:A3`);
    await sheetsRequest(
      `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${titleRange}?valueInputOption=RAW`,
      token,
      {
        method: "PUT",
        body: JSON.stringify({
          values: [[RSVP_TITLE_MAIN], [RSVP_TITLE_SUB], [RSVP_TITLE_NOTE]],
        }),
      },
      fetchImpl
    );
  }

  // Write Column Headers at Row 4 ONLY if Row 4 wasn't already shifted/populated
  if (!isLegacyLayout && a4 !== RSVP_HEADERS[0]) {
    const headerRange = encodeURIComponent(`${RSVP_SHEET_TAB}!A4:H4`);
    await sheetsRequest(
      `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${headerRange}?valueInputOption=RAW`,
      token,
      {
        method: "PUT",
        body: JSON.stringify({ values: [RSVP_HEADERS] }),
      },
      fetchImpl
    );
  }

  // Clear existing conditional formatting rules & bandings cleanly so repeated runs are idempotent
  const cleanupRequests: Record<string, unknown>[] = [];
  for (const b of rsvpSheet?.bandedRanges || []) {
    if (typeof b.bandedRangeId === "number") {
      cleanupRequests.push({ deleteBanding: { bandedRangeId: b.bandedRangeId } });
    }
  }
  const existingRuleCount = rsvpSheet?.conditionalFormats?.length ?? 0;
  for (let i = existingRuleCount - 1; i >= 0; i--) {
    cleanupRequests.push({ deleteConditionalFormatRule: { sheetId, index: i } });
  }

  const goldMediumBorder = { style: "SOLID_MEDIUM", width: 2, color: COLORS.champagneGold };
  const goldThinBorder = { style: "SOLID", width: 1, color: COLORS.champagneGold };
  const burgundyBorder = { style: "SOLID", width: 1, color: COLORS.burgundy };

  const formatRequests: Record<string, unknown>[] = [
    ...cleanupRequests,
    // Hide default gridlines & freeze Rows 1–4 (Title block + Column Headers)
    {
      updateSheetProperties: {
        properties: {
          sheetId,
          gridProperties: {
            frozenRowCount: RSVP_HEADER_ROW,
            hideGridlines: true,
          },
        },
        fields: "gridProperties.frozenRowCount,gridProperties.hideGridlines",
      },
    },
    // Unmerge first in case of re-run, then merge each of the 3 title rows across A:H
    {
      unmergeCells: {
        range: { sheetId, startRowIndex: 0, endRowIndex: 3, startColumnIndex: 0, endColumnIndex: 8 },
      },
    },
    {
      mergeCells: {
        range: { sheetId, startRowIndex: 0, endRowIndex: 1, startColumnIndex: 0, endColumnIndex: 8 },
        mergeType: "MERGE_ALL",
      },
    },
    {
      mergeCells: {
        range: { sheetId, startRowIndex: 1, endRowIndex: 2, startColumnIndex: 0, endColumnIndex: 8 },
        mergeType: "MERGE_ALL",
      },
    },
    {
      mergeCells: {
        range: { sheetId, startRowIndex: 2, endRowIndex: 3, startColumnIndex: 0, endColumnIndex: 8 },
        mergeType: "MERGE_ALL",
      },
    },
    // Row 1: SHIVASHANKAR & TEJASHWI
    {
      repeatCell: {
        range: { sheetId, startRowIndex: 0, endRowIndex: 1, startColumnIndex: 0, endColumnIndex: 8 },
        cell: {
          userEnteredFormat: {
            backgroundColor: COLORS.burgundy,
            horizontalAlignment: "CENTER",
            verticalAlignment: "MIDDLE",
            textFormat: {
              fontFamily: "Georgia",
              fontSize: 16,
              bold: true,
              foregroundColor: COLORS.champagneGold,
            },
          },
        },
        fields: "userEnteredFormat(backgroundColor,horizontalAlignment,verticalAlignment,textFormat)",
      },
    },
    // Row 2: WEDDING RSVP REGISTER · 2026
    {
      repeatCell: {
        range: { sheetId, startRowIndex: 1, endRowIndex: 2, startColumnIndex: 0, endColumnIndex: 8 },
        cell: {
          userEnteredFormat: {
            backgroundColor: COLORS.burgundy,
            horizontalAlignment: "CENTER",
            verticalAlignment: "MIDDLE",
            textFormat: {
              fontFamily: "Georgia",
              fontSize: 10,
              bold: true,
              foregroundColor: COLORS.warmIvory,
            },
          },
        },
        fields: "userEnteredFormat(backgroundColor,horizontalAlignment,verticalAlignment,textFormat)",
      },
    },
    // Row 3: Guest confirmations and attendance records.
    {
      repeatCell: {
        range: { sheetId, startRowIndex: 2, endRowIndex: 3, startColumnIndex: 0, endColumnIndex: 8 },
        cell: {
          userEnteredFormat: {
            backgroundColor: COLORS.burgundy,
            horizontalAlignment: "CENTER",
            verticalAlignment: "MIDDLE",
            textFormat: {
              fontFamily: "Georgia",
              fontSize: 10,
              italic: true,
              foregroundColor: COLORS.champagneGold,
            },
            borders: {
              bottom: goldMediumBorder,
            },
          },
        },
        fields:
          "userEnteredFormat(backgroundColor,horizontalAlignment,verticalAlignment,textFormat,borders.bottom)",
      },
    },
    // Row heights for title block + header row
    {
      updateDimensionProperties: {
        range: { sheetId, dimension: "ROWS", startIndex: 0, endIndex: 1 },
        properties: { pixelSize: 44 },
        fields: "pixelSize",
      },
    },
    {
      updateDimensionProperties: {
        range: { sheetId, dimension: "ROWS", startIndex: 1, endIndex: 3 },
        properties: { pixelSize: 26 },
        fields: "pixelSize",
      },
    },
    {
      updateDimensionProperties: {
        range: { sheetId, dimension: "ROWS", startIndex: 3, endIndex: 4 },
        properties: { pixelSize: 38 },
        fields: "pixelSize",
      },
    },
    // Row 4: Champagne Gold Column Headers
    {
      repeatCell: {
        range: { sheetId, startRowIndex: 3, endRowIndex: 4, startColumnIndex: 0, endColumnIndex: 8 },
        cell: {
          userEnteredFormat: {
            backgroundColor: COLORS.champagneGold,
            horizontalAlignment: "CENTER",
            verticalAlignment: "MIDDLE",
            wrapStrategy: "WRAP",
            textFormat: {
              fontFamily: "Georgia",
              fontSize: 10,
              bold: true,
              foregroundColor: COLORS.burgundy,
            },
            borders: {
              top: goldThinBorder,
              bottom: burgundyBorder,
              left: goldThinBorder,
              right: goldThinBorder,
            },
          },
        },
        fields:
          "userEnteredFormat(backgroundColor,horizontalAlignment,verticalAlignment,wrapStrategy,textFormat,borders)",
      },
    },
    // Alternating Warm Ivory (#F7F1E7) and White (#FFFDF8) bands for Rows 5..rowCount
    {
      addBanding: {
        bandedRange: {
          range: {
            sheetId,
            startRowIndex: RSVP_DATA_START_ROW - 1,
            endRowIndex: rowCount,
            startColumnIndex: 0,
            endColumnIndex: 8,
          },
          rowProperties: {
            firstBandColor: COLORS.warmIvory,
            secondBandColor: COLORS.white,
          },
        },
      },
    },
    // Style data cells (Rows 5..rowCount) without overriding alternating banding colors
    ...buildDataRowFormatRequests(sheetId, RSVP_DATA_START_ROW - 1, rowCount),
    // Enable Filter across Row 4 headers and all data rows
    {
      setBasicFilter: {
        filter: {
          range: {
            sheetId,
            startRowIndex: RSVP_HEADER_ROW - 1,
            endRowIndex: rowCount,
            startColumnIndex: 0,
            endColumnIndex: 8,
          },
        },
      },
    },
    // Set explicit pixel widths for Columns A..H
    ...COLUMN_WIDTHS_PX.map((pixelSize, colIdx) => ({
      updateDimensionProperties: {
        range: { sheetId, dimension: "COLUMNS", startIndex: colIdx, endIndex: colIdx + 1 },
        properties: { pixelSize },
        fields: "pixelSize",
      },
    })),
    // Conditional Formatting Rule 0: Attendance = "Attending" -> Muted Green
    {
      addConditionalFormatRule: {
        index: 0,
        rule: {
          ranges: [
            {
              sheetId,
              startRowIndex: RSVP_DATA_START_ROW - 1,
              endRowIndex: rowCount,
              startColumnIndex: 3,
              endColumnIndex: 4,
            },
          ],
          booleanRule: {
            condition: {
              type: "TEXT_EQ",
              values: [{ userEnteredValue: "Attending" }],
            },
            format: {
              backgroundColor: COLORS.mutedGreen,
              textFormat: { bold: true, foregroundColor: COLORS.darkGreenInk },
            },
          },
        },
      },
    },
    // Conditional Formatting Rule 1: Attendance = "Not Attending" or "Regretfully miss" -> Muted Red
    {
      addConditionalFormatRule: {
        index: 1,
        rule: {
          ranges: [
            {
              sheetId,
              startRowIndex: RSVP_DATA_START_ROW - 1,
              endRowIndex: rowCount,
              startColumnIndex: 3,
              endColumnIndex: 4,
            },
          ],
          booleanRule: {
            condition: {
              type: "CUSTOM_FORMULA",
              values: [{ userEnteredValue: '=OR($D5="Not Attending",$D5="Regretfully miss")' }],
            },
            format: {
              backgroundColor: COLORS.mutedRed,
              textFormat: { bold: true, foregroundColor: COLORS.darkRedInk },
            },
          },
        },
      },
    },
    // Conditional Formatting Rule 2: RSVP Status = "Confirmed" -> Muted Green Status Styling
    {
      addConditionalFormatRule: {
        index: 2,
        rule: {
          ranges: [
            {
              sheetId,
              startRowIndex: RSVP_DATA_START_ROW - 1,
              endRowIndex: rowCount,
              startColumnIndex: 7,
              endColumnIndex: 8,
            },
          ],
          booleanRule: {
            condition: {
              type: "TEXT_EQ",
              values: [{ userEnteredValue: "Confirmed" }],
            },
            format: {
              backgroundColor: COLORS.mutedGreen,
              textFormat: { bold: true, foregroundColor: COLORS.darkGreenInk },
            },
          },
        },
      },
    },
  ];

  await sheetsRequest(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
    token,
    {
      method: "POST",
      body: JSON.stringify({ requests: formatRequests }),
    },
    fetchImpl
  );

  verifiedSpreadsheetId = spreadsheetId;

  const existingDashSheet = (meta.sheets || []).find(
    (s) => s.properties?.title === DASHBOARD_SHEET_TAB
  );
  if (existingDashSheet) {
    await ensureDashboardSetup(spreadsheetId, token, existingDashSheet, fetchImpl);
  }

  return sheetId;
}

/**
 * Upgrades the existing `Dashboard` sheet (by existing sheetId, never creating a duplicate tab)
 * into a luxury wedding RSVP management dashboard linked dynamically to `RSVP_Responses!A5:H`.
 */
export async function ensureDashboardSetup(
  spreadsheetId: string,
  token: string,
  dashSheetMeta?: SheetMeta,
  fetchImpl: typeof fetch = fetch
): Promise<number | null> {
  let dashSheet = dashSheetMeta;
  if (!dashSheet) {
    const meta = await sheetsRequest<{ sheets?: SheetMeta[] }>(
      `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}?fields=sheets(properties(sheetId,title,gridProperties),bandedRanges(bandedRangeId),conditionalFormats,charts(chartId))`,
      token,
      { method: "GET" },
      fetchImpl
    );
    dashSheet = (meta.sheets || []).find((s) => s.properties?.title === DASHBOARD_SHEET_TAB);
  }

  const dashSheetId = dashSheet?.properties?.sheetId;
  if (typeof dashSheetId !== "number") {
    return null;
  }

  const gridProps = dashSheet?.properties?.gridProperties;
  const headerCheckRange = encodeURIComponent(`${DASHBOARD_SHEET_TAB}!A1:B3`);
  const headerCheck = await sheetsRequest<{ values?: string[][] }>(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${headerCheckRange}`,
    token,
    { method: "GET" },
    fetchImpl
  );
  const dVals = headerCheck.values || [];
  const isAlreadyUpgraded =
    (dVals[0]?.[0] || "").trim() === RSVP_TITLE_MAIN &&
    (dVals[1]?.[0] || "").trim() === DASHBOARD_TITLE_SUB &&
    gridProps?.frozenRowCount === 3 &&
    gridProps?.hideGridlines === true &&
    (dashSheet?.charts?.length ?? 0) === 3;

  if (isAlreadyUpgraded) {
    verifiedDashboardSpreadsheetId = spreadsheetId;
    return dashSheetId;
  }

  // Clear only Dashboard content before applying updated layout & formulas (never touch RSVP_Responses)
  await sheetsRequest(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(`${DASHBOARD_SHEET_TAB}!A1:H70`)}:clear`,
    token,
    { method: "POST", body: "{}" },
    fetchImpl
  );

  // Write Dashboard titles, KPI cards, Analytics breakdown, Recent Submissions & Guest Messages
  const kpiAttendingFormula = `=IFERROR(COUNTIFS(${RSVP_SHEET_TAB}!A5:A, "<>", ${RSVP_SHEET_TAB}!D5:D, "Attending"), 0)`;
  const kpiNotAttendingFormula = `=IFERROR(COUNTIFS(${RSVP_SHEET_TAB}!A5:A, "<>", ${RSVP_SHEET_TAB}!D5:D, "Not Attending") + COUNTIFS(${RSVP_SHEET_TAB}!A5:A, "<>", ${RSVP_SHEET_TAB}!D5:D, "Regretfully miss"), 0)`;
  const kpiExpectedGuestsFormula = `=IFERROR(SUMIFS(${RSVP_SHEET_TAB}!E5:E, ${RSVP_SHEET_TAB}!A5:A, "<>", ${RSVP_SHEET_TAB}!D5:D, "Attending"), 0)`;
  const wishesFilterExpr = `FILTER({${RSVP_SHEET_TAB}!B5:B, ${RSVP_SHEET_TAB}!F5:F, ${RSVP_SHEET_TAB}!G5:G}, LEN(${RSVP_SHEET_TAB}!A5:A)>0, LEN(TRIM(${RSVP_SHEET_TAB}!F5:F))>0)`;

  const messageRows = Array.from({ length: 10 }, (_, idx) => {
    const rank = idx + 1;
    return [
      `=IFERROR(INDEX(SORT(${wishesFilterExpr}, 3, FALSE), ${rank}, 1), ${rank === 1 ? '"No guest messages yet."' : '""'})`,
      `=IFERROR(INDEX(SORT(${wishesFilterExpr}, 3, FALSE), ${rank}, 2), "")`,
      "",
      "",
      "",
      `=IFERROR(INDEX(SORT(${wishesFilterExpr}, 3, FALSE), ${rank}, 3), "")`,
    ];
  });

  const dashboardValues: (string | number)[][] = [
    [RSVP_TITLE_MAIN], // Row 1
    [DASHBOARD_TITLE_SUB], // Row 2
    [DASHBOARD_TITLE_NOTE], // Row 3
    [], // Row 4 spacer
    ["TOTAL RSVP RESPONSES", "", "ATTENDING RESPONSES", "", "NOT ATTENDING RESPONSES", ""], // Row 5
    [`=IFERROR(COUNTIFS(${RSVP_SHEET_TAB}!A5:A, "<>"), 0)`, "", kpiAttendingFormula, "", kpiNotAttendingFormula, ""], // Row 6
    [], // Row 7 spacer
    ["TOTAL EXPECTED GUESTS", "", "TOTAL ATTENDING GUESTS", "", "TOTAL DECLINED GUESTS", ""], // Row 8
    [kpiExpectedGuestsFormula, "", kpiExpectedGuestsFormula, "", kpiNotAttendingFormula, ""], // Row 9
    [], // Row 10 spacer
    ["ATTENDANCE & GUEST ANALYTICS"], // Row 11
    ["Attendance Breakdown", "Responses", "Share (%)", "Guest & Status Breakdown", "Count", "Share (%)"], // Row 12
    ["Attending", "=C6", "=IFERROR(B13/$B$15, 0)", "Attending Guests", "=C9", "=IFERROR(E13/MAX(1, E13+E14), 0)"], // Row 13
    ["Not Attending", "=E6", "=IFERROR(B14/$B$15, 0)", "Declined Guests", "=E9", "=IFERROR(E14/MAX(1, E13+E14), 0)"], // Row 14
    [
      "Total Responses",
      "=B13+B14",
      "=IFERROR(B15/MAX(1, B15), 0)",
      "Confirmed Status",
      `=IFERROR(COUNTIFS(${RSVP_SHEET_TAB}!A5:A, "<>", ${RSVP_SHEET_TAB}!H5:H, "Confirmed"), 0)`,
      "=IFERROR(E15/MAX(1, $B$15), 0)",
    ], // Row 15
    [
      "Expected Headcount",
      "=A9",
      "",
      "Updated Status",
      `=IFERROR(COUNTIFS(${RSVP_SHEET_TAB}!A5:A, "<>", ${RSVP_SHEET_TAB}!H5:H, "Updated"), 0)`,
      "=IFERROR(E16/MAX(1, $B$15), 0)",
    ], // Row 16
  ];

  // Rows 17..31 reserved cleanly for charts
  for (let r = 17; r <= 31; r++) {
    dashboardValues.push([]);
  }

  // Row 32..34: Recent RSVP Submissions
  dashboardValues.push(["RECENT RSVP SUBMISSIONS (LATEST 10)"]); // Row 32
  dashboardValues.push([
    "RSVP ID",
    "Guest Name",
    "Mobile Number",
    "Attendance",
    "Guest Count",
    "Submission Timestamp",
  ]); // Row 33
  dashboardValues.push([
    `=IFERROR(ARRAY_CONSTRAIN(SORT({FILTER(${RSVP_SHEET_TAB}!A5:E, LEN(${RSVP_SHEET_TAB}!A5:A)>0), FILTER(${RSVP_SHEET_TAB}!G5:G, LEN(${RSVP_SHEET_TAB}!A5:A)>0)}, 6, FALSE), 10, 6), "No RSVP submissions yet")`,
  ]); // Row 34

  // Rows 35..44: remaining spill slots + Row 44 spacer
  for (let r = 35; r <= 44; r++) {
    dashboardValues.push([]);
  }

  // Row 45..56: Guest Messages & Blessings
  dashboardValues.push(["GUEST MESSAGES & BLESSINGS"]); // Row 45
  dashboardValues.push(["Guest Name", "Message", "", "", "", "Submission Date"]); // Row 46
  dashboardValues.push(...messageRows); // Rows 47..56

  await sheetsRequest(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(`${DASHBOARD_SHEET_TAB}!A1:F56`)}?valueInputOption=USER_ENTERED`,
    token,
    {
      method: "PUT",
      body: JSON.stringify({ values: dashboardValues }),
    },
    fetchImpl
  );

  // Clean up prior Dashboard merges, bandings, conditional formats, and charts to stay 100% idempotent
  const cleanupRequests: Record<string, unknown>[] = [
    {
      unmergeCells: {
        range: { sheetId: dashSheetId, startRowIndex: 0, endRowIndex: 70, startColumnIndex: 0, endColumnIndex: 10 },
      },
    },
  ];
  for (const b of dashSheet?.bandedRanges || []) {
    if (typeof b.bandedRangeId === "number") {
      cleanupRequests.push({ deleteBanding: { bandedRangeId: b.bandedRangeId } });
    }
  }
  const existingRulesCount = dashSheet?.conditionalFormats?.length ?? 0;
  for (let i = existingRulesCount - 1; i >= 0; i--) {
    cleanupRequests.push({ deleteConditionalFormatRule: { sheetId: dashSheetId, index: i } });
  }
  for (const chart of dashSheet?.charts || []) {
    if (typeof chart.chartId === "number") {
      cleanupRequests.push({ deleteEmbeddedObject: { objectId: chart.chartId } });
    }
  }

  const thinBorder = { style: "SOLID", width: 1, color: COLORS.subtleBorder };
  const goldBorder = { style: "SOLID_MEDIUM", width: 2, color: COLORS.champagneGold };
  const goldThin = { style: "SOLID", width: 1, color: COLORS.champagneGold };
  const burgundyThin = { style: "SOLID", width: 1, color: COLORS.burgundy };

  const mergeRowRange = (rowIdx: number, startCol = 0, endCol = 6) => ({
    mergeCells: {
      range: { sheetId: dashSheetId, startRowIndex: rowIdx, endRowIndex: rowIdx + 1, startColumnIndex: startCol, endColumnIndex: endCol },
      mergeType: "MERGE_ALL",
    },
  });

  const kpiCardBorderRequests = [
    // 6 KPI Card outer frames (Rows 5-6 -> idx 4..6, Rows 8-9 -> idx 7..9; cols 0..2, 2..4, 4..6)
    ...[4, 7].flatMap((rIdx) =>
      [0, 2, 4].map((cIdx) => ({
        updateBorders: {
          range: {
            sheetId: dashSheetId,
            startRowIndex: rIdx,
            endRowIndex: rIdx + 2,
            startColumnIndex: cIdx,
            endColumnIndex: cIdx + 2,
          },
          top: goldBorder,
          bottom: goldThin,
          left: goldThin,
          right: goldThin,
        },
      }))
    ),
  ];

  const requests: Record<string, unknown>[] = [
    ...cleanupRequests,
    // Hide gridlines & freeze Rows 1..3 wedding header
    {
      updateSheetProperties: {
        properties: {
          sheetId: dashSheetId,
          gridProperties: {
            frozenRowCount: 3,
            hideGridlines: true,
          },
        },
        fields: "gridProperties.frozenRowCount,gridProperties.hideGridlines",
      },
    },
    // Base white canvas across A1:F58
    {
      repeatCell: {
        range: { sheetId: dashSheetId, startRowIndex: 0, endRowIndex: 58, startColumnIndex: 0, endColumnIndex: 6 },
        cell: {
          userEnteredFormat: {
            backgroundColor: COLORS.white,
            textFormat: { fontFamily: "Arial", fontSize: 10, foregroundColor: COLORS.textInk },
            verticalAlignment: "MIDDLE",
          },
        },
        fields: "userEnteredFormat(backgroundColor,textFormat,verticalAlignment,borders)",
      },
    },
    // Column widths A..F
    ...DASHBOARD_COLUMN_WIDTHS_PX.map((pixelSize, colIdx) => ({
      updateDimensionProperties: {
        range: { sheetId: dashSheetId, dimension: "COLUMNS", startIndex: colIdx, endIndex: colIdx + 1 },
        properties: { pixelSize },
        fields: "pixelSize",
      },
    })),
    // Merges: Title rows 1..3, Section titles (11, 32, 45), 6 KPI cards, Guest Messages B..E (46..56)
    mergeRowRange(0),
    mergeRowRange(1),
    mergeRowRange(2),
    mergeRowRange(10),
    mergeRowRange(31),
    mergeRowRange(44),
    ...[4, 5, 7, 8].flatMap((rIdx) => [
      mergeRowRange(rIdx, 0, 2),
      mergeRowRange(rIdx, 2, 4),
      mergeRowRange(rIdx, 4, 6),
    ]),
    ...Array.from({ length: 11 }, (_, offset) => mergeRowRange(45 + offset, 1, 5)),

    // Row 1 Header: SHIVASHANKAR & TEJASHWI
    {
      repeatCell: {
        range: { sheetId: dashSheetId, startRowIndex: 0, endRowIndex: 1, startColumnIndex: 0, endColumnIndex: 6 },
        cell: {
          userEnteredFormat: {
            backgroundColor: COLORS.burgundy,
            horizontalAlignment: "CENTER",
            textFormat: { fontFamily: "Georgia", fontSize: 18, bold: true, foregroundColor: COLORS.champagneGold },
          },
        },
        fields: "userEnteredFormat(backgroundColor,horizontalAlignment,textFormat)",
      },
    },
    // Row 2 Header: WEDDING RSVP MANAGEMENT
    {
      repeatCell: {
        range: { sheetId: dashSheetId, startRowIndex: 1, endRowIndex: 2, startColumnIndex: 0, endColumnIndex: 6 },
        cell: {
          userEnteredFormat: {
            backgroundColor: COLORS.burgundy,
            horizontalAlignment: "CENTER",
            textFormat: { fontFamily: "Georgia", fontSize: 10, bold: true, foregroundColor: COLORS.warmIvory },
          },
        },
        fields: "userEnteredFormat(backgroundColor,horizontalAlignment,textFormat)",
      },
    },
    // Row 3 Header: Supporting subtitle
    {
      repeatCell: {
        range: { sheetId: dashSheetId, startRowIndex: 2, endRowIndex: 3, startColumnIndex: 0, endColumnIndex: 6 },
        cell: {
          userEnteredFormat: {
            backgroundColor: COLORS.burgundy,
            horizontalAlignment: "CENTER",
            textFormat: { fontFamily: "Georgia", fontSize: 10, italic: true, foregroundColor: COLORS.champagneGold },
            borders: { bottom: goldBorder },
          },
        },
        fields: "userEnteredFormat(backgroundColor,horizontalAlignment,textFormat,borders.bottom)",
      },
    },
    // KPI Label rows (Rows 5 & 8 -> idx 4 & 7)
    ...[4, 7].map((rIdx) => ({
      repeatCell: {
        range: { sheetId: dashSheetId, startRowIndex: rIdx, endRowIndex: rIdx + 1, startColumnIndex: 0, endColumnIndex: 6 },
        cell: {
          userEnteredFormat: {
            backgroundColor: COLORS.warmIvory,
            horizontalAlignment: "CENTER",
            textFormat: { fontFamily: "Arial", fontSize: 9, bold: true, foregroundColor: COLORS.textInk },
          },
        },
        fields: "userEnteredFormat(backgroundColor,horizontalAlignment,textFormat)",
      },
    })),
    // KPI Value rows (Rows 6 & 9 -> idx 5 & 8)
    ...[5, 8].map((rIdx) => ({
      repeatCell: {
        range: { sheetId: dashSheetId, startRowIndex: rIdx, endRowIndex: rIdx + 1, startColumnIndex: 0, endColumnIndex: 6 },
        cell: {
          userEnteredFormat: {
            backgroundColor: COLORS.white,
            horizontalAlignment: "CENTER",
            numberFormat: { type: "NUMBER", pattern: "#,##0" },
            textFormat: { fontFamily: "Georgia", fontSize: 20, bold: true, foregroundColor: COLORS.burgundy },
          },
        },
        fields: "userEnteredFormat(backgroundColor,horizontalAlignment,numberFormat,textFormat)",
      },
    })),
    // KPI Semantic Tints: Attending (C6) muted green, Not Attending (E6 & E9) muted red
    {
      repeatCell: {
        range: { sheetId: dashSheetId, startRowIndex: 5, endRowIndex: 6, startColumnIndex: 2, endColumnIndex: 4 },
        cell: {
          userEnteredFormat: {
            backgroundColor: COLORS.mutedGreen,
            textFormat: { fontFamily: "Georgia", fontSize: 20, bold: true, foregroundColor: COLORS.darkGreenInk },
          },
        },
        fields: "userEnteredFormat(backgroundColor,textFormat)",
      },
    },
    {
      repeatCell: {
        range: { sheetId: dashSheetId, startRowIndex: 5, endRowIndex: 6, startColumnIndex: 4, endColumnIndex: 6 },
        cell: {
          userEnteredFormat: {
            backgroundColor: COLORS.mutedRed,
            textFormat: { fontFamily: "Georgia", fontSize: 20, bold: true, foregroundColor: COLORS.darkRedInk },
          },
        },
        fields: "userEnteredFormat(backgroundColor,textFormat)",
      },
    },
    {
      repeatCell: {
        range: { sheetId: dashSheetId, startRowIndex: 8, endRowIndex: 9, startColumnIndex: 4, endColumnIndex: 6 },
        cell: {
          userEnteredFormat: {
            backgroundColor: COLORS.mutedRed,
            textFormat: { fontFamily: "Georgia", fontSize: 20, bold: true, foregroundColor: COLORS.darkRedInk },
          },
        },
        fields: "userEnteredFormat(backgroundColor,textFormat)",
      },
    },
    ...kpiCardBorderRequests,

    // Section Banner 11: ATTENDANCE & GUEST ANALYTICS (Champagne Gold bar)
    {
      repeatCell: {
        range: { sheetId: dashSheetId, startRowIndex: 10, endRowIndex: 11, startColumnIndex: 0, endColumnIndex: 6 },
        cell: {
          userEnteredFormat: {
            backgroundColor: COLORS.champagneGold,
            horizontalAlignment: "LEFT",
            textFormat: { fontFamily: "Georgia", fontSize: 11, bold: true, foregroundColor: COLORS.burgundy },
            borders: { bottom: burgundyThin },
          },
        },
        fields: "userEnteredFormat(backgroundColor,horizontalAlignment,textFormat,borders.bottom)",
      },
    },
    // Analytics Table Headers (Row 12 -> idx 11)
    {
      repeatCell: {
        range: { sheetId: dashSheetId, startRowIndex: 11, endRowIndex: 12, startColumnIndex: 0, endColumnIndex: 6 },
        cell: {
          userEnteredFormat: {
            backgroundColor: COLORS.warmIvory,
            horizontalAlignment: "CENTER",
            textFormat: { fontFamily: "Arial", fontSize: 9, bold: true, foregroundColor: COLORS.burgundy },
            borders: { top: thinBorder, bottom: goldThin, left: thinBorder, right: thinBorder },
          },
        },
        fields: "userEnteredFormat(backgroundColor,horizontalAlignment,textFormat,borders)",
      },
    },
    // Analytics Rows 13..16 (idx 12..16)
    {
      repeatCell: {
        range: { sheetId: dashSheetId, startRowIndex: 12, endRowIndex: 16, startColumnIndex: 0, endColumnIndex: 6 },
        cell: {
          userEnteredFormat: {
            backgroundColor: COLORS.white,
            horizontalAlignment: "CENTER",
            textFormat: { fontFamily: "Arial", fontSize: 10, foregroundColor: COLORS.textInk },
            borders: { top: thinBorder, bottom: thinBorder, left: thinBorder, right: thinBorder },
          },
        },
        fields: "userEnteredFormat(backgroundColor,horizontalAlignment,textFormat,borders)",
      },
    },
    // Analytics labels left-aligned + integer & percentage formatting
    ...[0, 3].map((colIdx) => ({
      repeatCell: {
        range: { sheetId: dashSheetId, startRowIndex: 11, endRowIndex: 16, startColumnIndex: colIdx, endColumnIndex: colIdx + 1 },
        cell: { userEnteredFormat: { horizontalAlignment: "LEFT" } },
        fields: "userEnteredFormat.horizontalAlignment",
      },
    })),
    ...[1, 4].map((colIdx) => ({
      repeatCell: {
        range: { sheetId: dashSheetId, startRowIndex: 12, endRowIndex: 16, startColumnIndex: colIdx, endColumnIndex: colIdx + 1 },
        cell: {
          userEnteredFormat: {
            numberFormat: { type: "NUMBER", pattern: "#,##0" },
            textFormat: { fontFamily: "Arial", fontSize: 10, bold: true, foregroundColor: COLORS.burgundy },
          },
        },
        fields: "userEnteredFormat(numberFormat,textFormat)",
      },
    })),
    ...[2, 5].map((colIdx) => ({
      repeatCell: {
        range: { sheetId: dashSheetId, startRowIndex: 12, endRowIndex: 16, startColumnIndex: colIdx, endColumnIndex: colIdx + 1 },
        cell: { userEnteredFormat: { numberFormat: { type: "PERCENT", pattern: "0.0%" } } },
        fields: "userEnteredFormat.numberFormat",
      },
    })),

    // Section Banner 32: RECENT RSVP SUBMISSIONS & Section Banner 45: GUEST MESSAGES
    ...[31, 44].map((rIdx) => ({
      repeatCell: {
        range: { sheetId: dashSheetId, startRowIndex: rIdx, endRowIndex: rIdx + 1, startColumnIndex: 0, endColumnIndex: 6 },
        cell: {
          userEnteredFormat: {
            backgroundColor: COLORS.burgundy,
            horizontalAlignment: "LEFT",
            textFormat: { fontFamily: "Georgia", fontSize: 11, bold: true, foregroundColor: COLORS.champagneGold },
            borders: { bottom: goldBorder },
          },
        },
        fields: "userEnteredFormat(backgroundColor,horizontalAlignment,textFormat,borders.bottom)",
      },
    })),
    // Table Headers (Rows 33 & 46 -> idx 32 & 45)
    ...[32, 45].map((rIdx) => ({
      repeatCell: {
        range: { sheetId: dashSheetId, startRowIndex: rIdx, endRowIndex: rIdx + 1, startColumnIndex: 0, endColumnIndex: 6 },
        cell: {
          userEnteredFormat: {
            backgroundColor: COLORS.champagneGold,
            horizontalAlignment: "CENTER",
            textFormat: { fontFamily: "Arial", fontSize: 9, bold: true, foregroundColor: COLORS.burgundy },
            borders: { top: goldThin, bottom: burgundyThin, left: goldThin, right: goldThin },
          },
        },
        fields: "userEnteredFormat(backgroundColor,horizontalAlignment,textFormat,borders)",
      },
    })),
    // Recent Submissions table formatting (Rows 34..43 -> idx 33..43)
    {
      repeatCell: {
        range: { sheetId: dashSheetId, startRowIndex: 33, endRowIndex: 43, startColumnIndex: 0, endColumnIndex: 6 },
        cell: {
          userEnteredFormat: {
            horizontalAlignment: "CENTER",
            wrapStrategy: "WRAP",
            textFormat: { fontFamily: "Arial", fontSize: 10, foregroundColor: COLORS.textInk },
            borders: { top: thinBorder, bottom: thinBorder, left: thinBorder, right: thinBorder },
          },
        },
        fields: "userEnteredFormat(horizontalAlignment,wrapStrategy,textFormat,borders)",
      },
    },
    {
      repeatCell: {
        range: { sheetId: dashSheetId, startRowIndex: 33, endRowIndex: 43, startColumnIndex: 1, endColumnIndex: 2 },
        cell: { userEnteredFormat: { horizontalAlignment: "LEFT" } },
        fields: "userEnteredFormat.horizontalAlignment",
      },
    },
    {
      repeatCell: {
        range: { sheetId: dashSheetId, startRowIndex: 33, endRowIndex: 43, startColumnIndex: 2, endColumnIndex: 3 },
        cell: { userEnteredFormat: { numberFormat: { type: "TEXT", pattern: "@" } } },
        fields: "userEnteredFormat.numberFormat",
      },
    },
    {
      repeatCell: {
        range: { sheetId: dashSheetId, startRowIndex: 33, endRowIndex: 43, startColumnIndex: 4, endColumnIndex: 5 },
        cell: { userEnteredFormat: { numberFormat: { type: "NUMBER", pattern: "0" } } },
        fields: "userEnteredFormat.numberFormat",
      },
    },
    // Guest Messages table formatting (Rows 47..56 -> idx 46..56)
    {
      repeatCell: {
        range: { sheetId: dashSheetId, startRowIndex: 46, endRowIndex: 56, startColumnIndex: 0, endColumnIndex: 6 },
        cell: {
          userEnteredFormat: {
            horizontalAlignment: "LEFT",
            wrapStrategy: "WRAP",
            textFormat: { fontFamily: "Arial", fontSize: 10, foregroundColor: COLORS.textInk },
            borders: { top: thinBorder, bottom: thinBorder, left: thinBorder, right: thinBorder },
          },
        },
        fields: "userEnteredFormat(horizontalAlignment,wrapStrategy,textFormat,borders)",
      },
    },
    {
      repeatCell: {
        range: { sheetId: dashSheetId, startRowIndex: 46, endRowIndex: 56, startColumnIndex: 5, endColumnIndex: 6 },
        cell: { userEnteredFormat: { horizontalAlignment: "CENTER" } },
        fields: "userEnteredFormat.horizontalAlignment",
      },
    },
    // Alternating row bandings for Recent Submissions & Guest Messages
    {
      addBanding: {
        bandedRange: {
          range: { sheetId: dashSheetId, startRowIndex: 33, endRowIndex: 43, startColumnIndex: 0, endColumnIndex: 6 },
          rowProperties: { firstBandColor: COLORS.warmIvory, secondBandColor: COLORS.white },
        },
      },
    },
    {
      addBanding: {
        bandedRange: {
          range: { sheetId: dashSheetId, startRowIndex: 46, endRowIndex: 56, startColumnIndex: 0, endColumnIndex: 6 },
          rowProperties: { firstBandColor: COLORS.warmIvory, secondBandColor: COLORS.white },
        },
      },
    },
    // Conditional formatting on Recent Submissions Attendance column (D34:D43)
    {
      addConditionalFormatRule: {
        index: 0,
        rule: {
          ranges: [{ sheetId: dashSheetId, startRowIndex: 33, endRowIndex: 43, startColumnIndex: 3, endColumnIndex: 4 }],
          booleanRule: {
            condition: { type: "TEXT_EQ", values: [{ userEnteredValue: "Attending" }] },
            format: { backgroundColor: COLORS.mutedGreen, textFormat: { bold: true, foregroundColor: COLORS.darkGreenInk } },
          },
        },
      },
    },
    {
      addConditionalFormatRule: {
        index: 1,
        rule: {
          ranges: [{ sheetId: dashSheetId, startRowIndex: 33, endRowIndex: 43, startColumnIndex: 3, endColumnIndex: 4 }],
          booleanRule: {
            condition: { type: "CUSTOM_FORMULA", values: [{ userEnteredValue: '=OR($D34="Not Attending",$D34="Regretfully miss")' }] },
            format: { backgroundColor: COLORS.mutedRed, textFormat: { bold: true, foregroundColor: COLORS.darkRedInk } },
          },
        },
      },
    },
    // Comfortable custom row heights across the Dashboard
    { updateDimensionProperties: { range: { sheetId: dashSheetId, dimension: "ROWS", startIndex: 0, endIndex: 1 }, properties: { pixelSize: 46 }, fields: "pixelSize" } },
    { updateDimensionProperties: { range: { sheetId: dashSheetId, dimension: "ROWS", startIndex: 1, endIndex: 3 }, properties: { pixelSize: 26 }, fields: "pixelSize" } },
    { updateDimensionProperties: { range: { sheetId: dashSheetId, dimension: "ROWS", startIndex: 3, endIndex: 4 }, properties: { pixelSize: 14 }, fields: "pixelSize" } },
    { updateDimensionProperties: { range: { sheetId: dashSheetId, dimension: "ROWS", startIndex: 4, endIndex: 5 }, properties: { pixelSize: 24 }, fields: "pixelSize" } },
    { updateDimensionProperties: { range: { sheetId: dashSheetId, dimension: "ROWS", startIndex: 5, endIndex: 6 }, properties: { pixelSize: 44 }, fields: "pixelSize" } },
    { updateDimensionProperties: { range: { sheetId: dashSheetId, dimension: "ROWS", startIndex: 6, endIndex: 7 }, properties: { pixelSize: 12 }, fields: "pixelSize" } },
    { updateDimensionProperties: { range: { sheetId: dashSheetId, dimension: "ROWS", startIndex: 7, endIndex: 8 }, properties: { pixelSize: 24 }, fields: "pixelSize" } },
    { updateDimensionProperties: { range: { sheetId: dashSheetId, dimension: "ROWS", startIndex: 8, endIndex: 9 }, properties: { pixelSize: 44 }, fields: "pixelSize" } },
    { updateDimensionProperties: { range: { sheetId: dashSheetId, dimension: "ROWS", startIndex: 9, endIndex: 10 }, properties: { pixelSize: 16 }, fields: "pixelSize" } },
    { updateDimensionProperties: { range: { sheetId: dashSheetId, dimension: "ROWS", startIndex: 10, endIndex: 12 }, properties: { pixelSize: 30 }, fields: "pixelSize" } },
    { updateDimensionProperties: { range: { sheetId: dashSheetId, dimension: "ROWS", startIndex: 12, endIndex: 16 }, properties: { pixelSize: 28 }, fields: "pixelSize" } },
    { updateDimensionProperties: { range: { sheetId: dashSheetId, dimension: "ROWS", startIndex: 16, endIndex: 31 }, properties: { pixelSize: 22 }, fields: "pixelSize" } },
    { updateDimensionProperties: { range: { sheetId: dashSheetId, dimension: "ROWS", startIndex: 31, endIndex: 33 }, properties: { pixelSize: 32 }, fields: "pixelSize" } },
    { updateDimensionProperties: { range: { sheetId: dashSheetId, dimension: "ROWS", startIndex: 33, endIndex: 43 }, properties: { pixelSize: 32 }, fields: "pixelSize" } },
    { updateDimensionProperties: { range: { sheetId: dashSheetId, dimension: "ROWS", startIndex: 43, endIndex: 44 }, properties: { pixelSize: 16 }, fields: "pixelSize" } },
    { updateDimensionProperties: { range: { sheetId: dashSheetId, dimension: "ROWS", startIndex: 44, endIndex: 46 }, properties: { pixelSize: 32 }, fields: "pixelSize" } },
    { updateDimensionProperties: { range: { sheetId: dashSheetId, dimension: "ROWS", startIndex: 46, endIndex: 56 }, properties: { pixelSize: 38 }, fields: "pixelSize" } },

    // Chart 1: Attendance Distribution Doughnut Chart (anchored Row 18 Col A)
    {
      addChart: {
        chart: {
          spec: {
            title: "Attendance Distribution",
            titleTextFormat: { fontFamily: "Georgia", fontSize: 11, bold: true, foregroundColorStyle: { rgbColor: COLORS.burgundy } },
            backgroundColorStyle: { rgbColor: COLORS.white },
            pieChart: {
              legendPosition: "BOTTOM_LEGEND",
              pieHole: 0.55,
              domain: {
                sourceRange: {
                  sources: [{ sheetId: dashSheetId, startRowIndex: 12, endRowIndex: 14, startColumnIndex: 0, endColumnIndex: 1 }],
                },
              },
              series: {
                sourceRange: {
                  sources: [{ sheetId: dashSheetId, startRowIndex: 12, endRowIndex: 14, startColumnIndex: 1, endColumnIndex: 2 }],
                },
              },
            },
          },
          position: {
            overlayPosition: {
              anchorCell: { sheetId: dashSheetId, rowIndex: 17, columnIndex: 0 },
              offsetXPixels: 4,
              offsetYPixels: 8,
              widthPixels: 355,
              heightPixels: 255,
            },
          },
        },
      },
    },
    // Chart 2: Guest Count Overview Column Chart (anchored Row 18 Col C)
    {
      addChart: {
        chart: {
          spec: {
            title: "Guest Count Overview",
            titleTextFormat: { fontFamily: "Georgia", fontSize: 11, bold: true, foregroundColorStyle: { rgbColor: COLORS.burgundy } },
            backgroundColorStyle: { rgbColor: COLORS.white },
            basicChart: {
              chartType: "COLUMN",
              legendPosition: "NO_LEGEND",
              axis: [
                { position: "BOTTOM_AXIS" },
                { position: "LEFT_AXIS", viewWindowOptions: { viewWindowMin: 0 } },
              ],
              domains: [
                {
                  domain: {
                    sourceRange: {
                      sources: [{ sheetId: dashSheetId, startRowIndex: 12, endRowIndex: 14, startColumnIndex: 3, endColumnIndex: 4 }],
                    },
                  },
                },
              ],
              series: [
                {
                  series: {
                    sourceRange: {
                      sources: [{ sheetId: dashSheetId, startRowIndex: 12, endRowIndex: 14, startColumnIndex: 4, endColumnIndex: 5 }],
                    },
                  },
                  targetAxis: "LEFT_AXIS",
                  colorStyle: { rgbColor: COLORS.champagneGold },
                  dataLabel: { type: "DATA" },
                },
              ],
            },
          },
          position: {
            overlayPosition: {
              anchorCell: { sheetId: dashSheetId, rowIndex: 17, columnIndex: 2 },
              offsetXPixels: 4,
              offsetYPixels: 8,
              widthPixels: 315,
              heightPixels: 255,
            },
          },
        },
      },
    },
    // Chart 3: RSVP Response Status Column Chart (anchored Row 18 Col E)
    {
      addChart: {
        chart: {
          spec: {
            title: "RSVP Response Status",
            titleTextFormat: { fontFamily: "Georgia", fontSize: 11, bold: true, foregroundColorStyle: { rgbColor: COLORS.burgundy } },
            backgroundColorStyle: { rgbColor: COLORS.white },
            basicChart: {
              chartType: "COLUMN",
              legendPosition: "NO_LEGEND",
              axis: [
                { position: "BOTTOM_AXIS" },
                { position: "LEFT_AXIS", viewWindowOptions: { viewWindowMin: 0 } },
              ],
              domains: [
                {
                  domain: {
                    sourceRange: {
                      sources: [{ sheetId: dashSheetId, startRowIndex: 14, endRowIndex: 16, startColumnIndex: 3, endColumnIndex: 4 }],
                    },
                  },
                },
              ],
              series: [
                {
                  series: {
                    sourceRange: {
                      sources: [{ sheetId: dashSheetId, startRowIndex: 14, endRowIndex: 16, startColumnIndex: 4, endColumnIndex: 5 }],
                    },
                  },
                  targetAxis: "LEFT_AXIS",
                  colorStyle: { rgbColor: COLORS.burgundy },
                  dataLabel: { type: "DATA" },
                },
              ],
            },
          },
          position: {
            overlayPosition: {
              anchorCell: { sheetId: dashSheetId, rowIndex: 17, columnIndex: 4 },
              offsetXPixels: 4,
              offsetYPixels: 8,
              widthPixels: 335,
              heightPixels: 255,
            },
          },
        },
      },
    },
  ];

  await sheetsRequest(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
    token,
    {
      method: "POST",
      body: JSON.stringify({ requests }),
    },
    fetchImpl
  );

  verifiedDashboardSpreadsheetId = spreadsheetId;
  return dashSheetId;
}

/**
 * Inserts a new RSVP row or updates an existing row matching the guest's normalized 10-digit mobile number.
 * Ensures newly written rows keep luxury register typography, height, alignment, and text mobile formatting.
 */
export async function upsertRsvpToGoogleSheets(
  data: ValidatedRsvpInput,
  config: GoogleSheetsConfig,
  fetchImpl: typeof fetch = fetch
): Promise<RsvpUpsertResult> {
  const token = await getGoogleAccessToken(config, fetchImpl);
  const sheetId = await ensureSpreadsheetSetup(config.spreadsheetId, token, fetchImpl);

  const existingRange = encodeURIComponent(`${RSVP_SHEET_TAB}!A${RSVP_DATA_START_ROW}:H`);
  const existing = await sheetsRequest<{ values?: string[][] }>(
    `${SHEETS_API_BASE}/${encodeURIComponent(config.spreadsheetId)}/values/${existingRange}`,
    token,
    { method: "GET" },
    fetchImpl
  );

  const rows = existing.values || [];
  let matchedIdx = -1;
  for (let i = 0; i < rows.length; i++) {
    const mobileCell = rows[i]?.[2] || "";
    const normalizedCell = normalizeIndianMobile(mobileCell);
    if (normalizedCell.valid && normalizedCell.digits === data.mobileDigits) {
      matchedIdx = i;
      break;
    }
  }

  const now = new Date();
  const timestampIst = formatIstTimestamp(now);
  const attendanceLabel = data.attending ? "Attending" : "Not Attending";

  if (matchedIdx >= 0) {
    const sheetRowNumber = matchedIdx + RSVP_DATA_START_ROW;
    const existingId = (rows[matchedIdx]?.[0] || "").trim() || generateRsvpId(now);
    const updateRange = encodeURIComponent(`${RSVP_SHEET_TAB}!A${sheetRowNumber}:H${sheetRowNumber}`);
    const rowValues = [
      existingId,
      data.name,
      data.mobileE164,
      attendanceLabel,
      data.attending ? data.guestCount : 0,
      data.wishes,
      timestampIst,
      "Updated",
    ];

    await sheetsRequest(
      `${SHEETS_API_BASE}/${encodeURIComponent(config.spreadsheetId)}/values/${updateRange}?valueInputOption=RAW`,
      token,
      {
        method: "PUT",
        body: JSON.stringify({ values: [rowValues] }),
      },
      fetchImpl
    );

    await sheetsRequest(
      `${SHEETS_API_BASE}/${encodeURIComponent(config.spreadsheetId)}:batchUpdate`,
      token,
      {
        method: "POST",
        body: JSON.stringify({
          requests: buildDataRowFormatRequests(sheetId, sheetRowNumber - 1, sheetRowNumber),
        }),
      },
      fetchImpl
    );

    return { action: "updated", rsvpId: existingId, timestampIst };
  }

  const newId = generateRsvpId(now);
  const newRowNumber = rows.length + RSVP_DATA_START_ROW;
  const appendRange = encodeURIComponent(`${RSVP_SHEET_TAB}!A${RSVP_DATA_START_ROW}:H`);
  const rowValues = [
    newId,
    data.name,
    data.mobileE164,
    attendanceLabel,
    data.attending ? data.guestCount : 0,
    data.wishes,
    timestampIst,
    "Confirmed",
  ];

  await sheetsRequest(
    `${SHEETS_API_BASE}/${encodeURIComponent(config.spreadsheetId)}/values/${appendRange}:append?valueInputOption=RAW&insertDataOption=OVERWRITE`,
    token,
    {
      method: "POST",
      body: JSON.stringify({ values: [rowValues] }),
    },
    fetchImpl
  );

  await sheetsRequest(
    `${SHEETS_API_BASE}/${encodeURIComponent(config.spreadsheetId)}:batchUpdate`,
    token,
    {
      method: "POST",
      body: JSON.stringify({
        requests: buildDataRowFormatRequests(sheetId, newRowNumber - 1, newRowNumber),
      }),
    },
    fetchImpl
  );

  return { action: "created", rsvpId: newId, timestampIst };
}

/** Resets cached auth/sheet state (intended for automated tests). */
export function resetGoogleSheetsCachesForTest(): void {
  cachedToken = null;
  verifiedSpreadsheetId = null;
  verifiedDashboardSpreadsheetId = null;
}
