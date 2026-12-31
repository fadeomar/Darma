"use client";

import { cloneElement, createContext, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactElement, type ReactNode } from "react";
import Image from "next/image";
import {
  Archive, Check, ChevronDown, ContactRound, Download, ImageDown,
  Link2, MessageCircle, QrCode, RotateCcw, ScanLine, Settings2, Wifi,
} from "lucide-react";
import { Badge, Button, Card, CopyButton, Input, Select, Slider, Textarea } from "@/components/ui";
import { ColorField, ControlGrid, ResultPanel, WarningPanel } from "@/features/tools/components";
import { downloadBlobFile } from "@/features/tools/export/downloadBlob";
import { downloadTextFile } from "@/features/tools/export/downloadText";
import {
  DEFAULT_QR_FORM, QR_FIELD_LIMIT, QR_PRESETS, buildQRPayload, getQRFormIssues, suggestHttpsUrl,
  type QRContentType, type QRErrorCorrectionLevel, type QRFormIssue, type QRFormState, type QRWifiEncryption,
} from "./qr";
import { renderQR, type QRArtwork } from "./render";
import {
  DEFAULT_QR_OPTIONS, QR_TYPE_LABELS, buildQRAudit, buildQRCssSnippet, buildQRHtmlSnippet,
  buildQRMarkdownReport, buildQRReactComponent, buildQRSummary, createQRProject, normalizeHexColor,
  parseQRProject, summarizeQRAudit, type QRAuditCheck, type QROptions,
} from "./studio";

const primaryTypes = [
  { type: "url", label: "Website or form", description: "Open a link", Icon: Link2 },
  { type: "wifi", label: "WiFi access", description: "Join a network", Icon: Wifi },
  { type: "whatsapp", label: "WhatsApp", description: "Start a chat", Icon: MessageCircle },
  { type: "vcard", label: "Contact card", description: "Save contact details", Icon: ContactRound },
] as const;

const featuredPresets = ["simple-website", "wifi", "whatsapp-order", "business-contact", "event-invite", "feedback-form"]
  .map((id) => QR_PRESETS.find((preset) => preset.id === id)!);

const primaryFieldClass = "border-[var(--color-border-strong)] bg-[var(--color-surface-inset)] font-medium";
const focusClass = "focus-visible:!outline focus-visible:!outline-2 focus-visible:!outline-offset-2 focus-visible:!outline-[var(--color-primary)] forced-colors:focus-visible:!outline-[Highlight]";
const panelClass = "min-w-0 rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-surface-base)]";
const secondaryText = "text-sm leading-6 text-[var(--color-text-secondary)]";

// Safari on iPhone zooms the page into any field with text below 16px.
const fieldRules = "max-md:[&_:is(input,select,textarea)]:text-base [&_:is(input,textarea)]:scroll-mt-28";

const FieldIssues = createContext<QRFormIssue[]>([]);

function Field({ name, label, hint, children }: {
  name?: QRFormIssue["field"];
  label: string;
  hint?: string;
  children: ReactElement<Record<string, unknown>>;
}) {
  const id = useId();
  const issue = useContext(FieldIssues).find((item) => item.field === name);
  return (
    <div className="grid min-w-0 gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-[var(--color-text-primary)]">{label}</label>
      {cloneElement(children, {
        id, name,
        "aria-describedby": [hint && `${id}-hint`, issue && `${id}-error`].filter(Boolean).join(" ") || undefined,
        "aria-invalid": issue ? true : undefined,
        ...(name ? { maxLength: QR_FIELD_LIMIT, dir: "auto" } : {}),
      })}
      {hint ? <p id={`${id}-hint`} className="text-xs leading-5 text-[var(--color-text-secondary)]">{hint}</p> : null}
      {issue ? <p id={`${id}-error`} className="text-sm text-[var(--color-danger-text)]">{issue.message}</p> : null}
    </div>
  );
}

function Disclosure({ label, children, sectionRef }: {
  label: string;
  children: ReactNode;
  sectionRef?: React.Ref<HTMLDetailsElement>;
}) {
  return (
    <details ref={sectionRef} className={`${panelClass} [&[open]>summary>svg]:rotate-180`}>
      <summary className={`flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-[var(--radius-md)] px-4 py-2.5 text-sm font-bold text-[var(--color-text-primary)] [&::-webkit-details-marker]:hidden ${focusClass}`}>
        {label}
        <ChevronDown className="size-4 shrink-0" aria-hidden />
      </summary>
      <div className="min-w-0 space-y-4 border-t border-[var(--color-border-default)] p-4">{children}</div>
    </details>
  );
}

function auditVariant(severity: QRAuditCheck["severity"]): "danger" | "warning" | "info" | "success" {
  if (severity === "error") return "danger";
  if (severity === "pass") return "success";
  return severity;
}

function downloadPng(dataUrl: string) {
  downloadBlobFile({ blob: pngBlob(dataUrl), filename: "darma-qr-code.png" });
}

