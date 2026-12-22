"use client";

import { loader } from "@monaco-editor/react";

if (typeof window !== "undefined") {
  // Blob workers need an absolute URL to load language services.
  loader.config({ paths: { vs: new URL("/monaco/vs", window.location.origin).href } });
}

export { default } from "@monaco-editor/react";
export type { OnMount } from "@monaco-editor/react";
