// @ts-check
/**
 * How a repository is read into circuits, by rule: one reader for every language and framework, whose only knowledge of either is the data
 * of its profiles (data/profiles: each rule a kind of construct, the pattern that recognizes it, and the profile revision that added it).
 * Nothing here names a language, a framework, a file or a construct of one repository. The more rules a profile holds, the more of a
 * repository is read by rule and the less by the model; a model's reading that parity confirms becomes a rule (data/transform.json ratchet).
 * Pure: the bundle (scripts/bundle.mjs) reads each repository with it, and the pages and the checks draw and hold what it found.
 *
 *   readRepo(R, files, profiles, programs, n)   the repository at its revision n: which profiles apply and at what revision, where the code is
 *                                               entered, the members two or more entries reach, the call graph, and each program's constructs
 *                                               read by rule or left to the model
 *   rulesAt(profile, n)                         a profile's rules at its revision n
 *   shapeOf(node, shape)                        whether an SEJ tree is a shape with holes (data/transform.json rounding), and what fills each
 */

/** A profile's rules at its revision n: those it added at n or before. @param {any} profile @param {number} n */
export const rulesAt = (profile, n) => profile.rules.filter((/** @type {any} */ r) => (r.since ?? 1) <= n);

/** @param {string} file */
const extOf = (file) => { const m = /\.[A-Za-z0-9]+$/.exec(file); return m ? m[0].toLowerCase() : ''; };
/** @param {string} source */
const re = (source, flags = 'm') => new RegExp(source, flags);
/**
 * A call's arguments, from just past its opening parenthesis to the one that closes it (strings and nested brackets skipped), each trimmed,
 * and the text that follows it.
 * @param {string} body @param {number} at
 */
function argumentsAt(body, at) {
  const args = [];
  let depth = 0, start = at, i = at;
  for (; i < body.length; i++) {
    const c = body[i];
    if (c === "'" || c === '"' || c === '`') { const q = c; for (i++; i < body.length && body[i] !== q; i++) if (body[i] === '\\') i++; continue; }
    if (c === '(' || c === '[' || c === '{') depth++;
    else if (c === ')' || c === ']' || c === '}') { if (!depth) break; depth--; }
    else if (c === ',' && !depth) { args.push(body.slice(start, i).trim()); start = i + 1; }
  }
  args.push(body.slice(start, i).trim());
  return { args: args.filter(Boolean), after: body.slice(i + 1, i + 40) };
}
/** The line a position of a text is on, counted from 1. @param {string} text @param {number} at */
const lineAt = (text, at) => text.slice(0, at).split('\n').length;

/** Whether a profile reads a file: its extension, and the build that declares it where the profile names one. @param {any} P @param {string} file */
const reads = (P, file) => P.applies.extensions.includes(extOf(file));
/** A path with its . and .. segments resolved. @param {string} p */
const normal = (p) => p.split('/').reduce((/** @type {string[]} */ out, seg) => (seg === '..' ? out.slice(0, -1) : seg === '.' || !seg ? out : [...out, seg]), []).join('/');
/** The names a member is handed, from its parameter list: each name, its default and any destructuring left out. @param {string | undefined} list */
const paramsOf = (list) => [...String(list ?? '').replace(/=[^,]*/g, '').matchAll(/[A-Za-z_$][\w$]*/g)].map((m) => m[0]);
/** A name as a regular expression matches it. @param {string} n */
const lit = (n) => n.split('$').join('\\$');

/**
 * Where a block that begins at a position ends, by the language's way of closing one (a profile's blocks): with braces, at the first ; outside
 * every bracket, or at the brace that closes the first one opened outside every bracket, quoted text, comments and patterns skipped; with
 * indentation, before the first line after it indented no deeper than the line it begins on.
 * @param {string} text @param {number} at @param {string} blocks @returns {number}
 */
