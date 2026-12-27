import {
  Briefcase,
  CalendarPlus,
  Clock,
  Handshake,
  Layers,
  Plane,
  Repeat,
  Rocket,
  Users,
  Video,
  type LucideIcon,
} from "lucide-react";
import type { TimezoneTab } from "./types";

export type TimezoneUseCase = {
  id: string;
  title: string;
  help: string;
  icon: LucideIcon;
  mode: TimezoneTab;
  /** Loads this example. Without one, the card works on what is already entered. */
  presetId?: string;
  setsNow?: boolean;
};

export const TIMEZONE_USE_CASES: TimezoneUseCase[] = [
  { id: "now", title: "See the time in another city", help: "Sets the current time and compares your cities.", icon: Clock, mode: "comparison", setsNow: true },
  { id: "meeting", title: "Arrange an international meeting", help: "Ranks times when most people are at work.", icon: Users, mode: "planner", presetId: "mena-europe-sync" },
  { id: "interview", title: "Choose an interview time", help: "Finds a fair slot between New York and Europe.", icon: Briefcase, mode: "planner", presetId: "us-eu-interview" },
  { id: "launch", title: "Plan a product launch", help: "Shows one launch moment in every market.", icon: Rocket, mode: "comparison", presetId: "product-launch" },
  { id: "webinar", title: "Schedule a webinar", help: "Checks how a London start time suits each audience.", icon: Video, mode: "comparison", presetId: "webinar" },
  { id: "handoff", title: "Hand work between teams", help: "Lines up the end of one shift with the start of another.", icon: Handshake, mode: "comparison", presetId: "follow-the-sun-handoff" },
  { id: "travel", title: "Plan around travel", help: "Converts a local departure time for people elsewhere.", icon: Plane, mode: "comparison", presetId: "travel-arrival" },
  { id: "clock-change", title: "Check a clock change", help: "Shows what happens when a time occurs twice.", icon: Repeat, mode: "comparison", presetId: "dst-review" },
  { id: "schedule", title: "Convert a full schedule", help: "Paste a list of events and convert them together.", icon: Layers, mode: "batch" },
  { id: "calendar", title: "Create a calendar event", help: "Downloads your current plan as a calendar file.", icon: CalendarPlus, mode: "exports" },
];
