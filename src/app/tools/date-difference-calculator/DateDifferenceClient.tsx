"use client";

import {
  AlarmClock, ArrowDownToLine, ArrowLeftRight, ArrowRight, Briefcase, BriefcaseBusiness, Cake, CalendarCheck, CalendarClock,
  CalendarDays, CalendarPlus, CalendarRange, CircleAlert, Clock3, Code2, Copy, Download, FileJson, FileSpreadsheet, FileText,
  Flag, FlagTriangleRight, Globe2, Hourglass, Info, MoonStar, Plane, Receipt, Rocket, RotateCcw, ShieldCheck, Sparkles, Star,
  Target, Trash2, TriangleAlert, Users, X, type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Button, Input, Select, Textarea } from "@/components/ui";
import { downloadBlobFile } from "@/features/tools/export/downloadBlob";
import { downloadTextFile } from "@/features/tools/export/downloadText";
import {
  buildAuditReport, buildDateChecks, buildJavaScriptSnippet, buildMarkdownReport, buildMilestones,
  buildMilestonesCsv, computeBusinessDays, computeDateTimeDifference, computeDifference, formatBreakdown,
  formatDateTimeBreakdown, formatReadableDate, formatUtcOffset, parseDateInput, parseDateTimeInput, parseHolidayInput, shiftDate,
  toDateInputValue, weekdayName, weekendDaysForPreset,
} from "./dateMath";
import { CalendarPage, DateRangePicture, IconBadge, WorkCalendar, WorkdaySum, type Tone } from "./DateVisuals";
import { buildDatePresets } from "./presets";
import type { DateCalculationMode, DateCheck, DatePreset, WeekendPreset } from "./types";

type ShiftUnit = "days" | "weeks" | "months" | "workdays";

const OFFSETS = Array.from({ length: 105 }, (_, index) => (index - 48) * 15);
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const FEATURED = ["exact-age", "trip-length", "notice-period", "project-deadline", "overnight-maintenance", "cross-zone-meeting"];
const MAX_HOLIDAY_CHIPS = 12;
/** Notes already shown beside the result, or that only say nothing is wrong. They stay in the downloaded report. */
const HIDDEN_NOTES = new Set(["ready", "invalid-input"]);
const EXAMPLE_ICONS: Record<string, LucideIcon> = {
  "exact-age": Cake, "trip-length": Plane, "notice-period": Briefcase, "project-deadline": Target, "invoice-due": Receipt,
  "overnight-maintenance": MoonStar, "cross-zone-meeting": Globe2, "global-handoff": Globe2, "same-day-shift": Clock3,
  "release-cycle": Rocket, "conference-countdown": Users,
};
const MILESTONE_ICONS: Record<string, LucideIcon> = { start: FlagTriangleRight, midpoint: Hourglass, end: Flag };
const QUICK_SHIFTS: { label: string; amount: string; unit: ShiftUnit }[] = [
  { label: "30 days", amount: "30", unit: "days" }, { label: "90 days", amount: "90", unit: "days" },
  { label: "3 months", amount: "3", unit: "months" }, { label: "10 working days", amount: "10", unit: "workdays" },
];

