import { describe, expect, it } from "vitest";
import { emptyHistory, pageHistory, type PageHistory } from "./pageHistory";

const page = (id: string) => ({ id, sourceId: "s", index: 0, rotation: 0 });
const ids = (state: PageHistory) => state.present.map((entry) => entry.id);

describe("page history", () => {
  const start = pageHistory(emptyHistory, { type: "append", pages: [page("a"), page("b")] });
  const removed = pageHistory(start, { type: "edit", update: (pages) => pages.slice(1) });

  it("undoes and redoes an edit", () => {
    const undone = pageHistory(removed, { type: "undo" });
    expect(ids(undone)).toEqual(["a", "b"]);
    expect(ids(pageHistory(undone, { type: "redo" }))).toEqual(["b"]);
  });

  it("drops redo after a new edit and ignores edits that change nothing", () => {
    const undone = pageHistory(removed, { type: "undo" });
    expect(pageHistory(undone, { type: "edit", update: (pages) => pages })).toBe(undone);
    expect(pageHistory(undone, { type: "edit", update: (pages) => [...pages].reverse() }).future).toEqual([]);
  });

  it("keeps newly added files in every snapshot", () => {
    const more = pageHistory(pageHistory(removed, { type: "undo" }), { type: "append", pages: [page("c")] });
    expect(ids(more)).toEqual(["a", "b", "c"]);
    expect(ids(pageHistory(more, { type: "redo" }))).toEqual(["b", "c"]);
  });
});
