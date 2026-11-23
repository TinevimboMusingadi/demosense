"use client";

import { useQueryClient } from "@tanstack/react-query";
import { MessageSquare } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { api, type Comment } from "@/lib/api";
import { timeAgo } from "@/lib/format";
import { useComments, useMe } from "@/lib/hooks";
import { VoteButtons } from "./posts";
import { Avatar, ErrorBox, Skeleton } from "./ui";

type Node = Comment & { children: Node[] };

function buildTree(list: Comment[]): Node[] {
  const byId = new Map<number, Node>();
  const roots: Node[] = [];
  for (const c of list) byId.set(c.id, { ...c, children: [] });
  for (const c of list) {
    const node = byId.get(c.id)!;
    const parent = c.parent_id ? byId.get(c.parent_id) : undefined;
    (parent ? parent.children : roots).push(node);
  }
  return roots;
}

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

