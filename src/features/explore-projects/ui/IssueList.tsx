import type { ReviewIssue } from "../domain/review";

/** Severity is written out, so it never depends on colour alone. */
export function IssueList({ issues }: { issues: ReviewIssue[] }) {
  if (issues.length === 0) return null;
  const sorted = [...issues].sort((a, b) => a.severity.localeCompare(b.severity));
  return (
    <ul className="space-y-2">
      {sorted.map((issue, index) => (
        <li
          key={index}
          className={
            issue.severity === "error"
              ? "break-words rounded-[var(--radius-sm)] border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] px-3 py-2 text-[var(--color-danger-text)]"
              : "break-words rounded-[var(--radius-sm)] border border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] px-3 py-2 text-[var(--color-warning-text)]"
          }
        >
          <strong>{issue.severity === "error" ? "Needs fixing: " : "Check: "}</strong>
          {issue.message}
        </li>
      ))}
    </ul>
  );
}
