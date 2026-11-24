"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Logo, ShapeCluster } from "@/components/shapes";
import { ErrorBox } from "@/components/ui";
import { api, type County, type User } from "@/lib/api";

const DEMO = [
  { email: "demo@demosense.org", label: "State leader" },
  { email: "county@demosense.org", label: "County chair (Fresno)" },
  { email: "officer@demosense.org", label: "Club officer (Oakland)" },
  { email: "member@demosense.org", label: "Member (Redding)" },
];

function AuthFrame({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto grid max-w-4xl gap-6 md:grid-cols-[1fr_1.1fr]">
      <div className="card dot-grid relative hidden flex-col justify-between overflow-hidden p-6 md:flex" style={{ background: "var(--ds-pale)" }}>
        <Logo />
        <div>
          <h2 className="text-3xl leading-tight font-bold tracking-tight">
            Nobody gets ignored because their data wasn&apos;t important enough.
          </h2>
          <p className="mt-3 text-muted">
            File once. Your club, county and state see it instantly — summarised, mapped and ready to act on.
          </p>
        </div>
        <ShapeCluster className="h-28 w-44 self-end" />
      </div>
      <div className="card p-6 sm:p-8">
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        <p className="mt-1 mb-5 text-sm text-muted">{subtitle}</p>
        {children}
      </div>
    </div>
  );
}

export function LoginView() {
  const router = useRouter();
  const sp = useSearchParams();
  const qc = useQueryClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  const login = async (e?: FormEvent, creds?: { email: string; password: string }) => {
    e?.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const me = await api<User>("/auth/login", { method: "POST", json: creds ?? { email, password } });
      qc.setQueryData(["me"], me);
      qc.invalidateQueries();
      router.push(sp.get("next") ?? "/");
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthFrame title="Sign in" subtitle="Welcome back to DemoSense.">
      <form onSubmit={login} className="space-y-4">
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" className="input" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input id="password" className="input" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {error ? <ErrorBox error={error} /> : null}
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
      </form>
      <p className="mt-4 text-sm text-muted">
        New here? <Link href="/register" className="font-semibold text-blue hover:underline">Create an account</Link>
      </p>
      <div className="mt-6 rounded-2xl border-2 border-dashed border-line p-4">
        <div className="mb-2 text-xs font-bold tracking-wider text-muted uppercase">Try a demo account</div>
        <div className="grid gap-2 sm:grid-cols-2">
          {DEMO.map((d) => (
            <button key={d.email} className="btn btn-sm justify-start" disabled={busy}
              onClick={() => login(undefined, { email: d.email, password: "demosense" })}>
              {d.label}
            </button>
          ))}
        </div>
      </div>
    </AuthFrame>
  );
}

export function RegisterView() {
  const router = useRouter();
  const qc = useQueryClient();
  const counties = useQuery({ queryKey: ["counties"], queryFn: () => api<County[]>("/geo/counties") });
  const [form, setForm] = useState({ name: "", email: "", password: "", county_fips: "" });
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const me = await api<User>("/auth/register", { method: "POST", json: { ...form, county_fips: form.county_fips || null } });
      qc.setQueryData(["me"], me);
      router.push("/settings?welcome=1");
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm({ ...form, [k]: e.target.value });
  return (
    <AuthFrame title="Join DemoSense" subtitle="Your county links your reports to the right leaders.">
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="label" htmlFor="name">Full name</label>
          <input id="name" className="input" required minLength={2} value={form.name} onChange={set("name")} autoComplete="name" />
        </div>
        <div>
          <label className="label" htmlFor="remail">Email</label>
          <input id="remail" className="input" type="email" required value={form.email} onChange={set("email")} autoComplete="email" />
        </div>
        <div>
          <label className="label" htmlFor="rpw">Password <span className="font-normal text-muted">(8+ characters)</span></label>
          <input id="rpw" className="input" type="password" required minLength={8} value={form.password} onChange={set("password")} autoComplete="new-password" />
        </div>
        <div>
          <label className="label" htmlFor="county">County</label>
          <select id="county" className="input" value={form.county_fips} onChange={set("county_fips")}>
            <option value="">Choose your county…</option>
            {counties.data?.map((c) => (
              <option key={c.fips} value={c.fips}>{c.name}</option>
            ))}
          </select>
        </div>
        {error ? <ErrorBox error={error} /> : null}
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? "Creating…" : "Create account"}</button>
      </form>
      <p className="mt-4 text-sm text-muted">
        Already a member? <Link href="/login" className="font-semibold text-blue hover:underline">Sign in</Link>
      </p>
    </AuthFrame>
  );
}
