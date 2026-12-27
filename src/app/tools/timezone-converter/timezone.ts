import type {
  BatchPart,
  BatchTimezoneRow,
  CandidateSlot,
  ClockFormat,
  TimezoneAuditReport,
  TimezoneCheck,
  TimezoneOption,
  TimezonePreset,
  ZoneComparisonRow,
  ZoneDisplay,
  ZoneWorkingHours,
  ZonedDateTimeResolution,
} from "./types";

export type { TimezoneGroup, TimezoneOption, ZoneDisplay } from "./types";

const utf8 = new TextEncoder();
const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;
export const MAX_TARGET_ZONES = 32;
export const MAX_BATCH_ROWS = 500;
export const MAX_BATCH_CHARS = 200_000;
export const MAX_DURATION_MINUTES = 1440;
const formatterCache = new Map<string, Intl.DateTimeFormat>();

function formatter(locale: string, options: Intl.DateTimeFormatOptions) {
  const key = locale + JSON.stringify(options);
  let result = formatterCache.get(key);
  if (!result) {
    result = new Intl.DateTimeFormat(locale, options);
    if (formatterCache.size >= 2048) formatterCache.delete(formatterCache.keys().next().value!);
    formatterCache.set(key, result);
  }
  return result;
}

const validZones = new Map<string, boolean>();

export const TIMEZONE_OPTIONS: TimezoneOption[] = [
  { zone: "America/New_York", label: "New York", city: "New York", flag: "🇺🇸", group: "Americas", keywords: "United States USA Eastern EST EDT ET Boston Washington Miami Atlanta Philadelphia" },
  { zone: "America/Chicago", label: "Chicago", city: "Chicago", flag: "🇺🇸", group: "Americas", keywords: "United States USA Central CST CDT CT Houston Dallas Austin Minneapolis" },
  { zone: "America/Denver", label: "Denver", city: "Denver", flag: "🇺🇸", group: "Americas", keywords: "United States USA Mountain MST MDT MT Salt Lake City" },
  { zone: "America/Los_Angeles", label: "Los Angeles", city: "Los Angeles", flag: "🇺🇸", group: "Americas", keywords: "United States USA Pacific PST PDT PT San Francisco Seattle San Diego Las Vegas" },
  { zone: "America/Vancouver", label: "Vancouver", city: "Vancouver", flag: "🇨🇦", group: "Americas", keywords: "Canada Pacific" },
  { zone: "America/Toronto", label: "Toronto", city: "Toronto", flag: "🇨🇦", group: "Americas", keywords: "Canada Eastern Ottawa Montreal" },
  { zone: "America/Sao_Paulo", label: "São Paulo", city: "São Paulo", flag: "🇧🇷", group: "Americas", keywords: "Brazil Rio de Janeiro" },
  { zone: "America/Mexico_City", label: "Mexico City", city: "Mexico City", flag: "🇲🇽", group: "Americas", keywords: "Mexico" },
  { zone: "Europe/London", label: "London", city: "London", flag: "🇬🇧", group: "Europe", keywords: "United Kingdom UK Britain England Scotland Wales GMT BST Manchester Edinburgh" },
  { zone: "Europe/Paris", label: "Paris", city: "Paris", flag: "🇫🇷", group: "Europe", keywords: "France CET CEST Lyon Marseille" },
  { zone: "Europe/Berlin", label: "Berlin", city: "Berlin", flag: "🇩🇪", group: "Europe", keywords: "Germany CET CEST Munich Hamburg Frankfurt" },
  { zone: "Europe/Amsterdam", label: "Amsterdam", city: "Amsterdam", flag: "🇳🇱", group: "Europe", keywords: "Netherlands Holland CET CEST Rotterdam" },
  { zone: "Europe/Rome", label: "Rome", city: "Rome", flag: "🇮🇹", group: "Europe", keywords: "Italy CET CEST Milan" },
  { zone: "Europe/Istanbul", label: "Istanbul", city: "Istanbul", flag: "🇹🇷", group: "Europe", keywords: "Turkey Türkiye Ankara" },
  { zone: "Europe/Moscow", label: "Moscow", city: "Moscow", flag: "🇷🇺", group: "Europe", keywords: "Russia MSK Saint Petersburg" },
  { zone: "Asia/Gaza", label: "Gaza", city: "Gaza", flag: "🇵🇸", group: "Middle East / Africa", keywords: "Palestine Gaza City Khan Younis Rafah" },
  { zone: "Asia/Hebron", label: "Hebron", city: "Hebron", flag: "🇵🇸", group: "Middle East / Africa", keywords: "Palestine Ramallah Nablus Bethlehem Jenin" },
  { zone: "Asia/Jerusalem", label: "Jerusalem", city: "Jerusalem", flag: "🌍", group: "Middle East / Africa", keywords: "Israel Tel Aviv Haifa" },
  { zone: "Asia/Amman", label: "Amman", city: "Amman", flag: "🇯🇴", group: "Middle East / Africa", keywords: "Jordan" },
  { zone: "Asia/Riyadh", label: "Riyadh", city: "Riyadh", flag: "🇸🇦", group: "Middle East / Africa", keywords: "Saudi Arabia KSA Jeddah Mecca" },
  { zone: "Asia/Dubai", label: "Dubai", city: "Dubai", flag: "🇦🇪", group: "Middle East / Africa", keywords: "United Arab Emirates UAE Abu Dhabi GST" },
  { zone: "Africa/Cairo", label: "Cairo", city: "Cairo", flag: "🇪🇬", group: "Middle East / Africa", keywords: "Egypt Alexandria" },
  { zone: "Africa/Lagos", label: "Lagos", city: "Lagos", flag: "🇳🇬", group: "Middle East / Africa", keywords: "Nigeria Abuja WAT" },
  { zone: "Africa/Nairobi", label: "Nairobi", city: "Nairobi", flag: "🇰🇪", group: "Middle East / Africa", keywords: "Kenya EAT" },
  { zone: "Asia/Kolkata", label: "Mumbai / Delhi", city: "Mumbai / Delhi", flag: "🇮🇳", group: "Asia-Pacific", keywords: "India IST Calcutta Bengaluru Bangalore Chennai Hyderabad" },
  { zone: "Asia/Singapore", label: "Singapore", city: "Singapore", flag: "🇸🇬", group: "Asia-Pacific", keywords: "SGT" },
  { zone: "Asia/Tokyo", label: "Tokyo", city: "Tokyo", flag: "🇯🇵", group: "Asia-Pacific", keywords: "Japan JST Osaka Kyoto" },
  { zone: "Australia/Sydney", label: "Sydney", city: "Sydney", flag: "🇦🇺", group: "Asia-Pacific", keywords: "Australia AEST AEDT Canberra" },
  { zone: "Asia/Seoul", label: "Seoul", city: "Seoul", flag: "🇰🇷", group: "Asia-Pacific", keywords: "South Korea KST" },
  { zone: "Asia/Shanghai", label: "Beijing / Shanghai", city: "Beijing / Shanghai", flag: "🇨🇳", group: "Asia-Pacific", keywords: "China CST Shenzhen Guangzhou" },
  { zone: "Pacific/Auckland", label: "Auckland", city: "Auckland", flag: "🇳🇿", group: "Asia-Pacific", keywords: "New Zealand NZST NZDT Wellington" },
  { zone: "UTC", label: "UTC", city: "UTC", flag: "🌐", group: "UTC", keywords: "GMT Zulu Coordinated Universal Time" },
];

