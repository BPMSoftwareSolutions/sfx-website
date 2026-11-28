// @ts-check
/**
 * Makes the example stills the film language shows (data/stills.json), keeping each as stills/<sha256>.jpg and recording it in data/made.json.
 *
 *   node designs/ai-evolution-films/scripts/stills.mjs                 make every still whose inputs changed (or that was never made)
 *   node designs/ai-evolution-films/scripts/stills.mjs <id> ...        make these (and the stills they derive from, if they need it)
 *   node designs/ai-evolution-films/scripts/stills.mjs --list          what would be made, making nothing
 *
 * A render runs Blender (data/stills.json render.app, or BLENDER) on scripts/sets.py with a job naming the set, its variant and the camera; a
 * scout runs the repository's video producer (scripts/video/produce.mjs scout) on a production in productions/; a derived still starts from
 * another still's frame. Then FFmpeg scales it, applies its era grade (data/series.json grades: eq and colorbalance) and the scope matte, and
 * writes the JPEG. A still is made again only when its inputs digest changes: its declaration, the set script, its grade, the frame it derives
 * from. Frames and jobs are kept under data/video/ai-evolution-films (ignored by git) so a derived still reuses its source's frame.
 * Needs Blender 4.5 LTS, FFmpeg, and for a scout the producer's Chrome. Progress goes to stderr; each still is recorded as soon as it is made.
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.resolve(DESIGN, '../..');
const WORK = path.join(ROOT, 'data', 'video', 'ai-evolution-films');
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

/** The still's full-size frame (PNG), made if it is not there for these inputs. @param {any} s @returns {string} */
function frameOf(s) {
  if (s.derive) return frameOf(byId.get(s.derive.from));
  const key = inputsOf({ ...s, grade: undefined, matte: undefined, caption: undefined }).slice(0, 16);
  const png = path.join(WORK, `${s.id}-${key}.png`);
  if (fs.existsSync(png)) return png;
  const t0 = Date.now();
  if (s.render) {
    const job = {
      set: s.render.set, variant: s.render.variant, camera: s.render.camera, out: png,
      render: { width: s.render.width ?? stills.size.width, height: s.render.height ?? stills.size.height, samples: stills.render.samples },
    };
    const jobFile = path.join(WORK, `${s.id}-${key}.json`);
    fs.writeFileSync(jobFile, JSON.stringify(job));
    say(`render ${s.id} (${job.render.width}x${job.render.height}, ${stills.render.samples} samples)`);
    execFileSync(blender, ['-b', '--factory-startup', '-P', path.join(DESIGN, 'scripts/sets.py'), '--', jobFile], { stdio: ['ignore', 'ignore', 'inherit'] });
  } else {
    say(`scout ${s.id}`);
    const dir = execFileSync(process.execPath, [path.join(ROOT, 'scripts/video/produce.mjs'), 'scout', path.join(DESIGN, s.scout.production), '--edition', s.scout.edition,
      '--at', String(s.scout.at), '--out', path.join(WORK, 'scouts')], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim().split('\n').pop() ?? '';
    fs.copyFileSync(path.join(dir, `${s.scout.at}s.png`), png);
  }
  if (!fs.existsSync(png)) throw new Error(`${s.id}: no frame was written`);
  say(`  ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  return png;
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

/** Make one still. @param {any} s */
function make(s) {
  const inputs = inputsOf(s), had = made.stills[s.id];
  if (had && had.inputs === inputs && fs.existsSync(path.join(DESIGN, 'stills', `${had.sha256}.jpg`))) return false;
  const t0 = Date.now(), frame = frameOf(s);
  const src = s.derive ? byId.get(s.derive.from) : s;
  const w = src.render?.width ?? stills.size.width, h = src.render?.height ?? stills.size.height;
  const filters = [`scale=${w}:${h}:flags=lanczos`];
  if (s.grade) filters.push(...gradeFilter(grades.get(s.grade)));
  if (s.matte === 'scope') { const bar = Math.round((h - w / 2.39) / 2); filters.push(`drawbox=x=0:y=0:w=iw:h=${bar}:color=black:t=fill`, `drawbox=x=0:y=ih-${bar}:w=iw:h=${bar}:color=black:t=fill`); }
  const tmp = path.join(WORK, `${s.id}.jpg`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', frame, '-vf', filters.join(','), '-q:v', String(stills.size.quality), '-pix_fmt', 'yuvj444p', tmp]);
  const bytes = fs.readFileSync(tmp), digest = sha(bytes);
  fs.mkdirSync(path.join(DESIGN, 'stills'), { recursive: true });
  fs.writeFileSync(path.join(DESIGN, 'stills', `${digest}.jpg`), bytes);
  made.stills[s.id] = { sha256: digest, bytes: bytes.length, width: w, height: h, inputs, seconds: Math.round((Date.now() - t0) / 100) / 10 };
  // keep only what some still is now
  const kept = new Set(Object.values(made.stills).map((/** @type {any} */ m) => `${m.sha256}.jpg`));
  for (const f of fs.readdirSync(path.join(DESIGN, 'stills'))) if (!kept.has(f)) fs.rmSync(path.join(DESIGN, 'stills', f));
  fs.writeFileSync(madePath, JSON.stringify(made, null, 1) + '\n');
  return true;
}

const args = process.argv.slice(2), list = args.includes('--list');
const wanted = args.filter((a) => !a.startsWith('--'));
for (const id of wanted) if (!byId.has(id)) { say(`no still ${id}`); process.exit(2); }
for (const id of Object.keys(made.stills)) if (!byId.has(id)) delete made.stills[id];
// sources first: renders and scouts in declared order, then what derives from them
const order = [...stills.stills.filter((/** @type {any} */ s) => !s.derive), ...stills.stills.filter((/** @type {any} */ s) => s.derive)]
  .filter((/** @type {any} */ s) => !wanted.length || wanted.includes(s.id));
let n = 0;
const t0 = Date.now();
for (const s of order) {
  if (list) { const had = made.stills[s.id]; console.log(`${had && had.inputs === inputsOf(s) ? 'made ' : 'to make'}  ${s.id}`); continue; }
  if (make(s)) { n++; say(`made ${s.id} (${n})`); }
}
if (!list) say(`${n} made in ${Math.round((Date.now() - t0) / 1000)} s`);
