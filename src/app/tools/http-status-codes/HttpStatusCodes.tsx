"use client";

import { useMemo, useState } from "react";
import { Button, Card, Input, Select } from "@/components/ui";
import { controlFocus } from "../_shared/controlFocus";
import { classes, findStatuses, isCacheable } from "./statuses";

export default function HttpStatusCodes() {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState(0);
  const found = useMemo(() => findStatuses(query, group), [query, group]);

  return (
    <Card className="grid min-w-0 gap-5">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <label className="grid min-w-0 gap-1 text-sm font-semibold">Search by code or words
          <Input className={controlFocus} type="search" autoComplete="off" maxLength={80} value={query} placeholder="404, timeout or sign in" onChange={(event) => setQuery(event.target.value)} />
        </label>
        <label className="grid min-w-0 gap-1 text-sm font-semibold">Group
          <Select className={controlFocus} value={group} onChange={(event) => setGroup(Number(event.target.value))}>
            <option value={0}>All groups</option>
            {classes.map(({ id, name }) => <option key={id} value={id}>{id}xx {name}</option>)}
          </Select>
        </label>
      </div>
      <p role="status" className="text-sm text-[var(--color-text-secondary)]">{found.length ? `${found.length} ${found.length === 1 ? "code" : "codes"} found.` : "No codes match. Try fewer words, or choose All groups."}</p>
      {!found.length && <div><Button className={controlFocus} variant="secondary" onClick={() => { setQuery(""); setGroup(0); }}>Show all codes</Button></div>}
      {classes.map(({ id, name, summary }) => {
        const items = found.filter(({ code }) => Math.floor(code / 100) === id);
        return items.length > 0 && (
          <section key={id} aria-labelledby={`http-${id}xx`} className="grid min-w-0 gap-3">
            <div>
              <h2 id={`http-${id}xx`} className="text-xl font-bold">{id}xx {name}</h2>
              <p className="text-sm text-[var(--color-text-secondary)]">{summary}</p>
            </div>
            <ul className="grid min-w-0 gap-3 md:grid-cols-2">
              {items.map((status) => (
                <li key={status.code} className="grid min-w-0 content-start gap-1.5 rounded border border-[var(--color-border-default)] p-3 text-sm">
                  <h3 className="text-base font-bold"><span className="font-mono">{status.code}</span> {status.name}</h3>
                  <p>{status.meaning}</p>
                  <p><strong>What to do:</strong> {status.next}</p>
                  {(status.note || isCacheable(status.code)) && <p className="text-[var(--color-text-secondary)]">{[status.note, isCacheable(status.code) && "Can be cached by default."].filter(Boolean).join(" ")}</p>}
                  <p><a className={`inline-block py-1 underline ${controlFocus}`} href={status.url}>{status.source}<span className="sr-only"> for {status.code}</span></a></p>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </Card>
  );
}
