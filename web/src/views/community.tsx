"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, HeartPulse, Plus, Users } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ShapeCluster } from "@/components/shapes";
import { FeedView } from "@/components/posts";
import { Rail, RailCard } from "@/components/rail";
import { CommunityIcon, ErrorBox, Skeleton } from "@/components/ui";
import { api, type ClubHealthRow, type CommunityDetail, type EventItem } from "@/lib/api";
import { useMe } from "@/lib/hooks";

const KIND_LABEL: Record<string, string> = {
  CLUB: "Democratic club",
  COUNTY: "County committee",
  STATE: "State party",
  CAUCUS: "Caucus",
  TOPIC: "Topic",
};

export function CommunityView() {
  const { slug } = useParams<{ slug: string }>();
  const { data: me } = useMe();
  const router = useRouter();
  const qc = useQueryClient();
  const c = useQuery({ queryKey: ["community", slug, !!me], queryFn: () => api<CommunityDetail>(`/communities/${slug}`) });
  const events = useQuery({
    queryKey: ["events", slug],
    queryFn: () => api<EventItem[]>("/events", { query: { community: slug, limit: 4 } }),
  });
  const health = useQuery({
    queryKey: ["club-health", slug],
    queryFn: () => api<ClubHealthRow[]>("/club-health", { query: { community: slug } }),
    enabled: !!me && c.data?.kind === "CLUB",
  });

  const toggleJoin = async () => {
    if (!me) return router.push("/login");
    await api(`/communities/${slug}/${c.data?.is_member ? "leave" : "join"}`, { method: "POST" });
    qc.invalidateQueries({ queryKey: ["community", slug] });
    qc.invalidateQueries({ queryKey: ["communities", "mine"] });
  };

  if (c.error) return <ErrorBox error={c.error} />;
  const d = c.data;
  const latest = health.data?.[0]?.latest;
  return (
    <div className="space-y-4">
      <div className="card overflow-hidden">
        <div className="dot-grid relative h-24 border-b-2 border-ink sm:h-28" style={{ background: d?.color ?? "var(--ds-blue)" }}>
          <ShapeCluster className="absolute right-4 bottom-2 h-20 w-32 opacity-95" />
        </div>
        <div className="flex flex-wrap items-end gap-3 px-4 pb-4 sm:px-6">
          <div className="-mt-8 rounded-2xl bg-surface p-1">
            {d ? <CommunityIcon name={d.name} color={d.color} size={64} /> : <Skeleton className="h-16 w-16" />}
          </div>
          <div className="min-w-0 flex-1 pt-2">
            {d ? (
              <>
                <h1 className="text-2xl font-bold tracking-tight">{d.name}</h1>
                <div className="text-sm text-muted">
                  d/{d.slug} · {KIND_LABEL[d.kind]}
                  {d.parent_slug && (
                    <>
                      {" "}· part of <Link href={`/d/${d.parent_slug}`} className="font-semibold text-blue hover:underline">d/{d.parent_slug}</Link>
                    </>
                  )}
                </div>
              </>
            ) : (
              <Skeleton className="h-8 w-64" />
            )}
          </div>
          <div className="flex gap-2">
            <Link href={`/submit?community=${slug}`} className="btn btn-red btn-sm">
              <Plus size={14} strokeWidth={3} /> Post
            </Link>
            <button className={d?.is_member ? "btn btn-sm" : "btn btn-primary btn-sm"} onClick={toggleJoin}>
              {d?.is_member ? "Joined" : "Join"}
            </button>
          </div>
        </div>
      </div>

      <div className="flex gap-6">
        <div className="min-w-0 flex-1">
          {d && d.kind !== "CLUB" && (
            <p className="mb-3 text-sm text-muted">Showing posts from {d.name} and every club and committee beneath it.</p>
          )}
          <FeedView base={{ community: slug }} />
        </div>
        <Rail>
          {d && (
            <RailCard title={`About ${KIND_LABEL[d.kind].toLowerCase()}`} accent={d.color}>
              <p className="text-sm">{d.description}</p>
              <div className="mt-3 grid grid-cols-2 gap-2 text-center">
                <div className="rounded-xl bg-surface-2 p-2">
                  <div className="font-mono text-xl font-bold">{d.member_count}</div>
                  <div className="text-xs text-muted">members</div>
                </div>
                <div className="rounded-xl bg-surface-2 p-2">
                  <div className="font-mono text-xl font-bold">{d.post_count}</div>
                  <div className="text-xs text-muted">posts</div>
                </div>
              </div>
              {d.children.length > 0 && (
                <div className="mt-4">
                  <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold tracking-wider text-muted uppercase">
                    <Users size={12} /> {d.kind === "STATE" ? "Counties & caucuses" : "Clubs"}
                  </div>
                  {d.children.map((ch) => (
                    <Link key={ch.slug} href={`/d/${ch.slug}`} className="flex items-center gap-2 rounded-lg py-1 text-sm hover:text-blue">
                      <CommunityIcon name={ch.name} color={ch.color} size={20} /> {ch.name}
                    </Link>
                  ))}
                </div>
              )}
            </RailCard>
          )}
          {latest && (
            <RailCard title="Club health" icon={<HeartPulse size={16} />} accent="var(--navy-fill)">
              <dl className="grid grid-cols-2 gap-2 text-sm">
                {[
                  ["Members", latest.membership],
                  ["Attendance", latest.attendance],
                  ["Officers", `${latest.officers_filled}/${latest.officers_total}`],
                  ["Vol. hours", latest.volunteer_hours],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-xl bg-surface-2 p-2">
                    <dt className="text-xs text-muted">{k}</dt>
                    <dd className="font-mono font-bold">{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-2 text-xs text-muted">
                {new Date(latest.month).toLocaleDateString(undefined, { month: "long", year: "numeric" })} report
              </div>
              {d?.can_manage && (
                <Link href={`/submit?community=${slug}&type=CLUB_HEALTH`} className="btn btn-sm mt-3 w-full">
                  File this month&apos;s report
                </Link>
              )}
            </RailCard>
          )}
          {events.data && events.data.length > 0 && (
            <RailCard title="Upcoming" icon={<CalendarDays size={16} />} accent="var(--ds-sky)">
              <ul className="space-y-2.5">
                {events.data.map((e) => (
                  <li key={e.id} className="text-sm">
                    <div className="font-semibold">{e.title.split(" — ")[0]}</div>
                    <div className="text-xs text-muted">
                      {new Date(e.starts_at).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} · {e.location}
                    </div>
                  </li>
                ))}
              </ul>
              <Link href={`/calendar?community=${slug}`} className="mt-3 inline-block text-xs font-semibold text-blue hover:underline">
                Full calendar →
              </Link>
            </RailCard>
          )}
        </Rail>
      </div>
    </div>
  );
}
