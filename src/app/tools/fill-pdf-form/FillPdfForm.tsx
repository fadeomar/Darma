"use client";

import { useEffect, useRef, useState } from "react";
import { Button, InlineError, Input, Select, Textarea } from "@/components/ui";
import { LeaveDialog } from "@/features/pdf/page/LeaveDialog";
import { PageStage } from "@/features/pdf/page/PageStage";
import { useLeaveGuard } from "@/features/pdf/page/useLeaveGuard";
import { loadTextFonts } from "@/features/pdf/textFonts";
import { PdfToolForm, SettingError } from "@/features/pdf/ui/PdfToolForm";
import { Check, count, labelText, Notice, secondaryText } from "@/features/pdf/ui/parts";
import { fillForm, readForm, type FormDetails, type FormField, type FormValue } from "./formFields";

const idOf = (index: number) => `form-field-${index}`;
const isEmpty = (value: FormValue) => value === "" || value === false || (Array.isArray(value) && !value.length);

function FieldInput({ field, index, value, invalid, onChange, onFocus }: { field: FormField; index: number; value: FormValue; invalid: boolean; onChange: (value: FormValue) => void; onFocus: () => void }) {
  const id = idOf(index);
  const label = <>{field.label}{field.required ? <span className="font-normal"> (required)</span> : null}{field.readOnly ? <span className="font-normal"> (cannot be changed)</span> : null}</>;
  const shared = { id, disabled: field.readOnly, "aria-required": field.required, "aria-invalid": invalid, "aria-describedby": "form-error", onFocus } as const;
  if (field.kind === "check") {
    return <label className={`${labelText} flex min-h-11 items-center gap-2.5`}><input {...shared} type="checkbox" checked={Boolean(value)} onChange={(event) => onChange(event.target.checked)} className="size-5 shrink-0 accent-[var(--color-primary)]" /><span className="min-w-0 [overflow-wrap:anywhere]">{label}</span></label>;
  }
  if (field.kind === "radio") {
    return (
      <fieldset disabled={field.readOnly} className="min-w-0" onFocus={onFocus}>
        <legend className={labelText}>{label}</legend>
        {field.options.map((option, at) => (
          <label key={option} className="flex min-h-11 items-center gap-2.5 text-sm text-[var(--color-text-primary)]">
            <input id={at ? undefined : id} type="radio" name={id} checked={value === option} aria-describedby="form-error" onChange={() => onChange(option)} className="size-5 shrink-0 accent-[var(--color-primary)]" /><bdi>{option}</bdi>
          </label>
        ))}
        {value && !field.required ? <Button size="sm" variant="secondary" onClick={() => onChange("")}>Clear this answer</Button> : null}
      </fieldset>
    );
  }
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className={`${labelText} block [overflow-wrap:anywhere]`}>{label}</label>
      {field.kind === "choice" ? (
        <Select {...shared} value={String(value)} onChange={(event) => onChange(event.target.value)}><option value="">No answer</option>{[...new Set([...field.options, String(value)])].filter(Boolean).map((option) => <option key={option}>{option}</option>)}</Select>
      ) : field.kind === "list" ? (
        <select {...shared} multiple size={Math.min(5, field.options.length)} value={value as string[]} onChange={(event) => onChange(Array.from(event.target.selectedOptions, (option) => option.value))} className="w-full rounded-lg border border-[var(--color-border-default)] bg-[var(--color-surface-base)] p-2 text-base">{field.options.map((option) => <option key={option}>{option}</option>)}</select>
      ) : field.kind === "multiline" ? (
        <Textarea {...shared} dir="auto" rows={4} maxLength={field.maxLength} value={String(value)} onChange={(event) => onChange(event.target.value)} />
      ) : (
        <Input {...shared} dir="auto" autoComplete="off" maxLength={field.maxLength} value={String(value)} onChange={(event) => onChange(event.target.value)} />
      )}
    </div>
  );
}

