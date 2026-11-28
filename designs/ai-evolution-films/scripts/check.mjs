// @ts-check
/**
 * Everything the AI films design keeps, checked in under a second, with no render and no network. It prints one line per check and exits 1 when
 * anything is found:
 *
 *   - every data file holds its draft contract (series, language, page, stills, made, and each film under data/films);
 *   - the series' order names each film once, and each film's runtime is the series' and the sum of its beats;
 *   - in each film: everything its world reads from the repository is there, unique act and beat ids, the climax is a beat with the film's highest tension, the short is a run of whole beats of 60 seconds
 *     or less, every voice a line uses is the film's, every strategy is the language's, every grade is the series', a push ends closer and a pull
 *     wider, an orbit has its rate;
 *   - a strategy that says how often the series may use it (the dolly zoom: once) is used no more;
 *   - every beat's lines fit its seconds at the series' words per second (every voice heard whole), and every line in a voice other than the
 *     narrator's carries evidence;
 *   - every line's evidence is found, word for word, in its chapter (footnote marks, links and emphasis set aside), and what a quoted voice says
 *     is the chapter's own words (an ellipsis marks words left out);
 *   - every still a strategy shows is declared, every declared still is shown, and every made still is its digest on disk.
 *
 *   node designs/ai-evolution-films/scripts/check.mjs
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';

export const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ROOT = path.resolve(DESIGN, '../..');
const started = Date.now();
const json = (/** @type {string} */ p) => JSON.parse(fs.readFileSync(path.join(DESIGN, p), 'utf8'));
let found = 0;
const report = (/** @type {string} */ what, /** @type {string[]} */ list, /** @type {string} */ held) => {
  found += list.length;
  console.log(list.length ? `${what}: ${list.length} found\n  ${list.join('\n  ')}` : `${what}: holds (${held})`);
};

/** The chapter's words as the evidence is compared with them: footnote marks, links, emphasis and quote styles set aside. */
export const plain = (/** @type {string} */ s) =>
  s.replace(/\[\^[^\]]+\]/g, '').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`>]/g, '').replace(/\\\$/g, '$')
    .replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, '-').replace(/\[[a-z ,]+(needed|words|source)[^\]]*\]/gi, '')
    .replace(/\s+/g, ' ').trim().toLowerCase();
export const words = (/** @type {string} */ s) => s.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
const bare = (/** @type {string} */ s) => plain(s).replace(/\[(\w)\]/g, '$1').replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
/** Whether the chapter says these words, in this order: a quotation the source interrupts ("they wrote") or edits ("[t]he") may skip up to
 *  three of its words between two of them. @param {string} chapter the chapter, plain @param {string} said */
export function quotes(chapter, said) {
  const text = bare(chapter), want = bare(said);
  for (let start = 0; start < text.length; start++) {
    if (text[start] !== want[0]) continue;
    let at = start, ok = true;
    for (const w of want.slice(1)) {
      const next = text.slice(at + 1, at + 5).indexOf(w);
      if (next < 0) { ok = false; break; }
      at += next + 1;
    }
    if (ok) return true;
  }
  return false;
}

// Each data file and its contract.
const ajv = new Ajv2020({ allErrors: true, strict: false });
for (const f of fs.readdirSync(path.join(DESIGN, 'contracts'))) ajv.addSchema(json(`contracts/${f}`), f);
/** @type {[string, string][]} */
const files = [['data/series.json', 'series.draft.schema.json'], ['data/language.json', 'language.draft.schema.json'], ['data/page.json', 'page.draft.schema.json']];
if (fs.existsSync(path.join(DESIGN, 'data/stills.json'))) files.push(['data/stills.json', 'stills.draft.schema.json']);
if (fs.existsSync(path.join(DESIGN, 'data/made.json'))) files.push(['data/made.json', 'made.draft.schema.json']);
const filmFiles = fs.readdirSync(path.join(DESIGN, 'data/films')).filter((f) => f.endsWith('.json')).sort();
for (const f of filmFiles) files.push([`data/films/${f}`, 'film.draft.schema.json']);
const shape = [];
for (const [file, schema] of files) {
  const validate = ajv.getSchema(schema);
  if (!validate) { shape.push(`${file}: no contract ${schema}`); continue; }
  if (!validate(json(file))) for (const e of validate.errors ?? []) shape.push(`${file}${e.instancePath} ${e.message}`);
}
report('contracts', shape, `${files.length} files`);
if (shape.length) { console.log(`\n${found} found in ${Date.now() - started} ms`); process.exit(1); }

const series = json('data/series.json'), language = json('data/language.json');
const strategies = new Map(language.sections.flatMap((/** @type {any} */ s) => s.strategies.map((/** @type {any} */ t) => [t.id, t])));
const grades = new Set(series.grades.map((/** @type {any} */ g) => g.id));

// The series' order.
const order = [];
const ordered = new Map(series.order.map((/** @type {any} */ o) => [o.film, o]));
if (ordered.size !== series.order.length) order.push('a film is named twice in the order');
for (const o of series.order) if (!filmFiles.includes(`${o.film}.json`)) order.push(`${o.film}: in the order, with no data/films/${o.film}.json yet`);
for (const f of filmFiles) if (!ordered.has(f.replace(/\.json$/, ''))) order.push(`${f}: not in the series' order`);
report('order', order, `${series.order.length} films, ${series.order.reduce((/** @type {number} */ a, /** @type {any} */ o) => a + o.runtime, 0)} s`);

