// The business world's computed facts: every "every-render" fact of data/screen-facts.json, one check each, with no browser.
//
//   node designs/business-world/scripts/check.mjs                         every check, one line each; exit 1 on a failure
//   node designs/business-world/scripts/check.mjs --only cast-rigs-hold   some checks, comma separated
//   node designs/business-world/scripts/check.mjs --write                 also write data/retained/<episode>-simulated.json
//   BW_EPISODE=<id> node designs/business-world/scripts/check.mjs         that episode only; with no BW_EPISODE every episode is checked, each in its own process
//
// What it holds: the data against its draft contracts (the world's machines against the Learning Studio's own objects contract, and the
// characters, people who talk, against the scene layer's object type),
// every word against its source, every id against its declaration, the beats against the flow, the records against the simulation,
// the rigs against the rig rules every Spatial object keeps (test/helpers/rigs.js), the proposed diagrams against the Learning Studio's
// diagram lint, and the browser scripts against the rules a shipped script keeps. Node only; nothing here starts a server or a browser.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import Ajv2020Import from 'ajv/dist/2020.js';
import { DESIGN, ROOT, designHas, flowSteps, loadWorld, readDesign, readRoot, textOf, textsIn, timeline } from './world.mjs';

const Ajv = Ajv2020Import.default ?? Ajv2020Import;
// The page's own simulation (a classic script that registers itself), so the checks and the pages judge alike.
await import(pathToFileURL(join(DESIGN, 'scripts/simulate.js')).href);
const S = globalThis.SFXSimulate;
const args = process.argv.slice(2);
const only = args.includes('--only') ? new Set(args[args.indexOf('--only') + 1].split(',')) : null;
const write = args.includes('--write');

const W = loadWorld();
const E = W.episode;
const T = timeline(E, W.stage);
const objectTypes = W.objects?.types ?? {};
const characterOf = new Map(W.cast.characters.map((c) => [c.id, c]));
const onStage = new Map(E.cast.map((c) => [c.character, c]));
/** The world's machines that stand in the story (a robot, a forklift, a truck, a shelf rack): the beats may move them as they move a cast member. */
const machines = new Map((E.machines ?? []).map((m) => [m.id, m]));
/** The rig an actor's actions are checked against: a character's object (data/objects/cast.json) or a machine's world type. */
const sceneType = (id) => W.appObjects.types[W.scene?.objects?.[id]] ?? W.world.types[W.scene?.objects?.[id]];
const rigOf = (who) => (machines.has(who) ? W.world.types[machines.get(who).object]?.rig : characterOf.has(who) ? objectTypes[characterOf.get(who)?.object]?.rig : sceneType(who)?.rig);
const retainedFile = `data/retained/${E.id}-simulated.json`;

/**
 * Every path the story can take: its own (each decision as its chosen) and, for each decision whose options play beats of their own, each
 * other option's. Each with its timeline, the flow its beats play and the condition in force on it.
 */
function paths() {
  const own = {};
  for (const d of E.decisions) if (d.chosen) own[d.id] = d.chosen;
  const list = [{ label: 'the story', choices: own }];
  for (const d of E.decisions) if (d.options.some((o) => o.plays)) for (const o of d.options) if (o.id !== d.chosen) list.push({ label: `if ${d.id} is ${o.id}`, choices: { ...own, [d.id]: o.id } });
  return list.map((p) => {
    let flow = [].concat(E.scene.flow);
    let condition = E.story.condition;
    for (const d of E.decisions) {
      const o = d.options.find((x) => x.id === p.choices[d.id]);
      if (o?.flow) flow = [].concat(o.flow);
      if (o?.condition) condition = o.condition;
    }
    return { ...p, T: timeline(E, W.stage, p.choices), flow, condition };
  });
}
const sortedSteps = (steps) => JSON.stringify(steps.map((x) => [...x].sort()));

/** An Ajv over this design's drafts. */
function draftAjv() {
  const ajv = new Ajv({ allErrors: true, strict: false });
  for (const f of readdirSync(join(DESIGN, 'contracts')).filter((x) => x.endsWith('.draft.schema.json'))) ajv.addSchema(readDesign(`contracts/${f}`));
  ajv.addSchema(readRoot('designs/circuit-maintenance/contracts/panels.draft.schema.json'));
  return ajv;
}
const errorsOf = (v) => (v.errors ?? []).map((e) => `${e.instancePath || '/'} ${e.message}${e.params?.allowedValues ? ` (${e.params.allowedValues.join(', ')})` : ''}${e.params?.additionalProperty ? ` (${e.params.additionalProperty})` : ''}`).slice(0, 6);
/** A copy carrying the $schema an editor bundle expects, so a design's copy of a content file validates as the real one would. */
const asContent = (bundle, data) => ({ ...data, $schema: bundle.properties?.$schema?.const ?? data.$schema });

