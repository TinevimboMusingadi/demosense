import {
  AlertTriangle,
  BookOpen,
  ClipboardList,
  FileText,
  HeartPulse,
  Landmark,
  Megaphone,
  MessageCircle,
  MessageSquareQuote,
  Search,
  type LucideIcon,
} from "lucide-react";

export type PostTypeKey =
  | "CONDITION_REPORT"
  | "CLUB_HEALTH"
  | "IMPACT_STORY"
  | "POSITION_PAPER"
  | "SURVEY"
  | "OPPOSITION"
  | "RFI"
  | "HOWTO"
  | "COMMUNITY_KNOWLEDGE"
  | "DISCUSSION";

export const POST_TYPES: Record<
  PostTypeKey,
  { label: string; short: string; icon: LucideIcon; bg: string; fg: string; blurb: string; minRole?: string }
> = {
  CONDITION_REPORT: {
    label: "Condition report",
    short: "Report",
    icon: AlertTriangle,
    bg: "var(--t-sky)",
    fg: "var(--f-sky)",
    blurb: "Something happening locally that leadership should know about.",
  },
  IMPACT_STORY: {
    label: "Impact story",
    short: "Story",
    icon: MessageSquareQuote,
    bg: "var(--t-red)",
    fg: "var(--f-red)",
    blurb: "A personal account — mistreatment by an employer, insurer or provider, or how a policy affected you.",
  },
  OPPOSITION: {
    label: "Opposition sighting",
    short: "Opposition",
    icon: Megaphone,
    bg: "var(--t-purple)",
    fg: "var(--f-purple)",
    blurb: "Attack mail, misleading ads, voter suppression or campaign conduct you've seen.",
  },
  SURVEY: {
    label: "Survey",
    short: "Survey",
    icon: ClipboardList,
    bg: "var(--t-sky)",
    fg: "var(--f-sky)",
    blurb: "Ask members questions; answers roll up automatically by county.",
    minRole: "Club officers & up",
  },
  RFI: {
    label: "Request for information",
    short: "RFI",
    icon: Search,
    bg: "var(--ds-pale)",
    fg: "var(--ds-blue)",
    blurb: "Officials and staff asking members for stories and local facts.",
    minRole: "County leaders & up",
  },
  POSITION_PAPER: {
    label: "Position paper",
    short: "Position",
    icon: FileText,
    bg: "var(--t-blue)",
    fg: "var(--ds-blue)",
    blurb: "A committee or caucus position on a policy topic.",
    minRole: "Club officers & up",
  },
  CLUB_HEALTH: {
    label: "Club health report",
    short: "Club health",
    icon: HeartPulse,
    bg: "var(--t-blue)",
    fg: "var(--ds-blue)",
    blurb: "Monthly membership, attendance, officers, fundraising and volunteer hours.",
    minRole: "Club officers",
  },
  HOWTO: {
    label: "How-to guide",
    short: "How-to",
    icon: BookOpen,
    bg: "var(--t-sky)",
    fg: "var(--f-sky)",
    blurb: "Canvassing scripts, GOTV checklists, meeting tips — share what works.",
  },
  COMMUNITY_KNOWLEDGE: {
    label: "Community knowledge",
    short: "Local know-how",
    icon: Landmark,
    bg: "var(--t-steel)",
    fg: "var(--text)",
    blurb: "Local history, major employers, landmarks and culture candidates should know.",
  },
  DISCUSSION: {
    label: "Discussion",
    short: "Discussion",
    icon: MessageCircle,
    bg: "var(--surface-2)",
    fg: "var(--text)",
    blurb: "Open conversation with your club, county or caucus.",
  },
};

export const ISSUE_TAGS = [
  "Economy",
  "Health care",
  "Schools",
  "Local business",
  "Jobs & workforce",
  "Infrastructure",
  "Housing",
  "Voting rights",
  "Environment",
  "Other",
] as const;

// Categorical chart palette: the validated 8-slot order (see globals.css --series-N), assigned to
// issues in a fixed order so an issue keeps its colour on every chart. Remaining issues fold into Other.
export const TAG_COLORS: Record<string, string> = {
  Economy: "var(--series-1)",
  "Health care": "var(--series-2)",
  Schools: "var(--series-3)",
  "Local business": "var(--series-4)",
  "Jobs & workforce": "var(--series-5)",
  Infrastructure: "var(--series-6)",
  Housing: "var(--series-7)",
  "Voting rights": "var(--series-8)",
  Environment: "var(--series-other)",
  Other: "var(--series-other)",
};

// Single-hue sequential ramp for magnitude on the county map (low -> high; dark mode has its own steps).
export const SEQ_RAMP = [1, 2, 3, 4, 5, 6, 7].map((i) => `var(--seq-${i})`);

export const SEVERITY: Record<string, { label: string; bg: string; fg: string }> = {
  low: { label: "Low", bg: "var(--t-blue)", fg: "var(--ds-blue)" },
  medium: { label: "Medium", bg: "var(--t-warn)", fg: "var(--f-warn)" },
  high: { label: "High", bg: "var(--t-orange)", fg: "var(--f-orange)" },
  critical: { label: "Critical", bg: "var(--flag-red)", fg: "#ffffff" },
};

export const ROLE_LABELS: Record<string, string> = {
  MEMBER: "Member",
  CLUB_OFFICER: "Club officer",
  COUNTY: "County leader",
  STATE: "State leader",
  NATIONAL: "National",
  ADMIN: "Admin",
};

export const ROLE_RANK = ["MEMBER", "CLUB_OFFICER", "COUNTY", "STATE", "NATIONAL", "ADMIN"];
export const hasRole = (role: string | undefined, min: string) =>
  !!role && ROLE_RANK.indexOf(role) >= ROLE_RANK.indexOf(min);
