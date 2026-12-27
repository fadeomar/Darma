import { ArrowRight, BriefcaseBusiness, Coffee, Equal, Minus, Star, type LucideIcon } from "lucide-react";
import { addDays, daysBetween, formatReadableDate, MONTHS, parseDateInput, toDateInputValue, weekdayName } from "./dateMath";
import type { BusinessDayResult } from "./types";

export type Tone = "primary" | "accent" | "info" | "success" | "warning";

const toneClass: Record<Tone, string> = {
  primary: "border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] text-[var(--color-primary-text-strong)]",
  accent: "border-[var(--color-accent-border)] bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]",
  info: "border-[var(--color-info-border)] bg-[var(--color-info-bg)] text-[var(--color-info-text)]",
  success: "border-[var(--color-success-border)] bg-[var(--color-success-bg)] text-[var(--color-success-text)]",
  warning: "border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] text-[var(--color-warning-text)]",
};

/** Decorative icon in a tinted square. The words next to it carry the meaning. */
export function IconBadge({ icon: Icon, tone = "primary", size = "md" }: { icon: LucideIcon; tone?: Tone; size?: "sm" | "md" }) {
  return (
    <span aria-hidden className={`inline-flex shrink-0 items-center justify-center rounded-[var(--radius-sm)] border ${size === "sm" ? "h-8 w-8" : "h-10 w-10"} ${toneClass[tone]}`}>
      <Icon className={size === "sm" ? "h-4 w-4" : "h-5 w-5"} />
    </span>
  );
}

/** A tear-off calendar page. Decorative: the same date is always written out nearby. */
export function CalendarPage({ date, caption }: { date: Date | null; caption?: string }) {
  return (
    <div aria-hidden className="w-24 shrink-0 overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-base)] text-center shadow-[var(--shadow-xs)] sm:w-28">
      <div className="bg-[var(--color-primary)] px-1 py-1 text-xs font-bold text-[var(--color-primary-text)]">
        {date ? `${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}` : "No date"}
      </div>
      <div className="px-1 pt-1 text-4xl font-black leading-none tabular-nums text-[var(--color-text-primary)]">{date ? date.getUTCDate() : "?"}</div>
      <div className="px-1 pb-1.5 pt-1 text-xs font-medium text-[var(--color-text-secondary)]">{date ? weekdayName(date) : caption}</div>
    </div>
  );
}

export function DateRangePicture({ from, to }: { from: Date | null; to: Date | null }) {
  return (
    <div aria-hidden className="flex items-center gap-2 sm:gap-3">
      <CalendarPage date={from} caption="Start" />
      <span className="flex min-w-4 flex-1 items-center text-[var(--color-primary-text-strong)]">
        <span className="h-0 min-w-0 flex-1 border-t-2 border-dashed border-current" />
        <ArrowRight className="-ml-1 h-5 w-5 shrink-0" />
      </span>
      <CalendarPage date={to} caption="End" />
    </div>
  );
}

/** Calendar dates − weekend − holidays = working days, shown as a sum. */
export function WorkdaySum({ business }: { business: BusinessDayResult | null }) {
  const value = (n: number | undefined) => (n === undefined ? "-" : n.toLocaleString("en-GB"));
  const cell = "min-w-0 rounded-[var(--radius-md)] border p-3";
  const label = "flex items-center gap-1.5 text-sm font-medium";
  const number = "mt-1 break-words text-2xl font-black tabular-nums text-[var(--color-text-primary)]";
  const sign = "hidden h-5 w-5 shrink-0 self-center text-[var(--color-text-secondary)] sm:block lg:hidden xl:block";
  return (
    <div className="grid grid-cols-2 gap-2 sm:flex sm:items-stretch lg:grid xl:flex">
      <div className={`${cell} flex-1 border-[var(--color-border-subtle)] bg-[var(--color-surface-subtle)]`}>
        <p className={`${label} text-[var(--color-text-secondary)]`}>Dates counted</p><p className={number}>{value(business?.calendarDays)}</p>
      </div>
      <Minus aria-hidden className={sign} />
      <div className={`${cell} flex-1 border-[var(--color-border-subtle)] bg-[var(--color-surface-subtle)]`}>
        <p className={`${label} text-[var(--color-text-secondary)]`}><Coffee aria-hidden className="h-4 w-4 shrink-0" />Weekend</p><p className={number}>{value(business?.weekendDays)}</p>
      </div>
      <Minus aria-hidden className={sign} />
      <div className={`${cell} flex-1 ${toneClass.info}`}>
        <p className={label}><Star aria-hidden className="h-4 w-4 shrink-0" />Holidays</p><p className={number}>{value(business?.holidayDays)}</p>
      </div>
      <Equal aria-hidden className={sign} />
      <div className={`${cell} flex-[1.3] ${toneClass.primary}`}>
        <p className={label}><BriefcaseBusiness aria-hidden className="h-4 w-4 shrink-0" />Working days</p><p className={number}>{value(business?.businessDays)}</p>
      </div>
    </div>
  );
}

