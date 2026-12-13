const controls = [
  "button", "a[href]", "input", "textarea", "select", "summary", "iframe",
  "[contenteditable]:not([contenteditable='false'])",
  "[role='button']", "[role='link']", "[role='tab']", "[role='slider']",
  "[role='checkbox']", "[role='switch']", "[role='textbox']", "[role='combobox']",
  "[role='listbox']", "[role='menuitem']", "[data-rtp-control='true']",
].join(",");

export function keyboardControl(target: Element) {
  return target.closest(controls);
}

export function ownsArenaKey(event: KeyboardEvent, arena: Element | null | undefined) {
  if (!arena || event.defaultPrevented || event.isComposing || event.ctrlKey ||
    event.altKey || event.metaKey || !(event.target instanceof Element)) return false;
  if (!arena.contains(event.target) || event.target.closest("dialog, [role='dialog']") ||
    document.querySelector("dialog:modal, [role='dialog'][aria-modal='true']")) return false;
  const control = keyboardControl(event.target);
  return !control || control === arena || control.hasAttribute("data-arena-key-target");
}

export function ownsGameKey(event: KeyboardEvent) {
  const arena = event.target instanceof Element ? event.target.closest("[data-game-keyboard-arena]") : null;
  return !arena?.hasAttribute("data-game-keyboard-disabled") && ownsArenaKey(event, arena);
}
