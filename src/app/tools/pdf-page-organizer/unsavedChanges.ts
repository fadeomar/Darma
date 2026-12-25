import type { OrganizedPage } from "./pdfPages";

function sameMarks(a: OrganizedPage["marks"] = [], b: OrganizedPage["marks"] = []) {
  return a.length === b.length && a.every((mark, at) => mark === b[at] || JSON.stringify(mark) === JSON.stringify(b[at]));
}

/** Whether two arrangements would export the same document. Page ids are ignored. */
export function samePages(a: OrganizedPage[], b: OrganizedPage[]) {
  return a.length === b.length && a.every((page, at) => {
    const other = b[at];
    return page.sourceId === other.sourceId && page.index === other.index &&
      page.rotation === other.rotation && sameMarks(page.marks, other.marks);
  });
}

/**
 * True when leaving would lose work. A single opened file that is unchanged is
 * still on the person's device, and so is the last full arrangement they
 * downloaded.
 */
export function hasUnsavedChanges(
  pages: OrganizedPage[],
  sources: ReadonlyArray<{ id: string; pageCount: number }>,
  downloaded: OrganizedPage[] | null,
) {
  if (!sources.length) return false;
  if (downloaded && samePages(pages, downloaded)) return false;
  if (sources.length > 1) return true;
  const [source] = sources;
  return pages.length !== source.pageCount || pages.some((page, at) =>
    page.index !== at || page.rotation !== 0 || Boolean(page.marks?.length));
}
