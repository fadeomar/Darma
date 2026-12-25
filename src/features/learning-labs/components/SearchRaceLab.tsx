"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Zap } from "lucide-react";
import { Button, Input } from "@/components/ui";
import { delayFor, EMPTY_SEARCH, receiveAnswer, searchTopics, type SearchState } from "../searchRace";
import { LabFrame } from "./LabFrame";

export function SearchRaceLab() {
  const [guard, setGuard] = useState(false);
  const [query, setQuery] = useState("");
  const [state, setState] = useState<SearchState>(EMPTY_SEARCH);
  const [log, setLog] = useState<string[]>([]);
  const guardRef = useRef(guard);
  const latest = useRef(0);
  const timers = useRef(new Set<number>());
  const inputId = useId();
  const guardId = useId();

  const clearTimers = () => { timers.current.forEach((timer) => window.clearTimeout(timer)); timers.current.clear(); };
  useEffect(() => clearTimers, []);
  const later = (run: () => void, delay: number) => { const timer = window.setTimeout(() => { timers.current.delete(timer); run(); }, delay); timers.current.add(timer); };

  function search(value: string) {
    const id = ++latest.current;
    setQuery(value);
    if (!value.trim()) { setState({ ...EMPTY_SEARCH, latest: id }); return; }
    setState((current) => ({ ...current, latest: id }));
    setLog((items) => [...items, `Search ${id} sent for "${value}"`].slice(-6));
    later(() => {
      const ignored = guardRef.current && id !== latest.current;
      setState((current) => receiveAnswer(current, { id, query: value }, guardRef.current));
      setLog((items) => [...items, `Answer ${id} for "${value}" ${ignored ? "arrived late and was ignored" : "shown"}`].slice(-6));
    }, delayFor(value));
  }

  function reset() { clearTimers(); latest.current = 0; setQuery(""); setState(EMPTY_SEARCH); setLog([]); }
  function demo() { reset(); search("da"); later(() => search("data"), 250); }

  const stale = state.shownFor !== "" && query.trim() !== "" && state.shownFor !== query;
  const waiting = query.trim() !== "" && state.shownFor === "";

  return (
    <LabFrame kind="Try it" title="Make an old answer win" intro="Type `da`, then quickly add `ta`. The short search is slow on purpose, so its answer arrives last. Then turn the fix on and try again." limit="It searches a short list on your device, with made-up delays. It sends nothing over the network, so it does not cancel a real request.">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <Button size="sm" onClick={demo} leftIcon={<Zap className="h-4 w-4" aria-hidden />}>Type it for me</Button>
        <label htmlFor={guardId} className="flex min-h-6 items-center gap-2 text-sm font-semibold text-[var(--color-text-primary)]">
          <input id={guardId} type="checkbox" checked={guard} onChange={(event) => { guardRef.current = event.target.checked; setGuard(event.target.checked); reset(); }} className="h-5 w-5 accent-[var(--color-primary)]" />
          Ignore old answers
        </label>
      </div>
      <div className="mt-4">
        <label htmlFor={inputId} className="text-sm font-bold text-[var(--color-text-primary)]">Search topics</label>
        <Input id={inputId} type="search" autoComplete="off" value={query} onChange={(event) => search(event.target.value)} className="mt-2" />
      </div>
      <div className="mt-4 min-h-44 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] p-4">
        <p role="status" className="text-sm font-bold text-[var(--color-text-primary)]">
          {waiting ? "Searching" : state.shownFor ? `${state.results.length} ${state.results.length === 1 ? "topic" : "topics"} for "${state.shownFor}"` : "Type to search"}
        </p>
        {stale ? <p className="mt-2 text-sm font-semibold text-[var(--color-danger-text)]">The box says "{query}", but these topics are for "{state.shownFor}".</p> : null}
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm leading-6 text-[var(--color-text-secondary)]">{state.results.map((topic) => <li key={topic}>{topic}</li>)}</ul>
        {state.shownFor && !searchTopics(state.shownFor).length ? <p className="text-sm text-[var(--color-text-secondary)]">Nothing matches. Try "da".</p> : null}
      </div>
      <h4 className="mt-4 text-sm font-bold text-[var(--color-text-primary)]">What happened, in order</h4>
      {log.length ? <ol className="mt-2 space-y-1 font-mono text-xs leading-6 text-[var(--color-text-secondary)]">{log.map((line, index) => <li key={`${index}-${line}`}>{line}</li>)}</ol> : <p className="mt-2 text-sm text-[var(--color-text-secondary)]">Nothing yet.</p>}
    </LabFrame>
  );
}
