"use client";

import { useRef, useState } from "react";
import { FileArchive } from "lucide-react";

import { Button, Card, InlineError, Input, Select, Tabs } from "@/components/ui";
import { formatBytes } from "../domain/assets";
import { parseCodePenUrl } from "../import/codepen";
import { parseGitHubUrl, readGitHubProject } from "../import/github";
import { findEntryPages, planImport, type ImportPlan } from "../import/planImport";
import { ImportError, readZip, ZIP_LIMITS, type ImportFileSet } from "../import/readZip";
import { detectTechnologies } from "../domain/technologies";
import { EMPTY_METADATA, type ProjectAttribution } from "../domain/types";
import { errorMessage } from "./api";
import { LabelledField } from "./LabelledField";
import { EMPTY_DRAFT, type ProjectDraft } from "./projectDraft";

type Method = "manual" | "zip" | "codepen" | "github";
const METHODS: Array<{ value: Method; label: string }> = [
  { value: "manual", label: "Write or paste" },
  { value: "zip", label: "ZIP file" },
  { value: "codepen", label: "CodePen" },
  { value: "github", label: "GitHub" },
];

type Loaded = { set: ImportFileSet; pages: string[]; fallbackTitle: string; credit: Partial<ProjectAttribution> };

function describe(error: unknown): string {
  return error instanceof ImportError ? error.message : `The import failed. ${errorMessage(error)}`;
}

