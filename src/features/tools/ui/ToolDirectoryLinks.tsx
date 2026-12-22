import type { ToolDefinition } from "../domain/tool";
import { isPublicReadyTool } from "../domain/publication";
import Link from "next/link";

export default function ToolDirectoryLinks({ tools }: { tools: readonly ToolDefinition[] }) {
  const sorted = tools.filter(isPublicReadyTool).sort((a, b) => a.title.localeCompare(b.title));

  return (
    <section id="all-tool-links" aria-labelledby="all-tool-links-heading" className="mx-auto w-full max-w-7xl px-4 pb-12 sm:px-6 lg:px-8">
      <div className="rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-surface-overlay)] p-5 sm:p-6">
        <h2 id="all-tool-links-heading" className="text-xl font-black text-[var(--color-text-primary)]">All tools A–Z</h2>
        <p className="mt-2 text-sm text-[var(--color-text-secondary)]">Browse every available tool by name.</p>
        <ul className="mt-5 grid gap-x-8 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
          {sorted.map((tool) => (
            <li key={tool.id}>
              <Link href={tool.href} prefetch={false} className="inline-block py-1.5 text-sm leading-6 text-[var(--color-primary-text-strong)] underline underline-offset-4 hover:no-underline">
                {tool.title}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
