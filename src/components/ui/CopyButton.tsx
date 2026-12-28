"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { AlertCircle, Check, Copy } from "lucide-react";
import { announce } from "@/lib/announce";
import { copyTextToClipboard } from "@/lib/copy-to-clipboard";
import { Button, type ButtonProps } from "./Button";

const SHOW_COPIED_MS = 1600;
const SHOW_FAILED_MS = 5000;

export function CopyButton({
  text,
  getText,
  copiedLabel = "Copied",
  failedLabel = "Copy failed",
  children = "Copy",
  ...props
}: Omit<ButtonProps, "onClick" | "leftIcon"> & {
  text?: string;
  getText?: () => string;
  copiedLabel?: string;
  failedLabel?: string;
}) {
  const [result, setResult] = useState<"copied" | "failed" | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  async function handleCopy(event: MouseEvent<HTMLButtonElement>) {
    const button = event.currentTarget;
    const value = getText ? getText() : text;
    if (!value) return;
    const copied = await copyTextToClipboard(value);
    setResult(copied ? "copied" : "failed");
    announce(copied ? copiedLabel : `${failedLabel}. Your browser blocked access to the clipboard. Select the text and copy it yourself.`, button);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setResult(null), copied ? SHOW_COPIED_MS : SHOW_FAILED_MS);
  }

  const Icon = result === "copied" ? Check : result === "failed" ? AlertCircle : Copy;
  return (
    <Button
      {...props}
      onClick={handleCopy}
      leftIcon={<Icon className="h-4 w-4" aria-hidden />}
      variant={result === "copied" ? "soft" : result === "failed" ? "danger" : props.variant ?? "primary"}
    >
      {result === "copied" ? copiedLabel : result === "failed" ? failedLabel : children}
    </Button>
  );
}
