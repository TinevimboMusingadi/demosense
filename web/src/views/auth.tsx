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

