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

function Panel({ title, icon, children, action, className = "" }: {
  title: string; icon?: React.ReactNode; children: React.ReactNode; action?: React.ReactNode; className?: string;
}) {
  return (
    <section className={`card p-4 sm:p-5 ${className}`}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-bold">{icon} {title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

const STATUS_STYLE: Record<string, { label: string; bg: string; fg: string }> = {
  at_risk: { label: "At risk", bg: "var(--flag-red)", fg: "#fff" },
  watch: { label: "Watch", bg: "var(--t-warn)", fg: "#7a5200" },
  no_report: { label: "No report", bg: "var(--surface-2)", fg: "var(--muted)" },
  healthy: { label: "Healthy", bg: "var(--t-blue)", fg: "var(--ds-blue)" },
};

