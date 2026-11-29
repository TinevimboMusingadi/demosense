"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { MapPin, Search } from "lucide-react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { FeedView } from "@/components/posts";
import { Avatar, EmptyState, ErrorBox, PageHeader, Skeleton } from "@/components/ui";
import { api, type County, type User } from "@/lib/api";
import { ROLE_LABELS } from "@/lib/constants";
import { useMe } from "@/lib/hooks";

const AVAIL: Record<string, string> = { volunteer: "Volunteer", paid: "Paid work", both: "Volunteer or paid", none: "Not available" };

function PersonCard({ u }: { u: User }) {
  return (
    <Link href={`/u/${u.id}`} className="card card-hover flex flex-col p-4">
      <div className="flex items-center gap-3">
        <Avatar name={u.name} color={u.avatar_color} size={44} />
        <div className="min-w-0">
          <div className="truncate font-bold">{u.name}</div>
          <div className="truncate text-xs text-muted">{u.title || ROLE_LABELS[u.role]}</div>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 text-xs text-muted">
        {u.county && <span className="inline-flex items-center gap-0.5"><MapPin size={11} />{u.county.name} Co.</span>}
        <span>{AVAIL[u.availability]}</span>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {u.expertise.slice(0, 5).map((e) => (
          <span key={e} className="rounded-full bg-pale px-2 py-0.5 text-xs font-semibold text-blue">{e}</span>
        ))}
      </div>
    </Link>
  );
}

