// @ts-check
/**
 * A card picture's storyboard made into what plays it (data/storyboards/<card>.json, held to contracts/storyboard.draft.schema.json).
 *
 * A storyboard says, as data, what a card's picture does at each step of the card's flow: each beat is one step, its joints moving through keys counted
 * within the beat (0 as the dot reaches the step, 1 as it reaches the next), and props from the library (data/types/prop-*.json, their art
 * data/crafted/prop-*.json) standing on the picture for it. Every time is the card's own: the dot reaches step k (k ≥ 2) as the flow's track into it
 * ends; step 1's beat is as long as step 2's and ends as the dot reaches step 2; the last beat is as long as the one before it. So the picture's run
 * starts as beat 1 does and lasts until the last beat ends, and [t, value] in beat k is a key at (beat k's start + t × its length − the run's start) ÷
 * the run's length. From a storyboard this writes, and nothing else:
 *   - in the picture's type: its run action's seconds and keys (key 0 every joint at home, the last key every joint where it ends up);
 *   - in the card: the picture's run track's start; the picture's artwork (each face bound to the asset its recipe's layer of that name makes); and for
 *     each prop a thing, beat-<step>-<prop>, in the picture's box with the step's vars it takes, standing in Spatial as the layer's storyboard
 *     object (a marker on the picture, which stands there as one object), and its tracks: hidden from the start, then shown and played at
 *     its beat (appear), or played at its beat (act); played is its run, or the action it names.
 * It holds what the contract cannot: one beat per step in the flow's order; every joint the picture's, every value in its range, every joint's keys in
 * order, at most 24 keys in all; each prop a prop type, with its recipe when it holds artwork; each prop inside the picture and clear of the card's other things and of the
 * beat's other props.
 *
 *   node designs/infographic-layer/scripts/storyboard.mjs [<card> ...]           write each storyboard's picture and props (default: every storyboard)
 *   node designs/infographic-layer/scripts/storyboard.mjs --check [<card> ...]   write nothing; say what would change, and exit 1 if anything would
 *   node designs/infographic-layer/scripts/storyboard.mjs --draft <card>         print a storyboard drafted from the picture's run as it stands
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import { ROOT, DESIGN, contracts, loadLayer, expand, timeOf } from './layer.mjs';

const SCHEMA = path.join(DESIGN, 'contracts/storyboard.draft.schema.json');
const GENERATED = /^\s*\{"(id|tween|act)": "beat-/;

/** A value as the layer's files write one on a line: ", " between items, ": " after a key. @param {any} v @returns {string} */
export function compact(v) {
  if (Array.isArray(v)) return `[${v.map(compact).join(', ')}]`;
  if (v && typeof v === 'object') return `{${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${compact(x)}`).join(', ')}}`;
  return JSON.stringify(v);
}

/** A type as the layer's type files are written: its faces, parts, joints and each action's keys one to a line. @param {any} t */
export function typeText(t) {
  const out = ['{'], keys = Object.keys(t);
  const list = (/** @type {any[]} */ items, /** @type {string} */ pad) => items.map((x, i) => `${pad}${compact(x)}${i < items.length - 1 ? ',' : ''}`);
  keys.forEach((k, i) => {
    const comma = i < keys.length - 1 ? ',' : '', v = t[k];
    if ((k === 'faces' || k === 'parts') && Array.isArray(v)) out.push(`  ${JSON.stringify(k)}: [`, ...list(v, '    '), `  ]${comma}`);
    else if (k === 'rig' && v && typeof v === 'object') {
      out.push('  "rig": {');
      const rk = Object.keys(v);
      rk.forEach((r, j) => {
        const rc = j < rk.length - 1 ? ',' : '';
        if (r === 'joints') out.push('    "joints": [', ...list(v.joints, '      '), `    ]${rc}`);
        else if (r === 'actions') {
          out.push('    "actions": {');
          const names = Object.keys(v.actions);
          names.forEach((n, m) => {
            const a = v.actions[n], ak = Object.keys(a);
            out.push(`      ${JSON.stringify(n)}: {`);
            ak.forEach((p, q) => {
              const pc = q < ak.length - 1 ? ',' : '';
              if (p === 'keys') out.push('        "keys": [', ...list(a.keys, '          '), `        ]${pc}`);
              else out.push(`        ${JSON.stringify(p)}: ${compact(a[p])}${pc}`);
            });
            out.push(`      }${m < names.length - 1 ? ',' : ''}`);
          });
          out.push(`    }${rc}`);
        } else out.push(`    ${JSON.stringify(r)}: ${compact(v[r])}${rc}`);
      });
      out.push(`  }${comma}`);
    } else out.push(`  ${JSON.stringify(k)}: ${compact(v)}${comma}`);
  });
  out.push('}');
  return `${out.join('\n')}\n`;
}

/** A storyboard as its files are written: each beat's keys a joint to a line, each prop on a line. @param {any} s */
export function storyboardText(s) {
  const beats = s.beats.map((/** @type {any} */ b, /** @type {number} */ i) => {
    const lines = ['    {', `      "step": ${JSON.stringify(b.step)}${b.keys || b.props ? ',' : ''}`];
    if (b.keys) {
      const ks = Object.entries(b.keys);
      lines.push('      "keys": {', ...ks.map(([j, pairs], n) => `        ${JSON.stringify(j)}: ${compact(pairs)}${n < ks.length - 1 ? ',' : ''}`), `      }${b.props ? ',' : ''}`);
    }
    if (b.props) lines.push('      "props": [', ...b.props.map((/** @type {any} */ p, /** @type {number} */ n) => `        ${compact(p)}${n < b.props.length - 1 ? ',' : ''}`), '      ]');
    lines.push(`    }${i < s.beats.length - 1 ? ',' : ''}`);
    return lines.join('\n');
  });
  return `{\n  "$schema": ${JSON.stringify(s.$schema)},\n  "card": ${JSON.stringify(s.card)},\n  "picture": ${JSON.stringify(s.picture)},\n  "beats": [\n${beats.join('\n')}\n  ]\n}\n`;
}

const round = (/** @type {number} */ v, /** @type {number} */ d) => { const f = 10 ** d; return Math.round(v * f) / f + 0; };

/**
 * The card's beats: its flow's steps in order, when the dot reaches each (counted from the trace's start), and the picture's run track.
 * @param {any} L @param {string} cardId @param {string} picture
 */
export function beatsOf(L, cardId, picture) {
  const card = L.infographics[cardId];
  if (!card) throw new Error(`${cardId}: no such infographic`);
  const run = (card.tracks ?? []).find((/** @type {any} */ x) => x.act === picture && x.action === 'run');
  if (!run) throw new Error(`${cardId}: no track plays ${picture}'s run`);
  const X = expand(L, cardId), time = timeOf(L, X);
  const flow = X.flows.find((/** @type {any} */ f) => f.id === run.trace) ?? X.flows[0];
  if (!flow) throw new Error(`${cardId}: no flow`);
  const links = flow.steps.flat().map((/** @type {string} */ id) => X.links.find((/** @type {any} */ l) => l.id === id));
  const steps = [links[0].from, ...links.map((/** @type {any} */ l) => l.to)];
  const from = time.options.find((/** @type {any} */ o) => o.id === flow.id)?.from ?? 0;
  const reach = links.map((/** @type {any} */ l) => {
    const x = time.scene.tracks.find((/** @type {any} */ t) => t.flow?.includes(l.id));
    if (!x) throw new Error(`${cardId}: the flow never runs ${l.id}`);
    return round(x.start + x.seconds - from, 3);
  });
  // a[k] is when beat k starts; a[n] when the last one ends.
  const n = steps.length, a = [n > 2 ? round(2 * reach[0] - reach[1], 3) : 0, ...reach];
  a.push(round(2 * a[n - 1] - a[n - 2], 3));
  return { card, run, flow: flow.id, steps, a };
}

