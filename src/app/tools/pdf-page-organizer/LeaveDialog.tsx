import { ModalDialog } from "@/components/ui/ModalDialog";
import { editorButton, editorPrimary } from "./editorStyles";

export function LeaveDialog({
  unsaved, canDownload, busy, error, onStay, onDownload, onLeave,
}: {
  unsaved: boolean;
  canDownload: boolean;
  busy: boolean;
  error?: string;
  onStay: () => void;
  onDownload: () => void;
  onLeave: () => void;
}) {
  return (
    <ModalDialog
      aria-labelledby="pdf-leave-title"
      aria-describedby="pdf-leave-text"
      onDismiss={onStay}
      initialFocus="[data-autofocus]"
      className="fixed inset-0 m-auto h-fit max-h-[90dvh] w-[min(28rem,calc(100vw-1.5rem))] overflow-y-auto rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-surface-base)] p-4 text-[var(--color-text-primary)] backdrop:bg-black/45"
    >
      <h2 id="pdf-leave-title" className="text-lg font-bold">
        {unsaved ? "Leave without downloading?" : "PDF prepared"}
      </h2>
      <p id="pdf-leave-text" role="status" className="mt-2 text-sm text-[var(--color-text-secondary)]">
        {unsaved
          ? "Your changes are only in this tab. If you leave now, they are lost."
          : "Check your downloads before you leave. You can then close this workspace."}
      </p>
      {error && <p role="alert" className="mt-2 text-sm font-semibold">{error}</p>}
      <div className="mt-4 grid gap-2">
        <button type="button" data-autofocus className={editorPrimary} onClick={onStay}>Keep editing</button>
        {unsaved && canDownload && (
          <button type="button" className={editorButton} aria-disabled={busy} onClick={() => !busy && onDownload()}>
            {busy ? "Preparing PDF…" : "Download PDF"}
          </button>
        )}
        <button type="button" className={editorButton} onClick={onLeave}>{unsaved ? "Discard changes and leave" : "Leave page"}</button>
      </div>
    </ModalDialog>
  );
}
