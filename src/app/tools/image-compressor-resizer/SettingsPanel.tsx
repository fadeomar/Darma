import { ChevronDown } from "lucide-react";
import { Slider } from "@/components/ui";
import { cn } from "@/lib/cn";
import { CheckField, RadioCard, SelectField, TextField, focusSelf } from "./fields";
import type { Naming, RenameMode } from "./filenameUtils";
import { limitLabel } from "./formatUtils";
import { GOALS } from "./goals";
import { ALL_PRESETS, MAIN_PRESETS, MORE_PRESETS, type Preset } from "./presets";
import { LEVELS, LIMIT_CHOICES, describeSettings, settingsForGoal, type SettingsErrors } from "./settings";
import type { CropFrom, FitMode, OutputFormat, OutputMimeType, ResizeMode, Settings } from "./types";

type Patch = (partial: Partial<Settings>) => void;
type Shared = { settings: Settings; patch: Patch; errors: SettingsErrors };

const groupTitle = "mb-2 text-sm font-bold text-[var(--color-text-primary)]";

const FORMATS: Array<{ value: OutputMimeType; title: string; hint: string }> = [
  { value: "image/webp", title: "WebP", hint: "Small files for websites. Some older apps and forms do not accept it." },
  { value: "image/jpeg", title: "JPG", hint: "Best for photos. Opens almost anywhere, but has no see-through areas." },
  { value: "image/png", title: "PNG", hint: "Exact colours and see-through areas, for logos and screenshots. Photos get much bigger." },
];

function Levels({ settings, patch }: Shared) {
  return (
    <fieldset>
      <legend className={groupTitle}>How small?</legend>
      <div className="grid gap-2">
        {LEVELS.map(({ id, label, hint, quality }) => (
          <RadioCard key={id} name="image-level" value={id} checked={settings.quality === quality} onSelect={() => patch({ quality })} title={label}>{hint}</RadioCard>
        ))}
      </div>
      {LEVELS.every(({ quality }) => quality !== settings.quality) ? (
        <p className="mt-2 text-xs leading-5 text-[var(--color-text-secondary)]">Your own quality is set to {settings.quality}% in Advanced settings.</p>
      ) : null}
    </fieldset>
  );
}

function LimitFields({ settings, patch, errors }: Shared) {
  return (
    <div className="space-y-3">
      <fieldset>
        <legend className={groupTitle}>What is the limit?</legend>
        <div className="flex flex-wrap gap-2">
          {LIMIT_CHOICES.map((value) => {
            const active = settings.limitKB === value;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={active}
                onClick={() => patch({ limitKB: value })}
                className={cn(
                  "min-h-11 rounded-[var(--radius-sm)] border px-3.5 text-sm font-semibold text-[var(--color-text-primary)]",
                  focusSelf,
                  active ? "border-[var(--color-primary)] bg-[var(--color-primary-soft)] underline underline-offset-4" : "border-[var(--color-border-default)] bg-[var(--color-surface-base)] hover:border-[var(--color-border-strong)]",
                )}
              >
                {limitLabel(value)}
              </button>
            );
          })}
        </div>
      </fieldset>
      <TextField
        name="limitKB" label="Or type a limit" unit="KB" value={settings.limitKB} onChange={(limitKB) => patch({ limitKB })} error={errors.limitKB}
        hint="1 MB is 1,000 KB. We count this the strict way, so the file passes forms that count differently."
      />
      <CheckField
        checked={settings.allowShrink} onChange={(allowShrink) => patch({ allowShrink })}
        label="Reduce the width and height if needed"
        hint="Used only when lower quality alone is not enough. We will tell you if it happens."
      />
    </div>
  );
}

function SizeFields({ settings, patch, errors, allowNone }: Shared & { allowNone: boolean }) {
  const modes: Array<{ value: ResizeMode; label: string }> = [
    ...(allowNone ? [{ value: "none" as const, label: "Keep the same size" }] : []),
    { value: "box", label: "Width and height" },
    { value: "width", label: "Width only" },
    { value: "height", label: "Height only" },
    { value: "percent", label: "Percentage" },
  ];
  return (
    <div className="space-y-3">
      <SelectField label="New size" value={settings.resize} options={modes} onChange={(resize) => patch({ resize })} />
      {settings.resize === "box" || settings.resize === "width" || settings.resize === "height" ? (
        <div className="grid grid-cols-2 gap-3">
          {settings.resize !== "height" ? <TextField name="width" label="Width" unit="px" value={settings.width} onChange={(width) => patch({ width })} error={errors.width} /> : null}
          {settings.resize !== "width" ? <TextField name="height" label="Height" unit="px" value={settings.height} onChange={(height) => patch({ height })} error={errors.height} /> : null}
        </div>
      ) : null}
      {settings.resize === "percent" ? <TextField name="percent" label="Percentage of the original" unit="%" value={settings.percent} onChange={(percent) => patch({ percent })} error={errors.percent} /> : null}
      {settings.resize === "box" ? (
        <SelectField<FitMode>
          label="If the shape is different" value={settings.fit} onChange={(fit) => patch({ fit })}
          options={[
            { value: "inside", label: "Keep the whole picture" },
            { value: "crop", label: "Cut the edges to fill the size" },
            { value: "stretch", label: "Stretch it (changes how it looks)" },
          ]}
        />
      ) : null}
      {settings.resize === "box" && settings.fit === "crop" ? <CropFrom settings={settings} patch={patch} /> : null}
      {settings.resize !== "none" ? (
        <CheckField checked={settings.noEnlarge} onChange={(noEnlarge) => patch({ noEnlarge })} label="Do not enlarge small images" hint="Enlarging makes a picture blurry and the file bigger." />
      ) : null}
    </div>
  );
}

