// @ts-check
/**
 * The parity check of sfx-platform's web and desktop apps, as this design draws it, with no browser, no estate and nothing of sfx-platform read:
 *
 *   1. The navigation's own rules no schema can say: no two places or sections share a name or a glyph; every place opens on one of its own
 *      sections; every trail action, bar command and phone tab names something the navigation declares; every command's group is one of its groups.
 *   2. Each shell adds only its frame and carriers: every item of its application menu is one of the navigation's commands, one of its own roles or
 *      adds, or the places; every add stands in the account slot.
 *   3. What each observed page must show, from the navigation alone (expectedOf): its title, bar, places, sections, trail, the switch between a
 *      place's views and the run strip over them, every command where the navigation homes it with its keys, the theme, the account, the status
 *      bar and the sign-in sheet, as facts in words.
 *   4. What this design's own pages show (observedOf): each page drawn in each app's frame by the workspace layer's renderer, signed in, with the
 *      palette open and signed out, and its facts read back from the data-pp-* attributes the shell's block types draw. The same facts the build's
 *      one observation helper records from each app's page in sfx-platform, under contracts/observed.draft.schema.json.
 *   5. Today's two apps, as data/today records them from sfx-platform's source, held to the same facts.
 *
 * It lays out what the screens draw: the parity check's matrix (data/drift/drift.json), the page each place and section stands as in the one shell
 * (data/surface/pages.json: its body, title, address, trail and head, from the navigation), the identity map the pages light their current part by
 * (data/surface/select.json), the desktop's application menu with each item's words and keys (data/surface/menus.json), and the run strip each
 * view of a place holds, from the run's own timeline as the capability experience design keeps it (data/surface/strip.json). With --check it writes
 * nothing, says which differs from what is kept, and fails when a rule is broken or a page of this design drifts in either app.
 *
 *   node designs/sfx-platform-web-desktop-application-parity/scripts/parity.mjs [--check]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const json = (/** @type {string} */ rel) => JSON.parse(fs.readFileSync(path.join(DESIGN, 'data', rel), 'utf8'));
const text = (/** @type {unknown} */ doc) => `${JSON.stringify(doc, null, 1)}\n`;
const fill = (/** @type {string} */ t, /** @type {Record<string, string>} */ r) => t.replace(/\{([a-z]+)\}/g, (m, k) => r[k] ?? m);
const unescape = (/** @type {string} */ s) => s.replaceAll('&quot;', '"').replaceAll('&#39;', "'").replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');
const CLIENTS = /** @type {const} */ (['web', 'desktop']);

/** Everything the check reads: the navigation, the two shells, today's two records and the design's own words. */
export function sources() {
  return {
    nav: json('navigation/navigation.json'),
    shells: { web: json('shells/web.json'), desktop: json('shells/desktop.json') },
    today: { web: json('today/web.json'), desktop: json('today/desktop.json') },
    surface: json('surface/surface.json'),
    shell: json(`workspaces/${json('surface/surface.json').workspace}.json`),
  };
}

// ------------------------------------------------------------------------------------------------------------------------- 1, 2: the rules

/** What the navigation and the shells break of the rules no schema can say, one sentence each. @param {ReturnType<typeof sources>} S */
export function rulesOf(S) {
  const { nav, shells } = S, found = [];
  const places = new Map(nav.places.map((/** @type {any} */ p) => [p.id, p])), commands = new Map(nav.commands.map((/** @type {any} */ c) => [c.id, c]));
  /** @type {Map<string, string>} */ const labels = new Map(), glyphs = new Map();
  const members = nav.places.flatMap((/** @type {any} */ p) => [{ what: `place ${p.id}`, ...p }, ...(p.sections ?? []).map((/** @type {any} */ s) => ({ what: `section ${p.id}/${s.id}`, ...s }))]);
  for (const m of members) {
    const l = m.label.toLowerCase();
    if (labels.has(l)) found.push(`navigation: ${m.what} is named ${m.label}, as ${labels.get(l)} is`); else labels.set(l, m.what);
    if (glyphs.has(m.glyph)) found.push(`navigation: ${m.what} wears the glyph ${m.glyph}, as ${glyphs.get(m.glyph)} does`); else glyphs.set(m.glyph, m.what);
  }
  for (const p of nav.places) if (p.sections && !p.sections.some((/** @type {any} */ s) => s.id === p.section)) found.push(`navigation: place ${p.id} opens on ${p.section}, which is none of its sections`);
  for (const p of nav.places) if (p.views && p.views.items[0].id !== p.view) found.push(`navigation: place ${p.id} opens on ${p.view}, which is not its first view`);
  if (!places.has(nav.product.home)) found.push(`navigation: the brand opens ${nav.product.home}, which is no place`);
  for (const t of nav.phone.tabs) if (!places.has(t)) found.push(`navigation: the phone's tab ${t} is no place`);
  for (const a of nav.trail.actions) if (commands.get(a)?.home !== 'trail') found.push(`navigation: the trail's action ${a} is no command the trail homes`);
  for (const s of nav.bar) if (s.command && !commands.has(s.command)) found.push(`navigation: the bar's ${s.id} runs ${s.command}, which is no command`);
  const groups = new Set(nav.groups.map((/** @type {any} */ g) => g.id));
  for (const c of nav.commands) if (!groups.has(c.group)) found.push(`navigation: command ${c.id} is in group ${c.group}, which is none of its groups`);
  for (const client of CLIENTS) {
    const sh = shells[client], roles = new Set((sh.roles ?? []).map((/** @type {any} */ r) => r.id)), adds = new Set(sh.adds.map((/** @type {any} */ a) => a.id));
    if (sh.client !== client) found.push(`shells/${client}.json says it is ${sh.client}`);
    for (const m of sh.menu ?? []) for (const it of m.items) {
      if (it.command && !commands.has(it.command)) found.push(`shells/${client}.json menu ${m.label}: ${it.command} is none of the navigation's commands`);
      if (it.role && !roles.has(it.role)) found.push(`shells/${client}.json menu ${m.label}: ${it.role} is none of its roles`);
      if (it.add && !adds.has(it.add)) found.push(`shells/${client}.json menu ${m.label}: ${it.add} is none of its adds`);
    }
    for (const a of sh.adds) if (commands.has(a.id) || places.has(a.id)) found.push(`shells/${client}.json adds ${a.id}, which the navigation already declares`);
  }
  // The one shell's pages are the navigation's places and sections, in its order: a place added there is a page the shell draws.
  const have = (S.shell.inputs?.page?.options ?? []).map((/** @type {any} */ o) => o.id).join(', '), want = Object.keys(pagesOf(S).pages).join(', ');
  if (have !== want) found.push(`workspaces/${S.surface.workspace}.json: its page choices are ${have || 'none'}, the navigation's places and sections are ${want}`);
  // A page another design draws whole is a page of the one shell, held from a design served beside this one; an observed page held is held there.
  const keys = new Set(Object.keys(pagesOf(S).pages)), served = (json('layer.json').beside ?? []).map((/** @type {any} */ b) => b.served);
  for (const [key, src] of Object.entries(S.surface.held ?? {})) {
    if (!keys.has(key)) found.push(`surface held: ${key} is no page of the one shell (its pages are ${[...keys].join(', ')})`);
    if (!served.some((/** @type {string} */ b) => String(src).startsWith(b))) found.push(`surface held: ${key} is held from ${src}, which no design beside this one serves (data/layer.json beside)`);
  }
  for (const o of S.surface.observe) if (o.body === 'held' && !S.surface.held?.[keyOf(o.place, o.section ?? o.view)]) found.push(`surface observe: ${o.id} is held, and surface held names no page at ${keyOf(o.place, o.section ?? o.view)}`);
  // What the experience watches is the run, or each capability the experience design holds a UI/UX contract for.
  const watching = (S.shell.inputs?.xcap?.options ?? []).map((/** @type {any} */ o) => o.id).join(', '), watched = Object.keys(pagesOf(S).watch).join(', ');
  if (watching !== watched) found.push(`workspaces/${S.surface.workspace}.json: its xcap choices are ${watching || 'none'}, the experience's are ${watched}`);
  return found;
}

