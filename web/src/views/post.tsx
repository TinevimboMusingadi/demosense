"use client";

import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle2, ExternalLink, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { CommentForm, CommentTree } from "@/components/comments";
import { PostMeta, VoteButtons } from "@/components/posts";
import { AlertsCard, Rail, RailCard } from "@/components/rail";
import { CommunityIcon, ErrorBox, PostSkeleton, SeverityBadge, TagChip, TypeBadge } from "@/components/ui";
import { api, type Post } from "@/lib/api";
import { POST_TYPES, type PostTypeKey } from "@/lib/constants";
import { plural, prettyEnum } from "@/lib/format";
import { useMe, usePost } from "@/lib/hooks";

const FIELD_LABELS: Record<string, string> = {
  severity: "Severity",
  affected_people: "People affected",
  location: "Location",
  trend: "Trend",
  impacted_by: "Impacted by",
  consent_to_share: "OK to use in testimony",
  summary: "Summary",
  document_url: "Document",
  caucus: "Caucus",
  medium: "Medium",
  sponsor: "Sponsor",
  target_audience: "Target audience",
  media_url: "Evidence",
  voter_suppression: "Possible voter suppression",
  requested_by: "Requested by",
  due_date: "Responses due",
  category: "Category",
  video_url: "Video",
  difficulty: "Level",
  town: "Town",
  topic: "Topic",
  month: "Month",
  membership: "Members",
  new_members: "New members",
  attendance: "Meeting attendance",
  meetings_held: "Meetings held",
  officers_filled: "Officer seats filled",
  officers_total: "Officer seats",
  funds_raised: "Funds raised ($)",
  volunteer_hours: "Volunteer hours",
  closes_at: "Closes",
};

function FieldValue({ k, v }: { k: string; v: unknown }) {
  if (typeof v === "boolean") return <>{v ? "Yes" : "No"}</>;
  if (typeof v === "string" && /^https?:\/\//.test(v))
    return (
      <a href={v} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 font-semibold text-blue hover:underline">
        Open link <ExternalLink size={12} />
      </a>
    );
  if (k === "severity") return <SeverityBadge severity={String(v)} />;
  if (k.endsWith("_date") || k === "closes_at" || k === "month") return <>{new Date(String(v)).toLocaleDateString()}</>;
  if (typeof v === "number") return <span className="font-mono">{v.toLocaleString()}</span>;
  return <>{prettyEnum(String(v))}</>;
}

function Detail({ post }: { post: Post }) {
  const { data: me } = useMe();
  const router = useRouter();
  const qc = useQueryClient();
  const fields = Object.entries(post.structured ?? {}).filter(([, v]) => v !== null && v !== "" && v !== undefined);
  const isAuthor = me && post.author?.id === me.id;
  const setStatus = async (status: string) => {
    await api(`/posts/${post.id}`, { method: "PATCH", json: { status } });
    qc.invalidateQueries({ queryKey: ["post", post.id] });
  };
  const remove = async () => {
    if (!confirm("Delete this post?")) return;
    await api(`/posts/${post.id}`, { method: "DELETE" });
    qc.invalidateQueries({ queryKey: ["feed"] });
    router.push(`/d/${post.community.slug}`);
  };
  const t = POST_TYPES[post.type as PostTypeKey];
  return (
    <article className="card overflow-hidden">
      <div className="h-2" style={{ background: t?.bg }} />
      <div className="flex gap-3 p-4 sm:p-6">
        <VoteButtons score={post.score} myVote={post.my_vote} postId={post.id} />
        <div className="min-w-0 flex-1 space-y-3">
          <PostMeta post={post} />
          <div className="flex flex-wrap gap-1.5">
            <TypeBadge type={post.type} size="md" />
            {post.status && <span className="chip">{prettyEnum(post.status)}</span>}
          </div>
          <h1 className="text-2xl leading-tight font-bold tracking-tight">{post.title}</h1>
          {post.body && <div className="text-[1rem] leading-relaxed whitespace-pre-wrap">{post.body}</div>}
          {fields.length > 0 && (
            <dl className="grid gap-x-6 gap-y-2 rounded-2xl border-2 border-ink p-4 sm:grid-cols-2" style={{ background: "var(--surface-2)" }}>
              {fields.map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-3 text-sm sm:block">
                  <dt className="text-xs font-semibold tracking-wide text-muted uppercase">{FIELD_LABELS[k] ?? prettyEnum(k)}</dt>
                  <dd className="font-medium">
                    <FieldValue k={k} v={v} />
                  </dd>
                </div>
              ))}
            </dl>
          )}
          <div className="flex flex-wrap items-center gap-2">
            {post.issue_tags.map((tag) => (
              <TagChip key={tag} tag={tag} href={`/?tag=${encodeURIComponent(tag)}`} />
            ))}
            <div className="ml-auto flex gap-2">
              {post.type === "RFI" && post.status === "OPEN" && (isAuthor || me?.role === "STATE" || me?.role === "ADMIN") && (
                <button className="btn btn-sm" onClick={() => setStatus("ANSWERED")}>
                  <CheckCircle2 size={14} /> Mark answered
                </button>
              )}
              {isAuthor && (
                <button className="btn btn-sm btn-ghost" onClick={remove} aria-label="Delete post">
                  <Trash2 size={14} /> Delete
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
      <div className="border-t-2 border-ink p-4 sm:p-6">
        <h2 className="mb-3 font-bold">{plural(post.comment_count, "comment")}</h2>
        <CommentForm postId={post.id} />
        <div className="mt-5">
          <CommentTree postId={post.id} />
        </div>
      </div>
    </article>
  );
}

export function PostView() {
  const { id } = useParams<{ id: string }>();
  const post = usePost(Number(id));
  return (
    <div className="flex gap-6">
      <div className="min-w-0 flex-1 space-y-3">
        <button onClick={() => history.back()} className="btn btn-ghost btn-sm">
          <ArrowLeft size={14} /> Back
        </button>
        {post.isLoading && <PostSkeleton />}
        {post.error && <ErrorBox error={post.error} />}
        {post.data && <Detail post={post.data} />}
      </div>
      <Rail>
        {post.data && (
          <RailCard title="Community" accent={post.data.community.color}>
            <Link href={`/d/${post.data.community.slug}`} className="flex items-center gap-2 font-bold hover:text-blue">
              <CommunityIcon name={post.data.community.name} color={post.data.community.color} />
              {post.data.community.name}
            </Link>
            <p className="mt-2 text-sm text-muted">{post.data.community.description}</p>
            <div className="mt-2 text-sm">
              <span className="font-mono font-bold">{post.data.community.member_count}</span> members
            </div>
          </RailCard>
        )}
        <AlertsCard />
      </Rail>
    </div>
  );
}
