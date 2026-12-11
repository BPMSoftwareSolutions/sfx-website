// @ts-check
/**
 * Audits every scene, beat by beat, for how clearly it shows a capability's feature spec and its SEJ together. Each beat is classed by what
 * it does, and held to what that kind of step must show (docs/sdlc.md: every step shows its SEJ, and the spec it changes):
 *
 *   change      it changes a capability: the strip shows its SEJ before and after, the spec lines it changed (or says the spec is
 *               unchanged), and the telemetry it changed (or says that is unchanged)
 *   part        it opens a part of a circuit: the part's spec beside its SEJ (the linked reveal)
 *   capability  it opens a capability: its spec, or a link to it
 *   ontology    a review step: the finding's capabilities each link to their spec
 *   mcp         a catalogue step on a capability offered to models: its tool beside the spec it is projected from (js/feature.js toolOfFeature)
 *   provider    a provider's port: the spec of the capability that exposes it (or the one its contract writes)
 *   none        it touches no capability, and says so in the report
 *
 * The report is kept as data (data/spec-audit.json, contract contracts/spec-audit.draft.schema.json); scripts/check.mjs runs the audit and
 * fails on any shortfall, or on a kept report that is no longer what the scenes show.
 *
 *   node designs/circuit-maintenance/scripts/spec-audit.mjs            audit, print the shortfalls, write the report
 *   node designs/circuit-maintenance/scripts/spec-audit.mjs --check    exit 1 on a shortfall or a report that differs
 *   import { auditOf } from './spec-audit.mjs';  auditOf(D) → the report
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DESIGN, bundle } from './bundle.mjs';

const imp = (/** @type {string} */ p) => import(pathToFileURL(path.join(DESIGN, p)).href);
const { beatsOf, act } = await imp('js/scene.js');
const { initial, view, stripAt } = await imp('js/app.js');
const { partOf } = await imp('js/lens.js');

const PART = /^(operation|variant|then|field|given|event|slot|provider|model|named)$/;
const has = (/** @type {string} */ h, /** @type {string} */ t) => h.includes(`data-t="${t}"`);

/** What one beat must show, by its kind, and what of it is missing. @param {any} S0 @param {any} S @param {any} D @param {string} html */
function auditBeat(S0, S, D, html) {
  const strip = S.E === S0.E ? null : stripAt(S0.E, S.E, D);
  if (strip) {
    const missing = strip.items.flatMap((/** @type {any} */ it) => {
      const own = html.split(`data-strip="${it.cap}"`)[1] ?? null;
      if (own === null) return [`${it.cap}: no strip`];
      const keeps = !!S.E.circuits[it.cap]?.feature;
      return [
        ...(keeps && !/data-t="strip-spec(-same)?"/.test(own) ? [`${it.cap}: the spec it changed, or that it's unchanged`] : []),
        ...(keeps && !/data-t="strip-telemetry(-same)?"/.test(own) ? [`${it.cap}: the telemetry it changed, or that it's unchanged`] : []),
      ];
    });
    return { kind: 'change', caps: strip.items.map((/** @type {any} */ it) => it.cap), missing };
  }
  const { kind } = partOf(S.sel);
  if (S.view === 'circuit' && S.cap && S.E.circuits[S.cap]?.feature) {
    if (kind && PART.test(kind) && !S.editor && !S.panel) return { kind: 'part', caps: [S.cap], missing: has(html, 'reveal-linked') || /data-reveal="none"/.test(html) ? [] : ['the part\'s spec beside its SEJ'] };
    return { kind: 'capability', caps: [S.cap], missing: /data-t="(top:feature|act:feature|feature|reveal-linked|strip-spec|feature-gherkin)"/.test(html) ? [] : ['its spec, or a link to it'] };
  }
  if (S.view === 'review') return { kind: 'ontology', caps: [], missing: /data-t="(spec-check:[^"]+|spec:[^"]+|rv:repair-estate)"/.test(html) ? [] : ['the spec and SEJ the review holds'] };
  if (S.view === 'mcp' && /^(entry|tool):/.test(S.sel ?? '')) {
    const id = String(S.sel).split(':').slice(1).join(':'), cap = S.E.circuits[id] ? id : null;
    if (cap) return { kind: 'mcp', caps: [cap], missing: has(html, 'mcp-tool-spec') ? [] : ['its tool beside the spec it comes from'] };
  }
  if (S.view === 'providers' && kind === 'port' && !S.panel) return { kind: 'provider', caps: [], missing: has(html, 'pv-spec') ? [] : ['the spec its circuit is written from'] };
  return { kind: 'none', caps: [], missing: [] };
}

/** Every scene audited, beat by beat. @param {any} D */
export function auditOf(D) {
  const scenes = D.story.scenes.map((/** @type {string} */ id) => {
    let S = initial(D, D.scenes[id].start);
    const beats = beatsOf(D.scenes[id]).map((/** @type {any} */ b) => {
      const S0 = S;
      for (const a of b.do) S = act(S, a, D);
      const r = auditBeat(S0, S, D, view(S, D));
      return { id: b.id, kind: r.kind, ...(r.caps.length ? { capabilities: r.caps } : {}), ...(r.missing.length ? { missing: r.missing } : {}) };
    });
    return { scene: id, beats };
  });
  const all = scenes.flatMap((/** @type {any} */ s) => s.beats);
  const byKind = Object.fromEntries([...new Set(all.map((/** @type {any} */ b) => b.kind))].map((k) => [k, { beats: all.filter((/** @type {any} */ b) => b.kind === k).length, short: all.filter((/** @type {any} */ b) => b.kind === k && b.missing).length }]));
  return { $schema: '../contracts/spec-audit.draft.schema.json', about: 'Each beat of every scene, classed by what it does, and what it shows of the feature spec and the SEJ (scripts/spec-audit.mjs).', beats: all.length, byKind, scenes };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const D = bundle(), r = auditOf(D), file = path.join(DESIGN, 'data/spec-audit.json'), text = JSON.stringify(r, null, 2) + '\n';
  const short = r.scenes.flatMap((/** @type {any} */ s) => s.beats.filter((/** @type {any} */ b) => b.missing).map((/** @type {any} */ b) => `${s.scene} ${b.id} (${b.kind}): ${b.missing.join('; ')}`));
  for (const l of short) console.log(l);
  console.log(`${r.beats} beats: ${Object.entries(r.byKind).map(([k, v]) => `${k} ${/** @type {any} */ (v).beats} (${/** @type {any} */ (v).short} short)`).join(', ')}`);
  if (process.argv.includes('--check')) process.exit(short.length || !fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text ? 1 : 0);
  fs.writeFileSync(file, text);
}
