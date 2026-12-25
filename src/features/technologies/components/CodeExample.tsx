import { CheckCircle2, Info } from "lucide-react";
import { Card, CopyButton } from "@/components/ui";
import { RichText } from "./RichText";
import type { TechnologyExample } from "../schema";
import { highlightCode, type CodeToken } from "./highlightCode";

const TOKEN_CLASS: Record<CodeToken["type"], string> = {
  plain: "",
  comment: "italic text-[var(--color-text-secondary)]",
  string: "text-[var(--color-success-text)]",
  keyword: "font-semibold text-[var(--color-primary-text-strong)]",
  number: "text-[var(--color-warning-text)]",
};
const LANGUAGE_LABEL: Record<TechnologyExample["language"], string> = {
  typescript: "TypeScript", javascript: "JavaScript", tsx: "TSX", python: "Python", sql: "SQL", bash: "Terminal", yaml: "YAML",
  dockerfile: "Dockerfile", json: "JSON", graphql: "GraphQL", http: "HTTP", html: "HTML",
};

export function CodeExample({ example }: { example: TechnologyExample }) {
  const ran = example.check.status === "ran";
  const StatusIcon = ran ? CheckCircle2 : Info;
  return (
    <Card padding="lg" className="min-w-0">
      <h3 className="text-xl font-black text-[var(--color-text-primary)]">{example.title}</h3>
      <p className="mt-2 max-w-3xl text-sm leading-7 text-[var(--color-text-secondary)]"><RichText text={example.explanation} /></p>
      <div className="mt-5 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border-default)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-subtle)] px-4 py-2">
          <span className="font-mono text-xs font-bold text-[var(--color-text-secondary)]">{LANGUAGE_LABEL[example.language]}</span>
          <CopyButton text={example.code} size="sm" variant="secondary" aria-label={`Copy code: ${example.title}`}>Copy</CopyButton>
        </div>
        {/* Focusable so that keyboard users can scroll long lines. */}
        <pre tabIndex={0} role="region" aria-label={`Code: ${example.title}`} className="overflow-x-auto bg-[var(--color-surface-base)] p-4 text-sm leading-6 text-[var(--color-text-primary)] focus-visible:shadow-[var(--focus-ring)] focus-visible:outline-none">
          <code>{highlightCode(example.code, example.language).map((token, index) => token.type === "plain" ? token.text : <span key={index} className={TOKEN_CLASS[token.type]}>{token.text}</span>)}</code>
        </pre>
      </div>
      <p className="mt-4 flex items-start gap-2 text-sm leading-6 text-[var(--color-text-secondary)]">
        <StatusIcon className={`mt-1 h-4 w-4 shrink-0 ${ran ? "text-[var(--color-success-text)]" : "text-[var(--color-warning-text)]"}`} aria-hidden />
        <span><strong className="text-[var(--color-text-primary)]">{ran ? "We ran this." : "We have not run this."}</strong> <RichText text={example.check.note} /></span>
      </p>
    </Card>
  );
}
