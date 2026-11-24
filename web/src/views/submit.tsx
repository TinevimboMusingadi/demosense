"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { Lock, Minus, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { EmptyState, ErrorBox, PageHeader } from "@/components/ui";
import { api, type Community, type County, type Post } from "@/lib/api";
import { hasRole, ISSUE_TAGS, POST_TYPES, type PostTypeKey } from "@/lib/constants";
import { useCommunities, useMe, useMyCommunities } from "@/lib/hooks";

type Field =
  | { key: string; label: string; kind: "select"; options: [string, string][]; required?: boolean; help?: string }
  | { key: string; label: string; kind: "text" | "url" | "date" | "month"; required?: boolean; help?: string; placeholder?: string }
  | { key: string; label: string; kind: "number"; required?: boolean; help?: string; min?: number }
  | { key: string; label: string; kind: "checkbox"; help?: string };

const opts = (...xs: string[]): [string, string][] => xs.map((x) => [x, x.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase())]);

