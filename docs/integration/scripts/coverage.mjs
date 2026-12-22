// @ts-check
/**
 * Scene and screen coverage for the integration plans written for sfx-platform (docs/integration/README.md).
 *
 * For each plan in docs/integration/plans/, reads the designs it adopts and writes its coverage map: every scene, chapter and beat of
 * the designs (with the hooks each beat acts on, its keys and its SEJ edits), every screen (where a chapter ends, or a page a design
 * draws without a scene), every capture each screen needs (client, theme, size), every declared panel of each surface, every
 * contract and stylesheet the plan takes from the design, by digest, and the runtime kernels every circuit on its surfaces stands over
 * its providers (the kernels document by digest, its profiles, and the rule the verifier holds each capture's providers to). It also writes the plan's coverage section, between the markers in
 * the plan, and a worked example of the evidence ledger sfx-platform keeps. Nothing is typed: every count is the designs' data. And the rest of each
 * plan's prose, by scripts/prose.mjs: every value it quotes from a design written from its source (the plan's facts), as is every value
 * this folder's README quotes (readme.json); every link, design path and cited decision held; and its needs table held to the design's needs.
 * Every adopted design's check calls holdIntegration (or integrationHolds), so no design changes without its plans following.
 *
 *   node docs/integration/scripts/coverage.mjs             write every map, every plan's section and facts, the README's facts and the example ledger
 *   node docs/integration/scripts/coverage.mjs --check     exit 1 when any of them is not what the data gives, a document breaks its
 *                                                          contract, a design's scene is owned by no plan or by two, or a reference or
 *                                                          needs table doesn't hold
 *   import { holdIntegration, integrationHolds } from '…/docs/integration/scripts/coverage.mjs'   the same check, for a design's own check
 *   node docs/integration/scripts/coverage.mjs --verify <map.json> <ledger.json> [--root <dir>]
 *                                                          the verifier sfx-platform takes as its own: every beat, capture, panel,
 *                                                          adopted contract and stylesheet evidenced as the map's rules require, and
 *                                                          every provider a capture draws under the kernel the rule gives it
 *                                                          (with --root, every file read and its digest held). Exit 1 when not
 *
 * Reads only this repository's files, in a second or two. Writes only docs/integration/coverage/, docs/integration/examples/, the
 * section between `<!-- coverage:begin` and `<!-- coverage:end -->` in each plan, and what stands between fact markers in each plan and
 * the README.
 *
 * The experience is the first upstream contract (docs/scenario-driven-architecture.md): a design that holds one (data/experience-contract.json)
 * is named in the map by its service, feature and digest, and every beat of it names the feature's scenario it demonstrates (`serves`); a
 * design that holds none is counted as owing one, so no plan can read a legacy design as the standard.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv/dist/2020.js';
import { factsOf, withFacts, referencesOf, needsOf, headingsIn, bindingsOf, withBindings } from './prose.mjs';
import { readExperience, stepCaptions } from '../../../designs/circuit-maintenance/scripts/experience.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASE = path.resolve(HERE, '..');
const ROOT = path.resolve(BASE, '../..');
const DESIGNS = path.join(ROOT, 'designs');
const BEGIN = '<!-- coverage:begin';
const END = '<!-- coverage:end -->';
const TARGETS = ['click', 'hover', 'type', 'select', 'choose', 'menu'];

/** What the ledger must hold for each kind of item. The verifier reads these from the map, never from here. */
export const EVIDENCE = {
  beat: ['replay', 'hooks'],
  capture: ['screenshot', 'console', 'nothing-admitted'],
  panel: ['handle', 'variable'],
  contract: ['held'],
  style: ['carried'],
  served: ['reference'],
};
/** What the ledger must hold for the kernels, in a map whose plan draws circuits: each capture on a surface that draws them records its
 * providers and their kernels; each provider stands under one kernel of the document, wired once; by the rule; and each such surface has a
 * capture that draws a provider. */
export const KERNEL_EVIDENCE = ['recorded', 'wired', 'rule', 'seen'];
/** The rule, in words, as the verifier holds it. */
export const KERNEL_RULE = "Every provider a circuit draws on a surface that draws circuits stands under exactly one runtime kernel, wired to it once: the kernel its profile names (a profile of the kernels document, or the one its port's declared language gives it), else the run's own kernel through the generic capability invocation, which is the document's first when the run names none.";

/** @param {unknown} v @returns {string} */
export function canon(v) {
  if (Array.isArray(v)) return `[${v.map(canon).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v).sort().map(k => `${JSON.stringify(k)}:${canon(/** @type {any} */ (v)[k])}`).join(',')}}`;
  return JSON.stringify(v);
}
/** @param {string | Buffer} s */
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
/** The digest of a document's canonical JSON. @param {unknown} v */
export const digestOf = v => `sha256:${sha(canon(v))}`;

/** @param {string} file */
const json = file => JSON.parse(fs.readFileSync(file, 'utf8'));
/** @param {any} doc @param {string} pointer */
function at(doc, pointer) {
  let v = doc;
  for (const part of pointer.split('/').slice(1).map(p => p.replace(/~1/g, '/').replace(/~0/g, '~'))) {
    if (v == null || !(part in Object(v))) throw new Error(`no ${pointer}`);
    v = v[part];
  }
  return v;
}
/** @param {string} text @param {Record<string, {key: string, item: any}>} vars */
const fill = (text, vars) => text.replace(/\{([a-z0-9-]+)(?:\.([a-zA-Z0-9_-]+))?\}/g, (whole, name, field) => {
  const v = vars[name];
  if (!v) return whole;
  if (!field) return v.key;
  const f = v.item && typeof v.item === 'object' ? v.item[field] : undefined;
  if (f === undefined || f === null) throw new Error(`{${name}.${field}}: ${v.key} has no ${field}`);
  return String(f);
});
/** @param {string} pattern @param {string} id */
const matches = (pattern, id) => new RegExp(`^${pattern.split('*').map(s => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`).test(id);

function validators() {
  const ajv = new Ajv({ strict: false, allErrors: true });
  ajv.addFormat('date-time', true);
  /** @type {Record<string, import('ajv').ValidateFunction>} */
  const v = {};
  for (const name of ['plan', 'coverage', 'evidence', 'readme']) v[name] = ajv.compile(json(path.join(BASE, 'contracts', `${name}.draft.schema.json`)));
  return v;
}
/** @param {import('ajv').ValidateFunction} validate @param {unknown} doc @param {string} what */
function hold(validate, doc, what) {
  if (validate(doc)) return [];
  return (validate.errors || []).map(e => `${what}: ${e.instancePath || '/'} ${e.message}`);
}

