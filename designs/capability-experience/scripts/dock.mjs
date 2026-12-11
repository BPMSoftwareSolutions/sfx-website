// @ts-check
/**
 * Lays out the repair agent's dock for every capability this design shows (data/docks, contracts/dock.draft.schema.json), one state of the walk
 * (data/repair/walk.json) each, so the dock and dock-estate blocks draw it with no code. The pages have no runtime: each state is a page the dock's
 * own links reach (the agent input, set by link).
 *
 * The world is the circuits this design draws, read where circuit maintenance keeps them (its data/circuits) with its kept feature specs (its
 * data/features), made into SEJ sources by its shared dock (js/dock.js worldOfCircuits). What each state shows is the shared dock's: the findings,
 * repairs and proofs dockViewOf answers, the estate's rows and pattern cards estateViewOf answers, the strip stripOfSources answers. The person's
 * steps are circuit maintenance's own (js/agentview.js repairStep): the agent opens every repair of the walk's rule (proved), the person approves
 * them as one, then approves the pattern across the estate (every repair of the rule whose proof holds is applied, and the rest are left).
 * Every word is the shared surface's (circuit maintenance's surface.json agent.repair), filled as js/dock.js fills it; code is classified by the
 * JSON profile its bundle draws code with (wb-ls-syn-<role> spans).
 *
 *   node designs/capability-experience/scripts/dock.mjs            lay out every dock
 *   node designs/capability-experience/scripts/dock.mjs --check    write nothing; exit 1 when a dock is not what the world lays out
 *   import { docksOf } from './dock.mjs';   docksOf()   // { docks: { <cap>: doc }, worlds: { <cap>: { <state>: world } }, world, specs, D, o, caps, walk, objective }
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CM = path.resolve(DESIGN, '../circuit-maintenance');
const at = (/** @type {string} */ p) => pathToFileURL(path.join(CM, p)).href;
const { bundle } = await import(at('scripts/bundle.mjs'));
const dock = await import(at('js/dock.js'));
const { proveRepair, repairPlanOf } = await import(at('js/repair.js'));
const { stripOfSources } = await import(at('js/sej-strip.js'));
const { fill } = await import(at('js/model.js'));
const { featureOfGherkin } = await import(at('js/feature.js'));
const { compileGrammar } = await import(pathToFileURL(path.resolve(DESIGN, '../../src/lib/source-syntax.js')).href);

const read = (/** @type {string} */ p) => JSON.parse(fs.readFileSync(path.join(DESIGN, p), 'utf8'));
/** The page each capability's dock stands on, and the capability the objective's page docks. */
const OBJECTIVE = 'request-capability-from-objective-v3';

/** Code in colour: each line its tokens, each token its role in the bundle's JSON profile. @param {any} classify @param {any} v */
const linesOf = (classify, v) => classify(JSON.stringify(v, null, 2)).map((/** @type {any[]} */ line) => line.map((t) => (t.role ? { r: t.role, t: t.text } : { t: t.text })));

