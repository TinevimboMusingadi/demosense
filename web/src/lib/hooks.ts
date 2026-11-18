"use client";

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import { api, ApiError, type Comment, type Community, type Feed, type Post, type User } from "./api";

const noop = () => () => {};

