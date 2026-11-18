import type { components } from "./api-types";

type S = components["schemas"];
export type Post = S["PostOut"];
export type Feed = S["FeedOut"];
export type Comment = S["CommentOut"];
export type User = S["UserOut"];
export type UserBrief = S["UserBrief"];
export type Community = S["CommunityOut"];
export type CommunityDetail = S["CommunityDetail"];
export type County = S["CountyOut"];
export type Survey = S["SurveyOut"];
export type SurveyQuestion = S["SurveyQuestionOut"];
export type QuestionResult = S["QuestionResult"];
export type Kpi = S["Kpi"];
export type CountyStat = S["CountyStat"];
export type TrendPoint = S["TrendPoint"];
export type Alert = S["AlertOut"];
export type Summary = S["SummaryOut"];
export type ClubHealthRow = S["ClubHealthRow"];
export type EventItem = S["EventOut"];
export type Ticket = S["TicketOut"];
export type PostCreate = S["PostCreate"];

export class ApiError extends Error {
  constructor(
    public status: number,
    public detail: unknown,
  ) {
    super(typeof detail === "string" ? detail : formatDetail(detail));
  }
}

function formatDetail(detail: unknown): string {
  if (Array.isArray(detail)) {
    return detail
      .map((d) => {
        const loc = Array.isArray(d?.loc) ? d.loc.filter((x: unknown) => x !== "body").join(" → ") : "";
        return loc ? `${loc}: ${d.msg}` : d?.msg;
      })
      .join("; ");
  }
  return "Something went wrong";
}

const BASE = "/api";
let refreshing: Promise<boolean> | null = null;

async function refreshSession(): Promise<boolean> {
  refreshing ??= fetch(`${BASE}/auth/refresh`, { method: "POST", credentials: "include" })
    .then((r) => r.ok)
    .catch(() => false)
    .finally(() => {
      setTimeout(() => (refreshing = null), 0);
    });
  return refreshing;
}

type Query = Record<string, string | number | boolean | null | undefined>;

export function qs(params: Query = {}): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

export async function api<T>(path: string, init: RequestInit & { query?: Query; json?: unknown } = {}): Promise<T> {
  const { query, json, ...rest } = init;
  const req = (): Promise<Response> =>
    fetch(`${BASE}${path}${qs(query)}`, {
      credentials: "include",
      ...rest,
      headers: { ...(json !== undefined ? { "content-type": "application/json" } : {}), ...rest.headers },
      body: json !== undefined ? JSON.stringify(json) : rest.body,
    });
  let res = await req();
  // Access tokens are short-lived; transparently rotate the refresh token and retry once.
  if (res.status === 401 && !path.startsWith("/auth/")) {
    if (await refreshSession()) res = await req();
  }
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, body?.detail ?? res.statusText);
  return body as T;
}
