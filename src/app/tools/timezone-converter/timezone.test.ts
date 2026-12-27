import { describe, expect, it } from "vitest";
import {
  buildBatchCsv,
  buildBatchExample,
  buildCandidateSlots,
  buildComparisonCsv,
  buildIcsEvent,
  buildJavaScriptStarter,
  buildMarkdownReport,
  buildTimezoneAuditReport,
  buildTimezoneChecks,
  buildZoneComparisonRows,
  currentZoneName,
  formatInZone,
  formatMinuteDifference,
  formatOffsetMinutes,
  getZoneOffsetMinutes,
  getTimezoneOptions,
  isValidWorkingWindow,
  isValidTimeZone,
  nextPresetDate,
  parseBatchSchedule,
  resolveZonedDateTime,
  splitBatchSchedule,
  zonedDateTimeToDate,
} from "./timezone";
import { TIMEZONE_PRESETS } from "./presets";
import { TIMEZONE_USE_CASES } from "./useCases";

describe("timezone helpers", () => {
  it("validates IANA zones", () => {
    expect(isValidTimeZone("Asia/Hebron")).toBe(true);
    expect(isValidTimeZone("Not/A_Zone")).toBe(false);
  });

  it("returns null for invalid input", () => {
    expect(formatInZone(new Date("invalid"), "UTC")).toBeNull();
    expect(zonedDateTimeToDate("bad", "12:00", "UTC")).toBeNull();
  });

  it("formats a fixed UTC moment in Tokyo", () => {
    const result = formatInZone(new Date("2026-06-21T00:30:00.000Z"), "Asia/Tokyo", "UTC");
    expect(result).not.toBeNull();
    expect(result!.time).toBe("09:30 AM");
    expect(result!.time24).toBe("09:30");
    expect(result!.offset).toBe("UTC+9");
    expect(result!.dayDiff).toBe(0);
  });

  it("detects a previous calendar day", () => {
    const result = formatInZone(new Date("2026-06-21T02:00:00.000Z"), "America/Los_Angeles", "UTC");
    expect(result!.dayDiff).toBe(-1);
  });

  it("converts wall time in New York to a moment", () => {
    const result = zonedDateTimeToDate("2026-01-15", "09:30", "America/New_York");
    expect(result?.toISOString()).toBe("2026-01-15T14:30:00.000Z");
  });

  it("rejects a nonexistent spring-forward wall time", () => {
    const result = resolveZonedDateTime("2026-03-29", "01:30", "Europe/London");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe("nonexistent");
  });

  it("flags an ambiguous fall-back wall time", () => {
    const result = resolveZonedDateTime("2026-10-25", "01:30", "Europe/London");
    expect(result.ok).toBe(true);
    if (result.ok && result.status === "valid") {
      expect(result.ambiguous).toBe(true);
      expect(result.alternatives).toHaveLength(2);
    }
  });

  it("calculates zone offsets and readable differences", () => {
    const date = new Date("2026-01-15T12:00:00.000Z");
    expect(getZoneOffsetMinutes(date, "Asia/Kolkata")).toBe(330);
    expect(formatOffsetMinutes(-480)).toBe("UTC−8");
    expect(formatMinuteDifference(330)).toBe("+5h 30m vs source");
    expect(formatMinuteDifference(0)).toBe("Same UTC offset");
  });

  it("builds meeting rows and working-hours status", () => {
    const rows = buildZoneComparisonRows({
      date: new Date("2026-07-15T13:00:00.000Z"),
      sourceZone: "America/New_York",
      targetZones: ["America/New_York", "Europe/London", "Asia/Tokyo"],
      durationMinutes: 30,
      workingStart: "08:00",
      workingEnd: "18:00",
    });
    expect(rows).toHaveLength(3);
    expect(rows[0].availability).toBe("inside");
    expect(rows.find((row) => row.zone === "Europe/London")?.availability).toBe("inside");
    expect(rows.find((row) => row.zone === "Asia/Tokyo")?.availability).toBe("outside");
  });

  it("marks a meeting that crosses the working-hours boundary as partial", () => {
    const rows = buildZoneComparisonRows({
      date: new Date("2026-01-15T16:30:00.000Z"),
      sourceZone: "UTC",
      targetZones: ["UTC"],
      durationMinutes: 90,
      workingStart: "09:00",
      workingEnd: "17:00",
    });
    expect(rows[0].availability).toBe("partial");
  });

  it("ranks nearby candidate slots by working-hours overlap", () => {
    const slots = buildCandidateSlots({
      date: new Date("2026-07-15T13:00:00.000Z"),
      sourceZone: "America/New_York",
      targetZones: ["America/New_York", "Europe/London", "Asia/Hebron"],
      durationMinutes: 30,
      workingStart: "08:00",
      workingEnd: "18:00",
      rangeHours: 2,
      limit: 4,
    });
    expect(slots).toHaveLength(4);
    expect(slots[0].score).toBeGreaterThanOrEqual(slots.at(-1)!.score);
    expect(slots[0].rows).toHaveLength(3);
  });

  it("parses a labeled batch schedule", () => {
    const rows = parseBatchSchedule(
      "Standup | 2026-01-15 09:30 America/New_York\nRelease | 2026-07-15 16:00 Asia/Hebron",
      ["UTC", "Europe/London"],
    );
    expect(rows).toHaveLength(2);
    expect(rows.every((row) => row.ok)).toBe(true);
    expect(rows[0].conversions).toHaveLength(2);
    expect(rows[0].iso).toBe("2026-01-15T14:30:00.000Z");
  });

  it("preserves invalid batch rows", () => {
    const rows = parseBatchSchedule("bad row", ["UTC"]);
    expect(rows[0].ok).toBe(false);
    expect(rows[0].error).toContain("Label");
  });

  it("builds production checks for missing overlap and bad batch rows", () => {
    const resolution = resolveZonedDateTime("2026-01-15", "12:00", "UTC");
    const rows = resolution.ok && resolution.status === "valid" ? buildZoneComparisonRows({
      date: resolution.date,
      sourceZone: "UTC",
      targetZones: ["America/Los_Angeles", "Asia/Tokyo"],
      durationMinutes: 60,
      workingStart: "09:00",
      workingEnd: "17:00",
    }) : [];
    const checks = buildTimezoneChecks({
      resolution,
      rows,
      targetZones: ["America/Los_Angeles", "Asia/Tokyo"],
      durationMinutes: 60,
      workingStart: "09:00",
      workingEnd: "17:00",
      batchRows: parseBatchSchedule("bad", ["UTC"]),
    });
    expect(checks.some((check) => check.id === "overlap-none")).toBe(true);
    expect(checks.some((check) => check.id === "batch-invalid")).toBe(true);
  });

  it("exports comparison and batch CSV", () => {
    const date = new Date("2026-01-15T14:30:00.000Z");
    const rows = buildZoneComparisonRows({
      date,
      sourceZone: "America/New_York",
      targetZones: ["UTC", "Europe/London"],
      durationMinutes: 30,
      workingStart: "08:00",
      workingEnd: "18:00",
    });
    expect(buildComparisonCsv(rows)).toContain("difference_from_source_minutes");
    expect(buildBatchCsv(parseBatchSchedule("Call | 2026-01-15 09:30 America/New_York", ["UTC"]))).toContain("Call");
  });

  it("generates an RFC-style calendar event", () => {
    const date = new Date("2026-01-15T14:30:00.000Z");
    const rows = buildZoneComparisonRows({ date, sourceZone: "UTC", targetZones: ["UTC"], durationMinutes: 30, workingStart: "08:00", workingEnd: "18:00" });
    const ics = buildIcsEvent({ date, durationMinutes: 30, title: "Team call", rows });
    expect(ics).toContain("BEGIN:VEVENT");
    expect(ics).toContain("DTSTART:20260115T143000Z");
    expect(ics).toContain("SUMMARY:Team call");
  });

  it("generates and executes a valid JavaScript starter", () => {
    const code = buildJavaScriptStarter("2026-01-15T14:30:00.000Z", ["UTC", "Asia/Hebron"]);
    expect(code).toContain("Intl.DateTimeFormat");
    expect(code).toContain("Asia/Hebron");
    const run = new Function("console", code);
    expect(() => run({ table: () => undefined })).not.toThrow();
  });

  it("builds JSON and Markdown audit reports", () => {
    const resolution = resolveZonedDateTime("2026-01-15", "09:30", "America/New_York");
    expect(resolution.ok && resolution.status === "valid").toBe(true);
    if (!resolution.ok || resolution.status !== "valid") return;
    const rows = buildZoneComparisonRows({ date: resolution.date, sourceZone: "America/New_York", targetZones: ["UTC"], durationMinutes: 30, workingStart: "08:00", workingEnd: "18:00" });
    const slots = buildCandidateSlots({ date: resolution.date, sourceZone: "America/New_York", targetZones: ["UTC"], durationMinutes: 30, workingStart: "08:00", workingEnd: "18:00", limit: 2 });
    const checks = buildTimezoneChecks({ resolution, rows, targetZones: ["UTC"], durationMinutes: 30, workingStart: "08:00", workingEnd: "18:00", batchRows: [] });
    const report = buildTimezoneAuditReport({
      dateValue: "2026-01-15",
      timeValue: "09:30",
      sourceZone: "America/New_York",
      resolution,
      durationMinutes: 30,
      workingStart: "08:00",
      workingEnd: "18:00",
      targetZones: ["UTC"],
      rows,
      candidateSlots: slots,
      batchRows: [],
      checks,
    });
    expect(report.source.resolvedIso).toBe("2026-01-15T14:30:00.000Z");
    expect(buildMarkdownReport(report)).toContain("# Time Zone Conversion Report");
  });
});