export default function FillPdfForm() {
  const [answers, setAnswers] = useState<Record<string, FormValue>>({});
  const [flatten, setFlatten] = useState(false);
  const [page, setPage] = useState(1);
  const [active, setActive] = useState("");
  const [details, setDetails] = useState<FormDetails | null>(null);
  const [saved, setSaved] = useState<Record<string, FormValue> | null>(null);
  const guard = useLeaveGuard(Object.keys(answers).length > 0 && saved !== answers);
  const list = useRef<HTMLDivElement>(null);
  // The page follows the question, without moving the question itself.
  useEffect(() => { list.current?.querySelector(`[data-place="${CSS.escape(active)}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest" }); }, [active, page]);
  const none = details !== null && !details.fields.length;

  return (
    <>
      <PdfToolForm<FormDetails>
        action="Save filled PDF"
        keepOpen
        canRun={!none}
        prepare={loadTextFonts}
        inspect={async (_, file) => readForm(await file.arrayBuffer())}
        onOpen={(next) => { setDetails(next); setAnswers({}); setSaved(null); setPage(next.fields[0]?.page || 1); setActive(""); }}
        run={async ({ file, base, signal }) => {
          const missing = details!.fields.findIndex((field) => field.required && !field.readOnly && isEmpty(answers[field.name] ?? field.value));
          if (missing >= 0) throw new SettingError(`Answer the required question: ${details!.fields[missing].label}.`, idOf(missing));
          const result = await fillForm(await file.arrayBuffer(), answers, flatten, signal);
          setSaved(answers);
          return {
            files: [{ name: `${base}-filled.pdf`, blob: result.blob }], title: "Your form is ready",
            summary: `${flatten ? "The answers are now part of the page and cannot be edited." : "The answers can still be edited in the new file."}${result.missing.length ? ` We could not draw ${result.missing.slice(0, 5).join(" ")}. Check those answers.` : ""} Look through it before you send it.`,
          };
        }}
      >
        {({ document, pageCount, settingError, changed }) => {
          const fields = details?.fields ?? [];
          if (none) {
            return (
              <div className="space-y-2">
                <p className="font-bold text-[var(--color-text-primary)]">We found no fields to fill in this PDF.</p>
                <p className={secondaryText}>{details?.xfa ? "It uses an older Adobe form type (XFA). Only Adobe's own programs can open it." : "It may be a picture of a form, or a form made for printing. You can still write on it with Add text in PDF Studio."}</p>
              </div>
            );
          }
          return (
            <div className="space-y-4">
              {details?.signed ? <Notice>This PDF has a digital signature. Filling the form will make that signature invalid.</Notice> : null}
              {details?.xfa ? <Notice>This form also has an Adobe-only part (XFA), which will be removed. Check the result carefully.</Notice> : null}
              {details?.scripts ? <Notice>This form has automatic sums or checks. They do not run here, so fill in totals yourself.</Notice> : null}
              {details?.unsupported ? <p className={secondaryText}>{count(details.unsupported, "field")} cannot be filled here, such as buttons and digital signature boxes.</p> : null}
              <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
                <div className="order-2 space-y-4 lg:order-1 lg:max-h-[38rem] lg:overflow-y-auto lg:p-1">
                  {fields.map((field, index) => (
                    <div key={field.name} className="space-y-3">
                      {pageCount > 1 && field.page !== fields[index - 1]?.page ? <h3 className="border-b border-[var(--color-border-default)] pb-1 text-base font-bold text-[var(--color-text-primary)]">{field.page ? `Page ${field.page}` : "Not shown on a page"}</h3> : null}
                      <FieldInput field={field} index={index} value={answers[field.name] ?? field.value} invalid={settingError?.field === idOf(index)}
                        onChange={(value) => { setAnswers((current) => ({ ...current, [field.name]: value })); changed(); }}
                        onFocus={() => { setActive(field.name); if (field.page) setPage(field.page); }} />
                    </div>
                  ))}
                </div>
                <div ref={list} className="order-1 min-w-0 lg:order-2">
                  <PageStage document={document} page={page} pageCount={pageCount} onPage={setPage} className="max-lg:h-[min(22rem,45dvh)] max-lg:min-h-60">
                    {() => fields.flatMap((field, index) => field.places.filter((place) => place.page === page).map((place, at) => (
                      // A shortcut for a mouse or finger. The questions themselves are the accessible way in.
                      <span key={`${field.name}-${at}`} aria-hidden data-place={field.name} onClick={() => window.document.getElementById(idOf(index))?.focus()}
                        className={`absolute cursor-pointer rounded-sm border-2 ${active === field.name ? "border-[#b9441a] bg-[#b9441a]/15" : "border-[#0b57d0]/60 bg-[#0b57d0]/10"}`}
                        style={{ left: `${place.rect.x * 100}%`, top: `${place.rect.y * 100}%`, width: `${place.rect.width * 100}%`, height: `${place.rect.height * 100}%` }} />
                    )))}
                  </PageStage>
                  <p className={`${secondaryText} mt-1`}>The page shows the original form. Your answers appear in the saved file.</p>
                </div>
              </div>
              <Check checked={flatten} onChange={setFlatten}>Make the answers part of the page, so they cannot be edited</Check>
              {Object.keys(answers).length ? <Button size="sm" variant="secondary" onClick={() => { setAnswers({}); changed(); }}>Undo all my answers</Button> : null}
              <InlineError id="form-error">{settingError?.message}</InlineError>
            </div>
          );
        }}
      </PdfToolForm>
      {guard.target ? <LeaveDialog unsaved canDownload={false} busy={false} onStay={guard.stay} onDownload={() => {}} onLeave={guard.leave} /> : null}
    </>
  );
}