/** Every capability's dock, laid out. */
export function docksOf() {
  const D = bundle(), W = D.surface.agent.repair, walk = read('data/repair/walk.json');
  const caps = fs.readdirSync(path.join(DESIGN, 'data/experiences')).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort();
  const world0 = dock.worldOfCircuits(Object.fromEntries(caps.map((k) => [k, D.circuits[k]])), { features: Object.fromEntries(caps.map((k) => [k, D.features[k]])), D });
  // Every kept spec by id, so a provider's own spec is read where it is kept.
  const specs = Object.fromEntries(Object.entries(D.features).map(([k, t]) => [k, featureOfGherkin(t).spec]).filter(([, s]) => s));
  const o = { recipes: D.repairs.recipes, specs, learned: D.repairs.learned ?? [], stable: D.repairs.stable, drafts: W.drafts, noStep: W.noStep };
  const classify = compileGrammar(D.languages.json.grammar ?? {});
  // Each capability's code, kept once in its dock (codes) and named by key wherever a state draws it.
  /** @type {Record<string, any>} */
  let codes = {};
  /** @type {Map<string, string>} */
  let keys = new Map();
  const codeOf = (/** @type {any} */ v) => { const text = JSON.stringify(v); if (!keys.has(text)) { const k = `c${keys.size}`; keys.set(text, k); codes[k] = linesOf(classify, v); } return keys.get(text); };
  const rules = Object.fromEntries(D.checks.rules.filter((/** @type {any} */ r) => r.test.spec).map((/** @type {any} */ r) => [r.test.spec, { short: r.short, glyph: D.kinds.kinds[r.kind]?.glyph ?? 'wand' }]));
  const rule = walk.rule, byState = Object.fromEntries(walk.states.map((/** @type {any} */ s) => [s.id, s]));
  const step = (/** @type {string} */ id) => byState[id].say ? { say: byState[id].say, by: byState[id].by, who: walk.words.by[byState[id].by], ...(byState[id].by === 'repair' ? { agent: true } : {}) } : null;

  /** A change of the strip as data: where, and its value before and after, in colour. @param {any} b @param {any} a */
  const stripOf = (b, a) => stripOfSources(b, a, { D }).changes.map((/** @type {any} */ c) => ({ at: c.at, ...(c.has.before ? { before: codeOf(c.before) } : {}), ...(c.has.after ? { after: codeOf(c.after) } : {}) }));

  /** One repair as the panel draws it (js/dock.js rowHtmlOf), its words filled, its actions the states they lead to. @param {any} it @param {string} state */
  const rowOf = (it, state) => {
    const held = it.repair.held && D.repairs.held[it.repair.held], d = it.draft, done = it.state === 'approved';
    const acts = done ? [] : [
      ...(it.repair.edits.length && !it.state ? [{ to: 'written', glyph: 'route', label: W.start, kind: 'act' }] : []),
      ...(it.repair.edits.length && !it.grouped ? [{ to: 'approved', glyph: 'check', label: W.approve, kind: 'act primary' }] : []),
    ];
    return {
      id: it.id, rule: it.finding.rule, does: fill(it.repair.recipe?.does ?? '', it.finding.vars), done, ...(done ? { cls: 'is-done' } : {}),
      ...(it.repair.edits.length ? { edits: codeOf(it.repair.edits) } : {}),
      ...(it.proof ? { proof: { counts: `${it.proof.cleared}:${it.proof.raised}:${it.proof.changed.length}`, holds: it.proof.holds, words: fill(W.proof, { cleared: it.proof.cleared, raised: it.proof.raised, fixtures: it.proof.changed.length ? W.fixturesChanged : W.fixturesSame }) } } : {}),
      ...(held && !d ? { held: fill(W.held, { why: held }) } : {}),
      ...(d ? { draft: { words: d.words, cites: d.cites.join(' '), note: fill(W.draft, { from: d.cites.length ? fill(W.fromExamples, { n: d.cites.length }) : W.fromData }) } } : {}),
      ...(done ? { approved: W.approved } : {}),
      acts,
    };
  };

  /** One capability's dock in one state (js/dock.js dockHtmlOf). @param {any} w @param {string} cap @param {any} R @param {string} state @param {any} [strip] */
  const panelOf = (w, cap, R, state, strip) => {
    const v = dock.dockViewOf(w, cap, { ...o, learned: [...o.learned, ...(R.learned ?? [])], state: R });
    return {
      title: fill(W.title, { cap }), ask: W.ask, panel: W.panel, close: 'closed', step: step(state),
      groups: v.groups.map((/** @type {any} */ g) => ({ rule: g.rule, label: fill(W.approveRule, { n: g.n }), to: 'approved' })),
      items: v.items.map((/** @type {any} */ it) => rowOf(it, state)),
      ...(v.items.length ? {} : { none: W.none }),
      ...(strip?.length ? { strip: { title: walk.words.strip, before: walk.words.before, after: walk.words.after, changes: strip } } : {}),
      estate: { label: W.estate, to: state === 'done' ? 'done' : 'estate' },
    };
  };

  /** The estate in one state (js/dock.js estateHtmlOf). @param {any} w @param {any} R */
  const estateOf = (w, R) => {
    const v = dock.estateViewOf(w, { ...o, learned: [...o.learned, ...(R.learned ?? [])], state: R }), rl = (/** @type {string} */ r) => rules[r] ?? { short: r, glyph: 'wand' };
    const chips = D.look.agent.checks * 2, total = Object.values(v.done).reduce((/** @type {number} */ a, b) => a + Number(b), 0);
    return {
      title: W.estate, counts: fill(W.counts, { caps: v.keys.length, entries: D.review.review.figures.entries, done: total, held: v.plan.items.length }), note: W.submitNote,
      head: W.rows,
      rows: Object.entries(v.plan.byRule).map(([r, b]) => ({ rule: r, counts: `${b.found}:${b.proved}:${b.auto}:${b.held}`, cells: [b.found, b.proved, b.auto, b.held, v.done[r] ?? 0].map(String) })),
      cards: v.cards.map((/** @type {any} */ c) => ({
        rule: c.rule, short: rl(c.rule).short, glyph: rl(c.rule).glyph, card: `${c.its.length}:${c.proved}`, about: fill(W.card, { n: c.its.length, caps: c.caps.length }),
        tiles: [['finding', W.tiles.found, c.b.found], ['check-circle', W.tiles.proved, c.proved], ['sparkle', W.tiles.auto, c.auto], ['alert', W.tiles.held, c.b.held]].map(([g, word, n]) => ({ glyph: g, word, n: String(n) })),
        holds: c.proved === c.its.length, totals: fill(W.totals, { holds: c.proved, fails: c.its.length - c.proved }),
        caps: c.caps.slice(0, chips), ...(c.caps.length > chips ? { more: fill(W.more, { n: c.caps.length - chips }) } : {}),
        ...(c.words !== undefined ? { words: c.words } : {}),
        sample: { note: fill(W.sample, { cap: c.sample.key }), changes: stripOf(c.sample.before, c.sample.after) },
        acts: c.proved && !c.pilot && c.rule === rule && !v.done[rule] ? [{ to: 'done', glyph: 'check', label: fill(W.autoAll, { n: c.proved }), kind: 'act primary' }] : [],
      })),
      chips: v.keys.map((/** @type {string} */ k) => ({ cap: k, n: String(v.plan.items.filter((/** @type {any} */ x) => x.key === k).length) })),
      queueTitle: W.queue, queue: v.queue.map((/** @type {any} */ it) => rowOf(it, 'estate')),
      ...(v.learned.length ? { learnedTitle: W.learned, learned: codeOf(v.learned) } : {}),
    };
  };

  /** @type {Record<string, any>} */
  const docks = {};
  /** Each capability's world in each state, for the check. @type {Record<string, Record<string, any>>} */
  const worlds = {};
  for (const cap of caps) {
    codes = {}; keys = new Map();
    // open: what the agent finds; written: it opens every repair of the walk's rule; approved: the person approves them as one (repairStep).
    const found = dock.dockViewOf(world0, cap, { ...o, state: {} }).items.filter((/** @type {any} */ x) => x.finding.rule === rule && x.repair.edits.length);
    const R1 = { items: Object.fromEntries(found.map((/** @type {any} */ x) => [x.id, { ...x, state: 'proved' }])), learned: [] };
    let w1 = world0;
    for (const x of found) w1 = proveRepair(w1, cap, x.repair.edits, { specs }).world;
    const R2 = { items: Object.fromEntries(found.map((/** @type {any} */ x) => [x.id, { ...x, state: 'approved' }])), learned: found.map((/** @type {any} */ x, /** @type {number} */ i) => ({ id: `learned-${o.learned.length + i + 1}`, rule, vars: dock.varsOf(world0, x, W.noStep), edits: x.repair.edits, by: 'person' })) };
    // done: the pattern approved across the estate, each repair whose proof holds applied, the rest left (repairStep's auto).
    const plan = repairPlanOf(w1, { recipes: o.recipes, specs });
    let w3 = w1, n = 0;
    for (const it of dock.patternOf(w1, plan, rule, { ...o, state: R2 })) { if (!it.holds) continue; w3 = proveRepair(w3, it.key, it.edits, { specs }).world; n += 1; }
    const R3 = { ...R2, done: { [rule]: n } };
    worlds[cap] = { closed: world0, open: world0, written: world0, approved: w1, estate: w1, done: w3 };
    docks[cap] = {
      $schema: '../../contracts/dock.draft.schema.json', cap,
      codes,
      states: {
        closed: { title: fill(W.title, { cap }), ask: W.ask, panel: W.panel, close: 'closed', step: null, hidden: true, groups: [], items: [], estate: { label: W.estate, to: 'estate' } },
        open: panelOf(world0, cap, {}, 'open'),
        written: panelOf(world0, cap, R1, 'written', stripOf(world0[cap], w1[cap])),
        approved: panelOf(w1, cap, R2, 'approved'),
        estate: { ...panelOf(w1, cap, R2, 'estate'), across: estateOf(w1, R2) },
        done: { ...panelOf(w3, cap, R3, 'done'), across: estateOf(w3, R3) },
      },
    };
    // The agent button's next state: open when closed, closed when open.
    for (const [id, s] of Object.entries(docks[cap].states)) Object.assign(s, id === 'closed' ? { toggle: 'open' } : { toggle: 'closed', on: 'on' });
  }
  return { docks, worlds, world: world0, specs, D, o, caps, walk, objective: OBJECTIVE };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check'), dir = path.join(DESIGN, 'data/docks');
  const { docks } = docksOf();
  fs.mkdirSync(dir, { recursive: true });
  let differ = 0, wrote = 0;
  for (const [id, doc] of Object.entries(docks)) {
    const file = path.join(dir, `${id}.json`), text = JSON.stringify(doc, null, 1) + '\n';
    if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === text) continue;
    if (check) { differ++; console.log(`dock.mjs: ${id} is not what the world lays out`); continue; }
    fs.writeFileSync(file, text); wrote++;
  }
  for (const name of fs.readdirSync(dir)) if (!(path.basename(name, '.json') in docks)) { if (check) { differ++; console.log(`dock.mjs: ${name} is laid out from nothing`); } else fs.rmSync(path.join(dir, name)); }
  if (!check) console.log(`dock.mjs: ${wrote} of ${Object.keys(docks).length} docks written`);
  process.exit(differ ? 1 : 0);
}
