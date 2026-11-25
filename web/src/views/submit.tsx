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
import { useCommunities, useMe, useMyCommunities } from "@/lib/hooks";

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

