"use client";

import { useState } from "react";

import RichTextEditor from "@/components/Editor";
import { Input, Select, Textarea } from "@/components/ui";
import categoriesData from "@/data/category.json";
import { isImageMimeType } from "../domain/assets";
import { REDISTRIBUTABLE_LICENSES, isClearLicense } from "../domain/review";
import { DIFFICULTIES, type Difficulty, type ProjectAsset, type ProjectAttribution, type ProjectMetadata } from "../domain/types";
import { LabelledField } from "./LabelledField";
import type { ProjectDraft } from "./projectDraft";

const readable = (name: string) => name.replace(/-/g, " ").replace(/^./, (letter) => letter.toUpperCase());

function parseList(text: string): string[] {
  return [...new Set(text.split(",").map((item) => item.trim()).filter(Boolean))];
}

/** Keeps what was typed (such as a trailing comma) while reporting a clean list. */
function ListInput({ value, onChange, ...props }: { value: string[]; onChange: (value: string[]) => void } & Omit<React.ComponentProps<typeof Input>, "value" | "onChange">) {
  const [text, setText] = useState(value.join(", "));
  const shown = parseList(text).join() === value.join() ? text : value.join(", ");
  return <Input {...props} value={shown} onChange={(event) => { setText(event.target.value); onChange(parseList(event.target.value)); }} />;
}

