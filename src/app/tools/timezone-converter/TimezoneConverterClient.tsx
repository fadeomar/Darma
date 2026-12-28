"use client";

import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowRightLeft,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Clock,
  Code2,
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  Globe2,
  Layers,
  ListChecks,
  Moon,
  PackageCheck,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sun,
  Undo2,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { cn } from "@/lib/cn";
import { BatchPanel, dayShiftLabel } from "./BatchPanel";
import { CopyAction, Field, FieldError, Panel, PickerField, downloadBlob } from "./fields";
import { TIMEZONE_PRESETS } from "./presets";
import { TimezoneSelect, toSelectOption } from "./TimezoneSelect";
import {
  DEFAULT_TARGET_ZONES,
  MAX_DURATION_MINUTES,
  MAX_TARGET_ZONES,
  TIMEZONE_OPTIONS,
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
  getTimezoneOptions,
  isValidDuration,
  isValidWorkingWindow,
  nextPresetDate,
  parseBatchSchedule,
  resolveZonedDateTime,
  splitBatchSchedule,
} from "./timezone";
import type { AvailabilityStatus, ClockFormat, TimezoneCheck, TimezoneCheckLevel, TimezoneTab, ZoneComparisonRow, ZoneDisplay, ZoneWorkingHours } from "./types";
import { TIMEZONE_USE_CASES, type TimezoneUseCase } from "./useCases";

type Plan = {
  dateValue: string;
  timeValue: string;
  sourceZone: string;
  /** Which occurrence is meant when the clocks go back and a local time happens twice. */
  dstChoice: "earlier" | "later" | null;
  targetZones: string[];
  durationMinutes: number;
  workingStart: string;
  workingEnd: string;
  zoneWorkingHours: ZoneWorkingHours;
  meetingTitle: string;
  rangeHours: number;
  stepMinutes: number;
  batchInput: string;
};

const HOUR_MS = 3_600_000;
const DURATION_CHOICES = [15, 30, 45, 60, 90];
const TASKS: Array<{ id: TimezoneTab; icon: LucideIcon; title: string; help: string }> = [
  { id: "comparison", icon: Globe2, title: "Convert time", help: "See one moment in several cities." },
  { id: "planner", icon: Users, title: "Find meeting times", help: "Rank times by who is at work." },
  { id: "batch", icon: Layers, title: "Convert a schedule", help: "Paste a list of events at once." },
  { id: "exports", icon: Download, title: "Share & export", help: "Calendar, spreadsheet and report files." },
];
const RESULT_TITLES: Record<TimezoneTab, string> = {
  comparison: "Local time in each city",
  planner: "Suggested meeting times",
  batch: "Convert a schedule",
  exports: "Download and share",
};
const CSV_TYPE = "text/csv;charset=utf-8";
/** Marks the file as UTF-8, so Excel shows Arabic and accented names correctly. */
const forSpreadsheet = (csv: string) => `\uFEFF${csv}`;

const INITIAL_PLAN: Plan = {
  dateValue: "2026-07-15",
  timeValue: "09:00",
  sourceZone: "Asia/Hebron",
  dstChoice: null,
  targetZones: DEFAULT_TARGET_ZONES,
  durationMinutes: 60,
  workingStart: "08:00",
  workingEnd: "18:00",
  zoneWorkingHours: {},
  meetingTitle: "Cross-time-zone meeting",
  rangeHours: 5,
  stepMinutes: 30,
  batchInput: "",
};

/** Expresses an instant as a local date and time, keeping the right occurrence when it happens twice. */
function momentFields(instant: Date, zone: string): Pick<Plan, "dateValue" | "timeValue" | "sourceZone" | "dstChoice"> | null {
  const display = formatInZone(instant, zone, zone);
  if (!display) return null;
  const minute = new Date(Math.floor(instant.getTime() / 60_000) * 60_000).toISOString();
  const possible = resolveZonedDateTime(display.dateKey, display.time24, zone);
  const later = possible.ok && possible.status === "valid" && possible.ambiguous && possible.alternatives.at(-1) === minute;
  return { dateValue: display.dateKey, timeValue: display.time24, sourceZone: zone, dstChoice: later ? "later" : "earlier" };
}

function freshPlan(browserZone: string): Plan {
  const now = new Date();
  return {
    ...INITIAL_PLAN,
    ...momentFields(now, browserZone),
    targetZones: [...new Set([browserZone, ...DEFAULT_TARGET_ZONES.filter((zone) => zone !== "Asia/Hebron")])],
    batchInput: buildBatchExample(now.toISOString().slice(0, 10)),
  };
}

const statusClass: Record<AvailabilityStatus, string> = {
  inside: "border-[var(--color-success-border)] bg-[var(--color-success-bg)] text-[var(--color-success-text)]",
  partial: "border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] text-[var(--color-warning-text)]",
  outside: "border-[var(--color-border-default)] bg-[var(--color-surface-base)] text-[var(--color-text-secondary)]",
  unavailable: "border-[var(--color-border-default)] bg-[var(--color-surface-base)] text-[var(--color-text-secondary)]",
};
const statusShort: Record<AvailabilityStatus, string> = { inside: "At work", partial: "Partly", outside: "Outside hours", unavailable: "Check hours" };

function SummaryCard({ label, value, hint, icon: Icon }: { label: string; value: string; hint: string; icon: LucideIcon }) {
  return (
    <div className="min-w-0 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-base)] px-3 py-2.5 shadow-[var(--shadow-xs)]">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[var(--color-text-secondary)]">{label}</span>
        <Icon className="h-4 w-4 text-[var(--color-primary-text-strong)]" aria-hidden />
      </div>
      <div className="mt-1 break-words text-base font-black tracking-tight text-[var(--color-text-primary)]">{value}</div>
      <div className="mt-0.5 break-words text-xs text-[var(--color-text-secondary)]">{hint}</div>
    </div>
  );
}

function ExportCard({ icon: Icon, title, help, children }: { icon: LucideIcon; title: string; help: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-base)] p-3">
      <Icon className="h-4 w-4 text-[var(--color-primary-text-strong)]" aria-hidden />
      <h4 className="mt-2 text-sm font-black text-[var(--color-text-primary)]">{title}</h4>
      <p className="mb-3 mt-1 text-xs leading-5 text-[var(--color-text-secondary)]">{help}</p>
      <div className="mt-auto flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