export const DEFAULT_TARGET_ZONES = ["Asia/Hebron", "UTC", "Europe/London", "America/New_York", "Asia/Tokyo"];

export function isValidTimeZone(zone: string): boolean {
  if (!zone.trim()) return false;
  const cached = validZones.get(zone);
  if (cached !== undefined) return cached;
  let valid = false;
  try {
    formatter("en-US", { timeZone: zone }).format(new Date(0));
    valid = true;
  } catch { /* Unsupported zone in this runtime. */ }
  if (validZones.size >= 1024) validZones.delete(validZones.keys().next().value!);
  validZones.set(zone, valid);
  return valid;
}

/** Browsers still report some identifiers under older spellings. Show and export the current name. */
const RENAMED_ZONES: Record<string, string> = {
  "Africa/Asmera": "Africa/Asmara",
  "America/Buenos_Aires": "America/Argentina/Buenos_Aires",
  "America/Catamarca": "America/Argentina/Catamarca",
  "America/Coral_Harbour": "America/Atikokan",
  "America/Cordoba": "America/Argentina/Cordoba",
  "America/Godthab": "America/Nuuk",
  "America/Indianapolis": "America/Indiana/Indianapolis",
  "America/Jujuy": "America/Argentina/Jujuy",
  "America/Louisville": "America/Kentucky/Louisville",
  "America/Mendoza": "America/Argentina/Mendoza",
  "Asia/Calcutta": "Asia/Kolkata",
  "Asia/Katmandu": "Asia/Kathmandu",
  "Asia/Rangoon": "Asia/Yangon",
  "Asia/Saigon": "Asia/Ho_Chi_Minh",
  "Atlantic/Faeroe": "Atlantic/Faroe",
  "Europe/Kiev": "Europe/Kyiv",
  "Pacific/Enderbury": "Pacific/Kanton",
  "Pacific/Ponape": "Pacific/Pohnpei",
  "Pacific/Truk": "Pacific/Chuuk",
  "Etc/UTC": "UTC",
  "Etc/GMT": "UTC",
  GMT: "UTC",
};

/** Older spellings by current name, so people can still search for them in every browser. */
const OLDER_NAMES = new Map(Object.entries(RENAMED_ZONES).map(([older, current]) => [current, older]));

export function currentZoneName(zone: string): string {
  const renamed = RENAMED_ZONES[zone];
  return renamed && isValidTimeZone(renamed) ? renamed : zone;
}

const curatedZones = new Map(TIMEZONE_OPTIONS.map((option) => [option.zone, option]));

function cityFromZone(zone: string) {
  return zone.split("/").at(-1)!.replaceAll("_", " ");
}

let cityIndex: Map<string, string> | null = null;

/** Finds the identifier for a plain city name, so a batch row that says "London" gets a useful hint. */
function zoneForCity(name: string): string | undefined {
  if (!cityIndex) {
    cityIndex = new Map();
    for (const option of getTimezoneOptions()) cityIndex.set(cityFromZone(option.zone).toLowerCase(), option.zone);
  }
  return cityIndex.get(name.replaceAll("_", " ").toLowerCase());
}

export function getTimezoneOptions(browserZone?: string): TimezoneOption[] {
  const base = TIMEZONE_OPTIONS.filter((option) => isValidTimeZone(option.zone));
  const seen = new Set(base.map((option) => option.zone));
  const supported = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
  for (const reported of [...supported, "Asia/Gaza", "Asia/Kathmandu", "Australia/Lord_Howe", "Pacific/Chatham", ...(browserZone ? [browserZone] : [])]) {
    const zone = currentZoneName(reported);
    if (seen.has(zone) || !isValidTimeZone(zone)) continue;
    seen.add(zone);
    const city = cityFromZone(zone);
    const group = /^(America|Atlantic)\//.test(zone) ? "Americas" : /^(Europe|Arctic)\//.test(zone) ? "Europe"
      : /^(Africa\/|Indian\/|Asia\/(Aden|Baghdad|Bahrain|Beirut|Damascus|Famagusta|Kuwait|Muscat|Nicosia|Qatar|Tehran)$)/.test(zone)
        ? "Middle East / Africa" : /^(Asia|Australia|Pacific|Antarctica)\//.test(zone) ? "Asia-Pacific" : "UTC";
    base.push({ zone, city, label: city, flag: "🌐", group, ...(OLDER_NAMES.has(zone) ? { keywords: OLDER_NAMES.get(zone) } : {}) });
  }
  return base;
}

const partsFormatters = new Map<string, Intl.DateTimeFormat>();

