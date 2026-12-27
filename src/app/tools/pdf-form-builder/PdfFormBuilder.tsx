"use client";

import { useState } from "react";
import { CircleDot, SquareCheck, TextCursorInput, Trash2, WrapText } from "lucide-react";
import { Button, InlineError, Input } from "@/components/ui";
import { LeaveDialog } from "@/features/pdf/page/LeaveDialog";
import { AreaFields, AreaLayer, PageStage } from "@/features/pdf/page/PageStage";
import { useLeaveGuard } from "@/features/pdf/page/useLeaveGuard";
import type { ViewSurface } from "@/features/pdf/page/PageView";
import { findFreeRect } from "@/features/pdf/page/pageMarks";
import { loadTextFonts } from "@/features/pdf/textFonts";
import { PdfToolForm, SettingError } from "@/features/pdf/ui/PdfToolForm";
import { Check, count, Labelled, labelText, secondaryText } from "@/features/pdf/ui/parts";
import { cn } from "@/lib/cn";
import { buildForm, existingNames, fieldProblem, type NewField } from "./buildForm";

const KINDS = {
  text: { title: "Text box", icon: TextCursorInput, points: [200, 24] },
  multiline: { title: "Long text box", icon: WrapText, points: [260, 80] },
  check: { title: "Tick box", icon: SquareCheck, points: [16, 16] },
  radio: { title: "Radio button", icon: CircleDot, points: [16, 16] },
} as const;
const MAX_FIELDS = 200;