/** Each plan's mapping, by name order. */
function plansOf() {
  const dir = path.join(BASE, 'plans');
  return fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort().map(f => ({ file: path.join(dir, f), plan: json(path.join(dir, f)) }));
}
/** @param {string} design */
const scenesDir = design => path.join(DESIGNS, design, 'data', 'scenes');
/** A design's experience contract, the first upstream contract, where it holds one. @param {string} design */
const experienceOf = design => {
  const dir = path.join(DESIGNS, design);
  if (!fs.existsSync(path.join(dir, 'data/experience-contract.json'))) return null;
  const { experience, sources } = readExperience(dir);
  const obligations = path.join(dir, 'data/obligations.json');
  const docs = sceneIds(design).map((/** @type {string} */ id) => json(path.join(scenesDir(design), `${id}.json`)));
  const captions = stepCaptions(experience, docs, fs.existsSync(obligations) ? json(obligations).obligations : []);
  return { ...experience, sources, captions };
};
/** @param {string} design @returns {string[]} */
const sceneIds = design => fs.existsSync(scenesDir(design)) ? fs.readdirSync(scenesDir(design)).filter(f => f.endsWith('.json')).sort().map(f => f.slice(0, -5)) : [];

/** Which plan owns each scene of each design a plan names; every scene owned exactly once. @param {any[]} plans */
function ownership(plans) {
  /** @type {Map<string, string[]>} */
  const owners = new Map();
  const named = new Set();
  for (const plan of plans) for (const d of plan.designs) {
    named.add(d.id);
    const all = sceneIds(d.id);
    const owned = d.scenes === 'all' ? all : d.scenes === 'none' ? [] : d.scenes;
    for (const s of owned) {
      if (!all.includes(s)) throw new Error(`${plan.id}: ${d.id} has no scene ${s}`);
      owners.set(`${d.id}/${s}`, [...(owners.get(`${d.id}/${s}`) || []), plan.id]);
    }
  }
  const problems = [];
  for (const d of [...named].sort()) for (const s of sceneIds(d)) {
    const o = owners.get(`${d}/${s}`) || [];
    if (o.length === 0) problems.push(`scene ${d}/${s} is owned by no plan`);
    if (o.length > 1) problems.push(`scene ${d}/${s} is owned by ${o.join(' and ')}`);
  }
  return problems;
}

/** @param {any} action */
function hooksOf(action) {
  const out = TARGETS.filter(k => typeof action[k] === 'string').map(k => action[k]);
  if (typeof action.paste === 'string') out.push(action.paste);
  return out;
}

/** The items an axis gives, each with its key. @param {string} design @param {any} axis */
function axisItems(design, axis) {
  if (axis.values) return axis.values.map((/** @type {string} */ v) => ({ key: v, item: v }));
  const items = axis.file
    ? at(json(path.join(DESIGNS, design, axis.file)), axis.pointer)
    : fs.readdirSync(path.join(DESIGNS, design, axis.dir)).filter(f => f.endsWith('.json')).sort().map(f => json(path.join(DESIGNS, design, axis.dir, f)))
      .filter(doc => Object.entries(axis.where || {}).every(([p, v]) => { try { return at(doc, p) === v; } catch { return false; } }));
  if (!Array.isArray(items) || !items.length) throw new Error(`${design}: an axis gives no items`);
  return items.map((/** @type {any} */ item) => ({ key: String(at(item, axis.key)), item }));
}
/** @param {[string, {key: string, item: any}[]][]} axes @returns {Record<string, {key: string, item: any}>[]} */
function product(axes) {
  if (!axes.length) return [{}];
  const [[name, items], ...rest] = axes;
  return items.flatMap(it => product(rest).map(r => ({ [name]: it, ...r })));
}

/** The panels a surface declares, read from the designs' data. @param {any} source */
function panelsOf(source) {
  const list = at(json(path.join(DESIGNS, source.design, source.file)), source.pointer);
  if (!Array.isArray(list)) throw new Error(`${source.design}/${source.file}${source.pointer} is not a list of panels`);
  return list
    .filter((/** @type {any} */ p) => !(source.except || []).includes(p.id) && (!source.only || source.only.includes(p.id)))
    .map((/** @type {any} */ p) => ({ id: p.id, selector: p.selector, edge: p.edge, variable: p.variable, min: p.min, max: p.max, size: p.size }));
}

