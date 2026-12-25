import { describe, expect, it } from "vitest";
import { applyDraft, findFreeRect, rectFromPoints, resizeByHandle, moveMarkRect, moveOnScreen, pdfMarkPlacement, rectInFrame, rotatePoint, type MarkRect, type PageMark } from "./pageMarks";

const mark: PageMark = {
  id: "sample",
  kind: "highlight",
  color: "#ffd100",
  opacity: 0.35,
  angle: 0,
  box: [15, 25, 215, 425],
  rect: { x: 0.25, y: 0.25, width: 0.25, height: 0.125 },
};

describe("applying a draft", () => {
  const text = (value: string, id = "t"): PageMark => ({
    id, kind: "text", text: value, fontSize: 14, color: "#121826", align: "left", png: "", label: value,
    angle: 0, box: [0, 0, 200, 400], rect: { x: 0, y: 0, width: 0.25, height: 0.05 },
  });

  it("adds a new mark last and replaces a changed one in place", () => {
    expect(applyDraft([mark], { mark: text("New"), isNew: true })).toEqual([mark, text("New")]);
    expect(applyDraft([text("Old"), mark], { mark: text("Changed"), isNew: false })).toEqual([text("Changed"), mark]);
  });

  it("never keeps an empty text box", () => {
    expect(applyDraft([mark], { mark: text("  "), isNew: true })).toEqual([mark]);
    expect(applyDraft([mark, text("Old")], { mark: text(""), isNew: false })).toEqual([mark]);
  });
});

describe("PDF mark geometry", () => {
  it("maps the visible crop and the screen's top-left origin into PDF coordinates", () => {
    expect(pdfMarkPlacement(mark)).toEqual({ x: 65, y: 275, width: 50, height: 50 });
  });

  it("maps all quarter turns and uses the right physical dimensions", () => {
    expect(pdfMarkPlacement({ ...mark, angle: 90 })).toEqual({ x: 90, y: 125, width: 100, height: 25 });
    expect(pdfMarkPlacement({ ...mark, angle: 180 })).toEqual({ x: 165, y: 175, width: 50, height: 50 });
    expect(pdfMarkPlacement({ ...mark, angle: 270 })).toEqual({ x: 140, y: 325, width: 100, height: 25 });
    expect(rotatePoint(rotatePoint({ x: 0.25, y: 0.125 }, 90), -90)).toEqual({ x: 0.25, y: 0.125 });
  });

  it("keeps dragged marks within the page", () => {
    expect(moveMarkRect(mark.rect, { x: -2, y: 2 })).toEqual({ x: 0, y: 0.875, width: 0.25, height: 0.125 });
  });
});

describe("placing new marks", () => {
  const overlap = (a: MarkRect, b: MarkRect) =>
    a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

  it("keeps twenty new marks apart and on the page", () => {
    const placed: MarkRect[] = [];
    for (let index = 0; index < 20; index += 1) {
      const rect = findFreeRect({ width: 0.32, height: 0.045 }, placed, { x: 0.08, y: 0.18 });
      expect(placed.some((other) => overlap(rect, other))).toBe(false);
      expect(rect.x + rect.width).toBeLessThanOrEqual(1);
      expect(rect.y + rect.height).toBeLessThanOrEqual(1);
      placed.push(rect);
    }
  });

  it("does not stack exactly when the page is full", () => {
    const full = [{ x: 0, y: 0, width: 1, height: 1 }];
    const first = findFreeRect({ width: 0.3, height: 0.1 }, full, { x: 0.1, y: 0.1 });
    const second = findFreeRect({ width: 0.3, height: 0.1 }, [...full, first], { x: 0.1, y: 0.1 });
    expect(second).not.toEqual(first);
  });

  it("reads and moves a mark in the frame of a page rotated after it was added", () => {
    expect(rectInFrame(mark, 90)).toEqual({ x: 0.625, y: 0.25, width: 0.125, height: 0.25 });
    const moved = rectInFrame({ angle: 0, rect: moveOnScreen(mark, 90, { x: 0.125, y: 0 }) }, 90);
    expect(moved.x).toBe(0.75);
    expect(moved.y).toBe(0.25);
  });
});

describe("resizing and drawing", () => {
  const rect = { x: 0.2, y: 0.2, width: 0.4, height: 0.1 };

  it("changes width and height independently from edge handles", () => {
    const wider = resizeByHandle(rect, { x: 1, y: 0 }, { x: 0.1, y: 0.5 }, false);
    expect(wider.width).toBeCloseTo(0.5);
    expect(wider.height).toBe(0.1);
    const taller = resizeByHandle(rect, { x: 0, y: -1 }, { x: 0.5, y: -0.05 }, false);
    expect(taller.y).toBeCloseTo(0.15);
    expect(taller.height).toBeCloseTo(0.15);
    expect(taller.width).toBe(0.4);
  });

  it("keeps proportions from a corner and stays on the page", () => {
    const grown = resizeByHandle(rect, { x: 1, y: 1 }, { x: 5, y: 0 }, true);
    expect(grown.width / grown.height).toBeCloseTo(4);
    expect(grown.x + grown.width).toBeLessThanOrEqual(1);
    expect(grown.y + grown.height).toBeLessThanOrEqual(1);
    const shrunk = resizeByHandle(rect, { x: -1, y: -1 }, { x: 5, y: 5 }, true);
    expect(shrunk.width / shrunk.height).toBeCloseTo(4);
    expect(shrunk.x + shrunk.width).toBeCloseTo(0.6);
    expect(shrunk.height).toBeGreaterThan(0);
  });

  it("builds a rectangle from a drag in any direction, clipped to the page", () => {
    expect(rectFromPoints({ x: 0.5, y: 1.4 }, { x: -0.1, y: 0.5 })).toEqual({ x: 0, y: 0.5, width: 0.5, height: 0.5 });
  });
});