function dateParts(date: Date, zone: string) {
  let format = partsFormatters.get(zone);
  if (!format) partsFormatters.set(zone, format = formatter("en-US", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }));
  const parts = format.formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return {
    year: value("year"),
    month: value("month"),
    day: value("day"),
    hour: value("hour"),
    minute: value("minute"),
    second: value("second"),
  };
}

function dateKey(parts: { year: number; month: number; day: number }) {
  return `${parts.year.toString().padStart(4, "0")}-${parts.month.toString().padStart(2, "0")}-${parts.day.toString().padStart(2, "0")}`;
}

function dayNumber(parts: { year: number; month: number; day: number }) {
  return Math.floor(Date.UTC(parts.year, parts.month - 1, parts.day) / DAY_MS);
}

function sameWallMinute(
  parts: ReturnType<typeof dateParts>,
  expected: { year: number; month: number; day: number; hour: number; minute: number },
) {
  return parts.year === expected.year
    && parts.month === expected.month
    && parts.day === expected.day
    && parts.hour === expected.hour
    && parts.minute === expected.minute;
}

function parseWallInput(dateValue: string, timeValue: string) {
  if (!dateValue.trim() && !timeValue.trim()) return { empty: true as const };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateValue) || !/^\d{2}:\d{2}$/.test(timeValue)) {
    return { empty: false as const, error: "Use a valid date and 24-hour time." };
  }
  const [year, month, day] = dateValue.split("-").map(Number);
  const [hour, minute] = timeValue.split(":").map(Number);
  if (![year, month, day, hour, minute].every(Number.isFinite) || hour > 23 || minute > 59) {
    return { empty: false as const, error: "The date or time is outside its valid range." };
  }
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    return { empty: false as const, error: "The calendar date does not exist." };
  }
  return { empty: false as const, value: { year, month, day, hour, minute } };
}

export function getZoneOffsetMinutes(date: Date, zone: string): number {
  if (!(date instanceof Date) || Number.isNaN(date.getTime()) || !isValidTimeZone(zone)) return NaN;
  const parts = dateParts(date, zone);
  const representedUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  return Math.round((representedUtc - date.getTime()) / MINUTE_MS);
}

export function formatOffsetMinutes(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes === 0) return "UTC";
  const sign = minutes > 0 ? "+" : "−";
  const absolute = Math.abs(minutes);
  const hours = Math.floor(absolute / 60);
  const mins = absolute % 60;
  return `UTC${sign}${hours}${mins ? `:${mins.toString().padStart(2, "0")}` : ""}`;
}

export function formatMinuteDifference(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes === 0) return "Same UTC offset";
  const sign = minutes > 0 ? "+" : "−";
  const absolute = Math.abs(minutes);
  const hours = Math.floor(absolute / 60);
  const mins = absolute % 60;
  return `${sign}${hours ? `${hours}h` : ""}${mins ? ` ${mins}m` : ""} vs source`.replace(`${sign} `, sign);
}

export function resolveZonedDateTime(dateValue: string, timeValue: string, sourceZone: string, choice: "earlier" | "later" = "earlier"): ZonedDateTimeResolution {
  const parsed = parseWallInput(dateValue, timeValue);
  if (parsed.empty) return { ok: true, status: "empty" };
  if ("error" in parsed) return { ok: false, status: "invalid", message: parsed.error ?? "The source wall time is invalid." };
  if (!isValidTimeZone(sourceZone)) return { ok: false, status: "invalid", message: "Choose a supported IANA time zone." };

  const expected = parsed.value;
  const desiredUtc = Date.UTC(expected.year, expected.month - 1, expected.day, expected.hour, expected.minute);
  // Collect offsets around the local date instead of assuming a one-hour DST transition.
  const offsets = new Set<number>();
  for (let hours = -48; hours <= 48; hours += 6) {
    const probe = new Date(desiredUtc + hours * 60 * MINUTE_MS);
    const parts = dateParts(probe, sourceZone);
    offsets.add(Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second) - probe.getTime());
  }
  const ordered = [...offsets].map((offset) => desiredUtc - offset)
    .filter((timestamp) => sameWallMinute(dateParts(new Date(timestamp), sourceZone), expected))
    .sort((a, b) => a - b);
  if (!ordered.length) {
    return { ok: false, status: "nonexistent", message: "This local time does not exist in the selected zone. Choose another local time or date." };
  }
  const chosen = new Date(choice === "later" ? ordered.at(-1)! : ordered[0]);
  return {
    ok: true, status: "valid", date: chosen, ambiguous: ordered.length > 1,
    alternatives: ordered.map((value) => new Date(value).toISOString()),
    sourceOffset: formatOffsetMinutes(getZoneOffsetMinutes(chosen, sourceZone)),
  };
}

export function zonedDateTimeToDate(dateValue: string, timeValue: string, sourceZone: string): Date | null {
  const result = resolveZonedDateTime(dateValue, timeValue, sourceZone);
  return result.ok && result.status === "valid" ? result.date : null;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** One formatter call per zone; the text is assembled here so large batches stay quick. */
function localDisplay(date: Date, zone: string, sourceDay: number): Omit<ZoneDisplay, "abbreviation"> {
  const parts = dateParts(date, zone);
  const day = dayNumber(parts);
  const two = (value: number) => String(value).padStart(2, "0");
  const offsetMinutes = Math.round((Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second) - date.getTime()) / MINUTE_MS);
  return {
    date: `${WEEKDAYS[(((day + 4) % 7) + 7) % 7]}, ${MONTHS[parts.month - 1]} ${parts.day}, ${parts.year}`,
    dateKey: dateKey(parts),
    time: `${two(parts.hour % 12 || 12)}:${two(parts.minute)} ${parts.hour < 12 ? "AM" : "PM"}`,
    time24: `${two(parts.hour)}:${two(parts.minute)}`,
    offset: formatOffsetMinutes(offsetMinutes),
    offsetMinutes,
    dayDiff: day - sourceDay,
  };
}