/** A plan's coverage map, from its mapping and the designs' data. @param {any} plan */
export function mapOf(plan) {
  const surfaces = new Map(plan.surfaces.map((/** @type {any} */ s) => [s.id, s]));
  /** @param {string} id @param {string} where */
  const surface = (id, where) => { if (!surfaces.has(id)) throw new Error(`${plan.id}: ${where} names no surface ${id}`); return id; };
  const scenes = [];
  const screens = [];
  const designs = [];
  /** @type {string[]} */
  const lastScreens = [];
  for (const d of plan.designs) {
    surface(d.surface, d.id);
    const owned = d.scenes === 'all' ? sceneIds(d.id) : d.scenes === 'none' ? [] : d.scenes;
    const docs = owned.map((/** @type {string} */ s) => json(path.join(scenesDir(d.id), `${s}.json`)));
    const xp = experienceOf(d.id);
    const features = xp?.features.map((/** @type {any} */ { scene, feature }) => ({
      scene, feature: feature.id, source: xp.sources[scene], scenarios: feature.scenarios.map((/** @type {any} */ s) => s.id),
    }));
    if (owned.length) designs.push({ id: d.id, scenes: owned.length, digest: digestOf(docs), experience: xp ? { service: xp.service.id, features, digest: digestOf({ service: xp.service, features: xp.features, consumers: xp.consumers, providerNames: xp.providerNames ?? {} }) } : 'owed' });
    for (const doc of docs) {
      const id = `${d.id}/${doc.id}`;
      const seen = new Set();
      const chapters = doc.chapters.map((/** @type {any} */ c) => {
        if (seen.has(c.id)) throw new Error(`${id}: chapter ${c.id} twice`);
        seen.add(c.id);
        const beatIds = new Set();
        const beats = c.beats.map((/** @type {any} */ b) => {
          if (beatIds.has(b.id)) throw new Error(`${id}/${c.id}: beat ${b.id} twice`);
          beatIds.add(b.id);
          const acts = b.do || [];
          const beat = /** @type {any} */ ({ id: `${id}/${c.id}/${b.id}` });
          if (b.by) beat.by = b.by;
          beat.hooks = [...new Set(acts.flatMap(hooksOf))];
          beat.keys = [...new Set(acts.filter((/** @type {any} */ a) => typeof a.key === 'string').map((/** @type {any} */ a) => a.key))];
          // A beat's SEJ: the edits it carries, or, where a design's SEJ is written by rule, the writer's parts it picks and the mend it lands.
          beat.sej = Array.isArray(b.sej) ? b.sej.length : (Array.isArray(b.write) ? b.write.length : 0) + (b.mend ? 1 : 0);
          // What the beat demonstrates, upstream: a scenario of its design's experience contract, never one the design doesn't hold.
          if (b.serves) {
            if (!xp) throw new Error(`${beat.id} serves ${b.serves.scenario}, and ${d.id} holds no experience contract`);
            const owner = features.find((/** @type {any} */ f) => f.scene === doc.id);
            if (!owner?.scenarios.includes(b.serves.scenario)) throw new Error(`${beat.id} has no scenario in its scene's feature`);
            const { caption, providers } = xp.captions.get(b.id);
            const visuals = Object.fromEntries(['given', 'when', 'then'].map(phase => {
              const item = b.shows?.[phase];
              if (!item) throw new Error(`${beat.id}: missing visual for ${phase}`);
              const fields = Array.from(/** @type {string} */ (item.value).matchAll(/\{([\w.-]+)\}/g), m => m[1]);
              return [phase, [...new Set([...fields, item.list, item.diagram?.field].filter(Boolean))]];
            }));
            beat.serves = { scenario: b.serves.scenario, subjects: b.serves.subjects || [], caption, providers: providers.map((/** @type {any} */ p) => p.id), visuals };
          } else if (xp) throw new Error(`${beat.id} serves no scenario of ${xp.service.id}`);
          return beat;
        });
        const screen = `${id}/${c.id}`;
        screens.push({ id: screen, design: d.id, title: `${doc.title}: ${c.title}`, surface: d.surface, scene: id, beat: beats[beats.length - 1].id });
        return { id: c.id, title: c.title, screen, beats };
      });
      lastScreens.push(chapters[chapters.length - 1].screen);
      const scene = /** @type {any} */ ({ id, design: d.id, title: doc.title, surface: d.surface, replay: d.replay || '' });
      if (doc.start && doc.start.after) scene.after = `${d.id}/${doc.start.after}`;
      scene.digest = digestOf(doc);
      scene.chapters = chapters;
      if (!scene.replay) throw new Error(`${plan.id}: ${d.id} owns scenes and names no replay`);
      scenes.push(scene);
    }
  }
  for (const s of plan.screens || []) {
    surface(s.surface, s.id);
    const axes = Object.entries(s.axes || {}).map(([name, axis]) => /** @type {[string, any[]]} */ ([name, axisItems(s.design, axis)]));
    for (const vars of product(axes)) {
      const keys = axes.map(([name]) => vars[name].key);
      screens.push({ id: [s.design, s.id, ...keys].join('/'), design: s.design, title: fill(s.title, vars), surface: s.surface, address: fill(s.address, vars), reach: fill(s.reach, vars) });
    }
  }
  const ids = new Set();
  for (const s of screens) { if (ids.has(s.id)) throw new Error(`${plan.id}: screen ${s.id} twice`); ids.add(s.id); }

  /** @type {Map<string, any>} */
  const captures = new Map();
  for (const rule of plan.captures) {
    const chosen = screens.filter(s =>
      (!rule.designs || rule.designs.includes(s.design)) &&
      (rule.screens === 'all' || (rule.screens === 'last' ? lastScreens.includes(s.id) : rule.screens.some((/** @type {string} */ p) => matches(p, s.id)))));
    if (!chosen.length) throw new Error(`${plan.id}: a capture rule chooses no screen`);
    for (const s of chosen) for (const client of rule.clients) for (const theme of rule.themes) {
      const id = `${s.id}@${client}-${theme}-${rule.width}`;
      if (!captures.has(id)) captures.set(id, { id, screen: s.id, client, theme, width: rule.width, height: rule.height });
    }
  }
  for (const s of screens) {
    s.captures = [...captures.values()].filter(c => c.screen === s.id).map(c => c.id);
    if (!s.captures.length) throw new Error(`${plan.id}: screen ${s.id} has no capture`);
  }

  const outSurfaces = plan.surfaces.map((/** @type {any} */ s) => {
    const o = /** @type {any} */ ({ id: s.id, title: s.title, address: s.address });
    for (const k of ['page', 'stylesheet', 'reach']) if (s[k]) o[k] = s[k];
    if (s.circuits) o.circuits = true;
    o.panels = (s.panels || []).flatMap(panelsOf);
    o.screens = screens.filter(x => x.surface === s.id).length;
    return o;
  });
  const contracts = plan.designs.flatMap((/** @type {any} */ d) => d.contracts.map((/** @type {string} */ name) => {
    const file = path.join(DESIGNS, d.id, 'contracts', `${name}.draft.schema.json`);
    if (!fs.existsSync(file)) throw new Error(`${plan.id}: ${d.id} has no contract ${name}`);
    return { design: d.id, name, digest: digestOf(json(file)) };
  }));
  const styles = plan.designs.flatMap((/** @type {any} */ d) => d.styles.map((/** @type {string} */ name) => {
    const file = path.join(DESIGNS, d.id, name);
    if (!fs.existsSync(file)) throw new Error(`${plan.id}: ${d.id} has no stylesheet ${name}`);
    return { design: d.id, name, digest: `sha256:${sha(fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n'))}` };
  }));
  const beats = scenes.flatMap(s => s.chapters.flatMap((/** @type {any} */ c) => c.beats));
  const circuitSurfaces = plan.surfaces.filter((/** @type {any} */ s) => s.circuits).map((/** @type {any} */ s) => s.id);
  /** @type {any} */
  let kernels = null;
  if (plan.kernels) {
    const file = path.join(DESIGNS, plan.kernels.design, plan.kernels.file);
    if (!fs.existsSync(file)) throw new Error(`${plan.id}: ${plan.kernels.design} has no ${plan.kernels.file}`);
    if (!circuitSurfaces.length) throw new Error(`${plan.id}: names a kernels document and no surface that draws circuits`);
    const doc = json(file);
    kernels = {
      design: plan.kernels.design,
      file: plan.kernels.file,
      digest: digestOf(doc),
      rule: KERNEL_RULE,
      kernels: doc.kernels.map((/** @type {any} */ k) => ({ id: k.id, word: k.word, runtime: k.runtime })),
      profiles: Object.fromEntries(Object.entries(doc.profiles || {}).map(([p, v]) => [p, /** @type {any} */ (v).kernel])),
      run: doc.kernels[0].id,
      surfaces: circuitSurfaces,
    };
  } else if (circuitSurfaces.length) throw new Error(`${plan.id}: its surfaces draw circuits and it names no kernels document`);
  const screenOn = new Map(screens.map(s => [s.id, s.surface]));
  return {
    $schema: '../contracts/coverage.draft.schema.json',
    plan: { id: plan.id, title: plan.title, dependsOn: plan.dependsOn || [], about: plan.about },
    designs,
    surfaces: outSurfaces,
    scenes,
    screens,
    captures: [...captures.values()],
    adopted: { contracts, styles },
    ...(kernels ? { kernels } : {}),
    // Every section of the plan, bound upstream: the scenarios it carries out, the consumers and contracts that carry them, and the beats that demonstrate them.
    ...(plan.binds ? { sections: bindingsOf(plan, experienceOf(plan.binds.design), null).sections.map((/** @type {any} */ x) => ({ ...x,
      beats: beats.filter(b => b.serves && b.id.startsWith(`${plan.binds.design}/`) && x.scenarios.includes(`${b.id.split('/')[1]}/${b.serves.scenario}`)).map(b => b.id) })) } : {}),
    evidence: { ...EVIDENCE, ...(kernels ? { kernels: KERNEL_EVIDENCE } : {}), ...(beats.some(b => b.serves) ? { served: ['reference', 'caption', 'providers', 'visuals'] } : {}) },
    totals: {
      scenes: scenes.length,
      chapters: scenes.reduce((n, s) => n + s.chapters.length, 0),
      beats: beats.length,
      sej: beats.filter(b => b.sej > 0).length,
      served: beats.filter(b => b.serves).length,
      owed: designs.filter(d => d.experience === 'owed').length,
      agent: beats.filter(b => b.by).length,
      hooks: new Set(beats.flatMap(b => b.hooks)).size,
      screens: screens.length,
      captures: captures.size,
      panels: outSurfaces.reduce((/** @type {number} */ n, /** @type {any} */ s) => n + s.panels.length, 0),
      contracts: contracts.length,
      styles: styles.length,
      ...(kernels ? { kernels: [...captures.values()].filter(c => circuitSurfaces.includes(screenOn.get(c.screen))).length } : {}),
    },
  };
}

