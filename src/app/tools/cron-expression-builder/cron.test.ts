import { expect, it } from "vitest";
import { describeCron, parseCron } from "./cron";
import { nextCronRuns } from "./runs";

function runs(expression: string, start: string, zone = "UTC", count = 3) {
  const schedule = parseCron(expression);
  if (!schedule.ok) throw new Error("Invalid test schedule");
  return nextCronRuns(schedule, new Date(start), zone, count).map((date) => date.toISOString());
}

it.each(["0 0 * *", "61 0 * * *", "0 0 * FOO *", "0 0 * * FRI-MON", "*/0 * * * *", "*/999999999999999999999 * * * *", "0 0 * * MON,,FRI"])("rejects %s", (input) => {
  expect(parseCron(input).ok).toBe(false);
});

it("parses names, steps, ranges and Sunday written as 7", () => {
  expect(runs("5-25/10 12 * JAN 7", "2026-01-01T00:00:00Z")).toEqual([
    "2026-01-04T12:05:00.000Z", "2026-01-04T12:15:00.000Z", "2026-01-04T12:25:00.000Z",
  ]);
});

it("uses OR when both day fields are restricted, AND when a wildcard step starts a day field", () => {
  expect(runs("0 0 13 * MON", "2026-01-10T00:00:00Z")).toEqual([
    "2026-01-12T00:00:00.000Z", "2026-01-13T00:00:00.000Z", "2026-01-19T00:00:00.000Z",
  ]);
  const stepped = parseCron("0 0 */2 * MON");
  if (!stepped.ok) throw new Error("Invalid test schedule");
  expect(describeCron(stepped.fields)).toContain("and Monday");
  expect(runs("0 0 */2 * MON", "2026-01-10T00:00:00Z", "UTC", 2)).toEqual([
    "2026-01-19T00:00:00.000Z", "2026-02-09T00:00:00.000Z",
  ]);
});

it("returns no run for an impossible date and handles leap days across 2100", () => {
  expect(runs("0 0 31 FEB *", "2026-01-01T00:00:00Z")).toEqual([]);
  expect(runs("0 0 29 FEB *", "2096-03-01T00:00:00Z", "UTC", 1)).toEqual(["2104-02-29T00:00:00.000Z"]);
});

it("skips nonexistent local times in New York and emits both instances of a fold in chronological order", () => {
  expect(runs("30 2 * * *", "2026-03-07T08:00:00Z", "America/New_York", 1)).toEqual([
    "2026-03-09T06:30:00.000Z",
  ]);
  expect(runs("0,30 1 * * *", "2026-11-01T04:59:59Z", "America/New_York", 4)).toEqual([
    "2026-11-01T05:00:00.000Z", "2026-11-01T05:30:00.000Z",
    "2026-11-01T06:00:00.000Z", "2026-11-01T06:30:00.000Z",
  ]);
});

it("honors a 45-minute timezone offset and excludes an occurrence equal to the anchor", () => {
  expect(runs("0 9 * * *", "2026-09-01T03:15:00Z", "Asia/Kathmandu", 1)).toEqual(["2026-09-02T03:15:00.000Z"]);
});
