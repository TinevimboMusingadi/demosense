"use client";

import { AlertTriangle, ClipboardList, Megaphone, MessageSquareQuote, PenLine } from "lucide-react";
import Link from "next/link";
import { ShapeCluster } from "@/components/shapes";
import { FeedView } from "@/components/posts";
import { AboutCard, AlertsCard, Rail, TrendingCard } from "@/components/rail";
import { useMe } from "@/lib/hooks";

const QUICK = [
  { type: "CONDITION_REPORT", label: "Report a local condition", icon: AlertTriangle, bg: "var(--t-sky)" },
  { type: "IMPACT_STORY", label: "Share an impact story", icon: MessageSquareQuote, bg: "var(--t-red)" },
  { type: "OPPOSITION", label: "Flag opposition activity", icon: Megaphone, bg: "var(--t-purple)" },
];

export function HomeView() {
  const { data: me } = useMe();
  return (
    <div className="flex gap-6">
      <div className="min-w-0 flex-1 space-y-4">
        <section className="card dot-grid relative overflow-hidden p-5">
          <ShapeCluster className="pointer-events-none absolute -top-2 -right-6 hidden h-32 w-48 sm:block" />
          <div className="relative max-w-2xl sm:pr-48">
            <p className="text-sm font-semibold text-blue">{me ? `Welcome back, ${me.name.split(" ")[0]}` : "DemoSense"}</p>
            <h1 className="mt-0.5 text-2xl font-bold tracking-tight sm:text-3xl">What&apos;s happening in your community?</h1>
            <p className="mt-1 text-sm text-muted">
              Your report goes straight to county and state leadership dashboards — no email chain needed.
            </p>
          </div>
          <div className="relative mt-4 grid gap-2 sm:grid-cols-3">
            {QUICK.map(({ type, label, icon: Icon, bg }) => (
              <Link
                key={type}
                href={`/submit?type=${type}`}
                className="flex items-center gap-2.5 rounded-2xl border-2 border-ink px-3 py-2.5 text-sm font-semibold shadow-hard-sm transition-transform hover:-translate-y-0.5"
                style={{ background: bg }}
              >
                <Icon size={18} /> {label}
              </Link>
            ))}
          </div>
          <div className="relative mt-3 flex flex-wrap gap-2">
            <Link href="/submit" className="btn btn-sm">
              <PenLine size={14} /> Something else
            </Link>
            <Link href="/surveys" className="btn btn-sm">
              <ClipboardList size={14} /> Open surveys
            </Link>
          </div>
        </section>
        <FeedView />
      </div>
      <Rail>
        <AboutCard />
        <AlertsCard />
        <TrendingCard />
      </Rail>
    </div>
  );
}
