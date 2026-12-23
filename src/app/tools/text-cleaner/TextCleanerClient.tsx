"use client";

import JSZip from "jszip";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  AlignLeft,
  ArrowDownAZ,
  ArrowDownZA,
  Braces,
  CaseSensitive,
  ChevronDown,
  ChevronUp,
  Download,
  FileJson,
  FileText,
  Languages,
  List,
  ListFilter,
  ListMinus,
  Minimize2,
  Play,
  Plus,
  RotateCcw,
  Scissors,
  Search,
  Space,
  Sparkles,
  Table2,
  Upload,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button, Card, CopyButton, Input } from "@/components/ui";
import {
  ControlGrid,
  ControlSection,
  EditorPanel,
  SegmentedControl,
  ToolControlPanel,
  WarningPanel,
  type WarningMessage,
} from "@/features/tools/components";
import { downloadBlobFile } from "@/features/tools/export/downloadBlob";
import { downloadTextFile } from "@/features/tools/export/downloadText";
import { ToolLayoutTextWorkbench } from "@/features/tools/layouts/ToolLayoutTextWorkbench";
import { TEXT_CLEANER_PRESETS } from "./presets";
import {
  SAMPLE_TEXT,
  TEXT_ACTION_GROUPS,
  DEFAULT_PREFIX_TEXT,
  DEFAULT_SUFFIX_TEXT,
  computeStats,
  getTransformById,
  type TextActionGroup,
} from "./transforms";
import {
  buildTextCleanerAudit,
  buildTextCleanerJavaScript,
  buildTextCleanerMarkdownReport,
  buildTextCleanerMetricsCsv,
  buildTextCleanerProductionFiles,
  buildTextCleanerSnapshot,
  buildTextCleanerSummaryCards,
  createTextCleanerProject,
  DEFAULT_TEXT_CLEANER_WORKFLOW,
  firstWorkflowGroup,
  isTextCleanerResultCurrent,
  normalizeTextCleanerWorkflow,
  parseTextCleanerProject,
  runTextCleanerWorkflow,
  summarizeTextCleanerAudit,
  type TextCleanerAuditCheck,
  type TextCleanerLastRun,
  type TextCleanerWorkflow,
} from "./studio";

const IMPORT_LIMIT_BYTES = 1_000_000;

const cleanActionIcons: Record<string, LucideIcon> = {
  trim: Scissors,
  "trim-lines": AlignLeft,
  "extra-spaces": Space,
  "empty-lines": ListMinus,
  "collapse-blank-lines": Minimize2,
  "dedupe-lines": ListFilter,
  "sort-az": ArrowDownAZ,
  "sort-za": ArrowDownZA,
};
const groupIcons: Record<TextActionGroup, LucideIcon> = {
  clean: Scissors,
  arabic: Languages,
  extract: Search,
  format: List,
  case: CaseSensitive,
};

function formatStatsLine(stats: ReturnType<typeof computeStats>) {
  return `${stats.characters.toLocaleString()} chars / ${stats.words.toLocaleString()} words / ${stats.lines.toLocaleString()} lines`;
}

function signed(value: number) {
  if (!value) return "0";
  return `${value > 0 ? "+" : ""}${value.toLocaleString()}`;
}

function auditToWarning(check: TextCleanerAuditCheck): WarningMessage {
  return {
    id: check.id,
    title: check.title,
    message: check.message,
    severity:
      check.severity === "error"
        ? "danger"
        : check.severity === "warning"
          ? "warning"
          : check.severity === "pass"
            ? "success"
            : "info",
  };
}

function SummaryCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="min-w-0 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-base)] p-3 shadow-[var(--shadow-xs)]">
      <div className="font-mono text-xs font-bold uppercase tracking-[0.08em] text-[var(--color-text-tertiary)]">
        {label}
      </div>
      <div className="mt-1 break-words text-base font-black tracking-[-0.02em] text-[var(--color-text-primary)]">
        {value}
      </div>
      <p className="mt-1 text-xs leading-5 text-[var(--color-text-secondary)]">
        {detail}
      </p>
    </div>
  );
}