export function ImportPanel({ onImport, busy }: { onImport: (draft: ProjectDraft, files: ImportPlan["assets"]) => void; busy: boolean }) {
  const [method, setMethod] = useState<Method>("manual");
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const [error, setError] = useState("");
  const [reading, setReading] = useState(false);
  const [link, setLink] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const reset = () => {
    setLoaded(null);
    setPlan(null);
    setError("");
  };

  const choosePage = (next: Loaded, page: string) => {
    setError("");
    try {
      setPlan(planImport(next.set, page, next.fallbackTitle));
    } catch (failure) {
      setPlan(null);
      setError(describe(failure));
    }
  };

  const load = async (read: () => Promise<Omit<Loaded, "pages">>) => {
    reset();
    setReading(true);
    try {
      const result = await read();
      const pages = findEntryPages(result.set.files);
      if (pages.length === 0) {
        throw new ImportError(
          result.set.files.some((file) => /(?:^|\/)package\.json$/.test(file.path))
            ? "No HTML page was found. This looks like a project that needs building first. Run its build, then import the finished dist or build folder."
            : "No HTML page was found. A project needs at least one .html file.",
        );
      }
      const next = { ...result, pages };
      setLoaded(next);
      choosePage(next, pages[0]);
    } catch (failure) {
      setError(describe(failure));
    } finally {
      setReading(false);
    }
  };

  const pen = method === "codepen" && link ? parseCodePenUrl(link) : null;

  const loadZip = (file: File) =>
    load(async () => {
      if (file.size > ZIP_LIMITS.maxArchiveBytes) throw new ImportError(`This ZIP is larger than ${formatBytes(ZIP_LIMITS.maxArchiveBytes)}.`);
      return {
        set: await readZip(await file.arrayBuffer()),
        fallbackTitle: file.name.replace(/\.zip$/i, "").replace(/[-_]+/g, " ").trim(),
        credit: pen ? { origin: "third-party", sourceUrl: pen.url, author: pen.author } : {},
      };
    });

  const loadGitHub = () =>
    load(async () => {
      const reference = parseGitHubUrl(link);
      if (!reference) throw new ImportError("Enter a link like https://github.com/name/repository, or a link to one folder inside it.");
      const result = await readGitHubProject(reference);
      return {
        set: result,
        fallbackTitle: result.name.replace(/[-_]+/g, " "),
        credit: { origin: "third-party", sourceUrl: result.repositoryUrl, author: result.owner, license: result.license },
      };
    });

  const accept = () => {
    if (!plan || !loaded) return;
    const credit = Object.fromEntries(Object.entries(loaded.credit).filter(([, value]) => value));
    const attribution = { ...plan.attribution, ...credit } as ProjectAttribution;
    // A repository's own licence file is better evidence than a missing API answer.
    if (credit.license === "unknown" && plan.attribution.license) attribution.license = plan.attribution.license;
    if (attribution.origin === "third-party" && !attribution.license) attribution.license = "unknown";
    onImport(
      { ...EMPTY_DRAFT, title: plan.title, source: plan.source, metadata: { ...EMPTY_METADATA, technologies: detectTechnologies(plan.source), attribution } },
      plan.assets,
    );
  };

  const zipButton = (
    <>
      <input ref={inputRef} type="file" hidden accept=".zip,application/zip" data-testid="zip-input" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void loadZip(file); }} />
      <Button size="sm" variant="secondary" leftIcon={<FileArchive className="h-4 w-4" aria-hidden />} loading={reading} onClick={() => inputRef.current?.click()}>Choose ZIP file</Button>
    </>
  );

  return (
    <Card padding="sm" className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-sm font-semibold">Start from</h2>
        <Tabs ariaLabel="How to start the project" items={METHODS} value={method} onChange={(value) => { setMethod(value); setLink(""); reset(); }} />
      </div>

      {method === "zip" ? (
        <div className="space-y-3">
          <p className="text-sm leading-6 text-[var(--color-text-secondary)]">Choose a small website with an HTML page and its files. It is unpacked in your browser and nothing in it is run. Up to {formatBytes(ZIP_LIMITS.maxArchiveBytes)}.</p>
          {zipButton}
        </div>
      ) : null}

      {method === "codepen" ? (
        <div className="space-y-3">
          <p className="text-sm leading-6 text-[var(--color-text-secondary)]">CodePen does not let other sites read a Pen from its link. Paste the link for the credits, then in CodePen choose Export, then Export .zip, and add that file here. You can also copy the three code panels across by hand.</p>
          <LabelledField label="Link to the Pen" error={link && !pen ? "Enter a link like https://codepen.io/name/pen/abc123" : undefined}>
            {(control) => <Input {...control} type="url" placeholder="https://codepen.io/name/pen/abc123" value={link} onChange={(event) => setLink(event.target.value)} />}
          </LabelledField>
          <div className="flex flex-wrap gap-2">
            {zipButton}
            <Button size="sm" variant="outline" disabled={!pen} onClick={() => pen && onImport({ ...EMPTY_DRAFT, metadata: { ...EMPTY_METADATA, attribution: { ...EMPTY_METADATA.attribution, origin: "third-party", sourceUrl: pen.url, author: pen.author, license: "unknown" } } }, [])}>Fill in credits and paste the code myself</Button>
          </div>
        </div>
      ) : null}

      {method === "github" ? (
        <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void loadGitHub(); }}>
          <p className="text-sm leading-6 text-[var(--color-text-secondary)]">Works with public repositories that hold ready-to-run HTML, CSS and JavaScript. Your browser downloads the files from GitHub. No scripts are run and no packages are installed.</p>
          <LabelledField label="Repository or folder link">
            {(control) => <Input {...control} type="url" required placeholder="https://github.com/name/repository/tree/main/folder" value={link} onChange={(event) => setLink(event.target.value)} />}
          </LabelledField>
          <Button size="sm" variant="secondary" type="submit" loading={reading} disabled={!link.trim()}>Read files</Button>
        </form>
      ) : null}

      <InlineError>{error}</InlineError>

      {loaded ? (
        <section aria-label="Import summary" className="space-y-3 border-t border-[var(--color-border-default)] pt-4 text-sm leading-6 text-[var(--color-text-secondary)]">
          <h3 className="font-semibold text-[var(--color-text-primary)]">Check before importing</h3>
          {loaded.pages.length > 1 ? (
            <LabelledField label="Which page starts the project?" help={`${loaded.pages.length} pages were found. Only one can be imported.`}>
              {(control) => (
                <Select {...control} value={plan?.entryPath} onChange={(event) => choosePage(loaded, event.target.value)}>
                  {loaded.pages.map((page) => <option key={page} value={page}>{page}</option>)}
                </Select>
              )}
            </LabelledField>
          ) : <p>Start page: <code>{loaded.pages[0]}</code></p>}
          {plan ? (
            <>
              <p>{plan.assets.length} {plan.assets.length === 1 ? "file" : "files"} to upload, {formatBytes(plan.assets.reduce((sum, file) => sum + file.bytes.byteLength, 0))} in total.</p>
              {plan.notes.length ? <ul className="list-disc pl-5">{plan.notes.map((note) => <li key={note}>{note}</li>)}</ul> : null}
              {plan.assets.length ? <details><summary className="cursor-pointer font-semibold">Files to upload</summary><ul className="mt-1 max-h-48 overflow-y-auto pl-5 font-mono text-xs leading-5">{plan.assets.map((file) => <li key={file.path} className="break-all">{file.path} ({formatBytes(file.bytes.byteLength)})</li>)}</ul></details> : null}
              {plan.skipped.length ? <details open><summary className="cursor-pointer font-semibold text-[var(--color-warning-text)]">{plan.skipped.length} left out</summary><ul className="mt-1 max-h-48 overflow-y-auto pl-5 text-xs leading-5">{plan.skipped.map((file) => <li key={file.path} className="break-all"><span className="font-mono">{file.path}</span>: {file.reason}</li>)}</ul></details> : null}
              <Button size="sm" loading={busy} onClick={accept}>{plan.assets.length ? "Import and save as draft" : "Import into the editor"}</Button>
            </>
          ) : null}
        </section>
      ) : null}
    </Card>
  );
}
