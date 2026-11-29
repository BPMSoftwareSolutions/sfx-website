// @ts-check
/**
 * Everything the agent phone design holds, checked in seconds with no browser and no network. Prints one line per check and exits 1 on any finding.
 *
 *   node designs/agent-phone/scripts/check.mjs
 *
 * What it holds:
 *   - the draft contracts compile, each under its own $id, and every data file holds its contract;
 *   - the story's scenes are the scene files, and every gallery entry names a reply (and a beat) its scene has;
 *   - every reference in a scene: people, channel, speakers, replies, states, actions, options, controls, the rows a call's lines settle, a chart's
 *     sheet, an approval's invoice line, a payment's number, an event's poll; turns, votes and updates come after the reply they act on;
 *   - what the data says adds up: a call's lines run forward and end before its hang-up, every term is settled, a poll has one winner whatever the
 *     person votes, a route leaves in time and starts and ends at its places, every point of a map is on the map;
 *   - every name a text uses ({block.fact}) resolves, and every reply's fallback does (js/facts.js, the code the pages run);
 *   - every glyph named anywhere is in data/glyphs.json, every glyph there is named somewhere, and each draws only shapes;
 *   - every word, mark and state a renderer looks up is declared for its kind or channel, and every one declared is drawn;
 *   - every colour is the data's: each palette has the same names in light and dark (and every channel the same), the stylesheets use exactly those
 *     names and name no colour of their own, and the scripts name none;
 *   - the pages carry no inline script or style, and the scripts set no style but through custom properties and sizes.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';

const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { factsOf, fill, namesIn, pollOf, votesOf, routeOf, blocksOf } = await import(pathToFileURL(path.join(DESIGN, 'js/facts.js')).href);

let failed = 0;
/** @param {string} what @param {string[]} findings */
function report(what, findings) {
  if (!findings.length) { console.log(`holds: ${what}`); return; }
  for (const f of findings) { failed += 1; console.log(`FAILS: ${what}: ${f}`); }
}
const read = (/** @type {string} */ p) => JSON.parse(fs.readFileSync(path.join(DESIGN, p), 'utf8'));
const text = (/** @type {string} */ p) => fs.readFileSync(path.join(DESIGN, p), 'utf8');
const errorsOf = (/** @type {any} */ v, /** @type {string} */ where) => (v.errors ?? []).slice(0, 6).map((/** @type {any} */ e) => `${where}${e.instancePath} ${e.message}${e.params?.additionalProperty ? ` (${e.params.additionalProperty})` : ''}`);

// ------------------------------------------------------------------ contracts
const NAMES = ['story', 'people', 'look', 'channels', 'glyphs', 'kinds', 'scene'];
const ajv = new Ajv2020({ allErrors: true, strict: false });
/** @type {Record<string, any>} */
const V = {};
{
  /** @type {string[]} */
  const found = [];
  for (const n of NAMES) {
    const s = read(`contracts/${n}.draft.schema.json`);
    if (s.$id !== `https://www.sidefx.io/designs/agent-phone/${n}.draft.json`) found.push(`${n}: its $id is ${s.$id}`);
    try { V[n] = ajv.compile(s); } catch (e) { found.push(`${n}: ${/** @type {Error} */ (e).message}`); }
  }
  report('the draft contracts compile, each under its own id', found);
}
const story = read('data/story.json'), people = read('data/people.json').people, look = read('data/look.json');
const channels = read('data/channels.json').channels, glyphs = read('data/glyphs.json').glyphs, kinds = read('data/kinds.json').kinds;
for (const [n, d] of [['story', read('data/story.json')], ['people', read('data/people.json')], ['look', look], ['channels', read('data/channels.json')], ['glyphs', read('data/glyphs.json')], ['kinds', read('data/kinds.json')]]) {
  report(`data/${n}.json holds its contract`, V[n](d) ? [] : errorsOf(V[n], n));
}
const files = fs.readdirSync(path.join(DESIGN, 'data/scenes')).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort();
/** @type {Record<string, any>} */
const scenes = Object.fromEntries(files.map((id) => [id, read(`data/scenes/${id}.json`)]));
for (const [id, s] of Object.entries(scenes)) report(`data/scenes/${id}.json holds its contract`, V.scene(s) ? (s.id === id ? [] : [`its id is ${s.id}`]) : errorsOf(V.scene, id));

