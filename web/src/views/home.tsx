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

