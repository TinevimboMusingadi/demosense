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

