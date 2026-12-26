"use client";

import { useCallback, useEffect, useState, type RefObject } from "react";

/**
 * Fills the window with one panel, without moving it in the page: moving a frame
 * reloads it. The browser's own full screen is not used because iPhones lack it.
 */
export function useFullscreen(panel: RefObject<HTMLElement | null>, trigger: RefObject<HTMLElement | null>) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const element = panel.current;
    if (!open || !element) return;

    // Everything outside the panel is covered, so keep focus and screen readers out of it.
    const covered: Element[] = [];
    for (let node: Element = element; node.parentElement && node !== document.body; node = node.parentElement) {
      for (const sibling of node.parentElement.children) {
        if (sibling === node || sibling.hasAttribute("inert") || /^(?:SCRIPT|STYLE)$/.test(sibling.tagName)) continue;
        sibling.setAttribute("inert", "");
        covered.push(sibling);
      }
    }
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    // The top layer puts the panel above the site header, whatever it sits inside.
    const topLayer = typeof element.showPopover === "function";
    if (topLayer) {
      element.setAttribute("popover", "manual");
      element.showPopover();
    }
    trigger.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKeyDown);

    const opener = trigger.current;
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (topLayer) {
        if (element.matches(":popover-open")) element.hidePopover();
        element.removeAttribute("popover");
      }
      document.body.style.overflow = overflow;
      covered.forEach((sibling) => sibling.removeAttribute("inert"));
      opener?.focus();
    };
  }, [open, panel, trigger]);

  return [open, useCallback(() => setOpen((value) => !value), [])] as const;
}
