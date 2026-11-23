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

