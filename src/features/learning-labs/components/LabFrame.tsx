import type { ReactNode } from "react";
import { Badge, Card } from "@/components/ui";
import { RichText } from "@/features/technologies/components/RichText";

export function LabFrame({ kind, title, intro, limit, children }: { kind: string; title: string; intro: string; limit: string; children: ReactNode }) {
  return (
    <Card padding="lg" className="min-w-0 border-[var(--color-primary-border)]">
      <Badge variant="soft">{kind}</Badge>
      <h3 className="mt-3 text-xl font-black text-[var(--color-text-primary)]">{title}</h3>
      <p className="mt-2 text-sm leading-7 text-[var(--color-text-secondary)]"><RichText text={intro} /></p>
      <div className="mt-5">{children}</div>
      <p className="mt-5 border-t border-[var(--color-border-subtle)] pt-4 text-sm leading-6 text-[var(--color-text-secondary)]"><strong className="text-[var(--color-text-primary)]">What this does not show:</strong> <RichText text={limit} /></p>
    </Card>
  );
}