export function formatInZone(date: Date, ianaZone: string, sourceZone = "UTC"): ZoneDisplay | null {
  if (!(date instanceof Date) || Number.isNaN(date.getTime()) || !isValidTimeZone(ianaZone) || !isValidTimeZone(sourceZone)) return null;
  const abbreviation = formatter("en-US", { timeZone: ianaZone, timeZoneName: "short" })
    .formatToParts(date).find((part) => part.type === "timeZoneName")?.value ?? ianaZone;
  return { ...localDisplay(date, ianaZone, dayNumber(dateParts(date, sourceZone))), abbreviation };
}

function timeToMinutes(value: string): number | null {
  if (!/^\d{2}:\d{2}$/.test(value)) return null;
  const [hours, minutes] = value.split(":").map(Number);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

export function isValidWorkingWindow(start: string, end: string) {
  const a = timeToMinutes(start), b = timeToMinutes(end);
  return a !== null && b !== null && a !== b;
}

function availabilityLabel(status: ZoneComparisonRow["availability"]) {
  if (status === "inside") return "Inside working hours";
  if (status === "partial") return "Partly outside working hours";
  if (status === "outside") return "Outside working hours";
  return "Check working hours";
}

type OffsetSpan = { from: number; offset: number };

function offsetMsAt(time: number, zone: string) {
  const parts = dateParts(new Date(time), zone);
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second) - Math.floor(time / 1000) * 1000;
}

/**
 * Lists the UTC offsets a zone uses between two instants. Clock changes are located once by bisection,
 * so scoring many meeting slots needs arithmetic instead of formatting every minute.
 */
function offsetSpans(zone: string, from: number, to: number): OffsetSpan[] {
  const spans: OffsetSpan[] = [{ from, offset: offsetMsAt(from, zone) }];
  let previous = from;
  while (previous < to) {
    const next = Math.min(to, previous + 6 * 60 * MINUTE_MS);
    const offset = offsetMsAt(next, zone);
    const last = spans.at(-1)!.offset;
    if (offset !== last) {
      let low = previous, high = next;
      while (high - low > 1000) {
        const middle = Math.floor((low + high) / 2000) * 1000;
        if (middle <= low) break;
        if (offsetMsAt(middle, zone) === last) low = middle; else high = middle;
      }
      spans.push({ from: high, offset });
    }
    previous = next;
  }
  return spans;
}

/** Real elapsed minutes of a meeting that fall inside a local working window, including on clock-change days. */
function workingOverlap(spans: OffsetSpan[], start: number, durationMinutes: number, workStart: number, workEnd: number) {
  const end = start + durationMinutes * MINUTE_MS;
  const length = workEnd > workStart ? workEnd - workStart : workEnd + 1440 - workStart;
  let overlap = 0;
  spans.forEach((span, index) => {
    const from = Math.max(start, index === 0 ? start : span.from);
    const to = Math.min(end, spans[index + 1]?.from ?? end);
    if (to <= from) return;
    const localFrom = (from + span.offset) / MINUTE_MS;
    const localTo = (to + span.offset) / MINUTE_MS;
    for (let day = Math.floor(localFrom / 1440) - 1; day * 1440 < localTo; day++) {
      const opens = day * 1440 + workStart;
      overlap += Math.max(0, Math.min(localTo, opens + length) - Math.max(localFrom, opens));
    }
  });
  return overlap;
}

function availabilityFor(spans: OffsetSpan[], start: number, durationMinutes: number, hours: { start: string; end: string }): ZoneComparisonRow["availability"] {
  const workStart = timeToMinutes(hours.start), workEnd = timeToMinutes(hours.end);
  if (workStart === null || workEnd === null || workStart === workEnd) return "unavailable";
  const overlap = workingOverlap(spans, start, durationMinutes, workStart, workEnd);
  return overlap >= durationMinutes - 1e-6 ? "inside" : overlap > 1e-6 ? "partial" : "outside";
}

export function isValidDuration(minutes: number) {
  return Number.isInteger(minutes) && minutes >= 1 && minutes <= MAX_DURATION_MINUTES;
}

type PlanInput = {
  date: Date;
  sourceZone: string;
  targetZones: string[];
  durationMinutes: number;
  workingStart: string;
  workingEnd: string;
  zoneWorkingHours?: ZoneWorkingHours;
};

export function buildZoneComparisonRows({
  date,
  sourceZone,
  targetZones,
  durationMinutes,
  workingStart,
  workingEnd,
  zoneWorkingHours = {},
}: PlanInput): ZoneComparisonRow[] {
  if (!(date instanceof Date) || Number.isNaN(date.getTime()) || !isValidDuration(durationMinutes)) return [];
  const sourceOffset = getZoneOffsetMinutes(date, sourceZone);
  const endDate = new Date(date.getTime() + durationMinutes * MINUTE_MS);

  return [...new Set(targetZones)].map((zone) => {
    const option = curatedZones.get(zone);
    const city = option?.city ?? cityFromZone(zone);
    const start = formatInZone(date, zone, sourceZone);
    const end = formatInZone(endDate, zone, sourceZone);
    if (!start || !end) return null;
    const hours = zoneWorkingHours[zone] ?? { start: workingStart, end: workingEnd };
    const availability = availabilityFor(offsetSpans(zone, date.getTime(), endDate.getTime()), date.getTime(), durationMinutes, hours);
    const difference = start.offsetMinutes - sourceOffset;
    return {
      zone,
      label: option?.label ?? city,
      city,
      flag: option?.flag ?? "🌐",
      start,
      end,
      offsetDifferenceMinutes: difference,
      offsetDifferenceLabel: formatMinuteDifference(difference),
      availability,
      availabilityLabel: availabilityLabel(availability),
      workingStart: hours.start,
      workingEnd: hours.end,
    };
  }).filter((row): row is ZoneComparisonRow => Boolean(row));
}

