import { describe, expect, it } from "vitest";
import type { PageMark } from "@/features/pdf/page/pageMarks";
import type { OrganizedPage } from "./pdfPages";
import { hasUnsavedChanges } from "./unsavedChanges";

const page = (index: number, extra: Partial<OrganizedPage> = {}): OrganizedPage => ({ id: `a-${index}`, sourceId: "a", index, rotation: 0, ...extra });
const one = [{ id: "a", pageCount: 2 }];
const original = [page(0), page(1)];
const mark = { id: "m", kind: "highlight", angle: 0, box: [0, 0, 10, 10], rect: { x: 0, y: 0, width: 0.5, height: 0.5 }, color: "#ffeb3b", opacity: 0.3 } as const satisfies PageMark;

describe("hasUnsavedChanges", () => {
  it("is clean with nothing open or one untouched file", () => {
    expect(hasUnsavedChanges([], [], null)).toBe(false);
    expect(hasUnsavedChanges(original, one, null)).toBe(false);
  });

  it("notices order, rotation, removal, marks and merging", () => {
    expect(hasUnsavedChanges([page(1), page(0)], one, null)).toBe(true);
    expect(hasUnsavedChanges([page(0, { rotation: 90 }), page(1)], one, null)).toBe(true);
    expect(hasUnsavedChanges([page(0)], one, null)).toBe(true);
    expect(hasUnsavedChanges([], one, null)).toBe(true);
    expect(hasUnsavedChanges([page(0, { marks: [mark] }), page(1)], one, null)).toBe(true);
    expect(hasUnsavedChanges(original, [...one, { id: "b", pageCount: 1 }], null)).toBe(true);
  });

  it("is clean after a full download until the next edit", () => {
    const edited = [page(1, { marks: [mark] }), page(0)];
    expect(hasUnsavedChanges(edited, one, edited)).toBe(false);
    expect(hasUnsavedChanges([page(1, { marks: [{ ...mark }] }), page(0)], one, edited)).toBe(false);
    expect(hasUnsavedChanges([page(1, { marks: [{ ...mark, opacity: 0.6 }] }), page(0)], one, edited)).toBe(true);
    expect(hasUnsavedChanges(original, one, edited)).toBe(false);
  });

  it("stays dirty after a partial download", () => {
    const edited = [page(1), page(0)];
    expect(hasUnsavedChanges(edited, one, null)).toBe(true);
    expect(hasUnsavedChanges(edited, one, [page(1)])).toBe(true);
  });
});
