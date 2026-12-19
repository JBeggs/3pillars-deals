const JOHANNESBURG_TZ = "Africa/Johannesburg";

const TRUTHY_FLAGS = new Set(["yes", "true", "1"]);

const TRACKING_PARAMS = new Set([
  "fbclid",
  "gclid",
  "mc_cid",
  "mc_eid",
  "mkt_tok",
  "oly_enc_id",
  "oly_anon_id",
  "vero_id",
  "_hsenc",
  "_hsmi",
  "hsctatracking",
  "igshid",
  "si",
  "ref_src",
  "trk",
  "tracking_id",
  "email_id",
  "subscriber_id",
  "send_id",
  "campaign_id",
]);

const REQUIRED_HEADERS = ["company", "offer"] as const;

export type CurrencyCode = "USD" | "ZAR";

export type Deal = {
  id: string;
  company: string;
  offer: string;
  code: string | null;
  discount: string | null;
  minSpend: string | null;
  expiry: string | null;
  expiryLabel: string;
  category: string | null;
  link: string | null;
  affiliate: boolean;
  currency: CurrencyCode;
};

export type DealsLoadResult =
  | { status: "unconfigured" }
  | { status: "ok"; deals: Deal[] }
  | { status: "error"; message: string; debug: string | null };

type RawRow = Record<string, string>;

export function isShowDebugErrors(
  value: string | undefined = process.env.SHOW_DEBUG_ERRORS,
): boolean {
  return value === "true";
}

export function todayInJohannesburg(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: JOHANNESBURG_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function isTruthyFlag(value: string | undefined | null): boolean {
  if (value == null) {
    return false;
  }
  return TRUTHY_FLAGS.has(value.trim().toLowerCase());
}

export function isPersonalFlag(value: string | undefined | null): boolean {
  return isTruthyFlag(value);
}

export function isAffiliateFlag(value: string | undefined | null): boolean {
  return isTruthyFlag(value);
}

export function detectCurrency(
  offer: string,
  discount: string,
  minSpend: string,
): CurrencyCode {
  const haystack = `${offer} ${discount} ${minSpend}`;
  if (/US\$/i.test(haystack) || /\bUSD\b/i.test(haystack) || haystack.includes("$")) {
    return "USD";
  }
  return "ZAR";
}

export function parseIsoDate(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }

  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  const utc = new Date(Date.UTC(year, month - 1, day));

  if (
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() !== month - 1 ||
    utc.getUTCDate() !== day
  ) {
    return null;
  }

  return value;
}

export function calendarDaysBetween(fromIso: string, toIso: string): number {
  const from = Date.UTC(
    Number(fromIso.slice(0, 4)),
    Number(fromIso.slice(5, 7)) - 1,
    Number(fromIso.slice(8, 10)),
  );
  const to = Date.UTC(
    Number(toIso.slice(0, 4)),
    Number(toIso.slice(5, 7)) - 1,
    Number(toIso.slice(8, 10)),
  );
  return Math.round((to - from) / 86_400_000);
}

