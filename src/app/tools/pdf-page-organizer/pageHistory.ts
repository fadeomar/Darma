import type { OrganizedPage } from "./pdfPages";

export type PageHistory = { past: OrganizedPage[][]; present: OrganizedPage[]; future: OrganizedPage[][] };

export type PageHistoryAction =
  | { type: "edit"; update: (pages: OrganizedPage[]) => OrganizedPage[] }
  | { type: "append"; pages: OrganizedPage[] }
  | { type: "undo" }
  | { type: "redo" };

const LIMIT = 40;

export const emptyHistory: PageHistory = { past: [], present: [], future: [] };

export function pageHistory(state: PageHistory, action: PageHistoryAction): PageHistory {
  const { past, present, future } = state;
  switch (action.type) {
    case "edit": {
      const next = action.update(present);
      if (next === present) return state;
      return { past: [...past.slice(1 - LIMIT), present], present: next, future: [] };
    }
    case "append": {
      // Added files survive undo and redo, so they join every snapshot.
      const add = (pages: OrganizedPage[]) => [...pages, ...action.pages];
      return { past: past.map(add), present: add(present), future: future.map(add) };
    }
    case "undo": {
      const previous = past.at(-1);
      return previous ? { past: past.slice(0, -1), present: previous, future: [present, ...future] } : state;
    }
    case "redo": {
      const [next, ...rest] = future;
      return next ? { past: [...past, present], present: next, future: rest } : state;
    }
  }
}
