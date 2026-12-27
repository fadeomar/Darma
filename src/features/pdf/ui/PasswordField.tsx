"use client";

import type { ReactNode } from "react";
import { Input } from "@/components/ui";
import { Labelled } from "./parts";

/** Browsers are asked not to save it: this password belongs to a file, not to this site. */
export function PasswordField({ id, label, help, value, shown, invalid, errorId, onChange }: { id: string; label: string; help?: ReactNode; value: string; shown: boolean; invalid?: boolean; errorId?: string; onChange: (value: string) => void }) {
  return (
    <Labelled id={id} label={label} help={help}>
      <Input id={id} type={shown ? "text" : "password"} dir="auto" autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} data-1p-ignore data-lpignore="true" value={value} aria-invalid={invalid} aria-describedby={[help ? `${id}-help` : "", errorId ?? ""].filter(Boolean).join(" ") || undefined} onChange={(event) => onChange(event.target.value)} />
    </Labelled>
  );
}
