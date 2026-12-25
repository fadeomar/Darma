import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { setNavigationBlocker } from "@/lib/navigationGuard";

export type LeaveTarget = { href: string } | { back: true };

const GUARD = "pdfLeaveGuard";
const onGuardEntry = () => Boolean(window.history.state?.[GUARD]);

/**
 * Holds reload, close, in-app links and browser Back while there is unsaved work.
 * Reload and close can only show the browser's own prompt, and some mobile
 * browsers show none. Asking changes nothing else on the page, so choosing to
 * stay returns people to exactly what they were doing.
 */
export function useLeaveGuard(modified: boolean) {
  const router = useRouter();
  const [target, setTarget] = useState<LeaveTarget | null>(null);
  const dirty = useRef(modified);
  const armed = useRef(false);
  const hasPrevious = useRef(false);
  // The person has confirmed, and the next page is still loading.
  const leaving = useRef(false);

  // Layout effects, so there is no gap between a change showing and being protected.
  useLayoutEffect(() => { dirty.current = modified; });

  // An extra entry for the same address gives Back somewhere to land first.
  useLayoutEffect(() => {
    if (!modified || armed.current) return;
    if (!onGuardEntry()) window.history.pushState({ ...window.history.state, [GUARD]: true }, "");
    armed.current = true;
  }, [modified]);

  useEffect(() => {
    const blocked = () => dirty.current && !leaving.current;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (!blocked()) return;
      event.preventDefault();
      event.returnValue = "";
    };
    const click = (event: MouseEvent) => {
      if (!blocked() || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;
      const url = new URL(link.href, window.location.href);
      // Other origins unload the page, so the browser's prompt covers them.
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      event.preventDefault();
      event.stopPropagation();
      setTarget({ href: url.pathname + url.search + url.hash });
    };
    const popState = (event: PopStateEvent) => {
      if (!armed.current || onGuardEntry()) return;
      // Following a link to a place on this page also lands here, with no state.
      if (!event.state) return;
      if (dirty.current) {
        window.history.pushState({ ...window.history.state, [GUARD]: true }, "");
        // Pushing dropped any forward entries, so the length now counts back from here.
        hasPrevious.current = window.history.length > 2;
        setTarget({ back: true });
      } else {
        // Nothing to lose: finish the Back the person asked for.
        armed.current = false;
        window.history.back();
      }
    };

    window.addEventListener("beforeunload", beforeUnload);
    // Capture on window runs before Next's link handler.
    window.addEventListener("click", click, true);
    window.addEventListener("popstate", popState);
    const release = setNavigationBlocker((href) => {
      if (blocked()) setTarget({ href });
      else router.push(href);
    });
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      window.removeEventListener("click", click, true);
      window.removeEventListener("popstate", popState);
      release();
    };
  }, [router]);

  function leave() {
    if (!target) return;
    leaving.current = true;
    // If the next page never arrives, protect the work again.
    window.setTimeout(() => {
      leaving.current = false;
      armed.current = onGuardEntry();
    }, 10_000);
    const wasArmed = armed.current;
    armed.current = false;
    setTarget(null);
    if ("href" in target) router[wasArmed && onGuardEntry() ? "replace" : "push"](target.href);
    else if (hasPrevious.current) window.history.go(-2);
    else router.replace("/tools");
  }

  return { target, stay: () => setTarget(null), leave };
}
