// @ts-check
/**
 * Everything the coding agent design holds, checked in seconds with no browser. Prints one line per check and exits 1 on any finding.
 *
 *   node designs/coding-agent/scripts/check.mjs            hold everything
 *   node designs/coding-agent/scripts/check.mjs --write    pin the rendered observations again (data/observed.json), after the owner has seen the change
 *
 * What it holds:
 *   - the draft contracts compile, each under its own $id (the languages' against the app's own profile contract,
 *     contracts/policy/learning-source.schema.json), and every data file holds the contract its $schema names;
 *   - every language code is drawn in compiles in the app's one editor renderer (src/lib/source-syntax.js): the app's own are the app's,
 *     the drafted ones aren't yet, no two read the same extension, and each attached file is read in its own, its colours rejoining to its text;
 *   - every glyph the data or the code names is one of the app's sprite (src/views/workbench/icons.js);
 *   - every reference resolves: each line's source pointer names a value its source holds, a group's members are a list, a beat a dividend
 *     line names is a beat of circuit maintenance's agent scene, each reply's after, as, attach and approval name what its conversation holds,
 *     occurrence IDs are unique within a reply, the story's scenes, screens and acceptance name beats the scenes hold, each need's beats are
 *     the scenes', and each need it shares is one circuit maintenance records;
 *   - the pickup subject holds what the conversations say of it: every revision works out on every example, revision 1 fails only the exact
 *     fit, revision 2 passes every example, and revision 3 changes only the exact fit and passes every example under the shelf rule;
 *   - every scene plays: each beat replayed from the start (js/scene.js, the code the player runs), each click, key and field held to the
 *     screen the state before it draws, every screen's view holding contracts/view.draft.schema.json, its occurrences drawn once each;
 *   - nothing opens by itself: across every beat of every scene, the open lines grow only where the person opens one;
 *   - viewing never touches the work: each scene played with every detail closed ends with the same conversation, word for word, as played
 *     with them open, and still tells what its scene says it tells (the request, the progress, the difficulty, the correction, the result);
 *   - a destination opened and closed gives the conversation back as it was: what was open, the anchor and the draft;
 *   - the dividend replay leaves out nothing of circuit maintenance's session: every reply plays to its end in the dividend scene, and every
 *     passage, question, provider, try, member, change, approval word and run the session keeps is named by a line;
 *   - the runs come out as the conversations say: the pickup run on Python is AVAILABLE, and after the shelf correction the run is SHORT;
 *   - each attached code file's program holds what its conversation says of it: its blueprint holds circuit maintenance's specification
 *     contract and lays out with nothing found, each call's capabilities are in the catalogue and the bound one is its step's provider, each
 *     construct's words are on its lines, its part is a part of the drawn circuit and its pointer a node of the last SEJ, what the code
 *     returned was observed of the file as it is now (scripts/code-run.mjs), the example a difficulty names differs at its revision and every
 *     example is the same at the last, and the run the conversation plays is admitted, ends in success and is the same as the code;
 *   - code becomes circuits by one set of kinds for every language: transform.json's kinds are the program contract's, and each construct's
 *     part is one its kind becomes; every profile's rule compiles as js/reading.js compiles it, a rounding rule names a shape, and a learned
 *     rule's example differs before the revision that taught it and agrees at it; each repository's build holds its stack, each test an example names is the repository's, each reading finds exactly the ways in its programs enter, at the
 *     profile revisions it names, with the pins it names, each construct a rounding rule reads is that rule's shape in its SEJ, what the
 *     model read at one revision a rule reads at the next, and at the last revision nothing is left to the model;
 *   - each codebase whose functions capabilities stand in for: each program's function is one the reading says becomes a capability,
 *     js/replace.js replaces it once by a call of its capability, and the codebase's own tests ran on its files as they are, at the
 *     revisions and digests pinned now, every one passing on its code and with the capabilities standing in;
 *   - every component of every circuit drawn (each program at each revision) is a button that reveals, in colour, the SEJ that made it (a step's
 *     expression, a composed request, what selects an outcome, what maps the result) worked out on the program's example, or says it holds
 *     none; the answers shown are the ones the runs kept;
 *   - every block of code and every JSON value a line opens onto, three levels down, is drawn in colour in a language D.languages declares;
 *   - every screen's rendered observations are the ones pinned in data/observed.json.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import { DESIGN, ROOT, bundle } from './bundle.mjs';
import { holdIntegration, integrationHolds } from '../../../docs/integration/scripts/coverage.mjs';
import { glyphCheck } from '../../circuit-maintenance/scripts/glyph-check.mjs';

const write = process.argv.includes('--write');
const { iconNames } = await import(pathToFileURL(path.join(ROOT, 'src/views/workbench/icons.js')).href);
const { beatsOf, act, opens, leftOut, replay } = await import(pathToFileURL(path.join(DESIGN, 'js/scene.js')).href);
const { initial, view, viewOf, observe, threadOf, transcriptOf } = await import(pathToFileURL(path.join(DESIGN, 'js/app.js')).href);
const { sourceAt, pointer: pointerAt, revOf, examplesOf, outcomeOf, nodeOf, keysOf } = await import(pathToFileURL(path.join(DESIGN, 'js/inspect.js')).href);
const { entriesOf, conversationOf } = await import(pathToFileURL(path.join(DESIGN, 'js/stream.js')).href);
const { languageOf } = await import(pathToFileURL(path.join(DESIGN, 'js/syntax.js')).href);
const { compileGrammar } = await import(pathToFileURL(path.join(ROOT, 'src/lib/source-syntax.js')).href);

let failed = 0;
/** @param {string} what @param {string[]} findings */
function report(what, findings) {
  if (findings.length) { failed += 1; console.log(`✗ ${what}`); for (const f of findings.slice(0, 20)) console.log(`    ${f}`); if (findings.length > 20) console.log(`    … and ${findings.length - 20} more`); }
  else console.log(`✓ ${what}`);
}
const rel = (/** @type {string} */ p) => path.relative(ROOT, p).replace(/\\/g, '/');
/** @param {() => void} f @param {string[]} found @param {string} at */
const tryTo = (f, found, at) => { try { f(); } catch (e) { found.push(`${at}: ${/** @type {Error} */ (e).message}`); } };

// ------------------------------------------------------------------ contracts
const ajv = new Ajv2020({ allErrors: true, strict: false });
// The app's own language profile contract, which the drafted profiles are held to (contracts/languages.draft.schema.json names it by $id).
ajv.addSchema(JSON.parse(fs.readFileSync(path.join(ROOT, 'contracts/policy/learning-source.schema.json'), 'utf8')));
// Circuit maintenance's SEJ source and edit contracts, which a scene's world and its beats' edits are held to (contracts/scene.draft.schema.json names them by $id), and its panels contract, which look.json's panels are held to.
for (const c of ['feature-spec', 'sej-source', 'sej-edit', 'panels', 'glyphs', 'glyph-forms']) ajv.addSchema(JSON.parse(fs.readFileSync(path.join(ROOT, `designs/circuit-maintenance/contracts/${c}.draft.schema.json`), 'utf8')));
const CONTRACTS = path.join(DESIGN, 'contracts');
/** @type {Map<string, any>} */
const validators = new Map();
{
  const found = [];
  for (const f of fs.readdirSync(CONTRACTS).filter((x) => x.endsWith('.draft.schema.json'))) {
    const s = JSON.parse(fs.readFileSync(path.join(CONTRACTS, f), 'utf8'));
    const n = f.replace('.draft.schema.json', '');
    if (s.$id !== `https://www.sidefx.io/designs/coding-agent/${n}.draft.json`) found.push(`${f}: $id is ${s.$id}`);
    try { validators.set(n, ajv.compile(s)); } catch (e) { found.push(`${f}: ${/** @type {Error} */ (e).message}`); }
  }
  report(`the ${validators.size} draft contracts compile under their own $id`, found);
}
{
  const found = [];
  const files = ['data', 'data/conversations', 'data/subjects', 'data/scenes', 'data/identity', 'data/programs', 'data/profiles', 'data/repos'].flatMap((d) => fs.readdirSync(path.join(DESIGN, d)).filter((f) => f.endsWith('.json')).map((f) => path.join(DESIGN, d, f)));
  for (const file of files) {
    const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!doc.$schema) { found.push(`${rel(file)}: names no $schema`); continue; }
    const n = path.basename(doc.$schema).replace('.draft.schema.json', '');
    // Its own contracts, or circuit maintenance's glyph contracts, which data/glyphs.json names.
    const shared = path.resolve(path.dirname(file), doc.$schema) === path.join(ROOT, `designs/circuit-maintenance/contracts/${n}.draft.schema.json`) && ['glyphs', 'glyph-forms'].includes(n);
    const v = shared ? ajv.getSchema(`https://www.sidefx.io/designs/circuit-maintenance/${n}.draft.json`) : validators.get(n);
    if (!v || (!shared && path.resolve(path.dirname(file), doc.$schema) !== path.join(CONTRACTS, `${n}.draft.schema.json`))) { found.push(`${rel(file)}: its $schema ${doc.$schema} is not a contract here`); continue; }
    if (!v(doc)) for (const e of v.errors ?? []) found.push(`${rel(file)}${e.instancePath}: ${e.message}`);
  }
  report(`every one of the ${files.length} data files holds its contract`, found);
}

const D = bundle();
const C = D.conversations;

