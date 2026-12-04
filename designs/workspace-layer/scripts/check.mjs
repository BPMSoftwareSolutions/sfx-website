// @ts-check
/**
 * Everything the workspace layer holds, checked in seconds, with no browser and no estate; it prints what it finds, one line each, and exits 1 when
 * anything is found:
 *
 *   - the layer, every block type, every catalog of choices, the hooks and every workspace: each held to its contract, its id its file's name;
 *   - every workspace, in every theme: every block type, slot, glyph, source language, diagram, infographic, sheet and mark it names is there, every
 *     reference it draws has something behind it, every formula reads and every decision resolves (scripts/render.mjs problems: the checks an agent loop
 *     would hold a model's workspace to), at its inputs' defaults and with each input at its least and its most;
 *   - every figure it places: the infographic layer offers that diagram that layout, has that infographic or sheet, and the figure's own page (derived
 *     with the workspace's overrides, where it has them) holds that layer's checks;
 *   - every catalog of choices: each candidate's kind is the catalog's, and its mark is an asset the infographic layer's catalogs hold;
 *   - nothing exists for a workspace but its data: no page, page data or other generated file sits in the design;
 *   - the pages hold no inline style and no inline script (the app's CSP is style-src and script-src 'self');
 *   - the runtime (public/js/workspace.js) uses exactly the hooks data/hooks.json declares, read from its own text the way the app reads its scripts', and
 *     every selector it declares is found in the pages the layer builds;
 *   - every class the design's own stylesheets style is drawn by a page, and every class a page draws is styled by them or by the stylesheets the page
 *     loads;
 *   - every word a page says, read back from the page itself (its text, its tips and labels), is one the data declares: a workspace's sources, its
 *     situation, decisions, signals and charts, or the layer's own words (docs/testing.md rule 8);
 *   - in a workspace that declares signals, every input reaches a signal and a tile (the impact of the situation shows at every level; a switch,
 *     a view's option, reaches a tile on or off), and
 *     everything the map draws carries its icon (icons are the guides);
 *   - every workspace's report (scripts/report.mjs) builds at the defaults as HTML and as Markdown, with no script in the HTML;
 *   - a workspace that draws a page of the app's at parity draws the same markup, figures aside, as the app's own view does now.
 *
 * Another design built on this layer (designs/sre-dashboard) is checked the same way, with its folder as the root: its own block types, workspaces and
 * stylesheets, with this layer's contracts, runtime and hooks.
 *
 *   node designs/workspace-layer/scripts/check.mjs [--design <folder under designs/>]
 *
 *   import { check } from './check.mjs';   const found = await check(root);   how many findings, each printed
 */
import fs from 'node:fs';
import Ajv2020 from 'ajv/dist/2020.js';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DESIGN, ROOT, loadLayer, held } from './layer.mjs';
import { problems, renderWorkspace, effective } from './render.mjs';
import { workspacePageOf, reviewOf, refusedOf, todayPageOf } from './pages.mjs';
import { todayOf, comparable, compare } from './today.mjs';
import { figuresOf } from './figures.mjs';
import { reportOf, reportHtml, reportMarkdown } from './report.mjs';

const { renderedClasses, scriptHooks, selectorParts, renderedHookTargets } = await import(pathToFileURL(path.join(ROOT, 'test/helpers/markup.js')).href);
const IG = path.join(ROOT, 'designs/infographic-layer/scripts');
const igPages = await import(pathToFileURL(path.join(IG, 'pages.mjs')).href);
const { iconNames } = await import(pathToFileURL(path.join(ROOT, 'src/views/workbench/icons.js')).href);
const read = (/** @type {string} */ p) => fs.readFileSync(p, 'utf8');

