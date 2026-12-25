"use client";

import { useEffect, useRef, useState } from "react";
import type { editor } from "monaco-editor";
import { ClipboardPaste, Copy, Eraser, Maximize2, Redo2, Undo2 } from "lucide-react";

import Editor, { type OnMount } from "@/components/LocalMonacoEditor";
import { Button, Tabs } from "@/components/ui";
import type { ProjectSource } from "../domain/types";

type CodeTab = "html" | "css" | "js";

const TABS: Array<{ value: CodeTab; label: string; language: string; file: string }> = [
  { value: "html", label: "HTML", language: "html", file: "index.html" },
  { value: "css", label: "CSS", language: "css", file: "style.css" },
  { value: "js", label: "JavaScript", language: "javascript", file: "script.js" },
];

export function ProjectCodeEditor({
  modelKey,
  source,
  onChange,
  readOnly,
}: {
  /** Separates undo history between projects. */
  modelKey: string;
  source: ProjectSource;
  onChange: (change: Partial<ProjectSource>) => void;
  readOnly: boolean;
}) {
  const [tab, setTab] = useState<CodeTab>("html");
  const [notice, setNotice] = useState("");
  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null);
  const monacoRef = useRef<Parameters<OnMount>[1] | null>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const current = TABS.find((item) => item.value === tab) ?? TABS[0];

  // Each tab keeps its own model (and so its undo history) until the editor closes.
  useEffect(
    () => () => {
      for (const model of monacoRef.current?.editor.getModels() ?? []) {
        if (model.uri.path.includes(`/${modelKey}/`)) model.dispose();
      }
    },
    [modelKey],
  );

  const run = (command: "undo" | "redo") => {
    editorRef.current?.focus();
    editorRef.current?.trigger("toolbar", command, null);
  };

  /** Goes through the editor, so Undo can bring the old code back. */
  const replaceAll = (text: string) => {
    const instance = editorRef.current;
    const model = instance?.getModel();
    if (!instance || !model) return;
    instance.pushUndoStop();
    instance.executeEdits("toolbar", [{ range: model.getFullModelRange(), text }]);
    instance.pushUndoStop();
    instance.focus();
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(source[tab]);
      setNotice(`${current.label} copied.`);
    } catch {
      setNotice("Your browser blocked copying. Select the code and press Ctrl+C or Cmd+C.");
    }
  };

  const paste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text) {
        setNotice("The clipboard has no text to paste.");
        return;
      }
      replaceAll(text);
      setNotice(`${current.label} replaced with the clipboard. Undo brings the old code back.`);
    } catch {
      setNotice("Your browser blocked pasting. Click in the editor and press Ctrl+V or Cmd+V.");
    }
  };

  return (
    <div ref={frameRef} className="flex h-[clamp(26rem,68dvh,46rem)] flex-col overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-surface-overlay)] [&:fullscreen]:h-dvh [&:fullscreen]:rounded-none">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border-default)] p-2">
        <Tabs items={TABS} value={tab} onChange={(value) => setTab(value)} ariaLabel="Code files" />
        <div className="flex flex-wrap items-center gap-1" role="toolbar" aria-label="Code tools">
          <Button size="icon" variant="ghost" aria-label="Undo" title="Undo" disabled={readOnly} onClick={() => run("undo")}><Undo2 className="h-4 w-4" aria-hidden /></Button>
          <Button size="icon" variant="ghost" aria-label="Redo" title="Redo" disabled={readOnly} onClick={() => run("redo")}><Redo2 className="h-4 w-4" aria-hidden /></Button>
          <Button size="icon" variant="ghost" aria-label={`Copy ${current.label}`} title="Copy" onClick={copy}><Copy className="h-4 w-4" aria-hidden /></Button>
          <Button size="icon" variant="ghost" aria-label={`Replace ${current.label} with the clipboard`} title="Paste over this file" disabled={readOnly} onClick={paste}><ClipboardPaste className="h-4 w-4" aria-hidden /></Button>
          <Button
            size="icon"
            variant="ghost"
            aria-label={`Clear ${current.label}`}
            title="Clear"
            disabled={readOnly || !source[tab]}
            onClick={() => {
              replaceAll("");
              setNotice(`${current.label} cleared. Undo brings it back.`);
            }}
          >
            <Eraser className="h-4 w-4" aria-hidden />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            aria-label="Toggle full screen editor"
            title="Full screen"
            onClick={() => {
              if (document.fullscreenElement) void document.exitFullscreen();
              else frameRef.current?.requestFullscreen?.().catch(() => setNotice("Full screen is not available in this browser."));
            }}
          >
            <Maximize2 className="h-4 w-4" aria-hidden />
          </Button>
        </div>
      </div>

      <div className="min-h-0 flex-1" data-testid="code-editor">
        <Editor
          height="100%"
          theme="vs-dark"
          path={`explore/${modelKey}/${current.file}`}
          language={current.language}
          value={source[tab]}
          onChange={(value) => onChange({ [tab]: value ?? "" })}
          onMount={(instance, monaco) => {
            editorRef.current = instance;
            monacoRef.current = monaco;
          }}
          options={{
            readOnly,
            ariaLabel: `${current.label} code`,
            automaticLayout: true,
            wordWrap: "on",
            minimap: { enabled: false },
            lineNumbers: "on",
            lineNumbersMinChars: 3,
            fontSize: 14,
            tabSize: 2,
            scrollBeyondLastLine: false,
            padding: { top: 12, bottom: 12 },
          }}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border-default)] px-3 py-2 text-xs leading-5 text-[var(--color-text-tertiary)]">
        <p role="status" className="min-w-0 flex-1">{notice || "Press Ctrl+M (Ctrl+Shift+M on Mac) to let the Tab key leave the editor."}</p>
        {tab === "js" ? (
          <label className="flex items-center gap-2 font-semibold text-[var(--color-text-secondary)]">
            <input
              type="checkbox"
              className="h-4 w-4 accent-[var(--color-primary)]"
              checked={source.scriptType === "module"}
              disabled={readOnly}
              onChange={(event) => onChange({ scriptType: event.target.checked ? "module" : "classic" })}
            />
            Module (allows import)
          </label>
        ) : null}
      </div>
    </div>
  );
}
