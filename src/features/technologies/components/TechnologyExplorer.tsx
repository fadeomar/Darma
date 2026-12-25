"use client";

import { useMemo, useState } from "react";
import { RotateCcw, Search } from "lucide-react";
import { Button, Card, Input, Select } from "@/components/ui";
import type { TechnologyCardData } from "../catalog";
import type { TechnologyCategory } from "../schema";
import { TechnologyCard } from "./TechnologyCard";

type Category = { id: TechnologyCategory; label: string; text: string };

export function TechnologyExplorer({ technologies, categories }: { technologies: TechnologyCardData[]; categories: Category[] }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<TechnologyCategory | "all">("all");
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return technologies.filter((item) => (category === "all" || item.category === category) && (!needle || `${item.name} ${item.kind} ${item.summary}`.toLowerCase().includes(needle)));
  }, [category, query, technologies]);
  const groups = categories.map((item) => ({ ...item, items: filtered.filter((technology) => technology.category === item.id) })).filter((item) => item.items.length);
  const active = Boolean(query || category !== "all");
  const reset = () => { setQuery(""); setCategory("all"); };

  return (
    <section id="technology-library" className="mx-auto max-w-[var(--container-wide)] scroll-mt-28 px-4 pb-16 sm:px-6 lg:px-8" aria-label="Technology library">
      <Card padding="lg" className="mb-8">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-[minmax(280px,1.7fr)_minmax(200px,1fr)_auto] md:items-end">
          <label className="block text-sm font-bold text-[var(--color-text-primary)]">Search technologies
            <span className="relative mt-2 block"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-tertiary)]" aria-hidden /><Input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Try database, testing or API" className="pl-9" /></span>
          </label>
          <label className="block text-sm font-bold text-[var(--color-text-primary)]">Category
            <span className="mt-2 block"><Select value={category} onChange={(event) => setCategory(event.target.value as TechnologyCategory | "all")}><option value="all">All categories</option>{categories.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</Select></span>
          </label>
          <Button variant="ghost" disabled={!active} onClick={reset} leftIcon={<RotateCcw className="h-4 w-4" aria-hidden />}>Reset</Button>
        </div>
        <p className="mt-4 text-sm text-[var(--color-text-secondary)]" role="status"><strong className="text-[var(--color-text-primary)]">{filtered.length}</strong> {filtered.length === 1 ? "technology" : "technologies"} shown</p>
      </Card>
      {groups.length ? groups.map((group) => (
        <div key={group.id} className="mb-10">
          <h2 className="text-2xl font-black tracking-[-0.03em] text-[var(--color-text-primary)]">{group.label}</h2>
          <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{group.text}</p>
          <div className="mt-4 grid gap-5 md:grid-cols-2 xl:grid-cols-3">{group.items.map((item) => <TechnologyCard key={item.slug} technology={item} />)}</div>
        </div>
      )) : <Card padding="lg" className="text-center"><h2 className="text-xl font-bold text-[var(--color-text-primary)]">Nothing matches yet</h2><p className="mt-2 text-sm text-[var(--color-text-secondary)]">Try a shorter word, or choose all categories.</p></Card>}
    </section>
  );
}