export default function PdfFormBuilder() {
  const [fields, setFields] = useState<NewField[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [adding, setAdding] = useState<NewField["kind"] | null>(null);
  const [page, setPage] = useState(1);
  const [view, setView] = useState<ViewSurface | null>(null);
  const [saved, setSaved] = useState<NewField[] | null>(null);
  const guard = useLeaveGuard(fields.length > 0 && saved !== fields);
  const selected = fields.find((field) => field.id === selectedId);
  const onPage = fields.filter((field) => field.page === page);

  function add(kind: NewField["kind"], point: { x: number; y: number } | null, taken: string[]) {
    if (!view || fields.length >= MAX_FIELDS) return;
    const size = { width: Math.min(0.9, KINDS[kind].points[0] / view.width), height: Math.min(0.9, KINDS[kind].points[1] / view.height) };
    const rect = point
      ? { ...size, x: Math.max(0, Math.min(1 - size.width, point.x)), y: Math.max(0, Math.min(1 - size.height, point.y - size.height / 2)) }
      : findFreeRect(size, onPage.map((field) => field.rect), { x: 0.1, y: 0.1 });
    const last = fields.filter((field) => field.kind === "radio").at(-1);
    let name = kind === "radio" && last ? last.name : "";
    for (let at = 1; !name; at += 1) {
      const wanted = `${kind === "radio" ? "Question" : kind === "check" ? "Tick" : "Text"} ${at}`;
      if (!taken.includes(wanted) && !fields.some((field) => field.name === wanted)) name = wanted;
    }
    const field: NewField = { id: crypto.randomUUID(), kind, name, label: "", value: kind === "radio" ? `Answer ${fields.filter((item) => item.kind === "radio" && item.name === name).length + 1}` : "", checked: false, required: false, page, rect };
    setFields([...fields, field]);
    setSelectedId(field.id);
    setAdding(null);
  }
  const change = (id: string, next: Partial<NewField>) => setFields((list) => list.map((field) => field.id === id ? { ...field, ...next }
    // One question has one chosen answer.
    : next.checked && field.kind === "radio" && field.name === list.find((item) => item.id === id)?.name ? { ...field, checked: false } : field));
  const remove = (id: string) => { setFields((list) => list.filter((field) => field.id !== id)); setSelectedId(""); };

  return (
    <>
      <PdfToolForm<string[]>
        action="Make form"
        keepOpen
        canRun={fields.length > 0}
        prepare={loadTextFonts}
        inspect={async (_, file) => existingNames(await file.arrayBuffer())}
        onOpen={() => { setFields([]); setSelectedId(""); setAdding(null); setPage(1); setSaved(null); }}
        run={async ({ file, base, signal }) => {
          const bytes = await file.arrayBuffer();
          const problem = fieldProblem(fields, await existingNames(bytes));
          if (problem) {
            setPage(fields.find((field) => field.id === problem.id)!.page);
            setSelectedId(problem.id);
            throw new SettingError(problem.message, "builder-name");
          }
          const blob = await buildForm(bytes, fields, signal);
          setSaved(fields);
          return { files: [{ name: `${base}-form.pdf`, blob }], title: "Your form is ready", summary: `It has ${count(fields.length, "new field")}. Open it and try every field before you send it out.` };
        }}
      >
        {({ document, pageCount, details: taken, settingError, changed }) => (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_19rem]">
            <div className="min-w-0 space-y-2">
              <div role="group" aria-label="Add a field" className="flex flex-wrap gap-2">
                {(Object.keys(KINDS) as Array<NewField["kind"]>).map((kind) => {
                  const Icon = KINDS[kind].icon;
                  return <Button key={kind} size="sm" variant={adding === kind ? "primary" : "secondary"} aria-pressed={adding === kind} leftIcon={<Icon aria-hidden className="size-4" />} onClick={() => { setAdding(adding === kind ? null : kind); setSelectedId(""); }}>{KINDS[kind].title}</Button>;
                })}
              </div>
              <div role="status" className={cn(secondaryText, "flex min-h-11 flex-wrap items-center gap-2")}>
                {adding ? <><span>Tap the page where the {KINDS[adding].title.toLowerCase()} should go.</span><Button size="sm" variant="secondary" onClick={() => { add(adding, null, taken); changed(); }}>Place it for me</Button></> : fields.length ? "Drag a field to move it. Drag its corners to resize it." : "Choose a kind of field to add."}
              </div>
              <PageStage document={document} page={page} pageCount={pageCount} onPage={(next) => { setPage(next); setSelectedId(""); }} onSurface={setView}>
                {(surface) => (
                  <AreaLayer view={surface} mode={adding ? "place" : "none"} draftColor="#55b7ff" selectedId={selectedId} onSelect={setSelectedId}
                    areas={onPage.map((field) => ({ id: field.id, rect: field.rect, label: `${KINDS[field.kind].title}: ${field.name}`, color: field.id === settingError?.field ? "#b3261e" : "#2f7de1", opacity: 0.3 }))}
                    onPlace={(point) => { if (adding) add(adding, point, taken); changed(); }}
                    onChange={(id, rect) => { change(id, { rect }); changed(); }} onRemove={(id) => { remove(id); changed(); }} />
                )}
              </PageStage>
            </div>
            <div className="space-y-4">
              {selected ? (
                <div className="space-y-3">
                  <h3 className={labelText}>{KINDS[selected.kind].title}</h3>
                  <Labelled id="builder-label" label="Question" help="Shown to people who use a screen reader, for example Full name. Write it on the page as well.">
                    <Input id="builder-label" dir="auto" value={selected.label} aria-describedby="builder-label-help" onChange={(event) => change(selected.id, { label: event.target.value })} />
                  </Labelled>
                  <Labelled id="builder-name" label={selected.kind === "radio" ? "Question name" : "Field name"} help={selected.kind === "radio" ? "Radio buttons with the same name are one question." : "Each field needs its own name."}>
                    <Input id="builder-name" dir="auto" value={selected.name} aria-describedby="builder-name-help builder-error" aria-invalid={Boolean(settingError)} onChange={(event) => change(selected.id, { name: event.target.value })} />
                  </Labelled>
                  {selected.kind === "check" ? <Check checked={selected.checked} onChange={(checked) => change(selected.id, { checked })}>Ticked to begin with</Check> : (
                    <Labelled id="builder-value" label={selected.kind === "radio" ? "This answer" : "Text to begin with (optional)"}>
                      <Input id="builder-value" dir="auto" value={selected.value} onChange={(event) => change(selected.id, { value: event.target.value })} />
                    </Labelled>
                  )}
                  {selected.kind === "radio" ? <Check checked={selected.checked} onChange={(checked) => change(selected.id, { checked })}>Chosen to begin with</Check> : null}
                  <Check checked={selected.required} onChange={(required) => change(selected.id, { required })}>Required</Check>
                  <InlineError id="builder-error">{settingError?.message}</InlineError>
                  <details><summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">Position and size</summary><AreaFields id="builder-area" rect={selected.rect} onChange={(rect) => change(selected.id, { rect })} /></details>
                  <Button size="sm" variant="secondary" leftIcon={<Trash2 aria-hidden className="size-4" />} onClick={() => { remove(selected.id); changed(); }}>Remove field</Button>
                </div>
              ) : <p className={secondaryText}>Choose a field to name it and set its rules.</p>}
              {fields.length ? (
                <div className="space-y-1">
                  <h3 className={labelText}>Fields ({fields.length})</h3>
                  <ul className="max-h-60 overflow-y-auto">
                    {fields.map((field) => (
                      <li key={field.id}><button type="button" aria-pressed={field.id === selectedId} className="min-h-11 w-full rounded-lg px-2 text-left text-sm [overflow-wrap:anywhere] hover:bg-[var(--color-control-hover)] focus-visible:shadow-[var(--focus-ring)] aria-pressed:bg-[var(--color-primary-soft)] aria-pressed:font-bold" onClick={() => { setPage(field.page); setSelectedId(field.id); setAdding(null); }}>Page {field.page}: <bdi>{field.label || field.name}</bdi>{field.kind === "radio" ? <> (<bdi>{field.value}</bdi>)</> : null}</button></li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          </div>
        )}
      </PdfToolForm>
      {guard.target ? <LeaveDialog unsaved canDownload={false} busy={false} onStay={guard.stay} onDownload={() => {}} onLeave={guard.leave} /> : null}
    </>
  );
}
