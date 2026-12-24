"use client";

import { useRef, useState } from "react";
import { Copy, Trash2, Upload } from "lucide-react";

import { Button, InlineError } from "@/components/ui";
import { ASSET_EXTENSIONS, ASSET_LIMITS, checkAsset, encodeAssetPath, formatBytes } from "../domain/assets";
import type { ManagedProjectDetail, ProjectAsset } from "../domain/types";
import { errorMessage, projectApi } from "./api";
import { ConfirmDialog } from "./ConfirmDialog";

export function FilesPanel({
  project,
  usedPaths,
  readOnly,
  onChange,
  onSaveFirst,
  saving,
}: {
  project: ManagedProjectDetail | null;
  /** Files the current code or thumbnail refers to. */
  usedPaths: ReadonlySet<string>;
  readOnly: boolean;
  onChange: (assets: ProjectAsset[]) => void;
  onSaveFirst: () => void;
  saving: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [folder, setFolder] = useState("");
  const [busy, setBusy] = useState("");
  const [status, setStatus] = useState("");
  const [failures, setFailures] = useState<string[]>([]);
  const [removing, setRemoving] = useState<ProjectAsset | null>(null);

  if (!project) {
    return (
      <div className="space-y-3 text-sm leading-6 text-[var(--color-text-secondary)]">
        <p>Files belong to a saved project. Save this one as a draft first, then add images, fonts, sound or extra scripts.</p>
        <Button size="sm" loading={saving} onClick={onSaveFirst}>Save draft</Button>
      </div>
    );
  }

  const total = project.assets.reduce((sum, asset) => sum + asset.size, 0);

  const upload = async (files: File[]) => {
    const prefix = folder.trim().replace(/^\/+|\/+$/g, "");
    let assets = project.assets;
    const failed: string[] = [];
    let added = 0;
    for (const file of files) {
      const path = prefix ? `${prefix}/${file.name}` : file.name;
      setBusy(path);
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const check = checkAsset(path, bytes);
        if (check.ok === false) throw new Error(check.error);
        const saved = await projectApi.putAsset(project.id, path, bytes);
        assets = [...assets.filter((asset) => asset.path !== saved.path), saved].sort((a, b) => a.path.localeCompare(b.path));
        onChange(assets);
        added += 1;
      } catch (error) {
        failed.push(errorMessage(error));
      }
    }
    setBusy("");
    setFailures(failed);
    setStatus(added ? `${added} ${added === 1 ? "file" : "files"} uploaded.` : "");
  };

  const remove = async (asset: ProjectAsset) => {
    setBusy(asset.path);
    try {
      await projectApi.removeAsset(project.id, asset.path);
      onChange(project.assets.filter((item) => item.path !== asset.path));
      setStatus(`${asset.path} removed.`);
      setFailures([]);
    } catch (error) {
      setFailures([errorMessage(error)]);
    }
    setBusy("");
    setRemoving(null);
  };

  return (
    <div className="space-y-4">
      <p className="text-sm leading-6 text-[var(--color-text-secondary)]">
        Files upload straight away, but visitors only see changes after you publish. Refer to them in your code by the path shown, for example <code>images/logo.png</code>.
      </p>

      {!readOnly ? (
        <div className="flex flex-wrap items-end gap-3">
          <label className="min-w-0 flex-1 text-sm font-semibold text-[var(--color-text-primary)]">
            Folder (optional)
            <input value={folder} onChange={(event) => setFolder(event.target.value)} placeholder="images" spellCheck={false} className="mt-1.5 min-h-10 w-full rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-control-bg)] px-3 text-sm font-normal text-[var(--color-text-primary)] outline-none focus:border-[var(--color-primary)] focus:shadow-[var(--focus-ring)]" />
          </label>
          <input ref={inputRef} type="file" multiple hidden data-testid="asset-input" accept={ASSET_EXTENSIONS.map((extension) => `.${extension}`).join(",")} onChange={(event) => { const files = [...(event.target.files ?? [])]; event.target.value = ""; void upload(files); }} />
          <Button size="sm" leftIcon={<Upload className="h-4 w-4" aria-hidden />} loading={Boolean(busy)} onClick={() => inputRef.current?.click()}>Upload files</Button>
        </div>
      ) : null}

      <p role="status" className="text-xs leading-5 text-[var(--color-text-tertiary)]">
        {busy ? `Working on ${busy}` : status || `${project.assets.length} of ${ASSET_LIMITS.maxFiles} files, ${formatBytes(total)} of ${formatBytes(ASSET_LIMITS.maxTotalBytes)}. Up to ${formatBytes(ASSET_LIMITS.maxFileBytes)} each.`}
      </p>
      {failures.map((failure) => <InlineError key={failure}>{failure}</InlineError>)}

      {project.assets.length > 0 ? (
        <ul className="divide-y divide-[var(--color-border-default)] rounded-[var(--radius-sm)] border border-[var(--color-border-default)]">
          {project.assets.map((asset) => (
            <li key={asset.path} className="flex items-center gap-3 p-2">
              {asset.mimeType.startsWith("image/") ? (
                // eslint-disable-next-line @next/next/no-img-element -- private draft file, not an optimisable public image
                <img src={`${project.draftAssetBasePath}${encodeAssetPath(asset.path)}?v=${asset.sha256.slice(0, 8)}`} alt="" loading="lazy" className="h-10 w-10 shrink-0 rounded-[var(--radius-sm)] bg-[var(--color-surface-subtle)] object-contain" />
              ) : null}
              <div className="min-w-0 flex-1">
                <p className="break-all font-mono text-sm text-[var(--color-text-primary)]">{asset.path}</p>
                <p className="text-xs text-[var(--color-text-tertiary)]">{formatBytes(asset.size)}{usedPaths.has(asset.path) ? ", used in this project" : ""}</p>
              </div>
              <Button size="icon" variant="ghost" aria-label={`Copy the path ${asset.path}`} title="Copy path" onClick={() => navigator.clipboard.writeText(asset.path).then(() => setStatus(`${asset.path} copied.`), () => setStatus("Your browser blocked copying."))}><Copy className="h-4 w-4" aria-hidden /></Button>
              {!readOnly ? <Button size="icon" variant="ghost" aria-label={`Remove ${asset.path}`} title="Remove" disabled={Boolean(busy)} onClick={() => setRemoving(asset)}><Trash2 className="h-4 w-4" aria-hidden /></Button> : null}
            </li>
          ))}
        </ul>
      ) : null}

      {removing ? (
        <ConfirmDialog title="Remove this file?" confirmLabel="Remove file" danger busy={Boolean(busy)} onCancel={() => setRemoving(null)} onConfirm={() => void remove(removing)}>
          <p><span className="break-all font-mono">{removing.path}</span> will be removed from the draft. This cannot be undone.</p>
          {usedPaths.has(removing.path) ? <p className="font-semibold text-[var(--color-danger-text)]">The code or thumbnail still refers to this file, so part of the project will stop working.</p> : null}
          {project.status === "published" ? <p>The published page keeps its copy until you publish again.</p> : null}
        </ConfirmDialog>
      ) : null}
    </div>
  );
}
