"use client";

import { Select } from "@/components/ui";
import { OCR_DOWNLOAD, type OcrLanguage } from "../ocr";
import { Labelled } from "./parts";

export function OcrLanguageField({ value, disabled, onChange }: { value: OcrLanguage; disabled?: boolean; onChange: (value: OcrLanguage) => void }) {
  return (
    <Labelled id="ocr-language" label="Language in the picture" help={`The first time, your browser downloads the reading software for this language (${OCR_DOWNLOAD[value]}). It comes from this site.`}>
      <Select id="ocr-language" value={value} disabled={disabled} aria-describedby="ocr-language-help" onChange={(event) => onChange(event.target.value as OcrLanguage)}>
        <option value="eng">English</option><option value="ara">Arabic</option><option value="eng+ara">English and Arabic together</option>
      </Select>
    </Labelled>
  );
}
