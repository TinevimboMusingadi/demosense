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

