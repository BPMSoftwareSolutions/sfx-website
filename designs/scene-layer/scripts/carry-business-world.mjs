// @ts-check
/**
 * Carries an episode of the business world (designs/business-world) over into the scene layer, as data under contracts/scene.draft.schema.json:
 * data/scenes/<episode-id>.json. New scenes are written as data; this moves an episode written under the business world's own contracts onto the one
 * scene contract, so the one runtime plays it, and its output is held to every check a scene is. Every choice of how the episode is written as a scene
 * is data, in its profile (data/carry/business-world.json, contracts/carry.draft.schema.json): the objects that stand for the floor, the places, their
 * signs and the parts' pedestals, how a sign prints, which words label a card's rows, a link and the readout, what a shot of the whole floor frames, the
 * rules, how a count that falls on a path is mended, the time, and where each speaker's voice is declared (the business world's film: a person's thing
 * speaks in it, a narrator's line names it). What is code here is reading the business world's own format, as its stage and story
 * lay it out (designs/business-world/scripts/stage.js and story.js): where a place's plate stands and how high its terrace is, where a mark is, when a
 * beat, a line, a step and a move start, and how fast a person walks and a machine moves. It copies no object type: the scene names the business world's
 * people and machines and the Learning Studio's types where they are (data/layer.json catalog).
 *
 *   node designs/scene-layer/scripts/carry-business-world.mjs <episode-id> [--profile <file>]
 *
 * What it leaves: the lesson's layers (conditions, the story's elements, the record a request is judged by, the debrief cards) and the editions
 * (simulation, training, tabletop, film), each a layer of its own to add.
 */
import fs from 'node:fs';
import path from 'node:path';
import { DESIGN, ROOT, loadLayer, holdCarry } from './layer.mjs';

