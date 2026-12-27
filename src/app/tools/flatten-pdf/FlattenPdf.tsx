"use client";

import { useState } from "react";
import { loadTextFonts } from "@/features/pdf/textFonts";
import { PdfToolForm, SettingError } from "@/features/pdf/ui/PdfToolForm";
import { Check, count, Notice, secondaryText } from "@/features/pdf/ui/parts";
import { InlineError } from "@/components/ui";
import { countInteractive, flattenPdf } from "./engine";

type Details = Awaited<ReturnType<typeof countInteractive>>;

export default function FlattenPdf() {
  const [fields, setFields] = useState(true);
  const [comments, setComments] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [found, setFound] = useState<Details | null>(null);
  const nothing = found !== null && !found.fields && !found.comments;
  return (
    <PdfToolForm<Details>
      action="Flatten PDF"
      canRun={!nothing}
      prepare={loadTextFonts}
      inspect={async (_, file) => countInteractive(await file.arrayBuffer())}
      onOpen={(details) => { setFound(details); setFields(details.fields > 0); setComments(!details.fields && details.comments > 0); setAgreed(false); }}
      run={async ({ file, base, signal, onProgress }) => {
        if (!fields && !comments) throw new SettingError("Choose what to flatten.", "flatten-fields");
        if (!agreed) throw new SettingError("Tick this box to continue.", "flatten-agree");
        const { blob, ...result } = await flattenPdf(await file.arrayBuffer(), { fields, comments }, signal, onProgress);
        const done = [result.fields ? count(result.fields, "form field") : "", result.comments ? count(result.comments, "comment") : ""].filter(Boolean).join(" and ");
        return {
          files: [{ name: `${base}-flat.pdf`, blob }], title: "Your PDF is ready",
          summary: `${done || "Nothing"} became part of the page.${result.left ? ` ${count(result.left, "comment")} had no picture to use, so ${result.left === 1 ? "it was" : "they were"} left as before.` : ""}`,
        };
      }}
    >
      {({ details, settingError }) => nothing ? (
        <p className={secondaryText}>This PDF has no form fields or comments, so there is nothing to flatten.</p>
      ) : (
        <div className="space-y-4">
          <div>
            {details.fields ? <Check id="flatten-fields" checked={fields} onChange={setFields}>Form fields ({details.fields})</Check> : null}
            {details.comments ? <Check id={details.fields ? "flatten-comments" : "flatten-fields"} checked={comments} onChange={setComments}>Comments, highlights and drawings ({details.comments})</Check> : null}
          </div>
          {details.signed ? <Notice>This PDF has a digital signature. Any change, including this one, makes that signature invalid.</Notice> : null}
          <Check id="flatten-agree" checked={agreed} onChange={setAgreed}>I understand that nobody can fill or edit these parts in the new file</Check>
          <p className={secondaryText}>Your original file does not change. Keep it if you may need the form again.</p>
          <InlineError>{settingError?.message}</InlineError>
        </div>
      )}
    </PdfToolForm>
  );
}