/** @param {string} s */
const code = s => `\`${s}\``;
/** @param {any} rule @param {any} plan */
function ruleWords(rule) {
  const which = rule.screens === 'all' ? 'every screen' : rule.screens === 'last' ? "each scene's last screen" : `the screens ${rule.screens.map(code).join(', ')}`;
  const of = rule.designs ? ` of ${rule.designs.map(code).join(', ')}` : '';
  const clients = rule.clients.map((/** @type {string} */ c) => c === 'web' ? 'the web app' : 'the desktop app').join(' and ');
  const themes = rule.themes.map((/** @type {string} */ t) => t === 'dark' ? 'Dark' : 'Light').join(' and ');
  return `${which}${of}: ${clients}, ${themes}, ${rule.width} × ${rule.height}`;
}

/** The plan's coverage section, written between its markers. @param {any} map @param {any} plan */
export function sectionOf(map, plan) {
  const t = map.totals;
  const L = [];
  L.push(`${BEGIN}: written by docs/integration/scripts/coverage.mjs from docs/integration/plans/${plan.id}.json and the designs' data. Do not edit it by hand: run the tool. -->`);
  L.push('');
  L.push(`**The map:** [\`docs/integration/coverage/${plan.id}.json\`](integration/coverage/${plan.id}.json), held to [its contract](integration/contracts/coverage.draft.schema.json). Map digest \`${digestOf(map)}\`. Every count here is the map's, read from the designs' data; where other prose in this plan gives a different number, the map is right.`);
  L.push('');
  L.push('| Design | Plays on | Replayed by | Scenes | Screens | Beats | With SEJ edits | The agent\'s | Hooks |');
  L.push('|---|---|---|---|---|---|---|---|---|');
  for (const d of plan.designs) {
    const sc = map.scenes.filter((/** @type {any} */ s) => s.design === d.id);
    const scr = map.screens.filter((/** @type {any} */ s) => s.design === d.id);
    if (!sc.length && !scr.length) continue;
    const bs = sc.flatMap((/** @type {any} */ s) => s.chapters.flatMap((/** @type {any} */ c) => c.beats));
    const surf = map.surfaces.find((/** @type {any} */ s) => s.id === d.surface);
    L.push(`| ${code(d.id)} | ${surf.title} (${code(surf.address)}) | ${d.replay ? (/\s/.test(d.replay) ? d.replay : code(d.replay)) : '—'} | ${sc.length} | ${scr.length} | ${bs.length} | ${bs.filter((/** @type {any} */ b) => b.sej).length} | ${bs.filter((/** @type {any} */ b) => b.by).length} | ${new Set(bs.flatMap((/** @type {any} */ b) => b.hooks)).size} |`);
  }
  L.push(`| **All** | | | ${t.scenes} | ${t.screens} | ${t.beats} | ${t.sej} | ${t.agent} | ${t.hooks} |`);
  L.push('');
  if (map.scenes.length) {
    L.push("**Every scene, and the screens it ends its chapters on, in order.** A scene's screen is reached by replaying the scene through that chapter's last beat.");
    L.push('');
    L.push('| Scene | Screens (chapters) | Beats | With SEJ edits | The agent\'s |');
    L.push('|---|---|---|---|---|');
    for (const s of map.scenes) {
      const bs = s.chapters.flatMap((/** @type {any} */ c) => c.beats);
      const after = s.after ? ` (starts where ${code(s.after.split('/').pop())} ends)` : '';
      L.push(`| ${code(s.id)}: ${s.title}${after} | ${s.chapters.map((/** @type {any} */ c) => code(c.id)).join(' · ')} | ${bs.length} | ${bs.filter((/** @type {any} */ b) => b.sej).length} | ${bs.filter((/** @type {any} */ b) => b.by).length} |`);
    }
    L.push('');
  }
  {
    const held = map.designs.filter((/** @type {any} */ d) => d.experience !== 'owed'), owed = map.designs.filter((/** @type {any} */ d) => d.experience === 'owed');
    const beatsOf = (/** @type {string} */ id) => map.scenes.filter((/** @type {any} */ s) => s.design === id).flatMap((/** @type {any} */ s) => s.chapters.flatMap((/** @type {any} */ c) => c.beats)).length;
    if (held.length || owed.length) {
      const words = held.map((/** @type {any} */ d) => `${code(d.id)} serves ${code(d.experience.service)} at ${code(d.experience.digest)}. Each of its ${beatsOf(d.id)} steps demonstrates a scenario in its scene’s feature. ${d.experience.features.map((/** @type {any} */ f) => `${code(f.scene)} reads ${code(f.source)}`).join(', ')}. Replay checks the scenario reference, visible Given, When and Then, highlighted providers and the fields visible in the application for each clause. The caption alone cannot establish any of those fields.`);
      if (owed.length) words.push(`${owed.map((/** @type {any} */ d) => code(d.id)).join(', ')} ${owed.length === 1 ? 'holds' : 'hold'} no experience contract: ${owed.reduce((n, /** @type {any} */ d) => n + beatsOf(d.id), 0)} beats name no scenario, and the map counts ${owed.length === 1 ? 'it' : 'them'} as owing one. A design that owes one is brought under the rule in the piece of work that next changes its scenes, and is never the pattern for a new one.`);
      L.push(`**The experience contract, upstream of every beat** ([the rule](scenario-driven-architecture.md)). ${words.join(' ')}`);
      L.push('');
    }
  }
  if ((plan.screens || []).length) {
    L.push('**Screens without a scene.** Each is reached at its address, then as it says.');
    L.push('');
    L.push('| Screens | On | Address | Reached by | How many |');
    L.push('|---|---|---|---|---|');
    for (const s of plan.screens) {
      const n = map.screens.filter((/** @type {any} */ x) => x.id === `${s.design}/${s.id}` || x.id.startsWith(`${s.design}/${s.id}/`)).length;
      const axes = Object.entries(s.axes || {}).map(([name, axis]) => `${name}: ${axisItems(s.design, axis).map(i => code(i.key)).join(', ')}`).join('; ');
      const surf = map.surfaces.find((/** @type {any} */ x) => x.id === s.surface);
      L.push(`| ${code(`${s.design}/${s.id}`)}: ${s.title}${axes ? ` (${axes})` : ''} | ${surf.title} | ${code(s.address)} | ${s.reach} | ${n} |`);
    }
    L.push('');
  }
  L.push('**The surfaces, and the panels each declares.** Every panel is drawn with its handle and sized by its variable alone.');
  L.push('');
  L.push('| Surface | Address | Drawn by | Look | Panels (variable) | Screens |');
  L.push('|---|---|---|---|---|---|');
  for (const s of map.surfaces) {
    L.push(`| ${s.title} | ${code(s.address)} | ${s.page ? code(s.page) : '—'} | ${s.stylesheet ? code(s.stylesheet) : '—'} | ${s.panels.length ? s.panels.map((/** @type {any} */ p) => `${code(p.id)} (${code(p.variable)})`).join(' · ') : '—'} | ${s.screens} |`);
  }
  L.push('');
  L.push(`**The captures.** ${plan.captures.map(ruleWords).join('. ')}. ${t.captures} captures in all.`);
  L.push('');
  if (map.kernels) {
    const K = map.kernels;
    const word = (/** @type {string} */ id) => K.kernels.find((/** @type {any} */ k) => k.id === id)?.word ?? id;
    const titles = K.surfaces.map((/** @type {string} */ id) => `*${map.surfaces.find((/** @type {any} */ x) => x.id === id).title}*`);
    const on = titles.length > 1 ? `${titles.slice(0, -1).join(', ')} and ${titles[titles.length - 1]}` : titles[0];
    const prof = Object.entries(K.profiles);
    L.push(`**The runtime kernels in every circuit** ([the shared engine's decision 11](sej-engine-integration.md#11-every-circuit-stands-its-runtime-kernels-over-its-providers)). On ${on}, every provider a circuit draws stands under the runtime kernel that runs it, wired to it once. The kernels are ${K.kernels.map((/** @type {any} */ k) => `${k.word} (${k.runtime})`).join(', ')}, from ${code(`${K.design}/${K.file}`)} at \`${K.digest}\`. ${prof.length} providers have a profile that names their kernel (${prof.map(([p, k]) => `${code(p)} on ${word(/** @type {string} */ (k))}`).join(', ')}), and a provider whose port declares its entries' language is profiled by it. Every other provider stands under the run's own kernel through the generic capability invocation: ${word(K.run)} when the run names none. Every capture of a screen on these surfaces (${t.kernels} of them) records each provider it draws, the kernel it stands under, how, and its wires to a kernel. The verifier holds each provider to this rule, and each surface to at least one capture that draws one.`);
    L.push('');
  }
  const byDesign = (/** @type {any[]} */ list) => [...new Set(list.map(x => x.design))].map(d => `${code(d)}: ${list.filter(x => x.design === d).map(x => code(x.name)).join(', ')}`).join('; ');
  L.push(`**Taken from the designs.** Contracts: ${map.adopted.contracts.length ? byDesign(map.adopted.contracts) : 'none'}. Stylesheets: ${map.adopted.styles.length ? byDesign(map.adopted.styles) : 'none'}. Each is in the map with the digest it was taken at.`);
  L.push('');
  L.push(END);
  return L.join('\n');
}

