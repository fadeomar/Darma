"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { CircleCheck, ClipboardCheck, Compass, FilePen, LayoutDashboard, Library, Plus } from "lucide-react";

const NAV: Array<{ href: string; label: string; icon: ReactNode; nested?: boolean }> = [
  {
    href: "/admin",
    label: "Dashboard",
    icon: <LayoutDashboard className="h-4 w-4" />,
  },
  {
    href: "/admin/explore",
    label: "Explore Projects",
    icon: <Compass className="h-4 w-4" />,
  },
  {
    href: "/admin/explore/new",
    label: "Add Project",
    icon: <Plus className="h-4 w-4" />,
    nested: true,
  },
  {
    href: "/admin/explore?status=draft",
    label: "Drafts",
    icon: <FilePen className="h-4 w-4" />,
    nested: true,
  },
  {
    href: "/admin/explore?status=published",
    label: "Published Projects",
    icon: <CircleCheck className="h-4 w-4" />,
    nested: true,
  },
  {
    href: "/admin/elements",
    label: "Elements",
    icon: <Library className="h-4 w-4" />,
  },
  {
    href: "/admin/review",
    label: "Review Queue",
    icon: <ClipboardCheck className="h-4 w-4" />,
  },
];

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function adminTitle(pathname: string | null) {
  if (pathname === "/admin") return "Dashboard";
  if (pathname === "/admin/explore/new") return "Add project";
  if (pathname?.startsWith("/admin/explore")) return "Explore projects";
  if (pathname?.startsWith("/admin/elements")) return "Elements";
  if (pathname?.startsWith("/admin/review")) return "Review Queue";
  return "Admin";
}

/** The Explore entries share a path, so the status filter decides between them. */
function isActive(href: string, pathname: string | null, status: string | null) {
  const [path, query] = href.split("?");
  if (path === "/admin/explore") {
    const linked = query ? new URLSearchParams(query).get("status") : null;
    const current = status === "draft" || status === "published" ? status : null;
    if (pathname === path) return linked === current;
    return !query && Boolean(pathname?.startsWith("/admin/explore/")) && pathname !== "/admin/explore/new";
  }
  return pathname === path || (path !== "/admin" && Boolean(pathname?.startsWith(path)));
}

const linkButtonBase =
  "inline-flex min-h-[38px] items-center justify-center rounded-[var(--radius-sm)] px-3 text-sm font-semibold transition duration-[var(--duration-fast)]";

export default function AdminShell({
  children,
  logoutButton,
}: {
  children: ReactNode;
  logoutButton: ReactNode;
}) {
  const pathname = usePathname();
  const status = useSearchParams().get("status");

  return (
    <div className="min-h-screen bg-[var(--color-page-bg)] text-[var(--color-text-primary)]">
      <div className="mx-auto max-w-[1440px] px-4 py-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
          <aside className="flex flex-col rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-surface-overlay)] shadow-[var(--shadow-card)] lg:sticky lg:top-4 lg:h-[calc(100vh-2rem)]">
            <div className="min-w-0 flex-1 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-semibold tracking-tight text-[var(--color-text-primary)]">
                    Darma Admin
                  </div>
                  <div className="mt-1 text-xs leading-5 text-[var(--color-text-tertiary)]">
                    Dense controls for content review and moderation.
                  </div>
                </div>

                <span className="rounded-[var(--radius-full)] border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[var(--color-primary-text-strong)]">
                  Admin
                </span>
              </div>

              <nav className="mt-5 space-y-1" aria-label="Admin navigation">
                {NAV.map((item) => {
                  const active = isActive(item.href, pathname, status);

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        item.nested && "ml-5",
                        "flex min-h-[38px] items-center gap-2 rounded-[var(--radius-sm)] px-3 text-sm font-semibold transition duration-[var(--duration-fast)]",
                        active
                          ? "border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] text-[var(--color-primary-text-strong)]"
                          : "text-[var(--color-text-secondary)] hover:bg-[var(--color-control-hover)] hover:text-[var(--color-text-primary)]",
                      )}
                    >
                      {item.icon}
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </nav>

              <div className="mt-6 rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-subtle)] p-3">
                <div className="font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[var(--color-text-tertiary)]">
                  Review habits
                </div>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-5 text-[var(--color-text-secondary)]">
                  <li>Filter pending and deleted items before editing.</li>
                  <li>Preview submissions before approving.</li>
                  <li>Soft delete keeps recovery safe.</li>
                </ul>
              </div>
            </div>

            <div className="border-t border-[var(--color-border-default)] p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[var(--color-text-tertiary)]">
                    Session
                  </div>
                  <div className="mt-1 truncate text-sm font-semibold text-[var(--color-text-primary)]">
                    Signed in
                  </div>
                </div>
                <div className="shrink-0">{logoutButton}</div>
              </div>
            </div>
          </aside>

          <div className="min-w-0 rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-surface-raised)] p-4 shadow-[var(--shadow-card)] lg:p-6">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border-default)] pb-4">
              <div className="min-w-0">
                <div className="font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[var(--color-text-tertiary)]">
                  Admin
                </div>
                <div className="mt-1 truncate text-lg font-semibold tracking-tight text-[var(--color-text-primary)]">
                  {adminTitle(pathname)}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/admin/elements"
                  className={cn(
                    linkButtonBase,
                    "border border-[var(--color-border-default)] bg-[var(--color-surface-base)] text-[var(--color-text-primary)] hover:border-[var(--color-border-strong)] hover:bg-[var(--color-surface-subtle)]",
                  )}
                >
                  Elements
                </Link>
                <Link
                  href="/admin/review"
                  className={cn(
                    linkButtonBase,
                    "border border-transparent bg-[var(--color-primary)] text-[var(--color-primary-text)] hover:bg-[var(--color-primary-hover)]",
                  )}
                >
                  Review Queue
                </Link>
              </div>
            </div>

            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