describe("planning studio upgrade", () => {
  it("chooses the earlier and later occurrences explicitly in London", () => {
    const early = resolveZonedDateTime("2026-10-25", "01:30", "Europe/London", "earlier");
    const late = resolveZonedDateTime("2026-10-25", "01:30", "Europe/London", "later");
    expect(early.ok && early.status === "valid" && early.date.toISOString()).toBe("2026-10-25T00:30:00.000Z");
    expect(late.ok && late.status === "valid" && late.date.toISOString()).toBe("2026-10-25T01:30:00.000Z");
  });

  it("handles New York repeated and missing times", () => {
    const early = resolveZonedDateTime("2026-11-01", "01:30", "America/New_York");
    const late = resolveZonedDateTime("2026-11-01", "01:30", "America/New_York", "later");
    expect(early.ok && early.status === "valid" && early.date.toISOString()).toBe("2026-11-01T05:30:00.000Z");
    expect(late.ok && late.status === "valid" && late.date.toISOString()).toBe("2026-11-01T06:30:00.000Z");
    expect(resolveZonedDateTime("2026-03-08", "02:30", "America/New_York").status).toBe("nonexistent");
  });

  it("handles a half-hour DST fold in Lord Howe", () => {
    const result = resolveZonedDateTime("2026-04-05", "01:45", "Australia/Lord_Howe");
    expect(result.ok && result.status === "valid" && result.alternatives).toEqual(["2026-04-04T14:45:00.000Z", "2026-04-04T15:15:00.000Z"]);
  });

  it("supports fractional offsets and the Samoa skipped date", () => {
    const result = resolveZonedDateTime("2026-07-01", "10:00", "Asia/Kathmandu");
    expect(result.ok && result.status === "valid" && result.date.toISOString()).toBe("2026-07-01T04:15:00.000Z");
    expect(resolveZonedDateTime("2011-12-30", "12:00", "Pacific/Apia").status).toBe("nonexistent");
  });

  it("includes runtime zones, browser zone and curated zones without duplicates", () => {
    const zones = getTimezoneOptions("Asia/Gaza");
    expect(zones.map((zone) => zone.zone)).toContain("Asia/Gaza");
    expect(zones.map((zone) => zone.zone)).toContain("UTC");
    expect(new Set(zones.map((zone) => zone.zone)).size).toBe(zones.length);
    expect(zones.every((zone) => isValidTimeZone(zone.zone))).toBe(true);
  });

  it("supports an overnight working window", () => {
    expect(isValidWorkingWindow("22:00", "06:00")).toBe(true);
    expect(isValidWorkingWindow("08:00", "08:00")).toBe(false);
    const [row] = buildZoneComparisonRows({ date: new Date("2026-01-15T23:00:00Z"), sourceZone: "UTC", targetZones: ["UTC"], durationMinutes: 120, workingStart: "22:00", workingEnd: "06:00" });
    expect(row.availability).toBe("inside");
    expect(row.end.dateKey).toBe("2026-01-16");
    expect(buildComparisonCsv([row])).toContain("end_date");
    expect(buildComparisonCsv([row])).toContain("2026-01-16");
  });

  it("counts a meeting crossing midnight as partial if only part overlaps", () => {
    const [row] = buildZoneComparisonRows({ date: new Date("2026-01-15T23:00:00Z"), sourceZone: "UTC", targetZones: ["UTC"], durationMinutes: 120, workingStart: "21:00", workingEnd: "23:30" });
    expect(row.availability).toBe("partial");
  });

  it("uses elapsed minutes across a daylight-saving fold", () => {
    const [row] = buildZoneComparisonRows({ date: new Date("2026-10-25T00:45:00Z"), sourceZone: "UTC", targetZones: ["Europe/London"], durationMinutes: 60, workingStart: "01:30", workingEnd: "02:00" });
    expect(row.availability).toBe("partial");
    expect(row.start.offset).not.toBe(row.end.offset);
  });

  it("does not produce fake meeting rows or slots for invalid durations", () => {
    const params = { date: new Date("2026-01-15T23:00:00Z"), sourceZone: "UTC", targetZones: ["UTC"], durationMinutes: 0, workingStart: "08:00", workingEnd: "18:00" };
    expect(buildZoneComparisonRows(params)).toEqual([]);
    expect(buildCandidateSlots(params)).toEqual([]);
    expect(buildCandidateSlots({ ...params, durationMinutes: 60, workingEnd: "08:00" })).toEqual([]);
  });

  it("keeps every batch target and repeated-time alternative", () => {
    const rows = parseBatchSchedule("Fold | 2026-10-25 01:30 Europe/London", ["UTC","Asia/Hebron","Europe/London","Asia/Tokyo","Asia/Kolkata","Asia/Gaza"]);
    expect(rows[0].conversions).toHaveLength(6);
    expect(rows[0].alternatives).toHaveLength(2);
    expect(rows[0].iso).toBe("2026-10-25T00:30:00.000Z");
  });

  it("neutralizes spreadsheet formulas in user-entered labels", () => {
    const output = buildBatchCsv(parseBatchSchedule("=1+1 | 2026-01-15 12:00 UTC", ["UTC"]));
    expect(output).toContain("'=1+1");
  });

  it("escapes calendar title line breaks and folds long UTF-8 lines", () => {
    const ics = buildIcsEvent({ date: new Date("2026-01-15T23:00:00Z"), durationMinutes: 60, rows: [], title: "Team\r\nBEGIN:VEVENT " + "مرحبا".repeat(35) });
    expect(ics.split("\r\n").filter((line) => line === "BEGIN:VEVENT")).toHaveLength(1);
    expect(ics).toContain("Team\\nBEGIN:VEVENT");
    expect(ics.split("\r\n").every((line) => new TextEncoder().encode(line).length <= 75)).toBe(true);
    expect(ics.endsWith("\r\n")).toBe(true);
  });

  it("does not substitute an epoch date for invalid JavaScript or calendar exports", () => {
    expect(buildJavaScriptStarter(null, ["UTC"])).toBe("");
    expect(buildIcsEvent({ date: new Date("invalid"), durationMinutes: 60, rows: [], title: "Invalid" })).toBe("");
  });
});