function CropFrom({ settings, patch }: Pick<Shared, "settings" | "patch">) {
  return (
    <SelectField<CropFrom>
      label="Part to keep" value={settings.cropFrom} onChange={(cropFrom) => patch({ cropFrom })}
      options={[
        { value: "center", label: "Middle" }, { value: "top", label: "Top" }, { value: "bottom", label: "Bottom" },
        { value: "left", label: "Left" }, { value: "right", label: "Right" },
      ]}
    />
  );
}

function PresetCard({ preset, settings, onSettings }: { preset: Preset; settings: Settings; onSettings: (settings: Settings) => void }) {
  return (
    <RadioCard name="image-preset" value={preset.id} checked={settings.presetId === preset.id} onSelect={() => onSettings(preset.settings)} title={preset.label}>
      {preset.use}.
      <span className="block font-semibold">{describeSettings(preset.settings).join(" · ")}</span>
    </RadioCard>
  );
}

function PlatformFields(props: Shared & { onSettings: (settings: Settings) => void }) {
  const { settings, patch, onSettings } = props;
  const inMore = MORE_PRESETS.some((preset) => preset.id === settings.presetId);
  return (
    <div className="space-y-3">
      <fieldset>
        <legend className={groupTitle}>Where will you use it?</legend>
        <div className="grid gap-2">
          <RadioCard name="image-preset" value="own" checked={!settings.presetId} onSelect={() => patch({ presetId: null, resize: settings.resize === "none" ? "box" : settings.resize })} title="Your own size">
            Type a width, a height or a percentage.
          </RadioCard>
          {MAIN_PRESETS.map((preset) => <PresetCard key={preset.id} preset={preset} settings={settings} onSettings={onSettings} />)}
          <details className="group" open={inMore || undefined}>
            <summary className={cn("flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-[var(--radius-sm)] px-3 text-sm font-bold text-[var(--color-text-primary)] hover:bg-[var(--color-control-hover)] [&::-webkit-details-marker]:hidden", focusSelf)}>
              More sizes ({MORE_PRESETS.length})
              <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
            </summary>
            <div className="mt-2 grid gap-2">
              {MORE_PRESETS.map((preset) => <PresetCard key={preset.id} preset={preset} settings={settings} onSettings={onSettings} />)}
            </div>
          </details>
        </div>
      </fieldset>
      {settings.presetId ? (
        <>
          <p className="text-xs leading-5 text-[var(--color-text-secondary)]">These are common sizes. Platforms change their rules, so check theirs if the size must be exact.</p>
          {settings.fit === "crop" && settings.resize === "box" ? <CropFrom settings={settings} patch={patch} /> : null}
        </>
      ) : <SizeFields {...props} allowNone={false} />}
    </div>
  );
}

