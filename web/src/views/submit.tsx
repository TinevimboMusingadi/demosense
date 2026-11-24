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