export function buildCandidateSlots({
  date,
  sourceZone,
  targetZones,
  durationMinutes,
  workingStart,
  workingEnd,
  zoneWorkingHours = {},
  rangeHours = 5,
  stepMinutes = 30,
  limit = 8,
  notBefore,
}: PlanInput & {
  rangeHours?: number;
  stepMinutes?: number;
  limit?: number;
  /** Leaves out slots that start before this instant. */
  notBefore?: Date;
}): CandidateSlot[] {
  if (!(date instanceof Date) || Number.isNaN(date.getTime()) || !targetZones.length || !isValidTimeZone(sourceZone) || !isValidDuration(durationMinutes)) return [];
  const zones = [...new Set(targetZones)].filter(isValidTimeZone);
  const hoursFor = (zone: string) => zoneWorkingHours[zone] ?? { start: workingStart, end: workingEnd };
  if (zones.some((zone) => !isValidWorkingWindow(hoursFor(zone).start, hoursFor(zone).end))) return [];

  const origin = date.getTime();
  const range = Math.max(0, rangeHours) * 60 * MINUTE_MS;
  const step = Math.max(15, Math.round(stepMinutes)) * MINUTE_MS;
  // Suggest round local times (09:30, not 09:37) and keep the chosen time as one of the options.
  const localOrigin = origin + offsetMsAt(origin, sourceZone);
  const aligned = origin - (((localOrigin % step) + step) % step);
  const starts = new Set<number>([origin]);
  for (let time = aligned - Math.ceil(range / step) * step; time <= origin + range; time += step) if (time >= origin - range) starts.add(time);

  const plans = zones.map((zone) => ({ hours: hoursFor(zone), spans: offsetSpans(zone, origin - range, origin + range + durationMinutes * MINUTE_MS) }));
  return [...starts]
    .filter((time) => !notBefore || time >= notBefore.getTime())
    .map((time) => {
      const statuses = plans.map((plan) => availabilityFor(plan.spans, time, durationMinutes, plan.hours));
      const insideCount = statuses.filter((status) => status === "inside").length;
      const partialCount = statuses.filter((status) => status === "partial").length;
      return { time, insideCount, partialCount, outsideCount: statuses.length - insideCount - partialCount, score: insideCount * 3 + partialCount, distanceMinutes: Math.abs(time - origin) / MINUTE_MS };
    })
    .sort((a, b) => b.score - a.score || a.distanceMinutes - b.distanceMinutes || a.time - b.time)
    .slice(0, Math.max(1, limit))
    .map(({ time, ...ranking }) => {
      const candidate = new Date(time);
      const source = formatInZone(candidate, sourceZone, sourceZone)!;
      return {
        ...ranking,
        date: candidate,
        iso: candidate.toISOString(),
        source,
        sourceLabel: `${source.date} · ${source.time}`,
        rows: buildZoneComparisonRows({ date: candidate, sourceZone, targetZones: zones, durationMinutes, workingStart, workingEnd, zoneWorkingHours }),
      };
    });
}

/** Splits a long schedule into parts within the published limits. No line is dropped. */
export function splitBatchSchedule(input: string): BatchPart[] {
  const parts: BatchPart[] = [];
  let lines: string[] = [], firstLine = 1, rowCount = 0, size = 0;
  const all = input.split(/\r?\n/);
  const close = (lastLine: number) => {
    if (rowCount) parts.push({ text: lines.join("\n"), firstLine, lastLine, rowCount });
    lines = []; rowCount = 0; size = 0; firstLine = lastLine + 1;
  };
  all.forEach((line, index) => {
    const filled = line.trim() ? 1 : 0;
    if (rowCount + filled > MAX_BATCH_ROWS || (rowCount > 0 && size + line.length + 1 > MAX_BATCH_CHARS)) close(index);
    lines.push(line); rowCount += filled; size += line.length + 1;
  });
  close(all.length);
  return parts;
}

const BATCH_FORMAT_HINT = "Use: Label | YYYY-MM-DD HH:mm Area/City";

function splitBatchLine(raw: string) {
  // The label comes before the last pipe, or before a tab when pasted from a spreadsheet.
  const line = raw.trim();
  const match = line.match(/(\d{4}-\d{2}-\d{2})[T\s]\s*(\d{1,2}:\d{2})\s+([A-Za-z0-9_+\-/]+)(?:\s+(earlier|later))?$/i);
  if (!match) return null;
  const prefix = line.slice(0, match.index);
  const before = prefix.trimEnd();
  const label = !before ? "" : before.endsWith("|") ? before.slice(0, -1).trim() : prefix.slice(before.length).includes("\t") ? before : null;
  if (label === null) return null;
  return { label, dateValue: match[1], timeValue: match[2].padStart(5, "0"), sourceZone: match[3], choice: match[4]?.toLowerCase() as "earlier" | "later" | undefined };
}

export function parseBatchSchedule(input: string, targetZones: string[], firstLine = 1): BatchTimezoneRow[] {
  const zones = [...new Set(targetZones)].filter(isValidTimeZone);
  return input.split(/\r?\n/).map((raw, index) => ({ raw, line: index + firstLine })).filter((item) => item.raw.trim()).map(({ raw, line }) => {
    const parsed = splitBatchLine(raw);
    if (!parsed) {
      return { line, raw, label: "", dateValue: "", timeValue: "", sourceZone: "", ok: false, conversions: [], error: BATCH_FORMAT_HINT };
    }
    const { dateValue, timeValue, sourceZone, choice } = parsed;
    const base = { line, raw, label: parsed.label || `Row ${line}`, dateValue, timeValue, sourceZone };
    const resolution = resolveZonedDateTime(dateValue, timeValue, sourceZone, choice);
    if (!resolution.ok || resolution.status !== "valid") {
      const suggestion = isValidTimeZone(sourceZone) ? undefined : zoneForCity(sourceZone);
      const message = "message" in resolution ? resolution.message : "The source moment is incomplete.";
      return {
        ...base,
        ok: false,
        conversions: [],
        error: isValidTimeZone(sourceZone) ? message : `"${sourceZone}" is not a time zone this browser knows.${suggestion ? ` Did you mean ${suggestion}?` : " Use a name such as Europe/London."}`,
      };
    }
    const sourceDay = dayNumber(dateParts(resolution.date, sourceZone));
    const conversions = zones.map((zone) => {
      const { date, dateKey: day, time, time24, offset, dayDiff } = localDisplay(resolution.date, zone, sourceDay);
      return { zone, city: curatedZones.get(zone)?.city ?? cityFromZone(zone), date, dateKey: day, time, time24, offset, dayDiff };
    });
    return {
      ...base,
      ok: true,
      iso: resolution.date.toISOString(),
      ambiguous: resolution.ambiguous,
      ...(resolution.ambiguous && choice ? { dstChoice: choice } : {}),
      alternatives: resolution.alternatives,
      conversions,
    };
  });
}

