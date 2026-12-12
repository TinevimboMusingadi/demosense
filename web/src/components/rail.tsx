"use client";

import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Sparkles, TrendingUp } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { api, type Alert, type Summary } from "@/lib/api";
import { timeAgo } from "@/lib/format";
import { useMe } from "@/lib/hooks";
import { Logo } from "./shapes";

/** Sidebar card: a small uppercase title row above the content, like a forum's community widgets. */
export function RailCard({ title, icon, children, accent = "var(--ds-blue)" }: {
  title: string; icon?: ReactNode; children: ReactNode; accent?: string;
}) {
  return (
    <section className="card overflow-hidden">
      <div className="flex items-center gap-2 px-3 pt-3 pb-2 text-xs font-bold tracking-wide text-muted uppercase">
        {icon && <span style={{ color: accent }}>{icon}</span>} {title}
      </div>
      <div className="px-3 pb-3">{children}</div>
    </section>
  );
}

export function AboutCard() {
  const { data: me } = useMe();
  return (
    <section className="card overflow-hidden">
      <div className="h-9 bg-blue" />
      <div className="px-3 pb-3">
        <div className="-mt-4 flex items-end gap-2">
          <span className="rounded-full bg-surface p-0.5"><Logo withWord={false} /></span>
          <h2 className="pb-0.5 text-base font-bold">Home</h2>
        </div>
        <p className="mt-2 text-sm">
          Your front page for what clubs and members are reporting. Everything rolls up by county and issue so
          leadership knows what&apos;s happening by the next morning.
        </p>
        <div className="mt-3 grid gap-2">
          <Link href="/submit" className="btn btn-primary w-full">Create post</Link>
          {!me && <Link href="/register" className="btn w-full">Join DemoSense</Link>}
        </div>
      </div>
    </section>
  );
}

export function AlertsCard({ county }: { county?: string }) {
  const { data: me } = useMe();
  const alerts = useQuery({
    queryKey: ["alerts", county ?? "CA"],
    queryFn: () => api<Alert[]>("/dashboard/alerts", { query: { county, limit: 5 } }),
    enabled: !!me,
  });
  if (!me || !alerts.data?.length) return null;
  return (
    <RailCard title="Needs attention" icon={<AlertTriangle size={16} />} accent="var(--flag-red)">
      <ul className="space-y-3">
        {alerts.data.slice(0, 5).map((a) => (
          <li key={a.id} className="text-sm">
            <Link href={a.post_id ? `/post/${a.post_id}` : "/dashboard"} className="font-semibold hover:text-blue">
              {a.title}
            </Link>
            <div className="text-xs text-muted">
              {a.county?.name ? `${a.county.name} Co. · ` : ""}
              {timeAgo(a.created_at)}
            </div>
          </li>
        ))}
      </ul>
    </RailCard>
  );
}

export function TrendingCard({ scope = "state:CA" }: { scope?: string }) {
  const { data: me } = useMe();
  const s = useQuery({
    queryKey: ["summary-latest", scope],
    queryFn: () => api<Summary | null>("/summaries/latest", { query: { scope } }),
    enabled: !!me,
  });
  const keywords = (s.data?.keywords as { term: string; docs: number }[] | undefined) ?? [];
  if (!me || !keywords.length) return null;
  return (
    <RailCard title="What people are saying" icon={<TrendingUp size={16} />} accent="var(--navy-fill)">
      <div className="flex flex-wrap gap-1.5">
        {keywords.slice(0, 14).map((k) => (
          <Link
            key={k.term}
            href={`/search?q=${encodeURIComponent(k.term)}`}
            className="rounded-full border border-line-strong bg-surface px-2.5 py-0.5 text-xs font-semibold hover:bg-pale"
          >
            {k.term} <span className="font-mono text-muted">{k.docs}</span>
          </Link>
        ))}
      </div>
      <Link href="/dashboard" className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-blue hover:underline">
        <Sparkles size={12} /> Read the morning brief
      </Link>
    </RailCard>
  );
}

export function Rail({ children }: { children?: ReactNode }) {
  return <aside className="hidden w-80 shrink-0 space-y-4 xl:block">{children}</aside>;
}