/** The actions each character must have: run (the Learning Studio's trigger), the walk, and every action the episode gives it. */
function wantedOf(characterId) {
  const wanted = new Set(Object.values(readRoot('src/policy/learning-spatial.json').triggers));
  wanted.add(W.stage.walk.action);
  for (const b of E.beats) for (const a of b.actions ?? []) if (a.who === characterId) wanted.add(a.action);
  return [...wanted];
}

const checks = {
  'contracts-hold'() {
    const out = [];
    const ajv = draftAjv();
    for (const f of readdirSync(join(DESIGN, 'contracts')).filter((x) => x.endsWith('.draft.schema.json'))) {
      const s = readDesign(`contracts/${f}`);
      const v = ajv.getSchema(s.$id);
      if (!v) { out.push(`${f} does not compile`); continue; }
      for (const ex of s.examples ?? []) if (!v(ex)) out.push(`${f}: an example fails: ${errorsOf(v).join('; ')}`);
    }
    const files = [
      ['data/cast.json', 'cast'], ['data/stage.json', 'stage'], ['data/editions.json', 'editions'], ['data/broadcast.json', 'broadcast'],
      ['data/film.json', 'film'], [`data/tabletop/${E.id}.json`, 'tabletop'], ['data/words.json', 'words'], ['data/screen-facts.json', 'screen-facts'],
      ...readdirSync(join(DESIGN, 'data/episodes')).map((f) => [`data/episodes/${f}`, 'episode']),
      ...(designHas('data/retained') ? readdirSync(join(DESIGN, 'data/retained')).map((f) => [`data/retained/${f}`, 'retained']) : []),
    ];
    for (const [file, contract] of files) {
      const v = ajv.getSchema(`${contract}.draft.schema.json`);
      if (!v(readDesign(file))) out.push(`${file}: ${errorsOf(v).join('; ')}`);
    }
    // The world's machines and places (data/objects/world/) are Learning Studio entity types: the whole objects file, with them in it, passes its
    // own contract. The characters are people of a scene, who talk: each holds the scene layer's object type (the same grammar, every Spatial
    // object's), which borrows no bound of a diagram's objects (AGENTS.md rule 13), since a mouth and a talk take a person past eight joints and four
    // actions.
    if (!W.objects) out.push('data/objects/cast.json is missing: no character has an object yet');
    else {
      const bundle = readRoot('contracts/editor/content/workbench-learning-objects.schema.json');
      const v = new Ajv({ allErrors: true, strict: false }).compile(bundle);
      const merged = asContent(bundle, { ...W.appObjects, types: { ...W.appObjects.types, ...W.world.types } });
      if (!v(merged)) out.push(`the Learning Studio's objects with the world's machines in them: ${errorsOf(v).join('; ')}`);
      const people = new Ajv({ allErrors: true, strict: false });
      people.addSchema(bundle, 'objects');
      people.addSchema(readRoot('designs/scene-layer/contracts/objects.draft.schema.json'), 'objects-draft');
      const vt = people.compile({ $ref: 'objects-draft#/$defs/type' });
      for (const [id, type] of Object.entries(objectTypes)) if (!vt(type)) out.push(`character object ${id}: ${errorsOf(vt).join('; ')}`);
      for (const id of [...Object.keys(objectTypes), ...Object.keys(W.world.types)]) if (id in W.appObjects.types) out.push(`${id} is already a Learning Studio type`);
      for (const id of Object.keys(W.world.types)) if (id in objectTypes) out.push(`${id} is both a character's object and a machine of the world`);
    }
    for (const [kind, bundleFile] of [['diagrams', 'workbench-learning-diagram'], ['scenes', 'workbench-learning-scene']]) {
      const bundle = readRoot(`contracts/editor/content/${bundleFile}.schema.json`);
      // A scene may stand the world's proposed machines on its nodes, beside the Studio's own types.
      const types = bundle.$defs?.['bundled:generated.learning-object-types'];
      if (types?.enum) types.enum = [...types.enum, ...Object.keys(W.world.types)];
      const v = new Ajv({ allErrors: true, strict: false }).compile(bundle);
      // A floor's scene names a floor, which the Studio's scene contract cannot know of; its objects are held as every scene's are.
      for (const [id, data] of Object.entries(W[kind])) if (!v(asContent(bundle, kind === 'scenes' && id in W.floors ? { ...data, diagram: Object.keys(W.diagrams)[0] ?? data.diagram } : data))) out.push(`data/${kind}/${id}.json: ${errorsOf(v).join('; ')}`);
    }
    // An episode's own floor: its contract, then what a schema cannot say (each icon and meaning is the diagram theme's, every id resolves,
    // each flow's steps are its edges).
    const theme = readRoot('src/policy/learning-diagram-theme.json');
    const glyphs = new Set(Object.keys(theme.icons?.glyphs ?? {}));
    const edgeMeans = new Set(Object.keys(theme.meanings?.edges ?? {})), groupMeans = new Set(Object.keys(theme.meanings?.groups ?? {}));
    const vf = ajv.getSchema('floor.draft.schema.json');
    for (const [id, floor] of Object.entries(W.floors)) {
      if (!vf(floor)) { out.push(`data/floors/${id}.json: ${errorsOf(vf).join('; ')}`); continue; }
      const nodes = new Set(floor.nodes.map((n) => n.id)), edges = new Set(floor.edges.map((e) => e.id));
      for (const x of [...floor.nodes, ...floor.groups]) if (!glyphs.has(x.icon)) out.push(`data/floors/${id}.json: ${x.id}'s icon ${x.icon} is no glyph of the diagram theme`);
      for (const e of floor.edges) { if (!edgeMeans.has(e.means)) out.push(`data/floors/${id}.json: edge ${e.id} means ${e.means}, which the theme does not draw`); if (!nodes.has(e.from) || !nodes.has(e.to)) out.push(`data/floors/${id}.json: edge ${e.id} joins a missing node`); }
      for (const g of floor.groups) { if (!groupMeans.has(g.means)) out.push(`data/floors/${id}.json: group ${g.id} means ${g.means}, which the theme does not draw`); for (const n of g.nodes) if (!nodes.has(n)) out.push(`data/floors/${id}.json: group ${g.id} names a missing node ${n}`); }
      for (const n of floor.nodes) if (floor.groups.filter((g) => g.nodes.includes(n.id)).length !== 1) out.push(`data/floors/${id}.json: node ${n.id} must sit in exactly one group`);
      for (const f of floor.flows) { if (f.steps.flat().join() !== f.edges.join()) out.push(`data/floors/${id}.json: flow ${f.id}'s steps are not its edges in order`); for (const e of f.edges) if (!edges.has(e)) out.push(`data/floors/${id}.json: flow ${f.id} names a missing edge ${e}`); }
      const cells = new Set();
      for (const n of floor.nodes) { const k = n.at.join(','); if (cells.has(k)) out.push(`data/floors/${id}.json: two nodes share cell ${k}`); cells.add(k); }
    }
    if (!W.diagram) out.push(`data/diagrams/${E.scene.diagram}.json or data/floors/${E.scene.diagram}.json is missing: the episode's scene`);
    return out;
  },

  'words-resolve'() {
    const out = [];
    const all = [['cast', W.cast], ['stage', W.stage], ['editions', W.editions], ['broadcast', W.broadcast], ['film', W.film], ['tabletop', W.tabletop], ['words', W.words], ...W.episodes.map((e) => [`episode ${e.id}`, e])];
    for (const [name, data] of all) for (const t of textsIn(data)) {
      try { textOf(t); } catch (err) { out.push(`${name}${t.path}: ${err.message}`); }
    }
    return out;
  },

  'ids-resolve'() {
    const out = [];
    const say = (m) => out.push(m);
    const roles = new Set(W.cast.roles.map((r) => r.id));
    const places = new Set(W.cast.places.map((p) => p.id));
    for (const c of W.cast.characters) {
      if (!roles.has(c.role)) say(`character ${c.id}: no role ${c.role}`);
      if (!places.has(c.place)) say(`character ${c.id}: no place ${c.place}`);
      if (W.objects && !(c.object in objectTypes)) say(`character ${c.id}: no object ${c.object} in data/objects/cast.json`);
      for (const e of c.episodes) if (!W.episodes.some((x) => x.id === e)) say(`character ${c.id}: no episode ${e}`);
    }
    for (const p of W.cast.planned) for (const c of p.cast) if (!characterOf.has(c)) say(`planned ${p.id}: no character ${c}`);
    const nodes = new Set((W.diagram?.nodes ?? []).map((n) => n.id));
    const edges = new Set((W.diagram?.edges ?? []).map((e) => e.id));
    const marks = new Map(E.scene.marks.map((m) => [m.id, m]));
    for (const m of E.scene.marks) if (W.diagram && !nodes.has(m.node)) say(`mark ${m.id}: no node ${m.node}`);
    for (const p of E.scene.places) {
      if (!places.has(p.place)) say(`scene place ${p.place} is no place of the cast`);
      for (const n of p.nodes) if (W.diagram && !nodes.has(n)) say(`scene place ${p.place}: no node ${n}`);
    }
    for (const c of E.cast) {
      if (!characterOf.has(c.character)) say(`cast ${c.character} is no character`);
      if (!marks.has(c.home)) say(`cast ${c.character}: no mark ${c.home}`);
      if (c.plays && W.diagram && !nodes.has(c.plays)) say(`cast ${c.character} plays ${c.plays}, no node`);
      if (!characterOf.get(c.character)?.episodes.includes(E.id)) say(`cast ${c.character} does not list episode ${E.id}`);
    }
    for (const id of Object.keys(E.scene.does ?? {})) if (W.diagram && !nodes.has(id)) say(`scene.does names ${id}, no node`);
    for (const [group, keys] of Object.entries(E.words ?? {})) for (const key of Object.keys(keys)) if (!(key in (W.words.words[group] ?? {}))) say(`the episode's word ${group}.${key} is no word of the world`);
    for (const id of Object.keys(E.draws ?? {})) if (!W.editions.editions.some((e) => e.id === id)) say(`the episode draws for ${id}, no edition`);
    // A machine the beats move plays its type's move action while it travels when it declares one (a robot drives); one that declares none is
    // carried along (a parcel rides the belt).
    const moved = new Set(E.beats.flatMap((b) => Object.keys(b.blocking ?? {})));
    for (const m of machines.values()) {
      if (onStage.has(m.id)) say(`machine ${m.id} shares its id with a cast member`);
      if (!(m.object in W.world.types)) say(`machine ${m.id}: no world type ${m.object} in data/objects/world/`);
      if (!marks.has(m.home)) say(`machine ${m.id}: no mark ${m.home}`);
    }
    const speakers = new Set([...E.cast.map((c) => c.character), ...Object.keys(W.stage.speakers)]);
    const cues = new Set(Object.keys(W.broadcast.soundtrack.cues));
    const decisions = new Set(E.decisions.map((d) => d.id));
    const requests = new Set(E.simulation.requests.map((r) => r.id));
    for (const b of E.beats) {
      for (const [who, mark] of Object.entries(b.blocking ?? {})) {
        if (W.diagram && nodes.has(who)) {
          if (!E.scene.marks.some((m) => m.node === who && !m.offset[0] && !m.offset[1])) say(`beat ${b.id}: the part ${who} is moved, but no mark stands on its own cell to start from`);
        } else if (!onStage.has(who) && !machines.has(who)) say(`beat ${b.id}: ${who} is not on stage`);
        if (!marks.has(mark)) say(`beat ${b.id}: no mark ${mark}`);
      }
      for (const a of b.actions ?? []) {
        if (!onStage.has(a.who) && !machines.has(a.who) && !(W.diagram && nodes.has(a.who))) say(`beat ${b.id}: ${a.who} is not on stage`);
        else if (W.objects || machines.has(a.who) || nodes.has(a.who)) {
          if (!rigOf(a.who)?.actions?.[a.action]) say(`beat ${b.id}: ${a.who}'s object declares no action ${a.action}`);
        }
      }
      if (Array.isArray(b.shot.frame)) for (const id of b.shot.frame) if (!onStage.has(id) && !machines.has(id) && !E.scene.places.some((p) => p.place === id) && W.diagram && !nodes.has(id)) say(`beat ${b.id}: the shot frames ${id}, no node, cast member, machine or place of the scene`);
      if (!(b.shot.view in W.stage.shots)) say(`beat ${b.id}: no shot ${b.shot.view}`);
      for (const l of b.lines) if (!speakers.has(l.speaker)) say(`beat ${b.id}: no speaker ${l.speaker}`);
      for (const c of b.sound.cues ?? []) if (!cues.has(c.cue)) say(`beat ${b.id}: no cue ${c.cue}`);
      for (const c of b.conditions ?? []) if (!W.conditions.has(c)) say(`beat ${b.id}: no declared condition ${c}`);
      for (const d of b.decisions ?? []) if (!decisions.has(d)) say(`beat ${b.id}: no decision ${d}`);
      for (const step of b.steps?.edges ?? []) for (const e of step) if (W.diagram && !edges.has(e)) say(`beat ${b.id}: no edge ${e}`);
    }
    for (const c of [...E.conditions.shown, ...E.simulation.inject, ...E.simulation.observe]) if (!W.conditions.has(c)) say(`no declared condition ${c}`);
    for (const [kind, list] of Object.entries(E.playback.kinds)) for (const step of list) for (const e of step) if (W.diagram && !edges.has(e)) say(`playback: a ${kind} event lights ${e}, no edge`);
    if (!E.simulation.inject.includes(E.story.condition)) say(`the story's condition ${E.story.condition} is not one the simulation injects`);
    if (!requests.has(E.story.request)) say(`the story's request ${E.story.request} is no simulated request`);
    for (const s of speakers) if (!(s in W.film.voices)) say(`speaker ${s} has no voice in data/film.json`);
    for (const p of W.tabletop.pieces) {
      if (p.of === 'cast' && !onStage.has(p.id)) say(`tabletop piece ${p.id} is not on stage`);
      if (p.of === 'node' && W.diagram && !nodes.has(p.id)) say(`tabletop piece ${p.id} is no node`);
    }
    const scenePlaces = new Set(E.scene.places.map((p) => p.place));
    for (const b of W.tabletop.boards) if (!scenePlaces.has(b)) say(`tabletop board ${b} is no place of the scene`);
    for (const r of W.tabletop.rounds) if (!E.beats.some((b) => b.id === r.beat)) say(`tabletop round ${r.beat} is no beat`);
    const pages = [W.editions.home.page, ...W.editions.editions.map((e) => e.page)];
    if (new Set(pages).size !== pages.length) say('two editions share a page');
    for (const tok of Object.values(W.film.captions).concat(Object.values(W.film.cards), [W.film.slate.background]).filter((x) => x && typeof x === 'object' && 'token' in x)) {
      if (!W.tokens.tokens?.some?.((t) => t.name === tok.token) && !Object.prototype.hasOwnProperty.call(W.tokens, tok.token)) say(`film colour ${tok.token} is no design token`);
    }
    return out;
  },

  'beats-play-the-flow'() {
    if (!W.diagram) return [`no proposed diagram ${E.scene.diagram}`];
    const out = new Set();
    for (const p of paths()) {
      const missing = p.flow.filter((id) => !flowSteps(W.diagram, id));
      if (missing.length) { out.add(`${p.label}: the proposed ${E.scene.diagram} has no flow ${missing.join(', ')}`); continue; }
      const want = p.flow.flatMap((id) => flowSteps(W.diagram, id));
      const got = E.beats.filter((b, k) => !p.T.beats[k].skipped).flatMap((b) => b.steps?.edges ?? []);
      if (sortedSteps(got) !== sortedSteps(want)) out.add(`${p.label}: the beats play ${JSON.stringify(got)}; the flows ${p.flow.join(' then ')} are ${JSON.stringify(want)}`);
      for (const b of p.T.beats) for (const s of b.steps) if (s.end > b.end + 1e-9) out.add(`beat ${b.id}: a step ends at ${s.end.toFixed(2)} s, after the beat (${b.end.toFixed(2)} s)`);
    }
    for (const b of E.beats) for (const l of b.lines) if (l.at >= b.seconds) out.add(`beat ${b.id}: a line starts after the beat`);
    return [...out];
  },

  'records-follow-simulation'() {
    const out = [];
    const request = E.simulation.requests.find((r) => r.id === E.story.request);
    const said = new Set();
    for (const p of paths()) {
      let clock = null;
      E.beats.forEach((b, k) => {
        if (p.T.beats[k].skipped) return;
        clock = b.clock ?? clock;
        if (!b.record) return;
        const problem = !clock ? `beat ${b.id} has a record but no story time before it` : (() => {
          const state = S.judge(request, p.condition, clock).state;
          return state === b.record ? null : `${p.label}: beat ${b.id}'s record says ${b.record}; at ${clock} under ${p.condition} the simulation judges ${state}`;
        })();
        if (problem && !said.has(problem)) { said.add(problem); out.push(problem); }
      });
    }
    const events = S.retain(E.simulation, E.story.condition);
    const retained = { $schema: '../../contracts/retained.draft.schema.json', v: 1, designStatus: 'DRAFT_NOT_ADMITTED', generatedBy: 'designs/business-world/scripts/check.mjs --write', episode: E.id, truth: 'simulated', condition: E.story.condition, events };
    if (write) {
      mkdirSync(join(DESIGN, 'data/retained'), { recursive: true });
      writeFileSync(join(DESIGN, retainedFile), `${JSON.stringify(retained, null, 2)}\n`);
    } else if (!designHas(retainedFile)) out.push(`${retainedFile} is missing: run with --write`);
    else if (JSON.stringify(readDesign(retainedFile).events) !== JSON.stringify(events)) out.push(`${retainedFile} is not the simulation's run: run with --write`);
    return out;
  },

  'decisions-hold-once'() {
    const out = [];
    for (const d of E.decisions) {
      const holding = d.options.filter((o) => o.holds).length;
      if (holding !== 1) out.push(`decision ${d.id} has ${holding} options that hold; exactly one must`);
      if (new Set(d.options.map((o) => o.id)).size !== d.options.length) out.push(`decision ${d.id} repeats an option id`);
    }
    const asked = new Set(E.beats.flatMap((b) => b.decisions ?? []));
    for (const d of E.decisions) if (!asked.has(d.id)) out.push(`decision ${d.id} is asked at no beat`);
    return out;
  },

  'branches-hold'() {
    const out = [];
    const beatIndex = new Map(E.beats.map((b, k) => [b.id, k]));
    const owner = new Map();
    const flows = new Set((W.diagram?.flows ?? []).map((x) => x.id));
    const injectable = new Set(['none', ...E.simulation.inject]);
    for (const d of E.decisions) {
      const branching = d.options.some((o) => o.plays);
      if (d.chosen && !d.options.some((o) => o.id === d.chosen)) out.push(`decision ${d.id} chooses ${d.chosen}, no option of it`);
      if (branching && !d.chosen) out.push(`decision ${d.id} branches the story but says no option the story takes (chosen)`);
      if (!branching) continue;
      const asks = E.beats.map((b, k) => ((b.decisions ?? []).includes(d.id) ? k : -1)).filter((k) => k >= 0);
      for (const o of d.options) {
        if (!o.plays) { out.push(`decision ${d.id}: option ${o.id} plays no beats, and the others do`); continue; }
        for (const id of o.plays) {
          if (!beatIndex.has(id)) { out.push(`decision ${d.id}: option ${o.id} plays ${id}, no beat`); continue; }
          if (owner.has(id)) out.push(`beat ${id} is played by ${owner.get(id)} and by ${d.id}:${o.id}`);
          owner.set(id, `${d.id}:${o.id}`);
          if (asks.length && beatIndex.get(id) <= Math.max(...asks)) out.push(`beat ${id} plays for ${d.id}:${o.id} before the beat that asks it`);
        }
        for (const f of [].concat(o.flow ?? [])) if (!flows.has(f)) out.push(`decision ${d.id}: option ${o.id} plays flow ${f}, no flow of ${E.scene.diagram}`);
        if (o.condition && !injectable.has(o.condition)) out.push(`decision ${d.id}: option ${o.id} puts ${o.condition} in force, which the simulation does not inject`);
      }
      const story = d.options.find((o) => o.id === d.chosen);
      if (story?.condition && story.condition !== E.story.condition) out.push(`decision ${d.id}: the story takes ${d.chosen}, which puts ${story.condition} in force, but the story's condition is ${E.story.condition}`);
      if (story?.flow && JSON.stringify([].concat(story.flow)) !== JSON.stringify([].concat(E.scene.flow))) out.push(`decision ${d.id}: the story takes ${d.chosen}, which plays ${[].concat(story.flow).join(' then ')}, but the scene plays ${[].concat(E.scene.flow).join(' then ')}`);
    }
    for (const p of paths()) if (!p.T.beats.some((b) => !b.skipped)) out.push(`${p.label}: no beat plays`);
    return out;
  },

  'population-holds'() {
    const P = E.population;
    const tallied = E.beats.filter((b) => b.tally);
    if (!P) return tallied.length ? [`beats ${tallied.map((b) => b.id).join(', ')} tally a population the episode does not declare`] : [];
    const out = [];
    const stages = new Map(P.stages.map((st) => [st.id, st]));
    if (stages.size !== P.stages.length) out.push('the population repeats a stage id');
    for (const kind of ['accepted', 'fulfilled']) if (P.stages.filter((st) => st.kind === kind).length !== 1) out.push(`the population has ${P.stages.filter((st) => st.kind === kind).length} ${kind} stages; exactly one must`);
    if (!tallied.length) out.push('no beat tallies the population');
    const accepted = P.stages.find((st) => st.kind === 'accepted')?.id;
    const fulfilled = P.stages.find((st) => st.kind === 'fulfilled')?.id;
    for (const b of tallied) {
      for (const [id, n] of Object.entries(b.tally)) {
        if (!stages.has(id)) out.push(`beat ${b.id} tallies ${id}, no stage of the population`);
        if (n > P.size) out.push(`beat ${b.id} tallies ${n} at ${id}, more than the ${P.size} there are`);
      }
      // An accepted request is not a fulfilled one: never more fulfilled than accepted.
      if (accepted && fulfilled && (b.tally[fulfilled] ?? 0) > (b.tally[accepted] ?? 0)) out.push(`beat ${b.id} tallies more fulfilled (${b.tally[fulfilled]}) than accepted (${b.tally[accepted] ?? 0})`);
    }
    const measures = new Map((P.measures ?? []).map((m) => [m.id, m]));
    for (const b of E.beats) for (const [id, v] of Object.entries(b.measured ?? {})) {
      if (!measures.has(id)) out.push(`beat ${b.id} measures ${id}, no measure of the population`);
      else if (measures.get(id).unit === 'percent' && v > 100) out.push(`beat ${b.id} measures ${id} at ${v}%, more than all of it`);
    }
    return out;
  },

  async 'cast-rigs-hold'() {
    if (!W.objects) return ['data/objects/cast.json is missing'];
    const { rigProblems } = await import(pathToFileURL(join(ROOT, 'test/helpers/rigs.js')).href);
    const out = [];
    for (const c of W.cast.characters) {
      const type = objectTypes[c.object];
      if (!type) { out.push(`${c.object} has no object`); continue; }
      out.push(...rigProblems(c.object, type.parts, type.rig, { wanted: wantedOf(c.id) }));
    }
    return out;
  },

  async 'world-kinds-hold'() {
    // Every machine and place of the world (data/objects/world/) passes the rig rules every Spatial object keeps, declares its working
    // motion and its fault (and its travel when it moves), and is shaped like no other type.
    const { rigProblems } = await import(pathToFileURL(join(ROOT, 'test/helpers/rigs.js')).href);
    const out = [];
    const shape = (/** @type {any} */ t) => JSON.stringify([t.parts, t.rig ? t.rig.joints.map((/** @type {any} */ j) => j.parts) : []]);
    const others = new Map([...Object.entries(W.appObjects.types), ...Object.entries(objectTypes)].map(([id, t]) => [shape(t), id]));
    for (const [id, type] of Object.entries(W.world.types)) {
      const wanted = ['run', 'fault', ...(type.rig?.actions?.move ? ['move'] : [])];
      out.push(...rigProblems(id, type.parts, type.rig, { wanted }));
      const same = others.get(shape(type));
      if (same) out.push(`${id} is shaped exactly like ${same}`);
      others.set(shape(type), id);
    }
    return out;
  },

  'cast-objects-distinct'() {
    if (!W.objects) return ['data/objects/cast.json is missing'];
    const shape = (t) => JSON.stringify([t.parts, t.rig ? t.rig.joints.map((j) => j.parts) : []]);
    const seen = new Map(Object.entries(W.appObjects.types).map(([id, t]) => [shape(t), id]));
    const out = [];
    for (const [id, t] of Object.entries(objectTypes)) {
      const s = shape(t);
      if (seen.has(s)) out.push(`${id} draws the same object as ${seen.get(s)}`);
      seen.set(s, id);
    }
    return out;
  },

  async 'diagram-lints'() {
    if (!W.diagram) return [`data/diagrams/${E.scene.diagram}.json or data/floors/${E.scene.diagram}.json is missing`];
    const { lintDiagram } = await import(pathToFileURL(join(ROOT, 'src/lib/learning-diagram.js')).href);
    const { diagramKit } = await import(pathToFileURL(join(ROOT, 'src/policy/learning-diagram.js')).href);
    const types = new Set(Object.keys(W.appObjects.types));
    const out = [];
    // The Learning Studio's teaching diagrams this design proposes meet its linter; an episode's own floor (data/floors/) is no teaching
    // diagram and is held by its own contract (contracts-hold). Each, diagram or floor, has a scene that draws every node as an entity type.
    for (const [id, spec] of [...Object.entries(W.diagrams), ...Object.entries(W.floors)]) {
      if (id in W.diagrams) for (const issue of lintDiagram(spec, diagramKit)) out.push(`${id}: ${issue}`);
      const scene = W.scenes[id];
      if (!scene) { out.push(`${id} has no scene in data/scenes`); continue; }
      const named = Object.keys(scene.objects).sort().join(',');
      if (named !== spec.nodes.map((n) => n.id).sort().join(',')) out.push(`${id}'s scene names ${named}; the diagram's nodes are ${spec.nodes.map((n) => n.id).sort().join(',')}`);
      for (const [node, type] of Object.entries(scene.objects)) if (!types.has(type) && !(type in W.world.types)) out.push(`${id}'s scene draws ${node} as ${type}, no entity type`);
    }
    return out;
  },

  'voices-made'() {
    const file = `${W.stage.voice.dir}/${E.id}.json`;
    if (!designHas(file)) return [`${file} is missing: make the episode's voices with node designs/business-world/scripts/film.mjs --voice`];
    const list = readDesign(file), out = [];
    const v = draftAjv().getSchema('voice.draft.schema.json');
    if (!v(list)) out.push(`${file}: ${errorsOf(v).join('; ')}`);
    const want = E.beats.flatMap((b) => b.lines.map((l, k) => ({ beat: b.id, k, speaker: l.speaker, text: textOf(l.text).text })));
    const got = new Map(list.lines.map((l) => [`${l.beat}|${l.k}`, l]));
    for (const w of want) {
      const l = got.get(`${w.beat}|${w.k}`), cast = W.film.voices[w.speaker];
      if (!l) { out.push(`beat ${w.beat} line ${w.k + 1} has no clip`); continue; }
      if (l.text !== w.text) out.push(`beat ${w.beat} line ${w.k + 1}: its clip says other words; speak it again`);
      if (l.speaker !== w.speaker || ![cast.natural, cast.basic].includes(l.voice) || l.pitch !== cast.pitch || l.pace !== cast.pace) out.push(`beat ${w.beat} line ${w.k + 1}: its clip is not in ${w.speaker}'s voice; speak it again`);
      if (!designHas(l.file)) out.push(`${l.file} is missing`);
    }
    if (list.lines.length !== want.length) out.push(`${list.lines.length} clips for ${want.length} lines`);
    return out;
  },

  'film-made'() {
    const dir = W.film.workdir, file = `${dir}/${W.filmFile}`, srt = file.replace(/\.[^.]+$/, `.${W.film.export.captionSidecar}`);
    if (!designHas(file)) return [`${file} is missing: node designs/business-world/scripts/footage.mjs, then node designs/business-world/scripts/film.mjs --footage designs/business-world/${W.footage}`];
    const out = [], made = statSync(join(DESIGN, file)).mtimeMs;
    if (!designHas(srt)) out.push(`${srt} is missing`);
    for (const input of [`data/episodes/${E.id}.json`, `${W.stage.voice.dir}/${E.id}.json`]) if (designHas(input) && statSync(join(DESIGN, input)).mtimeMs > made) out.push(`${input} changed after the film was made: make it again`);
    return out;
  },

  'scripts-hold-no-literals'() {
    const out = [];
    for (const f of readdirSync(join(DESIGN, 'scripts')).filter((x) => x.endsWith('.js'))) {
      const src = readFileSync(join(DESIGN, 'scripts', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
      const rules = [
        [/https?:\/\/|url\(\s*['"]?\/\//, 'an external address'],
        [/\beval\(|new Function\(|\.innerHTML\s*=|\.outerHTML\s*=|insertAdjacentHTML|document\.write/, 'an HTML or code sink'],
        [/setAttribute\(\s*['"](?:style|on[a-z]+)['"]/, 'an inline style or handler attribute'],
        [/\.style\.(?!setProperty|removeProperty)/, 'a style set other than through setProperty'],
        [/['"`]#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?(?:[0-9a-fA-F]{2})?['"`]|rgba?\(\s*\d/, 'a colour'],
      ];
      for (const [re, what] of rules) if (re.test(src)) out.push(`scripts/${f} holds ${what}`);
    }
    return out;
  },
  'no-frozen-panels'() {
    const out = [];
    const dir = E.id === W.episodes[0].id ? 'screens' : `screens-${E.id}`;
    const pages = readdirSync(join(DESIGN, dir)).filter((f) => f.endsWith('.html')).map((f) => readFileSync(join(DESIGN, dir, f), 'utf8'));
    const css = readdirSync(join(DESIGN, 'styles')).map((f) => readFileSync(join(DESIGN, 'styles', f), 'utf8')).join('\n');
    const has = (page, sel) => sel.split(/\s*>\s*|\s+/).every((part) => part.split('.').filter(Boolean).every((c) => new RegExp(`class="[^"]*\\b${c}\\b`).test(page)));
    for (const p of W.stage.panels) {
      if (!pages.some((page) => has(page, p.selector) && page.includes('scripts/panels.js'))) out.push(`${p.id}: ${p.selector} stands in no page of ${dir}/ that loads scripts/panels.js`);
      for (const [, sel, body] of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
        if (!sel.split(',').some((s) => s.trim().endsWith(p.selector))) continue;
        const prop = /left|right/.test(p.edge) ? 'width' : 'height';
        const fixed = new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*(?![^;]*var\\(${p.variable})[^;]*\\d+px`).exec(body);
        if (fixed) out.push(`${p.id}: "${sel.trim()}" fixes its ${prop} without ${p.variable}`);
      }
    }
    return out;
  },
};

const facts = W.facts.facts.filter((f) => f.check === 'check.mjs').map((f) => f.id);
const failures = [];
for (const id of facts.filter((x) => !(x in checks))) failures.push(`fact ${id} has no check`);
for (const id of Object.keys(checks).filter((x) => !facts.includes(x))) failures.push(`check ${id} has no fact`);
for (const id of facts.filter((x) => x in checks && (!only || only.has(x)))) {
  let problems;
  try { problems = await checks[id](); } catch (err) { problems = [`crashed: ${err.stack || err.message}`]; }
  if (problems.length) {
    failures.push(id);
    console.log(`FAIL ${id}`);
    for (const p of problems) console.log(`     ${p}`);
  } else console.log(`ok   ${id}`);
}
for (const f of failures.filter((x) => x.startsWith('fact ') || x.startsWith('check '))) console.log(`FAIL ${f}`);
console.log(`${E.id}: ${T.beats.filter((b) => !b.skipped).length} beats on the story's path of ${T.beats.length}, ${T.seconds} s`);
process.exitCode = failures.length ? 1 : 0;
if (!process.env.BW_EPISODE) {
  for (const e of W.episodes.slice(1)) {
    console.log(`\n${e.id}:`);
    try { execFileSync(process.execPath, process.argv.slice(1), { stdio: 'inherit', env: { ...process.env, BW_EPISODE: e.id } }); } catch { process.exitCode = 1; }
  }
}
