// @ts-check
/**
 * A plan's prose, held to what it names (docs/integration/README.md, "The prose never drifts").
 *
 * The coverage tool (coverage.mjs) calls this for every plan in docs/integration/plans/. Two things:
 *
 *   facts       every value a plan's prose quotes from the designs' data (a count, a revision, a bound, a digest, a list) sits
 *               between fact markers, `<!--fact:<name>-->value<!--/fact-->`, and is written from the fact's source in the plan's
 *               mapping (`facts`), never typed. A source is a pointer into a design's data, a count of what a pointer, a folder
 *               or the plan's own coverage map holds, or a file's digest; a fact's form says how it is written (a number, a word,
 *               a capitalised word, code, a list of code). A marker naming no fact, or a fact no marker uses, is a finding.
 *   references  every link resolves (its file, and its heading where it names one), every `designs/...` path names a file or
 *               folder that is there, every design-relative path the prose quotes (`data/...`, `js/...`, `contracts/...`,
 *               `scripts/...`, `styles/...`) is a file of a design the plan names, and every "decision N" a plan cites by
 *               number is one of its own headed decisions.
 *
 * Reads only this repository's files. Writes nothing itself: coverage.mjs writes each plan with its facts filled, and with
 * --check fails while a plan's facts are not what the data gives or any reference is broken.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen',
  'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
/** A number as a reader says it: words to ninety-nine, digits beyond. @param {number} n */
export function wordOf(n) {
  if (n < 0 || !Number.isInteger(n) || n > 99) return digitsOf(n);
  if (n <= 20) return WORDS[n];
  return TENS[Math.floor(n / 10)] + (n % 10 ? `-${WORDS[n % 10]}` : '');
}
/** @param {number} n */
export const digitsOf = n => n.toLocaleString('en-US');

/** A fact marker: its name, and what stands between it and its end. */
export const FACT = /<!--fact:([a-z0-9-]+)-->([\s\S]*?)<!--\/fact-->/g;

/** @param {any} doc @param {string} pointer */
function at(doc, pointer) {
  let v = doc;
  for (const part of pointer.split('/').slice(1).map(p => p.replace(/~1/g, '/').replace(/~0/g, '~'))) {
    if (v == null || !(part in Object(v))) throw new Error(`no ${pointer}`);
    v = v[part];
  }
  return v;
}
/** @param {string} pattern @param {string} s */
const globbed = (pattern, s) => new RegExp(`^${pattern.split('*').map(x => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`).test(s);

/**
 * A fact's value, from its source (docs/integration/contracts/plan.draft.schema.json, fact). @param {any} fact
 * @param {{root: string, maps: Record<string, any>}} o @returns {number | string | string[]}
 */
function sourceOf(fact, o) {
  /** @param {string} rel */
  const file = rel => {
    const p = path.join(o.root, 'designs', fact.design, rel);
    if (!fs.existsSync(p)) throw new Error(`designs/${fact.design}/${rel} is not there`);
    return p;
  };
  if (fact.digest) {
    const hex = crypto.createHash('sha256').update(fs.readFileSync(file(fact.digest))).digest('hex');
    return `sha256:${fact.short ? `${hex.slice(0, fact.short)}…` : hex}`;
  }
  if (fact.lines) { const text = fs.readFileSync(file(fact.lines), 'utf8'); return text.split('\n').length - (text.endsWith('\n') ? 1 : 0); }
  const map = fact.map ? o.maps[fact.map] : null;
  if (fact.map && !map) throw new Error(`no plan ${fact.map} has a coverage map`);
  if (fact.bytes) return Buffer.byteLength(`${JSON.stringify(map, null, 2)}\n`);
  const doc = map ?? (fact.folder ? fs.readdirSync(file(fact.folder)).filter(x => x.endsWith('.json')).sort().map(x => x.slice(0, -5)) : JSON.parse(fs.readFileSync(file(fact.file), 'utf8')));
  if (fact.value !== undefined) return at(doc, fact.value);
  const items = at(doc, fact.count ?? fact.list);
  const list = Array.isArray(items) ? items : Object.keys(items).map(k => ({ id: k, ...(items[k] && typeof items[k] === 'object' ? items[k] : { value: items[k] }) }));
  const nameOf = (/** @type {any} */ item) => String(item && typeof item === 'object' ? item[fact.key || 'id'] : item);
  const chosen = list.filter(item => {
    const id = nameOf(item);
    if (fact.match && !globbed(fact.match, id)) return false;
    if (fact.except && fact.except.some((/** @type {string} */ p) => globbed(p, id))) return false;
    return Object.entries(fact.where || {}).every(([k, v]) => {
      let w; try { w = k.startsWith('/') ? at(item, k) : item?.[k]; } catch { w = undefined; }
      return Array.isArray(v) ? v.includes(w) : w === v;
    });
  });
  return fact.count !== undefined ? chosen.length : chosen.map(nameOf);
}

