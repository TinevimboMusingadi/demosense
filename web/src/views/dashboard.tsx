"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Check, HeartPulse, MapPinned, RefreshCw, Sparkles, Trophy, TrendingUp } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import { CountyMap, HBar, KpiTile, Sparkline, TrendChart } from "@/components/charts";
import { CommunityIcon, PageHeader, ErrorBox, Skeleton, EmptyState } from "@/components/ui";
import { api, type Alert, type ClubHealthRow, type CountyStat, type Kpi, type Summary, type TrendPoint } from "@/lib/api";
import { hasRole, POST_TYPES, type PostTypeKey } from "@/lib/constants";
import { timeAgo } from "@/lib/format";
import { useMe } from "@/lib/hooks";

const ACCENTS = ["var(--ds-blue)", "var(--flag-red)", "var(--navy-fill)", "var(--ds-sky)", "var(--ds-blue)", "var(--flag-red)", "var(--navy-fill)", "var(--ds-sky)"];
const PERIODS = [7, 30, 90];

function Panel({ title, icon, children, action, className = "" }: {
  title: string; icon?: React.ReactNode; children: React.ReactNode; action?: React.ReactNode; className?: string;
}) {
  return (
    <section className={`card p-4 sm:p-5 ${className}`}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-bold">{icon} {title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

const STATUS_STYLE: Record<string, { label: string; bg: string; fg: string }> = {
  at_risk: { label: "At risk", bg: "var(--flag-red)", fg: "#fff" },
  watch: { label: "Watch", bg: "var(--t-warn)", fg: "var(--f-warn)" },
  no_report: { label: "No report", bg: "var(--surface-2)", fg: "var(--muted)" },
  healthy: { label: "Healthy", bg: "var(--t-blue)", fg: "var(--ds-blue)" },
};

function MorningBrief({ scope, label }: { scope: string; label: string }) {
  const qc = useQueryClient();
  const latest = useQuery({ queryKey: ["summary-latest", scope], queryFn: () => api<Summary | null>("/summaries/latest", { query: { scope } }) });
  const [pending, setPending] = useState<number | null>(null);
  const [days, setDays] = useState(7);
  const poll = useQuery({
    queryKey: ["summary", pending],
    queryFn: () => api<Summary>(`/summaries/${pending}`),
    enabled: pending !== null,
    refetchInterval: (q) => (q.state.data?.status === "pending" ? 1500 : false),
  });
  useEffect(() => {
    if (poll.data && poll.data.status !== "pending") {
      qc.setQueryData(["summary-latest", scope], poll.data.status === "done" ? poll.data : latest.data);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- stop polling once the job finishes
      setPending(null);
    }
  }, [poll.data, qc, scope, latest.data]);
  const generate = async () => {
    const s = await api<Summary>("/summaries", { method: "POST", json: { scope, days } });
    setPending(s.id);
  };
  const s = latest.data;
  return (
    <Panel
      title={`Morning brief — ${label}`}
      icon={<Sparkles size={18} className="text-blue" />}
      action={
        <div className="flex items-center gap-2">
          <select className="input !w-auto !rounded-full !py-1 text-xs" value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Brief period">
            <option value={1}>Last 24h</option>
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
          </select>
          <button className="btn btn-sm btn-primary" onClick={generate} disabled={pending !== null}>
            <RefreshCw size={13} className={pending !== null ? "animate-spin" : ""} /> {pending !== null ? "Writing…" : "Generate"}
          </button>
        </div>
      }
    >
      {latest.isLoading ? (
        <div className="space-y-2"><Skeleton className="h-4" /><Skeleton className="h-4 w-5/6" /><Skeleton className="h-4 w-2/3" /></div>
      ) : s ? (
        <>
          <div className="mb-3 flex flex-wrap gap-2 text-xs text-muted">
            <span className="chip bg-pale !text-blue">{s.post_count} reports · last {s.days} day{s.days > 1 ? "s" : ""}</span>
            <span>{s.model === "statistics" ? "Statistical brief" : `Written by ${s.model}`} · {timeAgo(s.created_at)}</span>
          </div>
          <div className="prose-ds max-h-[420px] overflow-y-auto pr-2 text-sm leading-relaxed">
            <ReactMarkdown
              components={{
                // Turn "#123" references into links to the post.
                p: ({ children }) => <p>{linkify(children)}</p>,
                li: ({ children }) => <li>{linkify(children)}</li>,
              }}
            >
              {s.summary}
            </ReactMarkdown>
          </div>
          {Array.isArray(s.keywords) && s.keywords.length > 0 && (
            <div className="mt-3 border-t border-dashed border-line-strong pt-3">
              <div className="mb-1.5 text-xs font-bold tracking-wider text-muted uppercase">Keyword index</div>
              <div className="flex flex-wrap gap-1.5">
                {(s.keywords as { term: string; docs: number }[]).slice(0, 18).map((k) => (
                  <Link key={k.term} href={`/search?q=${encodeURIComponent(k.term)}`} className="rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-medium hover:bg-pale">
                    {k.term} <span className="font-mono text-muted">{k.docs}</span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </>
      ) : (
        <p className="text-sm text-muted">No brief yet. Generate one to summarise recent reports.</p>
      )}
    </Panel>
  );
}

function linkify(children: React.ReactNode): React.ReactNode {
  const walk = (node: React.ReactNode): React.ReactNode => {
    if (typeof node === "string") {
      const parts = node.split(/(#\d+)/g);
      return parts.map((p, i) =>
        /^#\d+$/.test(p) ? (
          <Link key={i} href={`/post/${p.slice(1)}`} className="font-mono font-semibold text-blue hover:underline">{p}</Link>
        ) : (
          p
        ),
      );
    }
    if (Array.isArray(node)) return node.map((n, i) => <span key={i}>{walk(n)}</span>);
    return node;
  };
  return walk(children);
}

function AlertsPanel({ county }: { county?: string }) {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const alerts = useQuery({ queryKey: ["alerts", county ?? "CA", "full"], queryFn: () => api<Alert[]>("/dashboard/alerts", { query: { county, limit: 20 } }) });
  const ack = async (id: number) => {
    await api(`/dashboard/alerts/${id}/ack`, { method: "POST" });
    qc.invalidateQueries({ queryKey: ["alerts"] });
  };
  const canAck = (a: Alert) => hasRole(me?.role, "STATE") || (me?.role === "COUNTY" && a.county?.fips === me?.county?.fips);
  return (
    <Panel title="Alerts" icon={<AlertTriangle size={18} className="text-bad" />}>
      {alerts.data?.length === 0 && <p className="text-sm text-muted">No open alerts. 🎉</p>}
      <ul className="space-y-2.5">
        {alerts.data?.map((a) => (
          <li key={a.id} className="flex gap-3 rounded-lg border border-line-strong p-3" style={{ background: a.severity === "CRITICAL" ? "var(--t-red)" : a.severity === "WARNING" ? "var(--t-warn)" : "var(--surface-2)" }}>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="chip bg-surface !text-[10px]">{a.severity}</span>
                <Link href={a.post_id ? `/post/${a.post_id}` : a.issue_tag ? `/?tag=${encodeURIComponent(a.issue_tag)}` : "#"} className="text-sm font-bold hover:underline">
                  {a.title}
                </Link>
              </div>
              <div className="mt-0.5 text-xs text-muted">{a.detail} {a.county ? `· ${a.county.name} Co.` : ""} · {timeAgo(a.created_at)}</div>
            </div>
            {canAck(a) && (
              <button className="btn btn-sm self-start" onClick={() => ack(a.id)} aria-label="Acknowledge alert">
                <Check size={14} />
              </button>
            )}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

type LeaderRow = { slug: string; name: string; color: string; posts: number; members: number };

function LeaderboardPanel({ days }: { days: number }) {
  const rows = useQuery({ queryKey: ["leaderboard", days], queryFn: () => api<LeaderRow[]>("/dashboard/leaderboard", { query: { days } }) });
  const max = Math.max(...(rows.data ?? []).map((r) => r.posts), 1);
  return (
    <Panel title={`Most active clubs (${days} days)`} icon={<Trophy size={18} className="text-blue" />}>
      {rows.isLoading && <Skeleton className="h-40" />}
      {rows.data?.length === 0 && <p className="text-sm text-muted">No club posts in this period.</p>}
      <ol className="space-y-2">
        {rows.data?.map((r, i) => (
          <li key={r.slug} className="grid grid-cols-[1.25rem_1fr_auto] items-center gap-2 text-sm">
            <span className="font-mono text-xs text-muted">{i + 1}</span>
            <div className="min-w-0">
              <Link href={`/d/${r.slug}`} className="flex items-center gap-2 font-semibold hover:text-blue">
                <CommunityIcon name={r.name} color={r.color} size={20} />
                <span className="truncate">{r.name}</span>
              </Link>
              <div className="mt-1 h-1.5 rounded-full bg-surface-2">
                <div className="h-full rounded-full" style={{ width: `${(r.posts / max) * 100}%`, background: "var(--series-1)" }} />
              </div>
            </div>
            <span className="text-right font-mono text-xs"><b>{r.posts}</b> posts</span>
          </li>
        ))}
      </ol>
    </Panel>
  );
}

function ClubHealthPanel({ community }: { community?: string }) {
  const rows = useQuery({ queryKey: ["club-health", community ?? "all"], queryFn: () => api<ClubHealthRow[]>("/club-health", { query: { community } }), retry: false });
  return (
    <Panel title="Club health" icon={<HeartPulse size={18} className="text-flag" />}>
      {(rows.error || rows.data?.length === 0) && <p className="text-sm text-muted">No clubs on DemoSense in this area yet.</p>}
      <div className="-mx-1 overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="text-left text-xs tracking-wide text-muted uppercase">
              <th className="px-1 pb-2 font-semibold">Club</th>
              <th className="px-1 pb-2 font-semibold">Status</th>
              <th className="px-1 pb-2 text-right font-semibold">Members</th>
              <th className="px-1 pb-2 font-semibold">6-mo trend</th>
              <th className="px-1 pb-2 text-right font-semibold">Attend.</th>
              <th className="px-1 pb-2 text-right font-semibold">Officers</th>
              <th className="px-1 pb-2 text-right font-semibold">Vol. hrs</th>
            </tr>
          </thead>
          <tbody>
            {rows.data?.map((r) => {
              const st = STATUS_STYLE[r.status];
              return (
                <tr key={r.community.slug} className="border-t border-line">
                  <td className="px-1 py-2">
                    <Link href={`/d/${r.community.slug}`} className="font-semibold hover:text-blue">{r.community.name}</Link>
                    <div className="text-xs text-muted">{r.community.county?.name} Co.</div>
                  </td>
                  <td className="px-1 py-2"><span className="chip" style={{ background: st.bg, color: st.fg }}>{st.label}</span></td>
                  <td className="px-1 py-2 text-right font-mono">
                    {r.latest?.membership ?? "—"}
                    {r.membership_change ? (
                      <span className="ml-1 text-xs" style={{ color: r.membership_change > 0 ? "var(--good)" : "var(--flag-red)" }}>
                        {r.membership_change > 0 ? "+" : ""}{r.membership_change}
                      </span>
                    ) : null}
                  </td>
                  <td className="px-1 py-2"><Sparkline values={r.history.map((h) => h.membership)} color={r.status === "at_risk" ? "var(--flag-red)" : "var(--series-1)"} /></td>
                  <td className="px-1 py-2 text-right font-mono">{r.latest?.attendance ?? "—"}</td>
                  <td className="px-1 py-2 text-right font-mono">{r.latest ? `${r.latest.officers_filled}/${r.latest.officers_total}` : "—"}</td>
                  <td className="px-1 py-2 text-right font-mono">{r.latest?.volunteer_hours ?? "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

export function DashboardView() {
  const { data: me, isPending: isLoading } = useMe();
  const sp = useSearchParams();
  const router = useRouter();
  const county = sp.get("county") ?? undefined;
  const days = Number(sp.get("days") ?? 30);
  const enabled = !!me;
  const q = { state: "CA", county, days };
  const kpis = useQuery({ queryKey: ["kpis", q], queryFn: () => api<Kpi[]>("/dashboard/kpis", { query: q }), enabled });
  const counties = useQuery({ queryKey: ["county-stats", days], queryFn: () => api<CountyStat[]>("/dashboard/counties", { query: { state: "CA", days } }), enabled });
  const trends = useQuery({ queryKey: ["trends", county], queryFn: () => api<TrendPoint[]>("/dashboard/trends", { query: { state: "CA", county, weeks: 12 } }), enabled });
  const breakdown = useQuery({
    queryKey: ["breakdown", q],
    queryFn: () => api<{ by_type: Record<string, number>; by_severity: Record<string, number>; by_medium: Record<string, number> }>("/dashboard/breakdown", { query: q }),
    enabled,
  });

  const set = (k: string, v?: string) => {
    const next = new URLSearchParams(sp.toString());
    if (v) next.set(k, v);
    else next.delete(k);
    router.replace(`?${next.toString()}`, { scroll: false });
  };

  if (isLoading) return <Skeleton className="h-64" />;
  if (!me)
    return (
      <EmptyState title="Sign in to see the dashboard">
        <Link href="/login?next=/dashboard" className="btn btn-primary mt-2">Sign in</Link>
      </EmptyState>
    );

  const countyName = counties.data?.find((c) => c.fips === county)?.name;
  const scopeLabel = countyName ? `${countyName} County` : "California";
  const countySlug = countyName ? `${countyName.toLowerCase().replace(/\s+/g, "-")}-county` : undefined;

  return (
    <div className="space-y-5">
      <PageHeader title={`State of the party: ${scopeLabel}`} subtitle="Every report filed by clubs and members, rolled up in real time. Click a county to drill down.">
        <div className="seg" role="tablist" aria-label="Period">
          {PERIODS.map((p) => (
            <button key={p} data-active={days === p} onClick={() => set("days", String(p))} role="tab" aria-selected={days === p}>
              {p} days
            </button>
          ))}
        </div>
        {county && <button className="btn btn-sm" onClick={() => set("county")}>← All of California</button>}
      </PageHeader>

      {kpis.error && <ErrorBox error={kpis.error} />}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
        {kpis.isLoading && Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-28" />)}
        {kpis.data?.slice(0, 8).map((k, i) => <KpiTile key={k.key} kpi={k} accent={ACCENTS[i]} />)}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.15fr_1fr]">
        <Panel title="Where reports are coming from" icon={<MapPinned size={18} className="text-blue" />}>
          {counties.data ? <CountyMap stats={counties.data} selected={county} onSelect={(f) => set("county", f)} /> : <Skeleton className="h-80" />}
        </Panel>
        <MorningBrief scope={county ? `county:${county}` : "state:CA"} label={scopeLabel} />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Panel title="Issue trends (weekly reports, top 5 issues)" icon={<TrendingUp size={18} className="text-blue" />}>
          {trends.data ? <TrendChart points={trends.data} /> : <Skeleton className="h-60" />}
        </Panel>
        <Panel title={`What's being filed (${days} days)`}>
          {breakdown.data ? (
            <HBar data={Object.entries(breakdown.data.by_type).sort((a, b) => b[1] - a[1])
              .map(([k, v]) => ({ label: POST_TYPES[k as PostTypeKey]?.label ?? k, value: v }))} />
          ) : <Skeleton className="h-60" />}
        </Panel>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_1.4fr]">
        <div className="space-y-5">
          <AlertsPanel county={county} />
          {!county && <LeaderboardPanel days={days} />}
        </div>
        <ClubHealthPanel community={countySlug} />
      </div>
    </div>
  );
}
