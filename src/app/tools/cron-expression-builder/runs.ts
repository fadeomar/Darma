import type { CronParse, FieldParse } from "./cron";

const MINUTE = 60_000;
const HOUR = MINUTE * 60;
const DAY = HOUR * 24;
const MAX_DAYS = 366 * 8;
type ValidField = Extract<FieldParse, { ok: true }>;
type Schedule = Extract<CronParse, { ok: true }>;

function offsetAt(timestamp: number, formatter: Intl.DateTimeFormat) {
  const pieces = Object.fromEntries(formatter.formatToParts(timestamp)
    .filter((part) => part.type !== "literal")
    .map((part) => [part.type, Number(part.value)]));
  return Date.UTC(pieces.year, pieces.month - 1, pieces.day, pieces.hour, pieces.minute, pieces.second) - timestamp;
}

export function nextCronRuns(schedule: Schedule, from: Date, timeZone: string, count = 5): Date[] {
  const instant = from.getTime();
  if (!Number.isFinite(instant) || from.getUTCFullYear() < 1970 || from.getUTCFullYear() > 9990) {
    throw new RangeError("Enter a valid UTC start date between 1970 and 9990.");
  }
  if (!Number.isInteger(count) || count < 1 || count > 100) throw new RangeError("Ask for 1 to 100 runs.");
  const formatter = new Intl.DateTimeFormat("en-US-u-ca-gregory-nu-latn", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  });
  const [minutes, hours, monthDays, months, weekdays] = schedule.fields as ValidField[];
  const dayRequiresBoth = monthDays.source.startsWith("*") || weekdays.source.startsWith("*");
  const firstDay = Math.floor(instant / DAY) * DAY - DAY;
  const end = instant + MAX_DAYS * DAY;
  const result: number[] = [];
  const offsetCache = new Map<number, number>();

  function cachedOffset(timestamp: number) {
    const known = offsetCache.get(timestamp);
    if (known !== undefined) return known;
    const value = offsetAt(timestamp, formatter);
    offsetCache.set(timestamp, value);
    return value;
  }

  for (let midnight = firstDay; midnight < end + DAY; midnight += DAY) {
    // An offset is less than 24 hours in magnitude. Beyond this point no later
    // civil date can supply an earlier result, even across a midnight rollback.
    const cutoff = result.length === count ? result[count - 1] : end;
    if (midnight - DAY > cutoff) break;
    const date = new Date(midnight);
    if (!months.values.includes(date.getUTCMonth() + 1)) continue;
    const monthDayMatch = monthDays.values.includes(date.getUTCDate());
    const weekdayMatch = weekdays.values.includes(date.getUTCDay());
    if (!(dayRequiresBoth ? monthDayMatch && weekdayMatch : monthDayMatch || weekdayMatch)) continue;

    const offsets = new Set<number>();
    // Check offsets near the civil day, then verify each candidate against its actual offset.
    for (let probe = -24; probe <= 48; probe += 6) offsets.add(cachedOffset(midnight + probe * HOUR));
    const matches: number[] = [];
    for (const hour of hours.values) {
      for (const minute of minutes.values) {
        const wall = midnight + hour * HOUR + minute * MINUTE;
        for (const offset of offsets) {
          const candidate = wall - offset;
          if (candidate > instant && candidate <= cutoff && offsetAt(candidate, formatter) === offset) matches.push(candidate);
        }
      }
    }
    // Sorting the whole civil day keeps both halves of a repeated hour chronological.
    result.push(...matches);
    result.sort((a, b) => a - b);
    result.splice(count);
  }
  return result.map((timestamp) => new Date(timestamp));
}