const panel = "min-w-0 rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-surface-base)] p-4 sm:p-6";
const muted = "text-sm leading-6 text-[var(--color-text-secondary)]";
const focus = "outline-none focus-visible:shadow-[var(--focus-ring)]";
/** Safari ignores box-shadow on native checkboxes, so the shared focus ring would be invisible there. */
const checkbox = "h-5 w-5 shrink-0 accent-[var(--color-primary)] focus-visible:![outline:2px_solid_var(--color-primary)] focus-visible:outline-offset-2";
const sectionTitle = "text-lg font-bold text-[var(--color-text-primary)]";
const jump = "scroll-mt-28";
const inlineLink = `inline-flex min-h-11 items-center gap-1.5 rounded-[var(--radius-sm)] px-1 text-sm font-semibold text-[var(--color-primary-text-strong)] underline underline-offset-4 ${focus}`;
const formatter = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 4 });
const num = (n: number) => formatter.format(n);
const plural = (n: number, word: string) => `${num(n)} ${word}${n === 1 ? "" : "s"}`;
const pad = (n: number) => String(n).padStart(2, "0");
const localDate = (date: Date) => `${String(date.getFullYear()).padStart(4, "0")}-${pad(date.getMonth()+1)}-${pad(date.getDate())}`;
const localTime = (date: Date) => `${localDate(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
const subscribe = () => () => {};

function goTo(sectionId: string, focusId: string) {
  document.getElementById(sectionId)?.scrollIntoView({ block: "start" });
  document.getElementById(focusId)?.focus({ preventScroll: true });
}

function Field({ id, label, hint, error, children }: { id: string; label: string; hint?: string; error?: string; children: ReactNode }) {
  return <div className="min-w-0 space-y-1.5">
    <label htmlFor={id} className="block text-sm font-semibold text-[var(--color-text-primary)]">{label}</label>
    {children}
    {error
      ? <p id={`${id}-hint`} className="flex items-start gap-1.5 text-sm font-medium leading-6 text-[var(--color-danger-text)]"><CircleAlert aria-hidden className="mt-1 h-4 w-4 shrink-0"/><span className="min-w-0 break-words">{error}</span></p>
      : hint && <p id={`${id}-hint`} className={muted}>{hint}</p>}
  </div>;
}

function SectionHeader({ id, icon, tone, title, children }: { id: string; icon: LucideIcon; tone: Tone; title: string; children?: ReactNode }) {
  return <div className={`flex gap-3 ${children ? "items-start" : "items-center"}`}>
    <IconBadge icon={icon} tone={tone}/>
    <div className="min-w-0"><h2 id={id} className={sectionTitle}>{title}</h2>{children && <p className={muted}>{children}</p>}</div>
  </div>;
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="min-w-0 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-subtle)] p-3">
    <dt className="text-sm font-medium text-[var(--color-text-secondary)]">{label}</dt>
    <dd className="mt-0.5 break-words text-xl font-bold tabular-nums text-[var(--color-text-primary)]">{value}</dd>
  </div>;
}

function Notes({ checks }: { checks: DateCheck[] }) {
  const shown = checks.filter(check => !HIDDEN_NOTES.has(check.id));
  if (!shown.length) return null;
  return <ul className="mt-3 space-y-2" aria-label="Notes about this result">
    {shown.map(check => {
      const warning = check.level === "warning" || check.level === "danger";
      const Icon = warning ? TriangleAlert : Info;
      return <li key={check.id} className={`flex gap-2.5 rounded-[var(--radius-md)] border p-3 ${warning ? "border-[var(--color-warning-border)] bg-[var(--color-warning-bg)]" : "border-[var(--color-info-border)] bg-[var(--color-info-bg)]"}`}>
        <Icon aria-hidden className={`mt-0.5 h-5 w-5 shrink-0 ${warning ? "text-[var(--color-warning-text)]" : "text-[var(--color-info-text)]"}`}/>
        <div className="min-w-0 text-sm leading-6 text-[var(--color-text-primary)]"><strong>{check.title}.</strong> {check.message}</div>
      </li>;
    })}
  </ul>;
}

/**
 * One polite announcement after typing settles. Separate live regions on the result, workday and
 * target panels would all speak at once whenever the start date changed.
 */
function Announcer({ result, workdays, target }: { result: string; workdays: string; target: string }) {
  const [message, setMessage] = useState("");
  const last = useRef({ result, workdays, target });
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const previous = last.current;
      const next = previous.result !== result ? `${result} ${workdays}` : previous.workdays !== workdays ? workdays : previous.target !== target ? target : "";
      last.current = { result, workdays, target };
      if (next) setMessage(next);
    }, 700);
    return () => window.clearTimeout(timer);
  }, [result, workdays, target]);
  return <p id="date-announcer" role="status" aria-live="polite" aria-atomic="true" className="sr-only">{message}</p>;
}

function DateStudio() {
  const [now] = useState(() => new Date());
  const [mode, setMode] = useState<DateCalculationMode>("calendar");
  const [fromDate, setFromDate] = useState(() => localDate(now));
  const [toDate, setToDate] = useState(() => toDateInputValue(shiftDate(parseDateInput(localDate(now))!, 7, "days", {weekendPreset:"sat-sun", holidays:[]})!));
  const [fromDateTime, setFromDateTime] = useState(() => `${localDate(now)}T09:00`);
  const [toDateTime, setToDateTime] = useState(() => `${localDate(now)}T17:00`);
  const [fromOffset, setFromOffset] = useState(-now.getTimezoneOffset());
  const [toOffset, setToOffset] = useState(-now.getTimezoneOffset());
  const [inclusive, setInclusive] = useState(false);
  const [weekendPreset, setWeekendPreset] = useState<WeekendPreset>("sat-sun");
  const [customWeekendDays, setCustomWeekendDays] = useState<number[]>([0,6]);
  const [holidayInput, setHolidayInput] = useState("");
  const [holidayDate, setHolidayDate] = useState("");
  const [shiftAmount, setShiftAmount] = useState("30");
  const [shiftUnit, setShiftUnit] = useState<ShiftUnit>("days");
  const [shiftDirection, setShiftDirection] = useState<"after"|"before">("after");
  const [selectedPreset, setSelectedPreset] = useState("");
  const [presetChoice,setPresetChoice] = useState("");
  const [feedback, setFeedback] = useState("");
  const [zipBusy, setZipBusy] = useState(false);
  const [showReport,setShowReport] = useState(false);
  const presets = useMemo(() => buildDatePresets(now), [now]);
  useEffect(() => {
    if (!feedback || /failed|could not/i.test(feedback)) return;
    const timer = window.setTimeout(() => {
      if (!document.getElementById("date-feedback")?.contains(document.activeElement)) setFeedback("");
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const from = mode === "calendar" ? fromDate : fromDateTime.slice(0,10);
  const to = mode === "calendar" ? toDate : toDateTime.slice(0,10);
  const calendarFrom = useMemo(() => parseDateInput(from), [from]);
  const calendarTo = useMemo(() => parseDateInput(to), [to]);
  const instantFrom = useMemo(() => mode === "datetime" ? parseDateTimeInput(fromDateTime, fromOffset) : null, [mode, fromDateTime, fromOffset]);
  const instantTo = useMemo(() => mode === "datetime" ? parseDateTimeInput(toDateTime, toOffset) : null, [mode, toDateTime, toOffset]);
  const fromValid = mode === "calendar" ? !!calendarFrom : !!instantFrom;
  const toValid = mode === "calendar" ? !!calendarTo : !!instantTo;
  const valid = fromValid && toValid;
  const calendarResult = useMemo(() => mode === "calendar" && calendarFrom && calendarTo ? computeDifference(calendarFrom, calendarTo) : null, [mode, calendarFrom, calendarTo]);
  const dateTimeResult = useMemo(() => instantFrom && instantTo ? computeDateTimeDifference(instantFrom, instantTo) : null, [instantFrom, instantTo]);
  const holidayParse = useMemo(() => parseHolidayInput(holidayInput), [holidayInput]);
  const rules = useMemo(() => ({weekendPreset, customWeekendDays, holidays: holidayParse.dates}), [weekendPreset, customWeekendDays, holidayParse.dates]);
  const business = useMemo(() => valid && calendarFrom && calendarTo ? computeBusinessDays(calendarFrom, calendarTo, {...rules, inclusive}) : null, [valid, calendarFrom, calendarTo, rules, inclusive]);
  const milestones = useMemo(() => valid && calendarFrom && calendarTo ? buildMilestones(calendarFrom, calendarTo) : [], [valid, calendarFrom, calendarTo]);
  const checks = useMemo(() => buildDateChecks({mode, fromValid, toValid, calendarResult, dateTimeResult, inclusive, business, holidayParse, fromOffsetMinutes:fromOffset, toOffsetMinutes:toOffset}), [mode, fromValid, toValid, calendarResult, dateTimeResult, inclusive, business, holidayParse, fromOffset, toOffset]);
  const fromValue = mode === "calendar" ? fromDate : `${fromDateTime} ${formatUtcOffset(fromOffset)}`;
  const toValue = mode === "calendar" ? toDate : `${toDateTime} ${formatUtcOffset(toOffset)}`;
  const describe = (date: Date | null, dateTime: string, offset: number) => !date ? "" : mode === "calendar" ? formatReadableDate(date) : `${formatReadableDate(date)}, ${dateTime.slice(11)} (${formatUtcOffset(offset)})`;
  const fromText = describe(calendarFrom, fromDateTime, fromOffset);
  const toText = describe(calendarTo, toDateTime, toOffset);
  const resultLabel = calendarResult ? formatBreakdown(calendarResult.breakdown) : dateTimeResult ? formatDateTimeBreakdown(dateTimeResult) : "Enter both dates";
  const reversed = calendarResult?.isNegative || dateTimeResult?.isNegative;
  const summary = valid ? `${fromText} to ${toText}: ${resultLabel}${reversed ? " (the end is before the start)" : ""}${calendarResult ? `. ${plural(calendarResult.totalDays, "day")} between, ${num(calendarResult.inclusiveDays)} counting both dates` : ""}${business ? `. ${plural(business.businessDays, "working day")}` : ""}.` : "";
  const weekend = useMemo(() => weekendDaysForPreset(weekendPreset, customWeekendDays), [weekendPreset, customWeekendDays]);
  const weekendText = weekend.size === 7 ? "Every weekday is marked as non-working" : weekend.size ? `Not counted: ${[1, 2, 3, 4, 5, 6, 0].filter(i => weekend.has(i)).map(i => DAYS[i]).join(", ")}` : "No weekend: all seven days count";
  const amount = shiftAmount.trim() ? Number(shiftAmount) : NaN;
  const amountError = Number.isInteger(amount) ? "" : "Enter a whole number, for example 30.";
  const shifted = useMemo(() => calendarFrom && Number.isInteger(amount) && (shiftUnit !== "workdays" || !holidayParse.invalid.length) ? shiftDate(calendarFrom, shiftDirection === "before" ? -amount : amount, shiftUnit, rules) : null, [calendarFrom, amount, shiftDirection, shiftUnit, rules, holidayParse.invalid.length]);
  const shiftedValue = shifted ? toDateInputValue(shifted) : "";
  const shiftProblem = shifted || amountError ? ""
    : !calendarFrom ? "Enter a valid start date first."
    : shiftUnit === "workdays" && holidayParse.invalid.length ? "Fix or remove the holiday dates that are not valid first."
    : shiftUnit === "workdays" && weekend.size === 7 ? "Every weekday is marked as non-working, so there is no working day to find."
    : "That date is outside the supported years (0001 to 9999).";

  function choosePreset(preset: DatePreset) {
    setSelectedPreset(preset.id); setPresetChoice(preset.id); setMode(preset.mode);
    if (preset.fromDate) setFromDate(preset.fromDate);
    if (preset.toDate) setToDate(preset.toDate);
    if (preset.fromDateTime) setFromDateTime(preset.fromDateTime);
    if (preset.toDateTime) setToDateTime(preset.toDateTime);
    setFromOffset(preset.fromOffset ?? -now.getTimezoneOffset());
    setToOffset(preset.toOffset ?? -now.getTimezoneOffset());
    setInclusive(preset.inclusive ?? false);
    setWeekendPreset(preset.weekendPreset ?? "sat-sun"); setCustomWeekendDays([0,6]);
    setHolidayInput(preset.holidays ?? ""); setHolidayDate("");
    setFeedback(preset.id === "exact-age" ? "Change the start date to the birth date." : `${preset.name} example loaded. Change the dates to match yours.`);
    goTo("date-calculate", "date-studio-start");
  }

  /** Keep the dates already entered when changing between dates only and date and time. */
  function switchMode(next: DateCalculationMode) {
    if (next === mode) return;
    if (next === "datetime") {
      if (calendarFrom) setFromDateTime(old => `${fromDate}T${old.slice(11) || "09:00"}`);
      if (calendarTo) setToDateTime(old => `${toDate}T${old.slice(11) || "17:00"}`);
    } else {
      if (calendarFrom) setFromDate(from);
      if (calendarTo) setToDate(to);
    }
    setMode(next); setSelectedPreset("");
  }

  function removeHoliday(value: string) {
    setHolidayInput(old => old.split(/[\n,;]+/).map(token => token.trim()).filter(token => token && token !== value).join("\n"));
    document.getElementById("date-holiday")?.focus({ preventScroll: true });
  }

  function loadExample(id: string) {
    const preset = presets.find(item => item.id === id);
    if (preset) choosePreset(preset);
    return !!preset;
  }

  // The guide below the calculator is server-rendered. Its example links point here and name an example to load.
  const loadExampleRef = useRef(loadExample);
  useEffect(() => { loadExampleRef.current = loadExample; });
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const id = event.target instanceof Element ? event.target.closest<HTMLElement>("a[data-date-example]")?.dataset.dateExample : undefined;
      if (id && loadExampleRef.current(id)) event.preventDefault();
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  function swap() {
    if (mode === "calendar") { setFromDate(toDate); setToDate(fromDate); }
    else { setFromDateTime(toDateTime); setToDateTime(fromDateTime); setFromOffset(toOffset); setToOffset(fromOffset); }
    setSelectedPreset("");
  }

  function setToday(boundary: "start"|"end") {
    const current = new Date();
    if (mode === "calendar") (boundary === "start" ? setFromDate : setToDate)(localDate(current));
    else { (boundary === "start" ? setFromDateTime : setToDateTime)(localTime(current)); (boundary === "start" ? setFromOffset : setToOffset)(-current.getTimezoneOffset()); }
    setSelectedPreset("");
  }

  function reset() {
    const current = new Date(), today = localDate(current);
    setMode("calendar"); setFromDate(today);
    setToDate(toDateInputValue(shiftDate(parseDateInput(today)!,7,"days",{weekendPreset:"sat-sun",holidays:[]})!));
    setFromDateTime(`${today}T09:00`); setToDateTime(`${today}T17:00`);
    setFromOffset(-current.getTimezoneOffset()); setToOffset(-current.getTimezoneOffset());
    setInclusive(false); setWeekendPreset("sat-sun"); setCustomWeekendDays([0,6]);
    setHolidayInput(""); setHolidayDate(""); setShiftAmount("30"); setShiftUnit("days"); setShiftDirection("after"); setSelectedPreset(""); setPresetChoice("");
    setShowReport(false); setFeedback("Calculator reset.");
  }

  function createReport() {
    return buildAuditReport({mode, inputs:{from:fromValue,to:toValue,inclusive,fromOffsetMinutes:fromOffset,toOffsetMinutes:toOffset,weekendPreset,customWeekendDays:weekendPreset==="custom"?customWeekendDays:undefined,holidays:holidayParse.dates},calendarResult,dateTimeResult,businessDays:business,milestones,checks});
  }

  async function copy(text: string, label: string) {
    try { await navigator.clipboard.writeText(text); setFeedback(`${label} copied.`); }
    catch { setFeedback("Could not access the clipboard. Select the displayed result and copy it manually."); }
  }

  function download(kind: "markdown"|"json"|"csv"|"js") {
    try {
      const report = createReport();
      const files = {
        markdown: {filename:"date-difference-report.md",content:buildMarkdownReport(report),mimeType:"text/markdown;charset=utf-8"},
        json: {filename:"date-difference-report.json",content:JSON.stringify(report,null,2)+"\n",mimeType:"application/json;charset=utf-8"},
        csv: {filename:"date-milestones.csv",content:buildMilestonesCsv(milestones),mimeType:"text/csv;charset=utf-8"},
        js: {filename:"date-difference.js",content:buildJavaScriptSnippet(),mimeType:"text/javascript;charset=utf-8"},
      };
      downloadTextFile(files[kind]); setFeedback(`${files[kind].filename} download started.`);
    } catch { setFeedback("Download failed. Please try again."); }
  }

  async function downloadPack() {
    setZipBusy(true);
    try {
      const report = createReport();
      const { default: JSZip } = await import("jszip");
      const zip = new JSZip();
      zip.file("date-difference-report.md",buildMarkdownReport(report));
      zip.file("date-difference-report.json",JSON.stringify(report,null,2)+"\n");
      zip.file("date-milestones.csv",buildMilestonesCsv(report.milestones));
      zip.file("date-difference.js",buildJavaScriptSnippet());
      zip.file("README.txt","Date Difference Studio\nCalculations run locally. Date-time offsets are fixed; daylight saving is not inferred. Workdays and milestones use the entered calendar dates.\n");
      downloadBlobFile({filename:"date-difference-files.zip",blob:await zip.generateAsync({type:"blob"})});
      setFeedback("ZIP download started.");
    } catch { setFeedback("ZIP creation failed. Try again or download individual files."); }
    finally { setZipBusy(false); }
  }

  const renderBoundary = (boundary: "start"|"end") => {
    const start = boundary === "start";
    const id = `date-studio-${boundary}`;
    const isValid = start ? fromValid : toValid;
    const date = start ? calendarFrom : calendarTo;
    const nowWord = mode === "calendar" ? "Today" : "Now";
    return <div className="min-w-0 space-y-2">
      <Field id={id} label={`${start ? "Start" : "End"} date${mode==="datetime"?" and time":""}`} error={isValid ? undefined : "Enter a complete, valid date."} hint={date ? `${weekdayName(date)}, ${formatReadableDate(date)}` : undefined}>
        <Input id={id} type={mode === "calendar" ? "date" : "datetime-local"} size="lg" min={mode==="calendar"?"0001-01-01":"0001-01-01T00:00"} max={mode==="calendar"?"9999-12-31":"9999-12-31T23:59:59"} step={mode==="datetime"?1:undefined}
          value={mode==="calendar"?(start?fromDate:toDate):(start?fromDateTime:toDateTime)}
          aria-invalid={!isValid} aria-describedby={`${id}-hint`}
          onChange={e=>{(mode==="calendar"?(start?setFromDate:setToDate):(start?setFromDateTime:setToDateTime))(e.target.value);setSelectedPreset("");}}/>
      </Field>
      {mode==="datetime" && <Field id={`${id}-offset`} label={`${start?"Start":"End"} UTC offset`}>
        <Select id={`${id}-offset`} value={start?fromOffset:toOffset} onChange={e=>(start?setFromOffset:setToOffset)(Number(e.target.value))}>
          {[...new Set([...OFFSETS, start?fromOffset:toOffset])].sort((a,b)=>a-b).map(value=><option key={value} value={value}>{formatUtcOffset(value)}</option>)}
        </Select>
      </Field>}
      <Button variant="outline" aria-label={`${nowWord} as the ${boundary}`} onClick={()=>setToday(boundary)} leftIcon={<CalendarCheck className="h-4 w-4" aria-hidden/>}>{nowWord}</Button>
    </div>;
  };

  const tasks: { label: string; text: string; icon: LucideIcon; tone: Tone; run: () => void }[] = [
    { label: "Days between", text: "Two dates, any order", icon: CalendarRange, tone: "primary", run: () => { switchMode("calendar"); goTo("date-calculate", "date-studio-start"); } },
    { label: "Exact age", text: "Years, months, days", icon: Cake, tone: "accent", run: () => { loadExample("exact-age"); } },
    { label: "Working days", text: "Skip weekends, holidays", icon: BriefcaseBusiness, tone: "info", run: () => goTo("date-workdays", "date-weekend") },
    { label: "Find a date", text: "Deadlines, before or after", icon: CalendarPlus, tone: "success", run: () => goTo("date-find-date", "date-shift-amount") },
    { label: "Hours & shifts", text: "Exact time, past midnight", icon: AlarmClock, tone: "warning", run: () => { switchMode("datetime"); goTo("date-calculate", "date-studio-start"); } },
    { label: "Examples", text: `${presets.length} ready to edit`, icon: Sparkles, tone: "primary", run: () => goTo("date-examples", "date-preset") },
  ];

  return <div data-tool-flow="stacked" className="space-y-5">
    <div role="group" aria-label="What do you want to work out?">
      <p aria-hidden className="mb-2 text-sm font-semibold text-[var(--color-text-primary)]">What do you want to work out?</p>
      <div className="grid grid-cols-3 gap-2 lg:grid-cols-6">
        {tasks.map(task => <button key={task.label} type="button" onClick={task.run}
          className={`flex min-w-0 flex-col items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-base)] px-1.5 py-2.5 text-center transition hover:border-[var(--color-border-strong)] hover:bg-[var(--color-control-hover)] sm:flex-row sm:gap-2.5 sm:px-3 sm:text-left ${focus}`}>
          <IconBadge icon={task.icon} tone={task.tone}/>
          <span className="min-w-0"><span className="block text-xs font-bold text-[var(--color-text-primary)] sm:text-sm">{task.label}</span><span className="hidden text-xs leading-4 text-[var(--color-text-secondary)] sm:block">{task.text}</span></span>
        </button>)}
      </div>
    </div>

    <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <section id="date-calculate" className={`${panel} ${jump}`} aria-labelledby="date-calculate-title">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SectionHeader id="date-calculate-title" icon={CalendarDays} tone="primary" title="Choose your dates"/>
          <Button variant="ghost" onClick={reset} leftIcon={<RotateCcw className="h-4 w-4" aria-hidden/>}>Reset</Button>
        </div>
        <div role="group" aria-label="Calculation type" className="mt-4 grid grid-cols-2 gap-2">
          <Button aria-pressed={mode==="calendar"} variant={mode==="calendar"?"primary":"secondary"} onClick={()=>switchMode("calendar")} leftIcon={<CalendarDays className="h-4 w-4" aria-hidden/>}>Dates only</Button>
          <Button aria-pressed={mode==="datetime"} variant={mode==="datetime"?"primary":"secondary"} onClick={()=>switchMode("datetime")} leftIcon={<Clock3 className="h-4 w-4" aria-hidden/>}>Date & time</Button>
        </div>
        {mode==="datetime" && <p className={`mt-3 ${muted}`}>Each time uses the fixed UTC offset you choose. Daylight-saving changes are not worked out for you.</p>}
        <div className="mt-4 grid gap-4 sm:grid-cols-2">{renderBoundary("start")}{renderBoundary("end")}</div>
        <div className="mt-4 border-t border-[var(--color-border-subtle)] pt-4">
          <Button variant="secondary" onClick={swap} leftIcon={<ArrowLeftRight className="h-4 w-4" aria-hidden/>}>Swap dates</Button>
        </div>
      </section>

      <section id="date-result" className={`${panel} ${jump} border-[var(--color-primary-border)]`} data-tool-region="result" aria-labelledby="date-result-title">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SectionHeader id="date-result-title" icon={mode==="calendar"?CalendarCheck:CalendarClock} tone="success" title="Your result"/>
          <Button variant="secondary" disabled={!valid} onClick={()=>void copy(summary,"Result")} leftIcon={<Copy className="h-4 w-4" aria-hidden/>}>Copy result</Button>
        </div>
        <div className="mt-4 rounded-[var(--radius-lg)] bg-[var(--color-primary-soft)] p-4 sm:p-5">
          <DateRangePicture from={fromValid?calendarFrom:null} to={toValid?calendarTo:null}/>
          <p data-testid="date-answer" className="mt-4 break-words text-center text-3xl font-black tracking-tight text-[var(--color-text-primary)] sm:text-4xl">{resultLabel}</p>
          <p className={`mt-1 break-words text-center ${muted}`}>{valid ? `${fromText} to ${toText}` : "Complete both dates to see the result."}</p>
        </div>
        {valid && <dl className={`mt-3 grid grid-cols-2 gap-2 ${mode==="calendar"?"xl:grid-cols-4":""}`}>
          {calendarResult && <><Metric label="Days between" value={num(calendarResult.totalDays)}/><Metric label="Counting both dates" value={num(calendarResult.inclusiveDays)}/><Metric label="In weeks" value={calendarResult.weeksRemainderDays ? `${plural(calendarResult.totalWeeks,"week")}, ${plural(calendarResult.weeksRemainderDays,"day")}` : plural(calendarResult.totalWeeks,"week")}/><Metric label="Full months" value={num(calendarResult.totalMonths)}/></>}
          {dateTimeResult && <><Metric label="Total hours" value={num(dateTimeResult.totalHours)}/><Metric label="Total minutes" value={num(dateTimeResult.totalMinutes)}/><Metric label="Total seconds" value={num(dateTimeResult.totalSeconds)}/><Metric label="Total days" value={num(dateTimeResult.totalDays)}/></>}
        </dl>}
        {business && <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 rounded-[var(--radius-md)] border border-[var(--color-info-border)] bg-[var(--color-info-bg)] px-3 py-1.5">
          <p className="flex items-center gap-2 text-sm font-semibold text-[var(--color-text-primary)]"><BriefcaseBusiness aria-hidden className="h-5 w-5 shrink-0 text-[var(--color-info-text)]"/><span data-testid="date-working-days">{plural(business.businessDays,"working day")}</span></p>
          <a href="#date-workdays" className={inlineLink}>Change weekends & holidays</a>
        </div>}
        {dateTimeResult && <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2"><div><dt className={muted}>Start in UTC</dt><dd className="break-all font-mono">{dateTimeResult.fromUtcIso}</dd></div><div><dt className={muted}>End in UTC</dt><dd className="break-all font-mono">{dateTimeResult.toUtcIso}</dd></div></dl>}
        <Notes checks={checks}/>
        {valid && <div className="mt-2 flex flex-wrap gap-x-4"><a href="#date-milestones" className={inlineLink}><Flag aria-hidden className="h-4 w-4"/>See milestones</a><a href="#date-exports" className={inlineLink}><Download aria-hidden className="h-4 w-4"/>Download results</a></div>}
      </section>
    </div>

    <section id="date-workdays" className={`${panel} ${jump}`} aria-labelledby="date-workdays-title">
      <SectionHeader id="date-workdays-title" icon={BriefcaseBusiness} tone="info" title="Working days & holidays">Choose which days are not worked. {mode==="datetime"?"This counts the calendar dates you entered, not hours.":"The count uses the dates you chose above."}</SectionHeader>
      <div className="mt-4 grid gap-5 lg:grid-cols-2">
        <div className="min-w-0 space-y-4">
          <Field id="date-weekend" label="Weekend">
            <Select id="date-weekend" value={weekendPreset} onChange={e=>setWeekendPreset(e.target.value as WeekendPreset)}>
              <option value="sat-sun">Saturday and Sunday</option><option value="fri-sat">Friday and Saturday</option><option value="sun-only">Sunday only</option><option value="custom">Choose my own days, or none</option>
            </Select>
          </Field>
          {weekendPreset==="custom" && <fieldset><legend className="text-sm font-semibold">Days that are not worked</legend><div className="mt-2 flex flex-wrap gap-2">{DAYS.map((day,i)=><label key={day} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--color-border-default)] px-3 text-sm"><input type="checkbox" checked={customWeekendDays.includes(i)} className={checkbox} onChange={e=>setCustomWeekendDays(previous=>e.target.checked?[...previous,i].sort((a,b)=>a-b):previous.filter(n=>n!==i))}/>{day}</label>)}</div></fieldset>}
          <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-[var(--radius-md)] bg-[var(--color-surface-subtle)] p-3 text-sm">
            <input className={`mt-0.5 ${checkbox}`} type="checkbox" checked={inclusive} aria-describedby="date-inclusive-hint" onChange={e=>setInclusive(e.target.checked)}/>
            <span><strong className="text-[var(--color-text-primary)]">Count both the start and end dates</strong><span id="date-inclusive-hint" className={`block ${muted}`}>If this is off, the later date is left out of the working-day count.</span></span>
          </label>
          <Field id="date-holiday" label="Add a holiday">
            <div className="flex flex-wrap gap-2"><Input id="date-holiday" type="date" min="0001-01-01" max="9999-12-31" width="auto" value={holidayDate} onChange={e=>setHolidayDate(e.target.value)}/><Button variant="secondary" disabled={!parseDateInput(holidayDate)} onClick={()=>{setHolidayInput(old=>old.trim()?old.trim()+"\n"+holidayDate:holidayDate);setHolidayDate("");document.getElementById("date-holiday")?.focus({preventScroll:true});}} leftIcon={<CalendarPlus className="h-4 w-4" aria-hidden/>}>Add date</Button></div>
          </Field>
          {holidayParse.dates.length>0 && <div>
            <p id="date-holiday-chips" className="text-sm font-semibold">Holidays added: {num(holidayParse.dates.length)}</p>
            <ul aria-labelledby="date-holiday-chips" className="mt-2 flex flex-wrap gap-2">{holidayParse.dates.slice(0,MAX_HOLIDAY_CHIPS).map(value=>{const text=formatReadableDate(parseDateInput(value)!);return <li key={value} className="flex items-center gap-1.5 rounded-[var(--radius-full)] border border-[var(--color-info-border)] bg-[var(--color-info-bg)] pl-3 text-sm font-medium text-[var(--color-info-text)]"><Star aria-hidden className="h-3.5 w-3.5"/>{text}<button type="button" aria-label={`Remove ${text}`} onClick={()=>removeHoliday(value)} className={`flex h-11 w-11 items-center justify-center rounded-full hover:bg-[var(--color-control-hover)] ${focus}`}><X aria-hidden className="h-4 w-4"/></button></li>;})}</ul>
            {holidayParse.dates.length>MAX_HOLIDAY_CHIPS && <p className={`mt-2 ${muted}`}>and {num(holidayParse.dates.length-MAX_HOLIDAY_CHIPS)} more in the list below</p>}
          </div>}
          <Field id="date-holidays" label="Or paste a list of holidays" hint="One date per line, or separated by commas, written like 2027-01-01." error={holidayParse.invalid.length ? `Not counted, because these are not valid dates: ${holidayParse.invalid.slice(0,MAX_HOLIDAY_CHIPS).join(", ")}${holidayParse.invalid.length>MAX_HOLIDAY_CHIPS?` and ${holidayParse.invalid.length-MAX_HOLIDAY_CHIPS} more`:""}. Write dates like 2027-01-01.` : undefined}>
            <Textarea id="date-holidays" rows={3} className="min-h-24" value={holidayInput} onChange={e=>setHolidayInput(e.target.value)} aria-invalid={holidayParse.invalid.length>0} aria-describedby="date-holidays-hint" placeholder="2027-01-01"/>
          </Field>
          {holidayInput && <Button variant="ghost" onClick={()=>{setHolidayInput("");document.getElementById("date-holiday")?.focus({preventScroll:true});}} leftIcon={<Trash2 className="h-4 w-4" aria-hidden/>}>Clear holidays</Button>}
        </div>
        <div className="min-w-0 space-y-3">
          <WorkdaySum business={business}/>
          <p className={muted}>{weekendText}. {inclusive?"Both dates are counted.":"The later date is not counted."}{business && business.holidayDays<holidayParse.dates.length ? ` ${plural(holidayParse.dates.length-business.holidayDays,"holiday")} made no difference, because of falling on a weekend or outside these dates.` : ""}</p>
          {business && business.calendarDays>0 && <WorkCalendar business={business} weekend={weekend} holidays={holidayParse.dates}/>}
        </div>
      </div>
    </section>

    <section id="date-find-date" className={`${panel} ${jump}`} aria-labelledby="date-find-title">
      <SectionHeader id="date-find-title" icon={CalendarPlus} tone="success" title="Find a date before or after your start date">For deadlines, reminders and notice periods. The start date itself is not counted.</SectionHeader>
      <div className="mt-4 grid gap-5 lg:grid-cols-2">
        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Common periods">{QUICK_SHIFTS.map(quick=><Button key={quick.label} size="sm" className="min-h-11" variant="soft" onClick={()=>{setShiftAmount(quick.amount);setShiftUnit(quick.unit);}}>{quick.label}</Button>)}</div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field id="date-shift-amount" label="How many?" error={amountError || undefined}><Input id="date-shift-amount" type="number" inputMode="numeric" step="1" value={shiftAmount} aria-invalid={!!amountError} aria-describedby={amountError?"date-shift-amount-hint":undefined} onChange={e=>setShiftAmount(e.target.value)}/></Field>
            <Field id="date-shift-unit" label="Of what?"><Select id="date-shift-unit" value={shiftUnit} onChange={e=>setShiftUnit(e.target.value as ShiftUnit)}><option value="days">Calendar days</option><option value="weeks">Weeks</option><option value="months">Months</option><option value="workdays">Working days</option></Select></Field>
            <Field id="date-shift-direction" label="Which way?"><Select id="date-shift-direction" value={shiftDirection} onChange={e=>setShiftDirection(e.target.value as "after"|"before")}><option value="after">After the start</option><option value="before">Before the start</option></Select></Field>
          </div>
          {shiftUnit==="workdays" && <p className={muted}>{weekendText}{holidayParse.dates.length?`, plus ${plural(holidayParse.dates.length,"holiday")}`:""}.</p>}
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-4 rounded-[var(--radius-lg)] border border-[var(--color-success-border)] bg-[var(--color-success-bg)] p-4">
          <CalendarPage date={shifted} caption="Target"/>
          <div className="min-w-0 flex-1 basis-48">
            <p className={muted}>{calendarFrom?`Starting from ${formatReadableDate(calendarFrom)}`:"No start date yet"}</p>
            <p data-testid="date-target" className="break-words text-xl font-bold tabular-nums">{shifted?`${weekdayName(shifted)}, ${formatReadableDate(shifted)}`:"No date found"}</p>
            {shiftProblem && <p className="text-sm font-medium leading-6 text-[var(--color-text-primary)]">{shiftProblem}</p>}
            <div className="mt-3 flex flex-wrap gap-2"><Button disabled={!shifted} onClick={()=>{setMode("calendar");setFromDate(from);setToDate(shiftedValue);setSelectedPreset("");setFeedback("Set as your end date.");}} leftIcon={<ArrowRight className="h-4 w-4" aria-hidden/>}>Use as end date</Button><Button variant="secondary" disabled={!shifted} onClick={()=>void copy(shiftedValue,"Date")} leftIcon={<Copy className="h-4 w-4" aria-hidden/>}>Copy date</Button></div>
          </div>
        </div>
      </div>
    </section>

    <section id="date-milestones" className={`${panel} ${jump}`} aria-labelledby="date-milestones-title">
      <SectionHeader id="date-milestones-title" icon={Flag} tone="warning" title="Milestones">Quarter points between your two dates, useful for check-ins. Short ranges have fewer. {mode==="datetime"?"These are calendar dates, not exact times.":""}</SectionHeader>
      {milestones.length>1 && <div className="relative mx-5 mb-8 mt-8 hidden h-2 rounded-full bg-[var(--color-primary-soft)] sm:block" aria-hidden>{milestones.map(item=>{const Icon=MILESTONE_ICONS[item.id]??CalendarDays;return <span key={item.id} className="absolute top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[var(--color-surface-base)] bg-[var(--color-primary)] text-[var(--color-primary-text)]" style={{left:`${item.progress*100}%`}}><Icon className="h-4 w-4"/></span>;})}</div>}
      {milestones.length?<ol className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">{milestones.map(item=>{const Icon=MILESTONE_ICONS[item.id]??CalendarDays;return <li key={item.id} className="flex min-w-0 gap-3 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-subtle)] p-3 lg:block"><Icon aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-primary-text-strong)] sm:hidden"/><div className="min-w-0"><strong className="text-sm">{item.label}</strong><p className="break-words font-bold tabular-nums">{formatReadableDate(parseDateInput(item.date)!)}</p><p className={muted}>{item.weekday}{item.offsetDays?`, ${plural(Math.abs(item.offsetDays),"day")} ${item.offsetDays>0?"in":"earlier"}`:""}</p></div></li>;})}</ol>:<p className={`mt-4 ${muted}`}>Enter valid dates to see milestones.</p>}
    </section>

    <section id="date-exports" className={`${panel} ${jump}`} aria-labelledby="date-exports-title">
      <SectionHeader id="date-exports-title" icon={Download} tone="accent" title="Download or share your result">Files are made on your device. {valid?"":"Enter valid dates to turn on the result downloads."}</SectionHeader>
      <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {([["markdown","Text report","Readable summary (.md)",FileText],["csv","Milestones spreadsheet","Opens in Excel or Sheets (.csv)",FileSpreadsheet],["json","Data file","All values for other software (.json)",FileJson],["js","Code for developers","JavaScript functions (.js)",Code2]] as const).map(([kind,label,text,Icon])=><button key={kind} type="button" disabled={kind!=="js" && !valid} onClick={()=>download(kind)} className={`flex min-w-0 items-center gap-3 rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-raised)] p-3 text-left transition hover:border-[var(--color-border-strong)] hover:bg-[var(--color-surface-subtle)] disabled:opacity-45 ${focus}`}><IconBadge icon={Icon} tone="accent"/><span className="min-w-0"><span className="block text-sm font-bold">{label}</span><span className="block text-sm text-[var(--color-text-secondary)]">{text}</span></span></button>)}
        <div className="flex min-w-0 flex-wrap items-center gap-2 sm:col-span-2">
          <Button disabled={!valid} loading={zipBusy} onClick={()=>void downloadPack()} leftIcon={<ArrowDownToLine className="h-4 w-4" aria-hidden/>}>Download all (ZIP)</Button>
          <Button variant="secondary" disabled={!valid} onClick={()=>void copy(buildMarkdownReport(createReport()),"Report")} leftIcon={<Copy className="h-4 w-4" aria-hidden/>}>Copy report</Button>
          <Button variant="outline" disabled={!valid} aria-expanded={showReport && valid} aria-controls="date-report-preview" onClick={()=>setShowReport(old=>!old)}>{showReport?"Hide report":"Preview report"}</Button>
        </div>
      </div>
      <div id="date-report-preview">{showReport && valid && <pre tabIndex={0} role="region" aria-label="Report preview" className={`mt-3 max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-[var(--radius-md)] bg-[var(--color-surface-subtle)] p-3 text-sm leading-6 ${focus}`}>{buildMarkdownReport(createReport())}</pre>}</div>
      <p className={`mt-3 flex items-center gap-2 ${muted}`}><ShieldCheck className="h-5 w-5 shrink-0 text-[var(--color-success-text)]" aria-hidden/>Your dates stay in your browser.</p>
    </section>

    <section id="date-examples" className={`${panel} ${jump}`} aria-labelledby="date-examples-title">
      <SectionHeader id="date-examples-title" icon={Sparkles} tone="primary" title="Try an example">Load a common situation, then change the dates to match yours.</SectionHeader>
      <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {presets.filter(p=>FEATURED.includes(p.id)).sort((a,b)=>FEATURED.indexOf(a.id)-FEATURED.indexOf(b.id)).map(preset=><button type="button" key={preset.id} aria-pressed={selectedPreset===preset.id} onClick={()=>choosePreset(preset)} className={`flex min-w-0 items-start gap-3 rounded-[var(--radius-md)] border p-3 text-left text-sm transition hover:border-[var(--color-border-strong)] ${focus} ${selectedPreset===preset.id?"border-[var(--color-primary)] bg-[var(--color-primary-soft)]":"border-[var(--color-border-default)] bg-[var(--color-surface-raised)]"}`}><IconBadge icon={EXAMPLE_ICONS[preset.id]??CalendarDays} tone="primary"/><span className="min-w-0"><strong className="block">{preset.name}</strong><span className={`block ${muted}`}>{preset.description}</span></span></button>)}
      </div>
      <div className="mt-4 flex flex-wrap items-end gap-2"><div className="min-w-0 max-w-md flex-1 basis-60"><Field id="date-preset" label={`All ${presets.length} examples`}><Select id="date-preset" value={presetChoice} onChange={e=>setPresetChoice(e.target.value)}><option value="">Choose an example</option>{presets.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field></div><Button variant="secondary" disabled={!presetChoice} onClick={()=>loadExample(presetChoice)}>Load example</Button></div>
    </section>

    <Announcer result={valid?`Result: ${resultLabel}.`:"Enter both dates to see a result."} workdays={business?`${plural(business.businessDays,"working day")}.`:""} target={shifted?`Date found: ${weekdayName(shifted)}, ${formatReadableDate(shifted)}.`:amountError||shiftProblem}/>
    <div id="date-feedback" className={feedback?"fixed bottom-4 right-4 z-40 flex max-w-[calc(100%_-_2rem)] items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-base)] p-3 shadow-[var(--shadow-card)] sm:max-w-md":"sr-only"}><p role="status" aria-live="polite" className="text-sm font-medium">{feedback}</p>{feedback && <Button variant="ghost" onClick={()=>setFeedback("")}>Dismiss</Button>}</div>
  </div>;
}

/** Same outline and section links as the calculator, tall enough that the guide below does not jump when it loads. */
function CalculatorPlaceholder() {
  const block = "rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-surface-base)]";
  return <div className="min-h-[200rem] space-y-5 lg:min-h-[140rem]">
    <p role="status" className={`${panel} flex items-center gap-3 text-sm font-semibold`}><IconBadge icon={CalendarDays}/>Loading the date calculator…</p>
    <noscript><p className={panel}>This calculator runs in your browser and needs JavaScript turned on.</p></noscript>
    <div aria-hidden className="grid gap-4 lg:grid-cols-2"><div id="date-calculate" className={`${block} ${jump} h-96`}/><div className={`${block} h-96`}/></div>
    {["date-workdays", "date-find-date", "date-milestones"].map(id=><div key={id} id={id} aria-hidden className={`${block} ${jump} h-72`}/>)}
  </div>;
}

export default function DateDifferenceClient() {
  const hydrated = useSyncExternalStore(subscribe,()=>true,()=>false);
  return hydrated ? <DateStudio/> : <CalculatorPlaceholder/>;
}
