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
import { EmptyState, PageHeader, PostSkeleton } from "@/components/ui";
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