/** Every check, for a design's root (default: this one). @param {string} [root] @returns {Promise<number>} how many findings */
export async function check(root = DESIGN) {
  const started = Date.now();
  const L = loadLayer(root);
  const F = figuresOf();
  const rel = path.relative(ROOT, root).split(path.sep).join('/');
  let found = 0;
  const report = (/** @type {string} */ what, /** @type {string[]} */ list, /** @type {string} */ held) => { found += list.length; console.log(list.length ? `${what}: ${list.length} found\n  ${list.join('\n  ')}` : `${what}: holds (${held})`); };

  report('layer', L.found, `${Object.keys(L.blocks).length} block types, ${Object.keys(L.workspaces).length} workspaces, ${Object.keys(L.choices).length} catalogs of choices, ${L.diagrams.size} diagrams a figure may name`);

  // Every catalog of choices: each candidate's kind one of the catalog's, each mark an asset the infographic layer holds, each glyph one of the app's.
  const choiceFindings = [];
  let candidates = 0;
  for (const [id, c] of Object.entries(L.choices)) {
    for (const [cid, x] of Object.entries(/** @type {Record<string, any>} */ (c.candidates))) {
      candidates += 1;
      if (!c.kinds[x.kind]) choiceFindings.push(`choices ${id}.json ${cid}: its kind ${x.kind} is none of the catalog's`);
      if (x.mark && !F.markOf(x.mark)) choiceFindings.push(`choices ${id}.json ${cid}: no artwork catalog the infographic layer reads has ${x.mark}`);
      if (x.glyph && !iconNames.includes(x.glyph)) choiceFindings.push(`choices ${id}.json ${cid}: no glyph is named ${x.glyph}`);
    }
  }
  report('choices', choiceFindings, `${candidates} candidates, each of a kind the catalog names, each mark retained, each glyph the app's`);

  // Every workspace, in every theme, at its defaults and with each input at its least and its most: its checks, and its pages built for the checks below.
  /** @type {string[]} */
  const pages = [];
  /** @type {Map<string, Set<string>>} */
  const wordsOf = new Map();
  const holding = new Set();
  const choiceDirs = /** @type {string[]} */ ([].concat(L.layer.choices ?? []));
  /** The situations a workspace is checked at beside its defaults: each input at its least and its most, each choice, each candidate chosen. @param {any} ws */
  const extremesOf = (ws) => {
    /** @type {Record<string, Record<string, string>>} */
    const extremes = {};
    for (const [name, d] of Object.entries(/** @type {Record<string, any>} */ (ws.inputs ?? {}))) {
      if (d.kind === 'number') { extremes[`${name} at its least`] = { [name]: String(d.min) }; extremes[`${name} at its most`] = { [name]: String(d.max ?? d.reach) }; }
      else if (d.kind === 'switch') { extremes[`${name} on`] = { [name]: 'on' }; extremes[`${name} off`] = { [name]: 'off' }; }
      else for (const o of d.options) extremes[`${name} as ${o.id}`] = { [name]: o.id };
    }
    for (const [name, d] of Object.entries(/** @type {Record<string, any>} */ (ws.decisions ?? {}))) for (const c of d.candidates ?? []) extremes[`${name} chosen as ${c}`] = { [`choose-${name}`]: c };
    return extremes;
  };
  // The live documents with an example (layer live example): each, from its reader, held while every workspace is drawn a second time.
  /** @type {{ file: string, doc: any }[]} */
  const examples = [];
  for (const d of /** @type {any[]} */ (L.layer.live ?? []).filter((/** @type {any} */ d) => d.example)) {
    const reader = await import(pathToFileURL(path.join(ROOT, d.reader)).href);
    const doc = typeof reader.example === 'function' ? await reader.example(d.file) : null;
    if (!doc) { report(`live ${d.file}`, [`${d.reader} answers no example(file)`], ''); continue; }
    const validate = new Ajv2020({ allErrors: true, strict: false }).compile(JSON.parse(read(path.join(ROOT, d.contract))));
    if (!validate(doc)) { report(`live ${d.file}`, (validate.errors ?? []).map((e) => `its example ${e.instancePath || '/'} ${e.message}`), ''); continue; }
    examples.push({ file: d.file, doc });
  }
  for (const id of Object.keys(L.workspaces)) {
    const p = problems(L, id, { figures: F });
    for (const x of examples) { held.set(x.file, x.doc); for (const f of problems(L, id, { figures: F })) if (!p.includes(f)) p.push(`${f} (with ${x.file}'s example)`); held.delete(x.file); }
    const ws = effective(L, L.workspaces[id]).ws, extremes = extremesOf(ws);
    // Every pick and candidate is in a catalog the workspace reads.
    const catalogs = Object.values(/** @type {Record<string, any>} */ (ws.reads ?? {})).filter((r) => choiceDirs.some((dir) => r.file?.startsWith(`${dir}/`))).map((r) => L.choices[path.basename(r.file, '.json')]).filter(Boolean);
    const known = new Set(catalogs.flatMap((c) => Object.keys(c.candidates)));
    for (const [name, d] of Object.entries(/** @type {Record<string, any>} */ (ws.decisions ?? {}))) {
      for (const o of d.options) if (!known.has(o.pick)) p.push(`${L.layer.workspaces}/${id}.json decision ${name}: picks ${o.pick}, which no catalog of choices the workspace reads has`);
      for (const c of d.candidates ?? []) if (!known.has(c)) p.push(`${L.layer.workspaces}/${id}.json decision ${name}: its candidate ${c} is in no catalog of choices the workspace reads`);
    }
    for (const [what, inputs] of Object.entries(extremes)) for (const f of problems(L, id, { figures: F, inputs })) if (!p.includes(f)) p.push(`${f} (${what})`);
    if (p.length) { report(id, p, ''); continue; }
    holding.add(id);
    const words = new Set();
    let blocks = 0, figures = 0;
    for (const t of L.layer.themes.list) {
      const { html, drawn } = workspacePageOf(L, id, { theme: t.id, figures: F });
      pages.push(html);
      for (const w of drawn.words) words.add(w);
      blocks = drawn.blocks; figures = drawn.figures.length;
    }
    for (const [, inputs] of Object.entries(extremes)) { const { html, drawn } = workspacePageOf(L, id, { inputs, figures: F }); pages.push(html); for (const w of drawn.words) words.add(w); }
    for (const x of examples) { held.set(x.file, x.doc); const { html, drawn } = workspacePageOf(L, id, { figures: F }); pages.push(html); for (const w of drawn.words) words.add(w); held.delete(x.file); }
    wordsOf.set(id, words);
    report(id, [], `${blocks} blocks, ${figures} figures, ${words.size} distinct words, in ${L.layer.themes.list.map((/** @type {any} */ t) => t.label).join(' and ')}${Object.keys(extremes).length ? `, and at ${Object.keys(extremes).length} extremes of its situation` : ''}`);
  }

  // Every figure: the infographic layer offers its diagram that layout or has its infographic or sheet, and the figure's page (that layer's own, derived
  // with the workspace's overrides where it has them) holds that layer's checks and is built; a derived figure at every extreme of the situation too,
  // since its words change with it.
  const figureFindings = [];
  let figuresChecked = 0, derived = 0;
  for (const id of holding) {
    const ws = effective(L, L.workspaces[id]).ws;
    const seenFlows = new Set();
    for (const [what, inputs] of Object.entries(extremesOf(ws))) {
      for (const f of renderWorkspace(L, id, { figures: F, inputs }).figures) {
        if (f.kind === 'diagram') {
          if (seenFlows.has(`${f.ref}/${f.layout}`)) continue;
          seenFlows.add(`${f.ref}/${f.layout}`);
          const { G, list } = F.flowsOf(f.ref), y = list.find((/** @type {any} */ x) => x.layout === f.layout);
          if (!y) { figureFindings.push(`${id}, figure ${f.id} (${what}): ${f.ref} is offered no layout ${f.layout}`); continue; }
          figureFindings.push(...F.problemsOf(G, y.kind, y.id).map((/** @type {string} */ x) => `${id}, figure ${f.ref} in ${f.layout} (${what}): ${x}`));
          continue;
        }
        if (!f.things && !f.without) continue;
        const d = F.derive(id, f.id, f.ref, f.things ?? [], f.without);
        if (d) figureFindings.push(...F.problemsOf(d.G, 'infographic', d.id).map((/** @type {string} */ x) => `${id}, figure ${f.id} (${what}): ${x}`));
      }
    }
    for (const f of renderWorkspace(L, id, { figures: F }).figures) {
      if (f.kind === 'diagram') {
        const { G, list } = F.flowsOf(f.ref);
        if (!list.length) { figureFindings.push(`${id}: the infographic layer offers no Reveal flow ${f.ref}`); continue; }
        const y = list.find((/** @type {any} */ x) => x.layout === f.layout);
        if (!y) { figureFindings.push(`${id}: ${f.ref} is offered no layout ${f.layout} (${list.map((/** @type {any} */ x) => x.layout).join(', ')})`); continue; }
        const p = F.problemsOf(G, y.kind, y.id);
        figureFindings.push(...p.map((/** @type {string} */ x) => `${id}, figure ${f.ref} in ${f.layout}: ${x}`));
        if (!p.length) igPages.flowPageOf(G, f.ref, f.layout, { embed: true, trace: f.trace });
      } else if (f.things || f.without) {
        const d = F.derive(id, f.id, f.ref, f.things ?? [], f.without);
        if (!d) { figureFindings.push(`${id}, figure ${f.id}: the infographic layer has no infographic ${f.ref}`); continue; }
        const p = F.problemsOf(d.G, 'infographic', d.id);
        figureFindings.push(...p.map((/** @type {string} */ x) => `${id}, figure ${f.id} (${f.ref} with ${f.things?.length} things overridden): ${x}`));
        if (!p.length) pages.push(igPages.pageOf(d.G, d.id, { embed: true }));
        derived += 1;
      } else {
        const GX = f.kind === 'infographic' ? (F.infographicOf(f.ref)?.G ?? F.G) : F.G;
        const p = F.problemsOf(GX, f.kind, f.ref);
        figureFindings.push(...p.map((/** @type {string} */ x) => `${id}, figure ${f.ref}: ${x}`));
        if (!p.length) (f.kind === 'sheet' ? igPages.sheetPageOf : igPages.pageOf)(GX, f.ref, { embed: true });
      }
      if (!f.size) figureFindings.push(`${id}, figure ${f.id}: its canvas could not be laid out, so its frame has no shape of its own`);
      figuresChecked += 1;
    }
  }
  report('figures', figureFindings, `${figuresChecked} figures (${derived} derived with a workspace's overrides), each the infographic layer's, each holding its checks, each page built`);

  // The review (which draws the parity live) and the refused page, in every theme, for the checks below.
  /** @type {string[]} */
  const others = [];
  for (const t of L.layer.themes.list) others.push(await reviewOf(L, { theme: t.id, figures: F }));
  others.push(refusedOf(L, Object.keys(L.workspaces)[0] ?? 'none', ['a finding']));

  // Nothing exists for a workspace but its data: the design holds its README, contracts (this layer's), data, tools, runtime and stylesheets, the
  // owner's examples it is drawn to (reference/), and no page or page data.
  const kept = new Set(['README.md', 'contracts', 'data', 'scripts', 'styles', 'reference']);
  const fileFindings = [];
  for (const name of fs.readdirSync(root)) if (!kept.has(name)) fileFindings.push(`${name}: the design keeps no page or page data; every page is built when it is asked for`);
  for (const name of fs.readdirSync(path.join(root, 'scripts'))) if (!/\.(mjs|js)$/.test(name)) fileFindings.push(`scripts/${name}: not a tool or the runtime`);
  for (const name of fs.readdirSync(path.join(root, 'styles'))) if (!name.endsWith('.css')) fileFindings.push(`styles/${name}: not a stylesheet`);
  if (fs.existsSync(path.join(root, 'contracts'))) for (const name of fs.readdirSync(path.join(root, 'contracts'))) if (!/\.draft\.schema\.json$/.test(name)) fileFindings.push(`contracts/${name}: not a draft contract`);
  const dirs = /** @type {string[]} */ ([].concat(L.layer.blocks, L.layer.workspaces, L.layer.choices, (L.layer.documents ?? []).map((/** @type {any} */ d) => d.folder)));
  const dataKept = new Set([...dirs.filter((d) => d.startsWith(`${rel}/data/`)).map((d) => path.basename(d)), 'layer.json', ...(root === DESIGN ? ['hooks.json'] : [])]);
  for (const name of fs.readdirSync(path.join(root, 'data'))) if (!dataKept.has(name)) fileFindings.push(`data/${name}: no contract holds it`);
  for (const dir of dirs) if (fs.existsSync(path.join(ROOT, dir))) for (const name of fs.readdirSync(path.join(ROOT, dir))) if (!name.endsWith('.json')) fileFindings.push(`${dir}/${name}: not a JSON document under its contract`);
  report('files', fileFindings, 'nothing for a workspace but its data');

  // The pages: no inline style and no inline script, as the app's CSP allows none.
  const cspFindings = [];
  for (const text of [...pages, ...others]) {
    if (/\sstyle="/.test(text)) cspFindings.push('a page carries a style attribute');
    if (/<style[\s>]/.test(text)) cspFindings.push('a page carries a style element');
    for (const m of text.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) if (m[2].trim() && !/type="application\/json"/.test(m[1])) cspFindings.push('a page carries an inline script');
    if (/\son[a-z]+="/.test(text)) cspFindings.push('a page carries an inline event handler');
  }
  report('pages', [...new Set(cspFindings)], `${pages.length + others.length} pages, no inline style or script`);

  // The runtime's hooks: exactly what it declares, every selector found in the pages.
  const hooks = L.hooks;
  const hookFindings = [];
  const used = scriptHooks(read(path.join(ROOT, hooks.script)));
  const declared = {
    selectors: new Set(hooks.selectors.map((/** @type {any} */ s) => s.selector)),
    toggled: new Set(hooks.toggledClasses.map((/** @type {any} */ t) => t.class)),
    containsChecks: new Set(hooks.checkedClasses.map((/** @type {any} */ t) => t.class)),
    readAttrs: new Set(hooks.readAttributes.map((/** @type {any} */ a) => a.attribute)),
    setAttrs: new Set(hooks.setAttributes.map((/** @type {any} */ a) => a.attribute)),
    setVars: new Set(hooks.customProperties.map((/** @type {any} */ p) => p.name)),
  };
  for (const key of /** @type {(keyof typeof declared)[]} */ (Object.keys(declared))) {
    for (const v of used[key]) if (!declared[key].has(v)) hookFindings.push(`${hooks.script} uses ${key} ${v}, which data/hooks.json does not declare`);
    for (const v of declared[key]) if (!used[key].has(v)) hookFindings.push(`data/hooks.json declares ${key} ${v}, which ${hooks.script} does not use`);
  }
  // A design whose pages load no runtime (data/layer.json scripts) holds no selector of it; the runtime's own text is held to its hooks all the same.
  const loadsRuntime = (L.layer.scripts ?? []).some((/** @type {string} */ s) => s === `/${hooks.script}`);
  const targets = pages.map((text) => renderedHookTargets(text));
  const markup = { classes: new Set(targets.flatMap((m) => [...m.classes])), ids: new Set(targets.flatMap((m) => [...m.ids])), attrs: new Set(targets.flatMap((m) => [...m.attrs])), tags: new Set(targets.flatMap((m) => [...m.tags])) };
  for (const selector of loadsRuntime ? declared.selectors : []) {
    const p = selectorParts(selector);
    const ok = p.classes.every((/** @type {string} */ c) => markup.classes.has(c) || declared.toggled.has(c)) && p.ids.every((/** @type {string} */ i) => markup.ids.has(i))
      && p.attrs.every((/** @type {string} */ a) => markup.attrs.has(a) || declared.setAttrs.has(a)) && p.tags.every((/** @type {string} */ t) => markup.tags.has(t));
    if (!ok) hookFindings.push(`${selector}: no page the layer builds has it`);
  }
  report('hooks', hookFindings, `${hooks.selectors.length} selectors, ${hooks.readAttributes.length} attributes read, ${hooks.setAttributes.length} set, each used and found`);

  // The stylesheets: every class the design's own style is drawn, and every class drawn is styled by them or by a stylesheet the page loads (the
  // infographic layer's own pages, built for derived figures, are its own stylesheet's and are left aside here).
  const own = pages.filter((text) => text.includes('<!-- built by designs/workspace-layer/'));
  const cssClasses = (/** @type {string} */ css) => new Set([...css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/url\([^)]*\)/g, '').matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1]));
  const sheet = (/** @type {string} */ s) => read(path.join(ROOT, s.replace(/^\/public\//, 'public/').replace(/^\//, '')));
  const ownSheets = /** @type {string[]} */ (L.layer.styles.filter((/** @type {string} */ s) => s.startsWith(L.base)));
  const ownCss = new Set(ownSheets.flatMap((s) => [...cssClasses(sheet(s))]));
  const loaded = new Set(L.layer.styles.filter((/** @type {string} */ s) => !s.startsWith(L.base)).flatMap((/** @type {string} */ s) => [...cssClasses(sheet(s))]));
  // A class an SVG animation sets on its part's own clock (animate attributeName="class": a circuit's part lit as the dot passes) is drawn too.
  const animatedClasses = (/** @type {string} */ text) => [...text.matchAll(/<animate\b[^>]*\battributeName="class"[^>]*>/g)]
    .flatMap((m) => (/\bvalues="([^"]*)"/.exec(m[0])?.[1] ?? '').split(/[;\s]+/).filter(Boolean));
  const drawn = new Set([...own, ...others].flatMap((text) => [...renderedClasses(text), ...animatedClasses(text)]));
  const toggled = new Set(L.hooks.toggledClasses.map((/** @type {any} */ t) => t.class));
  const styleFindings = [];
  for (const c of ownCss) if (!drawn.has(c) && !toggled.has(c)) styleFindings.push(`${ownSheets.join(', ')} styles .${c}, which no page draws and the runtime does not toggle`);
  for (const c of drawn) if (!ownCss.has(c) && !loaded.has(c)) styleFindings.push(`a page draws class ${c}, which no stylesheet it loads styles`);
  report('stylesheet', styleFindings, `${ownCss.size} classes, each drawn or toggled; every class drawn is styled`);

  // The words: every text node, tip and label a workspace's page says is one the data declares (the workspace's sources, read where they live, its
  // situation and decisions, or the layer's own words), read back from the page itself.
  const decode = (/** @type {string} */ s) => s.replaceAll('&amp;', '&').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&#39;', "'");
  const saidOn = (/** @type {string} */ html) => {
    const body = html.replace(/<svg class="wb-sprite"[\s\S]*?<\/svg>/, '').replace(/<head>[\s\S]*?<\/head>/, '');
    const texts = body.replace(/<[^>]+>/g, '\u0000').split('\u0000').map((t) => decode(t).trim()).filter(Boolean);
    const attrs = [...body.matchAll(/\s(?:title|aria-label)="([^"]*)"/g)].map((m) => decode(m[1]).trim()).filter(Boolean);
    return [...texts, ...attrs];
  };
  const layerWords = new Set();
  const gather = (/** @type {any} */ v) => { if (typeof v === 'string') layerWords.add(v); else if (v && typeof v === 'object') Object.values(v).forEach(gather); };
  gather(L.words);
  // The theme switch's words are the layer's themes, declared there (data/layer.json themes).
  gather(L.layer.themes.list.map((/** @type {any} */ t) => t.label));
  const wordFindings = [];
  let said = 0;
  for (const id of holding) {
    const declared = [...wordsOf.get(id) ?? [], ...layerWords];
    for (const t of L.layer.themes.list) {
      for (const node of saidOn(workspacePageOf(L, id, { theme: t.id, figures: F }).html)) {
        said += 1;
        if (!declared.some((w) => w.includes(node))) wordFindings.push(`${id} (${t.id}) says “${node.slice(0, 60)}”, which no data declares`);
      }
    }
  }
  report('words', [...new Set(wordFindings)], `${said} words read back from the pages, each one the data declares`);

  // The impact: in a workspace that declares signals, every input reaches the telemetry and the experience (a signal follows from it and a tile
  // draws what follows), at the defaults, from the declarations alone (scripts/impact.mjs).
  const impactFindings = [];
  let traced = 0;
  for (const id of holding) {
    const ws = effective(L, L.workspaces[id]).ws;
    if (!ws.signals) continue;
    const { impact } = renderWorkspace(L, id, { figures: F });
    for (const r of impact.inputs) {
      traced += 1;
      // A switch is a view's option (a Reveal flow), not data flowing through the platform: it must reach a tile when on or off, and no signal.
      if (ws.inputs[r.name]?.kind === 'switch') {
        const on = renderWorkspace(L, id, { figures: F, inputs: { [r.name]: 'on' } }).impact.inputs.find((/** @type {any} */ x) => x.name === r.name);
        if (!r.views.length && !on?.views.length) impactFindings.push(`${id}: ${r.label} (${r.name}) reaches no tile, on or off`);
        continue;
      }
      if (!r.signals.length) impactFindings.push(`${id}: ${r.label} (${r.name}) reaches no signal`);
      if (!r.views.length) impactFindings.push(`${id}: ${r.label} (${r.name}) reaches no tile`);
      // Icons are the guides: everything the map draws for the row carries its icon (AGENTS.md rule 6).
      for (const x of [r, ...r.configuration, ...r.signals, ...r.derived, ...r.views]) if (!x.glyph && !x.mark && !x.picture) impactFindings.push(`${id}: ${x.label} (${x.kind ?? 'input'} ${x.name}) is drawn as a guide without an icon`);
    }
  }
  report('impact', impactFindings, `${traced} inputs, each reaching a signal and a tile through the configuration, everything on the map with its icon`);

  // The reports: each workspace's report builds at the defaults, as HTML and as Markdown, every section with its heading, and the HTML carries no script.
  const reportFindings = [];
  let reports = 0;
  const reportCss = cssClasses(read(path.join(ROOT, L.layer.report.style)));
  /** @type {Set<string>} */
  const reportDrawn = new Set();
  for (const id of holding) {
    try {
      const r = reportOf(L, id, { figures: F }), html = reportHtml(L, r), md = reportMarkdown(L, r);
      for (const c of renderedClasses(html)) { reportDrawn.add(c); if (!reportCss.has(c)) reportFindings.push(`${id}: its report draws class ${c}, which ${L.layer.report.style} does not style`); }
      if (/<script[\s>]/.test(html)) reportFindings.push(`${id}: its report carries a script`);
      for (const s of r.sections) if (!s.heading) reportFindings.push(`${id}: a section of its report has no heading`);
      if (!md.startsWith('# ')) reportFindings.push(`${id}: its Markdown report has no title`);
      reports += 1;
    } catch (e) { reportFindings.push(`${id}: its report does not build: ${/** @type {Error} */ (e).message}`); }
  }
  // The report's stylesheet is held to its reports where it lives (the layer's own root); a design built on the layer holds only that what its reports draw is styled.
  if (reports && L.layer.report.style.startsWith(`${rel}/`)) for (const c of reportCss) if (!reportDrawn.has(c)) reportFindings.push(`${L.layer.report.style} styles .${c}, which no report draws`);
  report('reports', reportFindings, `${reports} reports, each built as HTML and Markdown at the defaults, each class styled`);

  // Parity: a workspace that names a page of the app's draws the same markup as that page, as the app's own view draws it now, figures aside.
  const parityFindings = [];
  let compared = 0;
  for (const id of holding) {
    const ws = L.workspaces[id];
    if (!ws.parity) continue;
    const today = await todayOf(L, ws);
    if (!today.body) { parityFindings.push(`${id}: the app's ${ws.parity.view} drew no .wb-page body`); continue; }
    const a = comparable(today.body, ''), b = comparable(`<div class="wb-page wb-ls-page">${renderWorkspace(L, id, { theme: 'dark', figures: F }).html}</div>`, new URL(L.layer.app).origin);
    const diff = compare(a, b);
    if (diff) parityFindings.push(`${id}: differs from the app's ${ws.parity.view} at character ${diff.at}\n    today: ${diff.today}\n    here:  ${diff.here}`);
    compared += 1;
    others.push(todayPageOf(L, id, today.body));
  }
  report('parity', parityFindings, `${compared} workspaces draw the app's own page, the same markup figures aside`);

  console.log(`${found ? `${found} found` : 'everything holds'} in ${((Date.now() - started) / 1000).toFixed(1)} s`);
  return found;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const args = process.argv.slice(2), at = args.indexOf('--design');
  const found = await check(at >= 0 ? path.join(ROOT, 'designs', args[at + 1]) : DESIGN);
  process.exit(found ? 1 : 0);
}
