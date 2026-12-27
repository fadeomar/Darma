"use client";

import { useEffect, useRef, useState } from "react";

export type DropState = "idle" | "ready" | "rejected";

/** Browsers name the file types during a drag, or leave them blank. Only a clear mismatch is rejected. */
function onlyOtherFiles(items: DataTransferItemList, type: string) {
  const files = Array.from(items).filter((item) => item.kind === "file");
  return files.length > 0 && files.every((item) => item.type && !item.type.startsWith(type));
}

/**
 * Accepts files dropped anywhere in the window. A file that misses the drop area
 * would otherwise make the browser open it and replace the page.
 */
export function useFileDrop(accepting: boolean, onFiles: (files: File[]) => void, type = "application/pdf") {
  const [state, setState] = useState<DropState>("idle");
  const latest = useRef({ accepting, onFiles });
  useEffect(() => { latest.current = { accepting, onFiles }; });

  useEffect(() => {
    const over = (event: DragEvent) => {
      const data = event.dataTransfer;
      if (!data?.types.includes("Files")) return;
      event.preventDefault();
      data.dropEffect = latest.current.accepting ? "copy" : "none";
      setState(!latest.current.accepting ? "idle" : onlyOtherFiles(data.items, type) ? "rejected" : "ready");
    };
    const leave = (event: DragEvent) => {
      // Without a related target the pointer has left the window, or the drag was cancelled.
      if (!event.relatedTarget) setState("idle");
    };
    const drop = (event: DragEvent) => {
      if (!event.dataTransfer?.types.includes("Files")) return;
      event.preventDefault();
      setState("idle");
      if (latest.current.accepting) latest.current.onFiles(Array.from(event.dataTransfer.files));
    };
    window.addEventListener("dragover", over);
    window.addEventListener("dragleave", leave);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragover", over);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("drop", drop);
    };
  }, [type]);

  return state;
}