function blockEnd(text, at, blocks) {
  if (blocks === 'indent') {
    const start = text.lastIndexOf('\n', at) + 1, depth = /^[ \t]*/.exec(text.slice(start))?.[0].length ?? 0;
    let i = text.indexOf('\n', at);
    while (i >= 0 && i < text.length) {
      const next = text.indexOf('\n', i + 1), line = text.slice(i + 1, next < 0 ? text.length : next);
      if (line.trim() && (/^[ \t]*/.exec(line)?.[0].length ?? 0) <= depth) return i + 1;
      if (next < 0) break;
      i = next;
    }
    return text.length;
  }
  let depth = 0, body = false;
  for (let i = at; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '/' && text[i + 1] === '/') { i = text.indexOf('\n', i); if (i < 0) return text.length; continue; }
    if (ch === '/' && text[i + 1] === '*') { i = text.indexOf('*/', i + 2) + 1; if (i <= 0) return text.length; continue; }
    if (ch === '"' || ch === "'" || ch === '`') { i += 1; while (i < text.length && text[i] !== ch) i += text[i] === '\\' ? 2 : 1; continue; }
    // A pattern written between slashes, where a value may begin: skipped to its closing slash, its classes included.
    if (ch === '/' && /(?:[(,=:[!&|?{};]|\breturn)\s*$|^\s*$/.test(text.slice(Math.max(at, i - 40), i))) {
      let cls = false;
      for (i += 1; i < text.length && text[i] !== '\n' && (cls || text[i] !== '/'); i += 1) { if (text[i] === '\\') i += 1; else if (text[i] === '[') cls = true; else if (text[i] === ']') cls = false; }
      continue;
    }
    if (ch === '(' || ch === '[' || ch === '{') { if (depth === 0 && ch === '{') body = true; depth += 1; }
    else if (ch === ')' || ch === ']' || ch === '}') { depth -= 1; if (depth === 0 && ch === '}' && body) return i + 1; }
    else if (ch === ';' && depth === 0) return i + 1;
  }
  return text.length;
}

/**
 * Whether an SEJ tree is a shape: every node of the shape is the tree's, and each hole is filled the same wherever it stands.
 * @param {any} node @param {any} shape @param {Record<string, string>} [bound] what fills each hole so far, as JSON
 * @returns {Record<string, any> | null} what fills each hole, or null where it isn't the shape
 */
export function shapeOf(node, shape, bound = {}) {
  const walk = (/** @type {any} */ a, /** @type {any} */ s) => {
    if (s && typeof s === 'object' && !Array.isArray(s) && typeof s.hole === 'string' && Object.keys(s).length === 1) {
      const j = JSON.stringify(a);
      if (s.hole in bound) return bound[s.hole] === j;
      bound[s.hole] = j;
      return true;
    }
    if (Array.isArray(s)) return Array.isArray(a) && a.length === s.length && s.every((x, i) => walk(a[i], x));
    if (s && typeof s === 'object') return !!a && typeof a === 'object' && !Array.isArray(a) && Object.keys(s).length === Object.keys(a).length && Object.keys(s).every((k) => walk(a[k], s[k]));
    return a === s;
  };
  return walk(node, shape) ? Object.fromEntries(Object.entries(bound).map(([k, v]) => [k, JSON.parse(v)])) : null;
}

/**
 * The repository at its revision n, read: the profiles that apply and the revision each is at, every place the code is entered and the member
 * it enters, the call graph between the repository's own members, the members two or more entries reach (each a capability its callers bind),
 * and every construct of every program, read by a rule of its kind whose pattern holds its lines, by the reader's own call graph, or left to
 * the model.
 * @param {any} R the repository (data/repos) @param {Record<string, string>} files every file's text, by its path from the design
 * @param {Record<string, any>} profiles every profile, by id @param {Record<string, any>} programs the repository's programs, by id @param {number} n
 * @param {any} [T] what holds for every language (data/transform.json): its effects say which keep a member code and which are carried
 */
export function readRepo(R, files, profiles, programs, n, T = { effects: {} }) {
  const rev = R.revisions.find((/** @type {any} */ r) => r.n === n) ?? R.revisions.at(-1);
  const paths = Object.keys(files).sort();
  // The profiles that apply: one that reads some file, and whose build, where it names one, declares it.
  const build = files[`${R.root}/${R.build}`] ?? '';
  /** How a file's blocks close: the language's, from the profile that reads it and says. @param {string} file */
  const blocksOf = (file) => applied.find((P) => P.blocks && reads(P, file))?.blocks ?? 'braces';
  const applied = Object.values(profiles).filter((P) => paths.some((f) => reads(P, f)) && (!P.applies.build || (P.applies.build.file === R.build && build.includes(P.applies.build.declares))));
  const at = Object.fromEntries(applied.map((P) => [P.id, rev.profiles?.[P.id] ?? P.revisions.at(-1).n]));
  /** Every rule of the applied profiles at their revisions that reads a file, with its profile. @param {string} file */
  const rulesFor = (file) => applied.filter((P) => reads(P, file)).flatMap((P) => rulesAt(P, at[P.id]).map((/** @type {any} */ r) => ({ ...r, profile: P.id })));
  /** @param {string} file @param {string} role */
  const structure = (file, role) => rulesFor(file).filter((r) => r.kind === 'structure' && r.role === role);
  /** Every match of a structure role in a file, each with its line, its words and named groups. @param {string} file @param {string} role @returns {any[]} */
  const found = (file, role) => structure(file, role).flatMap((r) => [...files[file].matchAll(re(r.match, 'gm'))].map((m) => ({ at: m.index ?? 0, line: lineAt(files[file], (m.index ?? 0) + m[0].length - m[0].trimStart().length), ...(m.groups ?? {}), rule: `${r.profile}/${r.id}`, words: m[0].trim() })));

  // Types: each a repository's own, qualified by the namespace its file declares.
  /** @type {Map<string, string>} simple name → qualified name */
  const types = new Map();
  /** @type {Record<string, { at: number, to: number, name: string }[]>} each file's declarations, each with where its block ends */
  const declared = {};
  for (const f of paths) {
    const ns = found(f, 'package')[0]?.name;
    declared[f] = found(f, 'declares').map((d) => ({ at: d.at, to: blockEnd(files[f], d.at, blocksOf(f)), name: ns ? `${ns}.${d.name}` : d.name }));
    for (const d of declared[f]) if (!types.has(d.name.split('.').pop() ?? d.name)) types.set(d.name.split('.').pop() ?? d.name, d.name);
  }
  // A file a profile reads as one unit (a module): the file is what its members belong to, named by its path in the repository.
  /** @param {string} f */
  const unitOf = (f) => (applied.some((P) => P.units === 'file' && reads(P, f)) ? f.slice(R.root.length + 1).replace(/\.[A-Za-z0-9]+$/, '') : null);
  for (const f of paths) { const u = unitOf(f); if (u) declared[f] = [{ at: 0, to: files[f].length, name: u }]; }
  /** The type a position of a file is inside: the innermost declaration whose block holds it. @param {string} f @param {number} pos */
  const typeAt = (f, pos) => (declared[f] ?? []).filter((d) => d.at <= pos && pos < d.to).sort((a, b) => b.at - a.at)[0]?.name ?? null;
  // What each file imports: every name it binds to a member another file of the repository declares.
  /** @type {Record<string, Map<string, string>>} file → local name → member */
  const imported = {};
  for (const f of paths) {
    imported[f] = new Map();
    for (const x of found(f, 'imports')) {
      const to = normal(`${f.slice(0, f.lastIndexOf('/'))}/${x.from}`), u = files[to] ? unitOf(to) : null;
      if (u) imported[f].set(x.name, `${u}.${x.export ?? x.name}`);
    }
  }

  // Members: each begins where a member rule finds it and ends where its block does.
  /** @type {{ key: string, unit: string, name: string, file: string, line: number, end: number, at: number, to: number, params: string[], head: string, rule: string }[]} */
  const members = [];
  // A file a profile names a test is the repository's own check, never code a capability stands in for.
  /** @param {string} f */
  const testOf = (f) => applied.some((P) => P.tests && reads(P, f) && re(P.tests, '').test(f));
  for (const f of paths.filter((x) => !testOf(x))) {
    const ms = found(f, 'member').sort((a, b) => a.at - b.at);
    for (const m of ms) {
      const t = typeAt(f, m.at);
      if (!t) continue;
      const to = blockEnd(files[f], m.at, blocksOf(f));
      members.push({ key: `${t}.${m.name}`, unit: t, name: m.name, file: f, line: m.line, end: lineAt(files[f], to), at: m.at, to, params: paramsOf(m.params ?? m.param), head: m.words, rule: m.rule });
    }
  }
  const memberKeys = new Set(members.map((m) => m.key));
  // Calls between the repository's own members: a call on a collaborator the file holds, of a type the repository declares; or a call by a
  // name alone, of a member the file imports or one its own unit declares.
  /** @type {Record<string, Set<string>>} */
  const calls = {};
  // How each call is made, for an effect that is carried only so: whether the caller keeps the whole of what it answers (bound to a name or
  // spread into its own, never one part of it read), and whether it hands one of its own parameters on to it whole.
  /** @type {Record<string, Record<string, { whole: boolean, handed: boolean }>>} */
  const how = {};
  for (const m of members) {
    const held = new Map(found(m.file, 'holds').map((h) => [h.name, types.get(String(h.type).split('.').pop() ?? '') ?? null]));
    const body = files[m.file].slice(m.at, m.to);
    /** @param {any} g */
    const callee = (g) => (g?.member ? (held.get(g.name ?? '') ? `${held.get(g.name ?? '')}.${g.member}` : null) : imported[m.file].get(g?.name ?? '') ?? `${m.unit}.${g?.name}`);
    const sites = structure(m.file, 'calls').flatMap((r) => [...body.matchAll(re(r.match, 'gm'))]).map((x) => ({ k: callee(x.groups), at: (x.index ?? 0) + x[0].length })).filter((x) => x.k && x.k !== m.key && memberKeys.has(x.k));
    calls[m.key] = new Set(sites.map((x) => String(x.k)));
    how[m.key] = {};
    for (const x of sites) {
      const { args, after } = argumentsAt(body, x.at), h = (how[m.key][String(x.k)] ??= { whole: false, handed: false });
      h.whole ||= !/^\s*(?:\?\.|\.|\[)/.test(after);
      h.handed ||= args.some((a) => m.params.includes(a));
    }
  }

  // What each member does besides answering: each effect a rule finds in it (data/transform.json effects), {params} in a rule's pattern its
  // own parameters and {role} each name that structure role finds in its file; then what each member it calls carries to it, until nothing
  // more is carried (data/transform.json effects carries: always, or only where the call keeps its whole answer, or hands it a parameter).
  // A member none of whose effects keeps it code is one a capability can stand in for: what SEJ says with its declared operators keeps nothing.
  /** @type {Record<string, { effect: string, rule: string, via?: string }[]>} */
  const effects = {};
  for (const m of members) {
    const body = files[m.file].slice(m.at, m.to);
    effects[m.key] = rulesFor(m.file).filter((r) => r.kind === 'effect').flatMap((r) => {
      let ok = true;
      const source = r.match.replace(/\{([a-z]+)\}/g, (/** @type {string} */ _, /** @type {string} */ role) => {
        const names = role === 'params' ? m.params : found(m.file, role).map((x) => x.name);
        if (!names.length) ok = false;
        return `(?:${names.map(lit).join('|')})`;
      });
      return ok && re(source).test(body) ? [{ effect: r.effect, rule: `${r.profile}/${r.id}` }] : [];
    }).filter((e, i, all) => all.findIndex((x) => x.effect === e.effect) === i);
  }
  for (let more = true; more;) {
    more = false;
    for (const m of members) for (const k of calls[m.key]) for (const e of effects[k]) {
      const c = T.effects[e.effect]?.carries;
      if (!c || (c === 'answer' && !how[m.key][k]?.whole) || (c === 'handed' && !how[m.key][k]?.handed) || effects[m.key].some((x) => x.effect === e.effect)) continue;
      effects[m.key].push({ effect: e.effect, rule: e.rule, via: e.via ?? k });
      more = true;
    }
  }
  /** @type {Record<string, string[]>} member → the members that call it */
  const callers = {};
  for (const [k, v] of Object.entries(calls)) for (const c of v) (callers[c] ??= []).push(k);
  // A member is weighed only where the profiles that read its file hold effect rules: without them nothing says what it does.
  const verdicts = members.filter((m) => rulesFor(m.file).some((r) => r.kind === 'effect')).map((m) => {
    const es = effects[m.key], stays = (/** @type {string} */ s) => es.some((e) => T.effects[e.effect]?.stays === s);
    const units = [...new Set((callers[m.key] ?? []).map((c) => c.slice(0, c.lastIndexOf('.'))).filter((u) => u !== m.unit))].sort();
    const verdict = stays('code') ? 'code' : units.length ? 'capability' : 'could';
    return { member: m.key, file: m.file, line: m.line, end: m.end, params: m.params, head: m.head, rule: m.rule, effects: es, calledBy: units, verdict };
  });

  // Entries: each place an entry rule finds, entering the member the next member rule finds after it.
  const entries = paths.flatMap((f) => rulesFor(f).filter((r) => r.kind === 'entry').flatMap((r) => [...files[f].matchAll(re(r.match, 'gm'))].map((x) => {
    const pos = x.index ?? 0, m = members.filter((y) => y.file === f && y.at > pos).sort((a, b) => a.at - b.at)[0];
    const g = x.groups ?? {};
    return { trigger: r.entry, ...(g.verb ? { verb: g.verb.toUpperCase() } : {}), ...(g.path ? { path: g.path } : {}), ...(g.cron ? { cron: g.cron } : {}), ...(g.zone ? { zone: g.zone } : {}), member: m?.key ?? null, file: f, line: lineAt(files[f], pos), rule: `${r.profile}/${r.id}` };
  }))).filter((e) => e.member);

  // What each entry reaches, through the calls.
  /** @type {Record<string, Set<string>>} member → the entries that reach it */
  const reach = {};
  for (const e of entries) {
    const seen = new Set(), todo = [/** @type {string} */ (e.member)];
    while (todo.length) {
      const k = /** @type {string} */ (todo.pop());
      if (seen.has(k)) continue;
      seen.add(k);
      (reach[k] ??= new Set()).add(e.member ?? '');
      todo.push(...(calls[k] ?? []));
    }
  }
  const entered = new Set(entries.map((e) => e.member));
  const callersOf = (/** @type {string} */ k) => Object.keys(calls).filter((c) => calls[c].has(k));
  // Shared: a member two or more entries reach, not an entry itself, that some caller reaches it from outside what is shared.
  const candidates = new Set(Object.keys(reach).filter((k) => reach[k].size >= 2 && !entered.has(k)));
  const shared = [...candidates].filter((k) => callersOf(k).some((c) => !candidates.has(c))).sort().map((k) => {
    const m = members.find((y) => y.key === k);
    return { member: k, file: m?.file ?? '', line: m?.line ?? 0, reachedBy: [...reach[k]].sort(), callers: callersOf(k).sort() };
  });
  const sharedNames = shared.map((s) => s.member.split('.').pop());

  // Each construct of each program: a rule of its kind whose pattern holds its lines, the reader's call graph for what is shared, else the model.
  const constructs = Object.values(programs).flatMap((P) => P.constructs.map((/** @type {any} */ c) => {
    const file = c.file ?? P.file, lines = (files[file] ?? '').replace(/\r\n/g, '\n').split('\n').slice(c.lines[0] - 1, c.lines[1]).join('\n');
    // A profile whose rules are written for a construct's own words (holds: words, where many constructs share a line) reads those; any other
    // reads the lines the construct spans.
    const text = applied.some((Q) => Q.holds === 'words' && reads(Q, file)) && c.text && lines.includes(c.text) ? c.text : lines;
    if (c.kind === 'shared') {
      const hit = sharedNames.find((name) => re(`\\b${name}\\s*\\(`).test(text));
      return { program: P.id, id: c.id, kind: c.kind, file, lines: c.lines, by: hit ? 'structure' : 'model', rule: null };
    }
    const hit = rulesFor(file).find((r) => r.kind === c.kind && re(r.match).test(text) && (r.resolves !== 'collaborator' || [...text.matchAll(re(r.match, 'gm'))].some((x) => found(file, 'holds').some((h) => h.name === x.groups?.name && types.has(String(h.type).split('.').pop() ?? '')))));
    return { program: P.id, id: c.id, kind: c.kind, file, lines: c.lines, by: hit ? 'rule' : 'model', rule: hit ? `${hit.profile}/${hit.id}` : null, ...(hit?.mode ? { mode: hit.mode } : {}) };
  }));
  const byModel = constructs.filter((c) => c.by === 'model').length;
  return {
    revision: rev.n,
    note: rev.note,
    profiles: applied.map((P) => ({ id: P.id, word: P.word, glyph: P.glyph, revision: at[P.id], rules: rulesAt(P, at[P.id]).length })),
    files: paths.length,
    entries,
    shared,
    calls: Object.fromEntries(Object.entries(calls).filter(([, v]) => v.size).map(([k, v]) => [k, [...v].sort()])),
    imports: Object.fromEntries(paths.map((f) => [unitOf(f), f]).filter(([u]) => u).map(([u, f]) => [u, [...new Set([...imported[/** @type {string} */ (f)].values()].map((k) => k.slice(0, k.lastIndexOf('.'))))].sort()])),
    members: verdicts,
    tests: paths.filter(testOf),
    constructs,
    total: constructs.length,
    byRule: constructs.length - byModel,
    byModel,
    percent: constructs.length ? Math.floor(((constructs.length - byModel) * 100) / constructs.length) : 100,
  };
}
