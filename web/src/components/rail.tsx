"use client";

import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Sparkles, TrendingUp } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { api, type Alert, type Summary } from "@/lib/api";
import { timeAgo } from "@/lib/format";
import { useMe } from "@/lib/hooks";
import { StarRow } from "./shapes";

export function RailCard({ title, icon, children, accent = "var(--ds-blue)" }: {
  title: string; icon?: ReactNode; children: ReactNode; accent?: string;
}) {
  return (
    <section className="card overflow-hidden">
      <div className="flex items-center gap-2 border-b-2 border-ink px-4 py-2.5 font-bold" style={{ background: accent, color: "#fff" }}>
        {icon} {title}
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}

export function AboutCard() {
  const { data: me } = useMe();
  return (
    <section className="card dot-grid overflow-hidden p-4">
      <StarRow className="mb-2 h-7 w-20" />
      <h2 className="text-lg font-bold">Every voice, rolled up.</h2>
      <p className="mt-1 text-sm text-muted">
        Clubs and members file structured reports, stories and surveys. DemoSense rolls them up by county and issue so
        leadership knows what&apos;s happening by the next morning — no inbox required.
      </p>
      {!me && (
        <div className="mt-3 flex gap-2">
          <Link href="/register" className="btn btn-primary btn-sm">
            Join DemoSense
          </Link>
          <Link href="/login" className="btn btn-sm">
            Sign in
          </Link>
        </div>
      )}
    </section>
  );
}

