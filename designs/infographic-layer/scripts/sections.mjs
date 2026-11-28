// @ts-check
/**
 * A source text split into one Markdown document per top-level section (data/<topic>/source.json, held to contracts/source.draft.schema.json).
 *
 * A source is a published article kept as the text it was copied as (data/<topic>/<text>.txt). Copying an article as text loses its structure, so
 * source.json declares what was lost, and this writes, from the text and that alone:
 *   - a document for the article's opening (its lead) and for each level-1 heading of its outline, numbered in the order they stand
 *     (00-introduction.md, 01-goals.md, …), each with a front matter naming the article, its revision and its licence, and its attribution under the title;
 *   - every heading at its level, every figure where it stands (its image at its publisher, its caption, its file), every list, every hatnote;
 *   - every other line of the text a paragraph, as it was copied (only the characters Markdown would read as formatting are escaped);
 *   - each citation a footnote, its note resolved from the article's notes: the lettered notes, the numbered notes, and the numbered notes the
 *     lettered ones cite, so each document stands alone;
 *   - a section that holds a list (a reading list, a bibliography) as a list of its lines; the notes' own sections and an omitted one, no document.
 *
 *   node designs/infographic-layer/scripts/sections.mjs [<topic> ...]
 *
 * With no topic, every folder of data/ that holds a source.json. Writes each topic's documents beside its text and prints them; when the text and its
 * source.json disagree (a heading, figure, list or continued note not found, a citation with no note) it prints what it found, writes nothing for that
 * topic and exits 1. check.mjs holds every document to being what this writes.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DESIGN, contracts } from './layer.mjs';

const DATA = path.join(DESIGN, 'data');

/** The folders of data/ that hold a source. */
export const sources = () => fs.readdirSync(DATA).filter((n) => fs.existsSync(path.join(DATA, n, 'source.json'))).sort();

