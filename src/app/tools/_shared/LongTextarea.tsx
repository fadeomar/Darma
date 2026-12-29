"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { Textarea, type TextareaProps } from "@/components/ui";

type Props = Omit<TextareaProps, "value" | "defaultValue" | "onChange"> & { value: string; onText?: (text: string) => void };

/**
 * A text box for long texts, used like a controlled one.
 *
 * React copies a controlled value into the element's child text on every change.
 * On our tool pages that makes Chromium restyle every line, so typing in a text
 * of a few thousand lines froze for seconds. Here the browser keeps the value and
 * it is written only when it was changed from outside, such as by an example or a reset.
 */
export function LongTextarea({ value, onText, ...props }: Props) {
  const box = useRef<HTMLTextAreaElement>(null);
  const ready = useRef(false);

  useLayoutEffect(() => {
    // Until the first effect below has run, the box may hold text typed while the page was loading.
    if (ready.current && box.current && box.current.value !== value) box.current.value = value;
  }, [value]);

  useEffect(() => {
    if (ready.current || !box.current) return;
    ready.current = true;
    if (value) box.current.value = value;
    else if (box.current.value) onText?.(box.current.value);
  }, [value, onText]);

  return <Textarea ref={box} defaultValue="" {...props} onChange={(event) => onText?.(event.currentTarget.value)} />;
}