/** A worked example of the ledger: the first scene's first chapter, its captures, the first panel, contract and stylesheet. @param {any} map */
export function exampleOf(map) {
  const zero = '0'.repeat(64);
  const file = (/** @type {string} */ p) => ({ path: p, sha256: zero });
  const scene = map.scenes[0];
  const chapter = scene.chapters[0];
  const screen = map.screens.find((/** @type {any} */ s) => s.id === chapter.screen);
  const surface = map.surfaces.find((/** @type {any} */ s) => s.panels.length);
  const at = '2026-12-12T00:00:00Z';
  const dir = `docs/${map.plan.id}/coverage`;
  return {
    $schema: '../contracts/evidence.draft.schema.json',
    plan: map.plan.id,
    map: digestOf(map),
    platform: { commit: '0000000', at },
    runs: [
      { id: 'replay', tool: scene.replay, client: 'node', started: at, ended: at, log: file(`${dir}/replay.log`), passed: true },
      { id: 'capture', tool: 'the capture tool: each screen reached by replaying its scene in the client, then shot', client: 'web', started: at, ended: at, log: file(`${dir}/capture-web.log`), passed: true },
      { id: 'contracts', tool: 'the contracts test', client: 'node', started: at, ended: at, log: file(`${dir}/contracts.log`), passed: true },
    ],
    beats: Object.fromEntries(chapter.beats.map((/** @type {any} */ b) => [b.id, { run: 'replay', held: true, hooks: Object.fromEntries(b.hooks.map((/** @type {string} */ h) => [h, 'found'])), ...(b.serves ? { reference: b.serves.scenario, caption: b.serves.caption, providers: b.serves.providers, visuals: b.serves.visuals } : {}), view: `sha256:${zero}` }])),
    captures: Object.fromEntries(screen.captures.filter((/** @type {string} */ c) => c.includes('@web-')).map((/** @type {string} */ c) => [c, {
      run: 'capture',
      screenshot: file(`${dir}/shots/${c.replace(/[/@]/g, '_')}.png`),
      console: { errors: 0, warnings: 0, log: file(`${dir}/console/${c.replace(/[/@]/g, '_')}.log`) },
      admitted: [],
      ...(map.kernels && map.kernels.surfaces.includes(screen.surface) ? { kernels: { run: null, providers: [] } } : {}),
    }])),
    panels: surface ? { [`${surface.id}/${surface.panels[0].id}`]: { capture: screen.captures[0], handle: true, variable: surface.panels[0].variable, fixed: false } } : {},
    contracts: map.adopted.contracts.length ? { [`${map.adopted.contracts[0].design}/${map.adopted.contracts[0].name}`]: { file: 'the sfx-platform contract it became', held: true, documents: 1 } } : {},
    styles: map.adopted.styles.length ? { [`${map.adopted.styles[0].design}/${map.adopted.styles[0].name}`]: { file: 'the sfx-platform stylesheet that carries it', carried: true } } : {},
  };
}

