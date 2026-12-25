import { ModalDialog } from "@/components/ui/ModalDialog";
import { editorButton, editorPrimary } from "./editorStyles";

export function LeaveDialog({
  unsaved, canDownload, busy, note, error, onStay, onDownload, onLeave,
}: {
  unsaved: boolean;
  canDownload: boolean;
  busy: boolean;
  /** What happens to work that is not on the page yet. */
  note?: string;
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
          : "We cannot check that your browser saved the file. Look in your downloads before you leave."}
      </p>
      {unsaved && note && <p className="mt-2 text-sm text-[var(--color-text-secondary)]">{note}</p>}
      {error && <p role="alert" className="mt-2 text-sm font-semibold">{error}</p>}
      <div className="mt-4 grid gap-2">
        <button type="button" data-autofocus className={editorPrimary} onClick={onStay}>Keep editing</button>
        {canDownload && (
          // Stays in place afterwards, so a double click cannot land on the leave button.
          <button type="button" className={editorButton} aria-disabled={busy} onClick={(event) => { if (!busy && event.detail < 2) onDownload(); }}>
            {busy ? "Preparing PDF…" : unsaved ? "Download all pages" : "Download again"}
          </button>
        )}
        <button type="button" className={editorButton} onClick={onLeave}>{unsaved ? "Discard changes and leave" : "Leave page"}</button>
      </div>
    </ModalDialog>
  );
}
