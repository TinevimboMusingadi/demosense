import { describe, expect, it } from "vitest";
import { buildTree, countNodes } from "@/lib/tree";

const c = (id: number, parent_id: number | null = null) => ({ id, parent_id, body: `c${id}` });

describe("buildTree", () => {
  it("nests replies under their parents in order", () => {
    const tree = buildTree([c(1), c(2, 1), c(3, 2), c(4), c(5, 1)]);
    expect(tree.map((n) => n.id)).toEqual([1, 4]);
    expect(tree[0].children.map((n) => n.id)).toEqual([2, 5]);
    expect(tree[0].children[0].children.map((n) => n.id)).toEqual([3]);
    expect(countNodes(tree)).toBe(5);
  });

  it("promotes orphans whose parent is missing to roots", () => {
    const tree = buildTree([c(7, 99), c(8)]);
    expect(tree.map((n) => n.id)).toEqual([7, 8]);
  });

  it("does not mutate the input", () => {
    const input = [c(1), c(2, 1)];
    buildTree(input);
    expect(input[0]).not.toHaveProperty("children");
  });

  it("handles an empty list", () => {
    expect(buildTree([])).toEqual([]);
    expect(countNodes([])).toBe(0);
  });
});