/** Text as Markdown reads it literally: the characters it would take for emphasis, code, maths or strikethrough escaped, and a line's opening. */
const literal = (/** @type {string} */ s) => s.replace(/[\\`*_~$]/g, (c) => `\\${c}`).replace(/^([#>+-])/, '\\$1').replace(/^(\d+)\. /, '$1\\. ');
const slug = (/** @type {string} */ s) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const filePage = (/** @type {string} */ origin, /** @type {string} */ prefix, /** @type {string} */ name) =>
  `${origin}/wiki/${prefix}${encodeURIComponent(name.replace(/ /g, '_')).replace(/\(/g, '%28').replace(/\)/g, '%29')}`;
const day = (/** @type {string} */ iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/**
 * One topic's documents, as this writes them, and what it found.
 * @param {string} topic
 * @returns {{ found: string[], text: string, writes: [string, string][] }}
 */
export function sections(topic) {
  const dir = path.join(DATA, topic), where = `data/${topic}/source.json`;
  const S = JSON.parse(fs.readFileSync(path.join(dir, 'source.json'), 'utf8'));
  const validate = contracts().validators.source;
  if (!validate(S)) return { found: (validate.errors ?? []).map((e) => `${where} ${e.instancePath || '/'}: ${e.message}`), text: S.text, writes: [] };
  /** @type {string[]} */
  const found = [];
  const lines = fs.readFileSync(path.join(dir, S.text), 'utf8').split(/\r?\n/).map((l) => l.trim());
  const start = lines.findIndex((l) => l.startsWith(S.lead.starts));
  if (start < 0) return { found: [`${where} lead: no line of ${S.text} starts "${S.lead.starts}"`], text: S.text, writes: [] };

  // The article's sections, each its heading and its lines: the lead first, then every level-1 heading of the outline, each heading of the outline
  // matched to the first line after the one before that is exactly its text.
  /** @typedef {{ heading: string, level: number, holds?: string, parts: ({ heading: string, level: number } | string)[] }} Section */
  /** @type {Section[]} */
  const all = [{ heading: S.lead.title, level: 1, parts: [] }];
  let h = 0;
  for (const line of lines.slice(start)) {
    const next = S.outline[h];
    if (next && line === next.heading) {
      h++;
      if (next.level === 1) all.push({ ...next, parts: [] });
      else all[all.length - 1].parts.push({ heading: next.heading, level: next.level });
    } else if (line) all[all.length - 1].parts.push(line);
  }
  for (const missed of S.outline.slice(h)) found.push(`${where} outline: "${missed.heading}" is no line of ${S.text} after "${S.outline[h - 1]?.heading ?? S.lead.title}"`);
  if (h < S.outline.length) return { found, text: S.text, writes: [] };

  // The notes: lettered a, b, c… one a line; numbered 1, 2, 3… one a line, except a continued line, which is the next line of the note before it.
  const textOf = (/** @type {Section | undefined} */ s) => (s?.parts ?? []).filter((p) => typeof p === 'string');
  /** @type {Map<string, string>} */
  const notes = new Map();
  textOf(all.find((s) => s.holds === 'lettered notes')).forEach((l, i) => notes.set(String.fromCharCode(97 + i), l));
  /** @type {string[]} */
  const numbered = [];
  const continued = new Set(S.notes.continued);
  for (const l of textOf(all.find((s) => s.holds === 'numbered notes'))) {
    if (continued.has(l) && numbered.length) { numbered[numbered.length - 1] += `; ${l}`; continued.delete(l); } else numbered.push(l);
  }
  numbered.forEach((l, i) => notes.set(String(i + 1), l));
  for (const l of continued) found.push(`${where} notes: "${l}" is no line of the numbered notes`);
  let highest = 0;

  /** A line's citations as footnotes, each id cited added to the document's. @param {string} s @param {string[]} cited @param {string} at */
  const cite = (s, cited, at) => literal(s)
    .replace(/\[(\d+)\]/g, (_, n) => {
      highest = Math.max(highest, Number(n));
      if (!notes.has(n)) { found.push(`${at}: cites [${n}], which no note is`); return `[${n}]`; }
      if (!cited.includes(n)) cited.push(n);
      return `[^${n}]`;
    })
    .replace(/\[([a-z])\](?![a-z])/g, (whole, x) => {
      if (!notes.has(x)) return whole;
      if (!cited.includes(x)) cited.push(x);
      return `[^${x}]`;
    });

  const figures = new Map(S.figures.map((/** @type {any} */ f) => [f.caption, f])), alts = new Set(S.figures.flatMap((/** @type {any} */ f) => (f.alt ? [f.alt] : [])));
  const lists = new Map(S.lists.map((/** @type {any} */ l) => [l.starts, l.items]));
  /** @type {Set<string>} */
  const used = new Set();
  const origin = new URL(S.revision.url).origin;
  const documents = all.filter((s) => !s.holds || s.holds === 'list');
  /** @type {[string, string][]} */
  const writes = [];
  documents.forEach((s, part) => {
    const file = `${String(part).padStart(2, '0')}-${slug(s.heading)}.md`, at = `data/${topic}/${file}`;
    /** @type {string[]} */
    const cited = [], blocks = [];
    for (let i = 0; i < s.parts.length; i++) {
      const p = s.parts[i];
      if (typeof p !== 'string') { blocks.push(`${'#'.repeat(p.level)} ${literal(p.heading)}`); continue; }
      if (s.holds === 'list') {
        const run = [];
        while (typeof s.parts[i] === 'string') run.push(`- ${literal(/** @type {string} */ (s.parts[i++]))}`);
        blocks.push(run.join('\n'));
        i--;
        continue;
      }
      const nextLine = s.parts[i + 1];
      const figure = figures.get(p) ?? (alts.has(p) && typeof nextLine === 'string' ? figures.get(nextLine) : undefined);
      if (figure) {
        if (figure.alt === p && figure.caption !== p) continue;
        used.add(`figure ${figure.caption}`);
        blocks.push(`> ![${literal(figure.alt ?? figure.caption.replace(/\[[^\]]*\]/g, ''))}](${filePage(origin, 'Special:FilePath/', figure.file)})\n> *${cite(p, cited, at)}*\n> ([${literal(figure.file)}](${filePage(origin, 'File:', figure.file)}))`);
        continue;
      }
      const hatnote = S.hatnotes.find((/** @type {any} */ n) => p.startsWith(n.starts));
      if (hatnote) { blocks.push(`*${literal(hatnote.drop && p.endsWith(hatnote.drop) ? p.slice(0, -hatnote.drop.length) : p)}*`); continue; }
      const items = [...lists].find(([starts]) => p.startsWith(starts));
      if (items) {
        used.add(`list ${items[0]}`);
        const run = s.parts.slice(i, i + items[1]);
        if (run.length < items[1] || run.some((q) => typeof q !== 'string')) found.push(`${where} lists: "${items[0]}" has ${items[1]} items, and ${at} has fewer lines there`);
        blocks.push(run.filter((q) => typeof q === 'string').map((q) => `- ${cite(/** @type {string} */ (q), cited, at)}`).join('\n'));
        i += items[1] - 1;
        continue;
      }
      blocks.push(cite(p, cited, at));
    }
    // Each note the document cites, a lettered note's own citations the document's too (cited grows as they are found).
    /** @type {Map<string, string>} */
    const said = new Map();
    for (let k = 0; k < cited.length; k++) {
      const id = cited[k], raw = /** @type {string} */ (notes.get(id));
      said.set(id, /^[a-z]$/.test(id) ? cite(raw, cited, at) : literal(raw));
    }
    const defs = cited.map((id) => `[^${id}]: ${said.get(id)}`);
    const front = [
      '---',
      `title: ${JSON.stringify(s.heading)}`,
      `part: ${part}`,
      `source: ${JSON.stringify(S.title)}`,
      `publisher: ${JSON.stringify(S.publisher)}`,
      `revision: ${S.revision.id}`,
      `edited: ${JSON.stringify(S.revision.edited)}`,
      `url: ${JSON.stringify(S.revision.url)}`,
      `license: ${JSON.stringify(S.license.name)}`,
      '---',
    ].join('\n');
    const credit = `*From [${literal(S.title)}](${S.revision.url}), ${literal(S.publisher)}, revision ${S.revision.id} (${day(S.revision.edited)}), under [${literal(S.license.name)}](${S.license.url}). This is its ${part === 0 ? 'opening' : `${literal(s.heading)} section`}, split from the copied text, with the article's citations kept as footnotes.*`;
    const body = [front, `# ${literal(s.heading)}`, credit, ...blocks, ...(defs.length ? ['## Notes', defs.join('\n')] : [])].join('\n\n');
    writes.push([path.join(dir, file), `${body}\n`]);
  });
  for (const f of S.figures) if (!used.has(`figure ${f.caption}`)) found.push(`${where} figures: "${f.caption}" is no line of a document's section`);
  for (const l of S.lists) if (!used.has(`list ${l.starts}`)) found.push(`${where} lists: no line of a document's section starts "${l.starts}"`);
  if (highest !== numbered.length) found.push(`${where} notes: the numbered notes make ${numbered.length} notes, and the highest citation is [${highest}]`);
  return { found, text: S.text, writes: found.length ? [] : writes };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const named = process.argv.slice(2);
  for (const t of named) if (!sources().includes(t)) { console.error(`${t}: no folder of data/ holds its source.json`); process.exit(2); }
  let failed = false;
  for (const topic of named.length ? named : sources()) {
    const { found, writes } = sections(topic);
    if (found.length) { failed = true; console.log(`${topic}: ${found.length} found\n  ${found.join('\n  ')}`); continue; }
    for (const [file, text] of writes) fs.writeFileSync(file, text);
    console.log(`${topic}: ${writes.length} documents written\n  ${writes.map(([f, t]) => `${path.relative(DESIGN, f)} (${Buffer.byteLength(t)} bytes)`).join('\n  ')}`);
  }
  process.exit(failed ? 1 : 0);
}
