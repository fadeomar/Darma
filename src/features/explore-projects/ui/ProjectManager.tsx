"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Plus } from "lucide-react";

import { Badge, Button, Card, EmptyState, InlineError, Input, Select } from "@/components/ui";
import { ModalDialog } from "@/components/ui/ModalDialog";
import categoriesData from "@/data/category.json";
import type { ReviewIssue } from "../domain/review";
import { DIFFICULTIES, type ManagementEntry } from "../domain/types";
import { PROJECT_SANDBOX } from "../preview/policy";
import type { ManagementPage } from "../server/managementList";
import { ApiError, errorMessage, previewUrl, projectApi } from "./api";
import { ConfirmDialog } from "./ConfirmDialog";
import { IssueList } from "./IssueList";
import { formatDateTime, StatusBadge } from "./StatusBadge";

type RowAction = "publish" | "unpublish" | "archive" | "restore" | "delete";

const CONFIRMATIONS: Record<Exclude<RowAction, "restore">, { title: string; label: string; body: string; danger: boolean }> = {
  publish: { title: "Publish this project?", label: "Publish", body: "It will appear on Explore, in search and in the sitemap straight away.", danger: false },
  unpublish: { title: "Unpublish this project?", label: "Unpublish", body: "Its page will stop working and it will leave Explore, search and the sitemap. You can publish it again later.", danger: true },
  archive: { title: "Archive this project?", label: "Archive", body: "It will be hidden from visitors and read-only until you restore it. Nothing is deleted.", danger: true },
  delete: { title: "Delete this project permanently?", label: "Delete permanently", body: "The code, files and every published version will be deleted. This cannot be undone.", danger: true },
};

const readable = (name: string) => name.replace(/-/g, " ").replace(/^./, (letter) => letter.toUpperCase());
const SEARCH_DELAY = 300;