// ------------------------------------------------------------------ the story
{
  /** @type {string[]} */
  const found = [];
  if (JSON.stringify([...story.scenes].sort()) !== JSON.stringify(files)) found.push(`the story lists ${story.scenes.join(', ')}; the scene files are ${files.join(', ')}`);
  for (const g of story.gallery) {
    const s = scenes[g.scene];
    if (!s) { found.push(`the gallery names scene ${g.scene}`); continue; }
    if (!blocksOf(s).has(g.block)) found.push(`the gallery names ${g.scene}/${g.block}, which the scene does not send`);
    if (g.through && !s.beats.some((/** @type {any} */ b) => b.id === g.through)) found.push(`the gallery draws ${g.scene} through ${g.through}, which it does not have`);
  }
  const used = new Set(Object.values(scenes).flatMap((s) => [...blocksOf(s).values()].map((b) => b.kind)));
  for (const k of Object.keys(kinds)) if (!used.has(k)) found.push(`no scene sends a ${k}`);
  report('the story names its scenes and the gallery names replies they send; every kind is sent', found);
}

// ------------------------------------------------------------------ scenes
const STATEFUL = { status: 'state', reconcile: 'state', approval: 'state', payment: 'state', checklist: 'state', route: 'state' };
/** Inline controls a kind draws for itself (not in its actions), and the options they take. @type {Record<string, (d: any) => string[] | null>} */
const INLINE = { poll: (d) => d.options.map((/** @type {any} */ o) => o.id), event: () => Object.keys(kinds.event.states), bars: () => null };
const INLINE_ACTION = { poll: 'vote', event: 'rsvp', bars: 'pick' };
const mmss = (/** @type {string} */ t) => { const [m, s] = t.split(':').map(Number); return m * 60 + s; };
for (const [id, s] of Object.entries(scenes)) {
  /** @type {string[]} */
  const found = [];
  const ch = channels[s.channel];
  const who = (/** @type {string} */ p, /** @type {string} */ where) => { if (!people[p]) found.push(`${where}: no person ${p}`); };
  if (!ch) found.push(`no channel ${s.channel}`);
  for (const p of [...s.thread.avatars, s.thread.self, ...Object.keys(s.thread.speakers ?? {})]) who(p, 'thread');
  if (ch?.chrome === 'call' && !s.thread.speakers) found.push('a call names its speakers');
  const ids = s.beats.filter((/** @type {any} */ b) => b.id).map((/** @type {any} */ b) => b.id);
  if (new Set(ids).size !== ids.length) found.push('two beats share an id');
  if (!ids.includes(s.review)) found.push(`the review beat ${s.review} is not a beat`);
  const blocks = blocksOf(s);
  const sent = s.beats.filter((/** @type {any} */ b) => b.kind === 'ui').map((/** @type {any} */ b) => b.block.id);
  if (new Set(sent).size !== sent.length) found.push('two replies share an id');
  /** @type {Map<string, number>} */
  const at = new Map(s.beats.map((/** @type {any} */ b, /** @type {number} */ i) => [b.kind === 'ui' ? b.block.id : `#${i}`, i]));
  const states = (/** @type {string} */ kind) => Object.keys(kinds[kind].states ?? {});
  const state = (/** @type {string} */ kind, /** @type {string} */ st, /** @type {string} */ where) => { if (!states(kind).includes(st)) found.push(`${where}: ${kind} has no state ${st}`); };
  /** @type {Map<string, number>} */
  const stepAt = new Map();
  let lastLine = -1, hung = -1;
  /** @type {Set<string>} */
  const settled = new Set();
  for (const [i, b] of s.beats.entries()) {
    const where = `beat ${i + 1} (${b.kind})`;
    if (b.from) who(b.from, where);
    if (['update', 'vote', 'await'].includes(b.kind) && b.block) {
      const d = blocks.get(b.block);
      if (!d) { found.push(`${where}: no reply ${b.block}`); continue; }
      if (/** @type {number} */ (at.get(b.block)) > i) found.push(`${where}: acts on ${b.block} before it is sent`);
      if (b.kind === 'update') {
        if (!(d.kind in STATEFUL)) found.push(`${where}: a ${d.kind} does not change`);
        if (d.kind === 'status') { if (!Object.hasOwn(d.states, b.state)) found.push(`${where}: unknown status ${b.state}`); }
        else state(d.kind, b.state, where);
        if (d.kind === 'approval') {
          const n = d.steps.findIndex((/** @type {any} */ x) => x.id === b.state), was = stepAt.get(d.id) ?? d.steps.findIndex((/** @type {any} */ x) => x.id === d.state);
          if (n <= was) found.push(`${where}: ${d.id} goes back to ${b.state}`);
          stepAt.set(d.id, n);
        }
      }
      if (b.kind === 'vote') {
        if (d.kind !== 'poll') found.push(`${where}: ${b.block} is not a poll`);
        else { if (!d.voters.includes(b.by)) found.push(`${where}: ${b.by} is not a voter`); if (!d.options.some((/** @type {any} */ o) => o.id === b.option)) found.push(`${where}: no option ${b.option}`); }
      }
      if (b.kind === 'await') {
        const inline = /** @type {any} */ (INLINE_ACTION)[d.kind];
        if (b.action === inline) { const opts = INLINE[d.kind](d); if (opts && !opts.includes(b.option)) found.push(`${where}: ${d.kind} has no option ${b.option}`); }
        else if (!(d.actions ?? []).some((/** @type {any} */ a) => a.id === b.action)) found.push(`${where}: ${b.block} has no control ${b.action}`);
      }
    }
    if (b.kind === 'await' && b.control && !ch?.controls.includes(b.control)) found.push(`${where}: ${s.channel} has no control ${b.control}`);
    if (b.kind === 'line') {
      if (!s.thread.speakers?.[b.speaker]) found.push(`${where}: ${b.speaker} is not a speaker`);
      if (mmss(b.at) <= lastLine) found.push(`${where}: ${b.at} is not after the line before`);
      lastLine = mmss(b.at);
      for (const r of b.settles ?? []) {
        const terms = [...blocks.values()].find((x) => x.kind === 'terms' && x.rows.some((/** @type {any} */ y) => y.id === r));
        if (!terms) found.push(`${where}: no term ${r}`);
        else if (/** @type {number} */ (at.get(terms.id)) > i) found.push(`${where}: settles ${r} before its terms are drawn`);
        settled.add(r);
      }
    }
    if (b.kind === 'hangup') { if (ch?.chrome !== 'call') found.push(`${where}: only a call hangs up`); if (mmss(b.at) < lastLine) found.push(`${where}: hangs up before the last line`); hung = i; }
    if (b.kind === 'line' && hung >= 0) found.push(`${where}: a line after the hang-up`);
  }
  for (const d of blocks.values()) {
    const where = `${d.kind} ${d.id}`;
    if (d.kind === 'status') {
      if (!Object.hasOwn(d.states, d.state)) found.push(`${where}: unknown initial status ${d.state}`);
      for (const s of Object.values(d.states)) {
        if (!glyphs[s.glyph]) found.push(`${where}: unknown status glyph ${s.glyph}`);
        if (s.confirmed > d.milestones.length) found.push(`${where}: more milestones confirmed than declared`);
      }
    } else if (STATEFUL[/** @type {keyof typeof STATEFUL} */ (d.kind)]) state(d.kind, d.state, where);
    for (const a of d.actions ?? []) { if (a.becomes) state(d.kind, a.becomes, `${where} ${a.id}`); if (a.to) who(a.to, `${where} ${a.id}`); }
    if (d.kind === 'sheet') {
      for (const r of d.rows) { who(r.owner, where); if (!d.statuses[r.status]) found.push(`${where}: no status ${r.status}`); }
      const ranks = Object.values(d.statuses).map((/** @type {any} */ x) => x.rank);
      if (new Set(ranks).size !== ranks.length) found.push(`${where}: two statuses share a rank`);
      for (const k of Object.keys(d.statuses)) if (!d.rows.some((/** @type {any} */ r) => r.status === k)) found.push(`${where}: no row is ${k}`);
      if (d.preview > d.rows.length) found.push(`${where}: previews more rows than it has`);
      for (const a of d.actions) if (!['sort', 'open'].includes(a.kind)) found.push(`${where}: a sheet cannot ${a.kind}`);
    }
    if (d.kind === 'bars') {
      const src = blocks.get(d.from);
      if (src?.kind !== 'sheet') found.push(`${where}: ${d.from} is not a sheet in the scene`);
      else if (/** @type {number} */ (at.get(src.id)) > /** @type {number} */ (at.get(d.id))) found.push(`${where}: drawn before its sheet`);
      if (d.group === d.stack) found.push(`${where}: groups and stacks by the same column`);
    }
    if (d.kind === 'reconcile') {
      who(d.approver, where);
      if (new Set(d.lines.map((/** @type {any} */ l) => l.id)).size !== d.lines.length) found.push(`${where}: two lines share an id`);
      if (!d.lines.some((/** @type {any} */ l) => l.quote !== l.invoice)) found.push(`${where}: nothing changed, so nothing to check`);
    }
    if (d.kind === 'approval') {
      who(d.approver, where);
      const src = blocks.get(d.of.block);
      if (src?.kind !== 'reconcile' || !src.lines.some((/** @type {any} */ l) => l.id === d.of.line)) found.push(`${where}: no line ${d.of.block}/${d.of.line}`);
      for (const x of d.steps) state('approval', x.id, where);
      if (!d.steps.some((/** @type {any} */ x) => x.id === d.state)) found.push(`${where}: starts at ${d.state}, not one of its steps`);
    }
    if (d.kind === 'payment') {
      who(d.payee, where);
      if (blocks.get(d.amount.block)?.kind !== 'reconcile') found.push(`${where}: its amount names ${d.amount.block}, not an invoice check`);
      for (const a of d.actions) if (a.kind !== 'pay') found.push(`${where}: a payment cannot ${a.kind}`);
    }
    if (d.kind === 'terms') {
      for (const r of d.rows) { state('terms', r.state, where); if ((r.state === 'changed') !== (r.from != null)) found.push(`${where}: ${r.id} is ${r.state}${r.from != null ? ' with' : ' without'} a change`); }
      for (const r of d.rows) if (!settled.has(r.id)) found.push(`${where}: no line settles ${r.id}, so it listens forever`);
    }
    if (d.kind === 'checklist') { who(d.with, where); for (const it of d.items) state('checklist', it.state, where); if (!s.beats.some((/** @type {any} */ b) => b.kind === 'hangup')) found.push(`${where}: names a call's length, and the scene has no call`); }
    if (d.kind === 'poll') {
      for (const p of d.voters) who(p, where);
      const ballots = votesOf(s, d.id), mine = s.thread.self;
      if (!d.voters.includes(mine)) found.push(`${where}: the person (${mine}) cannot vote`);
      const winners = new Set(d.options.map((/** @type {any} */ o) => pollOf(d, { ...ballots, [mine]: o.id }).leader?.id ?? 'a tie'));
      if (winners.size !== 1 || winners.has('a tie')) found.push(`${where}: what the person votes changes the winner (${[...winners].join(', ')}), and the scene books one`);
      if (!pollOf(d, ballots).closed) found.push(`${where}: never closes; not every voter votes`);
    }
    if (d.kind === 'event') {
      if (blocks.get(d.date.poll)?.kind !== 'poll') found.push(`${where}: its date names ${d.date.poll}, not a poll`);
      for (const p of d.team) who(p, where);
      for (const [p, a] of Object.entries(d.answers)) { if (!d.team.includes(p)) found.push(`${where}: ${p} answers and is not in the team`); state('event', /** @type {string} */ (a), where); }
    }
    if (d.kind === 'route') {
      const M = d.map, [W, H] = M.view, roads = new Set(M.roads.map((/** @type {any} */ r) => r.id));
      const on = (/** @type {number[]} */ p, /** @type {string} */ what) => { if (p[0] < 0 || p[1] < 0 || p[0] > W || p[1] > H) found.push(`${where}: ${what} at ${p.join(',')} is off the map`); };
      for (const a of M.areas) { a.points.forEach((/** @type {number[]} */ p) => on(p, a.name)); if (a.label) on(a.label, `${a.name}'s label`); }
      for (const r of M.roads) r.points.forEach((/** @type {number[]} */ p) => on(p, r.name));
      for (const l of [...M.labels, ...M.closures]) { if (!roads.has(l.road)) found.push(`${where}: no road ${l.road}`); on(l.at, l.road); }
      M.route.forEach((/** @type {number[]} */ p) => on(p, 'the route'));
      for (const p of [M.from, M.to]) { on(p.at, p.label); on(p.labelAt, `${p.label}'s label`); }
      if (M.route[0].join() !== M.from.at.join() || M.route[M.route.length - 1].join() !== M.to.at.join()) found.push(`${where}: the route does not run from ${M.from.label} to ${M.to.label}`);
      if (routeOf(d).spare < 0) found.push(`${where}: leaving at ${d.leave} for ${d.minutes} min arrives after ${d.by}`);
      for (const n of d.notes) if (!glyphs[n.glyph]) found.push(`${where}: no glyph ${n.glyph}`);
      for (const a of d.actions) if (!['share', 'remind'].includes(a.kind) || (a.kind === 'remind' && !(a.at && a.done))) found.push(`${where}: ${a.id} is not a share or a reminder with a time`);
    }
  }
  // every name a text uses resolves, as the page resolves it
  const F = factsOf(s, people);
  const texts = s.beats.flatMap((/** @type {any} */ b) => [b.text, b.fallback, b.answer, b.kind === 'ui' ? b.block.fallback : null].filter(Boolean));
  for (const t of texts) { try { if (namesIn(t).some((n) => !n.includes('.'))) found.push(`“${t}” names a word, not a fact`); else fill(t, {}, F); } catch (e) { found.push(/** @type {Error} */ (e).message); } }
  report(`${id}: every reference holds and every fact it quotes resolves`, found);
}