// ------------------------------------------------------------------------------------------------------------------------- 3: the facts expected

/** The facts a page shows, by fact id, in the order the check lists them; null where a fact is not on that page. @param {ReturnType<typeof sources>} S @param {any} page */
export function expectedOf(S, page) {
  const { nav } = S, place = nav.places.find((/** @type {any} */ p) => p.id === page.place), cmd = (/** @type {string} */ id) => nav.commands.find((/** @type {any} */ c) => c.id === id);
  /** @type {Record<string, string|null>} */ const f = {};
  f.title = fill(nav.product.title, { subject: page.subject, place: place.label });
  f.bar = nav.bar.map((/** @type {any} */ s) => s.label).join(' · ');
  const main = nav.places.filter((/** @type {any} */ p) => p.group === 'main'), foot = nav.places.filter((/** @type {any} */ p) => p.group === 'foot');
  f.places = placesWords(main.map((/** @type {any} */ p) => p.label), foot.map((/** @type {any} */ p) => p.label));
  f.current = place.label;
  for (const p of nav.places) f[`place-${p.id}`] = placeWords(p.group, p.label, p.glyph);
  for (const p of nav.places) for (const s of p.sections ?? []) f[`section-${s.id}`] = p.id === place.id ? `${s.label} · ${s.glyph}` : null;
  f.trail = `from ${place.label} · ${nav.trail.actions.map((/** @type {string} */ a) => cmd(a).label).join(', ')}`;
  f.switch = place.views ? `trail · ${place.views.items.map((/** @type {any} */ v) => v.label).join(', ')}` : null;
  f.strip = place.strip ? `${place.strip.label} · ${place.strip.controls.map((/** @type {any} */ c) => c.label).join(', ')}` : null;
  f.dock = `${nav.dock.label} · panel ${nav.dock.panel} · ${cmd('agent').label}`;
  for (const c of nav.commands) f[`command-${c.id}`] = `${c.home} · ${c.keys?.pc ?? 'no key'}`;
  f.theme = `bar · ${nav.theme.options.map((/** @type {any} */ o) => o.label).join(', ')}`;
  f.account = `bar · ${nav.commands.filter((/** @type {any} */ c) => c.home === 'account').map((/** @type {any} */ c) => c.label).join(', ')}`;
  f.status = `status bar · ${nav.status.map((/** @type {any} */ s) => s.label).join(', ')}`;
  f.sheet = `a sheet over the shell · ${[nav.session.sheet.choose, nav.session.sheet.title, nav.session.sheet.local].join(', ')}`;
  return f;
}
const placesWords = (/** @type {string[]} */ main, /** @type {string[]} */ foot) => `rail · ${main.join(', ')} · foot: ${foot.join(', ')}`;
const placeWords = (/** @type {string} */ group, /** @type {string} */ label, /** @type {string} */ glyph) => `${group === 'foot' ? 'rail foot' : 'rail'} · ${label} · ${glyph}`;

// ------------------------------------------------------------------------------------------------------------------------- 4: the facts observed