// ------------------------------------------------------------------ glyphs
{
  const names = new Set(iconNames), found = [];
  /** @param {any} v @param {string} at */
  const walk = (v, at) => { if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${at}/${i}`)); else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (k === 'glyph' && typeof x === 'string' && !names.has(x)) found.push(`${at}/glyph: ${x}`); walk(x, `${at}/${k}`); } };
  walk(D.surface, 'surface'); walk(D.story, 'story'); walk(D.subjects, 'subjects'); walk(D.transform, 'transform');
  for (const g of Object.values(D.surface.player.glyphs)) if (!names.has(g)) found.push(`surface/player/glyphs: ${g}`);
  // The code names roles of data/glyphs.json, never glyphs (circuit maintenance's glyph guard).
  found.push(...await glyphCheck(DESIGN));
  report('every glyph is one of the app\'s sprite, and the code names a role of data/glyphs.json, never a glyph', found);
}

// ------------------------------------------------------------------ references
{
  const found = [];
  const beats = new Set(D.sources.dividendScene.beats);
  /** @param {string} ref @param {string} at */
  const resolves = (ref, at) => { try { const v = sourceAt(D, ref); if (v === undefined) found.push(`${at}: ${ref} names nothing`); return v; } catch (e) { found.push(`${at}: ${ref}: ${/** @type {Error} */ (e).message}`); return undefined; } };
  /** @param {any} o @param {string} at */
  const objectRefs = (o, at) => {
    if (!o) return;
    if (o.from) resolves(o.from, at);
    for (const c of o.cites ?? []) resolves(c.from, `${at}/cites`);
    for (const e of o.evidence ?? []) resolves(e.from, `${at}/evidence`);
    for (const f of o.findings ?? []) for (const e of f.evidence ?? []) resolves(e, `${at}/findings`);
    for (const n of o.needs ?? []) if (!D.needs.needs.some((/** @type {any} */ x) => x.id === n) && !(n in D.needs.shared)) found.push(`${at}: needs ${n}, which no need names`);
    if (o.kind === 'claim') for (const f of o.findings ?? []) if (!sourceAt(D, 'blocker#/runs').some((/** @type {any} */ r) => r.key === f.run)) found.push(`${at}: finding names run ${f.run}, which the story doesn't keep`);
  };
  for (const [cid, conv] of Object.entries(C)) {
    if (conv.id !== cid) found.push(`conversations/${cid}: its id is ${conv.id}`);
    if (conv.subject && !D.subjects[conv.subject]) found.push(`${cid}: subject ${conv.subject} isn't kept`);
    if (conv.program && !D.programs[conv.program]) found.push(`${cid}: program ${conv.program} isn't kept`);
    for (const f of conv.files ?? []) {
      if (f.repo ? !D.repos?.[f.repo] : !D.sources[f.from]) found.push(`${cid}/files/${f.id}: no ${f.repo ? `repository ${f.repo}` : `source ${f.from}`}`);
    }
    if (conv.repo && !D.repos?.[conv.repo]) found.push(`${cid}: no repository ${conv.repo}`);
    for (const x of conv.elsewhere ?? []) resolves(x.from, `${cid}/elsewhere`);
    const ids = new Set(conv.replies.map((/** @type {any} */ r) => r.id));
    for (const r of conv.replies) {
      const at = `${cid}#${r.id}`;
      if (typeof r.example === 'object') resolves(r.example.from, `${at}/example`);
      for (const a of [...(r.after ?? []), ...(r.as ? [r.as] : [])]) if (!ids.has(a)) found.push(`${at}: names reply ${a}, which ${cid} doesn't hold`);
      if (r.attach && !(conv.files ?? []).some((/** @type {any} */ f) => f.id === r.attach)) found.push(`${at}: attaches ${r.attach}, which ${cid} doesn't offer`);
      if (r.beat && !beats.has(r.beat)) found.push(`${at}: beat ${r.beat} isn't one of circuit maintenance's agent scene`);
      for (const list of [r.entries ?? [], ...(r.steer ?? []).map((/** @type {any} */ b) => b.entries)]) {
        const seen = new Set();
        for (const e of list) {
          const eat = `${at}/${e.id}`;
          if (seen.has(e.id)) found.push(`${eat}: a second occurrence of this id`);
          seen.add(e.id);
          if (e.from) { const v = resolves(e.from, eat); if (v !== undefined && typeof v !== 'string') found.push(`${eat}: ${e.from} isn't words`); }
          if (e.members) { const v = resolves(e.members.from, `${eat}/members`); if (v !== undefined && !Array.isArray(v)) found.push(`${eat}: ${e.members.from} isn't a list`); }
          objectRefs(e.object, `${eat}/object`); objectRefs(e.of, `${eat}/of`);
          if (e.beat && !beats.has(e.beat)) found.push(`${eat}: beat ${e.beat} isn't one of circuit maintenance's agent scene`);
          if (e.resolves && !list.some((/** @type {any} */ x) => x.id === e.resolves && x.kind === 'pending')) found.push(`${eat}: resolves ${e.resolves}, which isn't a pending occurrence of this reply`);
          if (e.approve && !ids.has(e.approve.send.reply)) found.push(`${eat}: approves into ${e.approve.send.reply}, which ${cid} doesn't hold`);
        }
      }
    }
  }
  const T = D.story;
  for (const id of T.scenes) if (!D.scenes[id]) found.push(`story: scene ${id} isn't kept`);
  for (const id of Object.keys(D.scenes)) if (!T.scenes.includes(id)) found.push(`story: scene ${id} isn't listed`);
  /** @param {string} s @param {string} b @param {string} at */
  const beat = (s, b, at) => { if (!D.scenes[s] || !beatsOf(D.scenes[s]).some((/** @type {any} */ x) => x.id === b)) found.push(`${at}: ${s}#${b} is no beat of the scenes`); };
  for (const x of T.screens) beat(x.scene, x.after, 'story/screens');
  T.acceptance.forEach((/** @type {any} */ a, /** @type {number} */ i) => { if (a.n !== i + 1) found.push(`story/acceptance/${i}: numbered ${a.n}`); for (const [s, b] of a.beats) beat(s, b, `story/acceptance/${a.n}`); });
  for (const r of T.requests ?? []) r.acceptance.forEach((/** @type {any} */ a, /** @type {number} */ i) => { if (a.n !== i + 1) found.push(`story/requests/${r.id}/${i}: numbered ${a.n}`); for (const [s, b] of a.beats) beat(s, b, `story/requests/${r.id}/${a.n}`); });
  for (const c of [...T.conversations, T.fallback]) if (!C[c]) found.push(`story: conversation ${c} isn't kept`);
  if (C[T.fallback] && C[T.fallback].replies[0].when.length) found.push(`story: the fallback's first reply has patterns`);
  for (const x of T.examples) { const [c, r] = x.reply.split('#'); const y = C[c]?.replies.find((/** @type {any} */ z) => z.id === r); if (!y?.example) found.push(`story/examples: ${x.reply} offers no example`); }
  for (const s of Object.values(D.scenes)) { const ids = beatsOf(s).map((/** @type {any} */ b) => b.id); for (const d of ids.filter((/** @type {string} */ x, /** @type {number} */ i) => ids.indexOf(x) !== i)) found.push(`scenes/${s.id}: a second beat ${d}`); }
  for (const n of D.needs.needs) {
    for (const s of n.seen ?? []) { const [a, b] = s.split('#'); beat(a, b, `needs/${n.id}`); }
    if (n.shares && !(n.shares in D.needs.shared)) found.push(`needs/${n.id}: shares ${n.shares}, which isn't listed as shared`);
    if (n.today && !fs.existsSync(path.join(ROOT, n.today))) found.push(`needs/${n.id}: today names ${n.today}, which isn't in the repository`);
  }
  for (const [id, n] of Object.entries(D.needs.shared)) if (!n) found.push(`needs/shared: ${id} is no need circuit maintenance records`);
  report('every reference resolves', found);
}

// ------------------------------------------------------------------ the pickup subject
{
  const found = [];
  const s = D.subjects['assess-pickup-availability'];
  for (const r of s.revisions) for (const ex of s.examples) { const o = outcomeOf(s, r.n, ex); if (!s.outcomes.some((/** @type {any} */ x) => x.id === o)) found.push(`r${r.n} on ${ex.id}: ${o}`); }
  const fails = (/** @type {number} */ n) => examplesOf(s, n).filter((r) => !r.ok).map((r) => r.ex.id);
  if (fails(1).join() !== 'exact-fit') found.push(`revision 1 fails ${fails(1).join(', ') || 'nothing'}, not the exact fit alone`);
  if (fails(2).length) found.push(`revision 2 fails ${fails(2).join(', ')}`);
  if (fails(3).length) found.push(`revision 3 fails ${fails(3).join(', ')} under the shelf rule`);
  const changed = s.examples.filter((/** @type {any} */ ex) => outcomeOf(s, 2, ex) !== outcomeOf(s, 3, ex)).map((/** @type {any} */ ex) => ex.id);
  if (changed.join() !== 'exact-fit') found.push(`revision 3 changes ${changed.join(', ') || 'nothing'}, not the exact fit alone`);
  report('the pickup subject holds what the conversations say of it', found);
}

/**
 * Whether a screen draws a value that leaked into its words: undefined, NaN or an object as text. Code drawn as code (a ca-code block) is the
 * code's own text, which may name NaN or undefined, and JSON never carries either, so only what is drawn outside the code is read.
 * @param {string} html
 */
