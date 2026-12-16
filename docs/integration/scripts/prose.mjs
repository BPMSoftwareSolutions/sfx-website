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
 * A fact's value, from its source. @param {any} fact @param {{root: string, map: any, maps: Record<string, any>}} o
 * @returns {number | string | string[]}
 */
function sourceOf(fact, o) {
  const designs = path.join(o.root, 'designs');
  /** @param {string} rel */
  const file = rel => {
    const p = path.join(designs, fact.design, rel);
    if (!fs.existsSync(p)) throw new Error(`designs/${fact.design}/${rel} is not there`);
    return p;
  };
  /** @param {any[]} items */
  const kept = items => items.filter(item => {
    const id = item && typeof item === 'object' ? item[fact.key || 'id'] : item;
    if (fact.match && !globbed(fact.match, String(id))) return false;
    if (fact.except && fact.except.some((/** @type {string} */ p) => globbed(p, String(id)))) return false;
    return Object.entries(fact.where || {}).every(([k, v]) => {
      const w = item && typeof item === 'object' ? (k.startsWith('/') ? (() => { try { return at(item, k); } catch { return undefined; } })() : item[k]) : undefined;
      return Array.isArray(v) ? v.includes(w) : w === v;
    });
  });
  if (fact.value !== undefined) return at(JSON.parse(fs.readFileSync(file(fact.file), 'utf8')), fact.value);
  if (fact.count !== undefined || fact.list !== undefined) {
    const pointer = fact.count ?? fact.list;
    let items;
    if (fact.folder) items = fs.readdirSync(file(fact.folder)).filter(f => f.endsWith('.json')).sort().map(f => f.slice(0, -5));
    else if (fact.map) {
      const map = fact.plan ? o.maps[fact.plan] : o.map;
      if (!map) throw new Error(`no coverage map ${fact.plan}`);
      items = at(map, pointer);
    } else items = at(JSON.parse(fs.readFileSync(file(fact.file), 'utf8')), pointer);
    if (fact.map && typeof items === 'number') return items;
    const list = Array.isArray(items) ? items : Object.keys(items).map(k => ({ id: k, ...(typeof items[k] === 'object' ? items[k] : { value: items[k] }) }));
    const chosen = kept(list);
    if (fact.count !== undefined) return chosen.length;
    return chosen.map(item => String(item && typeof item === 'object' ? item[fact.key || 'id'] : item));
  }
  if (fact.digest !== undefined) {
    const hex = crypto.createHash('sha256').update(fs.readFileSync(file(fact.digest))).digest('hex');
    return `sha256:${fact.short ? `${hex.slice(0, fact.short)}…` : hex}`;
  }
  if (fact.lines !== undefined) {
    const text = fs.readFileSync(file(fact.lines), 'utf8');
    return text.split('\n').length - (text.endsWith('\n') ? 1 : 0);
  }
  throw new Error('a fact names no source');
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
  if (form === 'text') return String(v);
  throw new Error(`no form ${form}`);
}

/** Every fact of a plan, written. @param {any} plan @param {{root: string, map: any, maps: Record<string, any>}} o */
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
