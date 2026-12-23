import { describe, expect, it } from "vitest";
import { movePageSelection } from "./movePageSelection";

const pages = Array.from({ length: 24 }, (_, index) => ({ id: String(index + 1) }));
const ids = (result: typeof pages | null) => result?.map((page) => Number(page.id));

describe("move PDF page selection", () => {
  it("moves pages 12–18 after the original page 3 without reversing them", () => {
    const selected = new Set(pages.slice(11, 18).map(({ id }) => id));
    const result = movePageSelection(pages, selected, { placement: "after", pageId: "3" });
    expect(ids(result)?.slice(0, 11)).toEqual([1, 2, 3, 12, 13, 14, 15, 16, 17, 18, 4]);
    expect(result).toHaveLength(pages.length);
  });

  it("anchors to the original page ID when moving down with gaps in selection", () => {
    const result = movePageSelection(pages.slice(0, 6), new Set(["1", "4"]), { placement: "before", pageId: "6" });
    expect(ids(result)).toEqual([2, 3, 5, 1, 4, 6]);
  });

  it("supports both ends and retains the same array for no-op moves", () => {
    const source = pages.slice(0, 4);
    expect(ids(movePageSelection(source, new Set(["2", "4"]), { placement: "start" }))).toEqual([2, 4, 1, 3]);
    expect(ids(movePageSelection(source, new Set(["1"]), { placement: "end" }))).toEqual([2, 3, 4, 1]);
    expect(movePageSelection(source, new Set(["1"]), { placement: "before", pageId: "2" })).toBe(source);
    expect(movePageSelection(source, new Set(), { placement: "end" })).toBe(source);
  });

  it("rejects destinations inside the selection and unknown anchors", () => {
    expect(movePageSelection(pages, new Set(["3"]), { placement: "after", pageId: "3" })).toBeNull();
    expect(movePageSelection(pages, new Set(["3"]), { placement: "before", pageId: "25" })).toBeNull();
  });
});
