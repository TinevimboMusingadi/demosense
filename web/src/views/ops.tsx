"use client";

/* Calendar and help center. */

import { useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { MapPin, Video } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { EmptyState, ErrorBox, PageHeader, Skeleton } from "@/components/ui";
import { api, type EventItem, type Ticket } from "@/lib/api";
import { hasRole } from "@/lib/constants";
import { prettyEnum, timeAgo } from "@/lib/format";
import { useMe } from "@/lib/hooks";

const KIND_COLORS: Record<string, string> = {
  meeting: "var(--t-sky)",
  canvass: "var(--t-blue)",
  phonebank: "var(--t-sky)",
  fundraiser: "var(--t-red)",
  townhall: "var(--t-purple)",
  training: "var(--surface-2)",
};

