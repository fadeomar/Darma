import { describe, expect, it } from "vitest";
import { buildDatePresets } from "./presets";
import {
  buildAuditReport,
  buildDateChecks,
  buildJavaScriptSnippet,
  buildMilestones,
  buildMilestonesCsv,
  buildMarkdownReport,
  calendarBreakdown,
  computeBusinessDays,
  computeDateTimeDifference,
  computeDifference,
  daysBetween,
  formatBreakdown,
  formatDateTimeBreakdown,
  formatUtcOffset,
  monthsBetween,
  parseDateInput,
  parseDateTimeInput,
  parseHolidayInput,
  toDateInputValue,
  weekdayName,
  shiftDate,
} from "./dateMath";

describe("calendar parsing and math", () => {
  it("parses leap dates and rejects overflow dates", () => {
    expect(parseDateInput("2024-02-29")?.getUTCDate()).toBe(29);
    expect(parseDateInput("2023-02-29")).toBeNull();
    expect(parseDateInput("2023-13-01")).toBeNull();
    expect(parseDateInput("2023-2-1")).toBeNull();
  });

  it("counts signed days without DST drift", () => {
    expect(daysBetween(parseDateInput("2024-01-01")!, parseDateInput("2024-01-11")!)).toBe(10);
    expect(daysBetween(parseDateInput("2024-01-11")!, parseDateInput("2024-01-01")!)).toBe(-10);
  });

  it("handles leap years", () => {
    expect(daysBetween(parseDateInput("2024-02-28")!, parseDateInput("2024-03-01")!)).toBe(2);
    expect(daysBetween(parseDateInput("2023-02-28")!, parseDateInput("2023-03-01")!)).toBe(1);
  });

  it("computes clamped calendar breakdowns", () => {
    expect(calendarBreakdown(parseDateInput("2023-01-31")!, parseDateInput("2023-03-01")!)).toEqual({ years: 0, months: 1, days: 1 });
    expect(calendarBreakdown(parseDateInput("2020-01-15")!, parseDateInput("2022-04-20")!)).toEqual({ years: 2, months: 3, days: 5 });
  });

  it("counts whole months only", () => {
    expect(monthsBetween(parseDateInput("2024-01-15")!, parseDateInput("2024-04-14")!)).toBe(2);
    expect(monthsBetween(parseDateInput("2024-01-15")!, parseDateInput("2024-04-15")!)).toBe(3);
  });

  it("returns inclusive and elapsed totals", () => {
    const diff = computeDifference(parseDateInput("2024-01-01")!, parseDateInput("2024-01-15")!);
    expect(diff.totalDays).toBe(14);
    expect(diff.inclusiveDays).toBe(15);
    expect(diff.totalWeeks).toBe(2);
    expect(diff.isNegative).toBe(false);
  });

  it("preserves reversed direction while keeping magnitudes positive", () => {
    const diff = computeDifference(parseDateInput("2024-01-15")!, parseDateInput("2024-01-01")!);
    expect(diff.isNegative).toBe(true);
    expect(diff.signedDays).toBe(-14);
    expect(diff.totalDays).toBe(14);
  });
});

describe("date-time offsets", () => {
  it("parses wall-clock values using fixed UTC offsets", () => {
    const value = parseDateTimeInput("2026-07-13T09:00", 180);
    expect(value?.toISOString()).toBe("2026-07-13T06:00:00.000Z");
  });

  it("rejects invalid datetime values and offsets", () => {
    expect(parseDateTimeInput("2026-02-30T09:00", 0)).toBeNull();
    expect(parseDateTimeInput("2026-07-13T25:00", 0)).toBeNull();
    expect(parseDateTimeInput("2026-07-13T09:00", 900)).toBeNull();
  });

  it("calculates elapsed time across different offsets", () => {
    const from = parseDateTimeInput("2026-07-13T09:00", 180)!;
    const to = parseDateTimeInput("2026-07-13T09:00", -240)!;
    const result = computeDateTimeDifference(from, to);
    expect(result.totalHours).toBe(7);
    expect(formatDateTimeBreakdown(result)).toBe("7h 0m 0s");
  });
});

describe("business days and holidays", () => {
  it("counts Monday through Friday with a Saturday-Sunday weekend", () => {
    const result = computeBusinessDays(parseDateInput("2026-07-13")!, parseDateInput("2026-07-20")!, {
      inclusive: false,
      weekendPreset: "sat-sun",
      holidays: [],
    });
    expect(result.calendarDays).toBe(7);
    expect(result.businessDays).toBe(5);
    expect(result.weekendDays).toBe(2);
  });

  it("supports Friday-Saturday weekends and inclusive boundaries", () => {
    const result = computeBusinessDays(parseDateInput("2026-07-12")!, parseDateInput("2026-07-18")!, {
      inclusive: true,
      weekendPreset: "fri-sat",
      holidays: [],
    });
    expect(result.calendarDays).toBe(7);
    expect(result.businessDays).toBe(5);
  });

  it("excludes holidays only when they fall on working days", () => {
    const result = computeBusinessDays(parseDateInput("2026-07-13")!, parseDateInput("2026-07-17")!, {
      inclusive: true,
      weekendPreset: "sat-sun",
      holidays: ["2026-07-15"],
    });
    expect(result.businessDays).toBe(4);
    expect(result.holidayDays).toBe(1);
  });

  it("parses and deduplicates holiday input", () => {
    expect(parseHolidayInput("2026-07-15\n2026-07-15,invalid;2026-07-16")).toEqual({
      dates: ["2026-07-15", "2026-07-16"],
      invalid: ["invalid"],
      duplicates: ["2026-07-15"],
    });
  });
});

