// The every-render facts of the 3D estate engineering design, computed with no browser (docs/testing.md rule 9).
//
//   node designs/3d-estate-engineering/scripts/check.mjs
//
// Loads data/screen-facts.json and runs one check for every every-render fact whose check is "check.mjs". It fails when a
// fact has no check or a check has no fact. Prints ok/FAIL lines; exits 1 on a failure.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { approvalState, design, makeAjv, pageScripts, readJson, root } from './approval.mjs';
import { rigFindings } from './rig-checks.mjs';

const read = (file) => (existsSync(join(design, file)) ? readFileSync(join(design, file), 'utf8') : '');
const dir = (d) => (existsSync(join(design, d)) ? readdirSync(join(design, d)) : []);
const done = (bad, ok) => ({ bad, ok });
const state = approvalState(makeAjv());
const trial = existsSync(join(design, 'data/trial.json')) ? readJson(join(design, 'data/trial.json')) : null;
const trialPages = trial ? [...trial.pages, trial.sheet] : [];
const pageFiles = () => dir('screens').filter((f) => f.endsWith('.html'));
const stripC = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '');
const catalogNow = readJson(join(design, 'data/catalog.json'));
const kindsNow = Object.assign({}, ...catalogNow.families.map((f) => readJson(join(design, 'data/kinds', `${f}.json`)).kinds));
const rigs = rigFindings(kindsNow, catalogNow.triggers);
const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

