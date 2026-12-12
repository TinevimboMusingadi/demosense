"use client";

import { useQueryClient } from "@tanstack/react-query";
import { MessageSquare, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { api, type Comment } from "@/lib/api";
import { plural, timeAgo } from "@/lib/format";
import { useComments, useMe } from "@/lib/hooks";
import { buildTree, type TreeNode } from "@/lib/tree";
import { VoteButtons } from "./posts";
import { Avatar, ErrorBox, Skeleton } from "./ui";

type Node = TreeNode<Comment>;

export function CommentForm({ postId, parentId, onDone }: { postId: number; parentId?: number; onDone?: () => void }) {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  if (!me)
    return (
      <div className="card-flat p-4 text-sm">
        <Link href="/login" className="font-semibold text-blue hover:underline">
          Sign in
        </Link>{" "}
        to join the conversation.
      </div>
    );
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/posts/${postId}/comments`, { method: "POST", json: { body, parent_id: parentId } });
      setBody("");
      qc.invalidateQueries({ queryKey: ["comments", postId] });
      qc.invalidateQueries({ queryKey: ["post", postId] });
      onDone?.();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="space-y-2">
      <textarea
        className="input min-h-24"
        placeholder={parentId ? "Write a reply…" : "Add a comment — what are you seeing locally?"}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        aria-label="Comment"
      />
      {error ? <ErrorBox error={error} /> : null}
      <div className="flex justify-end gap-2">
        {onDone && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={onDone}>
            Cancel
          </button>
        )}
        <button className="btn btn-primary btn-sm" disabled={busy || !body.trim()}>
          {busy ? "Posting…" : parentId ? "Reply" : "Comment"}
        </button>
      </div>
    </form>
  );
}

function CommentNode({ node, postId }: { node: Node; postId: number }) {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [replying, setReplying] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const remove = async () => {
    if (!confirm("Delete this comment? Replies stay visible.")) return;
    await api(`/comments/${node.id}`, { method: "DELETE" });
    qc.invalidateQueries({ queryKey: ["comments", postId] });
  };
  return (
    <div className="relative">
      <div className="flex gap-2.5">
        <div className="flex flex-col items-center">
          {node.author ? (
            <Avatar name={node.author.name} color={node.author.avatar_color} size={28} />
          ) : (
            <span className="h-7 w-7 rounded-full bg-surface-2" />
          )}
          {!collapsed && node.children.length > 0 && (
            <button
              className="mt-1 w-4 flex-1 cursor-pointer border-l-2 border-line-strong hover:border-blue"
              style={{ marginLeft: 8 }}
              onClick={() => setCollapsed(true)}
              aria-label="Collapse thread"
            />
          )}
        </div>
        <div className="min-w-0 flex-1 pb-3">
          <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
            {node.author ? (
              <Link href={`/u/${node.author.id}`} className="font-bold text-text hover:underline">
                {node.author.name}
              </Link>
            ) : (
              <span>[deleted]</span>
            )}
            <span>· {timeAgo(node.created_at)}</span>
            {collapsed && (
              <button className="font-semibold text-blue" onClick={() => setCollapsed(false)}>
                [+{plural(node.children.length, "reply", "replies")}]
              </button>
            )}
          </div>
          <p className="mt-0.5 text-[0.95rem] whitespace-pre-wrap">{node.body}</p>
          <div className="mt-1 flex items-center gap-2">
            <VoteButtons score={node.score} myVote={node.my_vote} commentId={node.id} vertical={false} />
            {!node.is_deleted && (
              <button
                className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold text-muted hover:bg-surface-2"
                onClick={() => setReplying((r) => !r)}
              >
                <MessageSquare size={13} /> Reply
              </button>
            )}
            {!node.is_deleted && me && node.author?.id === me.id && (
              <button
                className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold text-muted hover:bg-surface-2"
                onClick={remove}
                aria-label="Delete comment"
              >
                <Trash2 size={13} /> Delete
              </button>
            )}
          </div>
          {replying && (
            <div className="mt-2">
              <CommentForm postId={postId} parentId={node.id} onDone={() => setReplying(false)} />
            </div>
          )}
          {!collapsed && node.children.length > 0 && (
            <div className="mt-3">
              {node.children.map((c) => (
                <CommentNode key={c.id} node={c} postId={postId} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function CommentTree({ postId }: { postId: number }) {
  const { data, isLoading, error } = useComments(postId);
  const tree = useMemo(() => buildTree(data ?? []), [data]);
  if (isLoading)
    return (
      <div className="space-y-3">
        <Skeleton className="h-12" />
        <Skeleton className="h-12" />
      </div>
    );
  if (error) return <ErrorBox error={error} />;
  if (!tree.length) return <p className="py-4 text-center text-sm text-muted">No comments yet. Start the conversation.</p>;
  return (
    <div>
      {tree.map((n) => (
        <CommentNode key={n.id} node={n} postId={postId} />
      ))}
    </div>
  );
}
