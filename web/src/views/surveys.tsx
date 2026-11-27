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

function ResultBars({ q, r }: { q: SurveyQuestion; r: QuestionResult }) {
  if (q.kind === "text")
    return r.text_samples.length ? (
      <ul className="space-y-2">
        {r.text_samples.map((t, i) => (
          <li key={i} className="rounded-xl bg-surface-2 px-3 py-2 text-sm">&ldquo;{t}&rdquo;</li>
        ))}
      </ul>
    ) : <p className="text-sm text-muted">No written answers yet.</p>;
  const options = q.kind === "scale" ? ["1", "2", "3", "4", "5"] : q.options;
  const total = Object.values(r.counts).reduce((a, b) => a + b, 0) || 1;
  const max = Math.max(...options.map((o) => r.counts[o] ?? 0), 1);
  return (
    <div className="space-y-1.5">
      {q.kind === "scale" && r.average !== null && (
        <div className="mb-2 text-sm">Average <span className="font-mono text-lg font-bold">{r.average}</span> / 5</div>
      )}
      {options.map((o) => {
        const n = r.counts[o] ?? 0;
        return (
          <div key={o} className="grid grid-cols-[minmax(0,9rem)_1fr_3.5rem] items-center gap-2 text-sm">
            <span className="truncate" title={o}>{o}</span>
            <div className="h-5 overflow-hidden rounded-r-md bg-surface-2">
              <div className="h-full rounded-r-[4px]" style={{ width: `${(n / max) * 100}%`, background: "var(--series-1)" }} />
            </div>
            <span className="text-right font-mono text-xs"><b>{n}</b> <span className="text-muted">{Math.round((n / total) * 100)}%</span></span>
          </div>
        );
      })}
      {Object.keys(r.by_county).length > 1 && (
        <details className="mt-2 text-sm">
          <summary className="cursor-pointer font-semibold text-blue">By county</summary>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-muted">
                  <th className="py-1 pr-2">County</th>
                  {options.map((o) => <th key={o} className="py-1 pr-2 text-right font-semibold">{o}</th>)}
                </tr>
              </thead>
              <tbody>
                {Object.entries(r.by_county).sort().map(([c, counts]) => (
                  <tr key={c} className="border-t border-line">
                    <td className="py-1 pr-2 font-medium">{c}</td>
                    {options.map((o) => <td key={o} className="py-1 pr-2 text-right font-mono">{counts[o] ?? 0}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </div>
  );
}

