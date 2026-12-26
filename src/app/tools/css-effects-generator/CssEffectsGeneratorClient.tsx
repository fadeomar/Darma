"use client";

import { useEffect, useMemo, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { Button, Select } from "@/components/ui";
import { CodeOutputPanel, ColorField, CompactField, ControlGrid, SegmentedControl, SliderNumberField } from "@/features/tools/components";
import { buildCss, EFFECTS, getEffect, initialValues, type EffectId, type Values } from "./effects";

const PREVIEW = ".darma-effect-preview";

export default function CssEffectsGeneratorClient() {
  const [id, setId] = useState<EffectId>("border");
  const [all, setAll] = useState<Record<string, Values>>(() => Object.fromEntries(EFFECTS.map((effect) => [effect.id, initialValues(effect)])));
  const [paused, setPaused] = useState(false);
  const effect = getEffect(id);
  const values = all[id];

  // Lets other Darma pages link straight to one effect.
  useEffect(() => {
    const read = () => { const hash = window.location.hash.slice(1); if (EFFECTS.some((item) => item.id === hash)) setId(hash as EffectId); };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  const set = (key: string, value: number | string) => setAll((current) => ({ ...current, [id]: { ...current[id], [key]: value } }));
  const previewCss = useMemo(() => buildCss(effect, values, PREVIEW), [effect, values]);
  const css = useMemo(() => buildCss(effect, values, `.${id === "text" ? "headline" : id}`), [effect, values, id]);
  const html = effect.html(id === "text" ? "headline" : id);
  const className = PREVIEW.slice(1);

  return (
    <div className="space-y-6">
      <SegmentedControl ariaLabel="Effect" options={EFFECTS.map((item) => ({ value: item.id, label: item.label }))} value={id} onChange={(value: EffectId) => { setId(value); setPaused(false); }} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
        <div className="min-w-0 lg:sticky lg:top-24">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="text-lg font-black text-[var(--color-text-primary)]">{effect.label}</h2><p className="text-sm leading-6 text-[var(--color-text-secondary)]">{effect.summary}</p></div>
            {id === "wave" ? <Button size="sm" variant="secondary" onClick={() => setPaused(!paused)} leftIcon={paused ? <Play className="h-4 w-4" aria-hidden /> : <Pause className="h-4 w-4" aria-hidden />}>{paused ? "Play" : "Pause"}</Button> : null}
          </div>
          {/* The values are checked in effects.ts, so this style element can hold only CSS that Darma wrote. */}
          <style>{`${previewCss}${paused ? `\n${PREVIEW} { animation-play-state: paused; }` : ""}`}</style>
          <div data-testid="effect-stage" className="mt-3 grid min-h-72 items-center overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border-strong)] bg-[#f3f4f6] p-6">
            {id === "transition" ? <button type="button" className={`${className} justify-self-center`}>{effect.sample}</button>
              : <div className={`${className} ${["mesh", "noise", "wave"].includes(id) ? "w-full" : "justify-self-center"} [overflow-wrap:anywhere]`} aria-hidden={effect.sample ? undefined : true}>{effect.sample}</div>}
          </div>
          <p className="mt-3 text-sm leading-6 text-[var(--color-text-secondary)]"><strong className="text-[var(--color-text-primary)]">Good to know:</strong> {effect.tip}</p>
        </div>
        <div className="min-w-0 space-y-4">
          <ControlGrid>
            {effect.controls.map((control) => control.type === "number"
              ? <SliderNumberField key={`${id}-${control.key}`} label={control.label} value={Number(values[control.key])} min={control.min} max={control.max} step={control.step} unit={control.unit} onChange={(value) => set(control.key, value)} />
              : control.type === "color"
                ? <ColorField key={`${id}-${control.key}`} label={control.label} value={String(values[control.key])} onChange={(value) => set(control.key, value)} />
                : <CompactField key={`${id}-${control.key}`} label={control.label}><Select aria-label={control.label} value={String(values[control.key])} onChange={(event) => set(control.key, event.target.value)}>{control.options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select></CompactField>)}
          </ControlGrid>
          <Button size="sm" variant="secondary" onClick={() => setAll((current) => ({ ...current, [id]: initialValues(effect) }))} leftIcon={<RotateCcw className="h-4 w-4" aria-hidden />}>Reset this effect</Button>
        </div>
      </div>
      <CodeOutputPanel title="Your code" tabs={[{ id: "css", label: "CSS", code: css, language: "css" }, { id: "html", label: "HTML", code: html, language: "html" }]} />
    </div>
  );
}
