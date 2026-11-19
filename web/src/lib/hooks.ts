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