/** Every element of a page that carries a data-pp-* attribute, with all its attributes, in document order. @param {string} html */
export function marked(html) {
  const out = [];
  for (const m of html.matchAll(/<([a-z0-9]+)\b([^>]*\bdata-pp-[^>]*)>/g)) {
    /** @type {Record<string, string>} */ const a = { tag: m[1] };
    for (const x of m[2].matchAll(/([a-z][a-z0-9-]*)(?:="([^"]*)")?/g)) a[x[1]] = unescape(x[2] ?? '');
    out.push(a);
  }
  return out;
}

/** The facts one page shows, read from what it draws: signed in, with the palette open, and signed out (where its sign-in is). @param {ReturnType<typeof sources>} S @param {any} page @param {{ in: string, palette: string, out: string }} html */
export function observedOf(S, page, html) {
  const { nav } = S, on = marked(html.in), pal = marked(html.palette), out = marked(html.out);
  /** @type {Record<string, string|null>} */ const f = {};
  f.title = on.find((a) => a['data-pp-title'])?.['data-pp-title'] ?? null;
  const bar = on.filter((a) => a['data-pp-bar']);
  f.bar = bar.length ? bar.map((a) => a['data-pp-label']).join(' · ') : null;
  const rail = on.filter((a) => a['data-pp-place']);
  f.places = rail.length ? placesWords(rail.filter((a) => a['data-pp-group'] === 'main').map((a) => a['data-pp-label']), rail.filter((a) => a['data-pp-group'] === 'foot').map((a) => a['data-pp-label'])) : null;
  f.current = rail.find((a) => 'aria-current' in a)?.['data-pp-label'] ?? null;
  for (const p of nav.places) { const a = rail.find((r) => r['data-pp-place'] === p.id); f[`place-${p.id}`] = a ? placeWords(a['data-pp-group'], a['data-pp-label'], a['data-pp-glyph']) : null; }
  const sections = on.filter((a) => a['data-pp-section']);
  for (const p of nav.places) for (const s of p.sections ?? []) { const a = sections.find((x) => x['data-pp-section'] === s.id); f[`section-${s.id}`] = a ? `${a['data-pp-label']} · ${a['data-pp-glyph']}` : null; }
  const steps = on.filter((a) => a['data-pp-step']), acts = on.filter((a) => a['data-pp-command'] && a['data-pp-where'] === 'trail');
  f.trail = steps.length ? `from ${steps[0]['data-pp-step']} · ${acts.map((a) => a['data-pp-label']).join(', ')}` : null;
  const views = on.filter((a) => a['data-pp-view']);
  f.switch = views.length ? `${views[0]['data-pp-where']} · ${views.map((a) => a['data-pp-view']).join(', ')}` : null;
  const strip = on.find((a) => a['data-pp-strip']);
  f.strip = strip ? `${strip['data-pp-strip']} · ${on.filter((a) => a['data-pp-control']).map((a) => a['data-pp-control']).join(', ')}` : null;
  const reached = [...on, ...pal, ...out].filter((a) => a['data-pp-command']);
  const dock = on.find((a) => a['data-pp-dock']);
  f.dock = dock ? `${dock['data-pp-dock']} · panel ${dock['data-pp-panel']} · ${on.find((a) => a['data-pp-bar'] === 'agent')?.['data-pp-label'] ?? 'no Agent in the bar'}` : null;
  for (const c of nav.commands) {
    const all = reached.filter((a) => a['data-pp-command'] === c.id);
    const at = all.find((a) => a['data-pp-where'] === c.home) ?? all.find((a) => a['data-pp-where'] !== 'palette') ?? all[0];
    f[`command-${c.id}`] = at ? `${at['data-pp-where']} · ${at['data-pp-keys'] || 'no key'}` : null;
  }
  const theme = on.find((a) => a['data-pp-command'] === 'theme'), options = on.filter((a) => a['data-pp-theme']);
  f.theme = theme ? `${theme['data-pp-where']} · ${options.map((a) => a['data-pp-theme']).join(', ')}` : null;
  const account = on.filter((a) => a['data-pp-command'] && a['data-pp-where'] === 'account');
  f.account = account.length && on.some((a) => a['data-pp-bar'] === 'account') ? `bar · ${account.map((a) => a['data-pp-label']).join(', ')}` : null;
  const status = on.filter((a) => a['data-pp-status']);
  f.status = status.length ? `status bar · ${status.map((a) => a['data-pp-label']).join(', ')}` : null;
  const sheet = out.filter((a) => a['data-pp-sheet']);
  f.sheet = sheet.length ? `a sheet over the shell · ${sheet.map((a) => a['data-pp-label']).join(', ')}` : null;
  return f;
}

/** This design's pages, drawn in each app's frame by the workspace layer's renderer, and what each shows. @param {ReturnType<typeof sources>} S */
export async function designedOf(S) {
  const { loadLayer } = await import('../../workspace-layer/scripts/layer.mjs');
  const { renderWorkspace } = await import('../../workspace-layer/scripts/render.mjs');
  const { figuresOf } = await import('../../workspace-layer/scripts/figures.mjs');
  const L = loadLayer(DESIGN), theme = L.layer.themes.default, ws = S.surface.workspace, figures = figuresOf();
  /** @type {Record<string, Record<string, Record<string, string|null>>>} */ const out = {};
  /** @type {string[]} */ const found = L.found.map((f) => `layer: ${f}`);
  for (const page of S.surface.observe) for (const client of CLIENTS) {
    if (!L.workspaces[ws]) { found.push(`surface workspace: there is no workspace ${ws}`); (out[page.id] ??= {})[client] = {}; continue; }
    const draw = (/** @type {string} */ state) => {
      // Signed in, the agent's dock is open: the check reads it beside the page.
      const d = renderWorkspace(L, ws, { theme, inputs: { client, state, page: keyOf(page.place, page.section ?? page.view), ...(state === 'in' ? { dock: 'open' } : {}) }, figures });
      for (const f of d.findings) found.push(`${ws} at ${page.id} (${client}, ${state}): ${f}`);
      return d.html;
    };
    (out[page.id] ??= {})[client] = observedOf(S, page, { in: draw('in'), palette: draw('palette'), out: draw('signed-out') });
  }
  return { observed: out, found };
}

/**
 * The dock is the shell's on every view: a panel the shell declares (the panels block, under the shared splitter's contract) whose selector is the
 * panel the shell draws, drawn open beside every page of the one shell, and the bar's Agent on each. @param {ReturnType<typeof sources>} S
 */
export async function dockedOf(S) {
  const { loadLayer } = await import('../../workspace-layer/scripts/layer.mjs');
  const { renderWorkspace } = await import('../../workspace-layer/scripts/render.mjs');
  const { figuresOf } = await import('../../workspace-layer/scripts/figures.mjs');
  const L = loadLayer(DESIGN), ws = S.surface.workspace, figures = figuresOf(), found = [];
  const panel = L.workspaces[ws]?.blocks.filter((/** @type {any} */ b) => b.block === 'panels').flatMap((/** @type {any} */ b) => b.panels).find((/** @type {any} */ p) => p.id === S.nav.dock.panel);
  if (!panel) return [`dock: the shell declares no panel ${S.nav.dock.panel}, so nothing sizes the dock`];
  const cls = [...panel.selector.replace(/:not\([^)]*\)/g, '').matchAll(/\.([\w-]+)/g)].map((m) => m[1]);
  for (const page of Object.keys(pagesOf(S).pages)) {
    const html = renderWorkspace(L, ws, { theme: L.layer.themes.default, inputs: { client: 'web', page, dock: 'open' }, figures }).html, on = marked(html);
    const drawn = new Set([...html.matchAll(/\sclass="([^"]*)"/g)].flatMap((m) => m[1].split(/\s+/)));
    if (!on.some((a) => a['data-pp-dock'])) found.push(`dock: the page ${page} draws no dock when it is open`);
    else if (!cls.every((c) => drawn.has(c))) found.push(`dock: the page ${page} draws its dock outside its panel ${panel.selector}`);
    if (!on.some((a) => a['data-pp-bar'] === 'agent' && a['data-pp-command'] === 'agent')) found.push(`dock: the page ${page} has no Agent in its bar`);
  }
  console.log(`dock: open beside every one of the ${Object.keys(pagesOf(S).pages).length} pages, in its panel ${panel.id}, with Agent in the bar${found.length ? `; ${found.length} found` : ''}`);
  return found;
}

// ------------------------------------------------------------------------------------------------------------------------- the matrix

/** A cell: what one app's page shows of one fact, and whether it holds. @param {string|null} expected @param {string|null} value */
const stateOf = (expected, value) => (expected === null ? 'na' : value === null || value === undefined ? 'missing' : value === expected ? 'holds' : 'drifts');

/** The kind of a fact, by its id. @param {string} id */
const kindOf = (id) => (/^(place|section|command)-/.test(id) ? id.split('-')[0] : id);

/** The parity check's matrix: every fact, its expected words, and each app's page's cell today and as designed. @param {ReturnType<typeof sources>} S @param {Awaited<ReturnType<typeof designedOf>>['observed']} designed */
export function matrixOf(S, designed) {
  const { nav, surface, today } = S, pages = surface.observe;
  const expected = Object.fromEntries(pages.map((/** @type {any} */ p) => [p.id, expectedOf(S, p)]));
  // A fact no observed page shows (a section of a place neither page is in) is no row of the check.
  const ids = Object.keys(expected[pages[0].id]).filter((id) => pages.some((/** @type {any} */ p) => expected[p.id][id] !== null));
  const columns = CLIENTS.flatMap((client) => pages.map((/** @type {any} */ p) => ({ id: `${client}-${p.id}`, client, page: p.id, label: `${S.shells[client].label} · ${p.label}`, glyph: S.shells[client].glyph })));
  const member = (/** @type {string} */ id) => {
    const [kind, ...rest] = id.split('-'), key = rest.join('-');
    if (kind === 'place') return nav.places.find((/** @type {any} */ p) => p.id === key);
    if (kind === 'command') return nav.commands.find((/** @type {any} */ c) => c.id === key);
    if (kind === 'section') { for (const p of nav.places) { const s = (p.sections ?? []).find((/** @type {any} */ x) => x.id === key); if (s) return { ...s, place: p.label }; } }
    return null;
  };
  const groupOf = { title: 'frame', bar: 'frame', places: 'places', current: 'places', place: 'places', section: 'sections', trail: 'trail', switch: 'trail', strip: 'strip', dock: 'dock', command: 'commands', theme: 'session', account: 'session', sheet: 'session', status: 'status' };
  /** @type {Record<string, any>} */ const facts = {};
  const counts = { today: { cells: 0, holds: 0, drifts: 0, missing: 0, web: 0, desktop: 0 }, designed: { cells: 0, holds: 0, drifts: 0, missing: 0, web: 0, desktop: 0 } };
  for (const id of ids) {
    const kind = kindOf(id), k = surface.kinds[kind], m = member(id);
    const fact = {
      kind, group: /** @type {any} */ (groupOf)[kind],
      label: fill(k.label, { label: m?.label ?? '', place: m?.place ?? '' }), glyph: m?.glyph ?? k.glyph,
      expected: Object.fromEntries(pages.map((/** @type {any} */ p) => [p.id, expected[p.id][id]])),
      today: /** @type {Record<string, any>} */ ({}), designed: /** @type {Record<string, any>} */ ({}),
    };
    for (const col of columns) {
      const want = expected[col.page][id], rec = today[col.client].pages[col.page].facts[id];
      const t = { state: stateOf(want, rec?.value ?? null), value: rec?.value ?? null, ...(rec?.where ? { where: rec.where } : {}), ...(rec?.note ? { note: rec.note } : {}) };
      const d = { state: stateOf(want, designed[col.page][col.client][id] ?? null), value: designed[col.page][col.client][id] ?? null };
      fact.today[col.id] = t; fact.designed[col.id] = d;
      for (const [mode, cell] of /** @type {const} */ ([['today', t], ['designed', d]])) {
        if (cell.state === 'na') continue;
        counts[mode].cells += 1; counts[mode][/** @type {'holds'|'drifts'|'missing'} */ (cell.state)] += 1;
        if (cell.state !== 'holds') counts[mode][col.client] += 1;
      }
    }
    facts[id] = fact;
  }
  const groups = Object.keys(surface.groups).map((g) => ({ id: g, facts: ids.filter((id) => facts[id].group === g) }));
  const first = Object.fromEntries(['today', 'designed'].map((mode) => [mode, ids.find((id) => Object.values(facts[id][mode]).some((c) => c.state !== 'holds' && c.state !== 'na')) ?? ids[0]]));
  return {
    $schema: '../../contracts/drift.draft.schema.json',
    about: `The parity check, laid out by scripts/parity.mjs: every navigation fact the observed pages show (${pages.map((/** @type {any} */ p) => p.label).join(', ')}), what the navigation says each must be, and what the web and the desktop show of it, today (data/today, read from sfx-platform's source) and as this design draws it (observed from its own pages in each app's frame).`,
    read: today.web.read,
    span: columns.length, columns, counts, groups, first, facts,
  };
}

// ------------------------------------------------------------------------------------------------------------------------- what the pages draw by

/** A page's key in the one shell: its place, or its place and section. @param {string} place @param {string|undefined|null} section */
const keyOf = (place, section) => (section ? `${place}-${section}` : place);

/**
 * The page each place and section stands as in the one shell, keyed <place> (a place on its own, which stands as the section it opens on) or
 * <place>-<section>: the body drawn in it (a page the parity check observes, else the place's head), its subject for the title, its address after the
 * origin, the link that opens it here, the trail's steps from the place, and its head. @param {ReturnType<typeof sources>} S
 */
export function pagesOf(S) {
  const { nav, surface } = S;
  /** @type {Record<string, any>} */ const out = {};
  const link = (/** @type {string} */ place, /** @type {string|undefined} */ section) => `${surface.workspace}?page=${keyOf(place, section)}&`;
  for (const p of nav.places) {
    // A place's pages are its sections, or its views (each its own address), or the place alone; on its own it stands as the one it opens on.
    const sections = p.sections ?? [], views = p.views?.items ?? [], subs = sections.length ? sections : views;
    for (const s of [null, ...subs]) {
      const open = s ?? subs.find((/** @type {any} */ x) => x.id === (p.section ?? p.view)) ?? null;
      const seen = surface.observe.find((/** @type {any} */ o) => o.place === p.id && (o.section ?? o.view ?? null) === (open?.id ?? null));
      // A page another design draws whole is held in the shell's frame: its body is held, and its frame that design's own page.
      const held = surface.held?.[keyOf(p.id, open?.id)];
      out[keyOf(p.id, s?.id)] = {
        place: p.id, section: sections.length ? open.id : 'none', view: views.length ? open.id : 'none', body: seen?.body ?? (held ? 'held' : 'head'), ...(held ? { frame: held } : {}),
        subject: seen?.title ?? open?.title ?? p.title,
        path: `${views.length ? open.address.slice(1) : fill(p.address, { section: open?.id ?? '' }).slice(1)}${seen?.query ?? ''}`,
        href: link(p.id, open?.id),
        steps: [{ label: p.label, glyph: p.glyph, href: link(p.id, undefined) }, ...(open ? [{ label: open.label, glyph: open.glyph, href: link(p.id, open.id) }] : [])],
        head: { eyebrow: p.label, glyph: open?.glyph ?? p.glyph, title: open?.title ?? p.title, about: open?.about ?? p.about, note: surface.words[seen?.note ?? 'places-note'] },
      };
    }
  }
  // What the experience watches, read where the capability experience design keeps it (the shell's own reads name the files): the run its
  // objective page plays, and each capability it holds a UI/UX contract for.
  const ROOT = path.resolve(DESIGN, '..', '..'), read = (/** @type {string} */ rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
  const run = read(S.shell.reads.objective.file).top[0], dir = path.join(ROOT, S.shell.reads.experiences.folder);
  /** @type {Record<string, any>} */ const watch = { none: { query: `run=${surface.example.run}`, subject: run.title, label: run.title, glyph: run.glyph } };
  for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.json')).sort()) {
    const id = path.basename(f, '.json'), c = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).component;
    watch[id] = { query: `cap=${id}`, subject: c.title, label: c.title, glyph: c.glyph };
  }
  return {
    $schema: '../../contracts/surface.draft.schema.json',
    about: 'The page each place, section and view stands as in the one shell, laid out by scripts/parity.mjs from the navigation and the pages the parity check observes: its body, its subject for the title, its address after the origin, the link that opens it here, the trail from its place and its head; and what the experience watches, from the capability experience design.',
    pages: out, watch,
  };
}

