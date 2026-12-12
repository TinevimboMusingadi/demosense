"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { Lock, Minus, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { EmptyState, ErrorBox, PageHeader } from "@/components/ui";
import { api, type Community, type County, type Post } from "@/lib/api";
import { hasRole, ISSUE_TAGS, POST_TYPES, type PostTypeKey } from "@/lib/constants";
import { useCommunities, useHydrated, useMe, useMyCommunities } from "@/lib/hooks";

type Field =
  | { key: string; label: string; kind: "select"; options: [string, string][]; required?: boolean; help?: string }
  | { key: string; label: string; kind: "text" | "url" | "date" | "month"; required?: boolean; help?: string; placeholder?: string }
  | { key: string; label: string; kind: "number"; required?: boolean; help?: string; min?: number }
  | { key: string; label: string; kind: "checkbox"; help?: string };

const opts = (...xs: string[]): [string, string][] => xs.map((x) => [x, x.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase())]);

const FIELDS: Partial<Record<PostTypeKey, Field[]>> = {
  CONDITION_REPORT: [
    { key: "severity", label: "How serious is it?", kind: "select", options: opts("low", "medium", "high", "critical"), required: true },
    { key: "trend", label: "Getting better or worse?", kind: "select", options: opts("worsening", "stable", "improving") },
    { key: "affected_people", label: "Roughly how many people are affected?", kind: "number", min: 0 },
    { key: "location", label: "Town or neighborhood", kind: "text", placeholder: "e.g. Huron" },
  ],
  IMPACT_STORY: [
    { key: "impacted_by", label: "Who or what caused the harm?", kind: "select", required: true,
      options: opts("employer", "insurer", "medical_provider", "legislation", "agency", "landlord", "other") },
    { key: "consent_to_share", label: "Leadership may use this story in testimony and talking points", kind: "checkbox" },
  ],
  OPPOSITION: [
    { key: "medium", label: "Where did you see it?", kind: "select", required: true,
      options: opts("mail", "tv", "digital", "radio", "text", "in_person", "signage", "other") },
    { key: "sponsor", label: "Paid for by / sponsor", kind: "text" },
    { key: "target_audience", label: "Who is it aimed at?", kind: "text", placeholder: "e.g. Spanish-speaking voters" },
    { key: "location", label: "Where", kind: "text" },
    { key: "media_url", label: "Link to photo or video", kind: "url", help: "Upload to Drive/Photos and paste a share link." },
    { key: "voter_suppression", label: "This may be voter suppression or intimidation", kind: "checkbox" },
  ],
  RFI: [
    { key: "requested_by", label: "Requested by (office)", kind: "text", required: true, placeholder: "e.g. Office of Assemblymember …" },
    { key: "due_date", label: "Responses needed by", kind: "date" },
  ],
  POSITION_PAPER: [
    { key: "summary", label: "One-paragraph summary", kind: "text" },
    { key: "caucus", label: "Committee or caucus", kind: "text" },
    { key: "document_url", label: "Link to full paper (PDF/Doc)", kind: "url" },
  ],
  HOWTO: [
    { key: "category", label: "Category", kind: "select", required: true,
      options: opts("canvassing", "gotv", "fundraising", "meetings", "resolutions", "digital", "volunteers", "other") },
    { key: "difficulty", label: "Level", kind: "select", options: opts("beginner", "intermediate", "advanced") },
    { key: "video_url", label: "Video link", kind: "url" },
  ],
  COMMUNITY_KNOWLEDGE: [
    { key: "town", label: "Town", kind: "text", required: true },
    { key: "topic", label: "Topic", kind: "select", required: true,
      options: opts("economy", "history", "employers", "landmarks", "culture", "policy_impact") },
  ],
  CLUB_HEALTH: [
    { key: "month", label: "Report month", kind: "month", required: true },
    { key: "membership", label: "Total members", kind: "number", required: true, min: 0 },
    { key: "new_members", label: "New members this month", kind: "number", min: 0 },
    { key: "attendance", label: "Meeting attendance", kind: "number", required: true, min: 0 },
    { key: "meetings_held", label: "Meetings held", kind: "number", min: 0 },
    { key: "officers_filled", label: "Officer seats filled", kind: "number", required: true, min: 0 },
    { key: "officers_total", label: "Officer seats total", kind: "number", min: 1 },
    { key: "funds_raised", label: "Funds raised ($)", kind: "number", min: 0 },
    { key: "volunteer_hours", label: "Volunteer hours", kind: "number", min: 0 },
  ],
};

