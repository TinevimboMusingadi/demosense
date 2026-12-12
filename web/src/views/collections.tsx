"use client";

/* Purpose-built views over the feed: opposition archive, how-to library, and search. */

import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { BookOpen, Search } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { HBar } from "@/components/charts";
import { FeedView, PostCard } from "@/components/posts";
import { Rail, RailCard } from "@/components/rail";
import { EmptyState, ErrorBox, PageHeader, PostSkeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { prettyEnum } from "@/lib/format";
import { useFeed, useMe } from "@/lib/hooks";

const MEDIA = ["mail", "tv", "digital", "radio", "text", "in_person", "signage", "other"];

export function OppositionView() {
  const sp = useSearchParams();
  const router = useRouter();
  const { data: me } = useMe();
  const medium = sp.get("medium") ?? undefined;
  const [audience, setAudience] = useState(sp.get("audience") ?? "");
  const breakdown = useQuery({
    queryKey: ["breakdown", "opp"],
    queryFn: () => api<{ by_medium: Record<string, number> }>("/dashboard/breakdown", { query: { state: "CA", days: 90 } }),
    enabled: !!me,
  });
  const set = (k: string, v?: string) => {
    const next = new URLSearchParams(sp.toString());
    if (v) next.set(k, v);
    else next.delete(k);
    router.replace(`?${next.toString()}`, { scroll: false });
  };
  return (
    <div className="flex gap-6">
      <div className="min-w-0 flex-1">
        <PageHeader title="Opposition watch" color="var(--t-purple)"
          subtitle="Attack mail, misleading ads, voter suppression and campaign conduct — tagged and searchable by type, place and target audience.">
          <Link href="/submit?type=OPPOSITION" className="btn btn-sm btn-red">Report a sighting</Link>
        </PageHeader>
        <div className="mb-3 flex flex-wrap gap-2">
          <button className={clsx("chip !px-3 !py-1 !text-sm", !medium ? "bg-ink text-surface" : "bg-surface")} onClick={() => set("medium")}>All</button>
          {MEDIA.map((m) => (
            <button key={m} className={clsx("chip !px-3 !py-1 !text-sm", medium === m ? "bg-ink text-surface" : "bg-surface")} onClick={() => set("medium", m)}>
              {prettyEnum(m)}
            </button>
          ))}
        </div>
        <form className="mb-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); set("audience", audience || undefined); }}>
          <input className="input !rounded-full !py-1.5" placeholder="Target audience, e.g. seniors" value={audience} onChange={(e) => setAudience(e.target.value)} aria-label="Target audience" />
          <button className="btn btn-sm">Filter</button>
        </form>
        <FeedView base={{ type: "OPPOSITION", medium, audience: sp.get("audience") ?? undefined }} showTypeFilter={false} />
      </div>
      <Rail>
        {breakdown.data && (
          <RailCard title="Last 90 days by medium" accent="var(--ds-sky)">
            <HBar data={Object.entries(breakdown.data.by_medium).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: prettyEnum(k), value: v }))} color="var(--series-7)" />
          </RailCard>
        )}
      </Rail>
    </div>
  );
}

const CATS = ["canvassing", "gotv", "fundraising", "meetings", "resolutions", "digital", "volunteers", "other"];
const CAT_COLORS = ["var(--t-sky)", "var(--t-sky)", "var(--t-blue)", "var(--t-red)", "var(--t-purple)", "var(--t-sky)", "var(--t-sky)", "var(--surface-2)"];

export function LibraryView() {
  const [cat, setCat] = useState<string | undefined>();
  const feed = useFeed({ type: "HOWTO", sort: "top", t: "all", category: cat, limit: 50 });
  const items = feed.data?.pages.flatMap((p) => p.items) ?? [];
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="How-to library" color="var(--flag-red)"
        subtitle="Canvassing scripts, GOTV checklists, meeting playbooks — written and ranked by members, so no club reinvents the wheel.">
        <Link href="/submit?type=HOWTO" className="btn btn-sm btn-red">Add a guide</Link>
      </PageHeader>
      <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {CATS.map((c, i) => (
          <button key={c} onClick={() => setCat(cat === c ? undefined : c)} aria-pressed={cat === c}
            className={clsx("flex items-center gap-2 rounded-lg border px-3 py-2.5 text-left text-sm font-semibold", cat === c ? "border-blue" : "border-line hover:border-line-hover")}
            style={{ background: CAT_COLORS[i] }}>
            <BookOpen size={16} /> {c === "gotv" ? "GOTV" : prettyEnum(c)}
          </button>
        ))}
      </div>
      <div className="space-y-3">
        {feed.isLoading && <PostSkeleton />}
        {feed.error && <ErrorBox error={feed.error} />}
        {!feed.isLoading && !feed.error && items.length === 0 && <EmptyState title="No guides in this category yet">Know how it&apos;s done? Write the first one.</EmptyState>}
        {items.map((p) => <PostCard key={p.id} post={p} />)}
      </div>
    </div>
  );
}

export function SearchView() {
  const sp = useSearchParams();
  const router = useRouter();
  const q = sp.get("q") ?? "";
  const [text, setText] = useState(q);
  const feed = useFeed({ q: q || undefined, sort: "top", t: "all" });
  const items = feed.data?.pages.flatMap((p) => p.items) ?? [];
  const submit = (e: FormEvent) => {
    e.preventDefault();
    router.replace(`/search?q=${encodeURIComponent(text)}`);
  };
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <form onSubmit={submit} className="relative" role="search">
        <Search size={18} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
        <input className="input !rounded-full !py-3 !pl-11 text-lg" autoFocus placeholder="Search everything" value={text} onChange={(e) => setText(e.target.value)} aria-label="Search" />
      </form>
      {q && <p className="text-sm text-muted">Results for <b className="text-text">&ldquo;{q}&rdquo;</b></p>}
      {feed.isLoading && q && <PostSkeleton />}
      {q && feed.error && <ErrorBox error={feed.error} />}
      {q && !feed.isLoading && !feed.error && items.length === 0 && <EmptyState title="No matches">Try fewer or different words.</EmptyState>}
      {q && items.map((p) => <PostCard key={p.id} post={p} />)}
      {!q && <FeedView />}
    </div>
  );
}