/** Each face of a type that holds artwork, bound to the asset its recipe's layer of that name makes. @param {any} type @param {any} recipe */
function artworkOf(type, recipe, /** @type {string[]} */ problems) {
  /** @type {Record<string, {asset: string}>} */
  const out = {};
  for (const f of type.faces ?? []) {
    if (f.holds !== 'artwork') continue;
    const asset = Object.entries(recipe.layers).find(([, l]) => /** @type {any} */ (l).layer === f.id)?.[0];
    if (asset) out[f.id] = { asset };
    else problems.push(`${type.id} face ${f.id}: its recipe ${recipe.id} makes no layer ${f.id}`);
  }
  return out;
}

const overlap = (/** @type {number[]} */ p, /** @type {number[]} */ q) => Math.max(0, Math.min(p[0] + p[2], q[0] + q[2]) - Math.max(p[0], q[0])) * Math.max(0, Math.min(p[1] + p[3], q[1] + q[3]) - Math.max(p[1], q[1]));
const inside = (/** @type {number[]} */ p, /** @type {number[]} */ q) => p[0] >= q[0] - 0.5 && p[1] >= q[1] - 0.5 && p[0] + p[2] <= q[0] + q[2] + 0.5 && p[1] + p[3] <= q[1] + q[3] + 0.5;

