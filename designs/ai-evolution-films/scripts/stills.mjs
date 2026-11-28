// @ts-check
/**
 * Makes the example stills the film language shows (data/stills.json), keeping each as stills/<sha256>.jpg and recording it in data/made.json.
 *
 *   node designs/ai-evolution-films/scripts/stills.mjs                 make every still whose inputs changed (or that was never made)
 *   node designs/ai-evolution-films/scripts/stills.mjs <id> ...        make these (and the frames they derive from, if they need them)
 *   node designs/ai-evolution-films/scripts/stills.mjs --list          what is made and what would be, making nothing
 *   node designs/ai-evolution-films/scripts/stills.mjs --preview [id ...]
 *                                                                      every render (or these) small and fast, on one labelled contact sheet,
 *                                                                      to check framing before the real render; keeps nothing
 *
 * Renders run Blender (data/stills.json render.app, or BLENDER) on scripts/sets.py: the stills that share a set and a variant are one job, so the set
 * is built once and every camera shot from it. A scout runs the repository's video producer (scripts/video/produce.mjs scout) on a production in
 * productions/; a derived still starts from another still's frame. Then FFmpeg scales the frame, applies its era grade (data/series.json grades: eq
 * and colorbalance) and the scope matte, and writes the JPEG. A still is made again only when its inputs digest changes: its declaration, the set
 * script, the render settings, its grade, the frame it derives from. Frames, jobs and previews stay under data/video/ai-evolution-films (ignored by
 * git). Needs Blender 4.5 LTS, FFmpeg, and for a scout the producer's Chrome. Progress goes to stderr; each still is recorded as soon as it is made.
 */
import { createHash } from 'node:crypto';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.resolve(DESIGN, '../..');
const WORK = path.join(ROOT, 'data', 'video', 'ai-evolution-films');
const PREVIEW = { width: 384, height: 216, samples: 6 };
const json = (/** @type {string} */ p) => JSON.parse(fs.readFileSync(path.join(DESIGN, p), 'utf8'));
const sha = (/** @type {string | Buffer} */ b) => createHash('sha256').update(b).digest('hex');
const say = (/** @type {string} */ m) => process.stderr.write(m + '\n');

const stills = json('data/stills.json'), series = json('data/series.json');
const madePath = path.join(DESIGN, 'data/made.json');
const made = fs.existsSync(madePath) ? JSON.parse(fs.readFileSync(madePath, 'utf8')) : { $schema: '../contracts/made.draft.schema.json', stills: {} };
const byId = new Map(stills.stills.map((/** @type {any} */ s) => [s.id, s]));
const grades = new Map(series.grades.map((/** @type {any} */ g) => [g.id, g]));
const setScript = fs.readFileSync(path.join(DESIGN, 'scripts/sets.py'));
const blender = process.env.BLENDER ?? stills.render.app;
fs.mkdirSync(WORK, { recursive: true });

/** The digest of everything a still is made from. @param {any} s @returns {string} */
function inputsOf(s) {
  const parts = [JSON.stringify(s), JSON.stringify(stills.size), s.grade ? JSON.stringify(grades.get(s.grade)) : ''];
  if (s.render) parts.push(sha(setScript), JSON.stringify(stills.render));
  if (s.scout) {
    const prod = JSON.parse(fs.readFileSync(path.join(DESIGN, s.scout.production), 'utf8'));
    parts.push(JSON.stringify(prod), sha(fs.readFileSync(path.join(ROOT, 'designs/scene-layer/data/scenes', prod.scene + '.json'))));
  }
  if (s.derive) parts.push(inputsOf(byId.get(s.derive.from)));
  return sha(parts.join('\n'));
}
/** The still its frame comes from (itself, or what it derives from). @param {any} s @returns {any} */
const source = (s) => (s.derive ? source(byId.get(s.derive.from)) : s);
/** Where a still's full-size frame is kept, by everything but its grade, matte and caption. @param {any} s */
const framePath = (s) => { const f = source(s); return path.join(WORK, `${f.id}-${inputsOf({ ...f, grade: undefined, matte: undefined, caption: undefined }).slice(0, 16)}.png`); };
const sizeOf = (/** @type {any} */ s) => ({ width: source(s).render?.width ?? stills.size.width, height: source(s).render?.height ?? stills.size.height });

