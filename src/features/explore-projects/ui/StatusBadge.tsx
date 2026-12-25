import { Badge } from "@/components/ui";
import type { CatalogEntryStatus } from "../domain/types";

const STATUS: Record<CatalogEntryStatus, { label: string; variant: "success" | "warning" | "outline" | "info" }> = {
  published: { label: "Published", variant: "success" },
  draft: { label: "Draft", variant: "warning" },
  archived: { label: "Archived", variant: "outline" },
  pending: { label: "Awaiting review", variant: "info" },
};

export function StatusBadge({ status }: { status: CatalogEntryStatus }) {
  return <Badge variant={STATUS[status].variant}>{STATUS[status].label}</Badge>;
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
}
