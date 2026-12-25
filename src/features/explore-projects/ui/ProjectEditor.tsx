"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Save, Send } from "lucide-react";

import { Button, Card, InlineError, Tabs } from "@/components/ui";
import { cn } from "@/lib/cn";
import { findReferences } from "../domain/references";
import { hasBlockingIssue, reviewProject, type ReviewIssue } from "../domain/review";
import type { ProjectAction } from "../domain/schemas";
import type { ManagedProjectDetail, ProjectAsset, ProjectSource } from "../domain/types";
import type { ImportPlan } from "../import/planImport";
import { ApiError, errorMessage, previewUrl, projectApi } from "./api";
import { ConfirmDialog } from "./ConfirmDialog";
import { CreditsPanel, DetailsPanel } from "./DetailsPanel";
import { FilesPanel } from "./FilesPanel";
import { ImportPanel } from "./ImportPanel";
import { IssueList } from "./IssueList";
import { ProjectCodeEditor } from "./ProjectCodeEditor";
import { EMPTY_DRAFT, serializeDraft, toDraft, type ProjectDraft } from "./projectDraft";
import { ProjectPreview, type PreviewReport } from "./ProjectPreview";
import { NEW_PROJECT_SCOPE, recovery, type RecoverySnapshot } from "./recovery";
import { formatDateTime, StatusBadge } from "./StatusBadge";
import { useLeaveGuard } from "./useLeaveGuard";

type Section = "code" | "preview" | "details" | "files" | "credits" | "status";
type Dialog = "publish" | "conflict" | "unpublish" | "archive" | "delete" | { restoreRevision: string; number: number } | { recover: RecoverySnapshot } | { discard: RecoverySnapshot } | null;

const RECOVERY_DELAY = 800;
const snapshotName = (snapshot: RecoverySnapshot) => snapshot.draft.title.trim() || "an untitled project";