/**
 * Is every item of the map evidenced as its rules require? sfx-platform takes this logic as its own coverage test.
 * @param {any} map @param {any} ledger @param {{ root?: string }} [o]
 * @returns {{ complete: boolean, findings: {kind: string, id: string, problem: string}[], scenes: {id: string, beats: number, held: number, screens: number, captured: number}[] }}
 */
export function verify(map, ledger, o = {}) {
  /** @type {{kind: string, id: string, problem: string}[]} */
  const findings = [];
  const add = (/** @type {string} */ kind, /** @type {string} */ id, /** @type {string} */ problem) => findings.push({ kind, id, problem });
  const rules = map.evidence;
  if (ledger.plan !== map.plan.id) add('ledger', ledger.plan, `is for another plan than ${map.plan.id}`);
  if (ledger.map !== digestOf(map)) add('ledger', ledger.map, 'was made against another map');
  const runs = new Map((ledger.runs || []).map((/** @type {any} */ r) => [r.id, r]));
  for (const r of runs.values()) if (!r.passed) add('run', r.id, 'did not pass');
  /** @param {any} f @param {string} kind @param {string} id */
  const fileHolds = (f, kind, id) => {
    if (!o.root || !f) return;
    const p = path.join(o.root, f.path);
    if (!fs.existsSync(p)) add(kind, id, `${f.path} is not there`);
    else if (sha(fs.readFileSync(p)) !== f.sha256) add(kind, id, `${f.path} is not the file its digest names`);
  };
  for (const r of runs.values()) fileHolds(r.log, 'run', r.id);
  /** @param {string} kind @param {string} id @param {any} e */
  const ran = (kind, id, e) => { if (!runs.has(e.run)) add(kind, id, `names run ${e.run}, which the ledger does not have`); };

  const beats = map.scenes.flatMap((/** @type {any} */ s) => s.chapters.flatMap((/** @type {any} */ c) => c.beats));
  const known = { beats: new Set(beats.map((/** @type {any} */ b) => b.id)), captures: new Set(map.captures.map((/** @type {any} */ c) => c.id)) };
  for (const b of beats) {
    const e = (ledger.beats || {})[b.id];
    if (!e) { add('beat', b.id, 'has no evidence'); continue; }
    ran('beat', b.id, e);
    if (rules.beat.includes('replay') && e.held !== true) add('beat', b.id, 'did not hold');
    if (rules.beat.includes('hooks')) for (const h of b.hooks) if ((e.hooks || {})[h] !== 'found') add('beat', b.id, `hook ${h} was not found`);
    if (b.serves && (rules.served || []).includes('reference') && e.reference !== b.serves.scenario) add('beat', b.id, `its caption's reference names ${e.reference ?? 'nothing'}, not the scenario ${b.serves.scenario} it serves`);
    if (b.serves && rules.served.includes('caption') && e.caption !== b.serves.caption) add('beat', b.id, 'the visible caption differs from the feature scenario');
    if (b.serves && rules.served.includes('providers') && JSON.stringify(e.providers) !== JSON.stringify(b.serves.providers)) add('beat', b.id, 'the highlighted providers differ from the feature scenario');
    if (b.serves && rules.served.includes('visuals')) for (const phase of ['given', 'when', 'then']) {
      if (JSON.stringify(e.visuals?.[phase]) !== JSON.stringify(b.serves.visuals[phase])) add('beat', b.id, `visible evidence differs for ${phase}`);
    }
  }
  for (const c of map.captures) {
    const e = (ledger.captures || {})[c.id];
    if (!e) { add('capture', c.id, 'has no evidence'); continue; }
    ran('capture', c.id, e);
    if (rules.capture.includes('screenshot')) fileHolds(e.screenshot, 'capture', c.id);
    if (rules.capture.includes('console')) { if (e.console.errors !== 0) add('capture', c.id, `the console logged ${e.console.errors} errors`); fileHolds(e.console.log, 'capture', c.id); }
    if (rules.capture.includes('nothing-admitted') && e.admitted.length) add('capture', c.id, `admitted ${e.admitted.join(', ')}`);
  }
  const screenSurface = new Map(map.screens.map((/** @type {any} */ s) => [s.id, s.surface]));
  const captureScreen = new Map(map.captures.map((/** @type {any} */ c) => [c.id, c.screen]));
  /** @type {Set<string>} */
  const panelKeys = new Set();
  for (const s of map.surfaces) for (const p of s.panels) {
    const key = `${s.id}/${p.id}`;
    panelKeys.add(key);
    const e = (ledger.panels || {})[key];
    if (!e) { add('panel', key, 'has no evidence'); continue; }
    if (screenSurface.get(captureScreen.get(e.capture)) !== s.id) add('panel', key, `was evidenced on ${e.capture}, which is no capture of a screen on ${s.title}`);
    if (rules.panel.includes('handle') && e.handle !== true) add('panel', key, 'has no working handle');
    if (rules.panel.includes('variable') && (e.variable !== p.variable || e.fixed)) add('panel', key, e.fixed ? 'has a fixed size' : `is sized by ${e.variable}, not ${p.variable}`);
  }
  if (map.kernels && rules.kernels) {
    const K = map.kernels;
    const kernelIds = new Set(K.kernels.map((/** @type {any} */ k) => k.id));
    const drawsCircuits = new Set(K.surfaces);
    /** @type {Set<string>} */
    const seen = new Set();
    for (const c of map.captures) {
      const e = (ledger.captures || {})[c.id];
      if (!e) continue;
      const surf = screenSurface.get(c.screen);
      if (!e.kernels) {
        if (drawsCircuits.has(surf) && rules.kernels.includes('recorded')) add('capture', c.id, 'records no providers and kernels, on a surface that draws circuits');
        continue;
      }
      const run = e.kernels.run ?? K.run;
      if (e.kernels.providers.length) seen.add(surf);
      for (const p of e.kernels.providers) {
        const where = `${c.id} ${p.id}`;
        if (rules.kernels.includes('wired')) {
          if (!p.kernel) add('kernel', where, 'stands under no runtime kernel');
          else if (!kernelIds.has(p.kernel)) add('kernel', where, `stands under ${p.kernel}, which is no kernel of the document`);
          if (p.wires !== 1) add('kernel', where, `has ${p.wires} wires to a kernel, not one`);
        }
        if (rules.kernels.includes('rule') && p.kernel) {
          const own = K.profiles[p.id];
          if (!p.through) add('kernel', where, 'says no way its kernel runs it');
          else if (own && (p.kernel !== own || p.through !== 'profile')) add('kernel', where, `stands under ${p.kernel} by ${p.through}; its profile names ${own}`);
          else if (!own && p.through === 'generic-capability-invocation' && p.kernel !== run) add('kernel', where, `stands under ${p.kernel} by the generic capability invocation; the run's kernel is ${run}`);
        }
      }
    }
    if (rules.kernels.includes('seen')) for (const sid of K.surfaces) if (!seen.has(sid)) add('kernels', sid, 'a provider drawn under its kernel has no evidence');
  }
  const takenKeys = { contracts: new Set(map.adopted.contracts.map((/** @type {any} */ x) => `${x.design}/${x.name}`)), styles: new Set(map.adopted.styles.map((/** @type {any} */ x) => `${x.design}/${x.name}`)) };
  for (const key of takenKeys.contracts) {
    const e = (ledger.contracts || {})[key];
    if (!e) add('contract', key, 'has no evidence');
    else if (rules.contract.includes('held') && e.held !== true) add('contract', key, 'is not held');
  }
  for (const key of takenKeys.styles) {
    const e = (ledger.styles || {})[key];
    if (!e) add('style', key, 'has no evidence');
    else if (rules.style.includes('carried') && e.carried !== true) add('style', key, 'is not carried value for value');
  }
  for (const id of Object.keys(ledger.beats || {})) if (!known.beats.has(id)) add('beat', id, 'is not in the map');
  for (const id of Object.keys(ledger.captures || {})) if (!known.captures.has(id)) add('capture', id, 'is not in the map');
  for (const id of Object.keys(ledger.panels || {})) if (!panelKeys.has(id)) add('panel', id, 'is not in the map');
  for (const id of Object.keys(ledger.contracts || {})) if (!takenKeys.contracts.has(id)) add('contract', id, 'is not in the map');
  for (const id of Object.keys(ledger.styles || {})) if (!takenKeys.styles.has(id)) add('style', id, 'is not in the map');

  const bad = new Set(findings.map(f => f.id));
  const scenes = map.scenes.map((/** @type {any} */ s) => {
    const bs = s.chapters.flatMap((/** @type {any} */ c) => c.beats);
    const scr = map.screens.filter((/** @type {any} */ x) => x.scene === s.id);
    return { id: s.id, beats: bs.length, held: bs.filter((/** @type {any} */ b) => !bad.has(b.id)).length, screens: scr.length, captured: scr.filter((/** @type {any} */ x) => x.captures.every((/** @type {string} */ c) => !bad.has(c))).length };
  });
  // Each section of the plan, evidenced when every beat that demonstrates a scenario it binds holds.
  const sections = (map.sections || []).map((/** @type {any} */ x) => ({ heading: x.heading, beats: x.beats.length, held: x.beats.filter((/** @type {string} */ id) => !bad.has(id)).length }));
  return { complete: findings.length === 0, findings, scenes, sections };
}

