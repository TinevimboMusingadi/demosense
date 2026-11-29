"use client";

/* Calendar and help center. */

import { useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { MapPin, Plus, Video } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { EmptyState, ErrorBox, PageHeader, Skeleton } from "@/components/ui";
import { api, type EventItem, type Ticket } from "@/lib/api";
import { hasRole } from "@/lib/constants";
import { prettyEnum, timeAgo } from "@/lib/format";
import { useMe, useMyCommunities } from "@/lib/hooks";

const KIND_COLORS: Record<string, string> = {
  meeting: "var(--t-sky)",
  canvass: "var(--t-blue)",
  phonebank: "var(--t-sky)",
  fundraiser: "var(--t-red)",
  townhall: "var(--t-purple)",
  training: "var(--surface-2)",
};

const EVENT_KINDS = ["meeting", "canvass", "phonebank", "fundraiser", "townhall", "training"];

/** Officers and leaders add events; the API checks they manage the chosen community. */
function AddEventForm({ onDone }: { onDone: () => void }) {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const mine = useMyCommunities(!!me);
  const [f, setF] = useState({ community_slug: "", title: "", kind: "meeting", starts_at: "", location: "", is_virtual: false, description: "" });
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const community = f.community_slug || mine.data?.[0]?.slug || "";
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("/events", { method: "POST", json: { ...f, community_slug: community, starts_at: new Date(f.starts_at).toISOString() } });
      qc.invalidateQueries({ queryKey: ["events"] });
      onDone();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setF({ ...f, [k]: e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value });
  return (
    <form onSubmit={submit} className="card mb-5 space-y-3 p-5">
      <h2 className="font-bold">Add an event</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="ev-c">Community</label>
          <select id="ev-c" className="input" value={community} onChange={set("community_slug")} required>
            {mine.data?.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="ev-k">Type</label>
          <select id="ev-k" className="input" value={f.kind} onChange={set("kind")}>
            {EVENT_KINDS.map((k) => <option key={k} value={k}>{prettyEnum(k)}</option>)}
          </select>
        </div>
      </div>
      <div><label className="label" htmlFor="ev-t">Title</label><input id="ev-t" className="input" required minLength={3} value={f.title} onChange={set("title")} /></div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label className="label" htmlFor="ev-s">Starts</label><input id="ev-s" className="input" type="datetime-local" required value={f.starts_at} onChange={set("starts_at")} /></div>
        <div><label className="label" htmlFor="ev-l">Location</label><input id="ev-l" className="input" placeholder="Address or Zoom" value={f.location} onChange={set("location")} /></div>
      </div>
      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" className="h-5 w-5 accent-[var(--ds-blue)]" checked={f.is_virtual} onChange={set("is_virtual")} /> Online event
      </label>
      {error ? <ErrorBox error={error} /> : null}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-sm" onClick={onDone}>Cancel</button>
        <button className="btn btn-sm btn-primary" disabled={busy || !community}>{busy ? "Saving…" : "Add event"}</button>
      </div>
    </form>
  );
}

export function CalendarView() {
  const { data: me } = useMe();
  const [adding, setAdding] = useState(false);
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
        {me && !adding && (
          <button className="btn btn-sm btn-red" onClick={() => setAdding(true)}>
            <Plus size={14} strokeWidth={3} /> Add event
          </button>
        )}
      </PageHeader>
      {adding && <AddEventForm onDone={() => setAdding(false)} />}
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

export function HelpView() {
  const { data: me, isPending: isLoading } = useMe();
  const qc = useQueryClient();
  const staff = hasRole(me?.role, "STATE");
  const [all, setAll] = useState(false);
  const tickets = useQuery({ queryKey: ["tickets", all], queryFn: () => api<Ticket[]>("/help", { query: { all } }), enabled: !!me });
  const [form, setForm] = useState({ subject: "", body: "", category: "general" });
  const [error, setError] = useState<unknown>(null);
  const [sent, setSent] = useState(false);
  if (isLoading) return <Skeleton className="h-64" />;
  if (!me) return <EmptyState title="Sign in to contact the help center"><Link href="/login?next=/help" className="btn btn-primary mt-2">Sign in</Link></EmptyState>;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api("/help", { method: "POST", json: form });
      setForm({ subject: "", body: "", category: "general" });
      setSent(true);
      qc.invalidateQueries({ queryKey: ["tickets"] });
    } catch (err) {
      setError(err);
    }
  };
  const update = async (id: number, status: string) => {
    const resolution = status === "RESOLVED" ? prompt("Resolution note for the member:") ?? "" : undefined;
    await api(`/help/${id}`, { method: "PATCH", json: { status, resolution } });
    qc.invalidateQueries({ queryKey: ["tickets"] });
  };
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Help center" color="var(--flag-red)" subtitle="Questions, problems or ideas? Open a ticket — every issue is tracked to resolution." />
      <div className="grid gap-5 lg:grid-cols-[1fr_1.2fr]">
        <form onSubmit={submit} className="card h-fit space-y-3 p-5">
          <h2 className="font-bold">New request</h2>
          <div>
            <label className="label" htmlFor="h-cat">Category</label>
            <select id="h-cat" className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {["general", "account", "technical", "data", "abuse", "feature"].map((c) => <option key={c} value={c}>{prettyEnum(c)}</option>)}
            </select>
          </div>
          <div><label className="label" htmlFor="h-sub">Subject</label><input id="h-sub" className="input" required minLength={4} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></div>
          <div><label className="label" htmlFor="h-body">Details</label><textarea id="h-body" className="input min-h-28" required minLength={4} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} /></div>
          {error ? <ErrorBox error={error} /> : null}
          {sent && <p className="text-sm font-semibold text-good">Thanks — we&apos;ve got it.</p>}
          <button className="btn btn-primary w-full">Send</button>
        </form>
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-bold">{all ? "All tickets" : "Your tickets"}</h2>
            {staff && (
              <div className="seg">
                <button data-active={!all} onClick={() => setAll(false)}>Mine</button>
                <button data-active={all} onClick={() => setAll(true)}>All (staff)</button>
              </div>
            )}
          </div>
          {tickets.data?.length === 0 && <p className="text-sm text-muted">No tickets yet.</p>}
          <ul className="space-y-3">
            {tickets.data?.map((t) => (
              <li key={t.id} className="card-flat p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="chip" style={{ background: STATUS_COLORS[t.status], color: "#1e1e1e" }}>{prettyEnum(t.status)}</span>
                  <span className="text-xs text-muted">#{t.id} · {prettyEnum(t.category)} · {timeAgo(t.created_at)}{all ? ` · ${t.user.name}` : ""}</span>
                </div>
                <div className="mt-1.5 font-bold">{t.subject}</div>
                <p className="text-sm text-muted">{t.body}</p>
                {t.resolution && <p className="mt-2 rounded-xl bg-tblue px-3 py-2 text-sm"><b>Resolution:</b> {t.resolution}</p>}
                {staff && all && t.status !== "RESOLVED" && (
                  <div className="mt-2 flex gap-2">
                    {t.status === "OPEN" && <button className="btn btn-sm" onClick={() => update(t.id, "IN_PROGRESS")}>Start</button>}
                    <button className="btn btn-sm btn-primary" onClick={() => update(t.id, "RESOLVED")}>Resolve</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