// Each film.
let beatCount = 0, lineCount = 0, evidenceCount = 0;
for (const f of filmFiles) {
  const film = json(`data/films/${f}`), id = f.replace(/\.json$/, ''), problems = [];
  if (film.id !== id) problems.push(`id ${film.id} is not its file's name`);
  const chapterFile = path.join(ROOT, film.chapter);
  const chapter = fs.existsSync(chapterFile) ? plain(fs.readFileSync(chapterFile, 'utf8')) : null;
  if (!chapter) problems.push(`chapter ${film.chapter} not found`);
  else if (!film.chapter.endsWith(`/${id}.md`)) problems.push(`chapter ${film.chapter} is not ${id}.md`);
  for (const r of film.world.reuses) if (!fs.existsSync(path.join(ROOT, r.where))) problems.push(`reuses ${r.where}, which is not in the repository`);
  const voices = new Map(film.voices.map((/** @type {any} */ v) => [v.id, v]));
  const beats = film.acts.flatMap((/** @type {any} */ a) => a.beats), ids = new Set(), actIds = new Set();
  for (const a of film.acts) { if (actIds.has(a.id)) problems.push(`act ${a.id} twice`); actIds.add(a.id); }
  let at = 0;
  /** @type {Map<string, {start: number, end: number, tension: number}>} */
  const span = new Map();
  for (const b of beats) {
    if (ids.has(b.id)) problems.push(`beat ${b.id} twice`);
    ids.add(b.id); span.set(b.id, { start: at, end: at + b.seconds, tension: b.tension }); at += b.seconds;
    for (const s of b.strategies) if (!strategies.has(s)) problems.push(`${b.id}: strategy ${s} is not the language's`);
    const sh = b.shot;
    if (!grades.has(sh.grade)) problems.push(`${b.id}: grade ${sh.grade} is not the series'`);
    if (sh.move === 'push-in' && !(sh.endZoom > sh.zoom)) problems.push(`${b.id}: a push in ends closer (endZoom over zoom)`);
    if (sh.move === 'pull-out' && !(sh.endZoom < sh.zoom)) problems.push(`${b.id}: a pull out ends wider (endZoom under zoom)`);
    if (sh.endZoom != null && !['push-in', 'pull-out', 'dolly-zoom'].includes(sh.move)) problems.push(`${b.id}: endZoom on a ${sh.move}`);
    if (sh.move === 'orbit' && !sh.orbit) problems.push(`${b.id}: an orbit has its rate`);
    if (sh.orbit && sh.move !== 'orbit') problems.push(`${b.id}: orbit rate on a ${sh.move}`);
    const said = b.narration.reduce((/** @type {number} */ n, /** @type {any} */ l) => n + words(l.say), 0);
    if (said > b.seconds * series.narration.wordsPerSecond)
      problems.push(`${b.id}: ${said} words in ${b.seconds} s (at most ${Math.floor(b.seconds * series.narration.wordsPerSecond)})`);
    for (const l of b.narration) {
      lineCount++;
      if (!voices.has(l.voice)) problems.push(`${b.id}: voice ${l.voice} is not the film's`);
      if (l.voice !== 'narrator' && !l.evidence) problems.push(`${b.id}: a ${l.voice} line carries its evidence`);
      if (l.voice !== 'narrator' && chapter && !quotes(chapter, l.say))
        problems.push(`${b.id}: the ${l.voice} voice says words that are not the chapter's: "${l.say.slice(0, 80)}"`);
      if (l.evidence) {
        evidenceCount++;
        if (chapter && !chapter.includes(plain(l.evidence))) problems.push(`${b.id}: evidence not in the chapter: "${l.evidence.slice(0, 80)}"`);
      }
    }
  }
  beatCount += beats.length;
  if (Math.abs(at - film.runtime) > 0.01) problems.push(`beats sum to ${at} s, runtime is ${film.runtime} s`);
  const o = ordered.get(id);
  if (o && Math.abs(o.runtime - film.runtime) > 0.01) problems.push(`runtime ${film.runtime} s, the series' order says ${o.runtime} s`);
  const climax = span.get(film.climax);
  if (!climax) problems.push(`climax ${film.climax} is not a beat`);
  else for (const [bid, s] of span) if (s.tension > climax.tension) problems.push(`${bid} is tenser (${s.tension}) than the climax (${climax.tension})`);
  const from = span.get(film.short.from), to = span.get(film.short.to);
  if (!from || !to) problems.push(`short ${film.short.from} to ${film.short.to}: not beats`);
  else if (to.end - from.start > 60 || to.end <= from.start) problems.push(`short runs ${to.end - from.start} s (60 or less, forward)`);
  report(id, problems, `${beats.length} beats, ${film.runtime} s`);
}
// A strategy kept rare stays rare across the series.
const rare = [];
for (const t of strategies.values()) {
  if (!t.perSeries) continue;
  const used = filmFiles.flatMap((f) => json(`data/films/${f}`).acts.flatMap((/** @type {any} */ a) => a.beats.filter((/** @type {any} */ b) => b.strategies.includes(t.id)).map((/** @type {any} */ b) => `${f.replace(/\.json$/, '')}:${b.id}`)));
  if (used.length > t.perSeries) rare.push(`${t.id}: ${used.length} beats (${used.join(', ')}), the series allows ${t.perSeries}`);
}
report('rare strategies', rare, 'each within its limit');
console.log(`films: ${filmFiles.length}, ${beatCount} beats, ${lineCount} lines, ${evidenceCount} with evidence`);

