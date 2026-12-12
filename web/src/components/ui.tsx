"use client";

import clsx from "clsx";
import Link from "next/link";
import { CloudOff, Inbox } from "lucide-react";
import { ApiError } from "@/lib/api";
import type { ReactNode } from "react";
import { POST_TYPES, SEVERITY, TAG_COLORS, type PostTypeKey } from "@/lib/constants";
import { initials } from "@/lib/format";

export function Avatar({ name, color, size = 32 }: { name: string; color: string; size?: number }) {
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white"
      style={{ width: size, height: size, background: color, fontSize: size * 0.38 }}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}

export function CommunityIcon({ name, color, size = 28 }: { name: string; color: string; size?: number }) {
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white"
      style={{ width: size, height: size, background: color, fontSize: size * 0.42 }}
      aria-hidden="true"
    >
      {name.replace(/^(The|County of)\s+/i, "")[0]}
    </span>
  );
}

export function TypeBadge({ type, size = "sm" }: { type: string; size?: "sm" | "md" }) {
  const t = POST_TYPES[type as PostTypeKey];
  if (!t) return null;
  const Icon = t.icon;
  return (
    <span className={clsx("chip", size === "md" && "text-sm")} style={{ background: t.bg, color: t.fg }}>
      <Icon size={size === "md" ? 14 : 12} strokeWidth={2.5} />
      {t.short}
    </span>
  );
}

export function SeverityBadge({ severity }: { severity?: string }) {
  if (!severity || !SEVERITY[severity]) return null;
  const s = SEVERITY[severity];
  return (
    <span className="chip" style={{ background: s.bg, color: s.fg }}>
      {s.label}
    </span>
  );
}

export function TagChip({ tag, href }: { tag: string; href?: string }) {
  const inner = (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-2 py-0.5 text-xs font-medium text-text">
      <span className="h-2 w-2 rounded-full" style={{ background: TAG_COLORS[tag] ?? "var(--series-other)" }} />
      {tag}
    </span>
  );
  return href ? <Link href={href}>{inner}</Link> : inner;
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={clsx("animate-pulse rounded-md bg-surface-2", className)} />;
}

export function PostSkeleton() {
  return (
    <div className="card-flat space-y-3 p-4">
      <Skeleton className="h-4 w-1/3" />
      <Skeleton className="h-6 w-4/5" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-2/3" />
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="card-flat flex flex-col items-center gap-3 p-8 text-center">
      <Inbox size={36} className="text-muted" aria-hidden="true" />
      <h3 className="text-base font-bold">{title}</h3>
      {children && <div className="max-w-md text-sm text-muted">{children}</div>}
    </div>
  );
}

/** True when the API could not be reached at all (down, waking up, or misconfigured), not a normal error reply. */
export function isServerUnavailable(error: unknown): boolean {
  return (error instanceof ApiError && error.status >= 500) || error instanceof TypeError;
}

export function ErrorBox({ error }: { error: unknown }) {
  if (isServerUnavailable(error)) {
    return (
      <div className="card flex flex-col items-center gap-2 p-6 text-center" role="alert">
        <CloudOff size={32} className="text-muted" aria-hidden="true" />
        <h3 className="text-base font-bold">Can&apos;t reach the DemoSense server</h3>
        <p className="max-w-md text-sm text-muted">
          If the site hasn&apos;t been used for a while it may be waking up, which can take up to a minute.
        </p>
        <button className="btn btn-primary btn-sm mt-1" onClick={() => location.reload()}>
          Try again
        </button>
      </div>
    );
  }
  return (
    <div className="card-flat border-flag p-4 text-sm" role="alert" style={{ background: "var(--t-red)" }}>
      {error instanceof Error ? error.message : "Something went wrong."}
    </div>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <h2 className="text-lg font-bold tracking-tight">{children}</h2>
      {action}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  color = "var(--ds-blue)",
  children,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  color?: string;
  children?: ReactNode;
}) {
  return (
    <div className="card mb-4 overflow-hidden">
      <div className="h-2" style={{ background: color }} />
      <div className="px-4 py-3 sm:px-5 sm:py-4">
        <h1 className="text-xl font-bold">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
        {children && <div className="mt-3 flex flex-wrap items-center gap-2">{children}</div>}
      </div>
    </div>
  );
}