const leaks = (html) => /undefined|NaN|\[object /.test(html.replace(/<pre class="ca-code[^"]*"[^>]*>[\s\S]*?<\/pre>/g, '').replace(/<[^>]*>/g, ''));

// ------------------------------------------------------------------ the scenes
const viewOk = validators.get('view');
/** @type {Record<string, { open: any, closed: any }>} */
const ends = {};
/** @type {any[]} */
const pins = [];
{
  const found = [], auto = [], kept = [];
  for (const [id, scene] of Object.entries(D.scenes)) {
    let S = initial(D, scene.start);
    let before = null;
    try {
      for (const b of beatsOf(scene)) {
        for (const a of b.do) {
          const h = view(S, D);
          const was = threadOf(S);
          if (a.click === 'act:back') before = before ?? null;
          if (typeof a.click === 'string' && a.click.startsWith('go:')) before = { open: [...was.open], anchor: was.anchor, draft: was.draft };
          S = act(S, a, D, h);
          const now = threadOf(S);
          if (now.id === was.id && !opens(a)) for (const k of now.open) if (!was.open.includes(k)) auto.push(`${id}#${b.id}: ${k} opened by ${JSON.stringify(a)}`);
          if (a.click === 'act:back' && before) {
            const back = { open: [...now.open], anchor: now.anchor, draft: now.draft };
            if (JSON.stringify(back) !== JSON.stringify(before)) kept.push(`${id}#${b.id}: came back to ${JSON.stringify(back)}, left ${JSON.stringify(before)}`);
            before = null;
          }
        }
        const html = view(S, D), V = viewOf(S, D);
        if (leaks(html)) found.push(`${id}#${b.id}: the screen draws undefined, NaN or [object`);
        if (!html.includes('data-t="top:agent"')) found.push(`${id}#${b.id}: the top bar offers no agent`);
        if (!viewOk(V)) for (const e of viewOk.errors ?? []) found.push(`${id}#${b.id}: view${e.instancePath} ${e.message}`);
        const drawn = [...html.matchAll(/ data-entry="([^"]+)"/g)].map((m) => m[1]);
        for (const d of drawn.filter((x, i) => drawn.indexOf(x) !== i)) found.push(`${id}#${b.id}: ${d} drawn twice`);
        pins.push({ scene: id, after: b.id, closed: false, facts: observe(html) });
      }
    } catch (e) { found.push(`${id}: ${/** @type {Error} */ (e).message}`); continue; }
    let closed = null;
    try { closed = replay(D, scene, undefined, { closed: true }); } catch (e) { found.push(`${id} with details closed: ${/** @type {Error} */ (e).message}`); }
    ends[id] = { open: S, closed };
    if (closed) pins.push({ scene: id, after: beatsOf(scene).at(-1).id, closed: true, facts: observe(view(closed, D)) });
  }
  report(`every one of the ${Object.keys(D.scenes).length} scenes plays, every screen holding the view contract`, found);
  report('nothing opens by itself: the open lines grow only where the person opens one', auto);
  report('a destination opened and closed gives back what was open, the anchor and the draft', kept);
}

// ------------------------------------------------------------------ details closed
{
  const found = [], tells = [];
  /** @param {any} S */
  const told = (S) => {
    const got = new Set();
    for (const th of S.threads) {
      const kinds = th.turns.flatMap((/** @type {any} */ t) => entriesOf(t, D).filter((e) => e.at <= t.cursor).map((e) => e.kind));
      if (th.turns.length) got.add('request');
      if (kinds.includes('did') || kinds.includes('group')) got.add('progress');
      if (kinds.includes('difficulty')) got.add('difficulty');
      if (kinds.includes('ack')) got.add('correction');
      if (kinds.includes('done') || th.turns.some((/** @type {any} */ t) => t.state === 'done' && kinds.includes('say'))) got.add('result');
    }
    return got;
  };
  for (const [id, e] of Object.entries(ends)) {
    if (!e.closed) continue;
    const all = (/** @type {any} */ S) => S.threads.map((/** @type {any} */ th) => transcriptOf({ ...S, at: th.id }, D)).join('\n\n');
    if (all(e.open) !== all(e.closed)) found.push(`${id}: the conversation differs when its details stay closed`);
    const got = told(e.closed);
    for (const t of D.scenes[id].tells ?? []) if (!got.has(t)) tells.push(`${id}: with details closed it doesn't tell the ${t}`);
  }
  report('viewing never touches the work: each scene ends with the same conversation with its details closed', found);
  report('with every detail closed, each scene still tells what it says it tells', tells);
}

// ------------------------------------------------------------------ the dividend replay
{
  const found = [];
  const e = ends.dividend?.open;
  const conv = C.dividend;
  if (e) {
    const th = threadOf(e);
    const played = new Set(th.turns.map((/** @type {any} */ t) => t.reply));
    for (const r of conv.replies) if (!r.as && !played.has(`dividend#${r.id}`)) found.push(`the dividend scene never plays ${r.id}`);
    for (const t of th.turns) if (t.cursor < Math.max(...entriesOf(t, D).map((x) => x.at))) found.push(`${t.reply} isn't played to its end`);
  }
  const refs = new Set();
  /** @param {any} v */
  const collect = (v) => { if (Array.isArray(v)) v.forEach(collect); else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (typeof x === 'string' && /^dividend#/.test(x) && (k === 'from')) refs.add(x.slice('dividend#'.length)); collect(x); } };
  collect(conv);
  const s = D.sources.dividend.doc;
  const parts = [
    '/request', '/search', '/description',
    ...Object.keys(s.says).map((k) => `/says/${k}`),
    '/reading/takes', '/reading/questions', '/binding', '/drafts/0/specification',
    ...s.runs.map((/** @type {any} */ _, /** @type {number} */ i) => `/runs/${i}`),
    ...s.requests.flatMap((/** @type {any} */ _, /** @type {number} */ i) => [`/requests/${i}`, `/requests/${i}/asks`, `/requests/${i}/thoughts`, `/requests/${i}/says`]),
    ...s.build.expressions.flatMap((/** @type {any} */ x, /** @type {number} */ i) => x.tries.flatMap((/** @type {any} */ t, /** @type {number} */ j) => [`/build/expressions/${i}/tries/${j}`, ...(t.finds ? [`/build/expressions/${i}/tries/${j}/finds`] : [])])),
    ...s.build.source.flatMap((/** @type {any} */ x, /** @type {number} */ i) => [`/build/source/${i}`, ...(x.finds ? [`/build/source/${i}/finds`] : [])]),
    '/build/objective',
  ];
  const elsewhere = new Set((conv.elsewhere ?? []).map((/** @type {any} */ x) => x.from.slice('dividend#'.length)));
  const covered = (/** @type {string} */ p) => refs.has(p) || elsewhere.has(p) || [...refs].some((r) => p.startsWith(`${r}/`));
  for (const p of parts) if (p !== '/description' && !covered(p)) found.push(`dividend#${p} is named by no line`);
  if (!conv.files?.some((/** @type {any} */ f) => D.sources[f.from]?.path === s.description.from || D.sources[f.from]?.path.endsWith(path.basename(String(s.description.file ?? s.description.from ?? ''))))) found.push('the description the session reads is not the file the conversation attaches');
  report('the dividend replay leaves out nothing of circuit maintenance\'s session', found);
}

// ------------------------------------------------------------------ runs
{
  const found = [];
  /** @param {any} S @param {string} want @param {string} at */
  const lastRun = (S, want, at) => {
    if (!S) return found.push(`${at}: the scene didn't play`);
    const th = S.threads.find((/** @type {any} */ x) => x.turns.some((/** @type {any} */ t) => String(t.reply).endsWith('#run')));
    const t = th?.turns.filter((/** @type {any} */ x) => String(x.reply).endsWith('#run')).at(-1);
    if (!t) return found.push(`${at}: nothing was run`);
    const e = entriesOf(t, D).find((x) => x.object?.kind === 'run');
    const conv = conversationOf(t, D), sub = D.subjects[conv.subject];
    const n = t.pins[conv.subject], ex = sub.examples.find((/** @type {any} */ x) => x.id === e.object.example);
    const got = outcomeOf(sub, n, ex);
    if (got !== want) found.push(`${at}: the run at r${n} came out ${got}, not ${want}`);
  };
  lastRun(ends.pickup?.open, 'AVAILABLE', 'pickup');
  lastRun(ends.correction?.open, 'SHORT', 'correction');
  report('the pickup run is AVAILABLE, and SHORT after the shelf correction', found);
}

// ------------------------------------------------------------------ the programs
{
  const found = [];
  const { layoutCircuit } = await import(pathToFileURL(path.join(ROOT, 'designs/circuit-maintenance/js/layout.js')).href);
  const { kernelAt } = await import(pathToFileURL(path.join(DESIGN, 'js/program.js')).href);
  const spec = JSON.parse(fs.readFileSync(path.join(ROOT, 'designs/circuit-maintenance/contracts/specification.draft.schema.json'), 'utf8'));
  const specOk = ajv.compile(spec);
  // A capability that only works data out binds no provider. Circuit maintenance's contract asks every capability for one, so a pure one
  // is held to that contract with none, and the need that asks the contract to take it (pure-capability) is recorded.
  const { $id: _, ...rest } = spec;
  const pureOk = ajv.compile({ ...rest, properties: { ...spec.properties, providers: { ...spec.properties.providers, minItems: 0, maxItems: 0 } } });
  const needIds = new Set(JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/needs.json'), 'utf8')).needs.map((/** @type {any} */ n) => n.id));
  /** @type {Record<string, string>} */
  const texts = {};
  const catalogue = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, 'designs/circuit-maintenance/data/catalogue-index.json'), 'utf8')).capabilities.map((/** @type {any} */ c) => c[0]));
  for (const [id, P] of Object.entries(D.programs)) {
    const at = `programs/${id}`;
    const steps = P.specification.scenarios.flatMap((/** @type {any} */ sc) => sc.event.steps);
    const pure = !P.calls.length && steps.every((/** @type {any} */ st) => st.kind === 'transform'), ok = pure ? pureOk : specOk;
    if (!ok(P.specification)) for (const e of ok.errors ?? []) found.push(`${at}/specification${e.instancePath}: ${e.message}`);
    if (pure && !needIds.has('pure-capability')) found.push(`${at}: binds no provider, and no need asks circuit maintenance's specification to take one that binds none`);
    for (const x of P.built.findings) found.push(`${at}: laying it out found ${x}`);
    for (const c of P.calls) {
      // A call binds the catalogue's capability it weighed best, another use case of the same repository (the group's own), or one the
      // catalogue lacks, which a need records.
      for (const y of c.candidates) if (!catalogue.has(y.capability) && !(c.binds === 'group' && y.capability === c.capability)) found.push(`${at}/calls/${c.step}: ${y.capability} isn't in the catalogue`);
      if (c.binds === 'group') { if (D.programs[c.capability]?.repo !== P.repo || !P.repo) found.push(`${at}/calls/${c.step}: ${c.capability} is no use case of ${P.repo ?? 'its repository'}`); }
      else if (c.binds === 'new') { if (!needIds.has(c.need)) found.push(`${at}/calls/${c.step}: needs ${c.need}, which no need records`); if (catalogue.has(c.capability)) found.push(`${at}/calls/${c.step}: ${c.capability} is in the catalogue already`); }
      else if (!catalogue.has(c.capability)) found.push(`${at}/calls/${c.step}: ${c.capability} isn't in the catalogue`);
      if (c.binds !== 'new' && !c.candidates.some((/** @type {any} */ y) => y.capability === c.capability)) found.push(`${at}/calls/${c.step}: binds ${c.capability}, which it didn't weigh`);
      if (steps.find((/** @type {any} */ st) => st.name === c.step)?.provider !== c.capability) found.push(`${at}/calls/${c.step}: the blueprint's step isn't bound to ${c.capability}`);
    }
    for (const rev of P.revisions) for (const [g, n] of Object.entries(rev.pins ?? {})) if (!D.programs[g]?.revisions.some((/** @type {any} */ r) => r.n === n)) found.push(`${at}/revisions/${rev.n}: pins ${g} r${n}, which isn't one`);
    for (const step of Object.values(P.entry.deps ?? {})) if (!P.calls.some((/** @type {any} */ c) => c.step === step)) found.push(`${at}/entry: ${step} is no call`);
    const last = P.revisions[P.revisions.length - 1];
    /** The SEJ a step holds at a revision: the latest revision up to it that writes the step's. @param {string} step @param {number} n */
    const sejAt = (step, n) => P.revisions.filter((/** @type {any} */ r) => r.n <= n && r.sej[step]).at(-1)?.sej[step];
    const R = P.built.revisions[last.n], parts = new Set(layoutCircuit(R.circuit, R.roles, D.cm.look.layout, { edit: false, kernels: D.cm.kernels, kernel: kernelAt({ D }, P, last.n) }).parts.map((/** @type {any} */ x) => x.t));
    for (const c of P.constructs) {
      const [a, b] = c.lines, file = c.file ?? P.file;
      const lines = (texts[file] ??= fs.existsSync(path.join(DESIGN, file)) ? fs.readFileSync(path.join(DESIGN, file), 'utf8').replace(/\r\n/g, '\n') : '').split('\n');
      if (a > b || b > lines.length) found.push(`${at}/constructs/${c.id}: lines ${a}–${b} aren't in ${file}`);
      else if (!lines.slice(a - 1, b).join('\n').includes(c.text)) found.push(`${at}/constructs/${c.id}: lines ${a}–${b} don't hold ${c.text}`);
      if (!parts.has(c.becomes.part)) found.push(`${at}/constructs/${c.id}: ${c.becomes.part} is no part of the circuit`);
      if (c.becomes.ptr && pointerAt(sejAt(c.becomes.step, last.n), c.becomes.ptr) === undefined) found.push(`${at}/constructs/${c.id}: ${c.becomes.ptr} is no node of ${c.becomes.step} at revision ${last.n}`);
    }
    if (!P.observed) found.push(`${at}: the code was never run (node designs/coding-agent/scripts/code-run.mjs)`);
    else {
      if (!P.observed.current) found.push(`${at}: ${P.repo ? `a file of ${P.repo}` : P.file} changed since it was run (node designs/coding-agent/scripts/code-run.mjs)`);
      for (const ex of P.examples) if (!P.observed.results[ex.id]) found.push(`${at}: the code wasn't run on ${ex.id}`);
    }
    for (const ex of P.examples) if (!R.runs[ex.id].parity.same) found.push(`${at}: at revision ${last.n}, ${ex.id} isn't the same as the code`);
    const run = R.runs[P.run];
    if (!run?.admitted || run.outcome?.classification !== 'success') found.push(`${at}: the run on ${P.run} doesn't end in success`);
  }
  // What each conversation says of its program (a repository's names the program each line is about): the difficulty's example differs
  // at its revision, and each live line's step is the run's.
  for (const [cid, conv] of Object.entries(C)) {
    for (const r of conv.replies) for (const e of r.entries ?? []) {
      const o = e.object, at = `${cid}#${r.id}/${e.id}`;
      const P = D.programs[o?.program ?? conv.program];
      if (!o || !P) continue;
      if (e.kind === 'difficulty' && o.kind === 'parity' && P.built.revisions[o.revision]?.runs[o.example]?.parity.same !== false) found.push(`${at}: ${o.example} doesn't differ at revision ${o.revision}`);
      if (o.kind === 'live' && o.step && !P.built.revisions[o.revision]?.runs[o.example ?? P.run]?.steps.some((/** @type {any} */ s) => s.op === o.step)) found.push(`${at}: ${o.step} isn't a step of the run`);
      if ((o.kind === 'sej' || o.kind === 'call') && !P.specification.scenarios.some((/** @type {any} */ sc) => sc.event.steps.some((/** @type {any} */ st) => st.name === o.step))) found.push(`${at}: ${o.step} is no step of the blueprint`);
    }
  }
  report(`each of the ${Object.keys(D.programs).length} code files' programs holds what its conversation says of it`, found);
}

// ------------------------------------------------------------------ how code becomes circuits, and each repository read by rule
{
  const found = [];
  const { shapeOf } = await import(pathToFileURL(path.join(DESIGN, 'js/reading.js')).href);
  const T = D.transform;
  // The kinds of construct are one set for every language: the program contract's and transform.json's, and each construct's part one its kind becomes.
  const kindEnum = JSON.parse(fs.readFileSync(path.join(CONTRACTS, 'program.draft.schema.json'), 'utf8')).properties.constructs.items.properties.kind.enum;
  for (const k of kindEnum) if (!T.kinds[k]) found.push(`transform: no kind ${k}, which the program contract names`);
  for (const k of Object.keys(T.kinds)) if (!kindEnum.includes(k)) found.push(`transform/kinds/${k}: the program contract has no such kind`);
  for (const [id, P] of Object.entries(D.programs)) for (const c of P.constructs) {
    const part = String(c.becomes.part).split(':')[0];
    if (T.kinds[c.kind] && !T.kinds[c.kind].becomes.includes(part)) found.push(`programs/${id}/constructs/${c.id}: a ${c.kind} becomes ${T.kinds[c.kind].becomes.join(', ')}, not ${part}`);
  }
  for (const [k, x] of Object.entries(T.triggers)) for (const n of /** @type {any} */ (x).needs ?? []) if (!D.needs.needs.some((/** @type {any} */ y) => y.id === n)) found.push(`transform/triggers/${k}: needs ${n}, which no need records`);
  for (const [k, x] of Object.entries(T.effects)) for (const n of /** @type {any} */ (x).needs ?? []) if (!D.needs.needs.some((/** @type {any} */ y) => y.id === n)) found.push(`transform/effects/${k}: needs ${n}, which no need records`);
  // The SEJ operators the design declares are the ones its evaluator answers; each a program uses carries the operands it requires, and a
  // capability it runs by reference is a program at a revision its own revision pins.
  const { OPERATORS } = await import(pathToFileURL(path.join(DESIGN, 'js/operators.js')).href);
  const ops = new Map(T.operators.list.map((/** @type {any} */ o) => [o.op, o]));
  for (const op of Object.keys(OPERATORS)) if (!ops.has(op)) found.push(`js/operators.js: answers ${op}, which transform.json doesn't declare`);
  for (const op of ops.keys()) if (!(op in OPERATORS)) found.push(`transform/operators/${op}: declared, and js/operators.js doesn't answer it`);
  for (const [k, x] of Object.entries(T.effects)) for (const op of /** @type {any} */ (x).operators ?? []) if (ops.get(op)?.effect !== k) found.push(`transform/effects/${k}: names ${op}, which isn't one of its operators`);
  for (const [id, P] of Object.entries(D.programs)) for (const rev of P.revisions) {
    /** @param {any} x @param {string} at */
    const walk = (x, at) => {
      if (!x || typeof x !== 'object') return;
      if (Array.isArray(x)) { x.forEach((y, i) => walk(y, `${at}/${i}`)); return; }
      const o = ops.get(x.op);
      if (o) for (const k of o.required ?? []) if (!(k in x)) found.push(`${at}: ${x.op} requires ${k}`);
      if (x.op === 'capability' && !D.programs[x.id]?.revisions.some((/** @type {any} */ r) => r.n === x.revision)) found.push(`${at}: runs ${x.id} r${x.revision}, which isn't one`);
      if (x.op === 'capability' && rev.pins?.[x.id] !== x.revision) found.push(`${at}: runs ${x.id} r${x.revision}, which its revision doesn't pin`);
      for (const [k, y] of Object.entries(x)) walk(y, `${at}/${k}`);
    };
    for (const [step, x] of Object.entries(rev.sej)) walk(x, `programs/${id}/revisions/${rev.n}/sej/${step}`);
  }
  // Every profile's rules compile as the reader compiles them; a rounding rule names a shape; a learned rule names the example parity confirmed it on.
  for (const [pid, F] of Object.entries(D.profiles)) {
    const last = F.revisions.at(-1).n, ids = new Set();
    for (const r of F.rules) {
      const at = `profiles/${pid}/rules/${r.id}`;
      if (ids.has(r.id)) found.push(`${at}: a second rule of this id`);
      ids.add(r.id);
      tryTo(() => new RegExp(r.match, 'm'), found, at);
      if ((r.since ?? 1) > last) found.push(`${at}: since r${r.since}, after the profile's last revision`);
      if (r.mode && !T.rounding[r.mode]) found.push(`${at}: no rounding shape ${r.mode}`);
      if (r.learned) {
        const P = D.programs[r.learned.program], runs = P?.built.revisions;
        if (!P?.examples.some((/** @type {any} */ x) => x.id === r.learned.example)) found.push(`${at}: learned from ${r.learned.program}#${r.learned.example}, which isn't an example`);
        else if (runs?.[r.learned.revision - 1]?.runs[r.learned.example]?.parity.same !== false || !runs?.[r.learned.revision]?.runs[r.learned.example]?.parity.same) found.push(`${at}: ${r.learned.example} doesn't differ before r${r.learned.revision} and agree at it, so parity never confirmed the rule`);
      }
    }
  }
  for (const [id, R] of Object.entries(D.repos)) {
    const at = `repos/${id}`;
    // Its build declares the stack; each example that is a test of the repository's is one.
    const build = R.files[`${R.root}/${R.build}`] ?? '';
    for (const s of R.stack) if (!build.includes(s.holds)) found.push(`${at}/stack: ${R.build} doesn't hold ${s.holds}`);
    for (const pid of R.programs) {
      const P = D.programs[pid];
      if (P?.repo !== id) { found.push(`${at}/programs: ${pid} isn't a use case of it`); continue; }
      for (const x of P.examples) if (x.test) {
        // A test is named as the profile that reads its file says a test file names one.
        const [file, name] = x.test.split('#');
        const F = Object.values(D.profiles).find((/** @type {any} */ y) => y.test && y.applies.extensions.some((/** @type {string} */ e) => file.endsWith(e)));
        if (!F) { found.push(`programs/${pid}/examples/${x.id}: no profile says how ${file} names a test`); continue; }
        if (!new RegExp(F.test.replace('{name}', name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).test(R.files[file] ?? '')) found.push(`programs/${pid}/examples/${x.id}: ${x.test} is no test of the repository`);
      }
    }
    for (const rv of R.revisions) {
      const r = R.readings[rv.n], rat = `${at}/readings/${rv.n}`;
      // The profiles read it at the revisions the repository's revision names; what it found entered is each program's own way in.
      for (const p of r.profiles) if (rv.profiles[p.id] !== p.revision) found.push(`${rat}: read with ${p.id} r${p.revision}, where the revision names r${rv.profiles[p.id]}`);
      // A codebase whose members become capabilities: the members the reading finds becoming one, by their effects and their callers.
      const found1 = new Set([...r.entries, ...r.shared, ...(r.members ?? []).filter((/** @type {any} */ m) => m.verdict === 'capability')].map((/** @type {any} */ e) => e.member));
      const wants = new Set(R.programs.map((/** @type {string} */ pid) => `${D.programs[pid].entry.class}.${D.programs[pid].entry.member}`));
      for (const m of wants) if (!found1.has(m)) found.push(`${rat}: the reader didn't find ${m}, which a program enters`);
      for (const m of found1) if (!wants.has(m)) found.push(`${rat}: the reader found ${m}, which no program enters`);
      for (const e of r.entries) if (R.programs.every((/** @type {string} */ pid) => D.programs[pid].entry.trigger !== e.trigger || `${D.programs[pid].entry.class}.${D.programs[pid].entry.member}` !== e.member)) found.push(`${rat}: ${e.member} found as a ${e.trigger}, which its program isn't`);
      // A group's pins are the revisions the repository's revision names.
      for (const pid of R.programs) {
        const P = D.programs[pid], m = rv.programs[pid];
        const pins = P.revisions.filter((/** @type {any} */ x) => x.n <= m && x.pins).at(-1)?.pins ?? {};
        for (const [g, n] of Object.entries(pins)) if (rv.programs[g] !== n) found.push(`${rat}: ${pid} r${m} pins ${g} r${n}, where the revision names r${rv.programs[g]}`);
      }
      // A construct read by a rounding rule is that rule's shape in the SEJ it became, at the revision its program is at.
      for (const c of r.constructs) {
        if (c.by !== 'rule' || !c.rule) continue;
        const [pid, rid] = c.rule.split('/'), rule = D.profiles[pid].rules.find((/** @type {any} */ x) => x.id === rid);
        if (!rule?.mode) continue;
        const P = D.programs[c.program], con = P.constructs.find((/** @type {any} */ x) => x.id === c.id), m = rv.programs[c.program];
        const sej = P.revisions.filter((/** @type {any} */ x) => x.n <= m && x.sej[con.becomes.step]).at(-1)?.sej[con.becomes.step];
        if (!con.becomes.ptr || !shapeOf(pointerAt(sej, con.becomes.ptr), T.rounding[rule.mode].sej)) found.push(`${rat}: ${c.program}/${c.id} is read by ${c.rule}, but the SEJ it became at r${m} isn't ${rule.mode}`);
      }
    }
    // The ratchet: what the model read at one revision is read by a rule at the next, and at the last nothing is left to the model.
    for (let i = 0; i + 1 < R.revisions.length; i += 1) {
      const now = R.readings[R.revisions[i].n], next = R.readings[R.revisions[i + 1].n];
      for (const c of now.constructs.filter((/** @type {any} */ x) => x.by === 'model')) {
        const later = next.constructs.find((/** @type {any} */ x) => x.program === c.program && x.id === c.id);
        if (later?.by !== 'rule') found.push(`${at}: ${c.program}/${c.id}, read by the model at r${R.revisions[i].n}, isn't read by a rule at r${R.revisions[i + 1].n}`);
      }
    }
    const lastReading = R.readings[R.revisions.at(-1).n];
    if (lastReading.byModel) found.push(`${at}: at its last revision ${lastReading.byModel} constructs are still read by the model`);
  }
  report(`code becomes circuits by one set of kinds, the ${Object.keys(D.profiles).length} profiles' rules hold, and each of the ${Object.keys(D.repos).length} repositories is read by them as its programs say`, found);
}

// ------------------------------------------------------------------ code replaced by its capabilities, and its own tests
{
  const found = [];
  const { replacedOf } = await import(pathToFileURL(path.join(DESIGN, 'js/replace.js')).href);
  const { pinsAt } = await import(pathToFileURL(path.join(DESIGN, 'js/reuse.js')).href);
  const repos = Object.entries(D.repos).filter(([, x]) => x.replace);
  for (const [id, R] of repos) {
    const at = `repos/${id}`, last = R.readings[R.revisions.at(-1).n], pins = pinsAt(D, R);
    // Each program stands in for a function the reading says becomes a capability: never one that stays code, or that only its own module calls.
    for (const pid of R.programs) {
      const e = D.programs[pid].entry, m = last.members.find((/** @type {any} */ x) => x.member === `${e.class}.${e.member}`);
      if (m?.verdict !== 'capability') found.push(`${at}: ${pid} stands in for ${e.class}.${e.member}, which the reading says ${m ? `is ${m.verdict}` : 'is no function'}`);
    }
    // The replacement: each program's function replaced once, by a call of its capability.
    tryTo(() => {
      const x = replacedOf(R, last, R.files, D.profiles, D.programs, pins);
      for (const pid of R.programs) {
        const ch = x.changes.filter((/** @type {any} */ y) => y.program === pid);
        if (ch.length !== 1 || !ch[0].after.includes(D.programs[pid].specification.capability.id)) found.push(`${at}: ${pid}'s function isn't replaced once by a call of its capability`);
      }
    }, found, at);
    // Its own tests ran on its files as they are and at these pins, every one passing on its code and as replaced.
    const t = R.tests;
    if (!t) { found.push(`${at}: its own tests never ran (node designs/coding-agent/scripts/code-run.mjs)`); continue; }
    if (!t.current) found.push(`${at}: a file changed since its tests ran (node designs/coding-agent/scripts/code-run.mjs)`);
    for (const [pid, v] of Object.entries(pins)) if (t.pins[pid]?.digest !== v.digest || t.pins[pid]?.revision !== v.revision) found.push(`${at}: its tests ran against ${pid} r${t.pins[pid]?.revision ?? '?'}, not r${v.revision} as its circuit stands now`);
    for (const y of t.code) if (!y.ok) found.push(`${at}: ${y.name} fails on its code`);
    for (const y of t.replaced) if (!y.ok) found.push(`${at}: ${y.name} fails with its capabilities standing in`);
    if (t.code.map((/** @type {any} */ y) => y.name).join('\n') !== t.replaced.map((/** @type {any} */ y) => y.name).join('\n')) found.push(`${at}: the tests run on the replaced code aren't the ones run on its code`);
  }
  report(`each of the ${repos.length} codebases whose functions capabilities stand in for passes its own tests on its code and as replaced, at the revisions pinned`, found);
}

// ------------------------------------------------------------------ the languages code is drawn in
{
  const found = [];
  const L = JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/languages.json'), 'utf8'));
  const app = JSON.parse(fs.readFileSync(path.join(ROOT, L.app.path), 'utf8')).languages;
  for (const id of L.app.uses) if (!app[id]) found.push(`app.uses: ${id} isn't one of the app's profiles`);
  for (const id of Object.keys(L.languages)) if (app[id]) found.push(`languages: ${id} is the app's already; name it in app.uses`);
  /** @type {Map<string, string>} */
  const reads = new Map();
  for (const [id, x] of Object.entries(D.languages)) {
    for (const e of x.extensions) { if (reads.has(e)) found.push(`${e} is read by both ${reads.get(e)} and ${id}`); reads.set(e, id); }
    tryTo(() => compileGrammar(x.grammar ?? {}), found, id);
  }
  for (const [pid, P] of Object.entries(D.programs)) {
    const id = languageOf(D, P.file);
    if (!id) { found.push(`${pid}: no language reads ${P.file}`); continue; }
    const lines = compileGrammar(D.languages[id].grammar ?? {})(P.code);
    if (lines.map((l) => l.map((t) => t.text).join('')).join('\n') !== P.code) found.push(`${pid}: its tokens in ${id} aren't its text`);
    if (!lines.some((l) => l.some((t) => t.role))) found.push(`${pid}: nothing of it is drawn in colour`);
  }
  report(`the ${Object.keys(D.languages).length} languages code is drawn in compile, and each of the ${Object.keys(D.programs).length} files is read in its own`, found);
}

// ------------------------------------------------------------------ every relation draws
/** A node's body and those of its relations, depth levels down. @param {any} node @param {number} depth @returns {string[]} */
const bodiesOf = (node, depth) => [node.body, ...(depth > 0 ? node.more.flatMap((/** @type {any} */ r) => bodiesOf(r.node(), depth - 1)) : [])];
/** A block or inline value of code: its element, its language and what it holds. */
const CODE = /<(pre|code) class="(?:ca-code|ca-json)[^"]*"(?: data-language="([^"]*)")?[^>]*>([\s\S]*?)<\/\1>/g;
{
  const found = [];
  /** @type {string[]} */
  const colourless = [];
  for (const [id, e] of Object.entries(ends)) {
    for (const th of e.open.threads) for (const t of th.turns) {
      const conv = conversationOf(t, D);
      for (const x of entriesOf(t, D)) {
        if (!x.object) continue;
        const ctx = { D, subject: conv?.subject ?? null, turn: t, key: `${t.id}/${x.key}`, beat: x.beat ?? null };
        tryTo(() => {
          const node = nodeOf(x.object, ctx);
          if (leaks(node.body)) throw new Error('draws undefined, NaN or [object');
          for (const k of keysOf(node, ctx.key, 3)) if (!k) throw new Error('a relation without an id');
          for (const body of bodiesOf(node, 3)) {
            for (const m of body.matchAll(/<pre(?![^>]*data-language)[^>]*>/g)) throw new Error(`a block of code in no language: ${m[0]}`);
            for (const m of body.matchAll(CODE)) {
              if (!m[2] || !D.languages[m[2]]) throw new Error(`a ${m[1]} in no language it declares: ${m[3].replace(/<[^>]*>/g, '').slice(0, 60)}`);
              if (!m[3].includes('wb-ls-syn-')) colourless.push(`${id} ${ctx.key}: ${m[2]} ${m[3].replace(/<[^>]*>/g, '').slice(0, 60)}`);
            }
          }
        }, found, `${id} ${ctx.key}`);
      }
    }
  }
  report('every line of every scene opens onto its object, three levels down', found);
  report('every block of code and every JSON value those objects draw is in colour, in a language its profile declares', [...new Set(colourless)]);
}

// ------------------------------------------------------------------ every step that builds or updates a circuit shows what it did to the SEJ
{
  const { applySejEdits, circuitDocOfSej } = await import(pathToFileURL(path.join(ROOT, 'designs/circuit-maintenance/js/from-sej.js')).href);
  const { stripOfWorld, stripHtmlOf } = await import(pathToFileURL(path.join(ROOT, 'designs/circuit-maintenance/js/sej-strip.js')).href);
  const { worldAt, stripAt } = await import(pathToFileURL(path.join(DESIGN, 'js/scene.js')).href);
  const { paintOf } = await import(pathToFileURL(path.join(DESIGN, 'js/syntax.js')).href);
  const { editsOfScene } = await import(pathToFileURL(path.join(DESIGN, 'scripts/sej-sources.mjs')).href);
  const sourceOk = ajv.getSchema('https://www.sidefx.io/designs/circuit-maintenance/sej-source.draft.json');
  const cAjv = new Ajv2020({ allErrors: true, strict: false });
  cAjv.addFormat('date', /^\d{4}-\d{2}-\d{2}$/);
  cAjv.addFormat('date-time', /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/);
  const circuitOk = cAjv.compile(JSON.parse(fs.readFileSync(path.join(ROOT, 'designs/circuit-maintenance/contracts/circuit.draft.schema.json'), 'utf8')));
  const isNode = (/** @type {any} */ x) => !!x && typeof x === 'object' && !Array.isArray(x) && D.cm.kernel.sej.operators.some((/** @type {any} */ o) => o.op === x.op);
  const found = [], made = [], drawn = [], kept = [], specced = [];
  const { findingsHtml, runsOf } = await import(pathToFileURL(path.join(DESIGN, 'js/program.js')).href);
  const { gherkinOf, featureOfGherkin } = await import(pathToFileURL(path.join(ROOT, 'designs/circuit-maintenance/js/feature.js')).href);
  const specOk = ajv.getSchema('https://www.sidefx.io/designs/circuit-maintenance/feature-spec.draft.json');
  // Every program's feature file is the spec its source carries, reads back as itself, and holds the feature-spec contract.
  for (const P of Object.values(D.programs)) {
    const spec = D.sej.programs[P.id][P.revisions.at(-1).n].feature, file = path.join(DESIGN, 'data/features', `${P.id}.feature`), text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
    const back = featureOfGherkin(text);
    if (text !== gherkinOf(spec) || !('spec' in back) || gherkinOf(back.spec) !== text || !specOk?.(spec)) specced.push(`${P.id}: data/features/${P.id}.feature is not its source's spec, doesn't read back as itself or doesn't hold feature-spec (node designs/coding-agent/scripts/sej-sources.mjs)`);
  }
  let edited = 0, sources = 0;
  for (const [id, scene] of Object.entries(D.scenes)) {
    const beats = beatsOf(scene);
    // The edits are the ones the design's own data makes: every occurrence that builds or updates a circuit (data/transform.json builds) sets its source.
    const want = await editsOfScene(D, scene);
    if (JSON.stringify(want.world) !== JSON.stringify(scene.sejWorld ?? {}) && want.edits.some((/** @type {any[]} */ e) => e.length)) made.push(`${id}: its starting world is not what its history built (node designs/coding-agent/scripts/sej-sources.mjs ${id})`);
    let w = scene.sejWorld ?? {};
    for (const [k, b] of beats.entries()) {
      for (const e of b.sej ?? []) if (e.create && D.programs[e.source]) specced.push(`${id}#${b.id}: ${e.source} is created without the feature spec it begins from`);
      if (JSON.stringify(b.sej ?? []) !== JSON.stringify(want.edits[k])) made.push(`${id}#${b.id}: its edits are not what the occurrences landing in it make (node designs/coding-agent/scripts/sej-sources.mjs ${id})`);
      const w0 = w;
      try { w = applySejEdits(w, b.sej ?? []); } catch (e) { found.push(`${id}#${b.id}: its edits don't apply: ${/** @type {Error} */ (e).message}`); continue; }
      for (const [key, src] of Object.entries(w)) if (!sourceOk?.(src)) found.push(`${id}#${b.id}: ${key} doesn't hold the source contract: ${JSON.stringify(sourceOk?.errors?.[0] ?? null)}`);
      if (JSON.stringify(w) !== JSON.stringify(worldAt(scene, k))) found.push(`${id}#${b.id}: the world the page shows is not the start with every edit applied`);
      // Every typed text that is an expression is exactly an edit's.
      for (const a of b.do) if (a.type) { let x = null; try { x = JSON.parse(a.text); } catch { /* words */ } if (isNode(x) && !(b.sej ?? []).some((/** @type {any} */ e) => JSON.stringify((e.step ?? e.outcome)?.expression ?? (e.step ?? e.outcome)?.when) === JSON.stringify(x))) found.push(`${id}#${b.id}: typed an expression no edit writes`); }
      const html = stripAt(D, scene, k);
      if (!(b.sej ?? []).length) { if (html) found.push(`${id}#${b.id}: changes no expression but draws a strip`); continue; }
      edited += 1;
      const items = stripOfWorld(w0, w, { D: D.cm });
      if (!items.length) found.push(`${id}#${b.id}: carries edits that change nothing`);
      for (const it of items) if (!html.includes(stripHtmlOf(it, { D: D.cm, W: D.cm.strip, paint: (/** @type {string} */ l, /** @type {string} */ t) => paintOf(D, l, t) }))) found.push(`${id}#${b.id}: the strip under its work is not the shared strip of ${it.cap}`);
      if (/ data-entry=/.test(html)) found.push(`${id}#${b.id}: the strip draws a data-entry, which the screen's lines own`);
    }
    // What the edits leave is the capability as the design keeps it: each program's steps at its last revision, the subject's selection at its last.
    for (const [key, src] of Object.entries(w)) {
      sources += 1;
      const P = D.programs[key];
      if (P) {
        const rev = P.revisions.at(-1);
        for (const [step, x] of Object.entries(rev.sej)) { const st = src.steps.find((/** @type {any} */ y) => y.name === step); if (!st || JSON.stringify(st.expression) !== JSON.stringify(x)) kept.push(`${id}: ${key}'s ${step} is not its revision ${rev.n}`); }
        for (const c of P.calls) if (src.steps.find((/** @type {any} */ y) => y.name === c.step)?.provider !== c.capability) kept.push(`${id}: ${key}'s ${c.step} is not bound to ${c.capability}`);
      }
      if (!src.feature) specced.push(`${id}: ${key} carries no feature spec`);
      else if (/data-level="block"/.test(findingsHtml({ D }, src, runsOf({ D }, src)))) specced.push(`${id}: ends with ${key}'s spec and SEJ disagreeing at a block`);
      if (key === D.sources.pickup.doc.id) { const r = D.sources.pickup.doc.revisions.filter((/** @type {any} */ x) => JSON.stringify(src.steps.at(-1)?.expression?.value) === JSON.stringify(x.selection)); if (!r.length) kept.push(`${id}: ${key}'s decision is none of its revisions' selections`); }
      // The SEJ creates the circuit: the document it resolves into holds circuit maintenance's circuit contract.
      const doc = circuitDocOfSej(src, { derives: D.cm.sej.derives });
      if (!circuitOk(doc)) drawn.push(`${id}: ${key}'s circuit ${circuitOk.errors?.[0]?.instancePath} ${circuitOk.errors?.[0]?.message}`);
    }
  }
  report(`every beat's edits to the SEJ are the ones the design's own data makes, ${edited} beats carry them`, made);
  report(`every beat's edits hold circuit maintenance's contracts and apply, and each beat that carries them shows circuit maintenance's shared strip of what it did under its work, no other`, found);
  report(`the ${sources} sources the scenes leave are the capabilities as the design keeps them, at their last revision`, kept);
  report('the circuit each source resolves into holds circuit maintenance\'s circuit contract', drawn);
  report(`each of the ${Object.keys(D.programs).length} programs' feature specs is its feature file, every capability begins from its spec, and no scene ends with a block between a spec and its SEJ`, specced);
}

// ------------------------------------------------------------------ every fixture run is resolved through a kernel, and keeps classified values from models
{
  const { runsOf, fixturesHtml, kernelOfSource } = await import(pathToFileURL(path.join(DESIGN, 'js/program.js')).href);
  const { featureFindingsOf } = await import(pathToFileURL(path.join(ROOT, 'designs/circuit-maintenance/js/feature.js')).href);
  const { worldAt } = await import(pathToFileURL(path.join(DESIGN, 'js/scene.js')).href);
  const found = [], leaked = [], ctx = { D };
  let runs = 0, calls = 0;
  // Every source whose fixtures the design draws: each program at each revision, the subject at each, the dividend as built, and what each scene leaves.
  const drawn = [
    ...Object.values(D.programs).flatMap((/** @type {any} */ P) => P.revisions.map((/** @type {any} */ r) => [`${P.id} r${r.n}`, D.sej.programs[P.id][r.n]])),
    ...Object.entries(D.sej.subject).map(([n, s]) => [`subject r${n}`, s]),
    ['dividend', D.sej.dividend.at(-1).at(-1)],
  ];
  for (const [at, src] of drawn) {
    if (!src) continue;
    const rs = runsOf(ctx, src), html = fixturesHtml(ctx, rs), want = kernelOfSource(ctx, src);
    // As each capability is kept (its last revision), every fixture holds at the declared outcome it expects: none is caught, none ends at no outcome.
    const kept = at === 'dividend' || at === `subject r${Object.keys(D.sej.subject).at(-1)}` || Object.values(D.programs).some((/** @type {any} */ P) => at === `${P.id} r${P.revisions.at(-1).n}`);
    if (kept) for (const r of rs) if (!r.holds) found.push(`${at}: its fixture ${r.label} ends at ${r.caught ? 'a catch at ' + r.caught.step : r.outcome ?? 'no outcome'}, not the declared outcome ${r.expect?.outcome ?? '(none)'} it expects`);
    if (rs.length && !html.includes(D.surface.fixture.synthetic)) found.push(`${at}: its fixtures don't say their values are synthetic`);
    for (const r of rs) {
      runs += 1;
      if (r.kernel !== want) found.push(`${at}: its fixture ${r.label} is resolved through ${r.kernel ?? 'no kernel'}, not ${want}, the one its profile selects`);
      if (!html.includes(`fx-run-kernel" data-kernel="${r.kernel}"`)) found.push(`${at}: its fixture ${r.label} is drawn without the kernel that resolved it`);
      for (const st of r.steps.filter((/** @type {any} */ s) => s.kind === 'call' && !s.skipped && s.calls.length)) {
        calls += 1;
        const res = st.resolution, prof = D.kernels.profiles[st.provider];
        if (!res || (prof ? res.kernel !== prof.kernel || res.digest !== prof.host?.providerProfileDigest : res.kernel !== r.kernel || !res.through)) found.push(`${at}: ${r.label}'s call ${st.name} to ${st.provider} is not resolved through the kernel its profile designates`);
        else if (!html.includes(`class="fx-kernel" data-kernel="${res.kernel}"`)) found.push(`${at}: ${r.label}'s call ${st.name} is drawn without its resolution`);
      }
    }
  }
  // No scene ends with a classified (pii, phi) input reaching a model step unredacted, in any source it leaves.
  for (const [id, scene] of Object.entries(D.scenes)) {
    const w = worldAt(scene, beatsOf(scene).length - 1) ?? {};
    for (const [key, src] of Object.entries(w)) {
      if (!src?.feature) continue;
      const f = featureFindingsOf(src.feature, src, { runs: Object.fromEntries(runsOf(ctx, src).map((/** @type {any} */ r) => [r.label, r])) }).filter((/** @type {any} */ x) => x.rule === 'classified-to-model');
      for (const x of f) leaked.push(`${id}: ends with ${key}'s ${x.vars.field} (${x.vars.class}) reaching the model at ${x.vars.step} unredacted`);
    }
  }
  report(`every fixture run drawn (${runs} runs, ${calls} calls) names the kernel that resolved it and each call its resolution, under the word that its values are synthetic, and every kept capability's fixtures hold at their declared outcomes`, found);
  report('no scene ends with a classified input reaching a model unredacted', leaked);
}

// ------------------------------------------------------------------ every component of every drawn circuit reveals what it holds
{
  const { layoutCircuit } = await import(pathToFileURL(path.join(ROOT, 'designs/circuit-maintenance/js/layout.js')).href);
  const { drawNode } = await import(pathToFileURL(path.join(DESIGN, 'js/inspect.js')).href);
  const { programNode, revealOf, kernelAt } = await import(pathToFileURL(path.join(DESIGN, 'js/program.js')).href);
  const { kernelOfProvider } = await import(pathToFileURL(path.join(ROOT, 'designs/circuit-maintenance/js/layout.js')).href);
  let kerneled = 0;
  const { targetIn } = await import(pathToFileURL(path.join(DESIGN, 'js/scene.js')).href);
  const { configurationOf, selectsOf } = await import(pathToFileURL(path.join(ROOT, 'designs/circuit-maintenance/js/declaration.js')).href);
  const found = [];
  let parts = 0, holding = 0;
  for (const [pid, P] of Object.entries(D.programs)) {
    for (const [n, R] of Object.entries(P.built.revisions)) {
      const c = R.circuit, cap = P.built.cap, E = { circuits: { [cap]: c }, roles: R.roles };
      const ctx = { D, subject: null, turn: null, key: 'k', beat: null };
      const at = `${pid} r${n}`;
      tryTo(() => {
        const node = programNode({ kind: 'built', program: pid, revision: Number(n) }, ctx);
        const kernel = kernelAt(ctx, P, Number(n)), lay = layoutCircuit(c, R.roles, D.cm.look.layout, { edit: false, kernels: D.cm.kernels, kernel });
        // Every provider stands under the runtime kernel that runs it, wired to it: its profile's, else the program's run kernel.
        for (const pr of lay.parts.filter((/** @type {any} */ x) => x.kind === 'provider')) {
          const want = kernelOfProvider(D.cm.kernels, pr.key, kernel)?.kernel, into = lay.wires.filter((/** @type {any} */ w) => w.from === pr.t && w.kind === 'kernel');
          if (into.length !== 1 || into[0].to !== `kernel:${want}`) found.push(`${at}: provider ${pr.key} stands under ${into.map((/** @type {any} */ w) => w.to).join(', ') || 'no kernel'}, the kernel that runs it is ${want}`); else kerneled += 1;
        }
        for (const k of lay.parts.filter((/** @type {any} */ x) => x.kind === 'kernel')) if (!D.cm.art[k.item.art] || !node.body.includes(D.cm.art[k.item.art].url)) found.push(`${at}: kernel ${k.key} is drawn without its mark ${k.item.art}`);
        const exprOf = (/** @type {any} */ o) => (o.compose ? configurationOf(E, D.cm, cap, o).expression : o.configuration?.expression ?? null);
        const askedOf = (/** @type {any} */ o) => exprOf(o) || (o.request && exprOf(c.operations.find((/** @type {any} */ x) => x.name === o.request)));
        for (const part of lay.parts.filter((/** @type {any} */ x) => x.kind !== 'add')) {
          parts += 1;
          // What the circuit's own data says the part holds: a step's expression, an outcome's selection, the result's mapping, else none.
          const [kind, id] = [part.t.split(':')[0], part.t.split(':').slice(1).join(':')];
          const ops = kind === 'operation' ? c.operations.filter((/** @type {any} */ o) => o.name === id) : kind === 'slot' ? c.operations.filter((/** @type {any} */ o) => o.slot === id) : kind === 'provider' ? c.operations.filter((/** @type {any} */ o) => o.provider === id || o.calls === id) : kind === 'model' ? c.operations.filter((/** @type {any} */ o) => (R.roles.find((/** @type {any} */ r) => r.id === id)?.ops ?? []).includes(o.name)) : [];
          const holds = ops.some(askedOf) || (kind === 'variant' && !!c.then.variants.find((/** @type {any} */ v) => v.id === id)?.when) || kind === 'then';
          // A click on the part opens its reveal, under the node, in the node's own key.
          const t = targetIn(node.body, part.t);
          if (!t?.cmd || t.cmd.open !== `@@KEY@@/part:${part.t}`) { found.push(`${at}: a click on ${part.t} doesn't open its reveal (${JSON.stringify(t?.cmd)})`); continue; }
          const drawn = drawNode(node, 'k', new Set([`k/part:${part.t}`]), (/** @type {string} */ key, /** @type {string} */ word, /** @type {string} */ inner, /** @type {boolean} */ on) => (on ? `<details data-key="${key}">${inner}</details>` : ''));
          const inside = drawn.slice(drawn.indexOf('<details data-key="k/part:'));
          const r = revealOf(ctx, P, Number(n), part.t);
          if (!inside.includes('<details') || !inside.includes(r.body)) found.push(`${at}: ${part.t} opens nothing`);
          if (holds) {
            holding += 1;
            if (!r.expressions) found.push(`${at}: ${part.t} holds an expression and doesn't reveal it`);
            if (!/wb-ls-syn-/.test(r.body)) found.push(`${at}: ${part.t} reveals its expression, but not in colour`);
            if (/ca-quiet">The run on|undefined|NaN/.test(r.body.replace(/<pre[\s\S]*?<\/pre>/g, '')) && R.runs[P.run]?.admitted) found.push(`${at}: ${part.t} reveals a run that never reached it, or draws a hole`);
          } else if (r.expressions || !r.body.includes(D.surface.program.reveal.none.split(' {part}')[0].split('{part}')[0]) && !r.body.includes('holds no expression')) found.push(`${at}: ${part.t} holds none and doesn't say so`);
        }
      }, found, at);
    }
  }
  report(`every provider of every circuit drawn stands under the runtime kernel that runs it (${kerneled}), and each of the ${parts} components of every circuit drawn (${Object.keys(D.programs).length} programs, every revision) reveals the SEJ it holds in colour when clicked, ${holding} of them hold one, and the others say they hold none`, found);
}

// ------------------------------------------------------------------ the worked answers a reveal shows are the runs'
{
  const { revealOf } = await import(pathToFileURL(path.join(DESIGN, 'js/program.js')).href);
  const { run: sejRun } = await import(pathToFileURL(path.join(DESIGN, 'js/sej.js')).href);
  const { configurationOf, selectsOf, returnOf } = await import(pathToFileURL(path.join(ROOT, 'designs/circuit-maintenance/js/declaration.js')).href);
  const found = [];
  let n = 0;
  for (const [pid, P] of Object.entries(D.programs)) {
    for (const [rv, R] of Object.entries(P.built.revisions)) {
      const c = R.circuit, cap = P.built.cap, E = { circuits: { [cap]: c }, roles: R.roles };
      for (const ex of P.examples) {
        const run = R.runs[ex.id];
        if (!run.admitted) continue;
        const scope = { input: { ...ex.given, ...run.answers, ...run.values } };
        const same = (/** @type {any} */ a, /** @type {any} */ b) => JSON.stringify(a) === JSON.stringify(b);
        for (const o of c.operations) {
          const x = o.compose ? configurationOf(E, D.cm, cap, o).expression : o.configuration?.expression;
          if (!x || !(o.name in run.values)) continue;
          n += 1;
          const got = sejRun(x, scope);
          if (!same(got.value, run.values[o.name])) found.push(`${pid} r${rv} ${ex.id}: ${o.name} works out ${JSON.stringify(got)}, the run kept ${JSON.stringify(run.values[o.name])}`);
        }
        if (run.result == null) continue;
        const status = sejRun(returnOf(c), scope);
        n += 1;
        if (!same(status.value, run.result)) found.push(`${pid} r${rv} ${ex.id}: the result's mapping works out ${JSON.stringify(status)}, the run kept ${JSON.stringify(run.result)}`);
        if (run.outcome?.id && run.outcome.classification !== 'unmatched') {
          const v = c.then.variants.find((/** @type {any} */ q) => q.id === run.outcome.id);
          n += 1;
          if (v?.when && sejRun(selectsOf(v.when), scope).value !== true) found.push(`${pid} r${rv} ${ex.id}: ${v.id} was the outcome, and what selects it answers ${JSON.stringify(sejRun(selectsOf(v.when), scope))}`);
        }
      }
    }
  }
  report(`the ${n} answers a reveal works out on an example are the ones the runs kept`, found);
}

// ------------------------------------------------------------------ the repair agent: what its dock draws is circuit maintenance's js/repair.js's
{
  const { repairOf, proveRepair, repairPlanOf } = await import(pathToFileURL(path.join(ROOT, 'designs/circuit-maintenance/js/repair.js')).href);
  const { featureFindingsOf } = await import(pathToFileURL(path.join(ROOT, 'designs/circuit-maintenance/js/feature.js')).href);
  const dockJs = await import(pathToFileURL(path.join(ROOT, 'designs/circuit-maintenance/js/dock.js')).href);
  const { worldOf, dockOf } = await import(pathToFileURL(path.join(DESIGN, 'js/repairs.js')).href);
  const { paintOf } = await import(pathToFileURL(path.join(DESIGN, 'js/syntax.js')).href);
  const { measure, said } = await import(pathToFileURL(path.join(ROOT, 'scripts/video/speech.mjs')).href);
  const speech = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/policy/video-production.json'), 'utf8')).speech.rules;
  const found = [], held = [], panel = [], heard = [], ends = [], n = { screens: 0, repairs: 0, proofs: 0, cards: 0, approved: 0 };
  for (const [id, scene] of Object.entries(D.scenes)) {
    const beats = beatsOf(scene), agent = beats.some((/** @type {any} */ b) => b.by === 'repair');
    // A scene the agent plays in is narrated to be heard: the production policy's speech rules, measured as the producer measures a film.
    if (agent) for (const x of measure(beats.map((/** @type {any} */ b) => ({ id: b.id, say: b.say })), speech, (/** @type {string} */ s) => said(s, { measured: true }))) heard.push(`${id}#${x.id}: ${x.finding}`);
    let S = initial(D, scene.start);
    for (const b of beats) {
      for (const a of b.do) {
        const S0 = S;
        S = act(S0, a, D);
        // Every repair approved as a pattern holds: its finding cleared, nothing new raised, the fixtures as they were.
        const rule = /^rp-(?:auto|pilot):(.+)$/.exec(a.click ?? '')?.[1], one = /^rp-approve-rule:(.+)$/.exec(a.click ?? '')?.[1];
        if (rule) { const o = dockOf(S0, D); for (const it of dockJs.patternOf(worldOf(S0, D), o.plan, rule, o)) { if (!it.holds) continue; n.approved += 1; if (!proveRepair(worldOf(S0, D), it.key, it.edits, { specs: o.specs }).holds) held.push(`${id}#${b.id}: ${it.key}'s ${rule} was approved as a pattern and does not hold`); } }
        if (one) for (const it of Object.values(S0.repair?.items ?? {}).filter((/** @type {any} */ x) => x.finding.rule === one && x.state === 'proved')) { n.approved += 1; if (!proveRepair(worldOf(S0, D), it.key, it.repair.edits, { specs: dockOf(S0, D).specs }).holds) held.push(`${id}#${b.id}: ${it.id} was approved with its pattern and does not hold`); }
      }
      if (!S.repair?.open) continue;
      const html = view(S, D), w = worldOf(S, D), o = dockOf(S, D);
      n.screens += 1;
      // The dock is the declared panel, drawn beside the conversation.
      if (!/class="ca-agent[ "]/.test(html) || !D.look.panels.app.some((/** @type {any} */ p) => p.selector === '.ca-agent')) panel.push(`${id}#${b.id}: the dock is open but not drawn as its declared panel`);
      for (const m of html.matchAll(/data-t="rp:([^"]+)"[^]*?(?=data-t="rp:|<\/ol>)/g)) {
        const [key, r, at] = m[1].split(':'), f = w[key]?.feature ? featureFindingsOf(w[key].feature, w[key], { specs: o.specs }).find((/** @type {any} */ x) => x.rule === r && String(x.at).replace(/\//g, '.') === at) : null;
        if (!f) continue;
        const want = repairOf(f, w[key], { recipes: o.recipes, world: w });
        if (!want.edits.length) continue;
        n.repairs += 1;
        if (!m[0].includes(paintOf(D, 'json', JSON.stringify(want.edits, null, 2)))) found.push(`${id}#${b.id}: the repair drawn for ${m[1]} is not repairOf's`);
        const p = proveRepair(w, key, want.edits, { specs: o.specs });
        n.proofs += 1;
        if (!m[0].includes(`data-proof="${p.cleared.length}:${p.raised.length}:${p.fixtures.changed.length}"`)) found.push(`${id}#${b.id}: the proof drawn for ${m[1]} is not proveRepair's`);
      }
      // No pattern card is drawn empty, and each card's proved count is how many of its repairs proveRepair proves; the rows are repairPlanOf's.
      for (const [, r, nAll, nProved] of html.matchAll(/data-t="rp-card:([^"]+)" data-card="(\d+):(\d+)"/g)) {
        n.cards += 1;
        const its = dockJs.patternOf(w, o.plan, r, o), proved = its.filter((/** @type {any} */ x) => proveRepair(w, x.key, x.edits, { specs: o.specs }).holds).length;
        if (Number(nAll) === 0 || Number(nAll) !== its.length || Number(nProved) !== proved) found.push(`${id}#${b.id}: the ${r} card counts ${nAll}:${nProved}, and proveRepair proves ${proved} of ${its.length}`);
      }
      const rows = [...html.matchAll(/data-t="rp-rule:([^"]+)" data-counts="(\d+):(\d+):(\d+):(\d+)"/g)];
      if (rows.length) { const P = repairPlanOf(w, { recipes: o.recipes, specs: o.specs }); for (const [, r, ...c] of rows) { const x = P.byRule[r]; if (!x || c.join(':') !== [x.found, x.proved, x.auto, x.held].join(':')) found.push(`${id}#${b.id}: the counts of ${r} are not repairPlanOf's`); } }
    }
    // A scene the agent plays in ends with nothing open: the dock closed, and no repair it opened left unapproved.
    if (agent && (S.repair?.open || Object.values(S.repair?.items ?? {}).some((/** @type {any} */ x) => x.state === 'proved'))) ends.push(`${id}: ends with the agent or one of its repairs still open`);
  }
  report(`on ${n.screens} screens with the agent open, each of its ${n.repairs} repairs drawn is repairOf's, each of its ${n.proofs} proofs proveRepair's, and each of its ${n.cards} pattern cards counts what proveRepair proves`, found);
  report(`each of the ${n.approved} repairs approved as a pattern holds`, held);
  report('the agent is offered in the top bar of every screen, and drawn open as the declared panel beside the conversation', panel);
  report('a scene the agent plays in is narrated to be heard, and ends with nothing open', [...heard, ...ends]);
}