const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MAX_WEEKS = 6;
const dayStyle = {
  work: "border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] font-bold text-[var(--color-text-primary)]",
  weekend: "border-dashed border-[var(--color-border-strong)] bg-[var(--color-surface-subtle)] text-[var(--color-text-secondary)]",
  holiday: "border-[var(--color-info)] bg-[var(--color-info-bg)] font-bold text-[var(--color-info-text)]",
};

/**
 * Month-style picture of which dates count. Hidden from assistive technology because the
 * totals, weekend rule and holiday list next to it say the same thing without 42 grid cells.
 */
export function WorkCalendar({ business, weekend, holidays }: { business: BusinessDayResult; weekend: Set<number>; holidays: string[] }) {
  const first = parseDateInput(business.consideredStart);
  const last = parseDateInput(business.consideredEnd);
  if (!first || !last) return null;
  const lead = (first.getUTCDay() + 6) % 7;
  const span = daysBetween(first, last) + 1;
  const weeks = Math.ceil((lead + span) / 7);
  const shownWeeks = Math.min(weeks, MAX_WEEKS);
  const holidaySet = new Set(holidays);
  const hasHoliday = business.holidayDays > 0;
  return (
    <figure className="min-w-0 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] p-3">
      <figcaption className="text-sm font-semibold text-[var(--color-text-primary)]">
        {weeks > MAX_WEEKS ? `The first ${MAX_WEEKS} weeks from ${formatReadableDate(first)}` : `${formatReadableDate(first)} to ${formatReadableDate(last)}`}
      </figcaption>
      <div aria-hidden data-testid="work-calendar">
        <div className="mt-2 grid grid-cols-7 gap-1 text-center text-xs font-medium text-[var(--color-text-secondary)]">{WEEK.map((day) => <span key={day}>{day}</span>)}</div>
        <div className="mt-1 grid grid-cols-7 gap-1">
          {Array.from({ length: shownWeeks * 7 }, (_, index) => {
            const offset = index - lead;
            if (offset < 0 || offset >= span) return <span key={index} />;
            const date = addDays(first, offset);
            const kind = weekend.has(date.getUTCDay()) ? "weekend" : holidaySet.has(toDateInputValue(date)) ? "holiday" : "work";
            const showMonth = offset === 0 || date.getUTCDate() === 1;
            return (
              <span key={index} data-day={kind} className={`relative flex h-10 min-w-0 flex-col items-center justify-center rounded-[var(--radius-sm)] border text-sm leading-none tabular-nums ${dayStyle[kind]}`}>
                {kind === "holiday" && <Star className="absolute right-0.5 top-0.5 h-2.5 w-2.5 fill-current" />}
                {date.getUTCDate()}
                {showMonth && <span className="mt-0.5 text-xs font-medium leading-none">{MONTHS[date.getUTCMonth()]}</span>}
              </span>
            );
          })}
        </div>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-[var(--color-text-secondary)]">
          <span className="flex items-center gap-1.5"><span className={`h-4 w-4 rounded border ${dayStyle.work}`} />Working day</span>
          <span className="flex items-center gap-1.5"><span className={`h-4 w-4 rounded border ${dayStyle.weekend}`} />Weekend</span>
          {hasHoliday && <span className="flex items-center gap-1.5"><span className={`flex h-4 w-4 items-center justify-center rounded border ${dayStyle.holiday}`}><Star className="h-2.5 w-2.5 fill-current" /></span>Holiday</span>}
        </div>
      </div>
    </figure>
  );
}
