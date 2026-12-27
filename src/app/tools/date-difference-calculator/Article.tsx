import {
  AlarmClock, BriefcaseBusiness, Cake, CalendarPlus, CalendarRange, Clock3, Coffee, Download, Flag, Globe2,
  MousePointerClick, PackageCheck, Plane, ShieldCheck, SlidersHorizontal, Target, type LucideIcon,
} from "lucide-react";
import { IconBadge, type Tone } from "./DateVisuals";

const title = "text-lg font-bold text-[var(--color-text-primary)]";
const card = "flex min-w-0 items-start gap-3 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-subtle)] p-4";
const link = "inline-flex min-h-6 items-center font-semibold text-[var(--color-primary-text-strong)] underline underline-offset-4 outline-none focus-visible:shadow-[var(--focus-ring)]";

/** Links jump to the matching section. With `example`, the calculator also loads that example. */
const useCases: { icon: LucideIcon; tone: Tone; name: string; text: string; href: string; example?: string; action: string }[] = [
  { icon: CalendarRange, tone: "primary", name: "Days between two dates", text: "See the gap in days, weeks, and years, months and days.", href: "#date-calculate", action: "Enter two dates" },
  { icon: Cake, tone: "accent", name: "Someone's exact age", text: "Use a birth date as the start and today as the end.", href: "#date-calculate", example: "exact-age", action: "Try the age example" },
  { icon: Plane, tone: "info", name: "A holiday or trip", text: "Read “Counting both dates” to include the day you leave and the day you return.", href: "#date-calculate", example: "trip-length", action: "Try a 10-day trip" },
  { icon: BriefcaseBusiness, tone: "warning", name: "A notice period", text: "Count the working days left in one month's notice.", href: "#date-calculate", example: "notice-period", action: "Try a notice period" },
  { icon: Target, tone: "primary", name: "A project deadline", text: "See how many working days are left before you have to deliver.", href: "#date-calculate", example: "project-deadline", action: "Try a six-week project" },
  { icon: Coffee, tone: "info", name: "Weekends and holidays", text: "Pick any weekend and add public holidays, so only real working days count.", href: "#date-calculate", example: "holiday-window", action: "Try a month with holidays" },
  { icon: CalendarPlus, tone: "success", name: "30 or 90 days from now", text: "Count forwards or backwards in days, weeks, months or working days.", href: "#date-find-date", action: "Find a date" },
  { icon: AlarmClock, tone: "warning", name: "An overnight shift", text: "Get the exact hours and minutes, even when the shift passes midnight.", href: "#date-calculate", example: "overnight-maintenance", action: "Try 22:30 to 02:15" },
  { icon: Globe2, tone: "accent", name: "Times in two places", text: "Give each time its own UTC offset to find the real gap between them.", href: "#date-calculate", example: "cross-zone-meeting", action: "Try two UTC offsets" },
  { icon: Flag, tone: "success", name: "Project check-ins", text: "Get the quarter points and midpoint, and download them as a spreadsheet.", href: "#date-milestones", action: "See milestones" },
];

const steps: { icon: LucideIcon; name: string; text: string }[] = [
  { icon: MousePointerClick, name: "Choose dates", text: "Enter a start and end date. Pick “Date & time” if you need hours and minutes." },
  { icon: Clock3, name: "Read the result", text: "It updates as you type. The large figure is the gap in years, months and days." },
  { icon: SlidersHorizontal, name: "Set working days", text: "Choose your weekend and add holidays if you need working days." },
  { icon: Download, name: "Keep it", text: "Copy the result, or download a report or spreadsheet." },
];

export default function DateDifferenceArticle() {
  return <div className="space-y-8 text-sm leading-7 text-[var(--color-text-secondary)]">
    <section>
      <h3 className={title}>How to use it</h3>
      <ol className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{steps.map(({ icon, name, text }, index) => <li key={name} className={card}><IconBadge icon={icon} /><div className="min-w-0"><h4 className="font-bold text-[var(--color-text-primary)]">{index + 1}. {name}</h4><p className="leading-6">{text}</p></div></li>)}</ol>
    </section>
    <section>
      <h3 className={title}>What can I use this calculator for?</h3>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{useCases.map(({ icon, tone, name, text, href, example, action }) => <li key={name} className={card}><IconBadge icon={icon} tone={tone} /><div className="min-w-0"><h4 className="font-bold text-[var(--color-text-primary)]">{name}</h4><p className="leading-6">{text}</p><a href={href} data-date-example={example} className={link}>{action}</a></div></li>)}</ul>
    </section>
    <section>
      <h3 className={title}>How days are counted</h3>
      <p>1 July to 2 July is one day between, or two days counting both dates. If the end is before the start, the totals stay positive and a note tells you. Years and months follow the calendar, so one month after 31 January is the last day of February.</p>
    </section>
    <section>
      <h3 className={title}>Working days, weekends and holidays</h3>
      <p>The working-day count includes the earlier date and leaves out the later one, unless you choose to count both. Pick a common weekend, choose your own days, or have no weekend at all. A holiday that falls on a weekend is not taken off twice, and a repeated holiday counts once. Dates that are not valid are listed so you can fix them. When you look for a date a number of working days away, counting starts from the day after (or before) your start date.</p>
    </section>
    <section>
      <h3 className={title}>Dates only, or date and time?</h3>
      <p>“Dates only” compares calendar dates and gives the same answer wherever you are. “Date &amp; time” measures exact elapsed time, using the fixed UTC offset you choose for each time. A fixed offset does not know when a place changes its clocks for daylight saving. For named places and clock changes, use the <a href="/tools/timezone-converter" className={link}>Time Zone Planning Studio</a>.</p>
    </section>
    <section>
      <h3 className={`flex items-center gap-2 ${title}`}><PackageCheck aria-hidden className="h-5 w-5" />Files you can download</h3>
      <p>A text report (Markdown), a milestones spreadsheet (CSV), a data file (JSON) and date functions for developers (JavaScript). The ZIP contains all of them.</p>
    </section>
    <section>
      <h3 className={`flex items-center gap-2 ${title}`}><ShieldCheck aria-hidden className="h-5 w-5" />Privacy</h3>
      <p>The sums and files are made in your browser. The calculator does not upload the dates or holidays you enter.</p>
    </section>
  </div>;
}
