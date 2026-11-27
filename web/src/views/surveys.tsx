"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { CheckCircle2, ClipboardList, Users } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { PostMeta } from "@/components/posts";
import { EmptyState, ErrorBox, PageHeader, Skeleton } from "@/components/ui";
import { api, type QuestionResult, type Survey, type SurveyQuestion } from "@/lib/api";
import { useMe } from "@/lib/hooks";

export function SurveysView() {
  const [status, setStatus] = useState("open");
  const surveys = useQuery({ queryKey: ["surveys", status], queryFn: () => api<Survey[]>("/surveys", { query: { status } }) });
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Surveys" subtitle="Committees and caucuses ask; members answer; results roll up by county automatically." color="var(--ds-sky)">
        <div className="seg">
          {["open", "closed"].map((s) => (
            <button key={s} data-active={status === s} onClick={() => setStatus(s)}>{s === "open" ? "Open" : "Closed"}</button>
          ))}
        </div>
        <Link href="/submit?type=SURVEY" className="btn btn-sm btn-red">New survey</Link>
      </PageHeader>
      {surveys.error && <ErrorBox error={surveys.error} />}
      {surveys.isLoading && <Skeleton className="h-32" />}
      {surveys.data?.length === 0 && <EmptyState title="No surveys here" />}
      <div className="grid gap-4 sm:grid-cols-2">
        {surveys.data?.map((s) => (
          <Link key={s.id} href={`/surveys/${s.id}`} className="card card-hover flex flex-col p-5">
            <div className="mb-3 flex items-center justify-between">
              <span className="rounded-xl border-2 border-ink p-2" style={{ background: "var(--t-sky)" }}><ClipboardList size={18} /></span>
              {s.my_answers ? (
                <span className="chip" style={{ background: "var(--t-blue)", color: "var(--ds-blue)" }}><CheckCircle2 size={12} /> Answered</span>
              ) : s.is_open ? (
                <span className="chip bg-flag !text-white">Needs your answer</span>
              ) : null}
            </div>
            <h3 className="text-lg leading-snug font-bold">{s.post.title}</h3>
            <p className="mt-1 text-sm text-muted">d/{s.post.community.slug} · {s.questions.length} questions</p>
            <div className="mt-auto flex items-center gap-1.5 pt-4 text-sm font-semibold">
              <Users size={14} /> <span className="font-mono">{s.response_count}</span> responses
              {s.closes_at && <span className="ml-auto text-xs font-normal text-muted">closes {new Date(s.closes_at).toLocaleDateString()}</span>}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