export function formatExpiryDate(isoDate: string): string {
  const year = Number(isoDate.slice(0, 4));
  const month = Number(isoDate.slice(5, 7));
  const day = Number(isoDate.slice(8, 10));
  return new Intl.DateTimeFormat("en-ZA", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

export function expiryLabel(expiry: string | null, today: string): string {
  if (expiry == null || expiry === "") {
    return "No end date stated";
  }

  const days = calendarDaysBetween(today, expiry);
  if (days === 0) {
    return "Ends today";
  }
  if (days === 1) {
    return "Ends tomorrow";
  }
  if (days > 1 && days <= 14) {
    return `Ends in ${days} days`;
  }
  return `Ends ${formatExpiryDate(expiry)}`;
}

export function isExpired(expiry: string | null, today: string): boolean {
  if (expiry == null || expiry === "") {
    return false;
  }
  return expiry < today;
}

function isTrackingParam(name: string): boolean {
  const normalised = name.trim().toLowerCase();
  return normalised.startsWith("utm_") || TRACKING_PARAMS.has(normalised);
}

export function sanitizeOutboundUrl(raw: string | undefined | null): string | null {
  if (raw == null) {
    return null;
  }

  const trimmed = raw.trim();
  if (trimmed === "") {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return null;
  }

  const kept = new URLSearchParams();
  for (const [key, value] of parsed.searchParams.entries()) {
    if (!isTrackingParam(key)) {
      kept.append(key, value);
    }
  }

  parsed.search = kept.toString();
  return parsed.toString();
}

export function parseCsv(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];

    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
          continue;
        }
        inQuotes = false;
        continue;
      }
      field += char;
      continue;
    }

    if (char === '"') {
      if (field.length > 0) {
        throw new Error("CSV parse failed: unexpected quote in unquoted field");
      }
      inQuotes = true;
      continue;
    }

    if (char === ",") {
      row.push(field);
      field = "";
      continue;
    }

    if (char === "\r") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      if (text[i + 1] === "\n") {
        i += 1;
      }
      continue;
    }

    if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      continue;
    }

    field += char;
  }

  if (inQuotes) {
    throw new Error("CSV parse failed: unterminated quoted field");
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

function normalizeHeader(header: string): string {
  return header.replace(/^\uFEFF/, "").trim().toLowerCase().replace(/\s+/g, " ");
}

function headerKey(header: string): string {
  const normalised = normalizeHeader(header);
  if (normalised === "minspend" || normalised === "min_spend") {
    return "min spend";
  }
  return normalised;
}

function cell(row: RawRow, key: string): string {
  return row[key] ?? "";
}

function optionalText(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

function rowsFromCsv(text: string): RawRow[] {
  const table = parseCsv(text);
  if (table.length === 0) {
    throw new Error("CSV parse failed: file is empty");
  }

  const headers = table[0].map(headerKey);
  if (headers.every((header) => header === "")) {
    throw new Error("CSV parse failed: header row is empty");
  }

  for (const required of REQUIRED_HEADERS) {
    if (!headers.includes(required)) {
      throw new Error(`CSV parse failed: missing required column ${required}`);
    }
  }

  const records: RawRow[] = [];
  for (let i = 1; i < table.length; i += 1) {
    const values = table[i];
    if (values.every((value) => value.trim() === "")) {
      continue;
    }

    const record: RawRow = {};
    for (let column = 0; column < headers.length; column += 1) {
      const key = headers[column];
      if (key === "") {
        continue;
      }
      record[key] = (values[column] ?? "").trim();
    }
    records.push(record);
  }

  return records;
}

export function parseDealsCsv(text: string, today: string = todayInJohannesburg()): Deal[] {
  const records = rowsFromCsv(text);
  const deals: Deal[] = [];

  for (let index = 0; index < records.length; index += 1) {
    const record = records[index];

    if (isPersonalFlag(cell(record, "personal"))) {
      continue;
    }

    const company = cell(record, "company").trim();
    const offer = cell(record, "offer").trim();
    if (company === "" && offer === "") {
      continue;
    }

    const expiryRaw = cell(record, "expiry").trim();
    let expiry: string | null = null;
    if (expiryRaw !== "") {
      expiry = parseIsoDate(expiryRaw);
      if (expiry == null) {
        console.error(
          `Skipping deal row ${index + 2}: Expiry "${expiryRaw}" is not a YYYY-MM-DD date`,
        );
        continue;
      }
      if (isExpired(expiry, today)) {
        continue;
      }
    }

    const discount = optionalText(cell(record, "discount"));
    const minSpend = optionalText(cell(record, "min spend"));
    const code = optionalText(cell(record, "code"));
    const category = optionalText(cell(record, "category"));
    const affiliate = isAffiliateFlag(cell(record, "affiliate"));
    const link = sanitizeOutboundUrl(cell(record, "link"));

    deals.push({
      id: `${index + 2}-${company}-${offer}-${code ?? ""}`,
      company,
      offer,
      code,
      discount,
      minSpend,
      expiry,
      expiryLabel: expiryLabel(expiry, today),
      category,
      link,
      affiliate,
      currency: detectCurrency(offer, discount ?? "", minSpend ?? ""),
    });
  }

  return deals;
}

export function formatUnknownError(error: unknown): string {
  if (error instanceof Error) {
    const cause =
      error.cause instanceof Error
        ? error.cause.message
        : error.cause != null
          ? String(error.cause)
          : null;
    return cause ? `${error.name}: ${error.message} (${cause})` : `${error.name}: ${error.message}`;
  }
  return String(error);
}

export function genericDealsErrorMessage(): string {
  return "The deals feed could not be loaded.";
}

export async function loadDeals(
  env: {
    csvUrl?: string;
    showDebugErrors?: string;
  } = {},
): Promise<DealsLoadResult> {
  const csvUrl = (env.csvUrl ?? process.env.DEALS_PUBLIC_CSV_URL ?? "").trim();
  const showDebug = isShowDebugErrors(env.showDebugErrors ?? process.env.SHOW_DEBUG_ERRORS);

  if (csvUrl === "") {
    return { status: "unconfigured" };
  }

  try {
    const response = await fetch(csvUrl, { next: { revalidate: 1800 } });
    if (!response.ok) {
      throw new Error(
        `Deals CSV fetch failed with HTTP ${response.status} ${response.statusText}`.trim(),
      );
    }

    const text = await response.text();
    const deals = parseDealsCsv(text);
    return { status: "ok", deals };
  } catch (error) {
    const debug = formatUnknownError(error);
    console.error("Failed to load deals CSV:", error);
    return {
      status: "error",
      message: genericDealsErrorMessage(),
      debug: showDebug ? debug : null,
    };
  }
}
