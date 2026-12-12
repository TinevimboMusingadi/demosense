"use client";

import { AlertTriangle, Megaphone, MessageSquareQuote, UserRound } from "lucide-react";
import Link from "next/link";
import { FeedView } from "@/components/posts";
import { AboutCard, AlertsCard, Rail, TrendingCard } from "@/components/rail";
import { Avatar } from "@/components/ui";
import { useMe } from "@/lib/hooks";

const QUICK = [
  { type: "CONDITION_REPORT", label: "Report a local condition", icon: AlertTriangle },
  { type: "IMPACT_STORY", label: "Share an impact story", icon: MessageSquareQuote },
  { type: "OPPOSITION", label: "Flag opposition activity", icon: Megaphone },
];

/** Composer bar at the top of the feed: click anywhere to start a post. */
function CreatePostBar() {
  const { data: me } = useMe();
  return (
    <div className="card flex items-center gap-2 p-2">
      {me ? (
        <Avatar name={me.name} color={me.avatar_color} size={38} />
      ) : (
        <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-surface-2 text-muted">
          <UserRound size={20} />
        </span>
      )}
      <Link
        href="/submit"
        className="flex h-[38px] min-w-0 flex-1 items-center rounded border border-line-strong bg-surface-2 px-3 text-sm text-muted hover:border-blue hover:bg-surface"
      >
        Create post
      </Link>
      {QUICK.map(({ type, label, icon: Icon }) => (
        <Link
          key={type}
          href={`/submit?type=${type}`}
          className="hidden h-[38px] w-[38px] shrink-0 items-center justify-center rounded text-muted hover:bg-surface-2 hover:text-text sm:flex"
          title={label}
          aria-label={label}
        >
          <Icon size={20} />
        </Link>
      ))}
    </div>
  );
}

export function HomeView() {
  return (
    <div className="flex gap-6">
      <div className="min-w-0 flex-1 space-y-3">
        <CreatePostBar />
        <FeedView />
      </div>
      <Rail>
        <AboutCard />
        <AlertsCard />
        <TrendingCard />
      </Rail>
    </div>
  );
}