/**
 * What a storyboard makes: the picture's run (seconds, keys), its start and artwork, and each prop's thing and tracks; and what it breaks.
 * @param {any} L @param {any} sb
 */
export function compile(L, sb) {
  /** @type {string[]} */
  const problems = [];
  const { card, run, flow, steps, a } = beatsOf(L, sb.card, sb.picture);
  const pic = card.things.find((/** @type {any} */ t) => t.id === sb.picture), type = L.types[pic.object], recipe = L.crafted[pic.object];
  if (!type?.rig) throw new Error(`${sb.card} ${sb.picture}: its type ${pic.object} has no rig`);
  if (!recipe) throw new Error(`${sb.card} ${sb.picture}: no recipe ${pic.object} in data/crafted`);
  if (sb.beats.length !== steps.length || sb.beats.some((/** @type {any} */ b, /** @type {number} */ i) => b.step !== steps[i])) problems.push(`${sb.card}: its beats are ${sb.beats.map((/** @type {any} */ b) => b.step).join(', ')}; its flow's steps are ${steps.join(', ')}`);
  const start = a[0], seconds = round(a[a.length - 1] - a[0], 4);
  const joints = /** @type {any[]} */ (type.rig.joints), J = new Map(joints.map((j) => [j.id, j]));
  /** @type {Map<number, Map<string, number>>} */
  const at = new Map();
  sb.beats.forEach((/** @type {any} */ b, /** @type {number} */ k) => {
    if (k >= steps.length) return;
    for (const [id, pairs] of Object.entries(b.keys ?? {})) {
      const j = J.get(id);
      if (!j) { problems.push(`${sb.card} beat ${b.step}: ${id} is no joint of ${type.id}`); continue; }
      let last = -1;
      for (const [t, v] of /** @type {number[][]} */ (pairs)) {
        if (t < last) problems.push(`${sb.card} beat ${b.step}: ${id}'s keys run out of order at ${t}`);
        last = t;
        if (v < j.min || v > j.max) problems.push(`${sb.card} beat ${b.step}: ${id} ${v} is outside ${j.min} to ${j.max}`);
        const f = round((a[k] + t * (a[k + 1] - a[k]) - start) / seconds, 6);
        const here = at.get(f) ?? new Map();
        if (here.has(id) && here.get(id) !== v) problems.push(`${sb.card} beat ${b.step}: ${id} stands at ${here.get(id)} and ${v} at once`);
        here.set(id, v);
        at.set(f, here);
      }
    }
  });
  const times = [...new Set([0, ...at.keys(), 1])].sort((p, q) => p - q);
  /** @type {Record<string, number>} */
  const now = Object.fromEntries(joints.map((j) => [j.id, j.home]));
  const keys = times.map((f) => {
    const here = at.get(f) ?? new Map();
    for (const [id, v] of here) now[id] = v;
    const named = f === 0 || f === 1 ? joints : joints.filter((j) => here.has(j.id));
    return { at: f, joints: Object.fromEntries(named.map((j) => [j.id, f === 0 ? (here.get(j.id) ?? j.home) : f === 1 ? now[j.id] : here.get(j.id)])) };
  });
  if (keys.length > 24) problems.push(`${sb.card}: its picture's run has ${keys.length} keys; a run holds 24`);
  // The props: each a thing in the picture's box, with the step's vars, and its tracks at its beat.
  const W = recipe.steps[0].params.width, H = recipe.steps[0].params.height, [px, py, pw, ph] = pic.box;
  const containers = card.things.filter((/** @type {any} */ t) => t.id === sb.picture || (t.box && inside(pic.box, t.box)));
  /** @type {any[]} */
  const things = [], tracks = [];
  sb.beats.forEach((/** @type {any} */ b, /** @type {number} */ k) => {
    /** @type {any[]} */
    const here = [];
    for (const p of b.props ?? []) {
      const id = `beat-${b.step}-${p.prop.slice('prop-'.length)}`, ptype = L.types[p.prop], precipe = L.crafted[p.prop];
      if (!ptype) { problems.push(`${sb.card} beat ${b.step}: no prop type ${p.prop}`); continue; }
      const drawn = (ptype.faces ?? []).some((/** @type {any} */ f) => f.holds === 'artwork');
      if (drawn && !precipe) { problems.push(`${sb.card} beat ${b.step}: no recipe ${p.prop} in data/crafted`); continue; }
      if (things.some((t) => t.id === id)) { problems.push(`${sb.card} beat ${b.step}: ${p.prop} stands twice`); continue; }
      const box = [round(px + (p.box[0] * pw) / W, 1), round(py + (p.box[1] * ph) / H, 1), round((p.box[2] * pw) / W, 1), round((p.box[3] * ph) / H, 1)];
      if (!inside(box, pic.box)) problems.push(`${sb.card} beat ${b.step}: ${p.prop} stands outside the picture`);
      for (const t of card.things) if (t.box && !containers.includes(t) && !t.id.startsWith('beat-') && overlap(box, t.box) > 0) problems.push(`${sb.card} beat ${b.step}: ${p.prop} stands under ${t.id}`);
      for (const q of here) if (overlap(box, q.box) > 0.25 * Math.min(box[2] * box[3], q.box[2] * q.box[3])) problems.push(`${sb.card} beat ${b.step}: ${p.prop} crowds ${q.object}`);
      const step = card.things.find((/** @type {any} */ t) => t.id === b.step);
      // The step's vars the prop takes (its type's vars), such as its tone.
      const vars = Object.fromEntries(Object.entries(step?.vars ?? {}).filter(([k]) => Object.hasOwn(ptype.vars ?? {}, k)));
      const thing = { id, role: 'node', object: p.prop, box, label: p.label, ...(drawn ? { artwork: artworkOf(ptype, precipe, problems) } : {}), ...(Object.keys(vars).length ? { vars } : {}), spatial: { object: L.layer.storyboard.spatial } };
      here.push(thing);
      things.push(thing);
      const s = round(a[k] + (p.at ?? 0) * (a[k + 1] - a[k]), 3), fade = L.layer.storyboard?.fade;
      if ((p.enter ?? 'appear') === 'appear') {
        if (!fade) { problems.push('data/layer.json names no storyboard fade (its hide and show seconds)'); continue; }
        tracks.push({ tween: id, channel: 'show', start: 0, seconds: fade.hide, from: 0, to: 0, trace: flow }, { tween: id, channel: 'show', start: s, seconds: fade.show, from: 0, to: 1, trace: flow });
      }
      const action = p.action ?? 'run';
      if (!ptype.rig?.actions?.[action]) problems.push(`${sb.card} beat ${b.step}: ${p.prop} has no action ${action}`);
      tracks.push({ act: id, action, start: s, repeat: 'once', trace: flow });
    }
  });
  return { problems, type, typeRun: { seconds, keys }, start, artwork: artworkOf(type, recipe, problems), things, tracks, run };
}