const plan = { workingStart: "08:00", workingEnd: "18:00", durationMinutes: 60, sourceZone: "UTC" };
const resolved = (date: string, time: string, zone: string, choice?: "earlier" | "later") => {
  const result = resolveZonedDateTime(date, time, zone, choice);
  return result.ok && result.status === "valid" ? result.date.toISOString().slice(0, 16) : result.status;
};

describe("time zone accuracy", () => {
  it.each([
    ["UTC", "2026-07-15T12:00", "2026-01-15T12:00"],
    ["Asia/Gaza", "2026-07-15T09:00", "2026-01-15T10:00"],
    ["Asia/Hebron", "2026-07-15T09:00", "2026-01-15T10:00"],
    ["Europe/London", "2026-07-15T11:00", "2026-01-15T12:00"],
    ["America/New_York", "2026-07-15T16:00", "2026-01-15T17:00"],
    ["Asia/Tokyo", "2026-07-15T03:00", "2026-01-15T03:00"],
    ["Asia/Kolkata", "2026-07-15T06:30", "2026-01-15T06:30"],
    ["Asia/Kathmandu", "2026-07-15T06:15", "2026-01-15T06:15"],
    ["Australia/Lord_Howe", "2026-07-15T01:30", "2026-01-15T01:00"],
    ["Pacific/Auckland", "2026-07-15T00:00", "2026-01-14T23:00"],
    ["Pacific/Apia", "2026-07-14T23:00", "2026-01-14T23:00"],
    ["Pacific/Chatham", "2026-07-14T23:15", "2026-01-14T22:15"],
  ])("converts noon in %s in July and January", (zone, july, january) => {
    expect(resolved("2026-07-15", "12:00", zone)).toBe(july);
    expect(resolved("2026-01-15", "12:00", zone)).toBe(january);
  });

  it("handles month, year and leap-day boundaries", () => {
    expect(formatInZone(new Date("2026-12-31T20:00:00Z"), "Asia/Tokyo", "UTC")).toMatchObject({ dateKey: "2027-01-01", dayDiff: 1, date: "Fri, Jan 1, 2027" });
    expect(formatInZone(new Date("2027-01-01T02:00:00Z"), "America/New_York", "UTC")).toMatchObject({ dateKey: "2026-12-31", dayDiff: -1 });
    expect(formatInZone(new Date("2028-02-28T20:00:00Z"), "Asia/Tokyo", "UTC")?.dateKey).toBe("2028-02-29");
    expect(resolved("2028-02-29", "12:00", "UTC")).toBe("2028-02-29T12:00");
    expect(resolved("2027-02-29", "12:00", "UTC")).toBe("invalid");
    expect(resolved("2026-04-31", "12:00", "UTC")).toBe("invalid");
    expect(resolved("2026-04-30", "24:00", "UTC")).toBe("invalid");
  });

  it("spans two dates across the International Date Line", () => {
    const rows = buildZoneComparisonRows({ ...plan, date: new Date("2026-07-15T10:30:00Z"), targetZones: ["Pacific/Kiritimati", "Pacific/Pago_Pago"] });
    expect(rows.map((row) => row.start.dateKey)).toEqual(["2026-07-16", "2026-07-14"]);
  });

  it("finds the half-hour gap in Lord Howe", () => {
    expect(resolved("2026-10-04", "02:15", "Australia/Lord_Howe")).toBe("nonexistent");
    expect(resolved("2026-10-04", "02:30", "Australia/Lord_Howe")).toBe("2026-10-03T15:30");
  });

  it("matches the browser's own formatting at noon and midnight", () => {
    for (const iso of ["2026-01-15T00:00:00Z", "2026-07-15T12:00:00Z", "2026-03-29T01:00:00Z"]) {
      for (const zone of ["UTC", "Asia/Gaza", "Asia/Kathmandu", "America/New_York"]) {
        const date = new Date(iso), shown = formatInZone(date, zone)!;
        expect(shown.date).toBe(date.toLocaleDateString("en-US", { timeZone: zone, weekday: "short", month: "short", day: "numeric", year: "numeric" }));
        expect(shown.time).toBe(date.toLocaleTimeString("en-US", { timeZone: zone, hour: "2-digit", minute: "2-digit", hour12: true }).replace("\u202f", " "));
      }
    }
  });
});

