// @ts-check
/**
 * The troubleshooting design's data, put together on every request and held to its contracts: the words, the look, the use cases, the
 * screens, the investigations, the scenes and the needs (data/), with what they read from elsewhere by reference, never copied: the one
 * shell's navigation and run strips (the parity design), a procedure's source as API catalogue maintenance keeps it, the person and the
 * run a sibling design keeps (Run Analysis's fixture, circuit maintenance's run and circuits). A screen's held page is resolved to the
 * address its design serves it at (design/scene#beat to that scene's step).
 *
 *   import { bundle } from './bundle.mjs'      bundle() → the data the pages read (bundle.json); throws on the first contract that fails
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import { sha256 } from '../../api-catalogue-maintenance/js/sha256.js';

export const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DESIGNS = path.resolve(DESIGN, '..');
/** @param {string} p a path under the designs folder */
const read = (p) => JSON.parse(fs.readFileSync(path.join(DESIGNS, p), 'utf8'));
const mine = (/** @type {string} */ p) => read('troubleshooting/' + p);
const dir = (/** @type {string} */ p) => fs.readdirSync(path.join(DESIGN, p)).filter((f) => f.endsWith('.json')).sort();

/** Every contract here, compiled with the sibling contracts they reference by $id. */
export function validator() {
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  ajv.addFormat('date-time', /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/);
  ajv.addFormat('date', /^\d{4}-\d{2}-\d{2}$/);
  ajv.addFormat('uri', /^https?:\/\/\S+$/);
  for (const f of ['scene', 'sej-edit', 'sej-source', 'feature-spec', 'panels'].map((n) => 'circuit-maintenance/contracts/' + n + '.draft.schema.json')) ajv.addSchema(read(f));
  for (const f of dir('contracts')) ajv.addSchema(mine('contracts/' + f));
  return ajv;
}

/** @param {any} ajv @param {string} name @param {any} doc @param {string} where */
function hold(ajv, name, doc, where) {
  const v = ajv.getSchema(`https://www.sidefx.io/designs/troubleshooting/${name}.draft.json`);
  if (!v) throw new Error(`no contract ${name}`);
  if (!v(doc)) throw new Error(`${where} breaks ${name}: ${ajv.errorsText(v.errors, { separator: '; ' })}`);
}