const args = process.argv.slice(2);
const at = args.indexOf('--profile');
const profileFile = at >= 0 ? args.splice(at, 2)[1] : 'designs/scene-layer/data/carry/business-world.json';
const id = args[0];
if (!id) { console.error('Usage: carry-business-world.mjs <episode-id> [--profile <file>]'); process.exit(2); }
const json = (/** @type {string} */ p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const L = loadLayer();
const R = json(path.join(ROOT, profileFile));
const held = holdCarry(R, profileFile, L.catalog);
if (held.length) { console.error(`${profileFile}: ${held.length} found\n  ${held.join('\n  ')}`); process.exit(1); }
const named = (/** @type {string} */ template) => template.replaceAll('{id}', id);
const BW = path.join(ROOT, R.source.folder);

/** The business world's page data for the episode, from the first of the profile's folders that holds it. */
const pageData = () => {
  for (const dir of R.source.pages.map(named)) {
    const file = path.join(BW, dir, R.source.file);
    if (!fs.existsSync(file)) continue;
    const W = /** @type {any} */ (new Function('window', `${fs.readFileSync(file, 'utf8')}; return window.SFXBusinessWorld;`)({}));
    if (W.episode.id === id) return { W, file: path.relative(ROOT, file).replaceAll('\\', '/') };
  }
  throw new Error(`no page data for the business world's episode ${id}: render it first (node ${R.source.folder}/scripts/render.mjs)`);
};
const { W, file } = pageData();
const E = W.episode, S = W.stage, C = W.catalog, V = W.view, I = W.words.inspect;
const floor = json(path.join(BW, named(R.source.floor)));
const record = path.join(ROOT, named(R.source.description));
const description = fs.existsSync(record) ? json(record).description : E.logline;
const r3 = (/** @type {number} */ v) => Math.round(v * 1000) / 1000;
const tints = C.tints;

// Where the stage puts things: the view's content centred on the origin, in world units; each group a plate, terraced one step up behind the plates in
// front of it; each node at its box's centre on its plate; each mark a node's centre plus its offset, on the plate under it.
const U = C.world.unit, [x0, y0, w, h] = V.content, cx = x0 + w / 2, cy = y0 + h / 2;
const wx = (/** @type {number} */ v) => (v - cx) / U, wz = (/** @type {number} */ v) => (v - cy) / U;
/** @type {{id: string, label: string, x1: number, x2: number, z1: number, z2: number, tint: string, level: number}[]} */
const plates = V.groups.map((/** @type {any} */ g, /** @type {number} */ i) => ({ id: g.id, label: g.label, x1: wx(g.box[0]), x2: wx(g.box[0] + g.box[2]), z1: wz(g.box[1]), z2: wz(g.box[1] + g.box[3]), tint: tints[i % tints.length], level: 0 }));
for (const p of [...plates].sort((a, b) => b.z2 - a.z2)) p.level = plates.reduce((hi, o) => (o !== p && o.z1 >= p.z2 - 1e-6 ? Math.max(hi, o.level + C.plates.terraceStep) : hi), 0);
const plateOf = new Map(plates.map((p) => [p.id, p]));
const nodeAt = new Map(V.nodes.map((/** @type {any} */ n) => {
  const p = plateOf.get(n.group);
  if (!p) throw new Error(`node ${n.id} stands in ${n.group}, no group of the view`);
  return [n.id, { node: n, plate: p, at: [wx(n.box[0] + n.box[2] / 2), p.level, wz(n.box[1] + n.box[3] / 2)] }];
}));
const groundAt = (/** @type {number} */ x, /** @type {number} */ z) => {
  let best = plates[0], bd = Infinity;
  for (const p of plates) {
    const d = Math.hypot(Math.max(p.x1 - x, 0, x - p.x2), Math.max(p.z1 - z, 0, z - p.z2));
    if (d < bd - 1e-9 || (Math.abs(d - bd) <= 1e-9 && p.level > best.level)) { best = p; bd = d; }
  }
  return best.level;
};
const marks = new Map(E.scene.marks.map((/** @type {any} */ m) => [m.id, m]));
const markAt = (/** @type {string} */ mid) => { const m = marks.get(mid), n = nodeAt.get(m.node), x = n.at[0] + m.offset[0], z = n.at[2] + m.offset[1]; return { at: [r3(x), r3(groundAt(x, z)), r3(z)], facing: m.facing }; };
const characters = new Map(W.cast.characters.map((/** @type {any} */ c) => [c.id, c]));
const placeName = (/** @type {string} */ pid) => W.cast.places.find((/** @type {any} */ p) => p.id === pid)?.name ?? plateOf.get(pid)?.label ?? pid;
const nodePlace = (/** @type {string} */ nid) => { const pl = E.scene.places.find((/** @type {any} */ p) => p.nodes.includes(nid)); return pl ? placeName(pl.place) : nodeAt.get(nid).plate.label; };
const played = new Set(E.cast.filter((/** @type {any} */ c) => c.plays).map((/** @type {any} */ c) => c.plays));
/** The thing that stands for a node, a person, a machine or a place in the scene: a node a person plays is its pedestal. @param {string} ref */
const thingOf = (ref) => (played.has(ref) ? `${ref}${R.pedestal.suffix}` : ref);
const does = R.facts.does, where = R.facts.place;

// The things: the floor, each place's area and sign, each part on its pedestal, each person and each machine at home.
const xs = plates.flatMap((p) => [p.x1, p.x2]), zs = plates.flatMap((p) => [p.z1, p.z2]), pad = C.floor.pad;
const fx1 = Math.min(...xs) - pad, fx2 = Math.max(...xs) + pad, fz1 = Math.min(...zs) - pad, fz2 = Math.max(...zs) + pad;
const floorPart = L.catalog[R.floor.object].parts[R.floor.part];
/** @type {any[]} */
const things = [{ id: R.floor.object, object: R.floor.object, at: [r3((fx1 + fx2) / 2), 0, r3((fz1 + fz2) / 2)], scale: [r3((fx2 - fx1) / floorPart.size[0]), 1, r3((fz2 - fz1) / floorPart.size[2])], ground: true }];
for (const p of plates) {
  things.push({ id: p.id, object: R.area.object, at: [r3((p.x1 + p.x2) / 2), p.level, r3((p.z1 + p.z2) / 2)], scale: [r3(p.x2 - p.x1), 1, r3(p.z2 - p.z1)], tint: p.tint, ground: true });
  things.push({ id: `${p.id}${R.sign.suffix}`, object: R.sign.object, at: [r3((p.x1 + p.x2) / 2), r3(p.level + S.places.wallHeight), r3(p.z1)], ground: true, faces: { [R.sign.face]: { ground: R.sign.ground, lines: [{ text: placeName(p.id), height: R.sign.height, color: R.sign.color, weight: R.sign.weight }] } } });
}
for (const [nid, n] of nodeAt) {
  things.push({ id: `${nid}${R.pedestal.suffix}`, object: R.pedestal.object, at: n.at.map(r3), tint: n.plate.tint, ground: true });
  if (played.has(nid)) continue;
  const facts = [...(E.scene.does?.[nid] ? [{ label: I[does], text: E.scene.does[nid] }] : []), { label: I[where], text: nodePlace(nid) }];
  things.push({ id: nid, object: n.node.object, at: n.at.map(r3), tint: n.plate.tint, label: n.node.label, facts });
}
// The voices: every speaker of the episode's lines, in the order they first speak, in the voice the business world's film gives them.
const filmVoices = json(path.join(BW, R.source.voices)).voices;
const speakers = [...new Set(E.beats.flatMap((/** @type {any} */ b) => b.lines.map((/** @type {any} */ l) => l.speaker)))].filter((s) => filmVoices[s]);
const voices = speakers.map((s) => ({ id: s, natural: filmVoices[s].natural, basic: filmVoices[s].basic, pitch: filmVoices[s].pitch, pace: filmVoices[s].pace }));
E.cast.forEach((/** @type {any} */ c) => {
  const ch = characters.get(c.character), home = markAt(c.home);
  things.push({ id: ch.id, object: ch.object, at: home.at, facing: home.facing, tint: tints[W.cast.characters.indexOf(ch) % tints.length], label: ch.name, ...(speakers.includes(ch.id) ? { voice: ch.id } : {}), facts: [{ label: I[does], text: ch.about }, { label: I[where], text: placeName(ch.place) }] });
});
(E.machines ?? []).forEach((/** @type {any} */ m, /** @type {number} */ i) => {
  const home = markAt(m.home);
  things.push({ id: m.id, object: m.object, at: home.at, facing: home.facing, tint: tints[i % tints.length], label: m.name, ...(m.does ? { facts: [{ label: I[does], text: m.does }] } : {}) });
});
const byId = new Map(things.map((t) => [t.id, t]));
const typeOf = (/** @type {string} */ thing) => C.types[byId.get(thing).object];

// The links, each labelled by the word the profile names for what its edge carries.
const edges = new Map(floor.edges.map((/** @type {any} */ e) => [e.id, e]));
const links = V.edges.map((/** @type {any} */ e) => { const word = I[edges.get(e.id)?.[R.links.label]]; return { id: e.id, from: thingOf(e.from), to: thingOf(e.to), ...(word ? { label: word } : {}) }; });

// The time: every beat in turn, the options' own beats among them, each a chapter with its lines, actions, steps, moves and shot.
const starts = new Map();
let total = 0;
for (const b of E.beats) { starts.set(b.id, total); total += b.seconds; }
const gaitOf = (/** @type {string} */ who) => (characters.has(who) ? S.walk : S.move);
const nameOf = (/** @type {string} */ speaker) => characters.get(speaker)?.name ?? S.speakers[speaker]?.label ?? speaker;
const whole = () => (R.frames.whole === 'areas' ? plates.map((p) => p.id) : []);
const frameOf = (/** @type {any} */ frame) => (frame === 'all' || frame === 'step' ? whole() : [...new Set(frame.map((/** @type {string} */ ref) => thingOf(ref.replace(/^(node|cast|place):/, ''))))]);
/** @type {any[]} */
const tracks = [];
/** @type {any[]} */
const chapters = [];
for (const b of E.beats) {
  const s = starts.get(b.id);
  chapters.push({ id: b.id, title: b.title, start: r3(s) });
  tracks.push({ shot: frameOf(b.shot.frame), view: b.shot.view, start: r3(s) });
  const lines = [...b.lines].sort((a, c) => a.at - c.at);
  lines.forEach((l, k) => tracks.push({ say: l.text, by: nameOf(l.speaker), ...(byId.has(l.speaker) ? { who: l.speaker } : speakers.includes(l.speaker) ? { voice: l.speaker } : {}), start: r3(s + l.at), seconds: r3((k + 1 < lines.length ? lines[k + 1].at : b.seconds) - l.at) }));
  for (const a of b.actions ?? []) tracks.push({ act: thingOf(a.who), action: a.action, start: r3(s + a.at), repeat: 'once' });
  (b.steps?.edges ?? []).forEach((/** @type {string[]} */ list, /** @type {number} */ k) => tracks.push({ flow: list, start: r3(s + b.steps.at + k * (S.dots.stepSeconds + S.dots.dwell)), seconds: S.dots.stepSeconds }));
  for (const [who, mid] of Object.entries(b.blocking ?? {})) {
    const to = markAt(/** @type {string} */ (mid)), G = gaitOf(who), action = typeOf(who).rig.actions[G.action] ? G.action : undefined;
    tracks.push({ go: who, to: to.at, start: r3(s + (b.walkAt ?? 0)), speed: G.speed, ...(action ? { action } : {}), face: to.facing });
  }
}

// The decision as a choice: each option spans its own beats, which follow one another on the time.
const spanOf = (/** @type {string[]} */ plays, /** @type {string} */ option) => {
  const at = plays.map((b) => E.beats.findIndex((/** @type {any} */ x) => x.id === b)).sort((a, c) => a - c);
  if (!at.length || at.some((v, k) => k && v !== at[k - 1] + 1)) throw new Error(`option ${option} does not play beats of its own, one after another`);
  const first = E.beats[at[0]], lastBeat = E.beats[at[at.length - 1]];
  return { from: r3(starts.get(first.id)), to: r3(starts.get(lastBeat.id) + lastBeat.seconds) };
};
const choices = E.decisions.map((/** @type {any} */ d) => ({ id: d.id, ask: d.asks, stop: true, chosen: d.chosen, options: d.options.map((/** @type {any} */ o) => ({ id: o.id, label: o.says, ...spanOf(o.plays ?? [], o.id) })) }));

// The population's stages and measures as series, the readout over them, and the rules the profile names.
const Pp = E.population;
/** @type {any[]} */
const series = [];
if (Pp) {
  for (const st of Pp.stages) series.push({ id: st.id, label: st.label, unit: 'count', most: Pp.size, values: E.beats.filter((/** @type {any} */ b) => b.tally && b.tally[st.id] !== undefined).map((/** @type {any} */ b) => [r3(starts.get(b.id)), b.tally[st.id]]) });
  for (const m of Pp.measures) {
    const values = E.beats.filter((/** @type {any} */ b) => b.measured && b.measured[m.id] !== undefined).map((/** @type {any} */ b) => [r3(starts.get(b.id)), b.measured[m.id]]);
    if (values.length) series.push({ id: m.id, label: m.label, unit: m.unit, values });
  }
}
// A stage's count that falls on a path, in a beat every path shares after a choice, is mended as the profile says (the business world checks each
// beat's tally alone, never along a path), and every mend is said.
/** @type {string[]} */
const repairs = [];
if (Pp && R.repair === 'raise-to-most') for (const c of E.decisions) {
  /** @type {{from: number, to: number}[]} */
  const spans = c.options.map((/** @type {any} */ o) => spanOf(o.plays ?? [], o.id)), after = Math.max(...spans.map((s) => s.to)), first = Math.min(...spans.map((s) => s.from));
  for (const s of series.filter((x) => Pp.stages.some((/** @type {any} */ st) => st.id === x.id))) {
    /** @type {number[]} */
    const left = spans.map((sp) => s.values.filter((/** @type {number[]} */ v) => v[0] < sp.to - 1e-9 && (v[0] >= sp.from - 1e-9 || v[0] < first)).at(-1)?.[1]).filter((/** @type {number | undefined} */ v) => v !== undefined);
    const most = Math.max(...left);
    for (const v of s.values) if (v[0] >= after - 1e-9 && v[1] < most) { repairs.push(`${s.id} at ${v[0]} s: ${v[1]} raised to ${most}, the most an option of ${c.id} left it`); v[1] = most; }
  }
}
const kindOf = (/** @type {string} */ kind) => Pp?.stages.find((/** @type {any} */ st) => st.kind === kind)?.id;
const [over, under] = R.rules.atMost.map(kindOf);
const rules = Pp ? [...(over && under ? [{ atMost: [over, under] }] : []), ...(R.rules.rising ? Pp.stages.map((/** @type {any} */ st) => ({ rising: st.id })) : [])] : [];
const title = R.readout.title.reduce((/** @type {any} */ o, /** @type {string} */ k) => o?.[k], W.words);

const scene = {
  $schema: '../../contracts/scene.draft.schema.json',
  id,
  title: E.title,
  about: E.logline,
  source: { description, from: file },
  objects: [...new Set(things.map((t) => t.object))],
  views: Object.entries(S.shots).map(([view, v]) => ({ id: view, tilt: /** @type {any} */ (v).tilt, azimuth: /** @type {any} */ (v).azimuth })),
  ...(voices.length ? { voices } : {}),
  things,
  links,
  time: { seconds: r3(total), loop: R.time.loop, autoplay: R.time.autoplay },
  tracks,
  chapters,
  choices,
  ...(series.length ? { series, readout: { title, series: series.map((x) => x.id) }, rules } : {}),
  camera: { view: E.beats[0].shot.view, frame: whole() },
};
const out = path.join(DESIGN, 'data/scenes', `${id}.json`);
fs.writeFileSync(out, `${JSON.stringify(scene, null, 1)}\n`);
console.log(`wrote designs/scene-layer/data/scenes/${id}.json from ${file} by ${profileFile}: ${things.length} things, ${links.length} links, ${tracks.length} tracks, ${chapters.length} chapters, ${choices.length} choices, ${series.length} series; ${fs.statSync(out).size} bytes`);
if (repairs.length) console.log(`repaired ${repairs.length} counts that fell on a path:\n  ${repairs.join('\n  ')}`);