// ------------------------------------------------------------------ no frozen panels
{
  // Every declared panel stands in the markup its page part draws (the shell by js/app.js view, the player by js/player.js), and no stylesheet
  // of this design gives it a fixed size along the edge it is dragged on that ignores its variable.
  const found = [], css = ['coding-agent', 'blueprint'].map((f) => fs.readFileSync(path.join(DESIGN, `styles/${f}.css`), 'utf8')).join('\n');
  /** @type {Record<string, string>} */
  const drawn = { app: view({ ...initial(D, {}), repair: { open: true } }, D), player: fs.readFileSync(path.join(DESIGN, 'js/player.js'), 'utf8').replace(/className = '([^']+)'/g, 'class="$1"') };
  for (const [part, panels] of Object.entries(D.look.panels)) for (const p of /** @type {any[]} */ (panels)) {
    const cls = p.selector.slice(1), axis = p.edge === 'left' || p.edge === 'right' ? 'width' : 'height';
    if (!new RegExp(`class="(?:[^"]* )?${cls}[ "]`).test(drawn[part])) found.push(`${part}/${p.id}: ${p.selector} is not in the markup it is drawn by`);
    for (const m of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) if (m[1].split(',').some((x) => x.trim().endsWith(p.selector)))
      for (const d of m[2].matchAll(new RegExp(`(?:^|;)\\s*((?:max-|min-)?${axis})\\s*:([^;]+)`, 'g'))) if (/\d(px|rem|em|vw|vh|dvh)\b/.test(d[2]) && !d[2].includes(p.variable)) found.push(`${part}/${p.id}: ${m[1].trim()} sets ${d[1]}:${d[2].trim()}, not ${p.variable}`);
  }
  report(`the ${Object.values(D.look.panels).flat().length} panels the person resizes are drawn, and no stylesheet freezes one`, found);
}

