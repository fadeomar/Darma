import { useEffect, useRef, type RefObject } from "react";

/**
 * Stops the browser reading a one-finger stroke as a scroll or fling. Without
 * this, Chrome can spend the next tap on "stopping the fling", so the button
 * pressed straight after drawing does nothing. Pointer events still arrive.
 */
export function useNoTouchGestures(ref: RefObject<HTMLElement | null>, active: () => boolean) {
  const isActive = useRef(active);
  useEffect(() => { isActive.current = active; });
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    // React's own touch listeners are passive, so they cannot do this.
    const block = (event: TouchEvent) => {
      if (event.touches.length === 1 && event.cancelable && isActive.current()) event.preventDefault();
    };
    element.addEventListener("touchmove", block, { passive: false });
    return () => element.removeEventListener("touchmove", block);
  }, [ref]);
}