// The stills: declared, shown, and made by digest.
if (fs.existsSync(path.join(DESIGN, 'data/stills.json'))) {
  const stills = json('data/stills.json'), declared = new Set(stills.stills.map((/** @type {any} */ s) => s.id)), problems = [];
  const shown = new Set([...strategies.values()].flatMap((t) => t.stills));
  for (const s of stills.comparisons ?? []) for (const id of s.stills) shown.add(id);
  for (const id of shown) if (!declared.has(id)) problems.push(`${id}: shown, not declared`);
  for (const id of declared) if (!shown.has(id)) problems.push(`${id}: declared, shown nowhere`);
  for (const s of stills.stills) if (s.derive && !declared.has(s.derive.from)) problems.push(`${s.id}: derived from ${s.derive.from}, not declared`);
  for (const s of stills.stills) if (s.derive?.grade && !grades.has(s.derive.grade)) problems.push(`${s.id}: grade ${s.derive.grade} is not the series'`);
  if (fs.existsSync(path.join(DESIGN, 'data/made.json'))) {
    const made = json('data/made.json');
    for (const [id, m] of Object.entries(made.stills)) {
      if (!declared.has(id)) problems.push(`${id}: made, not declared`);
      const file = path.join(DESIGN, 'stills', `${m.sha256}.jpg`);
      if (!fs.existsSync(file)) problems.push(`${id}: stills/${m.sha256}.jpg missing`);
      else if (createHash('sha256').update(fs.readFileSync(file)).digest('hex') !== m.sha256) problems.push(`${id}: not its digest`);
    }
    const kept = new Set(Object.values(made.stills).map((/** @type {any} */ m) => `${m.sha256}.jpg`));
    for (const f of fs.readdirSync(path.join(DESIGN, 'stills'))) if (!kept.has(f)) problems.push(`stills/${f}: made by nothing`);
  }
  report('stills', problems, `${declared.size} declared`);
}

console.log(`\n${found} found in ${Date.now() - started} ms`);
process.exit(found ? 1 : 0);