/** The card's text with what the storyboard makes in it, every other line as it stands. @param {string} text @param {any} sb @param {any} made */
export function cardText(text, sb, made) {
  const lines = text.split('\n').filter((l) => !GENERATED.test(l));
  const ti = lines.findIndex((l) => l.trimStart().startsWith(`{"id": ${JSON.stringify(sb.picture)},`));
  if (ti < 0) throw new Error(`${sb.card}: ${sb.picture}'s thing is not on a line of its own`);
  const m = /^(\s*)(\{.*\})(,?)$/.exec(lines[ti]);
  if (!m) throw new Error(`${sb.card}: ${sb.picture}'s line is not one thing`);
  const thing = JSON.parse(m[2]);
  thing.artwork = made.artwork;
  lines[ti] = `${m[1]}${compact(thing)}${m[3]}`;
  const head = `{"act": ${JSON.stringify(sb.picture)}, "action": "run", "start": `, ri = lines.findIndex((l) => l.includes(head));
  if (ri < 0) throw new Error(`${sb.card}: no line plays ${sb.picture}'s run`);
  lines[ri] = lines[ri].replace(new RegExp(`${head.replace(/[{}"]/g, '\\$&')}[-0-9.e]+`), `${head}${made.start}`);
  const pad = (/** @type {string} */ l) => /^\s*/.exec(l)?.[0] ?? '';
  lines.splice(ri + 1, 0, ...made.tracks.map((/** @type {any} */ x) => `${pad(lines[ri])}${compact(x)},`));
  lines.splice(ti + 1, 0, ...made.things.map((/** @type {any} */ x) => `${m[1]}${compact(x)},`));
  const out = lines.join('\n');
  JSON.parse(out);
  return out;
}