const MIN_ROLE: Partial<Record<PostTypeKey, string>> = {
  RFI: "COUNTY",
  SURVEY: "CLUB_OFFICER",
  POSITION_PAPER: "CLUB_OFFICER",
  CLUB_HEALTH: "CLUB_OFFICER",
};

const PICK_ORDER: PostTypeKey[] = [
  "CONDITION_REPORT", "IMPACT_STORY", "OPPOSITION", "DISCUSSION", "COMMUNITY_KNOWLEDGE", "HOWTO",
  "SURVEY", "POSITION_PAPER", "CLUB_HEALTH", "RFI",
];

type Q = { kind: "single" | "multi" | "scale" | "text"; prompt: string; options: string[] };

function SurveyBuilder({ questions, onChange }: { questions: Q[]; onChange: (q: Q[]) => void }) {
  const update = (i: number, patch: Partial<Q>) => onChange(questions.map((q, j) => (j === i ? { ...q, ...patch } : q)));
  return (
    <div className="space-y-3">
      {questions.map((q, i) => (
        <div key={i} className="rounded-lg border border-line-strong p-3" style={{ background: "var(--surface-2)" }}>
          <div className="flex gap-2">
            <span className="font-mono text-sm font-bold">{i + 1}.</span>
            <input className="input !py-1.5" placeholder="Question" value={q.prompt} onChange={(e) => update(i, { prompt: e.target.value })} required minLength={3} />
            <select className="input !w-auto !py-1.5" value={q.kind} onChange={(e) => update(i, { kind: e.target.value as Q["kind"] })} aria-label="Question type">
              <option value="single">One choice</option>
              <option value="multi">Many choices</option>
              <option value="scale">1–5 scale</option>
              <option value="text">Free text</option>
            </select>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange(questions.filter((_, j) => j !== i))} aria-label="Remove question" disabled={questions.length === 1}>
              <Trash2 size={14} />
            </button>
          </div>
          {(q.kind === "single" || q.kind === "multi") && (
            <div className="mt-2 space-y-1.5 pl-6">
              {q.options.map((o, k) => (
                <div key={k} className="flex gap-2">
                  <input className="input !py-1 text-sm" value={o} placeholder={`Option ${k + 1}`}
                    onChange={(e) => update(i, { options: q.options.map((x, m) => (m === k ? e.target.value : x)) })} />
                  <button type="button" className="btn btn-ghost btn-sm" aria-label="Remove option"
                    onClick={() => update(i, { options: q.options.filter((_, m) => m !== k) })}>
                    <Minus size={14} />
                  </button>
                </div>
              ))}
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => update(i, { options: [...q.options, ""] })}>
                <Plus size={14} /> Add option
              </button>
            </div>
          )}
        </div>
      ))}
      <button type="button" className="btn btn-sm" onClick={() => onChange([...questions, { kind: "single", prompt: "", options: ["", ""] }])}>
        <Plus size={14} /> Add question
      </button>
    </div>
  );
}

function Labeled({ label, htmlFor, children, help }: { label: string; htmlFor: string; children: ReactNode; help?: string }) {
  return (
    <div>
      <label className="label" htmlFor={htmlFor}>{label}</label>
      {children}
      {help && <p className="mt-1 text-xs text-muted">{help}</p>}
    </div>
  );
}

