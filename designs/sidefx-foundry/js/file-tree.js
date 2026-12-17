// @ts-check
/**
 * A repository explorer's data tree, derived from the exact flat file inventory it cites. Every leaf keeps the inventory index, so its
 * source pointer stays stable even when folders-first ordering changes how the tree is drawn.
 *
 *   fileTreeOf(paths, order) → [{ kind, name, path, at? , children? }]
 */

/** @typedef {{kind:'file',name:string,path:string,at:number}|{kind:'folder',name:string,path:string,children:TreeNode[]}} TreeNode */

/** @param {string[]} paths @param {string} order @returns {TreeNode[]} */
export function fileTreeOf(paths, order) {
  /** @type {Map<string, any>} */
  const root = new Map();
  for (const [at, p] of paths.entries()) {
    const parts = p.split('/');
    /** @type {Map<string, any>} */
    let siblings = root;
    let parent = '';
    for (const [i, name] of parts.entries()) {
      const full = parent ? `${parent}/${name}` : name;
      const leaf = i === parts.length - 1;
      let node = siblings.get(name);
      if (leaf) {
        if (node) throw new Error(`${p}: a path is both a file and a folder`);
        node = { kind: 'file', name, path: p, at };
        siblings.set(name, node);
      } else {
        if (node?.kind === 'file') throw new Error(`${p}: a file path is also a parent folder`);
        if (!node) { node = { kind: 'folder', name, path: full, children: new Map() }; siblings.set(name, node); }
        siblings = node.children;
        parent = full;
      }
    }
  }
  /** @param {Map<string, any>} nodes @returns {TreeNode[]} */
  const ordered = (nodes) => [...nodes.values()]
    .sort((a, b) => Number(order === 'folders-first-case-insensitive' && a.kind === 'file') - Number(order === 'folders-first-case-insensitive' && b.kind === 'file') || a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }) || a.name.localeCompare(b.name, 'en'))
    .map((n) => n.kind === 'file' ? n : { kind: 'folder', name: n.name, path: n.path, children: ordered(n.children) });
  return ordered(root);
}
