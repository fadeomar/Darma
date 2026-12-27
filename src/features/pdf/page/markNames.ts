import type { PageMark } from "./pageMarks";

export function markName(mark: PageMark) {
  if (mark.kind === "highlight") return mark.label ?? "Highlight";
  if (mark.kind !== "text") return mark.label;
  const text = mark.text.replace(/\s+/g, " ").trim();
  return text ? `Text: ${text.length > 40 ? `${text.slice(0, 40)}…` : text}` : "New text";
}