/** A storyboard drafted from the picture's run as it stands: each key after the first, and the last where it moves anything, in its beat. */
export function draft(L, /** @type {string} */ cardId, /** @type {string} */ picture) {
  const { card, run, steps, a } = beatsOf(L, cardId, picture);
  const pic = card.things.find((/** @type {any} */ t) => t.id === picture), type = L.types[pic.object], action = type.rig.actions.run;
  const joints = /** @type {any[]} */ (type.rig.joints);
  /** @type {any[]} */
  const beats = steps.map((/** @type {string} */ step) => ({ step, keys: /** @type {Record<string, number[][]>} */ ({}) }));
  /** @type {Record<string, number>} */
  const now = Object.fromEntries(joints.map((j) => [j.id, j.home]));
  action.keys.forEach((/** @type {any} */ key, /** @type {number} */ i) => {
    const time = run.start + key.at * action.seconds;
    let k = 0;
    while (k < steps.length - 1 && a[k + 1] <= time + 1e-9) k += 1;
    const t = round(Math.min(1, Math.max(0, (time - a[k]) / (a[k + 1] - a[k]))), 6);
    for (const j of joints) {
      if (!(j.id in key.joints)) continue;
      const v = key.joints[j.id];
      const first = i === 0 && v === j.home, last = i === action.keys.length - 1 && v === now[j.id];
      now[j.id] = v;
      if (first || last) continue;
      (beats[k].keys[j.id] ??= []).push([t, v]);
    }
  });
  for (const b of beats) {
    if (!Object.keys(b.keys).length) delete b.keys;
    else b.keys = Object.fromEntries(joints.filter((j) => b.keys[j.id]).map((j) => [j.id, b.keys[j.id]]));
  }
  return { $schema: '../../contracts/storyboard.draft.schema.json', card: cardId, picture, beats };
}

