import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { setNavigationBlocker } from "@/lib/navigationGuard";

export type LeaveTarget = { href: string } | { back: true };

const GUARD = "pdfLeaveGuard";
const onGuardEntry = () => Boolean(window.history.state?.[GUARD]);

/**
 * Holds reload, close, in-app links and browser Back while there is unsaved work.
 * Reload and close can only show the browser's own prompt, and some mobile
 * browsers show none.
 */
export function useLeaveGuard(modified: boolean, onPrompt: () => void) {
  const router = useRouter();
  const [target, setTarget] = useState<LeaveTarget | null>(null);
  const dirty = useRef(modified);
  const armed = useRef(false);
  const hasPrevious = useRef(false);
  const prompt = useRef(onPrompt);

  useEffect(() => {
    dirty.current = modified;
    prompt.current = onPrompt;
  });

  // An extra entry for the same address gives Back somewhere to land first.
  useEffect(() => {
    if (!modified || armed.current) return;
    hasPrevious.current = window.history.length > 1;
    if (!onGuardEntry()) window.history.pushState({ ...window.history.state, [GUARD]: true }, "");
    armed.current = true;
  }, [modified]);

  useEffect(() => {
    const ask = (next: LeaveTarget) => {
      prompt.current();
      setTarget(next);
    };
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (!dirty.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    const click = (event: MouseEvent) => {
      if (!dirty.current || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;
      const url = new URL(link.href, window.location.href);
      // Other origins unload the page, so the browser's prompt covers them.
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      event.preventDefault();
      event.stopPropagation();
      ask({ href: url.pathname + url.search + url.hash });
    };
    const popState = () => {
      if (!armed.current || onGuardEntry()) return;
      if (dirty.current) {
        window.history.pushState({ ...window.history.state, [GUARD]: true }, "");
        ask({ back: true });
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
      if (dirty.current) ask({ href });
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
    dirty.current = false;
    const wasArmed = armed.current;
    armed.current = false;
    setTarget(null);
    if ("href" in target) router[wasArmed && onGuardEntry() ? "replace" : "push"](target.href);
    else if (hasPrevious.current) window.history.go(-2);
    else router.replace("/tools");
  }

  return { target, stay: () => setTarget(null), leave };
}
