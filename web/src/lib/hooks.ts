"use client";

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import { api, ApiError, type Comment, type Community, type Feed, type Post, type User } from "./api";

const noop = () => () => {};

/** false on the server and during hydration, true afterwards. */
export function useHydrated() {
  return useSyncExternalStore(noop, () => true, () => false);
}

/**
 * The signed-in user. Until hydration completes it always reports "pending", so streamed sections that
 * hydrate after the user was already fetched still match the server-rendered HTML.
 */
export function useMe() {
  const hydrated = useHydrated();
  const q = useMeQuery();
  return hydrated ? q : { ...q, data: undefined, isPending: true as const };
}

function useMeQuery() {
  return useQuery<User | null>({
    queryKey: ["me"],
    queryFn: async () => {
      try {
        return await api<User>("/auth/me");
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) {
          // Access token may simply have expired: try a refresh once.
          const r = await fetch("/api/auth/refresh", { method: "POST", credentials: "include" });
          if (r.ok) return api<User>("/auth/me");
          return null;
        }
        throw e;
      }
    },
    staleTime: 60_000,
    // Don't keep the header in a loading state while the API is down or waking up: fail fast to "Sign in".
    retry: false,
  });
}

export function useCommunities(kind?: string) {
  return useQuery({
    queryKey: ["communities", kind ?? "all"],
    queryFn: () => api<Community[]>("/communities", { query: { kind } }),
    staleTime: 5 * 60_000,
  });
}

export function useMyCommunities(enabled: boolean) {
  return useQuery({
    queryKey: ["communities", "mine"],
    queryFn: () => api<Community[]>("/communities/mine"),
    enabled,
  });
}

export type FeedParams = Record<string, string | number | undefined>;

export function useFeed(params: FeedParams) {
  return useInfiniteQuery({
    queryKey: ["feed", params],
    queryFn: ({ pageParam }) => api<Feed>("/posts", { query: { ...params, cursor: pageParam } }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
  });
}

export function usePost(id: number) {
  return useQuery({ queryKey: ["post", id], queryFn: () => api<Post>(`/posts/${id}`) });
}

export function useComments(postId: number) {
  return useQuery({ queryKey: ["comments", postId], queryFn: () => api<Comment[]>(`/posts/${postId}/comments`) });
}

export function useVote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { post_id?: number; comment_id?: number; value: -1 | 0 | 1 }) =>
      api<{ score: number; my_vote: number }>("/votes", { method: "POST", json: v }),
    onSuccess: (_res, v) => {
      if (v.post_id) qc.invalidateQueries({ queryKey: ["post", v.post_id] });
    },
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<void>("/auth/logout", { method: "POST" }),
    onSuccess: () => {
      qc.setQueryData(["me"], null);
      qc.invalidateQueries();
    },
  });
}
