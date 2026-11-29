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

export function DirectoryView() {
  const { data: me, isPending: isLoading } = useMe();
  const [q, setQ] = useState("");
  const [filters, setFilters] = useState<{ q?: string; skill?: string; county?: string; availability?: string }>({});
  const counties = useQuery({ queryKey: ["counties"], queryFn: () => api<County[]>("/geo/counties") });
  const skills = useQuery({ queryKey: ["skills"], queryFn: () => api<{ skill: string; count: number }[]>("/directory/skills"), enabled: !!me });
  const people = useQuery({ queryKey: ["directory", filters], queryFn: () => api<User[]>("/directory", { query: filters }), enabled: !!me });
  if (isLoading) return <Skeleton className="h-64" />;
  if (!me)
    return <EmptyState title="Members only"><Link href="/login?next=/directory" className="btn btn-primary mt-2">Sign in</Link></EmptyState>;
  const submit = (e: FormEvent) => { e.preventDefault(); setFilters({ ...filters, q: q || undefined }); };
  return (
    <div>
      <PageHeader title="Expertise directory" color="var(--ds-sky)"
        subtitle="Find advisors, subject-matter experts and skilled volunteers. Add your own skills on your profile.">
        <Link href="/settings" className="btn btn-sm">Edit my expertise</Link>
      </PageHeader>
      <form onSubmit={submit} className="mb-3 flex flex-wrap gap-2">
        <div className="relative min-w-60 flex-1">
          <Search size={16} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
          <input className="input !rounded-full !py-2 !pl-10" placeholder="Name, skill or keyword" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search people" />
        </div>
        <select className="input !w-auto !rounded-full !py-2 text-sm" value={filters.county ?? ""} onChange={(e) => setFilters({ ...filters, county: e.target.value || undefined })} aria-label="County">
          <option value="">Any county</option>
          {counties.data?.map((c) => <option key={c.fips} value={c.fips}>{c.name}</option>)}
        </select>
        <select className="input !w-auto !rounded-full !py-2 text-sm" value={filters.availability ?? ""} onChange={(e) => setFilters({ ...filters, availability: e.target.value || undefined })} aria-label="Availability">
          <option value="">Any availability</option>
          <option value="volunteer">Volunteer</option>
          <option value="paid">Paid</option>
        </select>
        <button className="btn btn-primary btn-sm">Search</button>
      </form>
      <div className="mb-5 flex flex-wrap gap-1.5">
        {skills.data?.slice(0, 24).map((s) => (
          <button key={s.skill} onClick={() => setFilters({ ...filters, skill: filters.skill === s.skill ? undefined : s.skill })}
            className={clsx("chip !text-xs", filters.skill === s.skill ? "bg-blue text-on-blue" : "bg-surface")}>
            {s.skill} <span className="font-mono opacity-70">{s.count}</span>
          </button>
        ))}
      </div>
      {people.error && <ErrorBox error={people.error} />}
      {people.data?.length === 0 && <EmptyState title="No one matches yet" />}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {people.isLoading && [0, 1, 2].map((i) => <Skeleton key={i} className="h-36" />)}
        {people.data?.map((u) => <PersonCard key={u.id} u={u} />)}
      </div>
    </div>
  );
}

