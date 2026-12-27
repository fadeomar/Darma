export type TimezoneGroup = "Americas" | "Europe" | "Middle East / Africa" | "Asia-Pacific" | "UTC";

export type TimezoneOption = {
  zone: string;
  label: string;
  city: string;
  flag: string;
  group: TimezoneGroup;
  /** Extra search words: country, nearby cities, common abbreviations, older identifiers. */
  keywords?: string;
};

export type ClockFormat = "12" | "24";

export type WorkingHours = { start: string; end: string };

/** Zones that keep different hours from the shared working window. */
export type ZoneWorkingHours = Record<string, WorkingHours>;

export type ZoneDisplay = {
  date: string;
  dateKey: string;
  time: string;
  time24: string;
  offset: string;
  offsetMinutes: number;
  abbreviation: string;
  dayDiff: number;
};

export type ZonedDateTimeResolution =
  | { ok: true; status: "empty" }
  | {
      ok: true;
      status: "valid";
      date: Date;
      ambiguous: boolean;
      alternatives: string[];
      sourceOffset: string;
    }
  | {
      ok: false;
      status: "invalid" | "nonexistent";
      message: string;
    };

export type AvailabilityStatus = "inside" | "partial" | "outside" | "unavailable";

export type ZoneComparisonRow = {
  zone: string;
  label: string;
  city: string;
  flag: string;
  start: ZoneDisplay;
  end: ZoneDisplay;
  offsetDifferenceMinutes: number;
  offsetDifferenceLabel: string;
  availability: AvailabilityStatus;
  availabilityLabel: string;
  workingStart: string;
  workingEnd: string;
};

export type CandidateSlot = {
  date: Date;
  iso: string;
  sourceLabel: string;
  source: ZoneDisplay;
  insideCount: number;
  partialCount: number;
  outsideCount: number;
  score: number;
  distanceMinutes: number;
  rows: ZoneComparisonRow[];
};

export type BatchConversion = {
  zone: string;
  city: string;
  date: string;
  dateKey: string;
  time: string;
  time24: string;
  offset: string;
  dayDiff: number;
};

export type BatchTimezoneRow = {
  line: number;
  raw: string;
  label: string;
  dateValue: string;
  timeValue: string;
  sourceZone: string;
  ok: boolean;
  iso?: string;
  ambiguous?: boolean;
  /** Set when the row itself says which repeated time it means. */
  dstChoice?: "earlier" | "later";
  alternatives?: string[];
  conversions: BatchConversion[];
  error?: string;
};

/** A slice of a long schedule that is small enough to convert in one go. */
export type BatchPart = {
  text: string;
  firstLine: number;
  lastLine: number;
  rowCount: number;
};

export type TimezoneCheckLevel = "success" | "info" | "warning" | "danger";

export type TimezoneCheck = {
  id: string;
  level: TimezoneCheckLevel;
  title: string;
  message: string;
};

export type TimezoneTab = "comparison" | "planner" | "batch" | "exports";

export type TimezonePreset = {
  id: string;
  label: string;
  description: string;
  icon: string;
  dateValue: string;
  timeValue: string;
  sourceZone: string;
  targetZones: string[];
  durationMinutes: number;
  workingStart: string;
  workingEnd: string;
  /** How to pick the next useful date. Defaults to the same weekday in a later year. */
  recurrence?: "new-year" | "eu-autumn-change" | "us-autumn-change";
};

export type TimezoneAuditReport = {
  generatedAt: string;
  source: {
    date: string;
    time: string;
    zone: string;
    resolvedIso: string | null;
    ambiguous: boolean;
    alternatives: string[];
  };
  planning: {
    durationMinutes: number;
    workingStart: string;
    workingEnd: string;
    zoneWorkingHours: ZoneWorkingHours;
    targetZones: string[];
    searchRangeHours: number;
    searchStepMinutes: number;
  };
  comparison: ZoneComparisonRow[];
  candidateSlots: Array<Omit<CandidateSlot, "rows" | "date" | "source">>;
  batchPart: { part: number; parts: number; firstLine: number; lastLine: number } | null;
  batch: BatchTimezoneRow[];
  checks: TimezoneCheck[];
};
