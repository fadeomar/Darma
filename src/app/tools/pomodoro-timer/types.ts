export type TimerPhase = "focus" | "shortBreak" | "longBreak";
export type TimerStatus = "idle" | "running" | "paused";
export type SessionStatus = "completed" | "skipped";
export type PomodoroCheckLevel = "success" | "info" | "warning" | "danger";
export type AlertSound = "chime" | "bell" | "wood" | "classic";
export type PomodoroTheme = "classic" | "forest" | "ocean" | "sunrise" | "night";

export type PomodoroDurations = {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  sessionsBeforeLongBreak: number;
};

export type PomodoroConfig = PomodoroDurations & {
  autoStartBreaks: boolean;
  autoStartFocus: boolean;
  soundEnabled: boolean;
  volume: number;
  notificationsEnabled: boolean;
};

export type PomodoroPreset = {
  id: string;
  name: string;
  description: string;
  task: string;
  targetSessions: number;
  config: PomodoroConfig;
};

export type PomodoroSessionEntry = {
  id: string;
  phase: TimerPhase;
  task: string;
  taskId?: string;
  startedAt: string;
  endedAt: string;
  plannedSeconds: number;
  elapsedSeconds: number;
  status: SessionStatus;
};

/** The one timer shared by every open tab. All times are epoch milliseconds. */
export type TimerSession = {
  phase: TimerPhase;
  status: TimerStatus;
  /** Set while a session is running or paused, and reused as its history id. */
  sessionId: string | null;
  durationMs: number;
  startedAt: number | null;
  /** Set only while running. The countdown is always worked out from this. */
  dueAt: number | null;
  /** Time left while paused or idle. */
  remainingMs: number;
  /** Completed focus sessions in this cycle. Independent of the daily goal. */
  cycleDone: number;
  taskId: string | null;
  taskTitle: string;
  updatedAt: number;
  /** What just ended, so any tab (or a later visit) can explain it. */
  last: LastFinished | null;
};

export type LastFinished = {
  sessionId: string;
  phase: TimerPhase;
  endedAt: number;
  /** The end was noticed well after it happened. */
  late: boolean;
};

export type PomodoroSettings = {
  config: PomodoroConfig;
  targetSessions: number;
  presetId: string | null;
  activeTaskId: string | null;
  sound: AlertSound;
  theme: PomodoroTheme;
  showSeconds: boolean;
  keepAwake: boolean;
  shortcuts: boolean;
  favoriteHintDismissed: boolean;
};

export type PomodoroTask = {
  id: string;
  title: string;
  /** Planned focus sessions. 0 means no estimate. */
  estimate: number;
  done: boolean;
  createdAt: number;
};

export type PomodoroStats = {
  completedFocusSessions: number;
  completedBreaks: number;
  skippedSessions: number;
  focusSeconds: number;
  breakSeconds: number;
  totalEntries: number;
};

export type PomodoroCheck = {
  id: string;
  level: PomodoroCheckLevel;
  title: string;
  message: string;
};

export type PomodoroAuditReport = {
  generatedAt: string;
  task: string;
  targetSessions: number;
  phase: TimerPhase;
  status: TimerStatus;
  remainingSeconds: number;
  config: PomodoroConfig;
  today: PomodoroStats;
  history: PomodoroSessionEntry[];
  checks: PomodoroCheck[];
};
