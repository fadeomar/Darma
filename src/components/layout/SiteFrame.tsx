"use client";

import { usePathname } from "next/navigation";
import type { ComponentProps, ReactNode } from "react";
import { GlobalSearchProvider } from "@/features/search/components/GlobalSearchOverlay";
import { RouteMotion } from "@/components/motion";
import { isStandaloneToolRoute } from "./standaloneToolRoute";

export default function SiteFrame({
  children, header, footer, entities,
}: {
  children: ReactNode;
  header: ReactNode;
  footer: ReactNode;
  entities: ComponentProps<typeof GlobalSearchProvider>["entities"];
}) {
  const pathname = usePathname();

  // A document-sized editor owns the viewport and its keyboard interactions.
  if (isStandaloneToolRoute(pathname)) {
    return <main id="main-content" data-standalone-tool className="h-dvh overflow-hidden">{children}</main>;
  }

  return (
    <GlobalSearchProvider entities={entities}>
      <a href="#main-content" className="darma-skip-link">Skip to main content</a>
      <div className="flex min-h-screen flex-col bg-[var(--color-app-bg)] text-[var(--color-text-primary)]">
        {header}
        <main id="main-content" className="flex-1" tabIndex={-1}><RouteMotion>{children}</RouteMotion></main>
        {footer}
      </div>
    </GlobalSearchProvider>
  );
}