// ------------------------------------------------------------------ glyphs
{
  /** @type {string[]} */
  const found = [];
  /** @type {Set<string>} */
  const named = new Set();
  const name = (/** @type {string} */ g, /** @type {string} */ where) => { named.add(g); if (!glyphs[g]) found.push(`${where} names glyph ${g}, which data/glyphs.json does not draw`); };
  for (const [k, K] of Object.entries(kinds)) {
    name(K.glyph, k);
    for (const g of Object.values(K.marks ?? {})) name(/** @type {string} */ (g), `${k}'s marks`);
    for (const st of Object.values(K.states ?? {})) if (/** @type {any} */ (st).glyph) name(/** @type {any} */ (st).glyph, `${k}'s states`);
  }
  for (const [c, C] of Object.entries(channels)) for (const g of Object.values(C.glyphs)) name(/** @type {string} */ (g), c);
  for (const [c, C] of Object.entries(story.controls)) name(/** @type {any} */ (C).glyph, `control ${c}`);
  for (const g of Object.values(look.device.glyphs)) name(/** @type {string} */ (g), 'the device');
  for (const s of Object.values(scenes)) for (const b of s.beats) for (const n of b.block?.notes ?? []) name(n.glyph, `${s.id}'s notes`);
  for (const g of Object.keys(glyphs)) if (!named.has(g)) found.push(`glyph ${g} is named nowhere`);
  const TAGS = new Set(['path', 'circle', 'rect', 'g', 'line', 'polyline', 'polygon', 'ellipse']);
  const ATTRS = new Set(['d', 'cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'width', 'height', 'points', 'transform', 'fill', 'stroke', 'stroke-width', 'opacity', 'class']);
  for (const [g, svg] of Object.entries(glyphs)) {
    for (const m of /** @type {string} */ (svg).matchAll(/<\/?([a-zA-Z]+)([^>]*)>/g)) {
      if (!TAGS.has(m[1])) found.push(`glyph ${g} draws <${m[1]}>`);
      for (const a of m[2].matchAll(/([a-zA-Z-]+)="([^"]*)"/g)) {
        if (!ATTRS.has(a[1])) found.push(`glyph ${g} sets ${a[1]}`);
        if ((a[1] === 'fill' || a[1] === 'stroke') && !['currentColor', 'none'].includes(a[2])) found.push(`glyph ${g} paints ${a[2]}; a glyph paints currentColor`);
      }
    }
  }
  report('every glyph named is drawn, every glyph drawn is named, and each draws only shapes in currentColor', found);
}

// ------------------------------------------------------------------ words
const strings = (/** @type {string} */ s) => [...s.matchAll(/'([a-z0-9-]+)'/g)].map((m) => m[1]);
{
  /** @type {string[]} */
  const found = [];
  const blocksJs = text('js/blocks.js');
  const exported = (blocksJs.match(/export const KINDS = .*\(\{([^}]*)\}\)/)?.[1] ?? '').split(',').map((x) => x.trim()).filter(Boolean);
  if (JSON.stringify([...exported].sort()) !== JSON.stringify(Object.keys(kinds).sort())) found.push(`js/blocks.js draws ${exported.join(', ')}; data/kinds.json declares ${Object.keys(kinds).join(', ')}`);
  const sections = blocksJs.split(/^function /m).slice(1).map((x) => ({ name: x.slice(0, x.indexOf('(')), body: x }));
  for (const [k, K] of Object.entries(kinds)) {
    const body = sections.find((x) => x.name === k)?.body;
    if (!body) { found.push(`js/blocks.js has no renderer for ${k}`); continue; }
    const words = new Set([...body.matchAll(/c\.kw\(((?:'[^']*'|[^,(){}])*)/g)].flatMap((m) => strings(m[1])));
    const marks = new Set([...body.matchAll(/c\.km\(([^)]*)\)/g)].flatMap((m) => strings(m[1])));
    for (const w of words) if (!(w in K.words)) found.push(`${k} looks up word ${w}, which data/kinds.json does not declare`);
    for (const w of Object.keys(K.words)) if (!words.has(w)) found.push(`${k} declares word ${w}, which its renderer never draws`);
    for (const m of marks) if (!(m in (K.marks ?? {}))) found.push(`${k} looks up mark ${m}, which data/kinds.json does not declare`);
    for (const m of Object.keys(K.marks ?? {})) if (!marks.has(m)) found.push(`${k} declares mark ${m}, which its renderer never draws`);
    const inCode = new Set(strings(body));
    const inData = new Set(Object.values(scenes).flatMap((s) => [...blocksOf(s).values()].filter((d) => d.kind === k).flatMap((d) => [d.state, ...(d.actions ?? []).map((/** @type {any} */ a) => a.becomes), ...(d.steps ?? []).map((/** @type {any} */ x) => x.id), ...(d.items ?? []).map((/** @type {any} */ x) => x.state), ...(d.rows ?? []).map((/** @type {any} */ x) => x.state), ...Object.values(d.answers ?? {})])));
    for (const st of Object.keys(K.states ?? {})) if (!inCode.has(st) && !inData.has(st) && k !== 'event') found.push(`${k} declares state ${st}, which no reply reaches`);
  }
  // a channel's words and glyphs, as its chrome's code looks them up
  const phoneJs = text('js/phone.js');
  const method = (/** @type {string} */ n) => phoneJs.match(new RegExp(`\\n  (?:async )?${n}\\([^)]*\\) \\{[\\s\\S]*?\\n  \\}\\n`))?.[0] ?? '';
  const CHROME = { messages: ['messages'], whatsapp: ['whatsapp', 'typing', 'meta'], call: ['call', 'clock'] };
  for (const [c, C] of Object.entries(channels)) {
    const code = CHROME[/** @type {keyof typeof CHROME} */ (C.chrome)].map(method).join('\n');
    const words = new Set([...code.matchAll(/\bW\.([a-z][a-zA-Z0-9]*)|this\.ch\.words\.([a-z][a-zA-Z0-9]*)/g)].map((m) => m[1] ?? m[2]));
    const gl = new Set([...code.matchAll(/\bG\.([a-z][a-zA-Z0-9]*)|this\.ch\.glyphs\.([a-z][a-zA-Z0-9]*)/g)].map((m) => m[1] ?? m[2]));
    if (/W\[c\]/.test(code)) for (const x of C.controls) words.add(x);
    if (/G\[c\]/.test(code)) for (const x of C.controls) gl.add(x);
    for (const w of words) if (!(w in C.words)) found.push(`${c} draws word ${w}, which it does not declare`);
    for (const w of Object.keys(C.words)) if (!words.has(w)) found.push(`${c} declares word ${w}, which its chrome never draws`);
    for (const g of gl) if (!(g in C.glyphs)) found.push(`${c} draws glyph ${g}, which it does not declare`);
    for (const g of Object.keys(C.glyphs)) if (!gl.has(g)) found.push(`${c} declares glyph ${g}, which its chrome never draws`);
  }
  report('every word, mark and state a renderer looks up is declared, and every one declared is drawn', found);
}

// ------------------------------------------------------------------ colours
{
  /** @type {string[]} */
  const found = [];
  /** @type {Record<string, Set<string>>} */
  const declared = {};
  for (const [p, P] of Object.entries(look.palettes)) {
    const l = Object.keys(/** @type {any} */ (P).light).sort(), d = Object.keys(/** @type {any} */ (P).dark).sort();
    if (l.join() !== d.join()) found.push(`palette ${p} names ${l.join(', ')} in light and ${d.join(', ')} in dark`);
    declared[p] = new Set(l);
  }
  const chKeys = Object.entries(channels).map(([c, C]) => [c, Object.keys(C.palette.light).sort(), Object.keys(C.palette.dark).sort()]);
  for (const [c, l, d] of chKeys) {
    if (l.join() !== d.join()) found.push(`channel ${c} names different colours in light and dark`);
    if (l.join() !== chKeys[0][1].join()) found.push(`channel ${c} names different colours from ${chKeys[0][0]}`);
  }
  declared.ch = new Set(/** @type {string[]} */ (chKeys[0][1]));
  const css = fs.readdirSync(path.join(DESIGN, 'styles')).map((f) => text(`styles/${f}`).replace(/\/\*[\s\S]*?\*\//g, '')).join('\n');
  /** @type {Record<string, Set<string>>} */
  const used = Object.fromEntries(Object.keys(declared).map((k) => [k, new Set()]));
  for (const m of css.matchAll(/var\(--(pg|tn|mp|orb|ch)-([a-z0-9-]+)\)/g)) used[m[1]].add(m[2]);
  for (const [p, names] of Object.entries(declared)) {
    for (const n of used[p]) if (!names.has(n)) found.push(`the stylesheets use --${p}-${n}, which the data does not declare`);
    for (const n of names) if (!used[p].has(n)) found.push(`the data declares --${p}-${n}, which no stylesheet uses`);
  }
  const literal = /#[0-9a-fA-F]{3,8}\b|\b(rgba?|hsla?)\(|(?<![-\w])(white|black|red|blue|green|gray|grey|orange|yellow|purple|pink)(?![-\w])/;
  for (const line of css.split('\n')) if (literal.test(line)) found.push(`a stylesheet names a colour of its own: ${line.trim().slice(0, 100)}`);
  for (const f of fs.readdirSync(path.join(DESIGN, 'js'))) for (const line of text(`js/${f}`).split('\n')) if (/['"`]#[0-9a-fA-F]{3,8}['"`]|\brgba?\(/.test(line)) found.push(`js/${f} names a colour: ${line.trim().slice(0, 100)}`);
  report('every colour is the data’s: palettes match across themes and channels, and the stylesheets use exactly them', found);
}

// ------------------------------------------------------------------ pages
{
  /** @type {string[]} */
  const found = [];
  for (const p of ['index.html', 'prototype.html']) {
    const html = text(p);
    if (/<style\b|\sstyle=/.test(html)) found.push(`${p} carries a style of its own`);
    for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) if (!/\bsrc=/.test(m[1]) || m[2].trim()) found.push(`${p} carries an inline script`);
  }
  for (const f of fs.readdirSync(path.join(DESIGN, 'js'))) {
    const js = text(`js/${f}`);
    if (/\.style\.(?!setProperty)/.test(js)) found.push(`js/${f} sets a style other than through a custom property or size`);
    if (/innerHTML/.test(js) && f !== 'dom.js') found.push(`js/${f} writes markup; only a glyph from the data is written so`);
    if (/style=/.test(js)) found.push(`js/${f} writes a style attribute`);
  }
  report('the pages carry no inline script or style, and the scripts style only through custom properties', found);
}

console.log(failed ? `${failed} found.` : 'Everything holds.');
process.exit(failed ? 1 : 0);