/** Run one Blender job: one set, one variant, every shot. @param {any} job @param {string} name */
function blenderJob(job, name) {
  const file = path.join(WORK, `job-${name}.json`);
  fs.writeFileSync(file, JSON.stringify(job));
  return new Promise((resolve, reject) => {
    const t0 = Date.now(), p = spawn(blender, ['-b', '--factory-startup', '-P', path.join(DESIGN, 'scripts/sets.py'), '--', file], { stdio: ['ignore', 'pipe', 'pipe'] });
    let err = '';
    p.stdout.on('data', (d) => { for (const line of String(d).split('\n')) if (line.startsWith('SHOT DONE')) say(`  ${path.basename(line.slice(10))} ${((Date.now() - t0) / 1000).toFixed(0)} s`); });
    p.stderr.on('data', (d) => { err += d; });
    p.on('close', (code) => (code === 0 ? resolve(undefined) : reject(new Error(`Blender exited ${code}: ${err.slice(-2000)}`))));
  });
}

/** Render the frames these render stills need, one Blender job per set and variant. @param {any[]} list @param {{preview?: boolean}} [o] */
async function renderFrames(list, o = {}) {
  /** @type {Map<string, any[]>} */
  const groups = new Map();
  for (const s of list) {
    const k = `${s.render.set}|${JSON.stringify(s.render.variant)}`;
    groups.set(k, [...(groups.get(k) ?? []), s]);
  }
  let n = 0;
  for (const [k, group] of groups) {
    const first = group[0];
    const shots = group.map((s) => {
      const { width, height } = sizeOf(s), small = o.preview ? Math.min(PREVIEW.width / width, PREVIEW.width / height) : 1;
      return { camera: s.render.camera, width: Math.round(width * small), height: Math.round(height * small), out: o.preview ? path.join(WORK, 'preview', `${s.id}.png`) : framePath(s) };
    });
    say(`${o.preview ? 'preview' : 'render'} ${first.render.set} ${JSON.stringify(first.render.variant)}: ${group.map((s) => s.id).join(', ')}`);
    await blenderJob({ set: first.render.set, variant: first.render.variant, render: o.preview ? { samples: PREVIEW.samples, volumeStep: 16 } : stills.render, shots }, `${o.preview ? 'p' : 'r'}${n++}`);
  }
}

/** FFmpeg's filters for a grade. @param {any} g */
function gradeFilter(g) {
  const p = g.params, out = [];
  if (['saturation', 'contrast', 'brightness', 'gamma'].some((k) => p[k] != null))
    out.push(`eq=saturation=${p.saturation ?? 1}:contrast=${p.contrast ?? 1}:brightness=${p.brightness ?? 0}:gamma=${p.gamma ?? 1}`);
  const b = (/** @type {number[] | undefined} */ v, /** @type {string} */ k) => (v ? [`r${k}=${v[0]}`, `g${k}=${v[1]}`, `b${k}=${v[2]}`] : []);
  const cb = [...b(p.shadows, 's'), ...b(p.midtones, 'm'), ...b(p.highlights, 'h')];
  if (cb.length) out.push(`colorbalance=${cb.join(':')}`);
  return out;
}

