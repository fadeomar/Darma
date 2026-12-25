/** Shows text between backticks as inline code. Everything else stays plain text. */
export function RichText({ text }: { text: string }) {
  return text.split("`").map((part, index) => index % 2 ? <code key={index} className="rounded bg-[var(--color-surface-subtle)] px-1 font-mono text-[0.92em] text-[var(--color-text-primary)] [overflow-wrap:anywhere]">{part}</code> : part);
}
