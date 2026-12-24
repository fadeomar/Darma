
"use client";

import React, { useMemo, useSyncExternalStore } from "react";
import ResizableContainer from "@/components/ResizableContainer";
import type { ManagedElementInfo } from "@/features/elements/domain/element";
import { buildIframeDoc } from "@/features/elements/utils/buildIframeDoc";
import { buildProjectDocument } from "@/features/explore-projects/preview/buildProjectDocument";
import { PROJECT_SANDBOX } from "@/features/explore-projects/preview/policy";

/**
 * Bundled projects are reviewed in the repository, and a few use dialogs,
 * downloads and outside links. They still get an opaque origin: never add
 * allow-same-origin here, or project code would run as Darma.
 */
const BUNDLED_SANDBOX = `${PROJECT_SANDBOX} allow-modals allow-downloads allow-popups allow-popups-to-escape-sandbox`;

const noSubscription = () => () => {};

type Props = {
  html: string;
  css: string;
  js: string;
  /** Set for projects from the Explore Project Manager, which run under a stricter policy. */
  managed?: ManagedElementInfo;
  onWidthChange?: (width: number) => void;
  className?: string;
};

export default function IframePreview({ html, css, js, managed, onWidthChange, className = "" }: Props) {
  // The policy names this site's address, which only the browser knows for certain.
  const origin = useSyncExternalStore(noSubscription, () => window.location.origin, () => null);
  const srcDoc = useMemo(() => {
    if (!managed) return buildIframeDoc({ html, css, js });
    if (!origin) return "";
    return buildProjectDocument(
      { html, css, js, scriptType: managed.scriptType },
      { contentBaseUrl: `${origin}${managed.contentBasePath}`, includeBase: true },
    );
  }, [html, css, js, managed, origin]);

  const handleSizeChange = (size: { width: number; height: number }) => {
    onWidthChange?.(size.width);
  };

  return (
    <section className={["w-full max-w-full", className].join(" ")}>
      <div className="mb-2 flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-overlay)] px-3 py-2 shadow-[var(--shadow-xs)]">
        <p className="font-mono text-xs font-bold uppercase tracking-[0.12em] text-[var(--color-text-tertiary)]">Live preview</p>
        <p className="text-xs text-[var(--color-text-tertiary)]">Drag corner to resize</p>
      </div>
      <ResizableContainer onSizeChange={handleSizeChange}>
        <div className="h-full rounded-[var(--radius-lg)] border border-[var(--color-preview-border)] bg-[var(--color-preview-bg)] p-1">
          <iframe
            srcDoc={srcDoc}
            sandbox={managed ? PROJECT_SANDBOX : BUNDLED_SANDBOX}
            allow="clipboard-write"
            className={`h-full w-full rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] ${managed ? "bg-white" : "bg-[var(--color-preview-bg)]"}`}
            title="Element Preview"
          />
        </div>
      </ResizableContainer>
    </section>
  );
}