export function SubmitView() {
  const sp = useSearchParams();
  const router = useRouter();
  const qc = useQueryClient();
  const { data: me, isPending: meLoading } = useMe();
  // Dropdown options come from cached queries; render the form only after hydration so server and client match.
  const hydrated = useHydrated();
  const mine = useMyCommunities(!!me);
  const all = useCommunities();
  const counties = useQuery({ queryKey: ["counties"], queryFn: () => api<County[]>("/geo/counties") });

  const [type, setType] = useState<PostTypeKey>((sp.get("type") as PostTypeKey) || "CONDITION_REPORT");
  const [community, setCommunity] = useState(sp.get("community") ?? "");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [county, setCounty] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [structured, setStructured] = useState<Record<string, unknown>>({ severity: "medium", trend: "stable" });
  const [questions, setQuestions] = useState<Q[]>([{ kind: "single", prompt: "", options: ["", ""] }]);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  const communityOptions = useMemo(() => {
    const seen = new Set<string>();
    const list: Community[] = [];
    for (const c of [...(mine.data ?? []), ...(all.data ?? [])]) if (!seen.has(c.slug) && seen.add(c.slug)) list.push(c);
    return list;
  }, [mine.data, all.data]);
  const chosenCommunity = community || mine.data?.find((c) => c.kind === "CLUB")?.slug || communityOptions[0]?.slug || "";

  if (!hydrated) return <div className="card mx-auto h-96 max-w-3xl animate-pulse" />;
  if (!meLoading && !me)
    return (
      <EmptyState title="Sign in to post">
        <Link href="/login?next=/submit" className="btn btn-primary mt-2">Sign in</Link>
      </EmptyState>
    );

  const locked = (t: PostTypeKey) => MIN_ROLE[t] && !hasRole(me?.role, MIN_ROLE[t]!) && !(MIN_ROLE[t] === "CLUB_OFFICER");
  const setField = (k: string, v: unknown) => setStructured((s) => ({ ...s, [k]: v }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const s: Record<string, unknown> = {};
    for (const f of FIELDS[type] ?? []) {
      let v = structured[f.key];
      if (v === "" || v === undefined) continue;
      if (f.kind === "number") v = Number(v);
      if (f.kind === "month") v = `${v}-01`;
      s[f.key] = v;
    }
    if (type === "SURVEY") s.questions = questions.map((q) => ({ ...q, options: q.options.filter((o) => o.trim()) }));
    try {
      const post = await api<Post>("/posts", {
        method: "POST",
        json: {
          community_slug: chosenCommunity, type, title, body, issue_tags: tags,
          county_fips: county || null, anonymous, structured: s,
        },
      });
      qc.invalidateQueries({ queryKey: ["feed"] });
      router.push(type === "SURVEY" && post.survey_id ? `/surveys/${post.survey_id}` : `/post/${post.id}`);
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };

  const meta = POST_TYPES[type];
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Create a post" subtitle="Structured posts roll up automatically into dashboards, maps and AI briefs." />
      <form onSubmit={submit} className="space-y-5">
        <section className="card p-4 sm:p-5">
          <h2 className="mb-3 font-bold">What are you sharing?</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {PICK_ORDER.map((t) => {
              const m = POST_TYPES[t];
              const Icon = m.icon;
              const isLocked = locked(t);
              return (
                <button
                  type="button"
                  key={t}
                  disabled={!!isLocked}
                  onClick={() => setType(t)}
                  className={clsx(
                    "flex items-start gap-3 rounded-lg border p-3 text-left transition-all",
                    type === t ? "border-blue" : "border-line hover:border-line-hover",
                    isLocked && "opacity-50",
                  )}
                  style={{ background: type === t ? m.bg : "var(--surface)" }}
                  aria-pressed={type === t}
                >
                  <span className="mt-0.5 rounded-lg border border-line-strong bg-surface p-1"><Icon size={16} /></span>
                  <span>
                    <span className="flex items-center gap-1.5 font-semibold">
                      {m.label} {isLocked && <Lock size={12} />}
                    </span>
                    <span className="block text-xs text-muted">{m.minRole ? `${m.minRole} · ` : ""}{m.blurb}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="card space-y-4 p-4 sm:p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Labeled label="Post to" htmlFor="community">
              <select id="community" className="input" value={chosenCommunity} onChange={(e) => setCommunity(e.target.value)} required>
                {communityOptions.map((c) => (
                  <option key={c.slug} value={c.slug}>d/{c.slug} — {c.name}</option>
                ))}
              </select>
            </Labeled>
            <Labeled label="County (optional)" htmlFor="county" help="Defaults to the community's county.">
              <select id="county" className="input" value={county} onChange={(e) => setCounty(e.target.value)}>
                <option value="">Same as community</option>
                {counties.data?.map((c) => <option key={c.fips} value={c.fips}>{c.name}</option>)}
              </select>
            </Labeled>
          </div>
          <Labeled label="Title" htmlFor="title">
            <input id="title" className="input" required minLength={4} maxLength={300} value={title} onChange={(e) => setTitle(e.target.value)}
              placeholder={type === "CONDITION_REPORT" ? "e.g. Clinic in Huron closing next month" : "A clear, specific headline"} />
          </Labeled>
          <Labeled label={type === "SURVEY" ? "Introduction" : "Details"} htmlFor="body">
            <textarea id="body" className="input min-h-36" value={body} onChange={(e) => setBody(e.target.value)}
              placeholder="What's happening, who's affected, what would help?" />
          </Labeled>

          {(FIELDS[type]?.length ?? 0) > 0 && (
            <div className="rounded-lg border border-line-strong p-4" style={{ background: meta.bg }}>
              <div className="mb-3 text-sm font-bold" style={{ color: meta.fg }}>{meta.label} details</div>
              <div className="grid gap-4 sm:grid-cols-2">
                {FIELDS[type]!.map((f) => {
                  const id = `f-${f.key}`;
                  if (f.kind === "checkbox")
                    return (
                      <label key={f.key} className="flex items-center gap-2 text-sm font-medium sm:col-span-2">
                        <input type="checkbox" className="h-5 w-5 accent-[var(--ds-blue)]" checked={!!structured[f.key]} onChange={(e) => setField(f.key, e.target.checked)} />
                        {f.label}
                      </label>
                    );
                  return (
                    <Labeled key={f.key} label={f.label + (f.required ? " *" : "")} htmlFor={id} help={f.help}>
                      {f.kind === "select" ? (
                        <select id={id} className="input" required={f.required} value={String(structured[f.key] ?? "")} onChange={(e) => setField(f.key, e.target.value)}>
                          <option value="">Choose…</option>
                          {f.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                        </select>
                      ) : (
                        <input id={id} className="input" type={f.kind} required={f.required} min={"min" in f ? f.min : undefined}
                          placeholder={"placeholder" in f ? f.placeholder : undefined}
                          value={String(structured[f.key] ?? "")} onChange={(e) => setField(f.key, e.target.value)} />
                      )}
                    </Labeled>
                  );
                })}
              </div>
            </div>
          )}

          {type === "SURVEY" && (
            <div>
              <div className="label">Questions</div>
              <SurveyBuilder questions={questions} onChange={setQuestions} />
            </div>
          )}

          {type !== "HOWTO" && type !== "CLUB_HEALTH" && (
            <div>
              <div className="label">Issues <span className="font-normal text-muted">(up to 5)</span></div>
              <div className="flex flex-wrap gap-2">
                {ISSUE_TAGS.map((t) => {
                  const on = tags.includes(t);
                  return (
                    <button type="button" key={t} aria-pressed={on}
                      onClick={() => setTags(on ? tags.filter((x) => x !== t) : tags.length < 5 ? [...tags, t] : tags)}
                      className={clsx("chip !px-3 !py-1 !text-sm", on ? "bg-blue text-on-blue" : "bg-surface")}>
                      {t}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {type === "IMPACT_STORY" && (
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" className="h-5 w-5 accent-[var(--ds-blue)]" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} />
              Post anonymously (your name is hidden from everyone)
            </label>
          )}
        </section>

        {error ? <ErrorBox error={error} /> : null}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn" onClick={() => router.back()}>Cancel</button>
          <button className="btn btn-primary" disabled={busy || !chosenCommunity}>{busy ? "Posting…" : "Post"}</button>
        </div>
      </form>
    </div>
  );
}
