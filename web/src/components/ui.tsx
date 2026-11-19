"use client";

import clsx from "clsx";
import Link from "next/link";
import type { ReactNode } from "react";
import { POST_TYPES, SEVERITY, TAG_COLORS, type PostTypeKey } from "@/lib/constants";
import { initials } from "@/lib/format";
import { ShapeCluster } from "./shapes";

export function Avatar({ name, color, size = 32 }: { name: string; color: string; size?: number }) {
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full border-2 border-ink font-bold text-white"
      style={{ width: size, height: size, background: color, fontSize: size * 0.38 }}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}