function pngBlob(dataUrl: string) {
  const bytes = Uint8Array.from(atob(dataUrl.split(",")[1]), (character) => character.charCodeAt(0));
  return new Blob([bytes], { type: "image/png" });
}

/** Reads an address typed into the server-rendered page before React takes over. */
function readEarlyUrl() {
  if (typeof document === "undefined") return "";
  return document.querySelector<HTMLInputElement>('[data-qr-form] input[name="url"]')?.value ?? "";
}

type Generation = { payload: string; options: QROptions; artwork?: QRArtwork; error?: string };

export default function QRCodeClient() {
  const fieldsRef = useRef<HTMLFormElement>(null);
  const previewRef = useRef<HTMLHeadingElement>(null);
  const advancedRef = useRef<HTMLDetailsElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);
  const draftRevision = useRef(0);
  const pressing = useRef(false);
  const [form, setForm] = useState<QRFormState>(DEFAULT_QR_FORM);
  const [options, setOptions] = useState<QROptions>(DEFAULT_QR_OPTIONS);
  const [result, setResult] = useState<Generation>();
  const [showAllIssues, setShowAllIssues] = useState(false);
  const [touched, setTouched] = useState<string[]>([]);
  const [isPacking, setIsPacking] = useState(false);
  const [importMessage, setImportMessage] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [packMessage, setPackMessage] = useState("");
  const [canCopyImage, setCanCopyImage] = useState(false);

  // React clears the field when it takes over, so read it first and put it back.
  const [earlyUrl] = useState(readEarlyUrl);
  useLayoutEffect(() => {
    const url = readEarlyUrl() || earlyUrl;
    if (url) setForm((previous) => previous.url ? previous : { ...previous, url });
  }, [earlyUrl]);

  const issues = useMemo(() => getQRFormIssues(form), [form]);
  const payload = useMemo(() => issues.length ? "" : buildQRPayload(form), [form, issues]);
  const colorError = !normalizeHexColor(options.foreground, "") ||
    (!options.transparentBackground && !normalizeHexColor(options.background, ""));
  const canGenerate = Boolean(payload && !colorError);
  const current = canGenerate && result?.payload === payload && result.options === options ? result : undefined;
  const artwork = current?.artwork;
  const generationError = current?.error;
  const pending = canGenerate && !current;

  const auditChecks = useMemo(() => buildQRAudit(form, options, artwork?.modules), [form, options, artwork?.modules]);
  const auditCounts = summarizeQRAudit(auditChecks);
  const warnings = auditChecks.filter((check) => check.severity === "warning");
  const visibleIssues = issues.filter((issue) => showAllIssues || touched.includes(issue.field));
  const contrast = auditChecks.find((check) => check.id === "contrast");
  const quietZone = auditChecks.find((check) => check.id === "quiet-zone");

  useEffect(() => {
    setCanCopyImage(Boolean(navigator.clipboard?.write && window.ClipboardItem && (window.ClipboardItem.supports?.("image/png") ?? true)));
  }, []);

  useEffect(() => {
    const track = (event: PointerEvent) => { pressing.current = event.type === "pointerdown"; };
    const types = ["pointerdown", "pointerup", "pointercancel"] as const;
    types.forEach((type) => window.addEventListener(type, track, true));
    return () => types.forEach((type) => window.removeEventListener(type, track, true));
  }, []);

  useEffect(() => {
    if (!canGenerate) return;
    const timer = window.setTimeout(() => {
      try {
        if (/[\uD800-\uDFFF]/u.test(payload)) {
          setResult({ payload, options, error: "Some pasted characters are incomplete. Retype the affected text and try again." });
          return;
        }
        if (payload.length > 7089) {
          setResult({ payload, options, error: "This content exceeds the QR format’s capacity. Shorten the destination or text." });
          return;
        }
        setResult({ payload, options, artwork: renderQR(payload, options) });
      } catch (error) {
        const tooLarge = error instanceof Error && error.message.includes("too big");
        setResult({
          payload, options,
          error: tooLarge
            ? `This content won’t fit with error correction ${options.errorCorrectionLevel}. Shorten the content or select a lower level in Advanced settings.`
            : "The browser could not render this QR. Reopen the tool or try another browser.",
        });
      }
    }, 100);
    return () => window.clearTimeout(timer);
  }, [canGenerate, options, payload]);

  function startEdit() {
    draftRevision.current++;
    setImportMessage("");
    setActionMessage("");
    setPackMessage("");
  }

  function patchForm(patch: Partial<QRFormState>) {
    startEdit();
    setForm((previous) => ({ ...previous, ...patch }));
  }

  function patchOptions(patch: Partial<QROptions>) {
    startEdit();
    setOptions((previous) => ({ ...previous, ...patch }));
  }

  function focusInput(name?: QRFormIssue["field"]) {
    requestAnimationFrame(() => {
      const field = fieldsRef.current?.querySelector<HTMLElement>(name ? `[name="${name}"]` : "input:not([type=hidden]), textarea");
      field?.focus({ preventScroll: true });
      // Safari's own scrolling can leave the field under the sticky header.
      field?.scrollIntoView({ block: "nearest" });
    });
  }

  /** An error pushes the buttons below it down, so wait for the current press to finish or its click is lost. */
  function markTouched(name: string) {
    const revision = draftRevision.current;
    const mark = () => window.setTimeout(() => {
      if (draftRevision.current !== revision) return;
      setTouched((previous) => previous.includes(name) ? previous : [...previous, name]);
    });
    if (!pressing.current) {
      mark();
      return;
    }
    const ended = new AbortController();
    const finish = () => { ended.abort(); mark(); };
    window.addEventListener("pointerup", finish, { signal: ended.signal });
    window.addEventListener("pointercancel", finish, { signal: ended.signal });
  }

  function clearIssues() {
    setTouched([]);
    setShowAllIssues(false);
  }

  function selectType(type: QRContentType) {
    clearIssues();
    patchForm({ type });
  }

  function reset() {
    startEdit();
    clearIssues();
    setForm(DEFAULT_QR_FORM);
    setOptions(DEFAULT_QR_OPTIONS);
    setResult(undefined);
    focusInput();
  }

  function applyPreset(id: string) {
    const preset = QR_PRESETS.find((item) => item.id === id);
    if (!preset) return;
    startEdit();
    clearIssues();
    setForm({ ...DEFAULT_QR_FORM, ...preset.values });
    focusInput();
  }

  function reviewPreview() {
    if (issues.length) {
      setShowAllIssues(true);
      focusInput(issues[0].field);
    } else {
      // Start at the heading, so the code and its download buttons fit on a phone screen.
      previewRef.current?.focus({ preventScroll: true });
      previewRef.current?.scrollIntoView({ block: "start" });
    }
  }

  async function importProject(file: File | undefined) {
    if (!file) return;
    if (importInputRef.current) importInputRef.current.value = "";
    const revision = ++draftRevision.current;
    try {
      if (file.size > 1024 * 1024) throw new Error("Choose a JSON project of 1 MB or smaller.");
      const project = parseQRProject(await file.text());
      if (draftRevision.current !== revision) return;
      startEdit();
      clearIssues();
      setForm(project.form);
      setOptions(project.options);
      setImportMessage(project.replaced
        ? `Project imported, but these values were not valid and were replaced: ${project.replaced.join(", ")}. Check them before exporting.`
        : "Project imported. Review the destination and preview before exporting.");
    } catch (error) {
      if (draftRevision.current === revision) {
        setImportMessage(`Import failed. ${error instanceof Error ? error.message : "Choose a Darma QR project file."}`);
      }
    }
  }

  async function copyImage() {
    if (!artwork?.png) return;
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": pngBlob(artwork.png) })]);
      setActionMessage("QR image copied.");
    } catch {
      setActionMessage("Clipboard access was denied. Use Download PNG to save the image.");
    }
  }

  function projectJson() {
    return JSON.stringify(createQRProject(form, options), null, 2);
  }

  function markdownReport() {
    return buildQRMarkdownReport(form, options, auditChecks);
  }

  async function downloadPack() {
    if (!artwork?.png || isPacking) return;
    setIsPacking(true);
    setPackMessage("");
    try {
      const { default: JSZip } = await import("jszip");
      const zip = new JSZip();
      zip.file("qr-code.svg", artwork.svg);
      zip.file("qr-code.png", pngBlob(artwork.png));
      zip.file("qr-project.json", projectJson());
      zip.file("production-report.md", markdownReport());
      zip.file("embed.html", `<!doctype html>\n<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>QR code</title><link rel="stylesheet" href="qr-code.css">\n${buildQRHtmlSnippet({ size: options.size })}\n</html>\n`);
      zip.file("qr-code.css", buildQRCssSnippet());
      zip.file("QrCodeCard.tsx", buildQRReactComponent({ size: options.size }));
      downloadBlobFile({ blob: await zip.generateAsync({ type: "blob" }), filename: "darma-qr-code-production-pack.zip" });
      setPackMessage("Production pack downloaded.");
    } catch {
      setPackMessage(navigator.onLine
        ? "The ZIP could not be created. Try again or download the files individually."
        : "The first ZIP download needs an internet connection. Reconnect and try again, or download the files individually.");
    } finally {
      setIsPacking(false);
    }
  }

  const inputStatus = issues.some((issue) => !issue.missing) ? "Check your input" : "Waiting for content";
  const status = generationError ? "Cannot generate" : colorError ? "Fix color values" : pending ? "Updating preview"
    : !artwork ? inputStatus : warnings.length || artwork.rasterError ? "Review warnings" : "Checks passed";
  const presetForType = featuredPresets.find((preset) => preset.values.type === form.type) ?? QR_PRESETS.find((preset) => preset.values.type === form.type);
  const secondaryType = primaryTypes.some(({ type }) => type === form.type) ? "" : form.type;

  return (
    <div className={`mx-auto max-w-6xl space-y-4 sm:space-y-5 ${fieldRules}`}>
      <section aria-labelledby="qr-purpose" className={`${panelClass} space-y-3 p-3.5 sm:p-5`}>
        <div>
          <h2 id="qr-purpose" className="text-xl font-bold text-[var(--color-text-primary)]">What should your QR code do?</h2>
          <p className={secondaryText}>Choose a type, enter your content, then preview, download and scan-test.</p>
        </div>
        <div role="group" aria-labelledby="qr-purpose" className="grid grid-cols-2 gap-2 md:grid-cols-4">
          {primaryTypes.map(({ type, label, description, Icon }) => (
            <button key={type} type="button" aria-pressed={form.type === type} onClick={() => selectType(type)}
              className={`flex min-h-14 min-w-0 items-start gap-2 rounded-[var(--radius-md)] border p-2 text-start sm:p-3 ${focusClass} ${form.type === type ? "border-[var(--color-primary)] bg-[var(--color-primary-soft)]" : "border-[var(--color-border-default)] hover:bg-[var(--color-control-hover)]"}`}>
              <Icon className="mt-0.5 size-4 shrink-0 text-[var(--color-primary-text-strong)]" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold leading-5 text-[var(--color-text-primary)]">{label}</span>
                <span className="block text-xs leading-4 text-[var(--color-text-secondary)]">{description}</span>
              </span>
              {form.type === type ? <Check className="mt-0.5 size-4 shrink-0" aria-hidden /> : null}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-0 flex-1 sm:max-w-72">
            <Select aria-label="More QR types" value={secondaryType} onChange={(event) => selectType(event.target.value as QRContentType)}>
              <option value="" disabled>More QR types</option>
              <optgroup label="Share a destination">
                <option value="email">Email · message</option>
                <option value="phone">Phone · call</option>
                <option value="sms">SMS · message</option>
                <option value="location">Location · map</option>
              </optgroup>
              <optgroup label="Share information">
                <option value="event">Calendar · event</option>
                <option value="text">Plain text · note</option>
              </optgroup>
            </Select>
          </div>
          <Button variant="ghost" size="sm" aria-label="Advanced setup" className="min-h-11 px-2.5" leftIcon={<Settings2 className="size-4" aria-hidden />} onClick={() => {
            if (advancedRef.current) advancedRef.current.open = true;
            advancedRef.current?.querySelector("summary")?.focus();
          }}><span className="max-[359px]:sr-only">Advanced</span></Button>
        </div>
      </section>

      <div className="grid min-w-0 items-start gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.16fr)] sm:gap-5">
        <section aria-labelledby="qr-destination" className={`${panelClass} p-3.5 sm:p-5`}>
          <h2 id="qr-destination" className="text-lg font-bold text-[var(--color-text-primary)]">{QR_TYPE_LABELS[form.type]} details</h2>
          <form ref={fieldsRef} data-qr-form noValidate autoComplete="off" className="mt-3 space-y-3"
            onSubmit={(event) => { event.preventDefault(); reviewPreview(); }}
            onBlur={(event) => {
              const name = event.target.getAttribute("name");
              if (name) markTouched(name);
            }}>
            <FieldIssues.Provider value={visibleIssues}><QRFields form={form} patchForm={patchForm} focusInput={focusInput} /></FieldIssues.Provider>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" size="sm" variant="secondary" className="min-h-11">Review preview</Button>
              {presetForType ? <Button type="button" size="sm" variant="ghost" className="min-h-11" onClick={() => applyPreset(presetForType.id)}>Try an example</Button> : null}
            </div>
          </form>
          <p className={`mt-3 ${secondaryText}`}>This is a static QR. It contains your content directly, with no Darma redirect or account. If the destination changes, make and share a new code. Darma does not track scans.</p>
        </section>

        <ResultPanel
          title={<span ref={previewRef} tabIndex={-1} className={`scroll-mt-28 rounded-sm ${focusClass}`}>Preview &amp; download</span>}
          className="min-w-0"
          valueClassName="space-y-3 !border-0 !bg-transparent !p-0 !shadow-none"
          actions={<span role="status"><Badge variant={generationError || colorError ? "danger" : !artwork ? "outline" : warnings.length || artwork.rasterError ? "warning" : "success"}>{status}</Badge></span>}
          value={
            <>
              <div className="flex justify-center rounded-[var(--radius-md)] bg-[var(--color-surface-inset)] p-2.5 sm:p-4">
                {artwork ? (
                  <Image
                    src={artwork.png || `data:image/svg+xml,${encodeURIComponent(artwork.svg)}`}
                    alt={`Generated ${QR_TYPE_LABELS[form.type]} QR code`}
                    width={options.size} height={options.size} unoptimized
                    className="h-auto w-full max-w-72 [image-rendering:pixelated]"
                    style={options.transparentBackground ? { backgroundColor: normalizeHexColor(options.background, "#ffffff") } : undefined}
                  />
                ) : (
                  <div className="flex min-h-28 w-full max-w-72 flex-col items-center justify-center gap-2 rounded-[var(--radius-md)] border border-dashed border-[var(--color-border-strong)] p-3 text-center text-[var(--color-text-secondary)] sm:min-h-56">
                    <QrCode className="size-9 text-[var(--color-primary-text-strong)]" aria-hidden />
                    <span>{pending ? "Generating your preview…" : generationError || (colorError ? "Enter a valid hex color in Appearance." : "Enter your content to see the QR code here.")}</span>
                  </div>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button disabled={!artwork?.png} onClick={() => artwork && downloadPng(artwork.png)} leftIcon={<ImageDown className="size-4" aria-hidden />}>Download PNG</Button>
                <Button variant="secondary" disabled={!artwork} onClick={() => artwork && downloadTextFile({ content: artwork.svg, filename: "darma-qr-code.svg", mimeType: "image/svg+xml;charset=utf-8" })} leftIcon={<Download className="size-4" aria-hidden />}>Download SVG</Button>
              </div>
              <p className="flex items-start gap-2 text-sm font-semibold leading-5 text-[var(--color-text-primary)]">
                <ScanLine className="size-4 shrink-0" aria-hidden />
                Scan the downloaded QR code with a real phone before printing or publishing.
              </p>
              <div className="flex flex-wrap gap-2">
                {canCopyImage ? <Button variant="ghost" size="sm" className="min-h-11" disabled={!artwork?.png} onClick={() => void copyImage()}>Copy QR image</Button> : null}
                <CopyButton variant="secondary" size="sm" className="min-h-11" disabled={!artwork} text={artwork ? payload : ""}>Copy payload</CopyButton>
                <Button variant="ghost" size="sm" className="min-h-11" onClick={reset} leftIcon={<RotateCcw className="size-4" aria-hidden />}>Reset</Button>
              </div>
              <p role="status" className={`${secondaryText} empty:hidden`}>{actionMessage}</p>
              {artwork ? (
                <>
                  <dl className="grid grid-cols-2 gap-2 border-t border-[var(--color-border-default)] pt-3 text-sm">
                    <div><dt className="font-bold">Content</dt><dd>{QR_TYPE_LABELS[form.type]}</dd></div>
                    <div><dt className="font-bold">Payload</dt><dd>{new TextEncoder().encode(payload).length} bytes</dd></div>
                    <div><dt className="font-bold">PNG size</dt><dd>{options.size} × {options.size} px</dd></div>
                    <div><dt className="font-bold">Error correction</dt><dd>Level {options.errorCorrectionLevel}</dd></div>
                  </dl>
                  <ul className="space-y-1 text-sm">
                    {[quietZone, contrast, ...warnings.filter(({ id }) => id !== "contrast" && id !== "quiet-zone")].flatMap((check) => check ? (
                      <li key={check.id}><strong>{check.severity === "warning" ? "Warning · " : ""}{check.title}.</strong> {check.message}</li>
                    ) : [])}
                    {artwork.rasterError ? <li><strong>PNG warning.</strong> {artwork.rasterError}</li> : null}
                  </ul>
                </>
              ) : null}
              <Disclosure label="Advanced output details">
                <Field label="Encoded payload"><Textarea value={artwork ? payload : ""} readOnly minRows={3} dir="auto" variant="output" /></Field>
                {artwork ? (
                  <dl className="grid gap-2 sm:grid-cols-2">
                    {buildQRSummary(form, options, auditChecks).map(({ label, value, detail }) => (
                      <div key={label} className="min-w-0 rounded-[var(--radius-sm)] border border-[var(--color-border-default)] p-2">
                        <dt className="font-semibold">{label}</dt><dd>{value} <span className="block text-xs">{detail}</span></dd>
                      </div>
                    ))}
                  </dl>
                ) : null}
              </Disclosure>
            </>
          }
        />
      </div>

      <p className={`rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-base)] p-3 ${secondaryText}`}>
        <strong>Generation and project imports run in your browser.</strong> A QR code is not private once printed or shared. Anyone who scans it can read the encoded content, including WiFi passwords and contact or event details.
      </p>

      <section aria-labelledby="qr-quick-starts" className={`${panelClass} space-y-3 p-3.5 sm:p-5`}>
        <h2 id="qr-quick-starts" className="text-lg font-bold text-[var(--color-text-primary)]">Quick starts</h2>
        <p className={secondaryText}>Load an example, then replace the sample details before sharing.</p>
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-3">
          {featuredPresets.map((preset) => (
            <Button key={preset.id} variant="secondary" size="sm" className="min-h-11 whitespace-normal" onClick={() => applyPreset(preset.id)}>{preset.title}</Button>
          ))}
        </div>
        <Disclosure label="More use cases">
          <ul className="grid gap-2 sm:grid-cols-2">
            {QR_PRESETS.filter((preset) => !featuredPresets.includes(preset)).map(({ id, title, description }) => (
              <li key={id}>
                <Button variant="ghost" size="sm" className="min-h-11 whitespace-normal" onClick={() => applyPreset(id)}>{title}</Button>
                <p className="px-2 text-xs leading-5 text-[var(--color-text-secondary)]">{description}</p>
              </li>
            ))}
          </ul>
        </Disclosure>
      </section>

      <Disclosure label="Appearance & advanced settings" sectionRef={advancedRef}>
        <section aria-labelledby="qr-appearance" className="space-y-3">
          <h2 id="qr-appearance" className="text-base font-bold">Basic appearance</h2>
          <Field label={`Size (${options.size}px)`}>
            <Slider aria-valuetext={`${options.size} pixels square`} min={160} max={1024} step={16} value={options.size} onChange={(event) => patchOptions({ size: Number(event.target.value) })} />
          </Field>
          <ControlGrid>
            <ColorField label="Foreground" value={options.foreground} onChange={(value) => patchOptions({ foreground: value })} />
            <ColorField label="Background" value={options.background} disabled={options.transparentBackground} onChange={(value) => patchOptions({ background: value })} />
          </ControlGrid>
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" checked={options.transparentBackground} onChange={(event) => patchOptions({ transparentBackground: event.target.checked })} className="size-4 accent-[var(--color-primary)]" />
            Transparent background
          </label>
          {options.transparentBackground ? <p className={secondaryText}>The preview uses a solid backing for visibility. The export inherits the background where you place it.</p> : null}
          {colorError ? <p className="text-sm text-[var(--color-danger-text)]">Enter a foreground and an opaque background as #RGB or #RRGGBB.</p> : null}
        </section>
        <Disclosure label="Advanced reliability">
          <ControlGrid>
            <Field label={`Quiet zone (${options.margin} modules)`} hint="Use at least four empty modules around the code.">
              <Slider aria-valuetext={`${options.margin} modules`} min={0} max={12} step={1} value={options.margin} onChange={(event) => patchOptions({ margin: Number(event.target.value) })} />
            </Field>
            <Field label="Error correction" hint="Higher levels recover from more damage and can make the pattern denser.">
              <Select value={options.errorCorrectionLevel} onChange={(event) => patchOptions({ errorCorrectionLevel: event.target.value as QRErrorCorrectionLevel })}>
                <option value="L">L: smallest pattern</option>
                <option value="M">M: balanced default</option>
                <option value="Q">Q: more resilient</option>
                <option value="H">H: maximum recovery</option>
              </Select>
            </Field>
          </ControlGrid>
        </Disclosure>
      </Disclosure>

      <Disclosure label="Developer handoff & production files">
        <p className={secondaryText}>Use these files to implement or document the QR in another project. The artwork and integration files travel together in the ZIP. JSON and reports include the original content, which may be sensitive.</p>
        <Card padding="sm">
          <h2 className="text-base font-bold">Production checks</h2>
          <p className={secondaryText}>{auditCounts.error + Number(Boolean(generationError || colorError))} errors · {auditCounts.warning + Number(Boolean(artwork?.rasterError))} warnings · {auditCounts.pass} passes</p>
          <WarningPanel className="mt-3" messages={[
            ...(generationError || colorError ? [{ id: "generation", severity: "danger" as const, title: "QR rendering", message: generationError ?? "Fix the hex color values in Appearance." }] : []),
            ...(artwork?.rasterError ? [{ id: "raster", severity: "warning" as const, title: "PNG export", message: artwork.rasterError }] : []),
            ...auditChecks.map(({ id, severity, title, message }) => ({ id, severity: auditVariant(severity), title, message })),
          ]} />
        </Card>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => importInputRef.current?.click()}>Import JSON</Button>
          <input ref={importInputRef} type="file" accept="application/json,.json" hidden onChange={(event) => void importProject(event.target.files?.[0])} />
          <Button variant="secondary" disabled={colorError} onClick={() => downloadTextFile({ content: projectJson(), filename: "darma-qr-project.json", mimeType: "application/json;charset=utf-8" })}>Project JSON</Button>
        </div>
        <p className={`${secondaryText} break-words empty:hidden`} role="status">{importMessage}</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" disabled={!artwork} onClick={() => downloadTextFile({ content: buildQRHtmlSnippet({ filename: "darma-qr-code.svg", size: options.size }), filename: "qr-code.html", mimeType: "text/html;charset=utf-8" })}>HTML</Button>
          <Button variant="secondary" onClick={() => downloadTextFile({ content: buildQRCssSnippet(), filename: "qr-code.css", mimeType: "text/css;charset=utf-8" })}>CSS</Button>
          <Button variant="secondary" disabled={!artwork} onClick={() => downloadTextFile({ content: buildQRReactComponent({ filename: "/darma-qr-code.svg", size: options.size }), filename: "qr-code-card.tsx", mimeType: "text/plain;charset=utf-8" })}>React</Button>
          <Button variant="secondary" onClick={() => downloadTextFile({ content: markdownReport(), filename: "qr-production-report.md", mimeType: "text/markdown;charset=utf-8" })}>Audit report</Button>
          <Button disabled={!artwork?.png || isPacking} onClick={() => void downloadPack()} leftIcon={<Archive className="size-4" aria-hidden />}>{isPacking ? "Packing…" : "ZIP production pack"}</Button>
        </div>
        <p role="status" className={`${secondaryText} empty:hidden`}>{packMessage}</p>
      </Disclosure>
    </div>
  );
}

function HttpsSuggestion({ value, onUse }: { value: string; onUse: (url: string) => void }) {
  const url = suggestHttpsUrl(value);
  if (!url) return null;
  return (
    <Button type="button" size="sm" variant="secondary" className="min-h-11 max-w-full justify-self-start whitespace-normal text-start [overflow-wrap:anywhere]" onClick={() => onUse(url)}>
      Use {url}
    </Button>
  );
}

function QRFields({
  form,
  patchForm,
  focusInput,
}: {
  form: QRFormState;
  patchForm: (patch: Partial<QRFormState>) => void;
  focusInput: (name: QRFormIssue["field"]) => void;
}) {
  const [showPassword, setShowPassword] = useState(false);

  if (form.type === "url") {
    return (
      <div className="grid gap-2">
        <Field name="url" label="Website URL" hint="Include https:// for the destination you want people to open.">
          <Input
            value={form.url}
            onChange={(event) => patchForm({ url: event.target.value })}
            placeholder="https://example.com"
            className={primaryFieldClass}
            type="url"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
          />
        </Field>
        <HttpsSuggestion value={form.url} onUse={(url) => { patchForm({ url }); focusInput("url"); }} />
      </div>
    );
  }

  if (form.type === "text") {
    return (
      <Field name="text" label="Text">
        <Textarea value={form.text} onChange={(event) => patchForm({ text: event.target.value })} minRows={3} placeholder="Type the note, code, or message to encode." className={primaryFieldClass} />
      </Field>
    );
  }

  if (form.type === "whatsapp") {
    return (
      <div className="grid gap-3">
        <Field name="whatsappPhone" label="WhatsApp phone" hint="Include the country code, for example +1.">
          <Input type="tel" value={form.whatsappPhone} onChange={(event) => patchForm({ whatsappPhone: event.target.value })} placeholder="+12025550147" className={primaryFieldClass} />
        </Field>
        <Field name="whatsappMessage" label="Message (optional)">
          <Textarea value={form.whatsappMessage} onChange={(event) => patchForm({ whatsappMessage: event.target.value })} minRows={4} placeholder="Hi, I would like to..." />
        </Field>
      </div>
    );
  }

  if (form.type === "email") {
    return (
      <div className="grid gap-3">
        <Field name="emailTo" label="Email address">
          <Input type="email" value={form.emailTo} onChange={(event) => patchForm({ emailTo: event.target.value })} placeholder="hello@example.com" className={primaryFieldClass} />
        </Field>
        <Field name="emailSubject" label="Subject (optional)">
          <Input value={form.emailSubject} onChange={(event) => patchForm({ emailSubject: event.target.value })} placeholder="Question about..." />
        </Field>
        <Field name="emailBody" label="Body (optional)">
          <Textarea value={form.emailBody} onChange={(event) => patchForm({ emailBody: event.target.value })} minRows={4} placeholder="Write the optional email body." />
        </Field>
      </div>
    );
  }

  if (form.type === "phone") {
    return (
      <Field name="phone" label="Phone number">
        <Input type="tel" value={form.phone} onChange={(event) => patchForm({ phone: event.target.value })} placeholder="+12025550147" className={primaryFieldClass} />
      </Field>
    );
  }

  if (form.type === "sms") {
    return (
      <div className="grid gap-3">
        <Field name="smsPhone" label="SMS phone number">
          <Input type="tel" value={form.smsPhone} onChange={(event) => patchForm({ smsPhone: event.target.value })} placeholder="+12025550147" className={primaryFieldClass} />
        </Field>
        <Field name="smsMessage" label="Message (optional)">
          <Textarea value={form.smsMessage} onChange={(event) => patchForm({ smsMessage: event.target.value })} minRows={4} placeholder="Optional SMS message." />
        </Field>
      </div>
    );
  }

  if (form.type === "wifi") {
    return (
      <div className="grid gap-3">
        <Field name="wifiSsid" label="Network name">
          <Input value={form.wifiSsid} onChange={(event) => patchForm({ wifiSsid: event.target.value })} placeholder="Example network" className={primaryFieldClass} />
        </Field>
        <ControlGrid columns={2}>
          <Field name="wifiEncryption" label="Security">
            <Select value={form.wifiEncryption} onChange={(event) => patchForm({ wifiEncryption: event.target.value as QRWifiEncryption })} size="sm">
              <option value="WPA">WPA/WPA2</option>
              <option value="WEP">WEP</option>
              <option value="nopass">No password</option>
            </Select>
          </Field>
          <Field name="wifiPassword" label="Password">
            <Input type={showPassword ? "text" : "password"} spellCheck={false} autoCapitalize="none" autoComplete="off" value={form.wifiPassword} onChange={(event) => patchForm({ wifiPassword: event.target.value })} disabled={form.wifiEncryption === "nopass"} placeholder="Network password" />
          </Field>
        </ControlGrid>
        {form.wifiEncryption !== "nopass" ? (
          <label className="flex min-h-11 items-center gap-2 text-sm text-[var(--color-text-secondary)]">
            <input type="checkbox" checked={showPassword} onChange={(event) => setShowPassword(event.target.checked)} className="h-4 w-4 accent-[var(--color-primary)]" />
            Show password
          </label>
        ) : null}
        <label className="flex min-h-11 items-center gap-2 text-sm text-[var(--color-text-secondary)]">
          <input type="checkbox" checked={form.wifiHidden} onChange={(event) => patchForm({ wifiHidden: event.target.checked })} className="h-4 w-4 accent-[var(--color-primary)]" />
          Hidden network
        </label>
      </div>
    );
  }

  if (form.type === "vcard") {
    return (
      <div className="grid gap-3">
        <p className={secondaryText}>Only a name is needed, for a person or a company. Everything else is optional.</p>
        <ControlGrid columns={2}>
          <Field name="contactFirstName" label="First name">
            <Input value={form.contactFirstName} onChange={(event) => patchForm({ contactFirstName: event.target.value })} className={primaryFieldClass} />
          </Field>
          <Field name="contactLastName" label="Last name">
            <Input value={form.contactLastName} onChange={(event) => patchForm({ contactLastName: event.target.value })} />
          </Field>
        </ControlGrid>
        <ControlGrid columns={2}>
          <Field name="contactOrg" label="Organization">
            <Input value={form.contactOrg} onChange={(event) => patchForm({ contactOrg: event.target.value })} />
          </Field>
          <Field name="contactTitle" label="Role/title">
            <Input value={form.contactTitle} onChange={(event) => patchForm({ contactTitle: event.target.value })} />
          </Field>
        </ControlGrid>
        <ControlGrid columns={2}>
          <Field name="contactPhone" label="Phone">
            <Input type="tel" value={form.contactPhone} onChange={(event) => patchForm({ contactPhone: event.target.value })} />
          </Field>
          <Field name="contactEmail" label="Email">
            <Input type="email" value={form.contactEmail} onChange={(event) => patchForm({ contactEmail: event.target.value })} />
          </Field>
        </ControlGrid>
        <Field name="contactWebsite" label="Website">
          <Input value={form.contactWebsite} onChange={(event) => patchForm({ contactWebsite: event.target.value })} placeholder="https://example.com" />
        </Field>
        <HttpsSuggestion value={form.contactWebsite} onUse={(contactWebsite) => { patchForm({ contactWebsite }); focusInput("contactWebsite"); }} />
        <Field name="contactAddress" label="Address">
          <Textarea value={form.contactAddress} onChange={(event) => patchForm({ contactAddress: event.target.value })} minRows={3} />
        </Field>
      </div>
    );
  }

  if (form.type === "location") {
    return (
      <div className="grid gap-3">
        <ControlGrid columns={2}>
          <Field name="latitude" label="Latitude">
            <Input value={form.latitude} onChange={(event) => patchForm({ latitude: event.target.value })} placeholder="0.0000" inputMode="decimal" className={primaryFieldClass} />
          </Field>
          <Field name="longitude" label="Longitude">
            <Input value={form.longitude} onChange={(event) => patchForm({ longitude: event.target.value })} placeholder="0.0000" inputMode="decimal" />
          </Field>
        </ControlGrid>
        <Field name="locationLabel" label="Location label (optional)">
          <Input value={form.locationLabel} onChange={(event) => patchForm({ locationLabel: event.target.value })} placeholder="Optional place name" />
        </Field>
      </div>
    );
  }

  return (
    <div className="grid gap-3">
      <Field name="eventTitle" label="Event title">
        <Input value={form.eventTitle} onChange={(event) => patchForm({ eventTitle: event.target.value })} placeholder="Open Studio" className={primaryFieldClass} />
      </Field>
      <ControlGrid columns={2}>
        <Field name="eventStart" label="Start" hint="Uses the scanner’s local time. No time zone is encoded.">
          <Input type="datetime-local" value={form.eventStart} onChange={(event) => patchForm({ eventStart: event.target.value })} />
        </Field>
        <Field name="eventEnd" label="End (optional)">
          <Input type="datetime-local" value={form.eventEnd} onChange={(event) => patchForm({ eventEnd: event.target.value })} />
        </Field>
      </ControlGrid>
      <Field name="eventLocation" label="Location (optional)">
        <Input value={form.eventLocation} onChange={(event) => patchForm({ eventLocation: event.target.value })} />
      </Field>
      <Field name="eventDescription" label="Description (optional)">
        <Textarea value={form.eventDescription} onChange={(event) => patchForm({ eventDescription: event.target.value })} minRows={4} />
      </Field>
    </div>
  );
}
