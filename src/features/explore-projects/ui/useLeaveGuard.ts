"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type NavigateEventLike = Event & { navigationType?: string; destination?: { url: string } };

/**
 * Stops unsaved work being lost. Closing or reloading the tab uses the
 * browser's own prompt. Links inside Darma (sidebar, header, other projects)
 * are held until the administrator decides. Browsers without the Navigation
 * API cannot hold the Back button; the recovery copy covers that case.
 */
export function useLeaveGuard(dirty: boolean) {
  const router = useRouter();
  const [pending, setPending] = useState<{ href: string; isBack: boolean } | null>(null);
  const allowed = useRef(false);

  useEffect(() => {
    if (!dirty) return;
    allowed.current = false;

    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (allowed.current) return;
      event.preventDefault();
      event.returnValue = "";
    };

    const onClick = (event: MouseEvent) => {
      if (allowed.current || event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      event.preventDefault();
      event.stopPropagation();
      setPending({ href: url.pathname + url.search + url.hash, isBack: false });
    };

    const onNavigate = (event: Event) => {
      const { navigationType, destination } = event as NavigateEventLike;
      if (allowed.current || navigationType !== "traverse" || !event.cancelable || !destination) return;
      if (new URL(destination.url).pathname === window.location.pathname) return;
      event.preventDefault();
      setPending({ href: destination.url, isBack: true });
    };

    const navigation = (window as unknown as { navigation?: EventTarget }).navigation;
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    navigation?.addEventListener("navigate", onNavigate);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
      navigation?.removeEventListener("navigate", onNavigate);
    };
  }, [dirty]);

  const leave = useCallback(() => {
    if (!pending) return;
    allowed.current = true;
    setPending(null);
    if (pending.isBack) window.history.back();
    else router.push(pending.href);
  }, [pending, router]);

  return { isLeaving: pending !== null, leave, stay: useCallback(() => setPending(null), []) };
}