export function ProjectEditor({ projectId }: { projectId?: string }) {
  const router = useRouter();
  const [project, setProject] = useState<ManagedProjectDetail | null>(null);
  const [draft, setDraft] = useState<ProjectDraft>(EMPTY_DRAFT);
  const [baseline, setBaseline] = useState(() => serializeDraft(EMPTY_DRAFT));
  const [loading, setLoading] = useState(Boolean(projectId));
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState<"" | "save" | "action" | "import">("");
  const [saveError, setSaveError] = useState("");
  const [notice, setNotice] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [section, setSection] = useState<Section>("code");
  const [dialog, setDialog] = useState<Dialog>(null);
  const [serverIssues, setServerIssues] = useState<ReviewIssue[]>([]);
  const [snapshots, setSnapshots] = useState<RecoverySnapshot[]>([]);
  const [recoveryFailed, setRecoveryFailed] = useState(false);
  const [storageError, setStorageError] = useState("");
  // Names this piece of work in recovery storage. For a new project it is also
  // the id it will be saved under, which is what makes a retry safe.
  const [workId, setWorkId] = useState(() => crypto.randomUUID() as string);
  /** Imported files that still need the project to be saved first. */
  const pendingFiles = useRef<ImportPlan["assets"]>([]);
  const [filesWaiting, setFilesWaiting] = useState(false);
  const setPendingFiles = useCallback((files: ImportPlan["assets"]) => {
    pendingFiles.current = files;
    setFilesWaiting(files.length > 0);
  }, []);
  const [contentRevision, setContentRevision] = useState(0);
  const [report, setReport] = useState<PreviewReport>({ ready: false, problems: [] });

  // A new project keeps the key it started with after its first save, so the
  // code editor and its undo history stay in place.
  const [editorKey] = useState(() => projectId ?? `new-${Date.now()}`);
  const recoveryScope = project?.id ?? projectId ?? NEW_PROJECT_SCOPE;
  const draftRef = useRef(draft);
  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  const serialized = useMemo(() => serializeDraft(draft), [draft]);
  const dirty = !loading && serialized !== baseline;
  const readOnly = project?.status === "archived";
  const guard = useLeaveGuard(dirty);

  const show = useCallback((next: ManagedProjectDetail) => {
    setProject(next);
    setDraft(toDraft(next));
    setBaseline(serializeDraft(toDraft(next)));
    setContentRevision((value) => value + 1);
    setFieldErrors({});
    setSaveError("");
  }, []);

  const load = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    setLoadError("");
    try {
      const next = await projectApi.get(projectId);
      show(next);
      const current = serializeDraft(toDraft(next));
      setSnapshots(recovery.list(projectId).filter((snapshot) => {
        if (serializeDraft(snapshot.draft) !== current) return true;
        recovery.remove(snapshot.key);
        return false;
      }));
    } catch (error) {
      setLoadError(errorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [projectId, show]);

  useEffect(() => {
    if (projectId) {
      void load();
      return;
    }
    setSnapshots(recovery.list(NEW_PROJECT_SCOPE).filter((snapshot) => serializeDraft(snapshot.draft) !== serializeDraft(EMPTY_DRAFT)));
    // Say so before any work is done, not after. Other failures surface on save.
    projectApi.status().catch((error) => {
      if (error instanceof ApiError && error.code.startsWith("storage-")) setStorageError(error.message);
    });
  }, [projectId, load]);

  const keepRecoveryCopy = useCallback(
    (work: ProjectDraft) => setRecoveryFailed(!recovery.write(recoveryScope, workId, work)),
    [recoveryScope, workId],
  );
  useEffect(() => {
    if (!dirty) return;
    const timer = setTimeout(() => keepRecoveryCopy(draftRef.current), RECOVERY_DELAY);
    // Covers a tab closed within the delay.
    const onHide = () => keepRecoveryCopy(draftRef.current);
    window.addEventListener("pagehide", onHide);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pagehide", onHide);
    };
  }, [dirty, serialized, keepRecoveryCopy]);

  /** Puts a recovery copy in the editor. Work it replaces stays recoverable. */
  const recover = (snapshot: RecoverySnapshot) => {
    setDialog(null);
    let others = snapshots.filter((item) => item.key !== snapshot.key);
    if (dirty) {
      if (!recovery.write(recoveryScope, workId, draft)) {
        setSaveError("This browser could not keep a copy of your current work, so nothing was replaced. Save it, or copy it somewhere safe, then try again.");
        return;
      }
      others = [...recovery.list(recoveryScope).filter((item) => item.workId === workId), ...others];
    }
    const nextId = snapshot.workId ?? (crypto.randomUUID() as string);
    // Older copies had no work id. Only drop one once its replacement is stored.
    if (!snapshot.workId && recovery.write(recoveryScope, nextId, snapshot.draft)) recovery.remove(snapshot.key);
    setPendingFiles([]);
    setWorkId(nextId);
    setDraft({ ...snapshot.draft, slug: project?.slugLocked ? project.slug : snapshot.draft.slug });
    setContentRevision((value) => value + 1);
    setSnapshots(others);
    setSaveError("");
    setNotice("Recovered work is in the editor. Save it to keep it.");
  };
  const discard = (snapshot: RecoverySnapshot) => {
    recovery.remove(snapshot.key);
    setSnapshots((items) => items.filter((item) => item.key !== snapshot.key));
    setDialog(null);
  };

  const change = useCallback((next: Partial<ProjectDraft>) => {
    setDraft((previous) => ({ ...previous, ...next }));
    setNotice("");
  }, []);
  const changeSource = useCallback((next: Partial<ProjectSource>) => {
    setDraft((previous) => ({ ...previous, source: { ...previous.source, ...next } }));
    setNotice("");
  }, []);

  /** Returns the saved project, or null after showing why it failed. */
  const save = useCallback(
    async (override?: { version?: number; draft?: ProjectDraft }): Promise<ManagedProjectDetail | null> => {
      const sent = override?.draft ?? draftRef.current;
      if (!sent.title.trim()) {
        setFieldErrors({ title: "Enter a title to save this project." });
        setSection("details");
        setSaveError("Add a title before saving.");
        return null;
      }
      setBusy("save");
      setSaveError("");
      setNotice("");
      try {
        const next = project
          ? await projectApi.update(project.id, { ...sent, expectedVersion: override?.version ?? project.version })
          : await projectApi.create(sent, workId);
        recovery.clear(recoveryScope, workId);
        // Other copies of exactly what was saved are out of date too.
        const savedContent = serializeDraft(sent);
        setSnapshots((items) => items.filter((item) => {
          if (serializeDraft(item.draft) !== savedContent) return true;
          recovery.remove(item.key);
          return false;
        }));
        const saved = toDraft(next);
        setProject(next);
        setBaseline(serializeDraft(saved));
        // Typing carries on during a save, so only replace what was sent.
        setDraft((current) => (current === sent || override?.draft ? saved : { ...current, slug: current.slug === sent.slug ? saved.slug : current.slug }));
        setFieldErrors({});
        setNotice("Draft saved.");
        // Updates the address without remounting the editor.
        if (!project) window.history.replaceState(null, "", `/admin/explore/${next.id}`);
        return next;
      } catch (error) {
        keepRecoveryCopy(draftRef.current);
        if (error instanceof ApiError) {
          if (error.code === "already-saved" && !project) {
            // Found the earlier save. Attach to it and let the administrator choose.
            const existing = await projectApi.get(workId).catch(() => null);
            if (existing) {
              if (recovery.write(existing.id, workId, draftRef.current)) recovery.clear(NEW_PROJECT_SCOPE, workId);
              setProject(existing);
              setBaseline(serializeDraft(toDraft(existing)));
              window.history.replaceState(null, "", `/admin/explore/${existing.id}`);
              setDialog("conflict");
            }
          }
          if (error.code === "conflict") setDialog("conflict");
          const fields = Object.fromEntries(error.fields.map((field) => [field.path, field.message]));
          if (error.code === "slug-taken" || error.code === "slug-locked") fields.slug = error.message;
          setFieldErrors(fields);
          if (Object.keys(fields).length) setSection(Object.keys(fields)[0].startsWith("metadata.attribution") ? "credits" : Object.keys(fields)[0].startsWith("source") ? "code" : "details");
        }
        setSaveError(errorMessage(error));
        return null;
      } finally {
        setBusy("");
      }
    },
    [project, recoveryScope, workId, keepRecoveryCopy],
  );

  /** Uploads files left over from an import. Returns false if any did not arrive. */
  const uploadPending = useCallback(async (target: ManagedProjectDetail): Promise<boolean> => {
    const files = pendingFiles.current;
    if (files.length === 0) return true;
    setBusy("import");
    const failures: string[] = [];
    const failed: ImportPlan["assets"] = [];
    const uploaded: ProjectAsset[] = [];
    for (const [index, file] of files.entries()) {
      setNotice(`Uploading file ${index + 1} of ${files.length}.`);
      try {
        uploaded.push(await projectApi.putAsset(target.id, file.path, file.bytes));
      } catch (error) {
        failed.push(file);
        failures.push(`${file.path}: ${errorMessage(error)}`);
      }
    }
    setPendingFiles(failed);
    const paths = new Set(uploaded.map((asset) => asset.path));
    setProject((current) => (current ? { ...current, assets: [...current.assets.filter((asset) => !paths.has(asset.path)), ...uploaded].sort((a, b) => a.path.localeCompare(b.path)) } : current));
    setBusy("");
    setNotice(`Project saved as a draft with ${uploaded.length} of ${files.length} imported files.`);
    if (failures.length) {
      setSaveError(`${failures.length} ${failures.length === 1 ? "file" : "files"} did not upload. Add them again under Files. ${failures.slice(0, 3).join(" ")}`);
      setSection("files");
    }
    return failures.length === 0;
  }, [setPendingFiles]);

  const saveDraft = useCallback(async () => {
    const saved = await save();
    if (saved) await uploadPending(saved);
  }, [save, uploadPending]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "s") return;
      event.preventDefault();
      if (dirty && !busy && !readOnly) void saveDraft();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [dirty, busy, readOnly, saveDraft]);

  const act = async (target: ManagedProjectDetail, action: ProjectAction, done: string) => {
    setBusy("action");
    setSaveError("");
    try {
      show(await projectApi.act(target.id, action));
      setNotice(done);
      setDialog(null);
    } catch (error) {
      if (error instanceof ApiError && error.issues.length) {
        setServerIssues(error.issues);
      } else {
        setSaveError(errorMessage(error));
        setDialog(error instanceof ApiError && error.code === "conflict" ? "conflict" : null);
      }
    } finally {
      setBusy("");
    }
  };

  const publish = async () => {
    setServerIssues([]);
    const target = dirty || !project ? await save() : project;
    if (!target) {
      setDialog((current) => (current === "conflict" ? current : null));
      return;
    }
    if (!(await uploadPending(target))) {
      setDialog(null);
      return;
    }
    await act(target, { action: "publish", expectedVersion: target.version }, target.status === "published" ? "Changes published." : "Project published. It is now on Explore.");
  };

  const remove = async () => {
    if (!project) return;
    setBusy("action");
    try {
      await projectApi.remove(project.id, project.version);
      recovery.list(project.id).forEach((snapshot) => recovery.remove(snapshot.key));
      recovery.clear(project.id, workId);
      router.push("/admin/explore");
    } catch (error) {
      setSaveError(errorMessage(error));
      setDialog(null);
      setBusy("");
    }
  };

  const importProject = async (imported: ProjectDraft, files: ImportPlan["assets"]) => {
    // Keep anything already typed that the import does not supply.
    const next = { ...imported, title: imported.title || draft.title, source: imported.source.html || imported.source.js ? imported.source : draft.source };
    setDraft(next);
    setContentRevision((value) => value + 1);
    // Kept until they upload, so a failed save does not lose them.
    setPendingFiles(files);
    if (files.length === 0) {
      setNotice("Imported into the editor. Save it as a draft to keep it.");
      return;
    }
    const created = await save({ draft: next });
    if (created) await uploadPending(created);
  };

  /** Settles a conflict in favour of the stored copy, keeping this one recoverable. */
  const loadSavedVersion = async (id: string) => {
    setDialog(null);
    try {
      const saved = await projectApi.get(id);
      const kept = recovery.write(id, workId, draftRef.current);
      if (!kept) {
        setSaveError("This browser could not keep a copy of your changes, so they were left in place. Copy them somewhere safe, then try again.");
        return;
      }
      setSnapshots(recovery.list(id).filter((snapshot) => serializeDraft(snapshot.draft) !== serializeDraft(toDraft(saved))));
      setWorkId(crypto.randomUUID());
      show(saved);
    } catch (error) {
      setSaveError(errorMessage(error));
    }
  };

  const setAssets = useCallback((assets: ProjectAsset[]) => {
    setProject((current) => (current ? { ...current, assets, hasUnpublishedChanges: true } : current));
  }, []);

  const assets = useMemo(() => project?.assets ?? [], [project?.assets]);
  const usedPaths = useMemo(
    () => new Set([...findReferences(draft.source).local, ...(draft.metadata.thumbnail ? [draft.metadata.thumbnail] : [])]),
    [draft.source, draft.metadata.thumbnail],
  );
  const issues = useMemo(
    () => (dialog === "publish" ? reviewProject({ ...draft, slug: draft.slug || "created-from-title", assets }) : []),
    [dialog, draft, assets],
  );

  if (loading) {
    return <Card padding="lg"><p role="status" className="text-sm text-[var(--color-text-secondary)]">Loading project…</p></Card>;
  }
  if (loadError) {
    return (
      <Card padding="lg" className="space-y-4">
        <InlineError>{loadError}</InlineError>
        <div className="flex gap-2">
          <Button size="sm" onClick={() => void load()}>Try again</Button>
          <Button size="sm" variant="outline" onClick={() => router.push("/admin/explore")}>Back to projects</Button>
        </div>
      </Card>
    );
  }

  const isPublished = project?.status === "published";
  const canPublish = !readOnly && (dirty || !isPublished || project?.hasUnpublishedChanges);
  const status = busy === "save" ? "Saving…" : busy === "import" ? notice : saveError && dirty ? "Not saved" : dirty ? "Unsaved changes" : project ? `Saved ${formatDateTime(project.updatedAt)}` : "Not saved yet";
  const publishIssues = serverIssues.length ? serverIssues : issues;

  return (
    <div className="space-y-4">
      <Card variant="elevated" padding="sm" className="sticky top-20 z-20">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1 basis-60">
            <div className="flex flex-wrap items-center gap-2">
              <h1 dir="auto" className="min-w-0 truncate text-lg font-semibold tracking-tight">{draft.title || "New project"}</h1>
              {project ? <StatusBadge status={project.status} /> : null}
            </div>
            <p role="status" className={cn("mt-1 text-xs leading-5", saveError || dirty ? "font-semibold text-[var(--color-warning-text)]" : "text-[var(--color-text-tertiary)]")}>
              {status}
              {!dirty && isPublished && project.hasUnpublishedChanges ? ". Visitors still see the last published version." : ""}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {project?.publicPath ? (
              <a href={project.publicPath} target="_blank" rel="noopener" className="inline-flex min-h-10 items-center gap-2 rounded-[var(--radius-sm)] px-3 text-sm font-semibold text-[var(--color-text-secondary)] hover:bg-[var(--color-control-hover)] focus-visible:shadow-[var(--focus-ring)]">
                <ExternalLink className="h-4 w-4" aria-hidden /> View page
              </a>
            ) : null}
            {readOnly ? (
              <Button size="sm" loading={busy === "action"} onClick={() => void act(project, { action: "restore", expectedVersion: project.version }, "Project restored as a draft.")}>Restore as draft</Button>
            ) : (
              <>
                <Button size="sm" variant="secondary" leftIcon={<Save className="h-4 w-4" aria-hidden />} loading={busy === "save"} disabled={!dirty || Boolean(busy)} onClick={() => void saveDraft()}>Save draft</Button>
                <Button size="sm" leftIcon={<Send className="h-4 w-4" aria-hidden />} disabled={!canPublish || Boolean(busy)} onClick={() => { setServerIssues([]); setDialog("publish"); }}>{isPublished ? "Publish changes" : "Publish"}</Button>
              </>
            )}
          </div>
        </div>
        {saveError ? (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <InlineError className="min-w-0 flex-1">{saveError}</InlineError>
            {dirty ? <Button size="sm" variant="outline" disabled={Boolean(busy)} onClick={() => void saveDraft()}>Try saving again</Button> : null}
          </div>
        ) : null}
        {saveError && dirty && !recoveryFailed ? <p className="mt-2 text-sm text-[var(--color-text-secondary)]">Your work is still here, and this browser has a recovery copy.{filesWaiting ? " The copy does not include imported files, so keep this tab open." : ""}</p> : null}
        {recoveryFailed && dirty ? <p role="status" className="mt-2 text-sm font-semibold text-[var(--color-warning-text)]">This browser could not keep a recovery copy. Keep this tab open until your work is saved.</p> : null}
        {notice && !saveError ? <p role="status" className="mt-2 text-sm font-semibold text-[var(--color-success-text)]">{notice}</p> : null}
      </Card>

      {storageError && !project && !saveError ? <InlineError>{storageError}</InlineError> : null}

      {snapshots.length > 0 ? (
        <Card padding="sm" className="space-y-3" role="region" aria-label="Recovered work">
          <p className="text-sm leading-6 text-[var(--color-text-secondary)]">This browser kept earlier work that was not saved to Darma. It is separate from what is in the editor now.</p>
          <ul className="divide-y divide-[var(--color-border-default)]">
            {snapshots.map((snapshot) => {
              const label = `${snapshotName(snapshot)}, ${formatDateTime(snapshot.savedAt)}`;
              return (
                <li key={snapshot.key} className="flex flex-wrap items-center justify-between gap-3 py-2">
                  <p className="min-w-0 flex-1 basis-60 text-sm leading-6 text-[var(--color-text-secondary)]">
                    <strong dir="auto">{snapshotName(snapshot)}</strong>, {formatDateTime(snapshot.savedAt)}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="secondary" disabled={Boolean(busy) || readOnly} aria-label={`Bring it back: ${label}`} onClick={() => (dirty ? setDialog({ recover: snapshot }) : recover(snapshot))}>Bring it back</Button>
                    <Button size="sm" variant="outline" disabled={Boolean(busy)} aria-label={`Discard it: ${label}`} onClick={() => setDialog({ discard: snapshot })}>Discard it</Button>
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      ) : null}

      {!project ? <ImportPanel busy={Boolean(busy)} onImport={(imported, files) => void importProject(imported, files)} /> : null}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <Tabs<Section>
            ariaLabel="Project sections"
            value={section}
            onChange={(value) => setSection(value)}
            items={[
              { value: "code", label: "Code" },
              { value: "preview", label: "Preview" },
              { value: "details", label: "Details" },
              { value: "files", label: `Files${assets.length ? ` (${assets.length})` : ""}` },
              { value: "credits", label: "Credits" },
              ...(project ? [{ value: "status" as const, label: "Status" }] : []),
            ]}
            className="xl:[&_[data-tab-value=preview]]:hidden"
          />
          {/* Kept mounted so undo history survives switching sections. */}
          <div className={cn(section !== "code" && "hidden", section === "preview" && "xl:block")}>
            <ProjectCodeEditor modelKey={editorKey} source={draft.source} readOnly={readOnly} onChange={changeSource} />
          </div>
          {section === "details" ? (
            <Card padding="sm"><DetailsPanel draft={draft} onChange={change} assets={assets} slugLocked={project?.slugLocked ?? false} readOnly={readOnly} errors={fieldErrors} contentKey={`${editorKey}-${contentRevision}`} /></Card>
          ) : null}
          {section === "files" ? (
            <Card padding="sm"><FilesPanel project={project} usedPaths={usedPaths} readOnly={readOnly} onChange={setAssets} onSaveFirst={() => void saveDraft()} saving={busy === "save"} /></Card>
          ) : null}
          {section === "credits" ? (
            <Card padding="sm"><CreditsPanel attribution={draft.metadata.attribution} readOnly={readOnly} errors={fieldErrors} onChange={(attribution) => change({ metadata: { ...draft.metadata, attribution } })} /></Card>
          ) : null}
          {section === "status" && project ? (
            <Card padding="sm" className="space-y-5 text-sm leading-6 text-[var(--color-text-secondary)]">
              <div>
                <h2 className="font-semibold text-[var(--color-text-primary)]">Visibility</h2>
                <p className="mt-1">
                  {isPublished ? "Anyone can see the last published version." : readOnly ? "Archived. Hidden from visitors and read-only." : "Draft. Only administrators can see it."}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {isPublished ? <Button size="sm" variant="outline" disabled={Boolean(busy) || dirty} onClick={() => setDialog("unpublish")}>Unpublish</Button> : null}
                  {!readOnly ? <Button size="sm" variant="outline" disabled={Boolean(busy) || dirty} onClick={() => setDialog("archive")}>Archive</Button> : null}
                  {!isPublished ? <Button size="sm" variant="danger" disabled={Boolean(busy)} onClick={() => setDialog("delete")}>Delete permanently</Button> : null}
                </div>
                {dirty ? <p className="mt-2 text-xs">Save your changes before changing visibility.</p> : null}
              </div>
              <div>
                <h2 className="font-semibold text-[var(--color-text-primary)]">Published versions</h2>
                {project.revisions.length === 0 ? <p className="mt-1">None yet. Each publish keeps a copy here, up to the latest 20.</p> : (
                  <ul className="mt-2 divide-y divide-[var(--color-border-default)]">
                    {project.revisions.map((revision) => (
                      <li key={revision.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                        <span>Version {revision.number}, {formatDateTime(revision.createdAt)}{revision.isLive ? " (live now)" : ""}</span>
                        {!readOnly ? <Button size="sm" variant="outline" disabled={Boolean(busy)} aria-label={`Copy version ${revision.number} into the draft`} onClick={() => setDialog({ restoreRevision: revision.id, number: revision.number })}>Copy into draft</Button> : null}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </Card>
          ) : null}
        </div>

        <div className={cn("min-w-0 xl:block", section !== "preview" && "hidden")}>
          <ProjectPreview
            source={draft.source}
            assetBasePath={project?.draftAssetBasePath ?? null}
            assetKey={assets.map((asset) => asset.sha256 + asset.path).join()}
            savedPreviewUrl={project ? previewUrl("managed", project.id) : null}
            onReport={setReport}
          />
        </div>
      </div>

      {dialog === "publish" ? (
        <ConfirmDialog
          title={isPublished ? "Publish these changes?" : "Publish this project?"}
          confirmLabel={isPublished ? "Publish changes" : "Publish"}
          busy={Boolean(busy)}
          confirmDisabled={hasBlockingIssue(publishIssues)}
          onCancel={() => setDialog(null)}
          onConfirm={() => void publish()}
        >
          <p>{isPublished ? "Visitors will see the new version straight away." : "It will appear on Explore, in search and in the sitemap straight away."}</p>
          <IssueList issues={publishIssues} />
          {report.problems.length > 0 ? (
            <div className="rounded-[var(--radius-sm)] border border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] px-3 py-2 text-[var(--color-warning-text)]">
              <strong>Check: </strong>the preview reported {report.problems.length} {report.problems.length === 1 ? "problem" : "problems"}. The first is: <span className="break-words font-mono">{report.problems[0]}</span>
            </div>
          ) : null}
          {!report.ready ? <p>The preview has not finished loading, so it has not been checked for errors.</p> : null}
        </ConfirmDialog>
      ) : null}

      {dialog === "conflict" && project ? (
        <ConfirmDialog
          title="This project changed somewhere else"
          confirmLabel="Replace with my version"
          cancelLabel="Keep editing"
          danger
          busy={Boolean(busy)}
          extraAction={<Button size="sm" variant="outline" disabled={Boolean(busy)} onClick={() => void loadSavedVersion(project.id)}>Load the saved version</Button>}
          onCancel={() => setDialog(null)}
          onConfirm={async () => {
            try {
              const latest = await projectApi.get(project.id);
              setDialog(null);
              await save({ version: latest.version });
            } catch (error) {
              setDialog(null);
              setSaveError(errorMessage(error));
            }
          }}
        >
          <p>Someone else, or another tab, saved this project after you opened it. Your changes are still here but have not been saved.</p>
          <p>Loading the saved version keeps your changes as a recovery copy in this browser. Replacing it discards theirs.</p>
        </ConfirmDialog>
      ) : null}

      {dialog === "unpublish" && project ? (
        <ConfirmDialog title="Unpublish this project?" confirmLabel="Unpublish" danger busy={Boolean(busy)} onCancel={() => setDialog(null)} onConfirm={() => void act(project, { action: "unpublish", expectedVersion: project.version }, "Project unpublished. It is a private draft again.")}>
          <p>Its page will stop working and it will leave Explore, search and the sitemap. You can publish it again later at the same address.</p>
        </ConfirmDialog>
      ) : null}
      {dialog === "archive" && project ? (
        <ConfirmDialog title="Archive this project?" confirmLabel="Archive" danger busy={Boolean(busy)} onCancel={() => setDialog(null)} onConfirm={() => void act(project, { action: "archive", expectedVersion: project.version }, "Project archived.")}>
          <p>{isPublished ? "Its public page will stop working. " : ""}The project becomes read-only until you restore it. Nothing is deleted.</p>
        </ConfirmDialog>
      ) : null}
      {dialog === "delete" && project ? (
        <ConfirmDialog title="Delete this project permanently?" confirmLabel="Delete permanently" danger busy={Boolean(busy)} onCancel={() => setDialog(null)} onConfirm={() => void remove()}>
          <p>The code, files and every published version of <strong dir="auto">{project.title}</strong> will be deleted. This cannot be undone. To hide it and keep it, archive it instead.</p>
        </ConfirmDialog>
      ) : null}
      {dialog && typeof dialog === "object" && "restoreRevision" in dialog && project ? (
        <ConfirmDialog title={`Copy version ${dialog.number} into the draft?`} confirmLabel="Copy into draft" danger={dirty} busy={Boolean(busy)} onCancel={() => setDialog(null)} onConfirm={() => void act(project, { action: "restore-revision", expectedVersion: project.version, revisionId: dialog.restoreRevision }, `Version ${dialog.number} copied into the draft. Publish to make it live.`)}>
          <p>This replaces the draft&apos;s details, code and files. Visitors see no change until you publish.</p>
          {dirty ? <p className="font-semibold">Your unsaved changes will be lost.</p> : null}
        </ConfirmDialog>
      ) : null}
      {dialog && typeof dialog === "object" && "recover" in dialog ? (
        <ConfirmDialog title="Replace what is in the editor?" confirmLabel="Bring it back" onCancel={() => setDialog(null)} onConfirm={() => recover(dialog.recover)}>
          <p>This puts <strong dir="auto">{snapshotName(dialog.recover)}</strong> from {formatDateTime(dialog.recover.savedAt)} in the editor. Your current work, <strong dir="auto">{draft.title.trim() || "an untitled project"}</strong>, stays in this browser as a recovery copy.</p>
        </ConfirmDialog>
      ) : null}
      {dialog && typeof dialog === "object" && "discard" in dialog ? (
        <ConfirmDialog title="Discard this recovery copy?" confirmLabel="Discard it" danger onCancel={() => setDialog(null)} onConfirm={() => discard(dialog.discard)}>
          <p>The copy of <strong dir="auto">{snapshotName(dialog.discard)}</strong> from {formatDateTime(dialog.discard.savedAt)} will be removed from this browser. This cannot be undone. What is in the editor now does not change.</p>
        </ConfirmDialog>
      ) : null}
      {guard.isLeaving ? (
        <ConfirmDialog title="Leave without saving?" confirmLabel="Leave without saving" cancelLabel="Stay here" danger onCancel={guard.stay} onConfirm={guard.leave}>
          <p>Your latest changes have not been saved to Darma. This browser keeps a recovery copy, but another device will not have it.</p>
        </ConfirmDialog>
      ) : null}
    </div>
  );
}