describe("milestones, checks, and exports", () => {
  it("builds unique quarter milestones", () => {
    const milestones = buildMilestones(parseDateInput("2026-07-01")!, parseDateInput("2026-07-09")!);
    expect(milestones.map((item) => item.date)).toEqual(["2026-07-01", "2026-07-03", "2026-07-05", "2026-07-07", "2026-07-09"]);
  });

  it("deduplicates milestones for very short ranges", () => {
    const milestones = buildMilestones(parseDateInput("2026-07-01")!, parseDateInput("2026-07-02")!);
    expect(new Set(milestones.map((item) => item.date)).size).toBe(milestones.length);
  });

  it("creates notes for reversed datetime offsets", () => {
    const from = parseDateTimeInput("2026-07-13T12:00", 180)!;
    const to = parseDateTimeInput("2026-07-13T08:00", 180)!;
    const dateTimeResult = computeDateTimeDifference(from, to);
    const checks = buildDateChecks({
      mode: "datetime",
      fromValid: true,
      toValid: true,
      calendarResult: null,
      dateTimeResult,
      inclusive: false,
      business: null,
      holidayParse: { dates: [], invalid: [], duplicates: [] },
      fromOffsetMinutes: 180,
      toOffsetMinutes: -240,
    });
    expect(checks.some((check) => check.id === "reversed")).toBe(true);
    expect(checks.some((check) => check.id === "offsets")).toBe(true);
    expect(checks.some((check) => check.id === "dst")).toBe(true);
  });

  it("formats labels and offsets", () => {
    expect(weekdayName(parseDateInput("2024-01-01")!)).toBe("Monday");
    expect(formatBreakdown({ years: 1, months: 0, days: 1 })).toBe("1 year, 1 day");
    expect(formatUtcOffset(210)).toBe("UTC+03:30");
    expect(formatUtcOffset(-240)).toBe("UTC−04:00");
  });

  it("round-trips date input values", () => {
    const value = "2025-06-20";
    expect(toDateInputValue(parseDateInput(value)!)).toBe(value);
  });

  it("generates CSV, Markdown, JSON-ready reports, and JavaScript", () => {
    const from = parseDateInput("2026-07-01")!;
    const to = parseDateInput("2026-07-09")!;
    const calendarResult = computeDifference(from, to);
    const milestones = buildMilestones(from, to);
    const businessDays = computeBusinessDays(from, to, { inclusive: false, weekendPreset: "sat-sun", holidays: [] });
    const checks = buildDateChecks({
      mode: "calendar",
      fromValid: true,
      toValid: true,
      calendarResult,
      dateTimeResult: null,
      inclusive: false,
      business: businessDays,
      holidayParse: { dates: [], invalid: [], duplicates: [] },
      fromOffsetMinutes: 0,
      toOffsetMinutes: 0,
    });
    const report = buildAuditReport({
      mode: "calendar",
      inputs: { from: "2026-07-01", to: "2026-07-09", inclusive: false, fromOffsetMinutes: 0, toOffsetMinutes: 0, weekendPreset: "sat-sun", holidays: [] },
      calendarResult,
      dateTimeResult: null,
      businessDays,
      milestones,
      checks,
    });
    expect(buildMilestonesCsv(milestones)).toContain("Midpoint");
    expect(buildMarkdownReport(report)).toContain("Date difference report");
    expect(JSON.stringify(report)).toContain("calendarResult");
    expect(buildJavaScriptSnippet()).toContain("calendarDaysBetween");
  });
});