describe("working hours", () => {
  it("agrees with a minute-by-minute count around clock changes", () => {
    const cases = [
      ["Europe/London", "2026-10-24T22:10:00Z", 480, "00:30", "02:15"],
      ["America/New_York", "2026-03-08T05:20:00Z", 300, "01:45", "04:00"],
      ["Australia/Lord_Howe", "2026-04-04T12:05:00Z", 600, "22:00", "01:50"],
      ["Europe/London", "2026-10-24T12:00:00Z", 1440, "09:00", "17:00"],
    ] as const;
    for (const [zone, iso, minutes, start, end] of cases) {
      const clock = new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
      let inside = 0;
      for (let minute = 0; minute < minutes; minute++) {
        const local = clock.format(new Date(Date.parse(iso) + minute * 60_000));
        if (end > start ? local >= start && local < end : local >= start || local < end) inside++;
      }
      const [row] = buildZoneComparisonRows({ ...plan, date: new Date(iso), targetZones: [zone], durationMinutes: minutes, workingStart: start, workingEnd: end });
      expect(row.availability).toBe(inside === minutes ? "inside" : inside ? "partial" : "outside");
    }
  });

  it("uses a city's own hours in the comparison, suggestions and exports", () => {
    const input = { ...plan, date: new Date("2026-07-15T19:00:00Z"), targetZones: ["UTC", "Europe/London"], zoneWorkingHours: { UTC: { start: "18:00", end: "02:00" } } };
    const rows = buildZoneComparisonRows(input);
    expect(rows.map((row) => row.availability)).toEqual(["inside", "outside"]);
    expect(buildComparisonCsv(rows).split("\n")[1]).toMatch(/inside,18:00,02:00$/);
    expect(buildCandidateSlots({ ...input, rangeHours: 12 })[0].insideCount).toBe(1);
    expect(buildCandidateSlots({ ...input, zoneWorkingHours: { UTC: { start: "09:00", end: "09:00" } } })).toEqual([]);
  });

  it("suggests round local times, keeps the chosen time and leaves out the past", () => {
    const date = new Date("2026-07-15T03:07:00Z");
    const all = buildCandidateSlots({ ...plan, date, targetZones: ["Asia/Kathmandu"], sourceZone: "Asia/Kathmandu", limit: 100 });
    expect(all.filter((slot) => slot.source.time24.endsWith(":00") || slot.source.time24.endsWith(":30"))).toHaveLength(all.length - 1);
    expect(all.some((slot) => slot.iso === date.toISOString())).toBe(true);
    expect(buildCandidateSlots({ ...plan, date, targetZones: ["UTC"], notBefore: date, limit: 100 }).every((slot) => slot.date >= date)).toBe(true);
  });

  it("stays fast at the published limits on a clock-change day", () => {
    const targetZones = getTimezoneOptions().filter((zone) => zone.zone.startsWith("Europe/")).slice(0, 32).map((zone) => zone.zone);
    const started = performance.now();
    buildCandidateSlots({ ...plan, date: new Date("2026-10-25T00:00:00Z"), targetZones, durationMinutes: 1440, rangeHours: 24, stepMinutes: 15 });
    // Counting minutes one by one took far longer than this. The allowance is generous for slow machines.
    expect(performance.now() - started).toBeLessThan(3000);
  });
});

