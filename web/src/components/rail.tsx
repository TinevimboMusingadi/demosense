"use client";

import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Sparkles, TrendingUp } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { api, type Alert, type Summary } from "@/lib/api";
import { timeAgo } from "@/lib/format";
import { useMe } from "@/lib/hooks";
import { StarRow } from "./shapes";

export function RailCard({ title, icon, children, accent = "var(--ds-blue)" }: {
  title: string; icon?: ReactNode; children: ReactNode; accent?: string;
}) {
  return (
    <section className="card overflow-hidden">
      <div className="flex items-center gap-2 border-b-2 border-ink px-4 py-2.5 font-bold" style={{ background: accent, color: "#fff" }}>
        {icon} {title}
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}

export function AboutCard() {
  const { data: me } = useMe();
  return (
    <section className="card dot-grid overflow-hidden p-4">
      <StarRow className="mb-2 h-7 w-20" />
      <h2 className="text-lg font-bold">Every voice, rolled up.</h2>
      <p className="mt-1 text-sm text-muted">
        Clubs and members file structured reports, stories and surveys. DemoSense rolls them up by county and issue so
        leadership knows what&apos;s happening by the next morning — no inbox required.
      </p>
      {!me && (
        <div className="mt-3 flex gap-2">
          <Link href="/register" className="btn btn-primary btn-sm">
            Join DemoSense
          </Link>
          <Link href="/login" className="btn btn-sm">
            Sign in
          </Link>
        </div>
      )}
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
            className="rounded-full border-[1.5px] border-ink bg-surface px-2.5 py-0.5 text-xs font-semibold hover:bg-pale"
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