export function buildTimezoneChecks({
  resolution,
  rows,
  targetZones,
  durationMinutes,
  workingStart,
  workingEnd,
  zoneWorkingHours = {},
  batchRows,
  now,
}: {
  resolution: ZonedDateTimeResolution;
  rows: ZoneComparisonRow[];
  targetZones: string[];
  durationMinutes: number;
  workingStart: string;
  workingEnd: string;
  zoneWorkingHours?: ZoneWorkingHours;
  batchRows: BatchTimezoneRow[];
  /** When given, source times more than an hour before it are flagged. */
  now?: Date;
}): TimezoneCheck[] {
  const checks: TimezoneCheck[] = [];
  if (!resolution.ok) {
    checks.push({ id: "source-invalid", level: "danger", title: "Check the date and time", message: "message" in resolution ? resolution.message : "The source moment is invalid." });
  } else if (resolution.status === "empty") {
    checks.push({ id: "source-empty", level: "info", title: "Add a date and time", message: "Choose a date, local time and city to create a comparison." });
  } else if (resolution.ambiguous) {
    checks.push({ id: "source-ambiguous", level: "warning", title: "This time happens twice", message: `The clocks go back, so this local time occurs ${resolution.alternatives.length} times. The selected one is ${resolution.date.toISOString()} (UTC). Check it is the one you mean.` });
  } else {
    checks.push({ id: "source-valid", level: "success", title: "Date and time are clear", message: `This local time is ${resolution.date.toISOString()} in UTC, using your browser's time-zone data.` });
  }

  if (now && resolution.ok && resolution.status === "valid" && now.getTime() - resolution.date.getTime() > 60 * MINUTE_MS) {
    checks.push({ id: "source-past", level: "info", title: "This time has already passed", message: "Choose a later date if you are planning something new." });
  }

  const uniqueZones = new Set(targetZones);
  if (!targetZones.length) checks.push({ id: "zones-empty", level: "danger", title: "No cities to compare", message: "Add at least one city." });
  if (uniqueZones.size !== targetZones.length) checks.push({ id: "zones-duplicate", level: "warning", title: "Duplicate cities", message: "Repeated cities are shown once in the comparison and exports." });
  if (targetZones.length > 10) checks.push({ id: "zones-many", level: "info", title: "Large comparison", message: "More than ten zones can make invitations and screenshots harder to scan." });

  const workStartMinutes = timeToMinutes(workingStart);
  const workEndMinutes = timeToMinutes(workingEnd);
  if (workStartMinutes === null || workEndMinutes === null || workStartMinutes === workEndMinutes) {
    checks.push({ id: "work-window", level: "danger", title: "Invalid working-hours window", message: "Choose two different valid times. An end earlier than the start means an overnight shift." });
  }
  const invalidZoneHours = targetZones.filter((zone) => zoneWorkingHours[zone] && !isValidWorkingWindow(zoneWorkingHours[zone].start, zoneWorkingHours[zone].end));
  if (invalidZoneHours.length) checks.push({ id: "zone-work-window", level: "danger", title: "Check the hours for one city", message: `${invalidZoneHours.map((zone) => curatedZones.get(zone)?.city ?? cityFromZone(zone)).join(", ")}: choose two different valid times.` });
  if (!isValidDuration(durationMinutes)) checks.push({ id: "duration-invalid", level: "danger", title: "Invalid duration", message: "Meeting duration must be a whole number from 1 to 1440 minutes." });
  else if (durationMinutes > 240) checks.push({ id: "duration-long", level: "warning", title: "Long meeting", message: "Meetings longer than four hours rarely fit normal working-hour windows across regions." });

  if (rows.length) {
    const inside = rows.filter((row) => row.availability === "inside").length;
    const outside = rows.filter((row) => row.availability === "outside").length;
    const dayDiffs = rows.map((row) => row.start.dayDiff);
    const daySpan = Math.max(...dayDiffs) - Math.min(...dayDiffs);
    if (inside === rows.length) checks.push({ id: "overlap-good", level: "success", title: "Everyone is within working hours", message: "The whole meeting falls inside the working hours you set for every city." });
    else if (inside === 0) checks.push({ id: "overlap-none", level: "warning", title: "No city is fully within working hours", message: "Try a suggested time in Find meeting times, or widen the working hours." });
    else checks.push({ id: "overlap-partial", level: "info", title: "Some cities are outside working hours", message: `${inside} of ${rows.length} cities are fully within working hours. ${outside} ${outside === 1 ? "is" : "are"} fully outside.` });
    if (daySpan > 1) checks.push({ id: "calendar-span", level: "warning", title: "Three different dates", message: "The same moment falls on more than two calendar dates across these cities." });
    else if (rows.some((row) => row.start.dayDiff !== 0)) checks.push({ id: "calendar-boundary", level: "info", title: "The date is not the same everywhere", message: "At least one city is on the day before or after. Include the local date in your invitation." });
    if (rows.some((row) => Math.abs(row.offsetDifferenceMinutes) >= 720)) checks.push({ id: "offset-wide", level: "info", title: "Cities are 12 or more hours apart", message: "One side is likely to be outside normal hours." });
  }

  const invalidBatch = batchRows.filter((row) => !row.ok).length;
  if (invalidBatch) checks.push({ id: "batch-invalid", level: "warning", title: "Batch rows need review", message: `${invalidBatch} batch row${invalidBatch === 1 ? "" : "s"} could not be converted and remain visible in the export.` });
  const ambiguousBatch = batchRows.filter((row) => row.ambiguous && !row.dstChoice).length;
  if (ambiguousBatch) checks.push({ id: "batch-ambiguous", level: "warning", title: "Repeated local times in batch", message: `${ambiguousBatch} ${ambiguousBatch === 1 ? "row uses" : "rows use"} the earlier of two possible times. Add the word earlier or later to the end of the row to confirm which you mean.` });
  return checks;
}