/** A fact's value written in its form. @param {any} fact @param {number | string | string[]} v */
function formOf(fact, v) {
  const form = fact.form || (typeof v === 'number' ? 'digits' : Array.isArray(v) ? 'codes' : 'text');
  if (form === 'digits') return digitsOf(Number(v));
  if (form === 'word') return wordOf(Number(v));
  if (form === 'Word') { const w = wordOf(Number(v)); return w[0].toUpperCase() + w.slice(1); }
  if (form === 'code') return `\`${v}\``;
  if (form === 'codes') {
    const list = (Array.isArray(v) ? v : [v]).map(x => `\`${x}\``);
    return list.length < 3 ? list.join(' and ') : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
  }
  if (form === 'kb') return `${Math.round(Number(v) / 1024)} KB`;
  if (form === 'text') return String(v);
  throw new Error(`no form ${form}`);
}

/** Every fact of a plan (or of the README's mapping), written. @param {any} plan @param {{root: string, maps: Record<string, any>}} o */
export function factsOf(plan, o) {
  /** @type {Map<string, string>} */
  const out = new Map();
  const problems = [];
  for (const [name, fact] of Object.entries(plan.facts || {})) {
    try { out.set(name, formOf(fact, sourceOf(fact, o))); } catch (e) { problems.push(`docs/${plan.doc}: fact ${name}: ${/** @type {Error} */ (e).message}`); }
  }
  return { facts: out, problems };
}

/** The plan's text with every fact written, and what is wrong with its markers. @param {string} doc @param {any} plan @param {Map<string, string>} facts */
export function withFacts(doc, plan, facts) {
  const problems = [];
  const used = new Set();
  const text = doc.replace(FACT, (whole, name) => {
    used.add(name);
    if (!facts.has(name)) { if (!(plan.facts || {})[name]) problems.push(`docs/${plan.doc}: a fact marker names no fact ${name}`); return whole; }
    return `<!--fact:${name}-->${facts.get(name)}<!--/fact-->`;
  });
  for (const name of Object.keys(plan.facts || {})) if (!used.has(name)) problems.push(`docs/${plan.doc}: fact ${name} is quoted nowhere`);
  return { text, problems };
}

/** A heading's anchor, as GitHub writes it. @param {string} heading */
export function anchorOf(heading) {
  const text = heading
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/(\*\*|__|\*)/g, '');
  return text.trim().toLowerCase().replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, '').replace(/ /g, '-');
}
/** Every anchor a markdown document has. @param {string} doc */
export function anchorsIn(doc) {
  /** @type {Map<string, number>} */
  const seen = new Map();
  const out = new Set();
  let fenced = false;
  for (const line of doc.split('\n')) {
    if (/^\s*```/.test(line)) { fenced = !fenced; continue; }
    if (fenced) continue;
    const m = /^#{1,6}\s+(.*?)\s*#*\s*$/.exec(line);
    if (!m) continue;
    const base = anchorOf(m[1]);
    const n = seen.get(base) || 0;
    seen.set(base, n + 1);
    out.add(n ? `${base}-${n}` : base);
  }
  for (const m of doc.matchAll(/<a\s+(?:name|id)="([^"]+)"/g)) out.add(m[1]);
  return out;
}

/** The prose outside code blocks, line by line, with its line number. @param {string} doc */
function proseLines(doc) {
  const out = [];
  let fenced = false;
  const lines = doc.split('\n');
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*```/.test(lines[i])) { fenced = !fenced; continue; }
    if (!fenced) out.push({ n: i + 1, line: lines[i] });
  }
  return out;
}

