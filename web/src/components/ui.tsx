"use client";

import clsx from "clsx";
import Link from "next/link";
import type { ReactNode } from "react";
import { POST_TYPES, SEVERITY, TAG_COLORS, type PostTypeKey } from "@/lib/constants";
import { initials } from "@/lib/format";
import { ShapeCluster } from "./shapes";

export function Avatar({ name, color, size = 32 }: { name: string; color: string; size?: number }) {
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full border-2 border-ink font-bold text-white"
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
      className="inline-flex shrink-0 items-center justify-center rounded-[10px] border-2 border-ink font-bold text-white"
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
  return <div className={clsx("animate-pulse rounded-xl bg-surface-2", className)} />;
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
      <ShapeCluster className="h-20 w-32" />
      <h3 className="text-lg font-bold">{title}</h3>
      {children && <div className="max-w-md text-sm text-muted">{children}</div>}
    </div>
  );
}

export function ErrorBox({ error }: { error: unknown }) {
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
    <div className="card dot-grid relative mb-5 overflow-hidden p-5 sm:p-6">
      <div className="absolute inset-y-0 left-0 w-2" style={{ background: color }} />
      <ShapeCluster className="pointer-events-none absolute -right-4 -bottom-3 hidden h-28 w-44 opacity-90 sm:block" />
      <div className="relative max-w-3xl pl-2 sm:pr-44">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1.5 text-muted">{subtitle}</p>}
        {children && <div className="mt-4 flex flex-wrap gap-2">{children}</div>}
      </div>
    </div>
  );
}
