import type {
  BusinessDayResult,
  DateAuditReport,
  DateBreakdown,
  DateCheck,
  DateDifference,
  DateMilestone,
  DateTimeDifference,
  HolidayParseResult,
  WeekendPreset,
} from "./types";

const MS_PER_SECOND = 1_000;
const MS_PER_MINUTE = 60 * MS_PER_SECOND;
const MS_PER_HOUR = 60 * MS_PER_MINUTE;
const MS_PER_DAY = 24 * MS_PER_HOUR;

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function daysInMonth(year: number, monthIndex: number): number {
  const date = new Date(0);
  date.setUTCFullYear(year, monthIndex + 1, 0);
  return date.getUTCDate();
}

function isValidDateParts(year: number, month: number, day: number): boolean {
  return year >= 1 && year <= 9999 && month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month - 1);
}

/** Date-only values represent civil dates at UTC midnight, not local instants. */
export function parseDateInput(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!isValidDateParts(year, month, day)) return null;
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return date;
}

export function parseDateTimeInput(value: string, offsetMinutes: number): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(value.trim());
  if (!match || !Number.isInteger(offsetMinutes) || offsetMinutes < -720 || offsetMinutes > 840) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6] ?? "0");
  if (!isValidDateParts(year, month, day) || hour > 23 || minute > 59 || second > 59) return null;
  const wall = new Date(0);
  wall.setUTCFullYear(year, month - 1, day);
  wall.setUTCHours(hour, minute, second, 0);
  const utc = wall.getTime() - offsetMinutes * MS_PER_MINUTE;
  const date = new Date(utc);
  return Number.isNaN(date.getTime()) ? null : date;
}

function utcDayNumber(date: Date): number {
  return Math.floor(date.getTime() / MS_PER_DAY);
}

export function daysBetween(from: Date, to: Date): number {
  return utcDayNumber(to) - utcDayNumber(from);
}

export function addMonthsClamped(date: Date, months: number): Date {
  const target = new Date(0);
  target.setUTCFullYear(date.getUTCFullYear(), date.getUTCMonth() + months, 1);
  target.setUTCDate(Math.min(date.getUTCDate(), daysInMonth(target.getUTCFullYear(), target.getUTCMonth())));
  return target;
}