function csvCell(value: string | number | boolean) {
  const raw = String(value);
  const text = typeof value === "string" && /^[\s]*[=+@-]/.test(raw) ? "'" + raw : raw;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** Spreadsheets and scripts expect a keyboard hyphen, not a typographic minus sign. */
function plainOffset(offset: string) {
  return offset.replace("−", "-");
}

export function buildComparisonCsv(rows: ZoneComparisonRow[]): string {
  const header = ["zone", "city", "local_date", "start_time", "end_date", "end_time", "utc_offset", "end_utc_offset", "difference_from_source_minutes", "day_difference", "availability", "working_start", "working_end"];
  const body = rows.map((row) => [
    row.zone,
    row.city,
    row.start.dateKey,
    row.start.time24,
    row.end.dateKey,
    row.end.time24,
    plainOffset(row.start.offset),
    plainOffset(row.end.offset),
    row.offsetDifferenceMinutes,
    row.start.dayDiff,
    row.availability,
    row.workingStart,
    row.workingEnd,
  ]);
  return [header, ...body].map((row) => row.map(csvCell).join(",")).join("\n");
}

export function buildBatchCsv(rows: BatchTimezoneRow[]): string {
  const header = ["line", "label", "source_date", "source_time", "source_zone", "status", "utc_iso", "target_zone", "target_city", "target_date", "target_time", "target_offset", "day_difference", "other_possible_utc", "error"];
  const body: Array<Array<string | number | boolean>> = [];
  for (const row of rows) {
    if (!row.ok || !row.conversions.length) {
      body.push([row.line, row.label, row.dateValue, row.timeValue, row.sourceZone, "invalid", row.iso ?? "", "", "", "", "", "", "", "", row.error ?? ""]);
      continue;
    }
    const other = row.ambiguous ? (row.alternatives ?? []).filter((iso) => iso !== row.iso).join(" ") : "";
    for (const conversion of row.conversions) {
      body.push([row.line, row.label, row.dateValue, row.timeValue, row.sourceZone, row.ambiguous && !row.dstChoice ? "ambiguous" : "valid", row.iso ?? "", conversion.zone, conversion.city, conversion.dateKey, conversion.time24, plainOffset(conversion.offset), conversion.dayDiff, other, ""]);
    }
  }
  return [header, ...body].map((row) => row.map(csvCell).join(",")).join("\n");
}

/** Stable identifier: the same event updates in a calendar, and different events never replace each other. */
function eventId(text: string) {
  let a = 0x811c9dc5, b = 0x1b873593;
  for (const byte of utf8.encode(text)) {
    a = Math.imul(a ^ byte, 0x01000193);
    b = Math.imul(b ^ byte, 0x85ebca6b) ^ (b >>> 13);
  }
  return [a, b].map((part) => (part >>> 0).toString(16).padStart(8, "0")).join("");
}

const clockTime = (display: { time: string; time24: string }, clockFormat: ClockFormat) => clockFormat === "24" ? display.time24 : display.time;

export function buildIcsEvent({
  date,
  durationMinutes,
  title,
  rows,
  clockFormat = "12",
}: {
  date: Date;
  durationMinutes: number;
  title: string;
  rows: ZoneComparisonRow[];
  clockFormat?: ClockFormat;
}): string {
  if (!Number.isFinite(date.getTime()) || !isValidDuration(durationMinutes)) return "";
  const summary = title.trim() || "Cross-time-zone meeting";
  const stamp = (value: Date) => value.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const end = new Date(date.getTime() + durationMinutes * MINUTE_MS);
  const escape = (value: string) => value.replaceAll("\\", "\\\\").replaceAll(";", "\\;").replaceAll(",", "\\,").replace(/\r\n|\r|\n/g, "\\n");
  const description = rows.map((row) => `${row.city}: ${row.start.date} ${clockTime(row.start, clockFormat)} to ${row.end.dateKey === row.start.dateKey ? "" : `${row.end.date} `}${clockTime(row.end, clockFormat)} (${row.start.offset}${row.end.offset === row.start.offset ? "" : `, then ${row.end.offset}`})`).join("\n");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Darma//Timezone Converter//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${eventId(`${summary}|${date.getTime()}|${durationMinutes}`)}-timezone@darma.tools`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(date)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${escape(summary)}`,
    `DESCRIPTION:${escape(description)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].map((line) => {
    const chunks: string[] = [];
    let current = "", bytes = 0;
    for (const char of line) {
      const size = utf8.encode(char).length;
      if (bytes + size > 75) { chunks.push(current); current = " "; bytes = 1; }
      current += char; bytes += size;
    }
    return [...chunks, current].join("\r\n");
  }).join("\r\n") + "\r\n";
}

export function buildJavaScriptStarter(iso: string | null, zones: string[]): string {
  if (!iso || !Number.isFinite(new Date(iso).getTime())) return "";
  return `// Generated by Darma Timezone Converter Studio\nconst instant = new Date(${JSON.stringify(iso)});\nconst zones = ${JSON.stringify([...new Set(zones)], null, 2)};\n\nconst rows = zones.map((timeZone) => ({\n  timeZone,\n  value: new Intl.DateTimeFormat(\"en-US\", {\n    timeZone,\n    weekday: \"long\",\n    year: \"numeric\",\n    month: \"long\",\n    day: \"numeric\",\n    hour: \"2-digit\",\n    minute: \"2-digit\",\n    timeZoneName: \"short\",\n  }).format(instant),\n}));\n\nconsole.table(rows);\n`;
}

export function buildTimezoneAuditReport({
  dateValue,
  timeValue,
  sourceZone,
  resolution,
  durationMinutes,
  workingStart,
  workingEnd,
  zoneWorkingHours = {},
  targetZones,
  rows,
  candidateSlots,
  batchRows,
  checks,
  searchRangeHours = 5,
  searchStepMinutes = 30,
  batchPart = null,
}: {
  dateValue: string;
  timeValue: string;
  sourceZone: string;
  resolution: ZonedDateTimeResolution;
  durationMinutes: number;
  workingStart: string;
  workingEnd: string;
  zoneWorkingHours?: ZoneWorkingHours;
  targetZones: string[];
  rows: ZoneComparisonRow[];
  candidateSlots: CandidateSlot[];
  batchRows: BatchTimezoneRow[];
  checks: TimezoneCheck[];
  searchRangeHours?: number;
  searchStepMinutes?: number;
  batchPart?: TimezoneAuditReport["batchPart"];
}): TimezoneAuditReport {
  return {
    generatedAt: new Date().toISOString(),
    source: {
      date: dateValue,
      time: timeValue,
      zone: sourceZone,
      resolvedIso: resolution.ok && resolution.status === "valid" ? resolution.date.toISOString() : null,
      ambiguous: resolution.ok && resolution.status === "valid" ? resolution.ambiguous : false,
      alternatives: resolution.ok && resolution.status === "valid" ? resolution.alternatives : [],
    },
    planning: { durationMinutes, workingStart, workingEnd, zoneWorkingHours: Object.fromEntries(Object.entries(zoneWorkingHours).filter(([zone]) => targetZones.includes(zone))), targetZones: [...new Set(targetZones)], searchRangeHours, searchStepMinutes },
    comparison: rows,
    candidateSlots: candidateSlots.map((slot) => ({
      iso: slot.iso,
      sourceLabel: slot.sourceLabel,
      insideCount: slot.insideCount,
      partialCount: slot.partialCount,
      outsideCount: slot.outsideCount,
      score: slot.score,
      distanceMinutes: slot.distanceMinutes,
    })),
    batchPart,
    batch: batchRows,
    checks,
  };
}

export function buildMarkdownReport(report: TimezoneAuditReport, clockFormat: ClockFormat = "12"): string {
  const cell = (value: string) => value.replaceAll("\\", "\\\\").replaceAll("|", "\\|");
  const ownHours = Object.entries(report.planning.zoneWorkingHours);
  const lines = [
    "# Time Zone Conversion Report",
    "",
    `Generated: ${report.generatedAt}`,
    "",
    "## Source",
    `- Local time: ${report.source.date} ${report.source.time}`,
    `- Source zone: ${report.source.zone}`,
    `- UTC time: ${report.source.resolvedIso ?? "Invalid or incomplete"}`,
    `- Time occurs twice (clocks go back): ${report.source.ambiguous ? "Yes" : "No"}`,
    ...(report.source.ambiguous ? [`- Possible UTC times: ${report.source.alternatives.join(", ")}`] : []),
    "",
    "## Meeting plan",
    `- Duration: ${report.planning.durationMinutes} minutes`,
    `- Working hours: ${report.planning.workingStart} to ${report.planning.workingEnd}`,
    ...ownHours.map(([zone, hours]) => `- Working hours in ${zone}: ${hours.start} to ${hours.end}`),
    `- Candidate slots: ±${report.planning.searchRangeHours} hours, ${report.planning.searchStepMinutes}-minute interval`,
    "",
    "## Zone comparison",
    "| Zone | Start date | Start | End date | End | Start / end offset | Availability |",
    "|---|---|---:|---|---:|---|---|",
    ...report.comparison.map((row) => `| ${row.city} | ${row.start.dateKey} | ${clockTime(row.start, clockFormat)} | ${row.end.dateKey} | ${clockTime(row.end, clockFormat)} | ${row.start.offset} / ${row.end.offset} | ${row.availabilityLabel} |`),
    "",
    "## Schedule checks",
    ...report.checks.map((check) => `- **${check.level.toUpperCase()}: ${check.title}.** ${check.message}`),
  ];
  if (report.batch.length) {
const part = report.batchPart;
    lines.push(
      "",
      "## Batch summary",
      ...(part && part.parts > 1 ? [`- Part ${part.part} of ${part.parts} (lines ${part.firstLine} to ${part.lastLine})`] : []),
      `- Rows: ${report.batch.length}`,
      `- Valid: ${report.batch.filter((row) => row.ok).length}`,
      `- Invalid: ${report.batch.filter((row) => !row.ok).length}`,
      "",
      "| Line | Event | Source time | UTC or problem |",
      "|---:|---|---|---|",
      ...report.batch.map((row) => `| ${row.line} | ${cell(row.label || row.raw.trim())} | ${`${row.dateValue} ${row.timeValue} ${row.sourceZone}`.trim()} | ${cell(row.iso ?? row.error ?? "")}${row.ambiguous && !row.dstChoice ? " (time occurs twice, earlier used)" : ""} |`),
    );
  }
  return lines.join("\n");
}

/** Moves an example to its next useful date, so examples never plan a meeting in the past. */
export function nextPresetDate(preset: Pick<TimezonePreset, "dateValue" | "recurrence">, today: string): string {
  const key = (time: number) => new Date(time).toISOString().slice(0, 10);
  if (preset.recurrence) {
    const forYear = (year: number) => {
      if (preset.recurrence === "new-year") return `${year}-01-01`;
      if (preset.recurrence === "eu-autumn-change") {
        const last = new Date(Date.UTC(year, 9, 31));
        return key(last.getTime() - last.getUTCDay() * DAY_MS);
      }
      const first = new Date(Date.UTC(year, 10, 1));
      return key(first.getTime() + ((7 - first.getUTCDay()) % 7) * DAY_MS);
    };
    const year = Number(today.slice(0, 4));
    return forYear(year) >= today ? forYear(year) : forYear(year + 1);
  }
  let time = Date.parse(`${preset.dateValue}T00:00:00Z`);
  // 52 whole weeks keeps the weekday and the season.
  while (key(time) < today) time += 364 * DAY_MS;
  return key(time);
}

export function buildBatchExample(today: string): string {
  const day = (offset: number) => new Date(Date.parse(`${today}T00:00:00Z`) + offset * DAY_MS).toISOString().slice(0, 10);
  return [
    `Team call | ${day(7)} 09:00 America/New_York`,
    `Client review | ${day(8)} 16:00 Asia/Hebron`,
    `Release | ${day(21)} 14:00 UTC`,
  ].join("\n");
}
