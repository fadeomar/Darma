"use client";

import { useMemo, useState } from "react";
import { Button, Card, Input } from "@/components/ui";
import { copyTextToClipboard } from "@/lib/copy-to-clipboard";
import { describeCron, FIELD_RULES, parseCron } from "./cron";
import { nextCronRuns } from "./runs";

const focus = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]";
const presets = [
  ["Every 15 minutes", "*/15 * * * *"],
  ["Weekdays at 9 AM", "0 9 * * MON-FRI"],
  ["First of each month", "0 0 1 * *"],
  ["Leap day at noon", "0 12 29 FEB *"],
];
const zones = [
  "UTC", "Asia/Gaza", "Asia/Jerusalem", "Asia/Riyadh", "Asia/Dubai", "Asia/Kathmandu", "Asia/Kolkata",
  "Asia/Tokyo", "America/New_York", "America/Chicago", "America/Los_Angeles", "America/Sao_Paulo",
  "Europe/London", "Europe/Paris", "Europe/Berlin", "Africa/Cairo", "Africa/Johannesburg",
  "Australia/Sydney", "Pacific/Auckland",
];

export default function CronExpressionBuilder() {
  const [expression, setExpression] = useState("*/15 * * * *");
  const [timeZone, setTimeZone] = useState("UTC");
  const [start, setStart] = useState("");
  const [runPreview, setRunPreview] = useState<{ dates: Date[]; zone: string } | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const tokens = expression.trim() ? expression.trim().split(/\s+/) : [];
  const parsed = useMemo(() => expression.length <= 256 ? parseCron(expression) : null, [expression]);

  function clearPreview() {
    setRunPreview(null);
    setError("");
    setMessage("");
  }

  function setExpr(value: string) {
    setExpression(value);
    clearPreview();
  }

  function updateField(index: number, value: string) {
    const next = Array.from({ length: 5 }, (_, column) => tokens[column] || "*");
    next[index] = value.replace(/\s/g, "") || "*";
    setExpr(next.join(" "));
  }

  function calculate() {
    if (!parsed?.ok) return;
    clearPreview();
    const zone = timeZone.trim();
    if (!zone) { setError("Enter an IANA time zone, such as UTC or America/New_York."); return; }
    try {
      new Intl.DateTimeFormat("en", { timeZone: zone });
    } catch {
      setError("That time zone is not available. Try UTC or an IANA city name.");
      return;
    }
    try {
      const from = start ? new Date(`${start}Z`) : new Date();
      const dates = nextCronRuns(parsed, from, zone);
      setRunPreview({ dates, zone });
      setMessage(dates.length ? `${dates.length} upcoming ${dates.length === 1 ? "run" : "runs"} calculated.` : "No upcoming runs found.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not calculate the next runs.");
    }
  }

  const previewFormatter = runPreview && new Intl.DateTimeFormat("en-GB", {
    timeZone: runPreview.zone, year: "numeric", month: "short", day: "2-digit",
    hour: "2-digit", minute: "2-digit", timeZoneName: "shortOffset", hourCycle: "h23",
  });

  return (
    <Card className="grid min-w-0 gap-5">
      <div className="flex flex-wrap gap-2" aria-label="Schedule presets" role="group">
        {presets.map(([label, cron]) => <Button className={focus} key={cron} size="sm" variant="outline" onClick={() => setExpr(cron)}>{label}</Button>)}
      </div>
      <fieldset className="grid min-w-0 grid-cols-2 gap-3 md:grid-cols-5">
        <legend className="mb-2 font-semibold">Build the schedule</legend>
        {FIELD_RULES.map((rule, index) => {
          const field = parsed?.fields[index];
          return (
            <label className="grid min-w-0 content-start gap-1 text-sm font-semibold" key={rule.kind}>
              {rule.label}
              <Input className={`font-mono ${focus}`} maxLength={64} value={tokens[index] ?? "*"} aria-invalid={field?.ok === false} onChange={(event) => updateField(index, event.target.value)} />
              {field?.ok === false && <span className="break-words font-normal text-[var(--color-danger-text)]">{field.error.text}{field.error.data ? ` (${field.error.data})` : ""}</span>}
            </label>
          );
        })}
      </fieldset>
      <div className="grid min-w-0 gap-3">
        <label className="grid min-w-0 gap-1 text-sm font-semibold">Cron expression
          <Input className={`font-mono ${focus}`} autoComplete="off" spellCheck={false} maxLength={256} value={expression} aria-invalid={!parsed?.ok} onChange={(event) => setExpr(event.target.value)} />
        </label>
        {parsed?.ok ? <p className="break-words text-sm">{describeCron(parsed.fields)}.</p> : (
          <p role="alert" className="text-sm text-[var(--color-danger-text)]">{parsed && parsed.fieldCount !== 5 ? "Enter five fields: minute, hour, day of month, month and day of week." : "Fix the highlighted fields before calculating."}</p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button className={focus} variant="secondary" disabled={!parsed?.ok} onClick={async () => setMessage(await copyTextToClipboard(tokens.join(" ")) ? "Expression copied." : "Copy was blocked. Select and copy the expression.")}>Copy expression</Button>
          <Button className={focus} variant="ghost" onClick={() => { setExpr("*/15 * * * *"); setTimeZone("UTC"); setStart(""); }}>Reset</Button>
        </div>
      </div>
      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        <label className="grid min-w-0 content-start gap-1 text-sm font-semibold">Schedule time zone
          <Input className={focus} list="cron-time-zones" value={timeZone} maxLength={90} onChange={(event) => { setTimeZone(event.target.value); clearPreview(); }} />
          <datalist id="cron-time-zones">{zones.map((zone) => <option key={zone} value={zone} />)}</datalist>
        </label>
        <label className="grid min-w-0 gap-1 text-sm font-semibold">Start after (UTC)
          <Input className={focus} type="datetime-local" value={start} min="1970-01-01T00:00" max="9990-12-31T23:59" onChange={(event) => { setStart(event.target.value); clearPreview(); }} />
          <span className="font-normal text-[var(--color-text-secondary)]">Leave blank to start from now.</span>
        </label>
      </div>
      <div><Button className={focus} disabled={!parsed?.ok} onClick={calculate}>Calculate next runs</Button></div>
      {error && <p role="alert" className="text-sm text-[var(--color-danger-text)]">{error}</p>}
      <p role="status" className={message ? "text-sm" : "sr-only"}>{message}</p>
      {runPreview && previewFormatter && (
        <section className="grid gap-2 rounded border border-[var(--color-border-default)] p-3" aria-label="Next runs">
          <h2 className="font-semibold">Next runs in {runPreview.zone}</h2>
          {runPreview.dates.length ? (
            <ol className="grid gap-2">
              {runPreview.dates.map((date) => <li className="grid gap-0.5 text-sm sm:grid-cols-2" key={date.toISOString()}>
                <time dateTime={date.toISOString()}>{previewFormatter.format(date)}</time>
                <span className="break-all font-mono text-[var(--color-text-secondary)]">{date.toISOString().replace(".000Z", "Z")}</span>
              </li>)}
            </ol>
          ) : <p className="text-sm">No matching run within the eight-year preview window.</p>}
          {runPreview.dates.length > 0 && runPreview.dates.length < 5 && <p className="text-sm">Only {runPreview.dates.length} {runPreview.dates.length === 1 ? "run" : "runs"} matched within the eight-year preview window.</p>}
        </section>
      )}
    </Card>
  );
}
