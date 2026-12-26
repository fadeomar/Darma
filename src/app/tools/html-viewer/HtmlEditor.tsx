"use client";

import { useEffect, useImperativeHandle, useRef, useState, useSyncExternalStore, type Ref } from "react";
import { loader } from "@monaco-editor/react";
import type { editor } from "monaco-editor";
import Editor from "@/components/LocalMonacoEditor";

export type HtmlEditorHandle = {
  /** Resolves to null when formatting is not available. */
  format: () => Promise<string | null>;
  undo: () => void;
  redo: () => void;
};

type HtmlEditorProps = {
  handle: Ref<HtmlEditorHandle>;
  value: string;
  onChange: (value: string) => void;
  /** The whole text was swapped for something pasted, so it is a different page. */
  onReplacedByPaste: () => void;
};

function watchTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-mode"] });
  return () => observer.disconnect();
}

export default function HtmlEditor({ handle, value, onChange, onReplacedByPaste }: HtmlEditorProps) {
  const instance = useRef<editor.IStandaloneCodeEditor | null>(null);
  const fallback = useRef<HTMLTextAreaElement | null>(null);
  const pasted = useRef(onReplacedByPaste);
  const formatting = useRef(false);
  const [failed, setFailed] = useState(false);
  const dark = useSyncExternalStore(watchTheme, () => document.documentElement.dataset.mode === "dark", () => false);

  useEffect(() => { pasted.current = onReplacedByPaste; });

  useEffect(() => {
    let active = true;
    loader.init().catch((error) => { if (active && error?.type !== "cancelation") setFailed(true); });
    return () => { active = false; };
  }, []);

  const runHistory = (command: "undo" | "redo") => {
    if (instance.current) instance.current.trigger("toolbar", command, null);
    else {
      fallback.current?.focus();
      document.execCommand(command);
    }
  };

  useImperativeHandle(handle, () => ({
    format: async () => {
      const action = instance.current?.getAction("editor.action.formatDocument");
      if (!action?.isSupported()) return null;
      formatting.current = true;
      try {
        await action.run();
      } finally {
        formatting.current = false;
      }
      return instance.current?.getValue() ?? null;
    },
    undo: () => runHistory("undo"),
    redo: () => runHistory("redo"),
  }));

  if (failed) {
    return (
      <textarea
        ref={fallback}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label="HTML code"
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        dir="ltr"
        placeholder="Paste your HTML here"
        className="h-full w-full resize-none bg-[var(--color-surface-base)] p-4 font-mono text-sm text-[var(--color-text-primary)] focus-visible:shadow-[var(--focus-ring)]"
      />
    );
  }

  return (
    <Editor
      height="100%"
      language="html"
      theme={dark ? "vs-dark" : "vs"}
      value={value}
      onChange={(next) => onChange(next ?? "")}
      onMount={(mounted) => {
        instance.current = mounted;
        let lengthBefore = mounted.getModel()?.getValueLength() ?? 0;
        mounted.onDidChangeModelContent((event) => {
          const replaced = !formatting.current && lengthBefore > 0 && event.changes.some((change) => change.rangeLength >= lengthBefore && change.text.trim());
          lengthBefore = mounted.getModel()?.getValueLength() ?? 0;
          // Undo, redo and typing one character over a selection are not a new page.
          if (replaced && !event.isUndoing && !event.isRedoing && !event.isFlush && event.changes[0].text.length > 1) pasted.current();
        });
      }}
      loading={<p className="p-4 text-sm text-[var(--color-text-secondary)]">Loading the editor…</p>}
      options={{
        ariaLabel: "HTML code. Press Control and M, then Tab, to leave the editor.",
        automaticLayout: true,
        detectIndentation: true,
        dropIntoEditor: { enabled: false },
        fontSize: 14,
        formatOnPaste: false,
        formatOnType: false,
        lineNumbersMinChars: 3,
        minimap: { enabled: false },
        padding: { top: 12, bottom: 12 },
        placeholder: "Paste your HTML here",
        scrollBeyondLastLine: false,
        tabSize: 2,
        wordWrap: "on",
        // Let the page scroll once the editor reaches its end.
        scrollbar: { alwaysConsumeMouseWheel: false },
      }}
    />
  );
}