function wholeMonthsBetween(start: Date, end: Date): number {
  let months = (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + (end.getUTCMonth() - start.getUTCMonth());
  if (months > 0 && addMonthsClamped(start, months) > end) months -= 1;
  return months;
}

export function calendarBreakdown(from: Date, to: Date): DateBreakdown {
  let start = from;
  let end = to;
  if (start > end) [start, end] = [end, start];
  const totalMonths = wholeMonthsBetween(start, end);
  const anchor = addMonthsClamped(start, totalMonths);
  const days = daysBetween(anchor, end);
  return {
    years: Math.floor(totalMonths / 12),
    months: totalMonths % 12,
    days,
  };
}

export function monthsBetween(from: Date, to: Date): number {
  let start = from;
  let end = to;
  let sign = 1;
  if (start > end) {
    [start, end] = [end, start];
    sign = -1;
  }
  return wholeMonthsBetween(start, end) * sign;
}

export function computeDifference(from: Date, to: Date): DateDifference {
  const signedDays = daysBetween(from, to);
  const magnitude = Math.abs(signedDays);
  return {
    breakdown: calendarBreakdown(from, to),
    isNegative: signedDays < 0,
    signedDays,
    totalDays: magnitude,
    inclusiveDays: magnitude + 1,
    totalWeeks: Math.floor(magnitude / 7),
    weeksRemainderDays: magnitude % 7,
    totalMonths: Math.abs(monthsBetween(from, to)),
  };
}

export function computeDateTimeDifference(from: Date, to: Date): DateTimeDifference {
  const signedMilliseconds = to.getTime() - from.getTime();
  const totalMilliseconds = Math.abs(signedMilliseconds);
  const totalSeconds = Math.floor(totalMilliseconds / MS_PER_SECOND);
  const totalMinutes = totalMilliseconds / MS_PER_MINUTE;
  const totalHours = totalMilliseconds / MS_PER_HOUR;
  const totalDays = totalMilliseconds / MS_PER_DAY;
  const wholeDays = Math.floor(totalDays);
  const hoursRemainder = Math.floor((totalMilliseconds % MS_PER_DAY) / MS_PER_HOUR);
  const minutesRemainder = Math.floor((totalMilliseconds % MS_PER_HOUR) / MS_PER_MINUTE);
  const secondsRemainder = Math.floor((totalMilliseconds % MS_PER_MINUTE) / MS_PER_SECOND);
  return {
    isNegative: signedMilliseconds < 0,
    signedMilliseconds,
    totalMilliseconds,
    totalSeconds,
    totalMinutes,
    totalHours,
    totalDays,
    wholeDays,
    hoursRemainder,
    minutesRemainder,
    secondsRemainder,
    fromUtcIso: from.toISOString(),
    toUtcIso: to.toISOString(),
  };
}

export function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

export function weekdayName(date: Date): string {
  return WEEKDAYS[date.getUTCDay()];
}

export function formatBreakdown(breakdown: DateBreakdown): string {
  const parts: string[] = [];
  if (breakdown.years) parts.push(`${breakdown.years} ${breakdown.years === 1 ? "year" : "years"}`);
  if (breakdown.months) parts.push(`${breakdown.months} ${breakdown.months === 1 ? "month" : "months"}`);
  if (breakdown.days || parts.length === 0) parts.push(`${breakdown.days} ${breakdown.days === 1 ? "day" : "days"}`);
  return parts.join(", ");
}

export function formatDateTimeBreakdown(result: DateTimeDifference): string {
  const parts: string[] = [];
  if (result.wholeDays) parts.push(`${result.wholeDays}d`);
  if (result.hoursRemainder || parts.length) parts.push(`${result.hoursRemainder}h`);
  if (result.minutesRemainder || parts.length) parts.push(`${result.minutesRemainder}m`);
  parts.push(`${result.secondsRemainder}s`);
  return parts.join(" ");
}

export function toDateInputValue(date: Date): string {
  const year = String(date.getUTCFullYear()).padStart(4, "0");
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Unambiguous everywhere, unlike 03/04/2026. */
export function formatReadableDate(date: Date): string {
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

export function parseHolidayInput(value: string): HolidayParseResult {
  const dates: string[] = [];
  const invalid: string[] = [];
  const duplicates: string[] = [];
  const seen = new Set<string>();
  for (const raw of value.split(/[\n,;]+/)) {
    const token = raw.trim();
    if (!token) continue;
    if (!parseDateInput(token)) {
      invalid.push(token);
      continue;
    }
    if (seen.has(token)) {
      duplicates.push(token);
      continue;
    }
    seen.add(token);
    dates.push(token);
  }
  dates.sort();
  return { dates, invalid, duplicates };
}

export function weekendDaysForPreset(preset: WeekendPreset, customDays: number[] = []): Set<number> {
  if (preset === "custom") return new Set(customDays.filter((day) => Number.isInteger(day) && day >= 0 && day <= 6));
  if (preset === "fri-sat") return new Set([5, 6]);
  if (preset === "sun-only") return new Set([0]);
  return new Set([0, 6]);
}

function dateFromDayNumber(dayNumber: number): Date {
  return new Date(dayNumber * MS_PER_DAY);
}

type WorkdayOptions = { inclusive: boolean; weekendPreset: WeekendPreset; holidays: string[]; customWeekendDays?: number[] };

export function computeBusinessDays(from: Date, to: Date, options: WorkdayOptions): BusinessDayResult {
  const startDay = Math.min(utcDayNumber(from), utcDayNumber(to));
  const endDay = Math.max(utcDayNumber(from), utcDayNumber(to));
  const lastDay = options.inclusive ? endDay : endDay - 1;
  const calendarDays = Math.max(0, lastDay - startDay + 1);
  const weekendSet = weekendDaysForPreset(options.weekendPreset, options.customWeekendDays);
  let weekendDays = Math.floor(calendarDays / 7) * weekendSet.size;
  const remainder = calendarDays % 7;
  for (let day = 0; day < remainder; day++) {
    if (weekendSet.has(dateFromDayNumber(startDay + day).getUTCDay())) weekendDays++;
  }
  let holidayDays = 0;
  for (const holiday of new Set(options.holidays)) {
    const date = parseDateInput(holiday);
    if (!date || weekendSet.has(date.getUTCDay())) continue;
    const day = utcDayNumber(date);
    if (day >= startDay && day <= lastDay) holidayDays++;
  }
  return {
    businessDays: calendarDays - weekendDays - holidayDays,
    weekendDays,
    holidayDays,
    calendarDays,
    consideredStart: toDateInputValue(dateFromDayNumber(startDay)),
    consideredEnd: calendarDays ? toDateInputValue(dateFromDayNumber(lastDay)) : "",
  };
}

/** The starting date is not counted; a workday shift lands on a working date. */
export function shiftDate(from: Date, amount: number, unit: "days" | "weeks" | "months" | "workdays", rules: Omit<WorkdayOptions, "inclusive">): Date | null {
  if (!Number.isSafeInteger(amount) || Math.abs(amount) > 3_660_000) return null;
  if (!amount) return new Date(from);
  const start = utcDayNumber(from);
  const min = utcDayNumber(parseDateInput("0001-01-01")!);
  const max = utcDayNumber(parseDateInput("9999-12-31")!);
  if (unit !== "workdays") {
    const result = unit === "months" ? addMonthsClamped(from, amount) : addDays(from, amount * (unit === "weeks" ? 7 : 1));
    const day = utcDayNumber(result);
    return Number.isFinite(day) && day >= min && day <= max ? result : null;
  }
  if (weekendDaysForPreset(rules.weekendPreset, rules.customWeekendDays).size === 7) return null;
  const direction = Math.sign(amount);
  const target = Math.abs(amount);
  const count = (distance: number) => computeBusinessDays(
    dateFromDayNumber(start + direction),
    dateFromDayNumber(start + direction * distance),
    { ...rules, inclusive: true },
  ).businessDays;
  let low = 1;
  let high = direction > 0 ? max - start : start - min;
  if (high < 1 || count(high) < target) return null;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (count(mid) >= target) high = mid;
    else low = mid + 1;
  }
  return dateFromDayNumber(start + direction * low);
}

export function buildMilestones(from: Date, to: Date): DateMilestone[] {
  const signed = daysBetween(from, to);
  const total = Math.abs(signed);
  const direction = signed < 0 ? -1 : 1;
  const candidates = [
    { id: "start", label: "Start", progress: 0 },
    { id: "quarter", label: "25%", progress: 0.25 },
    { id: "midpoint", label: "Midpoint", progress: 0.5 },
    { id: "three-quarter", label: "75%", progress: 0.75 },
    { id: "end", label: "End", progress: 1 },
  ];
  const seen = new Set<string>();
  const milestones: DateMilestone[] = [];
  for (const candidate of candidates) {
    const offsetDays = Math.round(total * candidate.progress) * direction;
    const date = addDays(from, offsetDays);
    const key = toDateInputValue(date);
    if (seen.has(key) && candidate.id !== "end") continue;
    if (candidate.id === "end" && seen.has(key)) {
      if (total === 0) continue;
      milestones.pop();
    }
    seen.add(key);
    milestones.push({
      id: candidate.id,
      label: candidate.label,
      date: key,
      weekday: weekdayName(date),
      offsetDays,
      progress: total ? Math.abs(offsetDays) / total : 0,
    });
  }
  return milestones;
}

export function formatUtcOffset(minutes: number): string {
  if (minutes === 0) return "UTC±00:00";
  const sign = minutes > 0 ? "+" : "−";
  const absolute = Math.abs(minutes);
  const hours = String(Math.floor(absolute / 60)).padStart(2, "0");
  const mins = String(absolute % 60).padStart(2, "0");
  return `UTC${sign}${hours}:${mins}`;
}

export function buildDateChecks(input: {
  mode: "calendar" | "datetime";
  fromValid: boolean;
  toValid: boolean;
  calendarResult: DateDifference | null;
  dateTimeResult: DateTimeDifference | null;
  inclusive: boolean;
  business: BusinessDayResult | null;
  holidayParse: HolidayParseResult;
  fromOffsetMinutes: number;
  toOffsetMinutes: number;
}): DateCheck[] {
  const checks: DateCheck[] = [];
  if (!input.fromValid || !input.toValid) {
    checks.push({ id: "invalid-input", level: "danger", title: "Invalid date input", message: "Enter complete, valid dates before using the result in a schedule or report." });
    return checks;
  }
  const spanDays = input.calendarResult?.totalDays ?? input.dateTimeResult?.totalDays ?? 0;
  if (spanDays === 0) checks.push({ id: "same-instant", level: "info", title: input.mode === "calendar" ? "Same date" : "Same moment", message: input.inclusive && input.mode === "calendar" ? "No time passes between them, but counting both dates treats this as one day." : "The start and end are identical, so no time passes between them." });
  if ((input.calendarResult?.isNegative ?? input.dateTimeResult?.isNegative) === true) checks.push({ id: "reversed", level: "warning", title: "The end is before the start", message: "Totals are still shown as positive numbers. Swap the dates if this was not intended." });
  if (spanDays > 36_525) checks.push({ id: "large-range", level: "warning", title: "Very large date range", message: "This is more than 100 years. Check that both years are right." });
  if (input.inclusive && input.mode === "calendar") checks.push({ id: "inclusive", level: "info", title: "Counting both dates", message: "The start and end dates are both included in the working-day total." });
  if (input.holidayParse.invalid.length) checks.push({ id: "invalid-holidays", level: "danger", title: "Invalid holiday dates", message: `Entries that are not valid YYYY-MM-DD dates and are not counted: ${input.holidayParse.invalid.length}.` });
  if (input.holidayParse.duplicates.length) checks.push({ id: "duplicate-holidays", level: "warning", title: "Duplicate holidays", message: `Repeated holiday dates that are counted once: ${input.holidayParse.duplicates.length}.` });
  if (input.business && input.business.calendarDays > 0 && input.business.businessDays === 0) checks.push({ id: "no-business-days", level: "warning", title: "No working days", message: "Every date in this range is a weekend day or a holiday." });
  if (input.mode === "datetime" && input.fromOffsetMinutes !== input.toOffsetMinutes) checks.push({ id: "offsets", level: "info", title: "Different UTC offsets", message: "Both times are converted to UTC before the elapsed time is worked out." });
  if (input.mode === "datetime") checks.push({ id: "dst", level: "info", title: "Fixed-offset calculation", message: "Each UTC offset is used exactly as chosen. Daylight-saving changes are not worked out for you." });
  if (!checks.some((check) => check.level === "danger" || check.level === "warning")) checks.unshift({ id: "ready", level: "success", title: "Calculation ready", message: "Both dates are valid." });
  return checks;
}

function csvCell(value: string | number): string {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function buildMilestonesCsv(milestones: DateMilestone[]): string {
  return [
    "label,date,weekday,offset_days,progress_percent",
    ...milestones.map((item) => [item.label, item.date, item.weekday, item.offsetDays, Math.round(item.progress * 10_000) / 100].map(csvCell).join(",")),
  ].join("\n");
}

const WEEKEND_LABELS: Record<Exclude<WeekendPreset, "custom">, string> = { "sat-sun": "Saturday, Sunday", "fri-sat": "Friday, Saturday", "sun-only": "Sunday" };

export function buildMarkdownReport(report: DateAuditReport): string {
  const result = report.mode === "calendar" ? report.calendarResult : report.dateTimeResult;
  const lines = [
    "# Date difference report",
    "",
    `Generated: ${report.generatedAt}`,
    `Type: ${report.mode === "calendar" ? "Dates only" : "Date and time"}`,
    `From: ${report.inputs.from}`,
    `To: ${report.inputs.to}`,
    "",
    "## Result",
  ];
  if (report.mode === "calendar" && report.calendarResult) {
    lines.push(`- Calendar breakdown: ${formatBreakdown(report.calendarResult.breakdown)}`);
    lines.push(`- Days between: ${report.calendarResult.totalDays}`);
    lines.push(`- Days counting both dates: ${report.calendarResult.inclusiveDays}`);
    lines.push(`- Whole months: ${report.calendarResult.totalMonths}`, `- Signed days: ${report.calendarResult.signedDays}`);
  } else if (report.dateTimeResult) {
    lines.push(`- Duration: ${formatDateTimeBreakdown(report.dateTimeResult)}`);
    lines.push(`- Total hours: ${Math.round(report.dateTimeResult.totalHours * 10_000) / 10_000}`, `- Signed milliseconds: ${report.dateTimeResult.signedMilliseconds}`);
    lines.push(`- From UTC: ${report.dateTimeResult.fromUtcIso}`);
    lines.push(`- To UTC: ${report.dateTimeResult.toUtcIso}`);
  } else {
    lines.push("- No valid result");
  }
  if (result && report.businessDays) {
    lines.push("", "## Working days");
    lines.push(`- Count both dates: ${report.inputs.inclusive ? "yes" : "no"}`, `- Weekend: ${report.inputs.weekendPreset === "custom" ? (report.inputs.customWeekendDays ?? []).map((day) => WEEKDAYS[day]).join(", ") || "None" : WEEKEND_LABELS[report.inputs.weekendPreset]}`, `- Holidays: ${report.inputs.holidays.join(", ") || "None"}`);
    lines.push(`- Working days: ${report.businessDays.businessDays}`);
    lines.push(`- Weekend days: ${report.businessDays.weekendDays}`);
    lines.push(`- Holidays removed: ${report.businessDays.holidayDays}`);
  }
  lines.push("", "## Notes");
  for (const check of report.checks) lines.push(`- **${check.title}:** ${check.message}`);
  return `${lines.join("\n")}\n`;
}

export function buildJavaScriptSnippet(): string {
  return `const MS_PER_DAY = 86_400_000;

function parseCivil(value) {
  if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(value)) throw new RangeError("Expected YYYY-MM-DD");
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  if (year < 1 || date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) throw new RangeError("Invalid date");
  return date;
}

export function calendarDaysBetween(fromYmd, toYmd) {
  return (parseCivil(toYmd) - parseCivil(fromYmd)) / MS_PER_DAY;
}

export function durationBetweenOffsets(fromLocal, fromOffsetMinutes, toLocal, toOffsetMinutes) {
  const toUtc = (value, offset) => {
    const match = /^(\\d{4}-\\d{2}-\\d{2})T(\\d{2}):(\\d{2})(?::(\\d{2}))?$/.exec(value);
    if (!match || !Number.isInteger(offset) || offset < -720 || offset > 840) throw new RangeError("Invalid date-time or offset");
    const date = parseCivil(match[1]);
    const hour = Number(match[2]), minute = Number(match[3]), second = Number(match[4] ?? "0");
    if (hour > 23 || minute > 59 || second > 59) throw new RangeError("Invalid time");
    date.setUTCHours(hour, minute, second, 0);
    return date.getTime() - offset * 60_000;
  };
  return toUtc(toLocal, toOffsetMinutes) - toUtc(fromLocal, fromOffsetMinutes);
}
`;

}

export function buildAuditReport(input: Omit<DateAuditReport, "generatedAt">): DateAuditReport {
  return { generatedAt: new Date().toISOString(), ...input };
}
