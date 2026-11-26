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

export function CountyMap({
  stats,
  selected,
  onSelect,
}: {
  stats: CountyStat[];
  selected?: string;
  onSelect: (fips?: string) => void;
}) {
  const [metric, setMetric] = useState<MetricKey>("posts");
  const [hover, setHover] = useState<{ fips: string; x: number; y: number } | null>(null);
  const byFips = useMemo(() => new Map(stats.map((s) => [s.fips, s])), [stats]);
  const max = Math.max(...stats.map((s) => s[metric] as number), 1);
  const hovered = hover ? byFips.get(hover.fips) : undefined;
  const ranked = [...stats].sort((a, b) => (b[metric] as number) - (a[metric] as number)).filter((s) => (s[metric] as number) > 0);

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2">
        <div className="seg" role="tablist" aria-label="Map metric">
          {METRICS.map((m) => (
            <button key={m.key} data-active={metric === m.key} onClick={() => setMetric(m.key)} role="tab" aria-selected={metric === m.key}>
              {m.label}
            </button>
          ))}
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-[1fr_200px]">
        <div className="relative" onMouseLeave={() => setHover(null)}>
          <svg viewBox={caMap.viewBox} className="mx-auto h-auto w-full max-w-[460px]" role="img" aria-label={`California counties shaded by ${metric}`}>
            {caMap.counties.map((c) => {
              const s = byFips.get(c.fips);
              const v = (s?.[metric] as number) ?? 0;
              const isSel = selected === c.fips;
              return (
                <path
                  key={c.fips}
                  d={c.d}
                  fill={rampColor(v, max)}
                  stroke={isSel ? "var(--ds-sky)" : "var(--surface)"}
                  strokeWidth={isSel ? 3 : 1}
                  className="cursor-pointer outline-none"
                  tabIndex={0}
                  aria-label={`${c.name}: ${v}`}
                  onMouseMove={(e) => {
                    const r = (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
                    setHover({ fips: c.fips, x: e.clientX - r.left, y: e.clientY - r.top });
                  }}
                  onFocus={() => setHover({ fips: c.fips, x: 200, y: 40 })}
                  onClick={() => onSelect(isSel ? undefined : c.fips)}
                  onKeyDown={(e) => e.key === "Enter" && onSelect(isSel ? undefined : c.fips)}
                />
              );
            })}
          </svg>
          {hover && (
            <div
              className="pointer-events-none absolute z-10 min-w-44 rounded-xl border-2 border-ink bg-surface p-2.5 text-xs shadow-hard-sm"
              style={{ left: Math.min(hover.x + 12, 280), top: hover.y + 12 }}
            >
              <div className="text-sm font-bold">{caMap.counties.find((c) => c.fips === hover.fips)?.name} County</div>
              {hovered ? (
                <dl className="mt-1 grid grid-cols-[1fr_auto] gap-x-3">
                  <dt className="text-muted">Reports</dt><dd className="font-mono font-bold">{hovered.posts}</dd>
                  <dt className="text-muted">High severity</dt><dd className="font-mono font-bold">{hovered.high_severity}</dd>
                  <dt className="text-muted">Opposition</dt><dd className="font-mono font-bold">{hovered.opposition}</dd>
                  <dt className="text-muted">Members</dt><dd className="font-mono font-bold">{hovered.members}</dd>
                  {hovered.top_tag && (<><dt className="text-muted">Top issue</dt><dd className="font-semibold">{hovered.top_tag}</dd></>)}
                </dl>
              ) : (
                <div className="text-muted">No data</div>
              )}
            </div>
          )}
          {/* sequential legend */}
          <div className="mx-auto mt-2 flex max-w-[300px] items-center gap-2 text-xs text-muted">
            <span>0</span>
            <div className="flex h-2.5 flex-1 overflow-hidden rounded-full border border-line">
              {SEQ_RAMP.map((c) => <span key={c} className="flex-1" style={{ background: c }} />)}
            </div>
            <span className="font-mono">{max}</span>
          </div>
        </div>
        <div>
          <div className="mb-1.5 text-xs font-bold tracking-wider text-muted uppercase">Top counties</div>
          <ol className="space-y-1 text-sm">
            {ranked.slice(0, 10).map((s) => (
              <li key={s.fips}>
                <button
                  className="flex w-full items-center justify-between rounded-lg px-2 py-1 hover:bg-surface-2 data-[sel=true]:bg-pale"
                  data-sel={selected === s.fips}
                  onClick={() => onSelect(selected === s.fips ? undefined : s.fips)}
                >
                  <span>{s.name}</span>
                  <span className="font-mono font-bold">{s[metric] as number}</span>
                </button>
              </li>
            ))}
            {ranked.length === 0 && <li className="text-muted">No data in this period.</li>}
          </ol>
          {selected && (
            <button className="btn btn-sm mt-3 w-full" onClick={() => onSelect(undefined)}>
              Show whole state
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function ChartTooltip({ active, payload, label }: TooltipContentProps<ValueType, NameType>) {
  if (!active || !payload?.length) return null;
  const rows = [...payload].sort((a, b) => Number(b.value) - Number(a.value));
  return (
    <div className="rounded-xl border-2 border-ink bg-surface p-2.5 text-xs shadow-hard-sm">
      <div className="mb-1 font-bold">Week of {new Date(String(label)).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</div>
      {rows.map((r) => (
        <div key={String(r.dataKey)} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ background: r.color }} /> {r.name}
          </span>
          <span className="font-mono font-bold">{r.value}</span>
        </div>
      ))}
    </div>
  );
}

export function TrendChart({ points }: { points: TrendPoint[] }) {
  // Top 5 issues by total; the rest are left to the issue filter so the chart stays readable.
  const top = useMemo(() => {
    const totals: Record<string, number> = {};
    for (const p of points) for (const [k, v] of Object.entries(p.counts)) totals[k] = (totals[k] ?? 0) + v;
    return Object.entries(totals)
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([k]) => k);
  }, [points]);
  const data = points.map((p) => ({ week: p.week, ...p.counts }));
  if (!top.length) return <p className="py-10 text-center text-sm text-muted">No tagged reports in this period.</p>;
  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {top.map((t) => (
          <span key={t} className="flex items-center gap-1.5 font-medium">
            <span className="h-0.5 w-4 rounded" style={{ background: TAG_COLORS[t], height: 3 }} /> {t}
          </span>
        ))}
      </div>
      <ResponsiveContainer width="100%" height={240}>
        <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -18 }}>
          <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
          <XAxis dataKey="week" tickFormatter={(d) => new Date(d).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
            tick={{ fontSize: 11, fill: "var(--muted)" }} axisLine={{ stroke: "var(--chart-axis)" }} tickLine={false} minTickGap={24} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--muted)" }} axisLine={false} tickLine={false} />
          <Tooltip content={ChartTooltip} cursor={{ stroke: "var(--muted)", strokeDasharray: "3 3" }} />
          {top.map((t) => (
            <Line key={t} type="monotone" dataKey={t} name={t} stroke={TAG_COLORS[t]} strokeWidth={2}
              dot={false} activeDot={{ r: 5, stroke: "var(--surface)", strokeWidth: 2 }} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function HBar({ data, color = "var(--series-1)" }: { data: { label: string; value: number }[]; color?: string }) {
  const height = Math.max(120, data.length * 30);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 28, bottom: 0, left: 4 }} barCategoryGap={6}>
        <XAxis type="number" hide allowDecimals={false} />
        <YAxis type="category" dataKey="label" width={130} tick={{ fontSize: 12, fill: "var(--text)" }} axisLine={false} tickLine={false} />
        <Tooltip cursor={{ fill: "var(--surface-2)" }}
          content={({ active, payload }) => active && payload?.length ? (
            <div className="rounded-xl border-2 border-ink bg-surface px-2.5 py-1.5 text-xs shadow-hard-sm">
              <b>{payload[0].payload.label}</b>: <span className="font-mono">{payload[0].value}</span>
            </div>
          ) : null} />
        <Bar dataKey="value" fill={color} radius={[0, 4, 4, 0]} label={{ position: "right", fontSize: 11, fill: "var(--muted)" }} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function Sparkline({ values, color = "var(--series-1)" }: { values: number[]; color?: string }) {
  if (values.length < 2) return <span className="text-xs text-muted">—</span>;
  const w = 80, h = 24, max = Math.max(...values), min = Math.min(...values);
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * w},${h - 2 - ((v - min) / Math.max(max - min, 1)) * (h - 4)}`);
  return (
    <svg width={w} height={h} aria-hidden="true">
      <polyline points={pts.join(" ")} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