function main() {
  const args = process.argv.slice(2);
  if (args[0] === '--verify') {
    const [mapFile, ledgerFile] = args.slice(1, 3);
    const root = args.includes('--root') ? args[args.indexOf('--root') + 1] : undefined;
    const v = validators();
    const map = json(mapFile);
    const ledger = json(ledgerFile);
    const problems = [...hold(v.coverage, map, 'the map'), ...hold(v.evidence, ledger, 'the ledger')];
    if (problems.length) { console.log(problems.join('\n')); process.exit(1); }
    const r = verify(map, ledger, { root });
    for (const s of r.scenes) console.log(`${s.id.padEnd(56)} beats ${String(s.held).padStart(4)}/${String(s.beats).padEnd(4)} screens ${String(s.captured).padStart(3)}/${s.screens}`);
    for (const s of r.sections) console.log(`section ${s.heading.slice(0, 60).padEnd(60)} beats ${String(s.held).padStart(4)}/${s.beats}`);
    const kinds = [...new Set(r.findings.map(f => f.kind))];
    for (const k of kinds) console.log(`${k}: ${r.findings.filter(f => f.kind === k).length} findings, the first: ${r.findings.find(f => f.kind === k)?.id} ${r.findings.find(f => f.kind === k)?.problem}`);
    console.log(r.complete ? `complete: every item of ${map.plan.id}'s map is evidenced` : `not complete: ${r.findings.length} findings`);
    process.exit(r.complete ? 0 : 1);
  }
  const check = args.includes('--check');
  const r = integrationOf({ write: !check, log: true });
  if (r.problems.length) { console.log(r.problems.join('\n')); process.exit(1); }
  if (check && r.stale.length) { console.log(`not what the designs' data gives (run the tool to write them):\n  ${r.stale.join('\n  ')}`); process.exit(1); }
  if (check) console.log('every map, section, fact and example is what the data gives, every reference and needs table holds, and each holds its contract');
}

