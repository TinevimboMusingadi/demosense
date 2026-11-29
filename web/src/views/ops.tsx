"use client";

/* Calendar and help center. */

import { useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { MapPin, Video } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { EmptyState, ErrorBox, PageHeader, Skeleton } from "@/components/ui";
import { api, type EventItem, type Ticket } from "@/lib/api";
import { hasRole } from "@/lib/constants";
import { prettyEnum, timeAgo } from "@/lib/format";
import { useMe } from "@/lib/hooks";

const KIND_COLORS: Record<string, string> = {
  meeting: "var(--t-sky)",
  canvass: "var(--t-blue)",
  phonebank: "var(--t-sky)",
  fundraiser: "var(--t-red)",
  townhall: "var(--t-purple)",
  training: "var(--surface-2)",
};

export function CalendarView() {
  const sp = useSearchParams();
  const community = sp.get("community") ?? undefined;
  const [kind, setKind] = useState<string | undefined>();
  const events = useQuery({ queryKey: ["events", community, kind, "cal"], queryFn: () => api<EventItem[]>("/events", { query: { community, kind } }) });
  const byDay = new Map<string, EventItem[]>();
  for (const e of events.data ?? []) {
    const d = new Date(e.starts_at).toDateString();
    byDay.set(d, [...(byDay.get(d) ?? []), e]);
  }
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Calendar" color="var(--ds-sky)" subtitle={community ? `Events for d/${community} and its clubs.` : "Every club, county and caucus event across California, next 60 days."}>
        {community && <Link href="/calendar" className="btn btn-sm">Show all</Link>}
      </PageHeader>
      <div className="mb-4 flex flex-wrap gap-2">
        {[undefined, ...Object.keys(KIND_COLORS)].map((k) => (
          <button key={k ?? "all"} onClick={() => setKind(k)} className={clsx("chip !px-3 !py-1 !text-sm", kind === k ? "bg-ink text-surface" : "bg-surface")}>
            {k ? prettyEnum(k) : "All"}
          </button>
        ))}
      </div>
      {events.isLoading && <Skeleton className="h-60" />}
      {events.error && <ErrorBox error={events.error} />}
      {events.data?.length === 0 && <EmptyState title="Nothing scheduled" />}
      <div className="space-y-5">
        {[...byDay.entries()].map(([day, list]) => {
          const d = new Date(day);
          return (
            <section key={day} className="flex gap-4">
              <div className="w-16 shrink-0 text-center">
                <div className="rounded-2xl border-2 border-ink bg-surface py-1.5 shadow-hard-sm">
                  <div className="text-xs font-bold text-flag uppercase">{d.toLocaleDateString(undefined, { month: "short" })}</div>
                  <div className="font-mono text-2xl font-bold">{d.getDate()}</div>
                  <div className="text-[10px] text-muted uppercase">{d.toLocaleDateString(undefined, { weekday: "short" })}</div>
                </div>
              </div>
              <div className="flex-1 space-y-2">
                {list.map((e) => (
                  <div key={e.id} className="card-flat p-3" style={{ background: KIND_COLORS[e.kind] }}>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="chip bg-surface">{prettyEnum(e.kind)}</span>
                      <span className="font-mono text-sm font-bold">{new Date(e.starts_at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}</span>
                    </div>
                    <div className="mt-1 font-bold">{e.title}</div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-muted">
                      <span className="inline-flex items-center gap-1">{e.is_virtual ? <Video size={12} /> : <MapPin size={12} />}{e.location}</span>
                      <Link href={`/d/${e.community.slug}`} className="font-semibold hover:underline">d/{e.community.slug}</Link>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

const STATUS_COLORS: Record<string, string> = { OPEN: "var(--ds-sky)", IN_PROGRESS: "var(--t-sky)", RESOLVED: "var(--t-blue)" };