const checks = {
  'approval-current': () => (state.approved || !state.exists ? done([], state.text) : done([state.text], '')),
  'styles-use-tokens': () => {
    const css = stripC(read('scripts/estate.css'));
    const bad = [];
    if (!css) return done(['scripts/estate.css does not exist yet'], '');
    if (/#[0-9a-fA-F]{3,8}\b/.test(css)) bad.push('a hex color');
    if (/\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(\s*[\d.]/i.test(css)) bad.push('a color function with a literal value');
    for (const m of css.matchAll(/(?:^|[;{\s])(?:color|background(?:-color)?|border(?:-[a-z]+)*|outline(?:-color)?|fill|stroke|box-shadow|text-shadow)\s*:\s*([^;}]+)/g)) {
      if (/\b(?:white|black|red|green|blue|gray|grey|yellow|orange|purple|pink|cyan|magenta|silver|navy|teal)\b/i.test(m[1])) bad.push(`a named color in "${m[1].trim()}"`);
    }
    if (/letter-spacing/.test(css)) bad.push('letter-spacing');
    for (const m of css.matchAll(/transition\s*:\s*([^;}]+)/g)) {
      if (m[1].trim() !== 'none' && !m[1].split(',').every((part) => /var\(--ease\)/.test(part))) bad.push(`a transition without var(--ease): ${m[1].trim()}`);
    }
    // The type scale is the sizes the Workbench's own stylesheets already use.
    const scale = new Set();
    for (const f of readdirSync(join(root, 'public/css')).filter((n) => /^workbench.*\.css$/.test(n))) {
      for (const m of readFileSync(join(root, 'public/css', f), 'utf8').matchAll(/font-size:\s*([\d.]+)px/g)) scale.add(m[1]);
    }
    for (const m of css.matchAll(/font-size:\s*([\d.]+)px/g)) if (!scale.has(m[1])) bad.push(`font-size ${m[1]}px is not in the Workbench's type scale`);
    for (const m of css.matchAll(/font(?:-size)?\s*:\s*[^;}]*?(?<![\w-])([\d.]+)px/g)) if (!scale.has(m[1]) && !/^font-size/.test(m[0].trim())) bad.push(`font size ${m[1]}px is not in the Workbench's type scale`);
    // Every custom property it reads is a design token, one of the Workbench's own, or one this layer or the spatial layer defines.
    const tokens = new Set(readJson(join(root, 'designs/tokens.json')).tokens.map((t) => `--${t.name}`));
    const sp = (f) => { const p = join(root, 'designs/sidefx-learning-studio-spatial-v05', f); return existsSync(p) ? readFileSync(p, 'utf8') : ''; };
    const own = read('scripts/estate.css') + read('scripts/estate.js') + read('scripts/estate-renderer.js') + sp('scripts/spatial.css') + sp('screens/spatial-theme.css') + sp('scripts/spatial-renderer.js');
    const workbench = ['site.css', 'workbench.css'].map((n) => readFileSync(join(root, 'public/css', n), 'utf8')).join('\n');
    for (const name of new Set([...css.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]))) {
      if (!tokens.has(name) && !new RegExp(`${name}\\s*[:']`).test(own) && !new RegExp(`${name}\\s*:`).test(workbench)) bad.push(`var(${name}) is no token and no defined property`);
    }
    return done(bad, `no color literal, no letter-spacing, ${scale.size} type sizes, transitions ease with var(--ease)`);
  },
  'scripts-no-color': () => {
    const bad = [];
    for (const file of ['scripts/estate.js', 'scripts/estate-renderer.js']) {
      if (!read(file)) { bad.push(`${file} does not exist yet`); continue; }
      const code = read(file).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
      if (/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/.test(code)) bad.push(`${file} has a hex color`);
      if (/\b(?:rgba?|hsla?)\(\s*[\d.]/i.test(code)) bad.push(`${file} has a color function with a literal value`);
    }
    return done(bad, 'estate.js and estate-renderer.js carry no color literal');
  },
  'words-declared': () => {
    const js = read('scripts/estate.js');
    if (!js) return done(['scripts/estate.js does not exist yet'], '');
    const used = new Set([...js.matchAll(/\bT\(\s*(['"])([\w.-]+)\1/g)].map((m) => m[2]));
    const catalog = readJson(join(design, 'data/catalog.json'));
    const screens = dir('data/screens').filter((f) => f.endsWith('.json')).map((f) => readJson(join(design, 'data/screens', f)));
    const bad = [];
    for (const key of used) if (!(key in catalog.words) && !screens.every((s) => key in s.words)) bad.push(`T('${key}') is in neither catalog.words nor the words of every screen`);
    const declared = new Set([...Object.keys(catalog.words), ...screens.flatMap((s) => Object.keys(s.words))]);
    const unused = [...declared].filter((k) => !used.has(k));
    return done(bad, `${used.size} keys read, all declared${unused.length ? `; note: ${unused.length} declared and not read by T() (${unused.slice(0, 8).join(', ')}${unused.length > 8 ? ', ...' : ''})` : ''}`);
  },
  'shell-kept': () => {
    const bad = [];
    const pages = pageFiles();
    if (!pages.length) bad.push('screens/ holds no page');
    for (const f of pages) {
      const h = read(`screens/${f}`), page = f.replace(/\.html$/, '');
      for (const [what, re] of [['the Workbench body class', /<body[^>]*class="[^"]*\bwb-body\b/], ['the skip link', /class="[^"]*skip[^"]*"/], ['site.css', /site\.css/], ['workbench.css', /workbench\.css/], ['wb-app', /\bwb-app\b/], ['wb-rail', /\bwb-rail\b/], ['the ee-root', /class="[^"]*\bee-root\b/]]) if (!re.test(h)) bad.push(`${f} lacks ${what}`);
      let at = -1;
      for (const src of pageScripts(page)) {
        const i = h.indexOf(`<script src="${src}"`);
        if (i < 0) bad.push(`${f} does not load ${src}`); else if (i < at) bad.push(`${f} loads ${src} out of order`); else at = i;
      }
    }
    return done(bad, `${pages.length} page(s) keep the app's shell and load the five scripts in order`);
  },
  'kinds-move': () => done(rigs.moves, `${count(Object.keys(kindsNow).length, 'kind')} move when triggered (${[...new Set(Object.values(catalogNow.triggers))].join(', ')})`),
  'rigs-attached': () => done(rigs.attached, `${count(Object.values(kindsNow).reduce((n, k) => n + (k.object.rig ? k.object.rig.joints.length : 0), 0), 'joint')} attached where their parts meet`),
  'trial-only': () => {
    if (state.approved) return done([], 'approved: every screen may be drawn');
    const allowed = new Set(trialPages.flatMap((p) => [p, `estate-data-${p.replace(/\.html$/, '')}.js`]));
    const bad = dir('screens').filter((f) => !allowed.has(f)).map((f) => `screens/${f} is not a trial page or its data`);
    return done(bad, `screens/ holds only the ${trialPages.length} trial pages and their data`);
  },
};

const factsFile = join(design, 'data/screen-facts.json');
if (!existsSync(factsFile)) { console.error('FAIL data/screen-facts.json does not exist yet'); process.exit(1); }
const wanted = readJson(factsFile).facts.filter((f) => f.scope === 'every-render' && f.check === 'check.mjs').map((f) => f.id);
let failed = false;
const say = (ok, id, text) => { if (!ok) failed = true; console.log(`${ok ? 'ok  ' : 'FAIL'} ${id}: ${text}`); };
for (const id of wanted) if (!checks[id]) say(false, id, 'a fact with no check');
for (const id of Object.keys(checks)) if (!wanted.includes(id)) say(false, id, 'a check with no fact');
for (const id of wanted) {
  if (!checks[id]) continue;
  const r = checks[id]();
  say(!r.bad.length, id, r.bad.length ? r.bad.join('; ') : r.ok);
}
process.exit(failed ? 1 : 0);