const checkStyle: Record<TimezoneCheckLevel, { label: string; className: string }> = {
  success: { label: "OK", className: "border-[var(--color-success-border)] bg-[var(--color-success-bg)] text-[var(--color-success-text)]" },
  info: { label: "Note", className: "border-[var(--color-info-border)] bg-[var(--color-info-bg)] text-[var(--color-info-text)]" },
  warning: { label: "Check", className: "border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] text-[var(--color-warning-text)]" },
  danger: { label: "Fix", className: "border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] text-[var(--color-danger-text)]" },
};

/** Two-column checks with plain labels. Keep the text at full strength so it stays above 4.5:1 contrast. */
function ScheduleChecks({ checks }: { checks: TimezoneCheck[] }) {
  return (
    <section aria-label="Schedule checks" className="space-y-2">
      <h2 className="text-sm font-black text-[var(--color-text-primary)]">Schedule checks</h2>
      <ul className="grid gap-2 md:grid-cols-2">
        {checks.map((check) => (
          <li key={check.id} className={cn("rounded-[var(--radius-md)] border px-3 py-2.5 text-xs leading-5", checkStyle[check.level].className)}>
            <h3 className="font-bold">{checkStyle[check.level].label}: {check.title}</h3>
            <p className="break-words">{check.message}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function TimezoneConverterClient() {
  const [plan, setPlan] = useState<Plan>(INITIAL_PLAN);
  const [browserZone, setBrowserZone] = useState("UTC");
  const [zoneCatalog, setZoneCatalog] = useState(TIMEZONE_OPTIONS);
  const [activeTab, setActiveTab] = useState<TimezoneTab>("comparison");
  const [clockFormat, setClockFormat] = useState<ClockFormat>("12");
  const [now, setNow] = useState<Date | null>(null);
  const [batchPartChoice, setBatchPartChoice] = useState(0);
  const [showAllPresets, setShowAllPresets] = useState(false);
  const [zipBusy, setZipBusy] = useState(false);
  const [exportError, setExportError] = useState("");
  const [notice, setNotice] = useState("");
  // Undo is offered only while the plan is exactly what the last example or reset produced.
  const [undo, setUndo] = useState<{ before: Plan; after: Plan } | null>(null);

  const { dateValue, timeValue, sourceZone, dstChoice, targetZones, durationMinutes, workingStart, workingEnd, zoneWorkingHours, meetingTitle, rangeHours, stepMinutes, batchInput } = plan;
  const update = useCallback((changes: Partial<Plan>) => setPlan((current) => ({ ...current, ...changes })), []);

  useEffect(() => {
    const detected = currentZoneName(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");
    const catalog = getTimezoneOptions(detected);
    const zone = catalog.some((option) => option.zone === detected) ? detected : "UTC";
    setZoneCatalog(catalog);
    setBrowserZone(zone);
    setNow(new Date());
    setPlan(freshPlan(zone));
  }, []);

  const showsPlanner = activeTab === "planner" || activeTab === "exports";
  const showsBatch = activeTab === "batch" || activeTab === "exports";

  const zonesByName = useMemo(() => new Map(zoneCatalog.map((option) => [option.zone, option])), [zoneCatalog]);
  const cityName = (zone: string) => zonesByName.get(zone)?.city ?? zone;
  const zoneSelectOptions = useMemo(() => zoneCatalog.map(toSelectOption), [zoneCatalog]);
  const availableOptions = useMemo(() => zoneSelectOptions.filter((option) => !targetZones.includes(option.zone)), [targetZones, zoneSelectOptions]);

  const resolution = useMemo(() => resolveZonedDateTime(dateValue, timeValue, sourceZone, dstChoice ?? "earlier"), [dateValue, timeValue, sourceZone, dstChoice]);
  const moment = resolution.ok && resolution.status === "valid" ? resolution.date : null;
  const ambiguous = resolution.ok && resolution.status === "valid" && resolution.ambiguous;
  const needsDstChoice = ambiguous && dstChoice === null;
  const sourceDisplay = moment ? formatInZone(moment, sourceZone, sourceZone) : null;
  const durationValid = isValidDuration(durationMinutes);
  const hoursValid = isValidWorkingWindow(workingStart, workingEnd);
  const ownHours = targetZones.filter((zone) => zoneWorkingHours[zone]);
  const allHoursValid = targetZones.every((zone) => zoneWorkingHours[zone] ? isValidWorkingWindow(zoneWorkingHours[zone].start, zoneWorkingHours[zone].end) : hoursValid);

  const rows = useMemo(() => moment ? buildZoneComparisonRows({ date: moment, sourceZone, targetZones, durationMinutes, workingStart, workingEnd, zoneWorkingHours }) : [],
    [moment, sourceZone, targetZones, durationMinutes, workingStart, workingEnd, zoneWorkingHours]);
  const candidateSlots = useMemo(() => {
    if (!moment || needsDstChoice || !showsPlanner) return [];
    const planningAhead = now && moment.getTime() > now.getTime() - HOUR_MS;
    return buildCandidateSlots({
      date: moment, sourceZone, targetZones, durationMinutes, workingStart, workingEnd, zoneWorkingHours, rangeHours, stepMinutes,
      notBefore: planningAhead ? new Date(Math.min(now.getTime(), moment.getTime())) : undefined,
    });
  }, [moment, needsDstChoice, showsPlanner, now, sourceZone, targetZones, durationMinutes, workingStart, workingEnd, zoneWorkingHours, rangeHours, stepMinutes]);

  const deferredBatchInput = useDeferredValue(batchInput);
  const batchPending = deferredBatchInput !== batchInput;
  const batchParts = useMemo(() => showsBatch ? splitBatchSchedule(deferredBatchInput) : [], [showsBatch, deferredBatchInput]);
  const batchPartIndex = Math.min(batchPartChoice, Math.max(0, batchParts.length - 1));
  const batchPart = batchParts[batchPartIndex];
  const batchRows = useMemo(() => batchPart ? parseBatchSchedule(batchPart.text, targetZones, batchPart.firstLine) : [], [batchPart, targetZones]);

  const checks = useMemo(() => buildTimezoneChecks({ resolution, rows, targetZones, durationMinutes, workingStart, workingEnd, zoneWorkingHours, batchRows, now: now ?? undefined }),
    [resolution, rows, targetZones, durationMinutes, workingStart, workingEnd, zoneWorkingHours, batchRows, now]);
  const reviewCount = checks.filter((check) => check.level === "warning" || check.level === "danger").length;
  const countOf = (status: AvailabilityStatus) => rows.filter((row) => row.availability === status).length;
  const insideCount = countOf("inside");

  const exportsOpen = activeTab === "exports";
  const report = useMemo(() => exportsOpen ? buildTimezoneAuditReport({
    dateValue, timeValue, sourceZone, resolution, durationMinutes, workingStart, workingEnd, zoneWorkingHours, targetZones, rows, candidateSlots, batchRows, checks,
    searchRangeHours: rangeHours,
    searchStepMinutes: stepMinutes,
    batchPart: batchPart ? { part: batchPartIndex + 1, parts: batchParts.length, firstLine: batchPart.firstLine, lastLine: batchPart.lastLine } : null,
  }) : null, [exportsOpen, dateValue, timeValue, sourceZone, resolution, durationMinutes, workingStart, workingEnd, zoneWorkingHours, targetZones, rows, candidateSlots, batchRows, checks, rangeHours, stepMinutes, batchPart, batchPartIndex, batchParts.length]);
  const reportJson = useMemo(() => report ? JSON.stringify(report, null, 2) : "", [report]);
  const markdown = useMemo(() => report ? buildMarkdownReport(report, clockFormat) : "", [report, clockFormat]);
  const canExportComparison = Boolean(moment && rows.length && !needsDstChoice);
  const canExportAudit = !batchPending && !needsDstChoice;
  const javascript = useMemo(() => report && canExportComparison ? buildJavaScriptStarter(report.source.resolvedIso, targetZones) : "", [report, canExportComparison, targetZones]);
  const ics = useMemo(() => exportsOpen && moment && canExportComparison ? buildIcsEvent({ date: moment, durationMinutes, title: meetingTitle, rows, clockFormat }) : "", [exportsOpen, moment, canExportComparison, durationMinutes, meetingTitle, rows, clockFormat]);
  const canExportPack = canExportComparison && canExportAudit && Boolean(ics) && allHoursValid;
  const partSuffix = batchParts.length > 1 ? `-part-${batchPartIndex + 1}` : "";
  const blockers = [
    !resolution.ok || !moment ? "Enter a valid date and time." : "",
    needsDstChoice ? "This time occurs twice. Choose the earlier or later one under Date and time." : "",
    !targetZones.length ? "Add at least one city." : "",
    !durationValid ? `Enter a meeting length from 1 to ${MAX_DURATION_MINUTES} minutes.` : "",
    !allHoursValid ? "Fix the working hours to download the ZIP." : "",
  ].filter(Boolean);

  const time = (display: ZoneDisplay) => clockFormat === "24" ? display.time24 : display.time;
  const rowSummary = (row: ZoneComparisonRow) => `${row.city}: ${row.start.date}, ${time(row.start)} to ${row.start.dateKey === row.end.dateKey ? "" : `${row.end.date}, `}${time(row.end)} (${row.start.offset}${row.start.offset === row.end.offset ? "" : `, then ${row.end.offset}`})`;
  const copySummary = rows.map(rowSummary).join("\n");

  function showResults() {
    requestAnimationFrame(() => {
      const results = document.getElementById("tz-results");
      results?.focus({ preventScroll: true });
      results?.scrollIntoView({ block: "start" });
    });
  }

  function openMode(mode: TimezoneTab) {
    setActiveTab(mode);
    setNotice("");
    setNow(new Date());
    if (window.matchMedia("(max-width: 1279px)").matches) showResults();
  }

  function replacePlan(next: Plan, message: string) {
    setUndo({ before: plan, after: next });
    setPlan(next);
    setNotice(message);
  }

  function applyPreset(id: string, mode: TimezoneTab = "comparison") {
    const preset = TIMEZONE_PRESETS.find((item) => item.id === id);
    if (!preset) return;
    replacePlan({
      ...plan,
      dateValue: nextPresetDate(preset, new Date().toISOString().slice(0, 10)),
      timeValue: preset.timeValue,
      sourceZone: preset.sourceZone,
      dstChoice: null,
      targetZones: preset.targetZones,
      durationMinutes: preset.durationMinutes,
      workingStart: preset.workingStart,
      workingEnd: preset.workingEnd,
      zoneWorkingHours: {},
      meetingTitle: preset.label,
    }, `Example loaded: ${preset.label}. Change any detail to make it yours.`);
    setActiveTab(mode);
    setNow(new Date());
    showResults();
  }

  function openUseCase(useCase: TimezoneUseCase) {
    if (useCase.presetId) return applyPreset(useCase.presetId, useCase.mode);
    if (useCase.setsNow) applyNow();
    setActiveTab(useCase.mode);
    showResults();
  }

  function applyNow() {
    const current = new Date();
    const fields = momentFields(current, sourceZone);
    if (!fields) return;
    setNow(current);
    update(fields);
    setNotice(`Set to the current time in ${cityName(sourceZone)}.`);
  }

  function resetPlan() {
    replacePlan(freshPlan(browserZone), "Everything is back to the starting plan.");
    setBatchPartChoice(0);
    setNow(new Date());
  }

  function addZone(zone: string) {
    if (targetZones.includes(zone) || targetZones.length >= MAX_TARGET_ZONES) return;
    update({ targetZones: [...targetZones, zone] });
    setNotice(`${cityName(zone)} added.`);
  }

  function removeZone(zone: string) {
    const index = targetZones.indexOf(zone);
    const next = targetZones.filter((item) => item !== zone);
    update({ targetZones: next });
    setNotice(`${cityName(zone)} removed.`);
    // Keep keyboard focus next to where it was instead of losing it with the button.
    requestAnimationFrame(() => document.getElementById(next.length > 1 ? `tz-remove-${next[Math.min(index, next.length - 1)]}` : "timezone-add")?.focus());
  }

  function makeSource(zone: string) {
    const fields = moment && momentFields(moment, zone);
    if (!fields) return;
    const keepOld = !targetZones.includes(sourceZone) && targetZones.length < MAX_TARGET_ZONES;
    update({ ...fields, targetZones: keepOld ? [sourceZone, ...targetZones] : targetZones });
    setNotice(`Now planning from ${cityName(zone)}. The moment itself has not changed.`);
  }

  function applyCandidate(iso: string) {
    const fields = momentFields(new Date(iso), sourceZone);
    if (!fields) return;
    update(fields);
    setActiveTab("comparison");
    setNotice("Suggested time applied.");
    showResults();
  }

  function setOwnHours(zone: string, hours: { start: string; end: string } | null) {
    const next = { ...zoneWorkingHours };
    if (hours) next[zone] = hours; else delete next[zone];
    update({ zoneWorkingHours: next });
  }

  const chooseBatchTime = useCallback((line: number, choice: "earlier" | "later") => {
    setPlan((current) => {
      const lines = current.batchInput.split(/\r?\n/);
      lines[line - 1] = `${lines[line - 1].trimEnd().replace(/\s(earlier|later)$/i, "").trimEnd()} ${choice}`;
      return { ...current, batchInput: lines.join("\n") };
    });
  }, []);

  async function downloadPack() {
    if (!canExportPack) return;
    setZipBusy(true);
    setExportError("");
    try {
      const { default: JSZip } = await import("jszip");
      const zip = new JSZip();
      zip.file("timezone-report.md", markdown);
      zip.file("timezone-audit.json", reportJson);
      zip.file("zone-comparison.csv", forSpreadsheet(buildComparisonCsv(rows)));
      zip.file("meeting.ics", ics);
      zip.file("timezone-helper.js", javascript);
      if (batchRows.length) zip.file(`batch-schedule${partSuffix}.csv`, forSpreadsheet(buildBatchCsv(batchRows)));
      zip.file("README.txt", [
        "Time Zone Planning Studio export. All values were calculated in your browser.",
        "",
        batchRows.length ? `The batch file covers ${batchParts.length > 1 ? `part ${batchPartIndex + 1} of ${batchParts.length}` : "the whole schedule"}.` : "There is no batch file because the schedule was empty.",
        "Governments can change clock rules. Check important future times again nearer the date.",
      ].join("\n"));
      downloadBlob("darma-timezone-planning-pack.zip", await zip.generateAsync({ type: "arraybuffer" }), "application/zip");
    } catch {
      setExportError("The ZIP could not be created. Try again, or download the files one by one.");
    } finally {
      setZipBusy(false);
    }
  }

  const fitText = !rows.length ? "Add a valid date, time and length" : `${insideCount} of ${rows.length} ${rows.length === 1 ? "city" : "cities"} at work`;
  const dateError = resolution.ok ? undefined : "tz-date-error";

  return (
    <div className="scroll-mt-24 space-y-5" id="tz-workspace">
      <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 lg:grid-cols-4" aria-label="Choose a planning task" role="group">
        {TASKS.map(({ id, icon: Icon, title, help }) => (
          <button
            key={id}
            type="button"
            aria-pressed={activeTab === id}
            onClick={() => openMode(id)}
            className={cn(
              "flex items-start gap-2.5 rounded-[var(--radius-md)] border p-3 text-left focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]",
              activeTab === id ? "border-[var(--color-primary-border)] bg-[var(--color-primary-soft)]" : "border-[var(--color-border-default)] bg-[var(--color-surface-base)] hover:bg-[var(--color-control-hover)]",
            )}
          >
            <Icon className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-primary-text-strong)]" aria-hidden />
            <span className="min-w-0">
              <span className="block text-sm font-bold text-[var(--color-text-primary)]">{title}</span>
              <span className="mt-0.5 block text-xs leading-5 text-[var(--color-text-secondary)]">{help}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <p className="text-sm text-[var(--color-text-secondary)]">Set a date, time and city. Results update as you type.</p>
        <div className="flex flex-wrap gap-x-4">
          <a href="#tz-results" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--color-primary-text-strong)] xl:hidden"><ArrowDown className="h-4 w-4" aria-hidden /> Jump to results</a>
          <a href="#tz-presets" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--color-primary-text-strong)]"><ArrowDown className="h-4 w-4" aria-hidden /> Try an example</a>
          <Button size="sm" variant="ghost" onClick={resetPlan} leftIcon={<RotateCcw className="h-4 w-4" aria-hidden />}>Reset</Button>
        </div>
      </div>

      <div className="hidden gap-3 sm:grid sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard label="UTC time" value={needsDstChoice ? "Choose earlier or later" : moment ? `${moment.toISOString().slice(0, 10)} · ${moment.toISOString().slice(11, 16)}` : "Waiting for a time"} hint={sourceDisplay ? `${time(sourceDisplay)} in ${cityName(sourceZone)}` : cityName(sourceZone)} icon={CalendarClock} />
        <SummaryCard label="Cities compared" value={`${rows.length}`} hint={`${new Set(rows.map((row) => row.start.offset)).size} different UTC offsets`} icon={Globe2} />
        <SummaryCard label="Within working hours" value={rows.length ? `${insideCount} of ${rows.length}` : "None yet"} hint={durationValid ? `${durationMinutes}-minute meeting` : "Check the meeting length"} icon={Users} />
        <SummaryCard label="Schedule checks" value={reviewCount ? `${reviewCount} to review` : "No warnings"} hint="Details below the results" icon={reviewCount ? ListChecks : ShieldCheck} />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-[minmax(285px,340px)_minmax(0,1fr)] xl:items-start">
        <div id="tz-inputs" tabIndex={-1} role="group" aria-label="Plan details" className="group/inputs scroll-mt-24 min-w-0 space-y-4 focus:outline-none">
          <Panel title="Date and time" action={<Button size="sm" variant="secondary" onClick={applyNow} leftIcon={<RefreshCw className="h-3.5 w-3.5" aria-hidden />}>Now</Button>}>
            <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">
              <PickerField label="Date" type="date" value={dateValue} onChange={(value) => update({ dateValue: value, dstChoice: null })} errorId={dateError} icon={Calendar} />
              <PickerField label="Local time" type="time" value={timeValue} onChange={(value) => update({ timeValue: value, dstChoice: null })} errorId={dateError} icon={Clock} />
            </div>
            {resolution.ok === false ? <FieldError id="tz-date-error">{resolution.message}</FieldError> : null}
            <Field label="City or time zone" htmlFor="timezone-source" hint={sourceDisplay ? `${sourceDisplay.offset}` : undefined}>
              <TimezoneSelect inputId="timezone-source" ariaLabel="Source city or time zone" options={zoneSelectOptions} value={sourceZone} onChange={(zone) => update({ sourceZone: zone, dstChoice: null })} />
            </Field>
            {ambiguous ? (
              <fieldset className="space-y-1 rounded-[var(--radius-md)] border border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] p-3 text-[var(--color-warning-text)]">
                <legend className="px-1 text-sm font-bold">This time occurs twice</legend>
                <p className="text-xs leading-5">The clocks go back in {cityName(sourceZone)} on this date. Choose which one you mean before you share the plan.</p>
                {resolution.alternatives.map((iso, index) => {
                  const choice = index === 0 ? "earlier" : "later";
                  return (
                    <label key={iso} className="flex min-h-11 items-center gap-2 text-sm">
                      <input type="radio" name="dst-time" className="h-4 w-4 shrink-0" checked={dstChoice === choice} onChange={() => update({ dstChoice: choice })} />
                      <span>{index === 0 ? "Earlier" : "Later"}: {timeValue} at {formatInZone(new Date(iso), sourceZone, sourceZone)?.offset} ({iso.slice(11, 16)} UTC)</span>
                    </label>
                  );
                })}
              </fieldset>
            ) : null}
            {sourceZone !== browserZone ? <Button size="sm" variant="ghost" onClick={() => update({ sourceZone: browserZone, dstChoice: null })}>Use my time zone ({cityName(browserZone)})</Button> : null}
            {!targetZones.includes(sourceZone) && targetZones.length < MAX_TARGET_ZONES ? (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--color-text-secondary)]">
                <span>{cityName(sourceZone)} is not in the comparison.</span>
                <Button size="sm" variant="secondary" onClick={() => addZone(sourceZone)}>Add {cityName(sourceZone)}</Button>
              </div>
            ) : null}
          </Panel>

          <Panel title="Cities to compare" action={<Badge variant="outline" aria-label={`${targetZones.length} of ${MAX_TARGET_ZONES} cities`}>{targetZones.length}/{MAX_TARGET_ZONES}</Badge>}>
            <ul className="flex flex-wrap gap-2">
              {targetZones.map((zone) => (
                <li key={zone} title={zone} className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-[var(--radius-full)] border border-[var(--color-border-default)] bg-[var(--color-surface-base)] py-0.5 pl-3 pr-0.5 text-sm font-semibold text-[var(--color-text-primary)]">
                  <span aria-hidden>{zonesByName.get(zone)?.flag ?? "🌐"}</span>
                  <span className="min-w-0 break-words">{cityName(zone)}</span>
                  <button
                    type="button"
                    id={`tz-remove-${zone}`}
                    disabled={targetZones.length <= 1}
                    aria-label={`Remove ${cityName(zone)}`}
                    onClick={() => removeZone(zone)}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-full)] text-[var(--color-text-secondary)] hover:bg-[var(--color-control-hover)] hover:text-[var(--color-text-primary)] focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)] disabled:opacity-45"
                  >
                    <X className="h-4 w-4" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
            <Field label="Add a city" htmlFor="timezone-add">
              <TimezoneSelect inputId="timezone-add" ariaLabel="Add a city or time zone" options={availableOptions} value="" onChange={addZone} isDisabled={targetZones.length >= MAX_TARGET_ZONES} />
            </Field>
            <p className="text-xs leading-5 text-[var(--color-text-secondary)]">
              {targetZones.length >= MAX_TARGET_ZONES ? `You have reached the limit of ${MAX_TARGET_ZONES} cities. Remove one to add another.` : targetZones.length <= 1 ? "Keep at least one city. Add another to be able to remove this one." : `Search ${zoneCatalog.length} time zones by city, country or a name such as Asia/Gaza.`}
            </p>
          </Panel>

          <Panel title="Meeting and working hours">
            <Field label="Event title" htmlFor="tz-title">
              <Input id="tz-title" value={meetingTitle} maxLength={200} onChange={(event) => update({ meetingTitle: event.target.value })} />
            </Field>
            <Field label="Length in minutes" htmlFor="tz-duration">
              <Input id="tz-duration" type="number" min={1} max={MAX_DURATION_MINUTES} step={1} inputMode="numeric" value={Number.isNaN(durationMinutes) ? "" : durationMinutes} onChange={(event) => update({ durationMinutes: event.target.value === "" ? NaN : Number(event.target.value) })} aria-invalid={durationValid ? undefined : true} aria-describedby={durationValid ? undefined : "tz-duration-error"} />
            </Field>
            {durationValid ? null : <FieldError id="tz-duration-error">Enter a whole number from 1 to {MAX_DURATION_MINUTES} (24 hours).</FieldError>}
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Common meeting lengths">
              {DURATION_CHOICES.map((minutes) => (
                <Button key={minutes} size="sm" className="px-3" variant={durationMinutes === minutes ? "soft" : "secondary"} aria-pressed={durationMinutes === minutes} aria-label={`${minutes} minutes`} onClick={() => update({ durationMinutes: minutes })}>{minutes}</Button>
              ))}
            </div>
            <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">
              <PickerField label="Workday starts" type="time" value={workingStart} onChange={(value) => update({ workingStart: value })} errorId={hoursValid ? undefined : "tz-hours-error"} icon={Clock} />
              <PickerField label="Workday ends" type="time" value={workingEnd} onChange={(value) => update({ workingEnd: value })} errorId={hoursValid ? undefined : "tz-hours-error"} icon={Clock} />
            </div>
            {hoursValid ? null : <FieldError id="tz-hours-error">Choose two different valid times.</FieldError>}
            <p className="text-xs leading-5 text-[var(--color-text-secondary)]">Local hours in every city. For a night shift, set an end time earlier than the start.</p>
            <details className="rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-base)] p-2" open={ownHours.length > 0 || undefined}>
              <summary className="min-h-9 cursor-pointer rounded-[var(--radius-sm)] p-2 text-sm font-semibold text-[var(--color-text-primary)] focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]">
                Different hours in some cities{ownHours.length ? ` (${ownHours.length})` : ""}
              </summary>
              <div className="space-y-3 p-2">
                {ownHours.map((zone) => {
                  const hours = zoneWorkingHours[zone];
                  const errorId = isValidWorkingWindow(hours.start, hours.end) ? undefined : `tz-own-hours-${zone}`;
                  return (
                    <div key={zone} role="group" aria-label={`Working hours in ${cityName(zone)}`} className="space-y-2">
                      <div className="flex items-center justify-between gap-2 text-sm font-semibold"><span>{cityName(zone)}</span><Button size="sm" variant="ghost" aria-label={`Use shared hours in ${cityName(zone)}`} onClick={() => setOwnHours(zone, null)}>Use shared hours</Button></div>
                      <div className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2">
                        <PickerField label="Starts" accessibleLabel={`Workday starts in ${cityName(zone)}`} type="time" value={hours.start} onChange={(start) => setOwnHours(zone, { ...hours, start })} errorId={errorId} icon={Clock} />
                        <PickerField label="Ends" accessibleLabel={`Workday ends in ${cityName(zone)}`} type="time" value={hours.end} onChange={(end) => setOwnHours(zone, { ...hours, end })} errorId={errorId} icon={Clock} />
                      </div>
                      {errorId ? <FieldError id={errorId}>Choose two different valid times.</FieldError> : null}
                    </div>
                  );
                })}
                {ownHours.length < targetZones.length ? (
                  <Field label="Set hours for" htmlFor="tz-own-hours">
                    <Select id="tz-own-hours" value="" onChange={(event) => event.target.value && setOwnHours(event.target.value, { start: workingStart, end: workingEnd })}>
                      <option value="">Choose a city</option>
                      {targetZones.filter((zone) => !zoneWorkingHours[zone]).map((zone) => <option key={zone} value={zone}>{cityName(zone)}</option>)}
                    </Select>
                  </Field>
                ) : null}
              </div>
            </details>
          </Panel>

          {/* Stops floating while a field has focus (inside date and time fields only :focus-within always matches), so it never covers the field or crowds an on-screen keyboard. */}
          <div className="sticky bottom-2 z-20 flex group-has-[input:focus-within,:focus-visible]/inputs:static items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-raised)] px-3 py-1.5 shadow-[var(--shadow-md)] xl:hidden">
            <span className="text-xs font-semibold text-[var(--color-text-primary)]">{fitText}</span>
            <a href="#tz-results" className="inline-flex min-h-10 shrink-0 items-center gap-1.5 text-sm font-bold text-[var(--color-primary-text-strong)]">See results <ArrowDown className="h-4 w-4" aria-hidden /></a>
          </div>
        </div>

        <section id="tz-results" tabIndex={-1} aria-label="Planning results" className="scroll-mt-24 min-w-0 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-surface-overlay)] shadow-[var(--shadow-card)]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border-subtle)] px-4 py-3">
            <h2 className="text-sm font-black text-[var(--color-text-primary)]">{RESULT_TITLES[activeTab]}</h2>
            <div className="flex flex-wrap items-center gap-2">
              <a href="#tz-inputs" className="inline-flex min-h-10 items-center px-1 text-sm font-semibold text-[var(--color-primary-text-strong)] xl:hidden">Edit plan</a>
              <div className="flex items-center gap-1" role="group" aria-label="Time display">
                {(["12", "24"] as const).map((format) => (
                  <Button key={format} size="sm" className="px-3" variant={clockFormat === format ? "soft" : "ghost"} aria-pressed={clockFormat === format} aria-label={`${format}h clock`} onClick={() => setClockFormat(format)}>{format}h</Button>
                ))}
              </div>
              {activeTab === "comparison" ? <CopyAction text={copySummary} what="the comparison" onResult={setNotice} size="sm" variant="secondary" disabled={!canExportComparison}>Copy comparison</CopyAction> : null}
            </div>
          </div>

          <div className={cn("flex flex-wrap items-center justify-between gap-2 bg-[var(--color-info-bg)] px-4 text-sm text-[var(--color-info-text)]", notice && "border-b border-[var(--color-border-subtle)] py-2")}>
            <p role="status" className="min-w-0 break-words">{notice}</p>
            {undo && undo.after === plan ? <Button size="sm" variant="secondary" onClick={() => { setPlan(undo.before); setUndo(null); setNotice("Your previous plan is back."); }} leftIcon={<Undo2 className="h-4 w-4" aria-hidden />}>Undo</Button> : null}
          </div>

          {activeTab === "comparison" ? (
            <div className="divide-y divide-[var(--color-border-subtle)]">
              {rows.length ? (
                <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="min-w-0 flex-1 basis-56 space-y-2">
                    <p className="text-sm" aria-live="polite"><strong>{fitText}</strong><span className="text-[var(--color-text-secondary)]">{countOf("partial") ? `, ${countOf("partial")} partly` : ""}{countOf("outside") ? `, ${countOf("outside")} outside hours` : ""}</span></p>
                    <div className="flex h-2 overflow-hidden rounded-full bg-[var(--color-surface-subtle)]" aria-hidden>
                      {(["inside", "partial", "outside", "unavailable"] as const).map((status) => <div key={status} className={status === "inside" ? "bg-[var(--color-success-text)]" : status === "partial" ? "bg-[var(--color-warning-text)]" : "bg-[var(--color-border-strong)]"} style={{ width: `${(100 * countOf(status)) / rows.length}%` }} />)}
                    </div>
                  </div>
                  {insideCount < rows.length ? <Button variant="secondary" size="sm" onClick={() => openMode("planner")} leftIcon={<Users className="h-4 w-4" aria-hidden />}>Find a better time</Button> : null}
                </div>
              ) : null}
              {needsDstChoice ? <p className="p-4 text-sm text-[var(--color-warning-text)]">Showing the earlier of two possible times. Choose one under Date and time before you copy or export.</p> : null}
              {rows.map((row) => {
                const daytime = Number(row.start.time24.slice(0, 2)) >= 6 && Number(row.start.time24.slice(0, 2)) < 18;
                return (
                  <div key={row.zone} data-zone={row.zone} className="grid grid-cols-[minmax(0,1fr)] gap-x-4 gap-y-2 p-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_14rem] md:items-center">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="shrink-0 text-2xl" aria-hidden>{row.flag}</span>
                      <div className="min-w-0">
                        <h3 className="break-words text-sm font-black text-[var(--color-text-primary)]">{row.city}{row.zone === sourceZone ? <span className="font-semibold text-[var(--color-text-secondary)]"> (your source)</span> : null}</h3>
                        <p className="break-all font-mono text-xs text-[var(--color-text-secondary)]">{row.zone}</p>
                      </div>
                    </div>
                    <div className="min-w-0 space-y-1">
                      <p className="flex items-center gap-2 text-lg font-black tabular-nums text-[var(--color-text-primary)]">{daytime ? <Sun className="h-4 w-4 shrink-0" aria-hidden /> : <Moon className="h-4 w-4 shrink-0" aria-hidden />}{time(row.start)} to {time(row.end)}</p>
                      <p className="text-xs text-[var(--color-text-secondary)]">{row.start.date}{row.start.dateKey !== row.end.dateKey ? `, ends ${row.end.date}` : ""}{row.start.dayDiff ? <strong className="text-[var(--color-warning-text)]"> · {dayShiftLabel(row.start.dayDiff)}</strong> : null} · {row.start.offset}{row.start.offset !== row.end.offset ? `, then ${row.end.offset} (clock change)` : ""}{row.offsetDifferenceMinutes ? ` · ${row.offsetDifferenceLabel}` : ""}</p>
                      <p className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-secondary)]"><span className={cn("rounded-full border px-2.5 py-0.5 font-bold", statusClass[row.availability])}>{row.availabilityLabel}</span>{zoneWorkingHours[row.zone] ? `${row.workingStart} to ${row.workingEnd}` : null}</p>
                    </div>
                    <div className="flex flex-wrap gap-1 md:justify-end">
                      <CopyAction text={rowSummary(row)} what={`the time in ${row.city}`} onResult={setNotice} size="sm" variant="ghost" className="px-2.5" disabled={needsDstChoice} aria-label={`Copy time in ${row.city}`}>Copy</CopyAction>
                      {row.zone !== sourceZone && !needsDstChoice ? <Button size="sm" variant="ghost" className="px-2.5" aria-label={`Plan from here: ${row.city}`} onClick={() => makeSource(row.zone)} leftIcon={<ArrowRightLeft className="h-4 w-4" aria-hidden />}>Plan from here</Button> : null}
                    </div>
                  </div>
                );
              })}
              {!rows.length ? <p className="px-4 py-14 text-center text-sm text-[var(--color-text-secondary)]">Enter a valid date, time and meeting length to see each city.</p> : null}
            </div>
          ) : null}

          {activeTab === "planner" ? (
            <div className="space-y-4 p-4">
              <p className="text-sm text-[var(--color-text-secondary)]">Times near the one you chose, with the most people at work first. Closer times win a tie.{now && moment && moment.getTime() > now.getTime() - HOUR_MS ? " Times that have already passed are left out." : ""}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Search range" htmlFor="tz-range"><Select id="tz-range" value={String(rangeHours)} onChange={(event) => update({ rangeHours: Number(event.target.value) })}>{[2, 5, 12, 24].map((hours) => <option key={hours} value={hours}>{hours} hours either side</option>)}</Select></Field>
                <Field label="Slot interval" htmlFor="tz-step"><Select id="tz-step" value={String(stepMinutes)} onChange={(event) => update({ stepMinutes: Number(event.target.value) })}>{[15, 30, 60].map((minutes) => <option key={minutes} value={minutes}>Every {minutes} minutes</option>)}</Select></Field>
              </div>
              {candidateSlots.length > 0 && candidateSlots[0].insideCount < candidateSlots[0].rows.length ? <p className="rounded-[var(--radius-md)] border border-[var(--color-info-border)] bg-[var(--color-info-bg)] p-3 text-sm text-[var(--color-info-text)]">No time in this range suits every city. Try a wider range, a shorter meeting or different working hours.</p> : null}
              <ol className="grid gap-3 md:grid-cols-2">
                {candidateSlots.map((slot, index) => {
                  const current = slot.iso === moment?.toISOString();
                  return (
                    <li key={slot.iso} className={cn("flex flex-col rounded-[var(--radius-md)] border bg-[var(--color-surface-base)] p-3", index === 0 ? "border-[var(--color-primary-border)]" : "border-[var(--color-border-subtle)]")}>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-semibold text-[var(--color-text-secondary)]">{index === 0 ? "Best match" : `Option ${index + 1}`}{current ? ", your chosen time" : ""}</p>
                          <h3 className="mt-0.5 text-base font-black tabular-nums text-[var(--color-text-primary)]">{time(slot.source)} <span className="text-sm font-semibold">{slot.source.date}</span></h3>
                          <p className="text-xs text-[var(--color-text-secondary)]">{cityName(sourceZone)} time</p>
                        </div>
                        <span className={cn("shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-bold", statusClass[slot.insideCount === slot.rows.length ? "inside" : "partial"])}>{slot.insideCount} of {slot.rows.length} at work</span>
                      </div>
                      <ul className="my-3 divide-y divide-[var(--color-border-subtle)] text-xs">
                        {slot.rows.map((row) => (
                          <li key={row.zone} className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 py-1.5">
                            <span className="min-w-0 break-words font-semibold">{row.city}</span>
                            <span className="flex flex-wrap items-center gap-2 tabular-nums">{time(row.start)}{row.start.dayDiff ? ` (${dayShiftLabel(row.start.dayDiff)})` : ""}<span className={cn("rounded-full border px-2 py-0.5 font-bold", statusClass[row.availability])}>{statusShort[row.availability]}</span></span>
                          </li>
                        ))}
                      </ul>
                      <Button className="mt-auto self-start" size="sm" variant={index === 0 ? "primary" : "secondary"} aria-label={`${current ? "Keep" : "Use"} this time: ${time(slot.source)}, ${slot.source.date}`} onClick={() => applyCandidate(slot.iso)}>{current ? "Keep this time" : "Use this time"}</Button>
                    </li>
                  );
                })}
              </ol>
              {!candidateSlots.length ? <p className="py-10 text-center text-sm text-[var(--color-text-secondary)]">{blockers[0] ?? (allHoursValid ? "No upcoming times in this range. Choose a wider range or a later date." : "Fix the working hours to see suggestions.")}</p> : null}
            </div>
          ) : null}

          {activeTab === "batch" ? (
            <BatchPanel
              input={batchInput}
              onInput={(value) => update({ batchInput: value })}
              rows={batchRows}
              parts={batchParts}
              partIndex={batchPartIndex}
              onPart={setBatchPartChoice}
              pending={batchPending}
              clockFormat={clockFormat}
              onExample={() => replacePlan({ ...plan, batchInput: buildBatchExample(new Date().toISOString().slice(0, 10)) }, "Example schedule loaded.")}
              onExport={() => openMode("exports")}
              onChoose={chooseBatchTime}
            />
          ) : null}

          {exportsOpen ? (
            <div className="space-y-3 p-4">
              {blockers.length ? (
                <div role="status" className="rounded-[var(--radius-md)] border border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] p-3 text-sm text-[var(--color-warning-text)]">
                  <p className="font-bold">Some downloads are switched off</p>
                  <ul className="mt-1 list-disc pl-5">{blockers.map((blocker) => <li key={blocker}>{blocker}</li>)}</ul>
                </div>
              ) : null}
              {batchParts.length > 1 ? <p className="text-sm text-[var(--color-text-secondary)]">Batch results cover part {batchPartIndex + 1} of {batchParts.length}. Change the part in Convert a schedule.</p> : null}
              {exportError ? <p role="alert" className="text-sm font-semibold text-[var(--color-danger-text)]">{exportError}</p> : null}
              <div className="grid gap-3 md:grid-cols-2">
                <ExportCard icon={CalendarClock} title="Calendar event" help="An ICS file for Google Calendar, Outlook or Apple Calendar. Each person sees it in their own time.">
                  <Button size="sm" variant="secondary" disabled={!ics} onClick={() => downloadBlob("meeting.ics", ics, "text/calendar;charset=utf-8")}>Download ICS</Button>
                </ExportCard>
                <ExportCard icon={FileSpreadsheet} title="Spreadsheet files" help={batchRows.length || batchPending ? "City comparison and converted schedule as CSV." : "City comparison as CSV. Add events in Convert a schedule to export a batch."}>
                  <Button size="sm" variant="secondary" disabled={!canExportComparison} onClick={() => downloadBlob("zone-comparison.csv", forSpreadsheet(buildComparisonCsv(rows)), CSV_TYPE)}>Comparison CSV</Button>
                  <Button size="sm" variant="secondary" disabled={batchPending || !batchRows.length} onClick={() => downloadBlob(`batch-schedule${partSuffix}.csv`, forSpreadsheet(buildBatchCsv(batchRows)), CSV_TYPE)}>Batch CSV</Button>
                </ExportCard>
                <ExportCard icon={FileText} title="Written report" help="The plan, city times and checks as Markdown text.">
                  <CopyAction text={markdown} what="the report" onResult={setNotice} disabled={!canExportAudit} size="sm" variant="secondary" aria-label="Copy Markdown report">Copy</CopyAction>
                  <Button size="sm" variant="secondary" disabled={!canExportAudit} aria-label="Download Markdown report" onClick={() => downloadBlob("timezone-report.md", markdown, "text/markdown;charset=utf-8")}>Download</Button>
                </ExportCard>
                <ExportCard icon={PackageCheck} title="Everything in one ZIP" help="All the files on this page, with a short note explaining them.">
                  <Button size="sm" loading={zipBusy} disabled={!canExportPack} onClick={downloadPack} leftIcon={<Download className="h-3.5 w-3.5" aria-hidden />}>Download ZIP</Button>
                </ExportCard>
                <ExportCard icon={FileJson} title="JSON audit" help="For developers: settings, results, suggested times, batch rows and checks.">
                  <CopyAction text={reportJson} what="the JSON audit" onResult={setNotice} disabled={!canExportAudit} size="sm" variant="secondary" aria-label="Copy JSON audit">Copy</CopyAction>
                  <Button size="sm" variant="secondary" disabled={!canExportAudit} aria-label="Download JSON audit" onClick={() => downloadBlob("timezone-audit.json", reportJson, "application/json;charset=utf-8")}>Download</Button>
                </ExportCard>
                <ExportCard icon={Code2} title="JavaScript example" help="For developers: format this moment with the built-in Intl API.">
                  <CopyAction text={javascript} what="the JavaScript example" onResult={setNotice} disabled={!canExportComparison} size="sm" variant="secondary" aria-label="Copy JavaScript example">Copy</CopyAction>
                  <Button size="sm" variant="secondary" disabled={!canExportComparison} aria-label="Download JavaScript example" onClick={() => downloadBlob("timezone-helper.js", javascript, "text/javascript;charset=utf-8")}>Download</Button>
                </ExportCard>
              </div>
            </div>
          ) : null}
        </section>
      </div>

      <ScheduleChecks checks={checks} />

      <section id="tz-presets" className="scroll-mt-24 space-y-4 rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-surface-overlay)] p-4 shadow-[var(--shadow-sm)]">
        <div>
          <h2 className="text-sm font-black text-[var(--color-text-primary)]">What are you planning?</h2>
          <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">Choose a task to set up the studio for it. You can undo an example.</p>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-5">
          {TIMEZONE_USE_CASES.map((useCase) => {
            const { icon: Icon } = useCase;
            return (
              <button key={useCase.id} type="button" data-use-case={useCase.id} onClick={() => openUseCase(useCase)} className="flex min-w-0 items-start gap-3 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-base)] p-3 text-left hover:border-[var(--color-primary-border)] hover:bg-[var(--color-primary-soft)] focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]">
                <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-primary-text-strong)]" aria-hidden />
                <span className="min-w-0">
                  <span className="block text-sm font-bold leading-5 text-[var(--color-text-primary)]">{useCase.title}</span>
                  <span className="mt-0.5 block text-xs leading-5 text-[var(--color-text-secondary)]">{useCase.help} {useCase.presetId ? "Loads an example." : "Uses your plan."}</span>
                </span>
              </button>
            );
          })}
        </div>
        <h3 className="text-sm font-bold text-[var(--color-text-primary)]">Example scenarios</h3>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))] gap-2">
          {(showAllPresets ? TIMEZONE_PRESETS : TIMEZONE_PRESETS.slice(0, 6)).map((preset) => (
            <button key={preset.id} type="button" data-preset={preset.id} onClick={() => applyPreset(preset.id)} className="min-w-0 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-base)] p-2.5 text-left hover:border-[var(--color-primary-border)] hover:bg-[var(--color-primary-soft)] focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]">
              <span className="block text-sm font-bold text-[var(--color-text-primary)]"><span aria-hidden>{preset.icon} </span>{preset.label}</span>
              <span className="mt-0.5 block text-xs leading-4 text-[var(--color-text-secondary)]">{preset.description}</span>
            </button>
          ))}
        </div>
        <Button size="sm" variant="secondary" fullWidth aria-expanded={showAllPresets} onClick={() => setShowAllPresets((value) => !value)}>
          {showAllPresets ? "Show fewer scenarios" : `Show all ${TIMEZONE_PRESETS.length} scenarios`}
        </Button>
      </section>

      <div className="flex items-start gap-2 rounded-[var(--radius-md)] border border-[var(--color-info-border)] bg-[var(--color-info-bg)] px-3 py-2.5 text-xs leading-5 text-[var(--color-info-text)]">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <span>Everything is calculated in your browser using its own time-zone data. Working hours are a guide, not proof that someone is free.</span>
      </div>
    </div>
  );
}