describe("batch schedules", () => {
  it("reads spreadsheet columns, single-digit hours and labels with pipes", () => {
    const rows = parseBatchSchedule("Call\t2026-07-15 9:00\tUTC\nA | B | 2026-07-15T09:00 UTC\n2026-07-15 09:00 UTC\nnot a label 2026-07-15 09:00 UTC", ["UTC"]);
    expect(rows.map((row) => [row.label, row.ok])).toEqual([["Call", true], ["A | B", true], ["Row 3", true], ["", false]]);
  });

  it("lets a row choose which repeated time it means", () => {
    const [row] = parseBatchSchedule("Call | 2026-10-25 01:30 Europe/London later", ["UTC"]);
    expect(row).toMatchObject({ iso: "2026-10-25T01:30:00.000Z", dstChoice: "later", ambiguous: true });
    expect(buildBatchCsv([row]).split("\n")[1]).toContain(",valid,2026-10-25T01:30:00.000Z,");
  });

  it("suggests the full name when a row uses a plain city", () => {
    expect(parseBatchSchedule("Call | 2026-07-15 09:00 London", ["UTC"])[0].error).toContain("Did you mean Europe/London?");
    expect(parseBatchSchedule("Call | 2026-07-15 09:00 Nowhere/Else", ["UTC"])[0].error).toContain("Nowhere/Else");
  });

  it("splits long schedules without losing or renumbering a line", () => {
    const lines = Array.from({ length: 1203 }, (_, index) => index % 100 === 7 ? "" : `Row ${index + 1} | 2026-07-15 09:00 UTC`);
    const parts = splitBatchSchedule(lines.join("\n"));
    expect(parts.every((part) => part.rowCount <= 500)).toBe(true);
    const rows = parts.flatMap((part) => parseBatchSchedule(part.text, ["UTC"], part.firstLine));
    expect(rows).toHaveLength(lines.filter(Boolean).length);
    expect(rows.every((row) => row.label === `Row ${row.line}`)).toBe(true);
    expect(splitBatchSchedule(`${"x".repeat(150_000)}\n${"y".repeat(150_000)}`)).toHaveLength(2);
    expect(splitBatchSchedule("")).toEqual([]);
  });

  it("does not stall on a long run of spaces", () => {
    const started = performance.now();
    expect(parseBatchSchedule(`a${" ".repeat(150_000)}b`, ["UTC"])[0].ok).toBe(false);
    expect(performance.now() - started).toBeLessThan(1000);
  });

  it("writes sortable dates, 24-hour times and keyboard hyphens to CSV", () => {
    const csv = buildBatchCsv(parseBatchSchedule("Fold | 2026-10-25 01:30 Europe/London", ["America/New_York"]));
    expect(csv.split("\n")[1]).toBe("1,Fold,2026-10-25,01:30,Europe/London,ambiguous,2026-10-25T00:30:00.000Z,America/New_York,New York,2026-10-24,20:30,UTC-4,-1,2026-10-25T01:30:00.000Z,");
  });
});