export function SettingsPanel({ settings, onSettings, errors, naming, onNaming, webp, busy, needsBackground, advancedOpen, onAdvancedOpen }: {
  settings: Settings;
  onSettings: (settings: Settings) => void;
  errors: SettingsErrors;
  naming: Naming;
  onNaming: (naming: Naming) => void;
  /** False when this browser cannot save WebP. */
  webp: boolean;
  busy: boolean;
  /** True when a see-through picture is about to become a JPG. */
  needsBackground: boolean;
  advancedOpen: boolean;
  onAdvancedOpen: (open: boolean) => void;
}) {
  const patch: Patch = (partial) => onSettings({ ...settings, ...partial });
  const shared = { settings, patch, errors };
  const { goal } = settings;
  const webpNote = "This browser cannot save WebP files.";
  const formatOptions: Array<{ value: OutputFormat; label: string; disabled?: boolean }> = [
    { value: "auto", label: "Automatic" },
    { value: "original", label: "Same as the original" },
    { value: "image/jpeg", label: "JPG" },
    { value: "image/png", label: "PNG" },
    { value: "image/webp", label: "WebP", disabled: !webp },
  ];

  return (
    <fieldset disabled={busy} className="min-w-0 space-y-5">
      <legend className="sr-only">Settings</legend>
      <SelectField
        label="What do you want to do?" value={goal} options={GOALS.map(({ id, title }) => ({ value: id, label: title }))}
        onChange={(next) => onSettings(settingsForGoal(next))}
      />

      {goal === "smaller" || goal === "batch" ? <Levels {...shared} /> : null}
      {goal === "batch" ? <SizeFields {...shared} allowNone /> : null}
      {goal === "limit" ? <LimitFields {...shared} /> : null}
      {goal === "platform" ? <PlatformFields {...shared} onSettings={onSettings} /> : null}
      {goal === "convert" ? (
        <fieldset>
          <legend className={groupTitle}>Which format do you need?</legend>
          <div className="grid gap-2">
            {FORMATS.filter(({ value }) => webp || value !== "image/webp").map(({ value, title, hint }) => (
              <RadioCard key={value} name="image-format" value={value} checked={settings.format === value} onSelect={() => patch({ format: value })} title={title}>{hint}</RadioCard>
            ))}
          </div>
          {!webp ? <p className="mt-2 text-xs leading-5 text-[var(--color-text-secondary)]">{webpNote}</p> : null}
        </fieldset>
      ) : null}

      {needsBackground ? (
        <div className="rounded-[var(--radius-md)] border border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] p-3 text-sm leading-6 text-[var(--color-warning-text)]">
          <p>JPG cannot keep see-through areas. They will be filled with this colour:</p>
          <label className="mt-2 flex min-h-11 items-center gap-3 font-bold">
            <input
              type="color" value={settings.background} onChange={(event) => patch({ background: event.target.value })}
              className={cn("h-11 w-14 cursor-pointer rounded-[var(--radius-sm)] border border-[var(--color-border-strong)] bg-[var(--color-surface-base)] p-1", focusSelf)}
            />
            Background colour
          </label>
        </div>
      ) : null}

      <details
        className="group rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-base)]"
        open={advancedOpen} onToggle={(event) => onAdvancedOpen(event.currentTarget.open)}
      >
        <summary className={cn("flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-[var(--radius-md)] px-4 text-sm font-bold text-[var(--color-text-primary)] hover:bg-[var(--color-control-hover)] [&::-webkit-details-marker]:hidden", focusSelf)}>
          Advanced settings
          <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
        </summary>
        <div className="space-y-5 border-t border-[var(--color-border-subtle)] p-4">
          {goal !== "convert" ? (
            <SelectField
              label="Save as" value={settings.format} options={formatOptions} onChange={(format) => patch({ format })}
              hint={`${webp ? "" : `${webpNote} `}Automatic keeps JPG and WebP files as they are, and turns PNG into a lighter format.`}
            />
          ) : null}

          {settings.format === "image/png" ? (
            <p className="text-xs leading-5 text-[var(--color-text-secondary)]">PNG keeps every pixel exactly, so it has no quality setting.</p>
          ) : settings.limitOn ? (
            <p className="text-xs leading-5 text-[var(--color-text-secondary)]">Quality is chosen for you, as high as the size limit allows.</p>
          ) : (
            <label className="block text-sm font-bold text-[var(--color-text-primary)]">
              Quality: {settings.quality}%
              <Slider
                className={cn("mt-2 block", focusSelf)} min={10} max={100} step={1} value={settings.quality}
                onChange={(event) => patch({ quality: Number(event.target.value) })}
              />
              <span className="mt-1 block text-xs font-normal leading-5 text-[var(--color-text-secondary)]">Lower means a smaller file with less detail. Used for JPG and WebP.</span>
            </label>
          )}

          {goal === "smaller" || goal === "limit" || goal === "convert" ? <SizeFields {...shared} allowNone /> : null}

          {goal !== "limit" ? (
            <div className="space-y-3">
              <CheckField checked={settings.limitOn} onChange={(limitOn) => patch({ limitOn })} label="Set a file size limit" />
              {settings.limitOn ? <LimitFields {...shared} /> : null}
            </div>
          ) : null}

          <SelectField<RenameMode>
            label="File name" value={naming.mode} onChange={(mode) => onNaming({ ...naming, mode })}
            options={[
              { value: "auto", label: "Add what changed, such as -compressed" },
              { value: "keep", label: "Keep the original name" },
              { value: "custom", label: "Add my own ending" },
            ]}
          />
          {naming.mode === "custom" ? <TextField name="suffix" label="Ending" numeric={false} value={naming.suffix} onChange={(suffix) => onNaming({ ...naming, suffix })} hint={`photo.jpg becomes photo${naming.suffix}.jpg`} /> : null}

          <p className="text-xs leading-5 text-[var(--color-text-secondary)]">
            <strong className="text-[var(--color-text-primary)]">Hidden details are always removed.</strong> New files do not include the camera, date or location details stored in the original.
          </p>
        </div>
      </details>
    </fieldset>
  );
}

export function presetLabel(id: string | null) {
  return ALL_PRESETS.find((preset) => preset.id === id)?.label;
}
