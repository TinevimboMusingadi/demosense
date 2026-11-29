/** Turn a flat, path-ordered comment list into a nested tree. Orphans (parent missing) become roots. */
export type TreeNode<T> = T & { children: TreeNode<T>[] };

export function buildTree<T extends { id: number; parent_id?: number | null }>(list: T[]): TreeNode<T>[] {
  const byId = new Map<number, TreeNode<T>>();
  const roots: TreeNode<T>[] = [];
  for (const c of list) byId.set(c.id, { ...c, children: [] });
  for (const c of list) {
    const node = byId.get(c.id)!;
    const parent = c.parent_id ? byId.get(c.parent_id) : undefined;
    (parent ? parent.children : roots).push(node);
  }
  return roots;
}

/** Total number of nodes in a tree, including nested replies. */
export function countNodes<T>(nodes: TreeNode<T>[]): number {
  return nodes.reduce((n, c) => n + 1 + countNodes(c.children), 0);
}