// ------------------------------------------------------------------ pinned observations
{
  const file = path.join(DESIGN, 'data/observed.json');
  if (write) {
    fs.writeFileSync(file, `${JSON.stringify({ $schema: '../contracts/observed.draft.schema.json', about: 'The facts each beat of each scene leaves on the screen, and each scene\'s end played with every detail closed, measured on the markup (js/app.js observe). Pinned by scripts/check.mjs --write after the owner has seen the change; the check holds every screen to them.', pins }, null, 2)}\n`);
    console.log(`✓ pinned ${pins.length} observations in ${rel(file)}`);
  } else {
    const found = [];
    const kept = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).pins : [];
    const keyOf = (/** @type {any} */ p) => `${p.scene}#${p.after}${p.closed ? ' closed' : ''}`;
    const was = new Map(kept.map((/** @type {any} */ p) => [keyOf(p), p.facts]));
    for (const p of pins) {
      const w = was.get(keyOf(p));
      if (!w) { found.push(`${keyOf(p)}: not pinned`); continue; }
      for (const [k, v] of Object.entries(p.facts)) if (JSON.stringify(v) !== JSON.stringify(w[k])) found.push(`${keyOf(p)}: ${k} is ${JSON.stringify(v)}, pinned ${JSON.stringify(w[k])}`);
      was.delete(keyOf(p));
    }
    for (const k of was.keys()) found.push(`${k}: pinned, but no scene has it`);
    report(`the ${pins.length} rendered observations are the ones pinned`, found);
  }
}

// The plans written for sfx-platform follow this design: their maps, sections, facts, needs tables and references (docs/integration/README.md).
if (!integrationHolds()) failed++;
console.log(failed ? `${failed} check${failed === 1 ? '' : 's'} found something.` : 'Everything holds.');
process.exit(failed ? 1 : 0);
