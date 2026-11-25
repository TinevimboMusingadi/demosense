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