/**
 * The run strip each view of a place holds (data/surface/strip.json), keyed by the view and the input it follows: the console by its capability,
 * the experience by what it watches. The run is the example's, read from its timeline as the capability experience design keeps it: the clock
 * plays the steps of the capability's first execution in it, each a mark where the step began, out of 1000 across that execution, opening the
 * console at that step where this design holds the capability's circuit. A capability the run never executed holds no run. @param {ReturnType<typeof sources>} S
 */
export function stripsOf(S) {
  const { surface } = S, W = surface.strip, ROOT = path.resolve(DESIGN, '..', '..'), read = (/** @type {string} */ rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
  const run = read(`${path.dirname(S.shell.reads.experiences.folder)}/timelines/${surface.example.run}.json`);
  const circuits = Object.fromEntries(S.shell.inputs.cap.options.map((/** @type {any} */ o) => [o.id, read(`${S.shell.reads.circuits.folder}/${o.id}.json`)]));
  const one = (/** @type {string} */ cap, /** @type {boolean} */ open) => {
    const e = run.executions.find((/** @type {any} */ x) => x.capability === cap), drawn = cap in circuits;
    if (!e) return { capability: cap, mode: 'live', blocked: { run: open ? null : 'no-capability', replay: 'no-run', pause: 'no-run', step: 'no-run', seek: 'no-run', live: 'following' }, x: null, at: null, marks: [] };
    const span = e.returned - e.admitted, steps = e.operations.map((/** @type {any} */ o, /** @type {number} */ i) => ({ o, n: i + 1, r: o.runs[0] })).filter((/** @type {any} */ s) => s.r);
    const marks = steps.map((/** @type {any} */ s) => ({
      n: s.n,
      label: fill(W.words.mark, { label: circuits[cap]?.components[`operation-${s.n}`]?.trail.at(-1).label ?? `${s.n} · ${s.o.id}`, state: W.states[s.r.disposition]?.label ?? s.r.disposition }),
      state: s.r.disposition, x: Math.round(((s.r.from - e.admitted) / span) * 1000), to: drawn ? `page=explorer-circuit&cap=${cap}&at=operation&n=${s.n}` : null,
    }));
    const mid = steps[Math.floor(steps.length / 2)];
    return {
      capability: cap, mode: 'replay',
      run: { short: run.short, state: e.disposition, about: fill(W.words['held-about'], { id: run.short }), to: drawn ? `page=explorer-circuit&cap=${cap}&at=observe` : null },
      blocked: { run: open ? null : 'no-capability', replay: null, pause: null, step: null, seek: null, live: null },
      x: marks[Math.floor(steps.length / 2)].x, at: fill(W.words.at, { at: ((mid.r.from - e.admitted) / 1000).toFixed(1), length: (span / 1000).toFixed(1) }), marks,
    };
  };
  const root = run.executions.find((/** @type {any} */ x) => x.parent === null).capability;
  return {
    $schema: '../../contracts/surface.draft.schema.json',
    about: `The run strip each view of a place holds, laid out by scripts/parity.mjs from run ${run.short}'s timeline as the capability experience design keeps it: the console's by its capability, the experience's by what it watches (none: the run itself, on its own capability).`,
    by: { circuit: 'cap', experience: 'xcap' },
    strips: {
      circuit: Object.fromEntries(Object.keys(circuits).map((cap) => [cap, one(cap, true)])),
      experience: Object.fromEntries(Object.keys(pagesOf(S).watch).map((k) => [k, k === 'none' ? one(root, false) : one(k, true)])),
    },
  };
}

/**
 * The agent's dock (data/surface/dock.json), as the shell draws it beside the page, laid out by circuit maintenance's own dock (its js/dock.js
 * dockViewOf and estateViewOf, its repairs by js/repair.js repairOf, proveRepair and repairPlanOf) over circuit maintenance's kept estate and specs,
 * read where that design keeps them: the world is its circuits as SEJ sources (worldOfCircuits), its words its surface's agent.repair. Each capability
 * the shell opens has the dock's steps on it: open (what its spec and SEJ disagree on), repairing (the agent writes every repair its recipes can and
 * proves each), approved (the person approves the repairs of one rule as one); then across the estate: estate (the rules' counts and a card for
 * each pattern), pattern (the person approves the pattern the agent proved on every capability). Answers the document and what breaks the dock's
 * rules: every repair approved, on one capability or as a pattern, holds. @param {ReturnType<typeof sources>} S
 */
export async function docksOf(S) {
  const CM = path.resolve(DESIGN, '..', 'circuit-maintenance'), at = (/** @type {string} */ rel) => import(pathToFileURL(path.join(CM, rel)).href);
  const [{ bundle }, dock, { specsOf }, { repairPlanOf, proveRepair }, { stripOfSources }, { findingsOf }] = await Promise.all(['scripts/bundle.mjs', 'js/dock.js', 'js/app.js', 'js/repair.js', 'js/sej-strip.js', 'js/model.js'].map(at));
  const D = bundle(), W = D.surface.agent.repair, SW = D.surface.panels.strip, specs = specsOf(D), found = /** @type {string[]} */ ([]);
  const world0 = dock.worldOfCircuits(D.circuits, { features: D.features, D }), E = { circuits: D.circuits, roles: [] };
  const blocked = (/** @type {string} */ k) => findingsOf(E, k, D).some((/** @type {any} */ f) => f.rule.severity === 'danger');
  const base = { recipes: D.repairs.recipes, specs, learned: D.repairs.learned ?? [], stable: D.repairs.stable, drafts: W.drafts, noStep: W.noStep, blocked };
  const json = (/** @type {any} */ v) => JSON.stringify(v, null, 2);
  const apply = (/** @type {any} */ world, /** @type {any[]} */ its) => its.reduce((w, it) => proveRepair(w, it.key, it.edits ?? it.repair.edits, { specs }).world, world);
  const changesOf = (/** @type {any} */ b, /** @type {any} */ a) => stripOfSources(b, a, { D }).changes.map((/** @type {any} */ ch) => ({
    kind: ch.before === null ? SW.added : ch.after === null ? SW.removed : SW.changedWord,
    where: ch.where ? `${SW[ch.where.word]}${ch.where.id === null ? '' : ` ${ch.where.id}`}` : '', at: ch.at,
    ...(ch.before === null ? {} : { before: json(ch.before) }), ...(ch.after === null ? {} : { after: json(ch.after) }),
  }));
  const rowOf = (/** @type {any} */ it, /** @type {string|null} */ to) => {
    const d = it.draft, done = it.state === 'approved', p = it.proof;
    return {
      id: it.id, rule: it.finding.rule, does: fill(it.repair.recipe?.does ?? '', it.finding.vars), state: it.state ?? 'found',
      ...(it.repair.edits.length ? { edits: json(it.repair.edits) } : {}),
      ...(p ? { proof: fill(W.proof, { cleared: String(p.cleared), raised: String(p.raised), fixtures: p.changed.length ? W.fixturesChanged : W.fixturesSame }), holds: p.holds } : {}),
      ...(it.repair.held && !d ? { held: fill(W.held, { why: D.repairs.held[it.repair.held] }) } : {}),
      ...(d ? { draft: d.words, from: fill(W.draft, { from: d.cites.length ? fill(W.fromExamples, { n: String(d.cites.length) }) : W.fromData }) } : {}),
      ...(done ? { done: W.approved } : to && it.repair.edits.length && !it.grouped ? { act: { label: it.state === 'proved' ? W.approve : W.start, glyph: it.state === 'proved' ? 'check' : 'route', to } } : {}),
    };
  };
  /** @type {Record<string, any>} */ const docks = {};
  for (const cap of S.shell.inputs.cap.options.map((/** @type {any} */ o) => o.id)) {
    if (!world0[cap]) { found.push(`dock: ${cap} is no capability circuit maintenance keeps`); continue; }
    const view = (/** @type {any} */ world, /** @type {any} */ state) => dock.dockViewOf(world, cap, { ...base, state });
    const v0 = view(world0, {}), writes = v0.items.filter((/** @type {any} */ x) => x.repair.edits.length);
    // The agent opens every repair its recipes write here: each proved on the capability's fixtures, those of one rule approved as one.
    const proved = Object.fromEntries(writes.map((/** @type {any} */ x) => [x.id, { ...x, state: 'proved' }])), v1 = view(world0, { items: proved });
    const world1 = apply(world0, writes), approved = Object.fromEntries(writes.map((/** @type {any} */ x) => [x.id, { ...x, state: 'approved' }])), v2 = view(world1, { items: approved });
    for (const x of writes) if (!x.proof?.holds) found.push(`dock: ${x.id} is approved and its proof does not hold`);
    const title = fill(W.title, { cap }), group = (/** @type {any} */ v) => v.groups.map((/** @type {any} */ g) => ({ label: fill(W.approveRule, { n: String(g.n) }), to: 'approved' }));
    docks[cap] = {
      open: { title, by: 'person', items: v0.items.map((/** @type {any} */ x) => rowOf(x, 'repairing')), groups: [] },
      repairing: { title, by: 'agent', items: v1.items.map((/** @type {any} */ x) => rowOf(x, 'approved')), groups: group(v1), changes: changesOf(world0[cap], world1[cap]) },
      approved: { title, by: 'person', items: v2.items.map((/** @type {any} */ x) => rowOf(x, null)), groups: [] },
    };
  }
  // Across the estate, after the repairs approved on the capability the shell opens first: each rule's counts, a card for each pattern with one
  // sample before and after, and the pattern the person approves, every repair of it that holds applied, those that fail left as exceptions.
  const first = Object.keys(docks)[0], R = { items: {}, done: {} };
  const worldA = apply(world0, dock.dockViewOf(world0, first, { ...base, state: {} }).items.filter((/** @type {any} */ x) => x.repair.edits.length));
  const estateOf = (/** @type {any} */ world, /** @type {any} */ state) => {
    const v = dock.estateViewOf(world, { ...base, state }), rule = (/** @type {string} */ r) => D.checks.rules.find((/** @type {any} */ x) => x.test?.spec === r);
    return {
      v, doc: {
        title: W.estate, counts: fill(W.counts, { caps: String(v.keys.length), entries: String(D.review.review.figures.entries), done: String(Object.values(v.done).reduce((/** @type {number} */ a, b) => a + Number(b), 0)), held: String(v.plan.items.length) }),
        note: W.submitNote, heads: W.rows,
        rows: Object.entries(v.plan.byRule).map(([r, b]) => ({ rule: r, found: b.found, proved: b.proved, auto: b.auto, held: b.held, done: v.done[r] ?? 0 })),
        cards: v.cards.filter((/** @type {any} */ c) => c.its.length).map((/** @type {any} */ c) => ({
          rule: c.rule, short: rule(c.rule)?.short ?? c.rule, glyph: D.kinds.kinds[rule(c.rule)?.kind]?.glyph ?? 'wand', label: fill(W.card, { n: String(c.its.length), caps: String(c.caps.length) }),
          totals: fill(W.totals, { holds: String(c.proved), fails: String(c.its.length - c.proved) }), holds: c.proved === c.its.length,
          caps: c.caps.slice(0, D.look.agent.checks * 2), more: c.caps.length > D.look.agent.checks * 2 ? fill(W.more, { n: String(c.caps.length - D.look.agent.checks * 2) }) : null,
          sample: fill(W.sample, { cap: c.sample.key }), changes: changesOf(c.sample.before, c.sample.after),
          ...(c.proved ? { act: { label: fill(W.autoAll, { n: String(c.proved) }), glyph: 'check', to: 'pattern' } } : {}),
        })),
        ...(v.blocked.length ? { blocked: fill(W.blocked, { n: String(v.blocked.length), caps: v.blocked.join(', ') }) } : {}),
      },
    };
  };
  const e1 = estateOf(worldA, R), card = e1.v.cards.find((/** @type {any} */ c) => c.its.length && c.proved);
  const its = card ? card.its.filter((/** @type {any} */ x) => x.holds) : [];
  // Each repair of the pattern is proved again on the estate as the ones before it left it, and holds there.
  const worldB = its.reduce((/** @type {any} */ w, /** @type {any} */ x) => { const p = proveRepair(w, x.key, x.edits, { specs }); if (!p.holds) found.push(`dock: ${x.id} is approved in the pattern ${card.rule} and does not hold`); return p.world; }, worldA);
  const e2 = estateOf(worldB, { ...R, done: card ? { [card.rule]: its.length } : {} });
  if (card && e2.v.cards.some((/** @type {any} */ c) => c.rule === card.rule && c.proved)) found.push(`dock: the pattern ${card.rule} is approved and a repair of it still stands proved`);
  return {
    found,
    doc: {
      $schema: '../../contracts/surface.draft.schema.json',
      about: "The agent's dock beside the page, laid out by scripts/parity.mjs with circuit maintenance's own dock (js/dock.js dockViewOf, estateViewOf) over that design's kept circuits and specs, its words that design's agent.repair: each capability the shell opens, found, repaired by the agent and approved; then across the estate, each rule's counts and pattern cards, and the pattern approved.",
      words: { ask: W.ask, estate: W.estate, before: SW.before, after: SW.after },
      docks, estate: { estate: { by: 'agent', ...e1.doc }, pattern: { by: 'person', ...e2.doc } },
    },
  };
}

/** The identity map the pages light their current part by: select/<a>/<b> is "true" where a is b. @param {ReturnType<typeof sources>} S @param {any} matrix */
export function selectOf(S, matrix) {
  const { nav, surface } = S;
  const names = new Set([
    ...Object.keys(surface.views), ...Object.keys(surface.states), 'browser', 'window', 'phone', 'wide', 'main', 'foot', 'head', 'held', ...CLIENTS,
    ...surface.observe.map((/** @type {any} */ o) => o.body),
    ...nav.places.flatMap((/** @type {any} */ p) => [p.id, ...(p.sections ?? []).map((/** @type {any} */ s) => s.id), ...(p.views?.items ?? []).map((/** @type {any} */ v) => v.id)]),
    ...nav.commands.map((/** @type {any} */ c) => c.id), ...nav.theme.options.map((/** @type {any} */ o) => o.id),
    ...Object.keys(surface.modes), ...Object.keys(surface.cells), ...Object.keys(surface.groups), ...Object.keys(surface.parts ?? {}),
    ...Object.keys(matrix.facts), ...matrix.columns.map((/** @type {any} */ c) => c.id), 'none', ...Object.keys(pagesOf(S).watch),
    ...Object.keys(surface.strip.modes), ...surface.strip.speeds.map((/** @type {any} */ v) => v.id), ...Object.keys(surface.dock.states),
  ]);
  return Object.fromEntries([...names].sort().map((n) => [n, { [n]: 'true' }]));
}

/** The desktop's application menu as its frame draws it: each item its command's, role's, place's or add's words, glyph and keys. @param {ReturnType<typeof sources>} S */
export function menusOf(S) {
  const { nav, shells } = S, sh = shells.desktop;
  const role = (/** @type {string} */ id) => sh.roles.find((/** @type {any} */ r) => r.id === id), add = (/** @type {string} */ id) => sh.adds.find((/** @type {any} */ a) => a.id === id);
  return {
    $schema: '../../contracts/surface.draft.schema.json',
    about: 'The desktop\'s application menu as its frame draws it, laid out by scripts/parity.mjs from data/shells/desktop.json: each item one of the navigation\'s commands, a role of the operating system, a place, or the desktop\'s own add.',
    desktop: sh.menu.map((/** @type {any} */ m) => ({
      label: m.label,
      items: m.items.flatMap((/** @type {any} */ it) => {
        if (it.command) { const c = nav.commands.find((/** @type {any} */ x) => x.id === it.command); return [{ kind: 'command', id: c.id, label: c.label, glyph: c.glyph, ...(c.keys ? { keys: c.keys.pc } : {}) }]; }
        if (it.role) { const r = role(it.role); return [{ kind: 'role', id: r.id, label: r.label, ...(r.keys ? { keys: r.keys.pc } : {}) }]; }
        if (it.add) { const a = add(it.add); return [{ kind: 'add', id: a.id, label: a.label, glyph: a.glyph }]; }
        return nav.places.map((/** @type {any} */ p) => ({ kind: 'place', id: p.id, label: p.label, glyph: p.glyph }));
      }),
    })),
  };
}

// ------------------------------------------------------------------------------------------------------------------------- run

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const check = process.argv.includes('--check'), S = sources(), found = rulesOf(S);
  // What the pages read must exist before they are drawn: the map and the menu come from the data alone; the matrix's first version is laid
  // out from an empty observation, then again from what the pages draw.
  const menus = menusOf(S), pages = pagesOf(S);
  const placeholder = matrixOf(S, Object.fromEntries(S.surface.observe.map((/** @type {any} */ p) => [p.id, { web: {}, desktop: {} }])));
  const select = selectOf(S, placeholder);
  const docks = await docksOf(S);
  found.push(...docks.found);
  const laid = /** @type {[string, unknown][]} */ ([['surface/menus.json', menus], ['surface/pages.json', pages], ['surface/select.json', select], ['surface/strip.json', stripsOf(S)], ['surface/dock.json', docks.doc]]);
  if (!check) for (const [rel, doc] of laid) fs.writeFileSync(path.join(DESIGN, 'data', rel), text(doc));
  if (!check && !fs.existsSync(path.join(DESIGN, 'data/drift/drift.json'))) { fs.mkdirSync(path.join(DESIGN, 'data/drift'), { recursive: true }); fs.writeFileSync(path.join(DESIGN, 'data/drift/drift.json'), text(placeholder)); }
  const { observed, found: drawn } = await designedOf(S);
  found.push(...drawn, ...await dockedOf(S));
  const matrix = matrixOf(S, observed);
  laid.push(['drift/drift.json', matrix]);
  for (const id of Object.keys(matrix.facts)) for (const [col, cell] of Object.entries(matrix.facts[id].designed)) if (cell.state !== 'holds' && cell.state !== 'na') found.push(`designed ${col}: ${id} shows ${JSON.stringify(cell.value)}, the navigation says ${JSON.stringify(matrix.facts[id].expected[col.split('-').slice(1).join('-')])}`);
  for (const [rel, doc] of laid) {
    const file = path.join(DESIGN, 'data', rel), now = text(doc);
    if (check) { if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== now) found.push(`data/${rel} is not what scripts/parity.mjs lays out now: run it without --check`); }
    else fs.writeFileSync(file, now);
  }
  const t = matrix.counts.today, d = matrix.counts.designed;
  console.log(`parity: today ${t.holds} of ${t.cells} cells hold (web ${t.web} off, desktop ${t.desktop} off); as designed ${d.holds} of ${d.cells} (web ${d.web} off, desktop ${d.desktop} off)`);
  for (const f of found) console.log(`  ${f}`);
  process.exit(found.length ? 1 : 0);
}