const DESIGN_REL = /^(data|js|contracts|scripts|styles)\/[A-Za-z0-9._/-]+\.[a-z]+$/;

/**
 * What a plan's prose names that is not there. @param {string} docFile the plan's file @param {string} doc its text @param {any} plan
 * @param {string} root the repository
 */
export function referencesOf(docFile, doc, plan, root) {
  const problems = [];
  const where = path.relative(root, docFile).replace(/\\/g, '/');
  const own = anchorsIn(doc);
  /** @type {Map<string, Set<string>>} */
  const anchorCache = new Map();
  /** @param {string} file */
  const anchorsOfFile = file => {
    if (!anchorCache.has(file)) anchorCache.set(file, anchorsIn(fs.readFileSync(file, 'utf8')));
    return /** @type {Set<string>} */ (anchorCache.get(file));
  };
  const designs = new Set((plan.designs || []).map((/** @type {any} */ d) => d.id));
  for (const s of plan.surfaces || []) for (const p of s.panels || []) designs.add(p.design);
  if (plan.kernels) designs.add(plan.kernels.design);
  for (const name of Object.values(plan.facts || {})) designs.add(/** @type {any} */ (name).design);
  const decisions = new Set([...doc.matchAll(/^###\s+(\d+)\.\s/gm)].map(m => Number(m[1])));
  const strip = (/** @type {string} */ s) => s.replace(FACT, '$2');
  for (const { n, line } of proseLines(doc)) {
    const text = strip(line);
    for (const m of text.matchAll(/\[([^\]]*)\]\(([^)\s]+)\)/g)) {
      const target = m[2];
      if (/^[a-z]+:/i.test(target)) continue;
      const [file, anchor] = target.split('#');
      const abs = file ? path.resolve(path.dirname(docFile), decodeURI(file)) : docFile;
      if (!fs.existsSync(abs)) { problems.push(`${where}:${n} links to ${target}, which is not there`); continue; }
      if (anchor && abs.endsWith('.md')) {
        const anchors = abs === docFile ? own : anchorsOfFile(abs);
        if (!anchors.has(decodeURIComponent(anchor))) problems.push(`${where}:${n} links to ${target}, which has no such heading`);
      }
    }
    // Inside code spans and outside them alike: a path into designs/ names something that is there.
    for (const m of text.matchAll(/(?:^|[\s(`'"])((?:\.\.\/)*designs\/[A-Za-z0-9._/-]*[A-Za-z0-9_-])/g)) {
      const rel = m[1].replace(/^(\.\.\/)+/, '');
      if (/[<>*{}]/.test(rel)) continue;
      if (!fs.existsSync(path.join(root, rel))) problems.push(`${where}:${n} names ${rel}, which is not there`);
    }
    for (const m of text.matchAll(/`([^`]+)`/g)) {
      const rel = m[1].split(/\s/)[0];
      if (!DESIGN_REL.test(rel)) continue;
      const before = text.slice(0, m.index);
      // Only where the prose says it is the design's: "the design's `data/x.json`", "(the design's `js/x.js` ...)".
      if (!/design(?:'s|’s|s')?\s+(?:own\s+)?(?:[a-z]+\s+){0,2}$/i.test(before.slice(-60))) continue;
      // The design the prose means: one of the plan's, or, where it names another (the catalogue design's), any design.
      const found = [...designs].some(d => fs.existsSync(path.join(root, 'designs', d, rel))) || (/\b(?!the\b)[a-z-]+ design(?:'s|’s)\s+$/i.test(before.slice(-60)) && fs.readdirSync(path.join(root, 'designs')).some(d => fs.existsSync(path.join(root, 'designs', d, rel))));
      if (!found) problems.push(`${where}:${n} names the design's ${rel}, which no design of the plan has`);
    }
    for (const m of text.matchAll(/(?<![A-Za-z’'])(?:[Dd]ecisions?)\s+(\d+)(?:\s*(?:,|and|to|or)\s*(\d+))*/g)) {
      const before = text.slice(Math.max(0, m.index - 40), m.index);
      if (/(?:'s|’s|\bits)\s+(?:[a-z]+\s+){0,3}$/i.test(before)) continue;
      if (/\[[^\]]*$/.test(text.slice(0, m.index)) && /^[^\]]*\]\((?!#)/.test(text.slice(m.index))) continue;
      const nums = [...m[0].matchAll(/\d+/g)].map(x => Number(x[0]));
      const range = /\bto\b/.test(m[0]) && nums.length === 2 ? Array.from({ length: nums[1] - nums[0] + 1 }, (_, i) => nums[0] + i) : nums;
      for (const d of range) if (!decisions.has(d)) problems.push(`${where}:${n} cites decision ${d}, which the plan does not have`);
    }
  }
  return problems;
}

/** Every `##` and `###` heading of a plan's prose, outside code blocks. @param {string} doc */
export function headingsIn(doc) {
  return proseLines(doc).map(({ line }) => /^#{2,3}\s+(.*?)\s*$/.exec(line)?.[1]).filter(x => x !== undefined).map(String);
}

/**
 * A plan's sections bound upstream (plan `binds`; docs/integration/README.md, "Every section binds upstream"). Every heading of the plan
 * names the scenarios of its design's experience contract it carries out (`scene/scenario`, either part `*`), the consumers that carry
 * them out and the contracts they hold. Each scenario is one of the contract's features', each consumer is one of its consumer contracts
 * and serves one of the section's scenarios, and each contract is one the plan takes from the design or one a consumer consumes or
 * produces. Every scenario is named by some section as written, never only through a `*`, and every consumer is bound by some section,
 * so nothing upstream goes unplanned and nothing in the plan stands unbound.
 * @param {any} plan @param {any} xp the design's experience contract with its feature sources (coverage.mjs experienceOf)
 * @param {string[] | null} headings the plan's headings, or null where only the bindings are wanted
 */
export function bindingsOf(plan, xp, headings) {
  const B = plan.binds;
  if (!B) return { sections: [], problems: [] };
  const where = `docs/${plan.doc}`;
  if (!xp) return { sections: [], problems: [`${where}: binds ${B.design}, which holds no experience contract`] };
  /** @type {string[]} */
  const problems = [];
  const scenarios = xp.features.flatMap((/** @type {any} */ { scene, feature }) => feature.scenarios.map((/** @type {any} */ s) => `${scene}/${s.id}`));
  const consumers = new Map(xp.consumers.map((/** @type {any} */ c) => [c.id, c]));
  const contracts = new Set([
    ...((plan.designs || []).find((/** @type {any} */ d) => d.id === B.design)?.contracts ?? []),
    ...xp.consumers.flatMap((/** @type {any} */ c) => [...c.consumes, ...c.produces]),
    ...xp.features.flatMap((/** @type {any} */ { feature }) => [feature.input?.contract, feature.outcomeContract]).filter(Boolean),
  ]);
  const named = new Set(), bound = new Set();
  const sections = Object.entries(B.sections).map(([heading, s]) => {
    if (headings && !headings.includes(heading)) problems.push(`${where}: binds the section "${heading}", which it has no heading for`);
    /** @type {string[]} */
    const keys = [];
    for (const p of s.scenarios) {
      const hit = scenarios.filter(k => globbed(p, k));
      if (!hit.length) problems.push(`${where}: "${heading}" binds ${p}, which is no scenario of ${B.design}'s experience contract`);
      if (!p.includes('*')) named.add(p);
      for (const k of hit) if (!keys.includes(k)) keys.push(k);
    }
    const ids = new Set(keys.map(k => k.split('/')[1]));
    for (const c of s.consumers ?? []) {
      bound.add(c);
      const k = consumers.get(c);
      if (!k) problems.push(`${where}: "${heading}" binds ${c}, which is no consumer contract of ${B.design}`);
      else if (!k.serves.some((/** @type {string} */ x) => ids.has(x))) problems.push(`${where}: "${heading}" binds ${c}, which serves none of its scenarios`);
    }
    for (const c of s.contracts ?? []) if (!contracts.has(c)) problems.push(`${where}: "${heading}" binds the contract ${c}, which the plan takes from no design and no consumer names`);
    return { heading, anchor: anchorOf(heading), scenarios: keys, consumers: s.consumers ?? [], contracts: s.contracts ?? [] };
  });
  if (headings) for (const h of headings) if (!(h in B.sections)) problems.push(`${where}: the section "${h}" binds nothing upstream`);
  for (const k of scenarios) if (!named.has(k)) problems.push(`${where}: no section names ${k} as a scenario it carries out`);
  for (const c of consumers.keys()) if (!bound.has(c)) problems.push(`${where}: no section binds the consumer ${c}`);
  return { sections, problems };
}

const NEVER_BEGIN = '<!--never:begin', NEVER_END = '<!--never:end-->';

/**
 * The plan's text with every section's binding written under its heading (`<!--bound-->…<!--/bound-->`), and, under the heading
 * `binds.never` names, every consumer contract's `never` written between the never markers: written from the data, never typed.
 * @param {string} doc @param {any} plan @param {any[]} sections bindingsOf's @param {any} xp @param {string} docFile @param {string} root
 */
export function withBindings(doc, plan, sections, xp, docFile, root) {
  const B = plan.binds;
  if (!B) return { text: doc, problems: [] };
  const problems = [];
  const bySection = new Map(sections.map(s => [s.heading, s]));
  const features = xp.features.map((/** @type {any} */ f) => ({ scene: f.scene, all: f.feature.scenarios.map((/** @type {any} */ s) => s.id),
    link: path.relative(path.dirname(docFile), path.join(root, 'designs', B.design, xp.sources[f.scene])).replace(/\\/g, '/') }));
  const code = (/** @type {string} */ s) => `\`${s}\``;
  /** @param {any} s */
  const line = s => {
    const parts = features.flatMap(f => {
      const ids = s.scenarios.filter((/** @type {string} */ k) => k.startsWith(`${f.scene}/`)).map((/** @type {string} */ k) => k.split('/')[1]);
      if (!ids.length) return [];
      const name = `[${f.scene[0].toUpperCase()}${f.scene.slice(1)}](${f.link})`;
      return [ids.length === f.all.length ? `${name} every scenario` : `${name} ${ids.map(code).join(', ')}`];
    });
    return `<!--bound-->**Bound upstream:** ${parts.join('; ')}${s.consumers.length ? ` · consumers ${s.consumers.map(code).join(', ')}` : ''}${s.contracts.length ? ` · contracts ${s.contracts.map(code).join(', ')}` : ''}<!--/bound-->`;
  };
  const lines = doc.split('\n');
  const out = [];
  let fenced = false;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (/^\s*```/.test(l)) fenced = !fenced;
    if (!fenced && /^<!--bound-->.*<!--\/bound-->$/.test(l)) { if (lines[i + 1] === '') i++; continue; }
    out.push(l);
    const m = fenced ? null : /^#{2,3}\s+(.*?)\s*$/.exec(l);
    if (m && bySection.has(m[1])) out.push('', line(bySection.get(m[1])));
  }
  let text = out.join('\n');
  if (B.never) {
    const b = text.indexOf(NEVER_BEGIN), e = text.indexOf(NEVER_END);
    if (b < 0 || e < b) problems.push(`docs/${plan.doc}: binds.never names "${B.never}", and the plan has no never markers`);
    else {
      const list = xp.consumers.filter((/** @type {any} */ c) => c.never.length).map((/** @type {any} */ c) =>
        `- **${c.word}** (${code(c.id)}) never:\n${c.never.map((/** @type {string} */ n) => `  - ${n}`).join('\n')}`).join('\n');
      const block = `${NEVER_BEGIN}: written by docs/integration/scripts/coverage.mjs from each consumer contract's never. Do not edit it by hand: change the contract, then run the tool. -->\n\n`
        + `Each bound is a consumer contract's own, written from the design's \`data/experience-contract.json\` (\`consumers\`, each one's \`never\`). The contract is the authority: to change a bound, change the contract, and sfx-platform's tests hold each consumer to its own.\n\n${list}\n\n${NEVER_END}`;
      text = text.slice(0, b) + block + text.slice(e + NEVER_END.length);
    }
  }
  return { text, problems };
}

/**
 * A plan's needs table, held to the design's needs (plan `needs`): under the heading it names, the first table's first column lists, in
 * code or as written, exactly the needs of the design whose scenes this plan owns reach, by the scene each need names (a scene, or
 * `scene#beat`). A row that names no need (the build's own, in words) is the plan's and is not held. Where the
 * plan says what meets a need (`needs.by`), the column it names holds, in code, exactly the ids the design gives that need.
 * @param {string} doc the plan's text @param {any} plan @param {any} map its coverage map @param {string} root
 */
export function needsOf(doc, plan, map, root) {
  const N = plan.needs;
  if (!N) return [];
  const where = `docs/${plan.doc}`;
  const lines = doc.split('\n'), h = lines.findIndex(l => /^#{2,4}\s/.test(l) && l.includes(N.heading));
  if (h < 0) return [`${where}: no heading ${N.heading} holds its needs`];
  let i = h + 1;
  while (i < lines.length && !lines[i].startsWith('|') && !/^#{2,4}\s/.test(lines[i])) i++;
  const listed = [], cells = (/** @type {string} */ l) => l.split('|').slice(1, -1).map(x => x.trim()), column = N.by ? cells(lines[i] ?? '').indexOf(N.by.column) : -1;
  if (N.by && column < 0) return [`${where}: ${N.heading} has no column ${N.by.column}`];
  /** @type {Map<string, string[]>} */ const met = new Map();
  for (let k = i + 2; k < lines.length && lines[k].startsWith('|'); k++) {
    const row = cells(lines[k]), ids = row[0].split(/,|\band\b/).map(x => x.replace(/`/g, '').trim()).filter(x => /^[A-Za-z0-9][A-Za-z0-9-]*$/.test(x));
    listed.push(...ids);
    if (N.by) for (const id of ids) met.set(id, [...(row[column] ?? '').matchAll(/`([^`]+)`/g)].map(m => m[1]));
  }
  const owned = new Set(map.scenes.map((/** @type {any} */ s) => s.id).filter((/** @type {string} */ id) => id.startsWith(`${N.design}/`)).map((/** @type {string} */ id) => id.slice(N.design.length + 1)));
  const all = at(JSON.parse(fs.readFileSync(path.join(root, 'designs', N.design, N.file), 'utf8')), N.pointer);
  const scenesOf = (/** @type {any} */ need) => { let v; try { v = at(need, N.scenes); } catch { v = []; } return (Array.isArray(v) ? v : [v]).filter(x => typeof x === 'string').map(x => x.split('#')[0]); };
  const reached = all.filter((/** @type {any} */ n) => scenesOf(n).some(s => owned.has(s))).map((/** @type {any} */ n) => n.id);
  return [
    ...reached.filter((/** @type {string} */ id) => !listed.includes(id)).map((/** @type {string} */ id) => `${where}: ${N.heading} lists no row for ${id}, a need its scenes reach`),
    ...listed.filter(id => !reached.includes(id)).map(id => `${where}: ${N.heading} lists ${id}, which is no need its scenes reach`),
    ...(N.by ? all.filter((/** @type {any} */ n) => met.has(n.id)).flatMap((/** @type {any} */ n) => {
      const want = at(n, N.by.pointer), got = /** @type {string[]} */ (met.get(n.id));
      return want.length === got.length && want.every((/** @type {string} */ w) => got.includes(w)) ? [] : [`${where}: ${N.heading} says ${n.id} is met by ${got.join(', ') || 'nothing'}, not ${want.join(', ') || 'nothing'}`];
    }) : []),
  ];
}
