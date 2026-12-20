"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { isSeparateEditorOrigin } from "./appUrl";

const subscribe = () => () => {};
const browserOrigin = () => window.location.origin;
const serverOrigin = () => "";

export default function MiniPaintFrame({ appUrl }: { appUrl: string | null }) {
  const origin = useSyncExternalStore(subscribe, browserOrigin, serverOrigin);
  if (appUrl && !origin) {
    return <p role="status" className="sr-only">Loading miniPaint</p>;
  }
  if (!appUrl || !isSeparateEditorOrigin(appUrl, origin)) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
        <h2 className="text-lg font-semibold">miniPaint is not configured</h2>
        <p className="max-w-md text-sm">The editor needs a separate, trusted static origin before it can be opened.</p>
        <Link href="/tools" className="underline">Back to Tools</Link>
      </div>
    );
  }
  return (
    <iframe
      title="miniPaint image editor"
      src={appUrl}
      className="block h-full w-full border-0"
      sandbox="allow-scripts allow-same-origin allow-downloads allow-forms allow-modals allow-popups"
      allow="camera; clipboard-read; clipboard-write"
      referrerPolicy="no-referrer"
    />
  );
}
