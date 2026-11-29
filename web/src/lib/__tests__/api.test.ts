import { afterEach, describe, expect, it, vi } from "vitest";
import { api, ApiError, qs } from "@/lib/api";
import { hasRole, POST_TYPES, TAG_COLORS, ISSUE_TAGS } from "@/lib/constants";

describe("qs", () => {
  it("drops empty values and encodes the rest", () => {
    expect(qs({ a: 1, b: "", c: undefined, d: null, e: "x y", f: false })).toBe("?a=1&e=x+y&f=false");
    expect(qs({})).toBe("");
  });
});

describe("ApiError", () => {
  it("formats FastAPI validation errors readably", () => {
    const err = new ApiError(422, [
      { loc: ["body", "title"], msg: "String should have at least 4 characters" },
      { loc: ["body", "structured", "severity"], msg: "Input should be 'low'" },
    ]);
    expect(err.message).toBe("title: String should have at least 4 characters; structured → severity: Input should be 'low'");
  });
  it("uses string details as-is", () => {
    expect(new ApiError(403, "Not allowed").message).toBe("Not allowed");
  });
});

describe("api()", () => {
  afterEach(() => vi.unstubAllGlobals());

  const json = (status: number, body: unknown) =>
    new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

  it("sends JSON and query strings through the /api proxy", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(200, { ok: true }));
    vi.stubGlobal("fetch", fetchMock);
    await api("/posts", { method: "POST", json: { title: "x" }, query: { sort: "new" } });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/posts?sort=new");
    expect(init.body).toBe('{"title":"x"}');
    expect(init.headers["content-type"]).toBe("application/json");
    expect(init.credentials).toBe("include");
  });

  it("refreshes the session once on 401 and retries", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json(401, { detail: "expired" }))
      .mockResolvedValueOnce(new Response(null, { status: 204 })) // /auth/refresh
      .mockResolvedValueOnce(json(200, { id: 1 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(api("/dashboard/kpis")).resolves.toEqual({ id: 1 });
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual(["/api/dashboard/kpis", "/api/auth/refresh", "/api/dashboard/kpis"]);
  });

  it("throws ApiError with the server's detail", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(403, { detail: "Only officers" })));
    await expect(api("/events", { method: "POST", json: {} })).rejects.toMatchObject({ status: 403, message: "Only officers" });
  });

  it("returns undefined for 204", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
    await expect(api("/votes", { method: "POST" })).resolves.toBeUndefined();
  });
});

describe("constants", () => {
  it("hasRole follows the role ladder", () => {
    expect(hasRole("STATE", "COUNTY")).toBe(true);
    expect(hasRole("MEMBER", "CLUB_OFFICER")).toBe(false);
    expect(hasRole("COUNTY", "COUNTY")).toBe(true);
    expect(hasRole(undefined, "MEMBER")).toBe(false);
  });
  it("every issue tag has a chart colour and every post type has a label", () => {
    for (const t of ISSUE_TAGS) expect(TAG_COLORS[t]).toBeTruthy();
    expect(Object.keys(POST_TYPES)).toHaveLength(10);
  });
});