/** The storyboard contract's validator: the layer's when it holds the contract, its own otherwise. */
function validator() {
  const { validators } = contracts();
  if (validators.storyboard) return validators.storyboard;
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  return ajv.compile(JSON.parse(fs.readFileSync(SCHEMA, 'utf8')));
}

/** Every storyboard: what it would write and what it breaks. @param {any} L @param {string[]} [only] */
export function storyboards(L, only = []) {
  const BOARDS = path.join(ROOT, L.layer.storyboard.folder), validate = validator();
  const names = fs.existsSync(BOARDS) ? fs.readdirSync(BOARDS).filter((n) => n.endsWith('.json')).map((n) => n.slice(0, -5)).sort() : [];
  /** @type {any[]} */
  const out = [];
  for (const name of only.length ? only : names) {
    const file = path.join(BOARDS, `${name}.json`);
    if (!fs.existsSync(file)) { out.push({ name, problems: [`data/storyboards/${name}.json: no such storyboard`] }); continue; }
    const sb = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!validate(sb)) { out.push({ name, problems: (validate.errors ?? []).map((e) => `data/storyboards/${name}.json ${e.instancePath || '/'}: ${e.message}`) }); continue; }
    if (sb.card !== name) { out.push({ name, problems: [`data/storyboards/${name}.json: its card is ${sb.card}, not its file's name`] }); continue; }
    try {
      const made = compile(L, sb), pic = L.infographics[sb.card].things.find((/** @type {any} */ t) => t.id === sb.picture);
      const typeFile = path.join(ROOT, L.layer.types, `${pic.object}.json`), cardFile = path.join(DESIGN, 'data/infographics', `${sb.card}.json`);
      const type = structuredClone(made.type);
      type.rig.actions.run = { ...type.rig.actions.run, seconds: made.typeRun.seconds, keys: made.typeRun.keys };
      const writes = [[typeFile, typeText(type)], [cardFile, cardText(fs.readFileSync(cardFile, 'utf8'), sb, made)]];
      out.push({ name, problems: made.problems, writes, keys: made.typeRun.keys.length, props: made.things.length });
    } catch (e) { out.push({ name, problems: [/** @type {Error} */ (e).message] }); }
  }
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2), check = args.includes('--check'), di = args.indexOf('--draft');
  const L = loadLayer();
  if (di >= 0) {
    const cardId = args[di + 1], card = L.infographics[cardId];
    if (!card) { console.error(`--draft ${cardId}: no such infographic`); process.exit(2); }
    const pic = card.things.find((/** @type {any} */ t) => L.types[t.object]?.id?.startsWith('plate-'));
    if (!pic) { console.error(`${cardId}: no picture (a thing whose type is a plate)`); process.exit(2); }
    process.stdout.write(storyboardText(draft(L, cardId, pic.id)));
    process.exit(0);
  }
  let bad = 0;
  for (const r of storyboards(L, args.filter((x) => !x.startsWith('--')))) {
    if (r.problems.length) { bad += 1; for (const p of r.problems) console.error(p); continue; }
    const changed = r.writes.filter(([file, text]) => !fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text);
    if (check) { if (changed.length) bad += 1; console.log(`${r.name}: ${changed.length ? `would change ${changed.map(([f]) => path.relative(DESIGN, f)).join(' and ')}` : `its picture's run (${r.keys} keys), start, artwork and ${r.props} props are its storyboard's`}`); continue; }
    for (const [file, text] of changed) fs.writeFileSync(file, text);
    console.log(`${r.name}: ${changed.length ? `wrote ${changed.map(([f]) => path.relative(DESIGN, f)).join(' and ')}` : 'already its storyboard'} (${r.keys} keys, ${r.props} props)`);
  }
  process.exit(bad ? 1 : 0);
}