export function ProjectManager() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const query = params.toString();
  const [page, setPage] = useState<ManagementPage | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(params.get("q") ?? "");
  const [previewing, setPreviewing] = useState<ManagementEntry | null>(null);
  const [confirming, setConfirming] = useState<{ entry: ManagementEntry; action: Exclude<RowAction, "restore"> } | null>(null);
  const [issues, setIssues] = useState<ReviewIssue[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const requestRef = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setLoading(true);
    setError("");
    try {
      setPage(await projectApi.list(query, controller.signal));
    } catch (failure) {
      if (controller.signal.aborted) return;
      setError(errorMessage(failure));
    }
    if (!controller.signal.aborted) setLoading(false);
  }, [query]);

  useEffect(() => {
    void load();
    return () => requestRef.current?.abort();
  }, [load]);

  const setParams = useCallback(
    (changes: Record<string, string>) => {
      const next = new URLSearchParams(query);
      for (const [name, value] of Object.entries(changes)) {
        if (value) next.set(name, value);
        else next.delete(name);
      }
      if (!("page" in changes)) next.delete("page");
      router.replace(next.size ? `${pathname}?${next}` : pathname, { scroll: false });
    },
    [pathname, query, router],
  );

  const urlSearch = params.get("q") ?? "";
  useEffect(() => {
    if (search.trim() === urlSearch) return;
    const timer = setTimeout(() => setParams({ q: search.trim() }), SEARCH_DELAY);
    return () => clearTimeout(timer);
  }, [search, urlSearch, setParams]);

  const perform = async (entry: ManagementEntry, action: RowAction) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (action === "delete") await projectApi.remove(entry.id, entry.version);
      else await projectApi.act(entry.id, { action, expectedVersion: entry.version });
      const done: Record<RowAction, string> = { publish: "published", unpublish: "unpublished", archive: "archived", restore: "restored as a draft", delete: "deleted" };
      setNotice(`"${entry.title}" ${done[action]}.`);
      setConfirming(null);
      await load();
    } catch (failure) {
      if (failure instanceof ApiError && failure.issues.length) setIssues(failure.issues);
      else {
        setConfirming(null);
        setError(errorMessage(failure));
      }
    } finally {
      setBusy(false);
    }
  };

  const duplicate = async (entry: ManagementEntry) => {
    setBusy(true);
    setError("");
    try {
      router.push(`/admin/explore/${(await projectApi.duplicate(entry.source, entry.id)).id}`);
    } catch (failure) {
      setError(errorMessage(failure));
      setBusy(false);
    }
  };

  const hasFilters = ["q", "status", "source", "category", "technology", "difficulty"].some((name) => params.get(name));
  const lastPage = page ? Math.max(1, Math.ceil(page.total / page.pageSize)) : 1;
  const clearFilters = () => {
    setSearch("");
    router.replace(pathname, { scroll: false });
  };

  const filter = (name: string, label: string, options: Array<[string, string]>, empty = "All") => (
    <label className="min-w-0 text-xs font-semibold text-[var(--color-text-secondary)]">
      {label}
      <Select size="sm" className="mt-1" value={params.get(name) ?? ""} onChange={(event) => setParams({ [name]: event.target.value })}>
        <option value="">{empty}</option>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </Select>
    </label>
  );

  return (
    <div className="space-y-4">
      <Card padding="sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">Explore projects</h1>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-[var(--color-text-secondary)]">
              Projects made here can be edited and published at any time. Bundled projects come with the Darma code, so they can be previewed or duplicated but not edited here.
            </p>
          </div>
          <Link href="/admin/explore/new" className="inline-flex min-h-10 items-center gap-2 rounded-[var(--radius-sm)] bg-[var(--color-primary)] px-3.5 text-sm font-semibold text-[var(--color-primary-text)] hover:bg-[var(--color-primary-hover)] focus-visible:shadow-[var(--focus-ring)]">
            <Plus className="h-4 w-4" aria-hidden /> Add project
          </Link>
        </div>
        {page ? (
          <p className="mt-3 text-xs leading-5 text-[var(--color-text-tertiary)]">
            {page.counts.published} published, {page.counts.draft} {page.counts.draft === 1 ? "draft" : "drafts"}, {page.counts.archived} archived, {page.counts.pending} awaiting review.
          </p>
        ) : null}
      </Card>

      <Card padding="sm">
        <search className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <label className="col-span-2 text-xs font-semibold text-[var(--color-text-secondary)]">
            Search
            <Input size="sm" type="search" className="mt-1" placeholder="Title, description, slug or tag" value={search} onChange={(event) => setSearch(event.target.value)} />
          </label>
          {filter("status", "Status", [["draft", "Drafts"], ["published", "Published"], ["archived", "Archived"], ["pending", "Awaiting review"]])}
          {filter("source", "Source", [["managed", "Made here"], ["bundled", "Bundled"]])}
          {filter("category", "Category", categoriesData.categories.map((category) => [category.name, readable(category.name)]))}
          {filter("technology", "Technology", (page?.technologies ?? []).map((technology) => [technology, technology]))}
          {filter("difficulty", "Difficulty", DIFFICULTIES.map((difficulty) => [difficulty, readable(difficulty)]))}
          {filter("sort", "Sort by", [["oldest", "Oldest update"], ["title", "Title"]], "Latest update")}
        </search>
      </Card>

      {notice ? <p role="status" className="text-sm font-semibold text-[var(--color-success-text)]">{notice}</p> : null}
      {error ? (
        <div className="flex flex-wrap items-center gap-2">
          <InlineError className="min-w-0 flex-1">{error}</InlineError>
          <Button size="sm" variant="outline" onClick={() => void load()}>Try again</Button>
        </div>
      ) : null}

      <p role="status" className="text-xs text-[var(--color-text-tertiary)]">
        {loading ? "Loading projects…" : page ? `${page.total} ${page.total === 1 ? "project" : "projects"} found.` : ""}
      </p>

      {page && page.items.length === 0 && !loading ? (
        <EmptyState
          title={hasFilters ? "No projects match" : "No projects yet"}
          description={hasFilters ? "Try a different search, or clear the filters." : "Add the first project to get started."}
          action={hasFilters ? <Button size="sm" variant="outline" onClick={clearFilters}>Clear filters</Button> : null}
        />
      ) : null}

      <ul className="space-y-3" aria-busy={loading}>
        {page?.items.map((entry) => (
          <li key={`${entry.source}-${entry.id}`}>
            <Card padding="sm" className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-[10rem_minmax(0,1fr)]" data-project={entry.id}>
              {/* A still image: this frame may not run scripts at all. */}
              <div className="relative h-28 overflow-hidden rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-white" aria-hidden>
                <iframe title="" tabIndex={-1} loading="lazy" sandbox="" src={previewUrl(entry.source, entry.id, true)} className="pointer-events-none h-[28rem] w-[40rem] origin-top-left scale-[0.25] border-0 max-sm:w-[90rem]" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 dir="auto" className="min-w-0 break-words text-base font-semibold tracking-tight">{entry.title}</h2>
                  <StatusBadge status={entry.status} />
                  <Badge variant={entry.source === "managed" ? "soft" : "outline"}>{entry.source === "managed" ? "Made here" : "Bundled"}</Badge>
                  {entry.hasUnpublishedChanges ? <Badge variant="info">Unpublished changes</Badge> : null}
                </div>
                {entry.shortDescription ? <p dir="auto" className="mt-1 line-clamp-2 text-sm leading-6 text-[var(--color-text-secondary)]">{entry.shortDescription}</p> : null}
                <p className="mt-1 text-xs leading-5 text-[var(--color-text-tertiary)]">
                  {[entry.mainCategory.map(readable).join(", ") || "No category", entry.technologies.join(", "), entry.difficulty ? readable(entry.difficulty) : "", `Updated ${formatDateTime(entry.updatedAt)}`].filter(Boolean).join(" · ")}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {entry.source === "managed" ? (
                    <Link href={`/admin/explore/${entry.id}`} className="inline-flex min-h-10 items-center rounded-[var(--radius-sm)] border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] px-3.5 text-sm font-semibold text-[var(--color-primary-text-strong)] hover:border-[var(--color-primary)] focus-visible:shadow-[var(--focus-ring)]">
                      {entry.status === "archived" ? "Open" : "Edit"}<span className="sr-only"> {entry.title}</span>
                    </Link>
                  ) : null}
                  <Button size="sm" variant="outline" aria-label={`Preview ${entry.title}`} onClick={() => setPreviewing(entry)}>Preview</Button>
                  <Button size="sm" variant="outline" disabled={busy} aria-label={entry.source === "bundled" ? `Duplicate to edit ${entry.title}` : `Duplicate ${entry.title}`} onClick={() => void duplicate(entry)}>{entry.source === "bundled" ? "Duplicate to edit" : "Duplicate"}</Button>
                  {entry.source === "managed" && entry.status === "draft" ? <Button size="sm" variant="outline" disabled={busy} aria-label={`Publish ${entry.title}`} onClick={() => { setIssues([]); setConfirming({ entry, action: "publish" }); }}>Publish</Button> : null}
                  {entry.source === "managed" && entry.status === "published" ? <Button size="sm" variant="outline" disabled={busy} aria-label={`Unpublish ${entry.title}`} onClick={() => setConfirming({ entry, action: "unpublish" })}>Unpublish</Button> : null}
                  {entry.source === "managed" && entry.status === "archived" ? <Button size="sm" variant="outline" disabled={busy} aria-label={`Restore ${entry.title}`} onClick={() => void perform(entry, "restore")}>Restore</Button> : null}
                  {entry.source === "managed" && entry.status !== "archived" ? <Button size="sm" variant="ghost" disabled={busy} aria-label={`Archive ${entry.title}`} onClick={() => setConfirming({ entry, action: "archive" })}>Archive</Button> : null}
                  {entry.source === "managed" && entry.status !== "published" ? <Button size="sm" variant="ghost" disabled={busy} aria-label={`Delete ${entry.title}`} onClick={() => setConfirming({ entry, action: "delete" })}>Delete</Button> : null}
                  {entry.publicPath ? <a href={entry.publicPath} target="_blank" rel="noopener" className="inline-flex min-h-10 items-center px-2 text-sm font-semibold text-[var(--color-primary-text-strong)] underline underline-offset-2">View page<span className="sr-only"> for {entry.title}, opens in a new tab</span></a> : null}
                </div>
              </div>
            </Card>
          </li>
        ))}
      </ul>

      {page && lastPage > 1 ? (
        <nav aria-label="Project pages" className="flex items-center justify-center gap-3">
          <Button size="sm" variant="outline" disabled={page.page <= 1 || loading} onClick={() => setParams({ page: String(page.page - 1) })}>Previous</Button>
          <span className="text-sm text-[var(--color-text-secondary)]">Page {page.page} of {lastPage}</span>
          <Button size="sm" variant="outline" disabled={page.page >= lastPage || loading} onClick={() => setParams({ page: String(page.page + 1) })}>Next</Button>
        </nav>
      ) : null}

      {previewing ? (
        <ModalDialog aria-label={`Preview of ${previewing.title}`} onDismiss={() => setPreviewing(null)} className="m-auto h-[85dvh] w-[min(75rem,calc(100vw-2rem))] rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-surface-raised)] p-3 text-[var(--color-text-primary)] backdrop:bg-black/50">
          <div className="flex h-full flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <h2 dir="auto" className="min-w-0 truncate font-semibold">{previewing.title}</h2>
              <Button size="sm" variant="outline" onClick={() => setPreviewing(null)}>Close preview</Button>
            </div>
            <iframe title={`${previewing.title} preview`} sandbox={PROJECT_SANDBOX} src={previewUrl(previewing.source, previewing.id)} className="min-h-0 w-full flex-1 rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-white" />
          </div>
        </ModalDialog>
      ) : null}

      {confirming ? (
        <ConfirmDialog
          title={CONFIRMATIONS[confirming.action].title}
          confirmLabel={CONFIRMATIONS[confirming.action].label}
          danger={CONFIRMATIONS[confirming.action].danger}
          busy={busy}
          confirmDisabled={issues.length > 0}
          onCancel={() => { setConfirming(null); setIssues([]); }}
          onConfirm={() => void perform(confirming.entry, confirming.action)}
        >
          <p><strong dir="auto">{confirming.entry.title}</strong></p>
          <p>{CONFIRMATIONS[confirming.action].body}</p>
          {issues.length ? <><IssueList issues={issues} /><p>Open the project to fix this, then publish.</p></> : null}
        </ConfirmDialog>
      ) : null}
    </div>
  );
}