describe("names, examples and calendar files", () => {
  it("shows one current name for renamed zones and finds them by the old one", () => {
    const zones = getTimezoneOptions("Asia/Calcutta");
    expect(currentZoneName("Asia/Calcutta")).toBe("Asia/Kolkata");
    expect(zones.some((zone) => ["Asia/Calcutta", "Asia/Katmandu", "Europe/Kiev"].includes(zone.zone))).toBe(false);
    expect(zones.filter((zone) => zone.zone === "Asia/Kolkata")).toHaveLength(1);
    expect(zones.find((zone) => zone.zone === "Asia/Kathmandu")?.keywords).toBe("Asia/Katmandu");
  });

  it("gives different events different calendar identifiers and keeps them stable", () => {
    const event = { date: new Date("2026-07-15T09:00:00Z"), durationMinutes: 30, rows: [] };
    const uid = (title: string) => buildIcsEvent({ ...event, title }).match(/UID:(.*)/)![1];
    expect(uid("One")).toBe(uid("One"));
    expect(uid("One")).not.toBe(uid("Two"));
  });

  it("never loads an example in the past", () => {
    for (const today of ["2026-12-27", "2027-10-31", "2027-11-08", "2031-01-02"]) {
      for (const preset of TIMEZONE_PRESETS) {
        const date = nextPresetDate(preset, today);
        expect(date >= today).toBe(true);
        const result = resolveZonedDateTime(date, preset.timeValue, preset.sourceZone);
        expect(result.ok && result.status === "valid" && result.ambiguous).toBe(Boolean(preset.recurrence?.endsWith("change")));
      }
      expect(parseBatchSchedule(buildBatchExample(today), ["UTC"]).every((row) => row.ok && row.iso!.slice(0, 10) > today)).toBe(true);
    }
  });

  it("keeps all 18 examples and points every task card at a real one", () => {
    expect(TIMEZONE_PRESETS).toHaveLength(18);
    for (const useCase of TIMEZONE_USE_CASES) if (useCase.presetId) expect(TIMEZONE_PRESETS.some((preset) => preset.id === useCase.presetId)).toBe(true);
  });
});
