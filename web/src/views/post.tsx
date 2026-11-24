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
import { prettyEnum } from "@/lib/format";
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

