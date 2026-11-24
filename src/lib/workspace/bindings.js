// @ts-check
/**
 * The workspace engine reads through its host. The app supplies contracted paths and
 * the design server supplies draft files. Neither is a dependency of the engine.
 * @typedef {{
 *   layer: any, words: any, blocks: Record<string, any>, workspaces: Record<string, any>,
 *   choices: Record<string, any>, diagrams: Set<string>, read: (file: string) => any,
 *   readFolder: (dir: string) => Record<string, any>, checkWorkspace: (ws: unknown, file: string) => string[],
 *   iconNames?: readonly string[], icon?: (name: string, cls?: string) => unknown,
 *   languageById?: (id: string) => any, reportStyle?: () => string
 * }} Layer
 */

/** Fill the layer's named copy arguments. @param {string} template @param {Record<string, unknown>} values */
export const fill = (template, values) => template.replace(/\{([a-z][a-zA-Z0-9-]*)\}/g, (m, k) => (values[k] === undefined ? m : String(values[k])));

/**
 * What a workspace reads, read where it lives: a file as it is, a folder as one object by file name, and an index built over another read (every value
 * at a path with * for each member, keyed by one of its members, carrying the holders on its path it asks for).
 * @param {Layer} L @param {any} ws @returns {{ sources: Record<string, any>, found: string[] }}
 */
export function readsOf(L, ws) {
  /** @type {string[]} */
  const found = [];
  /** @type {Record<string, any>} */
  const sources = {};
  for (const [name, r] of Object.entries(/** @type {Record<string, any>} */ (ws.reads ?? {}))) {
    try {
      if (r.file) sources[name] = L.read(r.file);
      else if (r.folder) sources[name] = L.readFolder(r.folder);
    } catch (error) {
      found.push(`reads ${name}: ${/** @type {Error} */ (error).message}`);
    }
  }
  for (const [name, r] of Object.entries(/** @type {Record<string, any>} */ (ws.reads ?? {}))) {
    if (!r.index) continue;
    const built = indexOf(sources, name, r, found);
    if (built) sources[name] = built;
  }
  return { sources, found };
}

/**
 * An index: every value at the read's path (a * for each member of a list or object), keyed by one of its members, each entry {item, ...carried}.
 * @param {Record<string, any>} sources @param {string} name @param {any} r @param {string[]} found
 */
function indexOf(sources, name, r, found) {
  const [src, ...segs] = /** @type {string} */ (r.index).slice(1).split('/');
  const root = sources[src];
  if (root === undefined) { found.push(`reads ${name}: its index reads @${src}, which is no file or folder the workspace reads`); return null; }
  /** @type {[string, number][]} */
  const carries = [];
  for (const [k, v] of Object.entries(/** @type {Record<string, string>} */ (r.carry ?? {}))) {
    const [csrc, ...csegs] = v.slice(1).split('/');
    if (csrc !== src || csegs.length >= segs.length || csegs.some((s, i) => s !== segs[i])) { found.push(`reads ${name}: carry ${k} (${v}) is no shorter path of its index ${r.index}`); continue; }
    carries.push([k, csegs.length]);
  }
  /** @type {Record<string, any>} */
  const out = {};
  /** @param {any} value @param {number} i @param {any[]} holders */
  const walk = (value, i, holders) => {
    if (value === undefined || value === null) return;
    if (i === segs.length) {
      const key = typeof value === 'object' ? value[r.key] : undefined;
      if (key === undefined) { found.push(`reads ${name}: a value at ${r.index} has no ${r.key}`); return; }
      if (Object.hasOwn(out, key)) { found.push(`reads ${name}: ${r.key} ${key} is found twice at ${r.index}`); return; }
      /** @type {Record<string, any>} */
      const entry = { item: value };
      for (const [k, depth] of carries) entry[k] = holders[depth];
      out[key] = entry;
      return;
    }
    const seg = segs[i];
    if (seg === '*') {
      const members = Array.isArray(value) ? value : typeof value === 'object' ? Object.values(value) : [];
      for (const m of members) walk(m, i + 1, [...holders, m]);
    } else if (typeof value === 'object') {
      walk(value[seg], i + 1, [...holders, value[seg]]);
    }
  };
  walk(root, 0, [root]);
  return out;
}
