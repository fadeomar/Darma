const REGION = "data-announcer";

/**
 * Reads a short message to screen reader users without adding anything to the calling component's layout.
 * Inside a dialog the message is placed in that dialog, because the page behind a modal is ignored.
 */
export function announce(message: string, from?: Element | null) {
  if (typeof document === "undefined") return;
  const container = from?.closest("dialog, [role='dialog'], [role='alertdialog']") ?? document.body;
  let region = [...container.children].find((child) => child.hasAttribute(REGION));
  if (!region) {
    region = document.createElement("div");
    region.setAttribute(REGION, "");
    region.setAttribute("role", "status");
    region.className = "sr-only";
    container.append(region);
  }
  const target = region;
  // Clear first, so the same message is read again, and give a new region time to be noticed.
  target.textContent = "";
  window.setTimeout(() => { target.textContent = message; }, 100);
}
