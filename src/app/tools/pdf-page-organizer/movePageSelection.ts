export type PageDestination =
  | { placement: "start" | "end" }
  | { placement: "before" | "after"; pageId: string };

export function movePageSelection<Page extends { id: string }>(
  pages: Page[],
  selection: ReadonlySet<string>,
  destination: PageDestination,
) {
  const moved = pages.filter((page) => selection.has(page.id));
  if (!moved.length) return pages;

  const remaining = pages.filter((page) => !selection.has(page.id));
  let position = destination.placement === "start" ? 0 : remaining.length;
  if ("pageId" in destination) {
    const anchor = remaining.findIndex((page) => page.id === destination.pageId);
    if (anchor < 0) return null;
    position = anchor + (destination.placement === "after" ? 1 : 0);
  }

  const result = [...remaining.slice(0, position), ...moved, ...remaining.slice(position)];
  return result.every((page, index) => page.id === pages[index].id) ? pages : result;
}
