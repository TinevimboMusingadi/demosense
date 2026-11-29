"use client";

import { useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { ArrowBigDown, ArrowBigUp, EyeOff, MapPin, MessageSquare, Share2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import type { Post } from "@/lib/api";
import { ISSUE_TAGS, POST_TYPES, type PostTypeKey } from "@/lib/constants";
import { compact, prettyEnum, timeAgo } from "@/lib/format";
import { useFeed, useMe, useVote, type FeedParams } from "@/lib/hooks";
import { CommunityIcon, EmptyState, ErrorBox, PostSkeleton, SeverityBadge, TagChip, TypeBadge } from "./ui";

export function VoteButtons({
  score,
  myVote,
  postId,
  commentId,
  vertical = true,
}: {
  score: number;
  myVote: number;
  postId?: number;
  commentId?: number;
  vertical?: boolean;
}) {
  const { data: me } = useMe();
  const vote = useVote();
  const router = useRouter();
  const [state, setState] = useState({ score, myVote });
  const cast = (value: -1 | 1) => {
    if (!me) return router.push("/login");
    const next = state.myVote === value ? 0 : value;
    const prev = state;
    setState({ score: state.score - state.myVote + next, myVote: next });
    vote.mutate(
      { post_id: postId, comment_id: commentId, value: next as -1 | 0 | 1 },
      { onSuccess: (r) => setState({ score: r.score, myVote: r.my_vote }), onError: () => setState(prev) },
    );
  };
  return (
    <div className={clsx("flex items-center", vertical ? "flex-col gap-0.5" : "gap-1")}>
      <button
        onClick={() => cast(1)}
        aria-label="Upvote"
        aria-pressed={state.myVote === 1}
        className={clsx(
          "rounded-lg p-0.5 transition-colors hover:bg-pale",
          state.myVote === 1 ? "text-blue" : "text-muted",
        )}
      >
        <ArrowBigUp size={vertical ? 26 : 22} strokeWidth={2} fill={state.myVote === 1 ? "currentColor" : "none"} />
      </button>
      <span
        className={clsx(
          "min-w-6 text-center font-mono text-sm font-bold",
          state.myVote === 1 && "text-blue",
          state.myVote === -1 && "text-bad",
        )}
      >
        {compact(state.score)}
      </span>
      <button
        onClick={() => cast(-1)}
        aria-label="Downvote"
        aria-pressed={state.myVote === -1}
        className={clsx(
          "rounded-lg p-0.5 transition-colors hover:bg-tred",
          state.myVote === -1 ? "text-bad" : "text-muted",
        )}
      >
        <ArrowBigDown size={vertical ? 26 : 22} strokeWidth={2} fill={state.myVote === -1 ? "currentColor" : "none"} />
      </button>
    </div>
  );
}

function StructuredLine({ post }: { post: Post }) {
  const s = post.structured as Record<string, unknown>;
  const bits: string[] = [];
  if (post.type === "CONDITION_REPORT") {
    if (s.affected_people) bits.push(`~${compact(Number(s.affected_people))} people affected`);
    if (s.trend) bits.push(`trend: ${s.trend}`);
  } else if (post.type === "OPPOSITION") {
    if (s.medium) bits.push(prettyEnum(String(s.medium)));
    if (s.target_audience) bits.push(`targets ${s.target_audience}`);
    if (s.sponsor) bits.push(`by ${s.sponsor}`);
  } else if (post.type === "IMPACT_STORY" && s.impacted_by) {
    bits.push(`impacted by ${prettyEnum(String(s.impacted_by))}`);
  } else if (post.type === "RFI" && s.requested_by) {
    bits.push(`from ${s.requested_by}`);
    if (s.due_date) bits.push(`due ${new Date(String(s.due_date)).toLocaleDateString()}`);
  } else if (post.type === "HOWTO" && s.category) {
    bits.push(prettyEnum(String(s.category)));
  } else if (post.type === "COMMUNITY_KNOWLEDGE" && s.town) {
    bits.push(`${s.town} · ${prettyEnum(String(s.topic))}`);
  } else if (post.type === "CLUB_HEALTH") {
    bits.push(`${s.membership} members · ${s.attendance} attending · ${s.volunteer_hours} volunteer hrs`);
  }
  if (!bits.length) return null;
  return <div className="text-xs font-medium text-muted">{bits.join(" · ")}</div>;
}

export function PostMeta({ post }: { post: Post }) {
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
      <Link href={`/d/${post.community.slug}`} className="flex items-center gap-1.5 font-bold text-text hover:underline">
        <CommunityIcon name={post.community.name} color={post.community.color} size={20} />
        d/{post.community.slug}
      </Link>
      <span aria-hidden>·</span>
      {post.author ? (
        <Link href={`/u/${post.author.id}`} className="hover:underline">
          {post.author.name}
        </Link>
      ) : (
        <span className="inline-flex items-center gap-1">
          <EyeOff size={12} /> Anonymous
        </span>
      )}
      <span aria-hidden>·</span>
      <time dateTime={post.created_at}>{timeAgo(post.created_at)}</time>
      {post.county && (
        <>
          <span aria-hidden>·</span>
          <span className="inline-flex items-center gap-0.5">
            <MapPin size={12} /> {post.county.name} Co.
          </span>
        </>
      )}
    </div>
  );
}

export function PostCard({ post }: { post: Post }) {
  const s = post.structured as Record<string, unknown>;
  const qc = useQueryClient();
  return (
    <article className="card card-hover flex gap-1 p-3 sm:gap-3 sm:p-4">
      <div className="pt-0.5">
        <VoteButtons score={post.score} myVote={post.my_vote} postId={post.id} />
      </div>
      <div className="min-w-0 flex-1 space-y-1.5">
        <PostMeta post={post} />
        <div className="flex flex-wrap items-center gap-1.5">
          <TypeBadge type={post.type} />
          {post.type === "CONDITION_REPORT" && <SeverityBadge severity={s.severity as string} />}
          {post.type === "OPPOSITION" && s.voter_suppression === true && (
            <span className="chip" style={{ background: "var(--flag-red)", color: "#fff" }}>
              Voter suppression
            </span>
          )}
          {post.status && (
            <span
              className="chip"
              style={{
                background: post.status === "OPEN" ? "var(--flag-red)" : "var(--t-blue)",
                color: post.status === "OPEN" ? "#fff" : "var(--ds-blue)",
              }}
            >
              {post.status === "OPEN" ? "Needs answers" : prettyEnum(post.status)}
            </span>
          )}
        </div>
        <Link
          href={post.type === "SURVEY" && post.survey_id ? `/surveys/${post.survey_id}` : `/post/${post.id}`}
          onClick={() => qc.setQueryData(["post", post.id], post)}
          className="block"
        >
          <h3 className="text-[1.08rem] leading-snug font-bold tracking-tight hover:text-blue">{post.title}</h3>
          {post.body && <p className="mt-1 line-clamp-2 text-sm text-muted">{post.body}</p>}
        </Link>
        <StructuredLine post={post} />
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {post.issue_tags.map((t) => (
            <TagChip key={t} tag={t} href={`/?tag=${encodeURIComponent(t)}`} />
          ))}
          <Link
            href={`/post/${post.id}`}
            className="ml-auto inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold text-muted hover:bg-surface-2"
          >
            <MessageSquare size={14} /> {post.comment_count}
            <span className="hidden sm:inline">{post.comment_count === 1 ? "comment" : "comments"}</span>
          </Link>
          <button
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold text-muted hover:bg-surface-2"
            onClick={() => navigator.clipboard?.writeText(`${location.origin}/post/${post.id}`)}
            aria-label="Copy link"
          >
            <Share2 size={14} />
          </button>
        </div>
      </div>
    </article>
  );
}

const SORTS = [
  { key: "hot", label: "Hot" },
  { key: "new", label: "New" },
  { key: "top", label: "Top" },
] as const;

/** Feed with Reddit-style sort + filter controls, all kept in the URL so views are shareable. */
export function FeedView({ base = {}, showTypeFilter = true }: { base?: FeedParams; showTypeFilter?: boolean }) {
  const sp = useSearchParams();
  const router = useRouter();
  const sort = sp.get("sort") ?? "hot";
  const type = sp.get("type") ?? undefined;
  const tag = sp.get("tag") ?? undefined;
  const params: FeedParams = { sort, t: sort === "top" ? "month" : undefined, type, tag, ...base };
  const feed = useFeed(params);

  const set = (k: string, v?: string) => {
    const next = new URLSearchParams(sp.toString());
    if (v) next.set(k, v);
    else next.delete(k);
    router.replace(`?${next.toString()}`, { scroll: false });
  };

  const items = feed.data?.pages.flatMap((p) => p.items) ?? [];
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="seg" role="tablist" aria-label="Sort">
          {SORTS.map((s) => (
            <button key={s.key} data-active={sort === s.key} onClick={() => set("sort", s.key)} role="tab" aria-selected={sort === s.key}>
              {s.label}
            </button>
          ))}
        </div>
        {showTypeFilter && (
          <select
            className="input !w-auto !rounded-full !py-1.5 text-sm"
            value={type ?? ""}
            onChange={(e) => set("type", e.target.value || undefined)}
            aria-label="Filter by type"
          >
            <option value="">All post types</option>
            {(Object.keys(POST_TYPES) as PostTypeKey[]).map((k) => (
              <option key={k} value={k}>
                {POST_TYPES[k].label}
              </option>
            ))}
          </select>
        )}
        <select
          className="input !w-auto !rounded-full !py-1.5 text-sm"
          value={tag ?? ""}
          onChange={(e) => set("tag", e.target.value || undefined)}
          aria-label="Filter by issue"
        >
          <option value="">All issues</option>
          {ISSUE_TAGS.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        {(type || tag) && (
          <button className="btn btn-ghost btn-sm" onClick={() => router.replace("?", { scroll: false })}>
            Clear filters
          </button>
        )}
      </div>

      {feed.isLoading && [0, 1, 2].map((i) => <PostSkeleton key={i} />)}
      {feed.error && <ErrorBox error={feed.error} />}
      {!feed.isLoading && items.length === 0 && (
        <EmptyState title="Nothing here yet">Be the first to file a report or start a discussion.</EmptyState>
      )}
      {items.map((p) => (
        <PostCard key={p.id} post={p} />
      ))}
      {feed.hasNextPage && (
        <div className="flex justify-center pt-2">
          <button className="btn" onClick={() => feed.fetchNextPage()} disabled={feed.isFetchingNextPage}>
            {feed.isFetchingNextPage ? "Loading…" : "Load more"}
          </button>
        </div>
      )}
    </div>
  );
}