/**
 * Every map, plan section, fact and example as the designs' data gives them, the references and needs tables held, and what is not so.
 * With write, what differs is written; else it is listed as stale. @param {{ write?: boolean, log?: boolean }} [o]
 * @returns {{ problems: string[], stale: string[] }}
 */
export function integrationOf(o = {}) {
  const check = !o.write;
  const v = validators();
  /** @type {string[]} */
  const problems = [];
  const plans = plansOf();
  for (const { file, plan } of plans) problems.push(...hold(v.plan, plan, path.relative(ROOT, file)));
  if (problems.length) return { problems, stale: [] };
  problems.push(...ownership(plans.map(p => p.plan)));
  /** @type {[string, string][]} */
  const writes = [];
  /** @type {Record<string, any>} */
  const maps = {};
  for (const { plan } of plans) {
    const map = mapOf(plan);
    maps[plan.id] = map;
    problems.push(...hold(v.coverage, map, `coverage/${plan.id}.json`));
    writes.push([path.join(BASE, 'coverage', `${plan.id}.json`), `${JSON.stringify(map, null, 2)}\n`]);
    if (o.log) console.log(`${plan.id.padEnd(28)} ${String(map.totals.scenes).padStart(3)} scenes ${String(map.totals.beats).padStart(5)} beats ${String(map.totals.screens).padStart(4)} screens ${String(map.totals.captures).padStart(5)} captures ${String(map.totals.panels).padStart(3)} panels`);
    if (plan.id === 'run-analysis') {
      const example = exampleOf(map);
      problems.push(...hold(v.evidence, example, 'examples/evidence.json'));
      const r = verify(map, example);
      const wrong = r.findings.filter(f => !/has no evidence$/.test(f.problem));
      for (const f of wrong) problems.push(`examples/evidence.json: ${f.kind} ${f.id} ${f.problem}`);
      writes.push([path.join(BASE, 'examples', 'evidence.json'), `${JSON.stringify(example, null, 2)}\n`]);
    }
  }
  // Each plan's prose: its coverage section written from its map, every value it quotes written from its source, and every reference held.
  for (const { plan } of plans) {
    const docFile = path.join(ROOT, 'docs', plan.doc);
    const doc = fs.readFileSync(docFile, 'utf8').replace(/\r\n/g, '\n');
    const b = doc.indexOf(BEGIN);
    const e = doc.indexOf(END);
    if (b < 0 || e < b) { problems.push(`docs/${plan.doc} has no coverage markers`); continue; }
    const { facts, problems: fp } = factsOf(plan, { root: ROOT, maps });
    const filled = withFacts(doc.slice(0, b) + sectionOf(maps[plan.id], plan) + doc.slice(e + END.length), plan, facts);
    // Every section bound upstream, its binding written under its heading, and the consumers' bounds written from their contracts.
    const xp = plan.binds ? experienceOf(plan.binds.design) : null;
    const bound = bindingsOf(plan, xp, headingsIn(filled.text));
    const written = plan.binds ? withBindings(filled.text, plan, bound.sections, xp, docFile, ROOT) : { text: filled.text, problems: [] };
    problems.push(...fp, ...filled.problems, ...bound.problems, ...written.problems, ...referencesOf(docFile, written.text, plan, ROOT), ...needsOf(written.text, plan, maps[plan.id], ROOT));
    writes.push([docFile, written.text]);
  }
  // The README: the values it quotes from the maps, and its references.
  const readme = json(path.join(BASE, 'readme.json')), readmeFile = path.join(ROOT, 'docs', readme.doc);
  problems.push(...hold(v.readme, readme, 'readme.json'));
  { const { facts, problems: fp } = factsOf(readme, { root: ROOT, maps }); const filled = withFacts(fs.readFileSync(readmeFile, 'utf8').replace(/\r\n/g, '\n'), readme, facts); problems.push(...fp, ...filled.problems, ...referencesOf(readmeFile, filled.text, { designs: [] }, ROOT)); writes.push([readmeFile, filled.text]); }
  if (problems.length) return { problems, stale: [] };
  /** @type {string[]} */
  const stale = [];
  for (const [file, text] of writes) {
    const now = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n') : null;
    if (now === text.replace(/\r\n/g, '\n')) continue;
    if (check) stale.push(path.relative(ROOT, file));
    else { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); if (o.log) console.log(`wrote ${path.relative(ROOT, file)}`); }
  }
  return { problems, stale };
}

/**
 * For a design's own check: throws, naming what to do, unless every integration plan (and the README) is what the designs' data gives,
 * so no design changes without the plans written for sfx-platform following it. About a second.
 */
export function holdIntegration() {
  const r = integrationOf();
  if (r.problems.length) throw new Error(`The integration plans don't hold to the designs (docs/integration/README.md); correct the plan's prose or data:\n  ${r.problems.join('\n  ')}`);
  if (r.stale.length) throw new Error(`The integration plans are not what the designs' data gives; run node docs/integration/scripts/coverage.mjs to write them:\n  ${r.stale.join('\n  ')}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();

/** The same, for a check that counts what fails: prints what doesn't hold and answers whether everything does. */
export function integrationHolds() {
  try { holdIntegration(); return true; } catch (e) { console.log(/** @type {Error} */ (e).message); return false; }
}
