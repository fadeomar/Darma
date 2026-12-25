/**
 * Lets a page with unsaved work hold in-app navigation that is not a link click
 * (for example the search palette calling `router.push`). Links, Back and
 * reload are handled by the page itself.
 */
type Blocker = (href: string) => void;

let blocker: Blocker | null = null;

export function setNavigationBlocker(next: Blocker) {
  blocker = next;
  return () => {
    if (blocker === next) blocker = null;
  };
}

export function guardedNavigation(href: string, go: () => void) {
  if (blocker) blocker(href);
  else go();
}