/** The step a beat of a sibling's scene stands at (design/scene#beat), as its own address counts them. @param {string} ref */
export function frameOf(ref) {
  const [design, scene, beat] = ref.split(/[/#]/);
  const beats = read(`${design}/data/scenes/${scene}.json`).chapters.flatMap((/** @type {any} */ c) => c.beats);
  const at = beats.findIndex((/** @type {any} */ b) => b.id === beat) + 1;
  if (!at) throw new Error(`${ref}: no such beat`);
  return { key: `${design}/${scene}`, src: `/designs/${design}/prototype.html?scene=${scene}&at=${at}&play=0&framed=1` };
}

/** The lines of a kept source a piece of evidence shows: each range from the first line starting with its first marker. */
function excerpt(/** @type {any} */ ref) {
  const kept = read(ref.file);
  const lines = String(kept.source).split('\n');
  const parts = ref.show.map(([from, to]) => {
    const a = lines.findIndex((l) => l.trimStart().startsWith(from.trimStart()));
    if (a < 0) throw new Error(`${ref.file}: no line starts ${from}`);
    let b = a;
    while (b < lines.length && !lines[b].trimStart().startsWith(to.trimStart())) b++;
    if (b >= lines.length) throw new Error(`${ref.file}: no line starts ${to} after ${from}`);
    return { from: a + 1, to: b + 1, text: lines.slice(a, b + 1).join('\n') };
  });
  const ok = sha256(kept.source) === kept.digest;
  return { object: kept.object, database: kept.database, digest: kept.digest, held: ok, parts };
}

export function bundle() {
  const ajv = validator();
  const surface = mine('data/surface.json'), look = mine('data/look.json'), uses = mine('data/uses.json'), screens = mine('data/screens.json'), needs = mine('data/needs.json');
  hold(ajv, 'surface', surface, 'data/surface.json');
  hold(ajv, 'look', look, 'data/look.json');
  hold(ajv, 'uses', uses, 'data/uses.json');
  hold(ajv, 'screens', screens, 'data/screens.json');
  hold(ajv, 'needs', needs, 'data/needs.json');
  /** @type {Record<string, any>} */ const investigations = {}, scenes = {};
  for (const f of dir('data/investigations')) { const x = mine('data/investigations/' + f); hold(ajv, 'investigation', x, 'data/investigations/' + f); investigations[x.id] = x; }
  for (const f of dir('data/scenes')) { const x = mine('data/scenes/' + f); hold(ajv, 'scene', x, 'data/scenes/' + f); scenes[x.id] = x; }

  // The one shell, as the parity design keeps it: its places with the ones sfx-platform added, in the rail's order.
  const nav = read(surface.shell.from);
  const parity = read('sfx-platform-web-desktop-application-parity/data/surface/surface.json');
  const strips = read('sfx-platform-web-desktop-application-parity/data/surface/strip.json');
  const placesById = new Map([...nav.places, ...surface.shell.added].map((/** @type {any} */ p) => [p.id, p]));
  const places = surface.shell.rail.map((/** @type {string} */ id) => { const p = placesById.get(id); if (!p) throw new Error(`rail names ${id}, which the shell has no place for`); return p; });
  const shell = { places, bar: nav.bar, status: nav.status, session: nav.session, states: nav.states, trail: nav.trail, dock: nav.dock, rail: nav.rail, strip: parity.strip.words, strips: {} };

  // Each screen: its held page's address, and the strip it holds.
  /** @type {Record<string, any>} */ const byId = {};
  for (const s of screens.screens) {
    const x = { ...s };
    if (s.frame?.ref) x.held = frameOf(s.frame.ref);
    else if (s.frame) x.held = { key: s.frame.page + '?' + s.frame.query, src: `/designs/${s.frame.page}?${s.frame.query}` };
    if (s.strip?.run) { const st = strips.strips.circuit[s.strip.run]; if (!st) throw new Error(`${s.id}: the parity design lays out no strip for ${s.strip.run}`); /** @type {any} */ (shell.strips)[s.strip.run] = st; }
    byId[s.id] = x;
  }

  // What each investigation reads from elsewhere.
  for (const inv of Object.values(investigations)) {
    if (inv.principal) {
      const f = read(inv.principal.from);
      inv.person = f.principals.find((/** @type {any} */ p) => p.key === inv.principal.key);
      if (!inv.person) throw new Error(`${inv.id}: ${inv.principal.from} keeps no ${inv.principal.key}`);
    }
    for (const a of [...inv.angles, ...inv.verify]) for (const e of a.evidence ?? []) {
      if (e.kind === 'source') e.read = excerpt(e.ref);
      if (e.kind === 'run') { const r = read(e.run); e.read = { id: r.id, short: r.short, state: r.state, seconds: r.seconds, executions: r.executions.length, capabilities: [...new Set(r.executions.map((/** @type {any} */ x) => x.capability))] }; }
      if (e.kind === 'circuit') { const c = read(e.circuit); e.read = { id: c.id, name: c.name, digest: c.source.definition, steps: c.operations.map((/** @type {any} */ o, /** @type {number} */ i) => ({ n: i + 1, kind: o.kind, slot: o.slot })), outcomes: c.then.variants.map((/** @type {any} */ v) => v.id) }; }
      if (e.kind === 'strip') { const st = strips.strips.circuit[e.capability]; e.read = { run: st.run.short, state: st.run.state, at: st.at, marks: st.marks.length }; }
    }
  }
  // Code in colour: the app's language profiles, where the coding agent design and the app keep them (rule 6).
  const languages = { json: read('coding-agent/data/languages.json').languages.json, sql: JSON.parse(fs.readFileSync(path.join(DESIGNS, '../src/policy/learning-source.json'), 'utf8')).languages.sql };
  return { surface, look, uses: uses.uses, screens: byId, needs: needs.needs, investigations, scenes, shell, languages };
}