describe("civil calendar edge cases and workday lookup", () => {
  const date = (value: string) => parseDateInput(value)!;
  const weekend = { weekendPreset: "sat-sun" as const, holidays: [] as string[] };
  it("handles early centuries without the JavaScript 1900 offset", () => {
    expect(parseDateInput("0001-01-01")?.toISOString()).toBe("0001-01-01T00:00:00.000Z");
    expect(parseDateInput("0004-02-29")).not.toBeNull();
    expect(parseDateInput("0001-02-29")).toBeNull();
    expect(daysBetween(date("0099-12-31"), date("0100-01-01"))).toBe(1);
    expect(parseDateTimeInput("0001-01-01T03:00:01", 180)?.toISOString()).toBe("0001-01-01T00:00:01.000Z");
  });
  it("models civil dates even on a skipped local day", () => {
    expect(toDateInputValue(date("2011-12-30"))).toBe("2011-12-30");
    expect(daysBetween(date("2011-12-29"), date("2011-12-31"))).toBe(2);
  });
  it("agrees with a day-by-day reference on varied ranges, holidays and custom weekends", () => {
    for (let i=0; i<100; i++) {
      const a=new Date(Date.UTC(2024,0,1+i)), b=new Date(a.getTime()+((i*37)%500)*86400000);
      const inclusive=i%2===0, customWeekendDays=[i%7,(i+2)%7], holidays=[toDateInputValue(a),toDateInputValue(b),toDateInputValue(a)];
      let weekendDays=0, holidayDays=0, businessDays=0;
      for (let t=a.getTime();inclusive?t<=b.getTime():t<b.getTime();t+=86400000) {
        const d=new Date(t);
        if(customWeekendDays.includes(d.getUTCDay())) weekendDays++;
        else if(holidays.includes(toDateInputValue(d))) holidayDays++;
        else businessDays++;
      }
      expect(computeBusinessDays(b,a,{inclusive,weekendPreset:"custom",customWeekendDays,holidays})).toMatchObject({weekendDays,holidayDays,businessDays,calendarDays:weekendDays+holidayDays+businessDays});
    }
  });
  it("counts the entire supported range without enumerating dates", () => {
    const result=computeBusinessDays(date("0001-01-01"),date("9999-12-31"),{...weekend,inclusive:true});
    expect(result.calendarDays).toBe(3652059);
    expect(result.businessDays+result.weekendDays).toBe(result.calendarDays);
  });
  it("distinguishes an empty exclusive range", () => {
    expect(computeBusinessDays(date("2026-07-01"),date("2026-07-01"),{...weekend,inclusive:false})).toMatchObject({calendarDays:0,businessDays:0,consideredEnd:""});
  });
  it("finds future and past workdays, including holiday and weekend skips", () => {
    const rules={...weekend,holidays:["2026-07-13"]};
    expect(toDateInputValue(shiftDate(date("2026-07-10"),1,"workdays",rules)!)).toBe("2026-07-14");
    expect(toDateInputValue(shiftDate(date("2026-07-14"),-1,"workdays",rules)!)).toBe("2026-07-10");
    expect(toDateInputValue(shiftDate(date("2026-07-10"),2,"weeks",rules)!)).toBe("2026-07-24");
    expect(toDateInputValue(shiftDate(date("2024-01-31"),1,"months",rules)!)).toBe("2024-02-29");
    expect(shiftDate(date("9999-12-31"),1,"days",rules)).toBeNull();
    expect(shiftDate(date("2026-07-10"),1,"workdays",{...rules,weekendPreset:"custom",customWeekendDays:[0,1,2,3,4,5,6]})).toBeNull();
    expect(shiftDate(date("2026-07-10"),0.1,"days",rules)).toBeNull();
  });
  it("keeps actual endpoints and actual milestone positions", () => {
    const result=buildMilestones(date("2026-07-01"),date("2026-07-02"));
    expect(result.map(m=>[m.id,m.progress])).toEqual([["start",0],["end",1]]);
    expect(buildMilestones(date("2026-07-01"),date("2026-07-01"))).toHaveLength(1);
  });
  it("executes the exported JavaScript helper with seconds and early years", async () => {
    const source=buildJavaScriptSnippet();
    const fn=new Function(source.replaceAll("export function","function")+"\nreturn {calendarDaysBetween,durationBetweenOffsets};")();
    expect(fn.calendarDaysBetween("0099-12-31","0100-01-01")).toBe(1);
    expect(fn.durationBetweenOffsets("2026-01-01T00:00:01",0,"2026-01-01T00:00:59",0)).toBe(58000);
    expect(()=>fn.calendarDaysBetween("2026-02-30","2026-03-02")).toThrow();
  });
});

describe("example scenarios", () => {
  it("offers 19 unique, valid examples, including during month end", () => {
    const examples=buildDatePresets(new Date(2026,0,31,12));
    expect(examples).toHaveLength(19);
    expect(new Set(examples.map(example=>example.id)).size).toBe(19);
    for (const example of examples) {
      if(example.mode==="calendar") {
        expect(parseDateInput(example.fromDate!)).not.toBeNull();
        expect(parseDateInput(example.toDate!)).not.toBeNull();
      } else {
        expect(parseDateTimeInput(example.fromDateTime!,example.fromOffset!)).not.toBeNull();
        expect(parseDateTimeInput(example.toDateTime!,example.toOffset!)).not.toBeNull();
      }
    }
    expect(examples.find(example=>example.id==="notice-period")?.toDate).toBe("2026-02-28");
    expect(computeDifference(parseDateInput(examples.find(example=>example.id==="trial-period")!.fromDate!)!,parseDateInput(examples.find(example=>example.id==="trial-period")!.toDate!)!).inclusiveDays).toBe(30);
  });
});
