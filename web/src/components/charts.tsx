"use client";

import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";
import type { NameType, ValueType } from "recharts/types/component/DefaultTooltipContent";
import caMap from "@/data/ca-counties.json";
import type { CountyStat, Kpi, TrendPoint } from "@/lib/api";
import { SEQ_RAMP, TAG_COLORS } from "@/lib/constants";
import { compact, pctChange } from "@/lib/format";

export function KpiTile({ kpi, accent }: { kpi: Kpi; accent: string }) {
  const change = pctChange(kpi.value, kpi.previous);
  const up = (change ?? 0) >= 0;
  return (
    <div className="card relative overflow-hidden p-4">
      <div className="absolute top-0 right-0 h-10 w-10 rounded-bl-[20px] border-b-2 border-l-2 border-ink" style={{ background: accent }} />
      <div className="pr-10 text-xs font-semibold tracking-wide text-muted uppercase">{kpi.label}</div>
      <div className="mt-2 font-mono text-3xl font-bold tracking-tight">
        {kpi.unit === "$" && "$"}
        {compact(kpi.value)}
      </div>
      {change !== null ? (
        <div className="mt-1 inline-flex items-center gap-0.5 text-xs font-semibold" style={{ color: up ? "var(--good)" : "var(--flag-red)" }}>
          {up ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
          {Math.abs(change)}% <span className="font-normal text-muted">vs prior period</span>
        </div>
      ) : kpi.previous !== null && kpi.previous !== undefined && kpi.key === "reporting_clubs" ? (
        <div className="mt-1 text-xs text-muted">of {kpi.previous} clubs</div>
      ) : (
        <div className="mt-1 text-xs text-muted">&nbsp;</div>
      )}
    </div>
  );
}

const METRICS = [
  { key: "posts", label: "All reports" },
  { key: "high_severity", label: "High-severity" },
  { key: "opposition", label: "Opposition" },
  { key: "members", label: "Members" },
] as const;
type MetricKey = (typeof METRICS)[number]["key"];

function rampColor(v: number, max: number) {
  if (!v) return "var(--surface-2)";
  const i = Math.min(SEQ_RAMP.length - 1, Math.floor((v / Math.max(max, 1)) * (SEQ_RAMP.length - 1) + 0.0001));
  return SEQ_RAMP[Math.max(0, i)];
}

