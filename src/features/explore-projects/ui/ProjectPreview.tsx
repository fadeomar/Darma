"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ExternalLink, Maximize2, Monitor, Play, RotateCcw, Smartphone, Square, Tablet } from "lucide-react";

import { Button } from "@/components/ui";
import type { ProjectSource } from "../domain/types";
import { buildProjectDocument } from "../preview/buildProjectDocument";
import { PROJECT_SANDBOX } from "../preview/policy";
import { parsePreviewMessage, type PreviewMessage } from "../preview/runtimeShim";

const DEVICES = [
  { value: "desktop", label: "Desktop", width: 1280, icon: Monitor },
  { value: "tablet", label: "Tablet", width: 768, icon: Tablet },
  { value: "mobile", label: "Mobile", width: 375, icon: Smartphone },
] as const;
type Device = (typeof DEVICES)[number]["value"];

const AUTO_RUN_DELAY = 700;

export type PreviewReport = { ready: boolean; problems: string[] };

export function ProjectPreview({
  source,
  assetBasePath,
  assetKey,
  savedPreviewUrl,
  onReport,
}: {
  source: ProjectSource;
  assetBasePath: string | null;
  /** Changes when uploaded files change, so the preview loads them again. */
  assetKey: string;
  savedPreviewUrl: string | null;
  onReport: (report: PreviewReport) => void;
}) {
  const id = useId();
  const [device, setDevice] = useState<Device>("desktop");
  const [autoRun, setAutoRun] = useState(true);
  const [running, setRunning] = useState(true);
  const [run, setRun] = useState({ count: 0, source, assetKey });
  const [messages, setMessages] = useState<PreviewMessage[]>([]);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const stageRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const channel = `${id}${run.count}`;

  const start = () => {
    setMessages([]);
    setRunning(true);
    setRun((previous) => ({ count: previous.count + 1, source, assetKey }));
  };

  useEffect(() => {
    if (!autoRun || !running) return;
    // Nothing changed, so running again would only reset what the project is doing.
    if (run.source === source && run.assetKey === assetKey) return;
    const timer = setTimeout(() => {
      setMessages([]);
      setRun((previous) => ({ count: previous.count + 1, source, assetKey }));
    }, AUTO_RUN_DELAY);
    return () => clearTimeout(timer);
  }, [source, assetKey, autoRun, running, run]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const observer = new ResizeObserver(([entry]) =>
      setSize({ width: entry.contentRect.width, height: entry.contentRect.height }),
    );
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  // Anything can post to this window: accept only this frame, this run, this shape.
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!frameRef.current || event.source !== frameRef.current.contentWindow) return;
      const message = parsePreviewMessage(event.data, channel);
      if (message) setMessages((previous) => (previous.length < 50 ? [...previous, message] : previous));
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [channel]);

  const problems = useMemo(
    () => messages.filter((message) => message.kind !== "ready").map((message) => (message.kind === "blocked" ? `Blocked by the security policy: ${message.text}` : message.text)),
    [messages],
  );
  const ready = messages.some((message) => message.kind === "ready");
  useEffect(() => onReport({ ready, problems }), [ready, problems, onReport]);

  const isEmpty = !run.source.html.trim() && !run.source.js.trim();
  const srcDoc = useMemo(() => {
    if (typeof window === "undefined") return "";
    return buildProjectDocument(run.source, {
      contentBaseUrl: assetBasePath ? `${window.location.origin}${assetBasePath}` : null,
      includeBase: true,
      diagnosticsChannel: channel,
    });
  }, [run, assetBasePath, channel]);

  const width = DEVICES.find((item) => item.value === device)?.width ?? 1280;
  const scale = size.width ? Math.min(1, size.width / width) : 1;

  return (
    <section ref={panelRef} aria-label="Live preview" className="flex h-[clamp(26rem,68dvh,46rem)] flex-col overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-surface-overlay)] [&:fullscreen]:h-dvh [&:fullscreen]:rounded-none">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border-default)] p-2">
        <div role="group" aria-label="Preview size" className="flex items-center gap-1">
          {DEVICES.map(({ value, label, width: deviceWidth, icon: Icon }) => (
            <Button key={value} size="icon" variant={device === value ? "soft" : "ghost"} aria-pressed={device === value} aria-label={`${label}, ${deviceWidth} pixels wide`} title={label} onClick={() => setDevice(value)}>
              <Icon className="h-4 w-4" aria-hidden />
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <label className="mr-1 flex min-h-10 items-center gap-2 text-xs font-semibold text-[var(--color-text-secondary)]">
            <input type="checkbox" className="h-4 w-4 accent-[var(--color-primary)]" checked={autoRun} onChange={(event) => setAutoRun(event.target.checked)} />
            Auto-run
          </label>
          <Button size="icon" variant="ghost" aria-label="Refresh preview" title="Refresh" onClick={start}><Play className="h-4 w-4" aria-hidden /></Button>
          <Button size="icon" variant="ghost" aria-label="Stop preview" title="Stop" disabled={!running} onClick={() => { setRunning(false); setMessages([]); }}><Square className="h-4 w-4" aria-hidden /></Button>
          <Button size="icon" variant="ghost" aria-label="Reset preview to desktop size and run again" title="Reset" onClick={() => { setDevice("desktop"); setAutoRun(true); start(); }}><RotateCcw className="h-4 w-4" aria-hidden /></Button>
          <Button size="icon" variant="ghost" aria-label="Toggle full screen preview" title="Full screen" onClick={() => { if (document.fullscreenElement) void document.exitFullscreen(); else void panelRef.current?.requestFullscreen?.().catch(() => undefined); }}><Maximize2 className="h-4 w-4" aria-hidden /></Button>
          {savedPreviewUrl ? (
            <a href={savedPreviewUrl} target="_blank" rel="noopener noreferrer" aria-label="Open the last saved version in a new tab" title="Open last saved version" className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-text-secondary)] hover:bg-[var(--color-control-hover)] focus-visible:shadow-[var(--focus-ring)]">
              <ExternalLink className="h-4 w-4" aria-hidden />
            </a>
          ) : null}
        </div>
      </div>

      <div ref={stageRef} className="relative min-h-0 flex-1 overflow-hidden bg-[var(--color-surface-subtle)]">
        {isEmpty || !running ? (
          <p className="flex h-full items-center justify-center p-6 text-center text-sm leading-6 text-[var(--color-text-secondary)]">
            {isEmpty ? "Add HTML or JavaScript to see the project here." : "Preview stopped. Choose Refresh to run it again."}
          </p>
        ) : (
          <iframe
            key={run.count}
            ref={frameRef}
            title="Project preview"
            sandbox={PROJECT_SANDBOX}
            srcDoc={srcDoc}
            className="absolute left-1/2 top-0 origin-top border-0 bg-white"
            style={{ width, height: size.height / scale || "100%", transform: `translateX(-50%) scale(${scale})` }}
          />
        )}
      </div>

      <div className="max-h-32 overflow-y-auto border-t border-[var(--color-border-default)] px-3 py-2 text-xs leading-5" role="status">
        {problems.length === 0 ? (
          <p className="text-[var(--color-text-tertiary)]">{ready && running && !isEmpty ? "Running with no errors." : "Errors from the project appear here."}</p>
        ) : (
          <>
            <p className="font-semibold text-[var(--color-danger-text)]">{problems.length} {problems.length === 1 ? "problem" : "problems"} reported by the project</p>
            <ul className="mt-1 list-disc space-y-1 break-words pl-4 font-mono text-[var(--color-text-secondary)]">
              {problems.map((problem, index) => <li key={index}>{problem}</li>)}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