/** The scout's frame. @param {any} s */
function scoutFrame(s) {
  say(`scout ${s.id}`);
  const dir = execFileSync(process.execPath, [path.join(ROOT, 'scripts/video/produce.mjs'), 'scout', path.join(DESIGN, s.scout.production), '--edition', s.scout.edition,
    '--at', String(s.scout.at), '--out', path.join(WORK, 'scouts')], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim().split('\n').pop() ?? '';
  fs.copyFileSync(path.join(dir, `${s.scout.at}s.png`), framePath(s));
}

/** Keep one still from its frame. @param {any} s @param {number} t0 */
function keep(s, t0) {
  const { width: w, height: h } = sizeOf(s), filters = [`scale=${w}:${h}:flags=lanczos`];
  if (s.grade) filters.push(...gradeFilter(grades.get(s.grade)));
  if (s.matte === 'scope') { const bar = Math.round((h - w / 2.39) / 2); filters.push(`drawbox=x=0:y=0:w=iw:h=${bar}:color=black:t=fill`, `drawbox=x=0:y=ih-${bar}:w=iw:h=${bar}:color=black:t=fill`); }
  const tmp = path.join(WORK, `${s.id}.jpg`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', framePath(s), '-vf', filters.join(','), '-q:v', String(stills.size.quality), '-pix_fmt', 'yuvj444p', tmp]);
  const bytes = fs.readFileSync(tmp), digest = sha(bytes);
  fs.mkdirSync(path.join(DESIGN, 'stills'), { recursive: true });
  fs.writeFileSync(path.join(DESIGN, 'stills', `${digest}.jpg`), bytes);
  made.stills[s.id] = { sha256: digest, bytes: bytes.length, width: w, height: h, inputs: inputsOf(s), seconds: Math.round((Date.now() - t0) / 100) / 10 };
  const kept = new Set(Object.values(made.stills).map((/** @type {any} */ m) => `${m.sha256}.jpg`));
  for (const f of fs.readdirSync(path.join(DESIGN, 'stills'))) if (!kept.has(f)) fs.rmSync(path.join(DESIGN, 'stills', f));
  fs.writeFileSync(madePath, JSON.stringify(made, null, 1) + '\n');
  say(`made ${s.id}`);
}

const args = process.argv.slice(2), flags = new Set(args.filter((a) => a.startsWith('--'))), wanted = args.filter((a) => !a.startsWith('--'));
for (const id of wanted) if (!byId.has(id)) { say(`no still ${id}`); process.exit(2); }
const chosen = stills.stills.filter((/** @type {any} */ s) => !wanted.length || wanted.includes(s.id));
const t0 = Date.now();

if (flags.has('--preview')) {
  const list = chosen.filter((/** @type {any} */ s) => s.render);
  fs.rmSync(path.join(WORK, 'preview'), { recursive: true, force: true });
  fs.mkdirSync(path.join(WORK, 'preview', 'sheet'), { recursive: true });
  await renderFrames(list, { preview: true });
  // tiles in declared order, left to right, top to bottom; their ids beside the sheet (this FFmpeg has no text filter)
  list.forEach((/** @type {any} */ s, /** @type {number} */ i) => execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(WORK, 'preview', `${s.id}.png`), '-vf',
    `scale=${PREVIEW.width}:${PREVIEW.height}:force_original_aspect_ratio=decrease,pad=${PREVIEW.width}:${PREVIEW.height}:(ow-iw)/2:(oh-ih)/2`,
    path.join(WORK, 'preview', 'sheet', `${String(i).padStart(3, '0')}.png`)]));
  const cols = 4, rows = Math.ceil(list.length / cols), sheet = path.join(WORK, 'preview', 'contact-sheet.jpg');
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(WORK, 'preview', 'sheet', '%03d.png'), '-vf', `tile=${cols}x${rows}:padding=4`, '-frames:v', '1', '-q:v', '3', sheet]);
  fs.writeFileSync(path.join(WORK, 'preview', 'contact-sheet.txt'), list.map((/** @type {any} */ s, /** @type {number} */ i) => `${Math.floor(i / cols) + 1}.${(i % cols) + 1} ${s.id}`).join('\n') + '\n');
  console.log(sheet);
  say(`${list.length} previews in ${Math.round((Date.now() - t0) / 1000)} s`);
} else {
  for (const id of Object.keys(made.stills)) if (!byId.has(id)) delete made.stills[id];
  const todo = chosen.filter((/** @type {any} */ s) => { const had = made.stills[s.id]; return !(had && had.inputs === inputsOf(s) && fs.existsSync(path.join(DESIGN, 'stills', `${had.sha256}.jpg`))); });
  if (flags.has('--list')) {
    for (const s of chosen) console.log(`${todo.includes(s) ? 'to make' : 'made   '}  ${s.id}`);
  } else {
    // frames first (renders grouped by set and variant, then scouts), then every still kept from its frame
    const frames = [...new Map(todo.map((/** @type {any} */ s) => [source(s).id, source(s)])).values()].filter((s) => !fs.existsSync(framePath(s)));
    const renders = frames.filter((s) => s.render);
    // keep the stills whose frames exist already, so the page fills in as it goes
    const ready = () => { for (const s of todo) if (!made.stills[s.id]?.inputs || made.stills[s.id].inputs !== inputsOf(s)) if (fs.existsSync(framePath(s))) keep(s, t0); };
    ready();
    /** @type {Map<string, any[]>} */
    const groups = new Map();
    for (const s of renders) { const k = `${s.render.set}|${JSON.stringify(s.render.variant)}`; groups.set(k, [...(groups.get(k) ?? []), s]); }
    for (const group of groups.values()) { await renderFrames(group); ready(); }
    for (const s of frames.filter((x) => x.scout)) { scoutFrame(s); ready(); }
    say(`${todo.length} made in ${Math.round((Date.now() - t0) / 1000)} s`);
  }
}
