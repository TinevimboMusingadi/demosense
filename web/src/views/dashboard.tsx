"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Check, HeartPulse, MapPinned, RefreshCw, Sparkles, TrendingUp } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import { CountyMap, HBar, KpiTile, Sparkline, TrendChart } from "@/components/charts";
import { PageHeader, ErrorBox, Skeleton, EmptyState } from "@/components/ui";
import { api, type Alert, type ClubHealthRow, type CountyStat, type Kpi, type Summary, type TrendPoint } from "@/lib/api";
import { hasRole, POST_TYPES, type PostTypeKey } from "@/lib/constants";
import { timeAgo } from "@/lib/format";
import { useMe } from "@/lib/hooks";

const ACCENTS = ["var(--ds-blue)", "var(--flag-red)", "var(--navy-fill)", "var(--ds-sky)", "var(--ds-blue)", "var(--flag-red)", "var(--navy-fill)", "var(--ds-sky)"];
const PERIODS = [7, 30, 90];