function CheckboxGroup({ legend, help, options, value, onChange, disabled }: { legend: string; help?: string; options: string[]; value: string[]; onChange: (value: string[]) => void; disabled: boolean }) {
  return (
    <fieldset disabled={disabled}>
      <legend className="text-sm font-semibold text-[var(--color-text-primary)]">{legend}</legend>
      {help ? <p className="mt-1 text-xs leading-5 text-[var(--color-text-tertiary)]">{help}</p> : null}
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((option) => (
          <label key={option} className="flex min-h-10 cursor-pointer items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-control-bg)] px-3 text-sm text-[var(--color-text-secondary)] has-[:checked]:border-[var(--color-primary-border)] has-[:checked]:bg-[var(--color-primary-soft)] has-[:checked]:text-[var(--color-primary-text-strong)] has-[:focus-visible]:shadow-[var(--focus-ring)]">
            <input
              type="checkbox"
              className="h-4 w-4 accent-[var(--color-primary)] focus-visible:outline-none"
              checked={value.includes(option)}
              onChange={(event) => onChange(event.target.checked ? [...value, option] : value.filter((item) => item !== option))}
            />
            {readable(option)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function DetailsPanel({
  draft,
  onChange,
  assets,
  slugLocked,
  readOnly,
  errors,
  contentKey,
}: {
  draft: ProjectDraft;
  onChange: (change: Partial<ProjectDraft>) => void;
  assets: ProjectAsset[];
  slugLocked: boolean;
  readOnly: boolean;
  errors: Record<string, string>;
  /** Remounts the rich text editor, which only reads its content once. */
  contentKey: string;
}) {
  const { metadata } = draft;
  const setMetadata = (change: Partial<ProjectMetadata>) => onChange({ metadata: { ...metadata, ...change } });
  const types = [
    ...new Set([
      ...categoriesData.categories.filter((category) => metadata.mainCategory.includes(category.name)).flatMap((category) => category.types),
      ...metadata.secondaryCategory,
    ]),
  ];
  const images = assets.filter((asset) => isImageMimeType(asset.mimeType));

  return (
    <div className="space-y-5">
      <LabelledField label="Title" required error={errors.title}>
        {(control) => <Input {...control} dir="auto" maxLength={200} disabled={readOnly} value={draft.title} onChange={(event) => onChange({ title: event.target.value })} />}
      </LabelledField>

      <LabelledField
        label="Web address (slug)"
        error={errors.slug}
        help={slugLocked ? "Fixed after the first publish, so shared links keep working." : `Leave blank to create it from the title. The page will be at /elements/${draft.slug || "your-title"}`}
      >
        {(control) => <Input {...control} maxLength={80} spellCheck={false} disabled={readOnly || slugLocked} value={draft.slug} placeholder="created-from-the-title" onChange={(event) => onChange({ slug: event.target.value.toLowerCase().replace(/\s+/g, "-") })} />}
      </LabelledField>

      <LabelledField label="Short description" required error={errors["metadata.shortDescription"]} help={`One or two sentences for project lists and search engines. ${metadata.shortDescription.length} of 300 characters.`}>
        {(control) => <Textarea {...control} dir="auto" rows={3} maxLength={300} disabled={readOnly} value={metadata.shortDescription} onChange={(event) => setMetadata({ shortDescription: event.target.value })} />}
      </LabelledField>

      <CheckboxGroup legend="Categories (choose at least one to publish)" options={categoriesData.categories.map((category) => category.name)} value={metadata.mainCategory} disabled={readOnly} onChange={(mainCategory) => setMetadata({ mainCategory })} />
      {types.length > 0 ? <CheckboxGroup legend="Types" help="Optional. Visitors can filter by these." options={types} value={metadata.secondaryCategory} disabled={readOnly} onChange={(secondaryCategory) => setMetadata({ secondaryCategory })} /> : null}

      <div className="grid gap-5 sm:grid-cols-2">
        <LabelledField label="Technologies" error={errors["metadata.technologies"]} help="Separate with commas, for example: HTML, CSS, Canvas">
          {(control) => <ListInput {...control} disabled={readOnly} value={metadata.technologies} onChange={(technologies) => setMetadata({ technologies })} />}
        </LabelledField>
        <LabelledField label="Tags" error={errors["metadata.tags"]} help="Separate with commas, for example: menu, animation">
          {(control) => <ListInput {...control} dir="auto" disabled={readOnly} value={metadata.tags} onChange={(tags) => setMetadata({ tags })} />}
        </LabelledField>
        <LabelledField label="Difficulty">
          {(control) => (
            <Select {...control} disabled={readOnly} value={metadata.difficulty ?? ""} onChange={(event) => setMetadata({ difficulty: (event.target.value || null) as Difficulty | null })}>
              <option value="">Not set</option>
              {DIFFICULTIES.map((difficulty) => <option key={difficulty} value={difficulty}>{readable(difficulty)}</option>)}
            </Select>
          )}
        </LabelledField>
        <LabelledField label="Thumbnail" help={images.length ? "Shown when the page is shared." : "Upload an image under Files to choose one."}>
          {(control) => (
            <Select {...control} disabled={readOnly || (images.length === 0 && !metadata.thumbnail)} value={metadata.thumbnail ?? ""} onChange={(event) => setMetadata({ thumbnail: event.target.value || null })}>
              <option value="">None</option>
              {metadata.thumbnail && !images.some((image) => image.path === metadata.thumbnail) ? <option value={metadata.thumbnail}>{metadata.thumbnail} (missing)</option> : null}
              {images.map((image) => <option key={image.path} value={image.path}>{image.path}</option>)}
            </Select>
          )}
        </LabelledField>
      </div>

      <div className="space-y-1.5">
        <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">Detailed description</h3>
        <RichTextEditor key={contentKey} ariaLabel="Detailed description" content={metadata.description} previewMode={readOnly} onUpdate={(description) => setMetadata({ description: description === "<p></p>" ? "" : description })} />
      </div>
    </div>
  );
}

export function CreditsPanel({ attribution, onChange, readOnly, errors }: { attribution: ProjectAttribution; onChange: (attribution: ProjectAttribution) => void; readOnly: boolean; errors: Record<string, string> }) {
  const set = (change: Partial<ProjectAttribution>) => onChange({ ...attribution, ...change });
  const isThirdParty = attribution.origin === "third-party";
  const needsConfirmation = isThirdParty && Boolean(attribution.license) && !isClearLicense(attribution.license);

  return (
    <div className="space-y-5">
      <fieldset disabled={readOnly}>
        <legend className="text-sm font-semibold text-[var(--color-text-primary)]">Who made this code?</legend>
        <div className="mt-2 space-y-2 text-sm text-[var(--color-text-secondary)]">
          <label className="flex min-h-10 items-center gap-2"><input type="radio" name="origin" className="h-4 w-4 accent-[var(--color-primary)]" checked={!isThirdParty} onChange={() => set({ origin: "original" })} /> Darma, or someone contributing it directly</label>
          <label className="flex min-h-10 items-center gap-2"><input type="radio" name="origin" className="h-4 w-4 accent-[var(--color-primary)]" checked={isThirdParty} onChange={() => set({ origin: "third-party" })} /> Someone else (CodePen, GitHub or another site)</label>
        </div>
      </fieldset>

      <LabelledField label="Link to the original" required={isThirdParty} error={errors["metadata.attribution.sourceUrl"]}>
        {(control) => <Input {...control} type="url" inputMode="url" placeholder="https://" disabled={readOnly} value={attribution.sourceUrl} onChange={(event) => set({ sourceUrl: event.target.value })} />}
      </LabelledField>
      <LabelledField label="Author" required={isThirdParty}>
        {(control) => <Input {...control} dir="auto" maxLength={200} disabled={readOnly} value={attribution.author} onChange={(event) => set({ author: event.target.value })} />}
      </LabelledField>
      <LabelledField label="Licence" required={isThirdParty} help="Code being public does not mean it is free to republish. If you cannot find a licence, choose Unknown.">
        {(control) => (
          <Select {...control} disabled={readOnly} value={attribution.license} onChange={(event) => set({ license: event.target.value, rightsConfirmed: false })}>
            <option value="">Not recorded</option>
            <option value="unknown">Unknown</option>
            {attribution.license && attribution.license !== "unknown" && !isClearLicense(attribution.license) ? <option value={attribution.license}>{attribution.license}</option> : null}
            {REDISTRIBUTABLE_LICENSES.map((license) => <option key={license} value={license}>{license}</option>)}
          </Select>
        )}
      </LabelledField>
      {needsConfirmation ? (
        <label className="flex items-start gap-3 rounded-[var(--radius-sm)] border border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] p-3 text-sm leading-6 text-[var(--color-warning-text)]">
          <input type="checkbox" className="mt-1 h-4 w-4 shrink-0 accent-[var(--color-primary)]" disabled={readOnly} checked={attribution.rightsConfirmed} onChange={(event) => set({ rightsConfirmed: event.target.checked })} />
          <span>The licence is unclear. I have permission from the author, or another legal basis, for Darma to republish this code.</span>
        </label>
      ) : null}
      <LabelledField label="Copyright notice" help="Paste any notice the licence asks you to keep. It is shown on the public page.">
        {(control) => <Textarea {...control} dir="auto" rows={6} maxLength={5000} disabled={readOnly} value={attribution.notice} onChange={(event) => set({ notice: event.target.value })} />}
      </LabelledField>
    </div>
  );
}
