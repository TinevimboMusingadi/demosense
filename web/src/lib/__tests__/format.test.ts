import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { compact, initials, pctChange, plural, prettyEnum, timeAgo } from "@/lib/format";

describe("timeAgo", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-29T12:00:00Z"));
  });
  afterEach(() => vi.useRealTimers());

  it.each([
    ["2026-11-29T11:59:30Z", "just now"],
    ["2026-11-29T11:45:00Z", "15m ago"],
    ["2026-11-29T09:00:00Z", "3h ago"],
    ["2026-11-26T12:00:00Z", "3d ago"],
  ])("%s -> %s", (iso, expected) => {
    expect(timeAgo(iso)).toBe(expected);
  });

  it("falls back to a date after 30 days", () => {
    expect(timeAgo("2026-09-01T12:00:00Z")).toMatch(/2026/);
  });
});

describe("pctChange", () => {
  it("computes rounded percentage change", () => {
    expect(pctChange(150, 100)).toBe(50);
    expect(pctChange(50, 100)).toBe(-50);
    expect(pctChange(1, 3)).toBe(-67);
  });
  it("returns null when there is no baseline", () => {
    expect(pctChange(10, 0)).toBeNull();
    expect(pctChange(10, null)).toBeNull();
    expect(pctChange(10)).toBeNull();
  });
});

describe("text helpers", () => {
  it("initials takes the first two words", () => {
    expect(initials("Dana Whitfield")).toBe("DW");
    expect(initials("mei")).toBe("M");
    expect(initials("Luis  Ortega  Ramos")).toBe("LO");
  });
  it("prettyEnum humanises enum values", () => {
    expect(prettyEnum("IN_PROGRESS")).toBe("In progress");
    expect(prettyEnum("medical_provider")).toBe("Medical provider");
  });
  it("plural picks the right word", () => {
    expect(plural(1, "comment")).toBe("1 comment");
    expect(plural(0, "comment")).toBe("0 comments");
    expect(plural(2, "reply", "replies")).toBe("2 replies");
  });
  it("compact abbreviates only large numbers", () => {
    expect(compact(950)).toBe("950");
    expect(compact(25000)).toMatch(/25\s?K/i);
  });
});
