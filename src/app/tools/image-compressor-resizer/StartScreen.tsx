import type { ChangeEvent, RefObject } from "react";
import { Clipboard, ImageUp, Shield } from "lucide-react";
import { cn } from "@/lib/cn";
import { RadioCard, focusWithin } from "./fields";
import { GOALS } from "./goals";
import { MAX_FILES } from "./settings";
import type { Goal } from "./types";

export function StartScreen({ goal, onGoal, dragging, reading, onFiles, inputRef }: {
  goal: Goal;
  onGoal: (goal: Goal) => void;
  dragging: boolean;
  /** Progress text while files are being opened. */
  reading: string | null;
  onFiles: (event: ChangeEvent<HTMLInputElement>) => void;
  inputRef: RefObject<HTMLInputElement | null>;
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <fieldset className="min-w-0">
        <legend className="mb-3 text-xl font-black tracking-[-0.02em] text-[var(--color-text-primary)]">
          <h2>1. What do you want to do?</h2>
        </legend>
        <div className="grid gap-2">
          {GOALS.map(({ id, title, hint, icon: Icon }) => (
            <RadioCard key={id} name="image-goal" value={id} checked={goal === id} onSelect={() => onGoal(id)} title={title} icon={<Icon className="h-5 w-5" />}>
              {hint}
            </RadioCard>
          ))}
        </div>
      </fieldset>

      <section aria-labelledby="add-images" className="flex min-w-0 flex-col">
        <h2 id="add-images" className="mb-3 text-xl font-black tracking-[-0.02em] text-[var(--color-text-primary)]">2. Add your {goal === "batch" ? "images" : "image"}</h2>
        <div
          data-dragging={dragging || undefined}
          className={cn(
            "flex flex-1 flex-col items-center justify-center rounded-[var(--radius-lg)] border-2 border-dashed px-4 py-8 text-center transition-colors",
            dragging
              ? "border-[var(--color-primary)] bg-[var(--color-primary-soft)]"
              : "border-[var(--color-border-strong)] bg-[var(--color-surface-overlay)]",
          )}
        >
          <span className="grid h-14 w-14 place-items-center rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-surface-raised)] text-[var(--color-accent-text)]" aria-hidden>
            <ImageUp className="h-7 w-7" />
          </span>
          <p className="mt-4 text-lg font-bold text-[var(--color-text-primary)]">
            {dragging ? "Drop to add" : reading ?? "Drop images here"}
          </p>
          {/* A label works before scripts load, and the input keeps normal keyboard behaviour. */}
          <label
            className={cn(
              "mt-3 inline-flex min-h-12 cursor-pointer items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-primary)] px-6 text-base font-semibold text-[var(--color-primary-text)] hover:bg-[var(--color-primary-hover)]",
              focusWithin,
              reading && "cursor-progress opacity-60",
            )}
          >
            Choose images
            <input
              ref={inputRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              onChange={onFiles}
              disabled={Boolean(reading)}
              aria-describedby="image-limits"
              className="sr-only"
            />
          </label>
          <p id="image-limits" className="mt-4 text-sm leading-6 text-[var(--color-text-secondary)]">
            JPG, PNG or WebP. Up to {MAX_FILES} images, 50 MB each.
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-[var(--color-text-secondary)]">
            <Clipboard className="h-4 w-4 shrink-0" aria-hidden />
            You can also paste an image.
          </p>
          <p className="mt-4 flex items-start gap-2 text-left text-sm font-semibold leading-6 text-[var(--color-success-text)]">
            <Shield className="mt-1 h-4 w-4 shrink-0" aria-hidden />
            Your images stay on your device. They are not uploaded.
          </p>
        </div>
      </section>
    </div>
  );
}