export default function TextCleanerClient() {
  const importRef = useRef<HTMLInputElement>(null);
  const sourceRef = useRef<HTMLTextAreaElement>(null);
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [activeGroup, setActiveGroup] = useState<TextActionGroup>("clean");
  const [selectedActionIds, setSelectedActionIds] = useState<string[]>([]);
  const [prefixText, setPrefixText] = useState(DEFAULT_PREFIX_TEXT);
  const [suffixText, setSuffixText] = useState(DEFAULT_SUFFIX_TEXT);
  const [lastRun, setLastRun] = useState<TextCleanerLastRun | null>(null);
  const [exporting, setExporting] = useState(false);
  const [showAllPresets, setShowAllPresets] = useState(false);
  const [importMessage, setImportMessage] = useState<WarningMessage | null>(
    null,
  );

  const currentWorkflow = useMemo<TextCleanerWorkflow>(
    () => ({ actionIds: selectedActionIds, prefixText, suffixText }),
    [prefixText, selectedActionIds, suffixText],
  );
  const activeWorkflow = lastRun?.workflow ?? currentWorkflow;
  const isCurrent = isTextCleanerResultCurrent(lastRun, input, currentWorkflow);
  const canUseResult = isCurrent && Boolean(output);
  const inputStats = useMemo(() => computeStats(input), [input]);
  const outputStats = useMemo(() => computeStats(output), [output]);
  const activeTransforms =
    TEXT_ACTION_GROUPS.find((group) => group.id === activeGroup)?.transforms ??
    [];
  const selectedTransforms = selectedActionIds
    .map(getTransformById)
    .filter((item): item is NonNullable<typeof item> => Boolean(item));
  const snapshot = useMemo(
    () =>
      buildTextCleanerSnapshot({
        input,
        output,
        workflow: activeWorkflow,
        hasRun: Boolean(lastRun),
        isCurrent,
      }),
    [activeWorkflow, input, isCurrent, lastRun, output],
  );
  const audit = useMemo(() => buildTextCleanerAudit(snapshot), [snapshot]);
  const auditSummary = useMemo(() => summarizeTextCleanerAudit(audit), [audit]);
  const summaryCards = useMemo(
    () => buildTextCleanerSummaryCards(snapshot, audit),
    [audit, snapshot],
  );
  const canExportResult = Boolean(
    lastRun && isCurrent && !auditSummary.counts.error,
  );

  useEffect(() => {
    if (
      window.matchMedia("(hover: hover) and (pointer: fine)").matches &&
      (document.activeElement === document.body ||
        document.activeElement === document.documentElement) &&
      (!window.location.hash || window.location.hash === "#tool-workspace")
    ) {
      sourceRef.current?.focus({ preventScroll: true });
    }
  }, []);

  function focusSource() {
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      sourceRef.current?.focus({ preventScroll: true });
    }
  }

  function runWorkflow(
    workflow: TextCleanerWorkflow,
    source = input,
    kind: TextCleanerLastRun["kind"] = "pipeline",
  ) {
    const normalized = normalizeTextCleanerWorkflow(workflow);
    const result = runTextCleanerWorkflow(source, normalized);
    setOutput(result);
    setLastRun({
      input: source,
      workflow: normalized,
      kind,
    });
    setImportMessage(null);
  }

  function runAction(actionId: string) {
    runWorkflow({ actionIds: [actionId], prefixText, suffixText }, input, "single");
  }

  function togglePipelineAction(actionId: string) {
    setSelectedActionIds((current) =>
      current.includes(actionId)
        ? current.filter((id) => id !== actionId)
        : [...current, actionId],
    );
  }

  function movePipelineAction(index: number, direction: -1 | 1) {
    setSelectedActionIds((current) => {
      const target = index + direction;
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  function runSelectedPipeline() {
    runWorkflow(currentWorkflow);
  }

  function applyPreset(actionIds: string[]) {
    const workflow = { actionIds, prefixText, suffixText };
    setSelectedActionIds(actionIds);
    setActiveGroup(firstWorkflowGroup(workflow));
    if (input) runWorkflow(workflow);
  }

  function resetAll() {
    setInput("");
    setOutput("");
    setSelectedActionIds([]);
    setPrefixText(DEFAULT_PREFIX_TEXT);
    setSuffixText(DEFAULT_SUFFIX_TEXT);
    setActiveGroup("clean");
    setLastRun(null);
    setImportMessage(null);
    focusSource();
  }

  function loadSample() {
    const workflow = DEFAULT_TEXT_CLEANER_WORKFLOW;
    setInput(SAMPLE_TEXT);
    setSelectedActionIds([...workflow.actionIds]);
    setPrefixText(workflow.prefixText);
    setSuffixText(workflow.suffixText);
    setActiveGroup("clean");
    runWorkflow(workflow, SAMPLE_TEXT);
    focusSource();
  }

  function useOutputAsInput() {
    if (!canUseResult) return;
    setInput(output);
    setOutput("");
    setLastRun(null);
    focusSource();
  }

  function downloadResult() {
    if (!canUseResult) return;
    downloadTextFile({
      content: output,
      filename: "cleaned-text.txt",
      mimeType: "text/plain;charset=utf-8",
    });
  }

  function downloadWorkflow() {
    downloadTextFile({
      content: `${JSON.stringify(createTextCleanerProject(currentWorkflow), null, 2)}\n`,
      filename: "text-cleaner-workflow.json",
      mimeType: "application/json;charset=utf-8",
    });
  }

  function downloadReport() {
    if (!isCurrent) return;
    downloadTextFile({
      content: buildTextCleanerMarkdownReport(snapshot, audit),
      filename: "text-cleaner-report.md",
      mimeType: "text/markdown;charset=utf-8",
    });
  }

  function downloadMetrics() {
    if (!isCurrent) return;
    downloadTextFile({
      content: buildTextCleanerMetricsCsv(snapshot),
      filename: "text-cleaner-metrics.csv",
      mimeType: "text/csv;charset=utf-8",
    });
  }

  function downloadJavaScript() {
    downloadTextFile({
      content: buildTextCleanerJavaScript(currentWorkflow),
      filename: "text-cleaner-pipeline.js",
      mimeType: "text/javascript;charset=utf-8",
    });
  }

  async function downloadProductionPack() {
    if (!canExportResult) return;
    setExporting(true);
    try {
      const zip = new JSZip();
      const files = buildTextCleanerProductionFiles(snapshot);
      for (const [filename, content] of Object.entries(files))
        zip.file(filename, content);
      const blob = await zip.generateAsync({ type: "blob" });
      downloadBlobFile({ blob, filename: "text-cleaner-production-pack.zip" });
    } finally {
      setExporting(false);
    }
  }

  async function importWorkflow(file: File) {
    if (file.size > IMPORT_LIMIT_BYTES) {
      setImportMessage({
        id: "import-size",
        title: "Workflow file is too large",
        message: "Choose a Text Cleaner workflow JSON file smaller than 1 MB.",
        severity: "danger",
      });
      return;
    }

    try {
      const workflow = parseTextCleanerProject(await file.text());
      setSelectedActionIds(workflow.actionIds);
      setPrefixText(workflow.prefixText);
      setSuffixText(workflow.suffixText);
      setActiveGroup(firstWorkflowGroup(workflow));
      setOutput("");
      setLastRun(null);
      setImportMessage({
        id: "import-success",
        title: "Workflow imported",
        message: `${workflow.actionIds.length} ordered ${workflow.actionIds.length === 1 ? "step was" : "steps were"} loaded. Input text was not changed.`,
        severity: "success",
      });
    } catch (error) {
      setImportMessage({
        id: "import-error",
        title: "Workflow import failed",
        message:
          error instanceof Error
            ? error.message
            : "The selected workflow could not be read.",
        severity: "danger",
      });
    }
  }

  return (
    <ToolLayoutTextWorkbench
      inputSlot={
        <EditorPanel
          title="1. Source text"
          value={input}
          onChange={setInput}
          textareaRef={sourceRef}
          textareaLabel="Source text"
          direction="auto"
          compact
          minRows={4}
          placeholder="Paste or type your text here..."
          footer={formatStatsLine(inputStats)}
          footerActions={
            <>
              <Button
                size="sm"
                variant="secondary"
                onClick={loadSample}
                title="Load example text and run the basic cleanup workflow"
                leftIcon={<Sparkles className="h-4 w-4" aria-hidden />}
                className="min-h-11 lg:min-h-9"
              >
                Sample
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={!canUseResult}
                onClick={useOutputAsInput}
                leftIcon={<Upload className="h-4 w-4" aria-hidden />}
                className="min-h-11 lg:min-h-9"
              >
                Use output as input
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={resetAll}
                leftIcon={<RotateCcw className="h-4 w-4" aria-hidden />}
                className="min-h-11 lg:min-h-9"
              >
                Reset
              </Button>
            </>
          }
        />
      }
      outputSlot={
        <EditorPanel
          title="2. Cleaned result"
          value={output}
          readOnly
          textareaLabel="Cleaned result"
          textareaDescribedBy="text-cleaner-result-status"
          direction="auto"
          compact
          minRows={4}
          placeholder="Choose Run on an action or select a preset to see the result."
          footer={
            <>
              <span id="text-cleaner-result-status" role="status" className="block">
                {!lastRun
                  ? "No result yet. Run an action or try Sample for an instant example."
                  : !isCurrent
                    ? "Output is out of date. Run the action or workflow again."
                    : !output
                      ? "Completed with empty output. Review the production checks."
                      : "Current result ready."}
              </span>
              {lastRun && isCurrent ? (
                <span className="block">
                  {`${formatStatsLine(outputStats)} / ${signed(snapshot.metrics.characterDelta)} chars / ${snapshot.metrics.changedLines.toLocaleString()} lines changed`}
                </span>
              ) : null}
            </>
          }
          footerActions={
            <>
              <CopyButton
                key={canUseResult ? "current" : "unavailable"}
                text={canUseResult ? output : ""}
                disabled={!canUseResult}
                size="sm"
                variant="secondary"
                className="min-h-11 lg:min-h-9"
              >
                Copy
              </CopyButton>
              <Button
                size="sm"
                variant="secondary"
                disabled={!canUseResult}
                onClick={downloadResult}
                leftIcon={<Download className="h-4 w-4" aria-hidden />}
                className="min-h-11 lg:min-h-9"
              >
                Download
              </Button>
            </>
          }
        />
      }
      primaryActionsSlot={
        <section
          aria-labelledby="text-cleaner-actions-title"
          className="space-y-2 rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-surface-base)] p-3 shadow-[var(--shadow-xs)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 id="text-cleaner-actions-title" className="text-base font-black text-[var(--color-text-primary)]">
                Actions library
              </h2>
              <p className="text-xs leading-5 text-[var(--color-text-secondary)]">
                Run one action now or add it to an ordered workflow.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                className="min-h-11 lg:min-h-9"
                disabled={!input || !selectedActionIds.length}
                onClick={runSelectedPipeline}
                leftIcon={<Play className="h-4 w-4" aria-hidden />}
              >
                Run workflow ({selectedActionIds.length})
              </Button>
              {lastRun && isCurrent ? (
                <a href="#tool-result" className="inline-flex min-h-11 items-center rounded-[var(--radius-sm)] px-2 text-sm font-semibold text-[var(--color-primary-text-strong)] focus-visible:shadow-[var(--focus-ring)] lg:hidden">
                  View result
                </a>
              ) : null}
            </div>
          </div>
          <SegmentedControl<TextActionGroup>
            ariaLabel="Text action group"
            value={activeGroup}
            onChange={setActiveGroup}
            options={TEXT_ACTION_GROUPS.map((group) => ({
              value: group.id,
              label: group.label,
            }))}
            fullWidth
            className="[&>button]:min-h-11 lg:[&>button]:min-h-9"
          />
          {activeGroup === "format" ? (
            <div className="grid gap-3 md:grid-cols-2">
              <label className="grid gap-1.5 font-mono text-xs font-bold uppercase tracking-[0.08em] text-[var(--color-text-tertiary)]">
                Prefix text
                <Input
                  value={prefixText}
                  onChange={(event) => setPrefixText(event.target.value)}
                  placeholder={DEFAULT_PREFIX_TEXT}
                  maxLength={500}
                  size="sm"
                />
              </label>
              <label className="grid gap-1.5 font-mono text-xs font-bold uppercase tracking-[0.08em] text-[var(--color-text-tertiary)]">
                Suffix text
                <Input
                  value={suffixText}
                  onChange={(event) => setSuffixText(event.target.value)}
                  placeholder={DEFAULT_SUFFIX_TEXT}
                  maxLength={500}
                  size="sm"
                />
              </label>
            </div>
          ) : null}
          <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 lg:grid-cols-4" aria-label="Available text actions">
            {activeTransforms.map((transform) => {
              const selected = selectedActionIds.includes(transform.id);
              const Icon = cleanActionIcons[transform.id] ?? groupIcons[activeGroup];
              return (
                <Card
                  key={transform.id}
                  padding="sm"
                  className={`flex min-w-0 flex-col gap-2 p-2.5 ${selected ? "border-[var(--color-primary-border)] bg-[var(--color-primary-soft)]" : ""}`}
                >
                  <div className="min-w-0 flex-1">
                    <h3 className="flex items-start gap-1.5 text-xs font-bold leading-4 text-[var(--color-text-primary)] sm:text-sm">
                      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-primary-text-strong)]" aria-hidden />
                      <span className="min-w-0 break-words">{transform.label}</span>
                    </h3>
                    <p className="mt-1 text-xs leading-4 text-[var(--color-text-secondary)]">
                      {transform.title}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    <Button
                      size="sm"
                      className="min-h-11 gap-1 px-1 text-xs lg:min-h-8 lg:px-1.5 [&>svg]:hidden sm:[&>svg]:block"
                      disabled={!input}
                      onClick={() => runAction(transform.id)}
                      aria-label={`Run ${transform.label}`}
                      leftIcon={<Play className="h-3.5 w-3.5" aria-hidden />}
                    >
                      Run
                    </Button>
                    <Button
                      size="sm"
                      className="min-h-11 gap-1 px-1 text-xs lg:min-h-8 lg:px-1.5 [&>svg]:hidden sm:[&>svg]:block"
                      variant={selected ? "soft" : "secondary"}
                      onClick={() => togglePipelineAction(transform.id)}
                      aria-label={`${selected ? "Remove" : "Add"} ${transform.label} ${selected ? "from" : "to"} workflow`}
                      aria-pressed={selected}
                      leftIcon={
                        selected ? <X className="h-3.5 w-3.5" aria-hidden /> : <Plus className="h-3.5 w-3.5" aria-hidden />
                      }
                    >
                      {selected ? "Remove" : "Add"}
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        </section>
      }
      optionsSlot={
        <ToolControlPanel
          title="3. Build the cleaning workflow"
          description="Choose a preset or assemble ordered cleanup steps. Processing stays in this browser; workflow exports never include your source text."
          sticky={false}
        >
          <ControlSection
            title="Quick presets"
            description="Presets select an ordered workflow and run immediately when input is available."
          >
            <ControlGrid columns={3}>
              {(showAllPresets ? TEXT_CLEANER_PRESETS : TEXT_CLEANER_PRESETS.slice(0, 6)).map((preset) => (
                <Button
                  key={preset.id}
                  size="sm"
                  variant="secondary"
                  onClick={() => applyPreset(preset.actionIds)}
                  title={preset.description}
                >
                  {preset.title}
                </Button>
              ))}
            </ControlGrid>
            {TEXT_CLEANER_PRESETS.length > 6 ? (
              <Button className="mt-2" size="sm" variant="ghost" onClick={() => setShowAllPresets((value) => !value)}>
                {showAllPresets ? "Show fewer presets" : `Show all ${TEXT_CLEANER_PRESETS.length} presets`}
              </Button>
            ) : null}
          </ControlSection>

          <ControlSection
            title="Selected workflow"
            description="Steps run from left to right. Reorder them before running or exporting the workflow."
            action={
              <Button
                size="sm"
                variant="ghost"
                disabled={!selectedActionIds.length}
                onClick={() => setSelectedActionIds([])}
              >
                Clear
              </Button>
            }
          >
            {selectedTransforms.length ? (
              <ol className="space-y-2">
                {selectedTransforms.map((transform, index) => (
                  <li
                    key={transform.id}
                    className="flex min-w-0 items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-raised)] p-2"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[var(--radius-full)] bg-[var(--color-surface-subtle)] font-mono text-xs font-bold text-[var(--color-text-tertiary)]">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-xs font-bold text-[var(--color-text-primary)]">
                      {transform.label}
                    </span>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7 min-h-0"
                      disabled={index === 0}
                      onClick={() => movePipelineAction(index, -1)}
                      aria-label={`Move ${transform.label} earlier`}
                      leftIcon={
                        <ChevronUp className="h-3.5 w-3.5" aria-hidden />
                      }
                    >
                      Move earlier
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7 min-h-0"
                      disabled={index === selectedTransforms.length - 1}
                      onClick={() => movePipelineAction(index, 1)}
                      aria-label={`Move ${transform.label} later`}
                      leftIcon={
                        <ChevronDown className="h-3.5 w-3.5" aria-hidden />
                      }
                    >
                      Move later
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7 min-h-0"
                      onClick={() => togglePipelineAction(transform.id)}
                      aria-label={`Remove ${transform.label} from selected steps`}
                      leftIcon={<X className="h-3.5 w-3.5" aria-hidden />}
                    >
                      Remove step
                    </Button>
                  </li>
                ))}
              </ol>
            ) : (
              <Card
                padding="sm"
                className="text-sm leading-6 text-[var(--color-text-secondary)]"
              >
                Add actions from the library above or choose a preset to build a
                reusable cleanup workflow.
              </Card>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                disabled={!input || !selectedActionIds.length}
                onClick={runSelectedPipeline}
                leftIcon={<Play className="h-4 w-4" aria-hidden />}
              >
                Run selected workflow
              </Button>
            </div>
          </ControlSection>
        </ToolControlPanel>
      }
      statsSlot={
        <div className="space-y-4">
          {importMessage ? <WarningPanel messages={[importMessage]} /> : null}

          <ToolControlPanel
            title="4. Cleanup snapshot"
            description="Compare the current source and the last generated result before shipping or chaining another pass."
            sticky={false}
          >
            <section
              className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1"
              aria-label="Text Cleaner summary"
            >
              {summaryCards.map((card) => (
                <SummaryCard key={card.label} {...card} />
              ))}
            </section>
          </ToolControlPanel>

          <ToolControlPanel
            title="5. Production checks"
            description="Review workflow order, result freshness, destructive steps, performance, and export privacy."
            sticky={false}
          >
            <WarningPanel messages={audit.map(auditToWarning)} />
          </ToolControlPanel>

          <ToolControlPanel
            title="6. Production handoff"
            description="Export the reusable workflow, audit artifacts, or the cleaned result pack. Workflow JSON and reports exclude source content; the ZIP intentionally includes the cleaned result."
            sticky={false}
          >
            <input
              ref={importRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) void importWorkflow(file);
              }}
            />
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => importRef.current?.click()}
                leftIcon={<Upload className="h-4 w-4" aria-hidden />}
              >
                Import workflow
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={downloadWorkflow}
                leftIcon={<FileJson className="h-4 w-4" aria-hidden />}
              >
                Workflow JSON
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={!isCurrent}
                onClick={downloadReport}
                leftIcon={<FileText className="h-4 w-4" aria-hidden />}
              >
                Markdown report
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={!isCurrent}
                onClick={downloadMetrics}
                leftIcon={<Table2 className="h-4 w-4" aria-hidden />}
              >
                Metrics CSV
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={downloadJavaScript}
                leftIcon={<Braces className="h-4 w-4" aria-hidden />}
              >
                JavaScript runner
              </Button>
              <Button
                size="sm"
                disabled={!canExportResult}
                loading={exporting}
                onClick={() => void downloadProductionPack()}
                leftIcon={<Archive className="h-4 w-4" aria-hidden />}
              >
                Production ZIP
              </Button>
            </div>
            {!canExportResult ? (
              <p className="text-xs leading-5 text-[var(--color-text-tertiary)]">
                Run a valid action or workflow on the current input before creating the
                production ZIP.
              </p>
            ) : null}
          </ToolControlPanel>
        </div>
      }
    />
  );
}
