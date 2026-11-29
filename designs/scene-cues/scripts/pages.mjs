// @ts-check
/**
 * The scene cues pages (designs/scene-cues), built when they are asked for (scripts/serve.mjs) from data and nothing else; no page and no page data is ever
 * written to a file. Every word is data/page.json, a cue sheet's, a scene's, an object type's, an effect's or a clip's; every glyph is the app's own
 * (src/views/workbench/icons.js), named in the data. A scene's page is the scene layer's own figure (scripts/pages.mjs figureOf, whole, with its camera and
 * time controls) with the cue layer loaded between its time and its runtime, the plan the cues play by in the page (data-sc-plan), and under it the cue sheet:
 * the timeline of every firing, the cue stack, the inspector with its change form, the mix and the sheet as data. A firing works as a plain link; with
 * scripts/sheet.js it plays the figure from just before it.
 *
 *   import { reviewPage, scenePage, inspectorPage, changePage, galleryPage, soundBytes, BASE } from './pages.mjs';
 *   every one answers { status, html } (or { status, location } to send the person on), after the checks: a page that breaks one says what was found
 *
 *   reviewPage({ theme })                          the review page
 *   scenePage(id, { edit, choose, t, cue, fire, theme, path, search })    a scene's cue sheet page
 *   inspectorPage(id, query)                       the inspector alone, as the sheet swaps it in
 *   changePage(id, query)                          a change merged into the edits, and 303 to the page with the new ?edit=
 *   galleryPage({ t, fire, theme })                every effect on a pedestal, played in turn
 *   soundBytes(digest)                             this design's clip by its digest, checked, or null
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { DESIGN, ROOT, load, hold } from './design.mjs';
import { loadLayer, timeOf } from '../../scene-layer/scripts/layer.mjs';
import { figureOf } from '../../scene-layer/scripts/pages.mjs';

const { icon, iconSprite, iconNames } = await import(pathToFileURL(path.join(ROOT, 'src/views/workbench/icons.js')).href);
export const BASE = '/designs/scene-cues/';
const LAYER = '/designs/scene-layer/';
const KINDS = ['mark', 'while', 'cross', 'arrive', 'line', 'chapter', 'option', 'series', 'after', 'at'];
/** The kind of the resolved trigger, as the page's data names it (an option of a choice is the choice's). @param {string} kind */
const triggerKey = (kind) => (kind === 'option' ? 'choice' : kind);

const esc = (/** @type {unknown} */ s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const fill = (/** @type {string} */ s, /** @type {Record<string, unknown>} */ v) => s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m));
const num = (/** @type {number} */ n, places = 2) => Number(Number(n).toFixed(places));
const json = (/** @type {unknown} */ v) => JSON.stringify(v).replaceAll('<', '\\u003c');
/** @param {string} name @param {string} [cls] */
const gl = (name, cls = 'wb-i-sm') => String(icon(name, cls));

/** The compile part and the cue layer, read as they stand: a part not written yet is said, never a crash. */
async function compiler() {
  try {
    const C = await import(pathToFileURL(path.join(DESIGN, 'scripts/compile.mjs')).href);
    return { C, absent: null };
  } catch (e) {
    return { C: null, absent: /** @type {any} */ (e) };
  }
}

/* ------------------------------------------------------------------------------------------------------------------------------ the words and the shell */
let seq = 0;
/** What the data of the pages says wrong: the contract, and each glyph it names being one of the app's. @param {any} D */
function pageFound(D) {
  if (!D.page) return ['data/page.json: missing'];
  const found = hold('page', D.page, 'data/page.json');
  /** @param {any} node @param {string} where */
  const walk = (node, where) => {
    if (!node || typeof node !== 'object') return;
    for (const [k, v] of Object.entries(node)) {
      if (k === 'glyph' && typeof v === 'string' && !iconNames.includes(v)) found.push(fill(D.page.problems.badGlyph, { where, glyph: v }));
      else if (typeof v === 'object') walk(v, `${where}/${k}`);
    }
  };
  walk(D.page, 'data/page.json');
  for (const [id, e] of Object.entries(D.vfx?.effects ?? {})) if (!iconNames.includes(/** @type {any} */ (e).glyph)) found.push(fill(D.page.problems.badGlyph, { where: `data/vfx.json ${id}`, glyph: /** @type {any} */ (e).glyph }));
  for (const [k, v] of Object.entries(D.page.glyphs ?? {})) if (!iconNames.includes(/** @type {string} */ (v))) found.push(fill(D.page.problems.badGlyph, { where: `data/page.json glyphs ${k}`, glyph: v }));
  return found;
}

/**
 * A glyph with its popup: the popup opens on hover and on keyboard focus in CSS, and says what the glyph indicates. @param {string} name @param {string} label
 * @param {string} tip the popup's html @param {{ text?: string, cls?: string }} [o]
 */
function guide(name, label, tip, o = {}) {
  const id = `sc-tip-${++seq}`;
  return `<span class="sc-g${o.cls ? ` ${o.cls}` : ''}" tabindex="0"${o.text ? '' : ` role="img" aria-label="${esc(label)}"`} aria-describedby="${id}">${gl(name)}${o.text ? `<span>${esc(o.text)}</span>` : ''}<span class="sc-tip" role="tooltip" id="${id}">${tip}</span></span>`;
}
/** The html of a popup: its title, a sentence and rows of value with its unit. @param {string} title @param {string} [text] @param {string[][]} [rows] */
const tipOf = (title, text = '', rows = []) => `<strong>${esc(title)}</strong>${text ? `<p>${esc(text)}</p>` : ''}${rows.length ? `<dl>${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` : ''}`;

/** The page's shell: head, header bar with the crumbs and the theme links, and the body. @param {any} D @param {{ theme?: string, path?: string, search?: URLSearchParams }} v
 * @param {{ title: string, crumbs: { label: string, href?: string }[], css?: string[], body: string, scripts?: string[], data?: string, narrow?: boolean }} p */
function shell(D, v, p) {
  const N = D.page.nav, here = v.path ?? BASE;
  const themeHref = (/** @type {string} */ t) => { const q = new URLSearchParams(v.search ?? ''); q.set('theme', t); return `${here}?${q}`; };
  const crumbs = p.crumbs.map((c, i) => (i === p.crumbs.length - 1 ? `<li><span aria-current="page">${esc(c.label)}</span></li>` : `<li><a href="${esc(c.href)}">${esc(c.label)}</a></li>`)).join('');
  return `<!doctype html>
<!-- built by designs/scene-cues/scripts/pages.mjs when asked for; a design never ships -->
<html lang="en"${v.theme ? ` data-theme="${v.theme}"` : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.title)}</title>
<script>(function () { var d = document.documentElement; if (!d.getAttribute('data-theme')) d.setAttribute('data-theme', window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'); })();</script>
<link rel="stylesheet" href="/public/css/site.css">
<link rel="stylesheet" href="/public/css/workbench.css">
<link rel="stylesheet" href="/public/css/workbench-workspace.css">
${(p.css ?? []).map((h) => `<link rel="stylesheet" href="${h}">`).join('\n')}
<link rel="stylesheet" href="${BASE}styles/cues.css">
</head>
<body class="sc-page">
${String(iconSprite())}
<a class="sc-skip" href="#sc-main">${esc(N.skip)}</a>
<div class="sc-bar">
  <nav class="sc-crumbs" aria-label="${esc(N.crumbs)}"><ol>${crumbs}</ol></nav>
  <nav class="sc-theme" aria-label="${esc(N.theme)}"><span>${esc(N.theme)}</span><a href="${esc(themeHref('dark'))}"${v.theme === 'dark' ? ' aria-current="true"' : ''}>${esc(N.dark)}</a><a href="${esc(themeHref('light'))}"${v.theme === 'light' ? ' aria-current="true"' : ''}>${esc(N.light)}</a></nav>
</div>
<main class="sc-main${p.narrow ? ' is-narrow' : ''}" id="sc-main">
${p.body}
</main>
${p.data ?? ''}
${(p.scripts ?? []).map((s) => `<script src="${s}"></script>`).join('\n')}
</body>
</html>
`;
}

/** A page that says what was found and links on. @param {any} D @param {any} v @param {string} title @param {string} said @param {string[]} found @param {{ label: string, href: string }[]} [links] */
function said(D, v, title, said_, found, links = []) {
  const body = `  <header class="sc-head"><p class="sc-badge">${esc(D?.page?.design ?? '')}</p><h1>${esc(title)}</h1><p>${esc(said_)}</p></header>
  <ul class="sc-found">${found.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
  <p>${links.map((l) => `<a class="wb-btn wb-btn-ghost" href="${esc(l.href)}">${esc(l.label)}</a>`).join(' ')}</p>`;
  if (!D?.page || !D.page.nav) return `<!doctype html><meta charset="utf-8"><title>${esc(title)}</title><body>${body}</body>`;
  return shell(D, v, { title, crumbs: [{ label: D.page.nav.home, href: BASE }, { label: title }], body, narrow: true });
}

/* ------------------------------------------------------------------------------------------------------------------------------ one scene, compiled */
/** @param {Record<string, string> | string | undefined} s */
const chooseOf = (s) => (typeof s === 'string' ? Object.fromEntries(s.split(',').filter(Boolean).map((p) => p.split(':')).filter((p) => p.length === 2)) : s ?? {});
/** @param {Record<string, string>} chosen */
const chooseText = (chosen) => Object.entries(chosen).map(([c, o]) => `${c}:${o}`).join(',');

/**
 * A scene's cue sheet as played: the sheet and the director's changes joined to the scene (scripts/compile.mjs), its plan, its path's firings and its clips;
 * or what was found. @param {string} id @param {{ edit?: string | null, choose?: string, theme?: string }} q @param {{ scene?: any, sheet?: any, D?: any }} [given]
 */
async function build(id, q, given = {}) {
  const D = given.D ?? load();
  const found = pageFound(D);
  if (found.length) return { ok: false, status: 500, D, found, head: 'refused' };
  const W = D.page, { C, absent } = await compiler();
  if (!C) return { ok: false, status: 503, D, found: [fill(W.problems.noCompile, { file: 'scripts/compile.mjs' }), String(absent?.message ?? absent)], head: 'absent' };
  const L = loadLayer();
  if (given.scene) L.scenes[id] = given.scene;
  if (!Object.hasOwn(L.scenes, id)) return { ok: false, status: 404, D, found: [fill(W.problems.noScene, { id })], head: 'none' };
  if (given.sheet) D.cues = { ...D.cues, [id]: given.sheet };
  if (!D.cues[id]) return { ok: false, status: 404, D, found: [fill(W.problems.noSheet, { id })], head: 'none' };
  /** @type {any} */
  let edits = null;
  if (q.edit) {
    edits = C.decodeEdits(q.edit);
    if (edits === null) return { ok: false, status: 422, D, found: [W.problems.notDecoded], head: 'edit' };
    const bad = hold('edits', edits, 'the change in the address');
    if (bad.length) return { ok: false, status: 422, D, found: bad, head: 'edit' };
  }
  /** @type {any} */
  let R;
  try { R = C.withCues(id, edits, { L, D }); } catch (e) { return { ok: false, status: 503, D, found: [String(/** @type {any} */ (e)?.message ?? e)], head: edits ? 'edit' : 'refused' }; }
  if (R.found.length) return { ok: false, status: 422, D, found: R.found, head: edits ? 'edit' : 'refused' };
  const scene = R.scene, choices = scene.choices ?? [];
  const given_ = chooseOf(q.choose);
  /** @type {Record<string, string>} */
  const chosen = Object.fromEntries(choices.map((/** @type {any} */ c) => [c.id, c.options.some((/** @type {any} */ o) => o.id === given_[c.id]) ? given_[c.id] : c.chosen ?? c.options[0].id]));
  const P = timeOf(R.L, scene).path(chosen);
  const F = C.firingsOf(R.L, id, R.plan, chosen);
  const clips = C.clipsOf(R.L, D);
  return { ok: true, status: 200, D, W, C, R, L: R.L, scene, plan: R.plan, sheet: R.sheet, edits, chosen, choices, P, F, clips };
}

/** What a built scene's page, and its names, are read through. @typedef {Exclude<Awaited<ReturnType<typeof build>>, { ok: false }> & { ok: true }} Built */

/** The names a scene's page uses, from the scene, its catalog and the effects. @param {Built} X */
function namesOf(X) {
  const { scene, L, D, W } = X, things = new Map(scene.things.map((/** @type {any} */ t) => [t.id, t]));
  const typeName = (/** @type {string} */ o) => L.catalog[o]?.label ?? o;
  const thingName = (/** @type {string} */ tid) => { const t = things.get(tid); return t ? t.label ?? typeName(t.object) : tid; };
  const actionName = (/** @type {string} */ o, /** @type {string} */ a) => L.catalog[o]?.rig?.actions?.[a]?.label ?? a;
  /** One thing, a few of one kind, or a list. @param {string[]} ids */
  const thingsText = (ids) => {
    const list = [...new Set(ids)];
    if (!list.length) return W.lists.none;
    if (list.length === 1) return thingName(list[0]);
    const kinds = new Set(list.map((i) => things.get(i)?.object));
    if (kinds.size === 1 && things.get(list[0])) return fill(W.lists.every, { n: list.length, type: typeName(/** @type {any} */ (things.get(list[0])).object) });
    return fill(W.lists.many, { first: thingName(list[0]), rest: list.length - 1 });
  };
  const effect = (/** @type {string} */ e) => D.vfx?.effects?.[e];
  const effectName = (/** @type {string} */ e) => effect(e)?.label ?? e;
  const effectSeconds = (/** @type {string} */ e) => effect(e)?.type?.rig?.actions?.run?.seconds ?? null;
  return { things, typeName, thingName, actionName, thingsText, effect, effectName, effectSeconds };
}

/** @param {any} W @param {number} v */
const sec = (W, v) => fill(W.units.seconds, { value: num(v) });
/** @param {any} W @param {number} v */
const pct = (W, v) => fill(W.units.gain, { value: num(v * 100, 0) });

/** A trigger in words, from the resolved trigger of the plan. @param {Built} X @param {ReturnType<typeof namesOf>} n @param {any} on */
function triggerWords(X, n, on) {
  const T = X.W.triggers, { scene } = X;
  switch (on.kind) {
    case 'mark': case 'while': {
      const first = n.things.get(on.things?.[0]);
      return fill(T[on.kind].says, { thing: n.thingsText(on.things ?? []), mark: on.mark ?? on.share, action: first ? n.actionName(first.object, on.action) : on.action });
    }
    case 'cross': return fill(T.cross.says, { mover: on.mover ? n.thingName(on.mover) : T.cross.anyMover, station: n.thingName(on.station) });
    case 'arrive': { const l = (scene.links ?? []).find((/** @type {any} */ k) => k.id === on.link); return fill(T.arrive.says, { link: l?.label ?? on.link }); }
    case 'line': { const x = scene.tracks[on.track]; return fill(T.line.says, { n: on.line, text: x ? String(x.say).slice(0, 80) : '' }); }
    case 'chapter': return fill(T.chapter.says, { chapter: (scene.chapters ?? []).find((/** @type {any} */ c) => c.id === on.chapter)?.title ?? on.chapter });
    case 'option': { const c = (scene.choices ?? []).find((/** @type {any} */ k) => k.id === on.choice); return fill(T.choice.says, { option: c?.options.find((/** @type {any} */ o) => o.id === on.option)?.label ?? on.option, choice: c?.ask ?? on.choice }); }
    case 'series': { const s = (scene.series ?? []).find((/** @type {any} */ k) => k.id === on.series); return fill(on.reaches !== undefined ? T.series.reaches : T.series.falls, { series: s?.label ?? on.series, value: on.reaches ?? on.falls }); }
    case 'after': return fill(T.after.says, { cue: X.plan.cues.find((/** @type {any} */ c) => c.key === on.parent)?.label ?? on.parent });
    case 'at': return fill(T.at.says, { seconds: num(on.at) });
    default: return String(on.kind);
  }
}

/** A sound response's clips: their ids. @param {any} r */
const clipIds = (r) => (Array.isArray(r.clips) ? r.clips : [r.clips]);

/** The glyph a firing or a response stands by. @param {Built} X @param {any} r */
const responseGlyph = (X, r) => (r.kind === 'vfx' ? X.D.vfx?.effects?.[r.effect]?.glyph ?? X.W.responses.vfx.glyph : X.W.responses.sound.glyph);

/** A response at full fidelity, for a popup or the inspector: rows of value with unit. @param {Built} X @param {ReturnType<typeof namesOf>} n @param {any} r @param {any} [raw] */
function responseRows(X, n, r, raw) {
  const W = X.W, I = W.sheet.inspector, rows = [];
  if (r.kind === 'vfx') {
    const e = n.effect(r.effect), s = n.effectSeconds(r.effect);
    rows.push([I.effect, n.effectName(r.effect)]);
    if (s !== null) rows.push([I.lasts, sec(W, s)]);
    if (e) rows.push([I.stands, `${W.stands[e.stands]}${e.fits ? `, ${W.stands.face}` : ''}`]);
    rows.push([I.on, n.thingsText(Object.keys(r.at ?? {}))]);
    if (raw?.face) rows.push([I.face, raw.face]);
    if (raw?.lift !== undefined) rows.push([I.lift, fill(W.units.world, { value: raw.lift })]);
    if (raw?.size !== undefined) rows.push([I.size, `${raw.size}×`]);
    if (raw?.turn !== undefined) rows.push([I.turn, `${raw.turn}°`]);
    return rows;
  }
  const ids = clipIds(r);
  if (ids.length > 1) rows.push([I.clip, fill(I.set, { n: ids.length })]);
  for (const c of ids) {
    const k = X.clips[c];
    rows.push([I.clip, c]);
    if (k) { rows.push([I.lasts, sec(W, k.seconds)], [I.digest, String(k.sha256).slice(0, 12)]); if (k.description) rows.push(['', k.description]); }
  }
  rows.push([I.gain, pct(W, r.gain)]);
  if (r.from) rows.push([I.from, n.thingName(r.from)]);
  if (r.loop) rows.push(['', I.loop]);
  if (r.fit) rows.push(['', I.fit]);
  rows.push(['', r.vary === false ? I.vary : I.varies]);
  return rows.filter(([k, v]) => k || v);
}

/* ------------------------------------------------------------------------------------------------------------------------------ the addresses */
/** @param {string} id @param {{ edit?: string | null, choose?: string, t?: string | number, cue?: string, fire?: string, theme?: string }} q @param {string} [tail] */
const sceneHref = (id, q, tail = '') => {
  const u = new URLSearchParams();
  for (const k of /** @type {const} */ (['edit', 'choose', 't', 'cue', 'fire'])) if (q[k] !== undefined && q[k] !== null && q[k] !== '') u.set(k, String(q[k]));
  const s = u.toString();
  return `${BASE}scenes/${encodeURIComponent(id)}${tail}${s ? `?${s}` : ''}`;
};

/* ------------------------------------------------------------------------------------------------------------------------------ the cue sheet */
/** @param {Built} X @param {any} cue */
function stateOf(X, cue) {
  const key = cue.key, edit = X.edits?.change?.[key], sheet = X.D.cues[X.scene.id]?.overrides?.[key];
  return { silenced: !!cue.muted, changed: !!(edit || sheet), added: cue.source === 'added', edit, sheet };
}
/** The base definition of a cue, as written. @param {Built} X @param {string} key */
function baseOf(X, key) {
  if (!key.includes('/')) return X.D.cues[X.scene.id]?.cues?.find((/** @type {any} */ c) => c.id === key) ?? null;
  const [o, c] = key.split('/');
  return X.D.types[o]?.cues?.find((/** @type {any} */ x) => x.id === c) ?? null;
}
/** The definition of a cue as played (edits applied). @param {Built} X @param {string} key */
function playedOf(X, key) {
  if (!key.includes('/')) return X.sheet?.cues?.find((/** @type {any} */ c) => c.id === key) ?? X.edits?.add?.find((/** @type {any} */ c) => c.id === key) ?? null;
  return baseOf(X, key);
}

/** The state chips of a cue, each a guide. @param {Built} X @param {ReturnType<typeof namesOf>} n @param {any} cue */
function stateChips(X, n, cue) {
  const W = X.W, S = stateOf(X, cue), out = [];
  const src = W.states[cue.source === 'type' ? 'type' : 'scene'];
  if (cue.source !== 'added') out.push(`<li class="sc-chip">${guide(src.glyph, src.label, tipOf(src.label, src.meaning, cue.source === 'type' && cue.object ? [[W.sheet.inspector.source, n.typeName(cue.object)]] : []), { text: src.label })}</li>`);
  if (S.silenced) out.push(`<li class="sc-chip is-silenced">${guide(W.states.silenced.glyph, W.states.silenced.label, tipOf(W.states.silenced.label, W.states.silenced.meaning), { text: W.states.silenced.label })}</li>`);
  if (S.changed) out.push(`<li class="sc-chip is-changed">${guide(W.states.changed.glyph, W.states.changed.label, tipOf(W.states.changed.label, W.states.changed.meaning, changeRows(X, n, cue)), { text: W.states.changed.label })}</li>`);
  if (S.added) out.push(`<li class="sc-chip is-added">${guide(W.states.added.glyph, W.states.added.label, tipOf(W.states.added.label, W.states.added.meaning), { text: W.states.added.label })}</li>`);
  return out.join('');
}

/** What a cue's changes are, field by field, with what it was. @param {Built} X @param {ReturnType<typeof namesOf>} n @param {any} cue @returns {string[][]} */
function changeRows(X, n, cue) {
  const W = X.W, F = W.sheet.inspector.fields, S = stateOf(X, cue), base = baseOf(X, cue.key), rows = [];
  const baseSound = base?.play?.find((/** @type {any} */ r) => r.sound !== undefined), baseFx = base?.play?.find((/** @type {any} */ r) => r.vfx !== undefined);
  const show = (/** @type {any} */ v) => (Array.isArray(v) ? v.join(', ') : typeof v === 'object' && v ? String(Object.keys(v)[0]) : String(v));
  /** @param {any} ch @param {string} by */
  const add = (ch, by) => {
    for (const [f, v] of Object.entries(ch)) {
      const was = f === 'gain' ? baseSound?.gain : f === 'wait' ? base?.wait ?? 0 : f === 'sound' ? baseSound?.sound : f === 'vfx' ? baseFx?.vfx : f === 'mute' ? false : f === 'on' && base?.on ? Object.keys(base.on)[0] : undefined;
      const now = f === 'gain' ? pct(W, /** @type {number} */ (v)) : f === 'wait' ? sec(W, /** @type {number} */ (v)) : f === 'mute' ? W.sheet.inspector.yes : f === 'on' ? Object.keys(/** @type {any} */ (v))[0] : show(v);
      const wasText = was === undefined ? W.sheet.inspector.wasNone : f === 'gain' ? pct(W, was) : f === 'wait' ? sec(W, was) : f === 'mute' ? W.sheet.inspector.no : show(was);
      rows.push([`${F[f]} (${by})`, fill(W.sheet.inspector.changeRow, { field: F[f], was: wasText, now })]);
    }
  };
  if (S.sheet) add(S.sheet, X.scene.title);
  if (S.edit) add(S.edit, W.sheet.change.heading);
  return rows.map(([, v]) => ['', v]);
}

/** A response chip: its glyph and name, with the popup of its detail. @param {Built} X @param {ReturnType<typeof namesOf>} n @param {any} r @param {any} [raw] */
function responseChip(X, n, r, raw) {
  const W = X.W, R = W.responses[r.kind], text = r.kind === 'vfx' ? n.effectName(r.effect) : clipIds(r).join(' · ');
  const title = r.kind === 'vfx' ? `${R.label}: ${n.effectName(r.effect)}` : `${R.label}: ${text}`;
  return `<li class="sc-chip">${guide(responseGlyph(X, r), title, tipOf(title, r.kind === 'vfx' ? n.effect(r.effect)?.meaning ?? R.meaning : R.meaning, responseRows(X, n, r, raw)), { text })}</li>`;
}

/** The lanes' order: the scene's cues, the added, then the types'. @param {Built} X */
function ordered(X) {
  const rank = (/** @type {any} */ c) => (c.source === 'scene' ? 0 : c.source === 'added' ? 1 : 2);
  return X.plan.cues.map((/** @type {any} */ c, /** @type {number} */ i) => ({ c, i })).sort((a, b) => rank(a.c) - rank(b.c) || a.i - b.i).map((x) => x.c);
}

/** Every firing of a cue on this path, by cue key. @param {Built} X */
function firingsByCue(X) {
  /** @type {Map<string, any[]>} */
  const m = new Map(X.plan.cues.map((/** @type {any} */ c) => [c.key, []]));
  for (const f of X.F) (m.get(f.cue) ?? m.set(f.cue, []).get(f.cue)).push(f);
  return m;
}

/** The timeline: chapters along the path, a lane for each cue, a mark for each firing, joins from each chained firing to the one that set it off, the playhead. @param {Built} X
 * @param {{ edit?: string | null, choose?: string, t?: string | number, cue?: string, fire?: string }} q @param {string} id */
function timelineOf(X, q, id) {
  const W = X.W, n = namesOf(X), TL = W.timeline, TW = W.sheet.timeline, seconds = X.P.seconds, w = seconds * TL.pxPerSecond;
  const lanes = ordered(X), by = firingsByCue(X), ctlSec = TL.controlWidth / TL.pxPerSecond;
  const link = (/** @type {number} */ t, /** @type {string} */ cue = '', /** @type {string} */ fire = '') => sceneHref(id, { edit: q.edit, choose: q.choose, t: num(Math.max(0, t - W.lead)), cue, fire });
  /** @type {Map<string, { x: number, y: number }>} */
  const where = new Map();
  let top = 0;
  const laneHtml = lanes.map((cue) => {
    const list = (by.get(cue.key) ?? []).slice().sort((a, b) => a.at - b.at);
    /** @type {number[]} */
    const ends = [];
    const placed = list.map((f) => {
      let row = ends.findIndex((e) => f.at >= e + ctlSec - 1e-9);
      if (row < 0) row = ends.length;
      ends[row] = f.at;
      return { f, row };
    });
    const rows = Math.max(1, ends.length), height = rows * TL.rowHeight + 2 * TL.lanePadding;
    const S = stateOf(X, cue);
    const glyphs = cue.play.map((/** @type {any} */ r) => gl(responseGlyph(X, r), 'wb-i-xs')).join('');
    const fires = placed.map(({ f, row }) => {
      where.set(f.key, { x: f.at * TL.pxPerSecond, y: top + TL.lanePadding + row * TL.rowHeight + (TL.rowHeight - 4) / 2 });
      const tip = tipOf(cue.label, triggerWords(X, n, cue.on), [
        [TW.at, sec(W, f.at)], [W.sheet.inspector.wait, sec(W, cue.wait ?? 0)],
        ...(f.thing ? [[W.sheet.inspector.on, n.thingName(f.thing)]] : []),
        ...(f.parent ? [['', fill(W.sheet.inspector.after, { parent: parentLabel(X, f.parent) })]] : []),
        ...(f.end !== undefined ? [[W.sheet.inspector.lasts, sec(W, f.end - f.at)]] : []),
        ...(S.silenced ? [['', W.states.silenced.label]] : []),
        ...cue.play.flatMap((/** @type {any} */ r) => responseRows(X, n, r)),
      ]);
      const span = f.end !== undefined ? `<span class="sc-span" data-sc-span="${esc(f.key)}" style="--at:${num(f.at / seconds, 5)};--len:${num((f.end - f.at) / seconds, 5)};--row:${row}"></span>` : '';
      const label = fill(TW.firing, { cue: cue.label, at: num(f.at) });
      const tid = `sc-tip-${++seq}`;
      return `${span}<a class="sc-fire${S.silenced ? ' is-silenced' : ''}${q.fire === f.key ? ' is-selected' : ''}" href="${esc(link(f.at, cue.key, f.key))}" data-sc-fire="${esc(f.key)}" data-cue="${esc(cue.key)}" data-at="${num(f.at, 3)}" style="--at:${num(f.at / seconds, 5)};--row:${row}" aria-label="${esc(label)}" aria-describedby="${tid}">${glyphs}<span class="sc-tip" role="tooltip" id="${tid}">${tip}</span></a>`;
    }).join('');
    const html = `<div class="sc-lane${S.silenced ? ' is-silenced' : ''}${q.cue === cue.key ? ' is-selected' : ''}" data-sc-lane="${esc(cue.key)}" style="--rows:${rows}">
      <div class="sc-lab"><a class="sc-lab-text" href="${esc(sceneHref(id, { edit: q.edit, choose: q.choose, cue: cue.key }))}#sc-inspector" data-sc-pick="${esc(cue.key)}" title="${esc(cue.label)}">${esc(cue.label)}</a></div>
      <div class="sc-lane-body">${fires || `<p class="sc-empty-lane">${esc(TW.laneEmpty)}</p>`}</div>
    </div>`;
    top += height;
    return html;
  }).join('\n');
  const chaps = X.P.chapters.map((/** @type {any} */ c, /** @type {number} */ i, /** @type {any[]} */ all) => {
    const next = i + 1 < all.length ? all[i + 1].start : seconds;
    return `<a class="sc-chap" href="${esc(link(c.start))}" data-sc-seek="${num(c.start, 3)}" style="--at:${num(c.start / seconds, 5)};--span:${num((next - c.start) / seconds, 5)}" title="${esc(c.title)}"><span>${esc(c.title)}</span></a>`;
  }).join('');
  const joins = X.F.filter((f) => f.parent && where.has(f.parent) && where.has(f.key)).map((f) => {
    const a = /** @type {{x:number,y:number}} */ (where.get(f.parent)), b = /** @type {{x:number,y:number}} */ (where.get(f.key)), dx = Math.max(10, Math.abs(b.x - a.x) / 2);
    return `<path d="M${num(a.x)} ${num(a.y)}C${num(a.x + dx)} ${num(a.y)} ${num(b.x - dx)} ${num(b.y)} ${num(b.x)} ${num(b.y)}"><title>${esc(TW.chained)}</title></path>`;
  }).join('');
  const shown = X.F.length > 0;
  return `<div class="sc-time" role="region" aria-label="${esc(TW.label)}" tabindex="0" data-sc-time>
    <div class="sc-track" data-sc-track style="--w:${num(w)}px;--px:${TL.pxPerSecond};--label:${TL.labelWidth}px;--row-h:${TL.rowHeight}px;--ctl:${TL.controlWidth}px;--chap-h:${TL.chapterHeight}px;--pad:${TL.lanePadding}px" data-seconds="${num(seconds, 3)}">
      <div class="sc-band"><div class="sc-lab">${esc(TW.chapters)}</div><div class="sc-chaps">${chaps}</div></div>
      ${lanes.length ? laneHtml : ''}
      <svg class="sc-joins" width="${num(w)}" height="${num(top)}" viewBox="0 0 ${num(w)} ${num(top)}" aria-hidden="true">${joins}</svg>
      <div class="sc-playhead" data-sc-playhead style="--at:${num((Number(q.t) || 0) / seconds, 5)}" data-label="${esc(TW.playhead)}"></div>
    </div>
  </div>${shown ? '' : `<p class="sc-notice">${esc(TW.empty)}</p>`}`;
}

/** The cue stack: each cue, its trigger, what it plays and how often it fires here. @param {Built} X @param {{ edit?: string | null, choose?: string, cue?: string }} q @param {string} id */
function stackOf(X, q, id) {
  const W = X.W, n = namesOf(X), by = firingsByCue(X), S = W.sheet.stack;
  const items = ordered(X).map((cue, i) => {
    const count = by.get(cue.key)?.length ?? 0, t = W.triggers[triggerKey(cue.on.kind)], played = playedOf(X, cue.key);
    const fires = count === 0 ? S.fires.none : count === 1 ? S.fires.one : fill(S.fires.many, { n: count });
    const wait = cue.wait ? fill(S.wait, { seconds: sec(W, cue.wait) }) : S.noWait;
    const trig = guide(t.glyph, t.label, tipOf(t.label, t.meaning, [[W.sheet.inspector.trigger, triggerWords(X, n, cue.on)]]));
    return `<li class="sc-cue" id="cue-${i}" data-sc-cue="${esc(cue.key)}"${q.cue === cue.key ? ' aria-current="true"' : ''}>
      <div class="sc-cue-head"><a class="sc-cue-pick" href="${esc(sceneHref(id, { edit: q.edit, choose: q.choose, cue: cue.key }))}#sc-inspector" data-sc-pick="${esc(cue.key)}" title="${esc(S.pick)}">${esc(cue.label)}</a><ul class="sc-chips">${stateChips(X, n, cue)}</ul></div>
      <div class="sc-cue-says">${trig}<span>${esc(triggerWords(X, n, cue.on))}</span></div>
      <ul class="sc-chips">${cue.play.map((/** @type {any} */ r, /** @type {number} */ k) => responseChip(X, n, r, played?.play?.[k])).join('')}</ul>
      <div class="sc-meta"><span>${esc(wait)}</span><span class="${count ? '' : 'sc-quiet'}">${esc(fires)}</span></div>
    </li>`;
  }).join('\n');
  return items ? `<ol class="sc-stack" data-sc-stack>${items}</ol>` : `<p class="sc-notice">${esc(S.noCues)}</p>`;
}

/** A select of the retained clips, in their catalogs, or of the effects. @param {Built} X @param {string} name @param {string} label @param {'clips' | 'effects'} of */
function pickOf(X, name, label, of) {
  const W = X.W, keep = `<option value="">${esc(W.sheet.change.keep)}</option>`;
  const options = of === 'effects'
    ? Object.entries(X.D.vfx?.effects ?? {}).map(([id, e]) => `<option value="${esc(id)}">${esc(/** @type {any} */ (e).label)}</option>`).join('')
    : Object.keys(W.review.clips.catalogs).map((from) => {
      const own = Object.entries(X.clips).filter(([, c]) => /** @type {any} */ (c).from === from);
      return own.length ? `<optgroup label="${esc(W.review.clips.catalogs[from])}">${own.map(([id, c]) => `<option value="${esc(id)}">${esc(id)} · ${esc(sec(W, /** @type {any} */ (c).seconds))}</option>`).join('')}</optgroup>` : '';
    }).join('');
  return `<label class="sc-field"><span>${esc(label)}</span><select name="${name}">${keep}${options}</select></label>`;
}

/** The inspector of the selected cue (or the empty one). @param {Built} X @param {{ edit?: string | null, choose?: string, t?: string | number, cue?: string, fire?: string }} q @param {string} id */
function inspectorOf(X, q, id) {
  const W = X.W, I = W.sheet.inspector, C = W.sheet.change, cue = q.cue ? X.plan.cues.find((/** @type {any} */ c) => c.key === q.cue) : null;
  if (!cue) return `<aside class="sc-inspector" id="sc-inspector" data-sc-inspector aria-label="${esc(I.heading)}"><h3 class="sc-hd">${gl(W.glyphs.inspector)}${esc(I.heading)}</h3><p class="sc-notice">${esc(I.none)}</p></aside>`;
  const n = namesOf(X), played = playedOf(X, cue.key), by = firingsByCue(X).get(cue.key) ?? [], S = stateOf(X, cue), t = W.triggers[triggerKey(cue.on.kind)];
  const base = baseOf(X, cue.key), hidden = (/** @type {Record<string, string | number | null | undefined>} */ o) => Object.entries({ edit: q.edit, choose: q.choose, t: q.t, ...o }).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => `<input type="hidden" name="${k}" value="${esc(v)}">`).join('');
  const action = `${BASE}scenes/${encodeURIComponent(id)}/change`;
  const hasSound = cue.play.some((/** @type {any} */ r) => r.kind === 'sound'), hasFx = cue.play.some((/** @type {any} */ r) => r.kind === 'vfx');
  // The marks of the action a mark cue is on: its type's own, and start and end.
  let marks = /** @type {string[]} */ ([]);
  if (cue.on.kind === 'mark') {
    const first = n.things.get(cue.on.things?.[0]);
    const obj = first?.object ?? cue.object;
    marks = [...Object.keys(X.D.types[obj]?.marks?.[cue.on.action] ?? {}), 'start', 'end'];
  }
  const rows = cue.play.map((/** @type {any} */ r, /** @type {number} */ k) => {
    const R = W.responses[r.kind];
    return `<div class="sc-play"><div class="sc-hd">${gl(responseGlyph(X, r))}${esc(r.kind === 'vfx' ? n.effectName(r.effect) : clipIds(r).join(' · '))}</div><p class="sc-quiet">${esc(r.kind === 'vfx' ? n.effect(r.effect)?.meaning ?? R.meaning : R.meaning)}</p><dl>${responseRows(X, n, r, played?.play?.[k]).map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl></div>`;
  }).join('');
  const changes = changeRows(X, n, cue);
  const firingList = by.length ? `<ul class="sc-firings" data-sc-firings>${by.map((f) => `<li><a href="${esc(sceneHref(id, { edit: q.edit, choose: q.choose, t: num(Math.max(0, f.at - W.lead)), cue: cue.key, fire: f.key }))}" data-sc-fire-row="${esc(f.key)}"${q.fire === f.key ? ' aria-current="true"' : ''}><span class="sc-t">${esc(sec(W, f.at))}</span><span>${f.thing ? esc(fill(I.firingRow, { thing: n.thingName(f.thing) })) : ''}${f.parent ? ` ${esc(fill(I.after, { parent: parentLabel(X, f.parent) }))}` : ''}</span></a></li>`).join('')}</ul>` : `<p class="sc-quiet">${esc(I.firingsNone)}</p>`;
  const others = ordered(X).filter((c) => c.key !== cue.key).map((c) => `<option value="${esc(c.key)}">${esc(c.label)}</option>`).join('');
  const form = `<form class="sc-form" method="get" action="${esc(action)}">
      <h3 class="sc-hd">${gl(W.glyphs.change)}${esc(C.heading)}</h3><p class="sc-quiet">${esc(C.about)}</p>
      ${hidden({ cue: cue.key, op: 'change' })}
      <fieldset>
        <label class="sc-field"><span>${esc(C.mute)}</span><select name="mute"><option value="">${esc(C.muteKeep)}</option><option value="1">${esc(C.muteOn)}</option><option value="0">${esc(C.muteOff)}</option></select></label>
        <label class="sc-field"><span>${esc(C.wait)}</span><input type="number" name="wait" min="0" step="0.05" placeholder="${esc(num(cue.wait ?? 0))}"></label>
        ${hasSound ? `<label class="sc-field"><span>${esc(C.gain)}</span><input type="number" name="gain" min="0" max="1" step="0.05" placeholder="${esc(num(cue.play.find((/** @type {any} */ r) => r.kind === 'sound').gain))}"></label>${pickOf(X, 'sound', C.sound, 'clips')}` : ''}
        ${hasFx ? pickOf(X, 'vfx', C.vfx, 'effects') : ''}
        ${marks.length ? `<label class="sc-field"><span>${esc(C.mark)}</span><select name="mark"><option value="">${esc(C.keep)}</option>${marks.map((m) => `<option value="${esc(m)}">${esc(m === 'start' ? C.start : m === 'end' ? C.end : m)}</option>`).join('')}</select></label>` : ''}
        <label class="sc-field"><span>${esc(C.after)}</span><select name="after"><option value="">${esc(C.keep)}</option>${others}</select></label>
      </fieldset>
      <div class="sc-actions"><button class="wb-btn wb-btn-primary" type="submit">${gl(W.glyphs.apply)}${esc(C.apply)}</button>
        ${S.edit ? `<a class="sc-undo" href="${esc(`${action}?${new URLSearchParams(Object.entries({ edit: q.edit, choose: q.choose, t: q.t, cue: cue.key, undo: cue.key }).filter(([, v]) => v) )}`)}">${gl(W.glyphs.undo)} ${esc(C.undo)}</a>` : ''}
        ${q.edit ? `<a class="sc-undo" href="${esc(`${action}?${new URLSearchParams(Object.entries({ choose: q.choose, t: q.t, cue: cue.key, undo: 'all' }).filter(([, v]) => v))}`)}">${gl(W.glyphs.undo)} ${esc(C.undoAll)}</a>` : ''}
      </div>
    </form>
    <form class="sc-form" method="get" action="${esc(action)}">
      <h3 class="sc-hd">${gl(W.glyphs.add)}${esc(C.addHeading)}</h3><p class="sc-quiet">${esc(C.addAbout)}</p>
      ${hidden({ cue: cue.key, op: 'add' })}
      <fieldset>
        <label class="sc-field"><span>${esc(C.addLabel)}</span><input type="text" name="label" maxlength="60" required></label>
        ${pickOf(X, 'sound', C.addSound, 'clips')}
        ${pickOf(X, 'vfx', C.addVfx, 'effects')}
        <label class="sc-field"><span>${esc(C.addWait)}</span><input type="number" name="wait" min="0" step="0.05" placeholder="0"></label>
        <label class="sc-field"><span>${esc(C.addFrom)}</span><select name="from"><option value=""></option>${X.scene.things.filter((/** @type {any} */ t) => !t.ground && !X.plan.fxThings?.includes(t.id)).map((/** @type {any} */ t) => `<option value="${esc(t.id)}">${esc(n.thingName(t.id))}</option>`).join('')}</select></label>
      </fieldset>
      <div class="sc-actions"><button class="wb-btn wb-btn-ghost" type="submit">${gl(W.glyphs.add)}${esc(C.add)}</button></div>
    </form>`;
  void base;
  return `<aside class="sc-inspector" id="sc-inspector" data-sc-inspector data-sc-cue-key="${esc(cue.key)}" aria-label="${esc(I.heading)}">
    <h3 class="sc-hd">${gl(W.glyphs.inspector)}${esc(I.heading)}</h3>
    <div><h2>${esc(cue.label)}</h2><p class="sc-quiet">${esc(cue.meaning)}</p></div>
    <ul class="sc-chips">${stateChips(X, n, cue)}</ul>
    <dl>
      <dt>${esc(I.trigger)}</dt><dd>${guide(t.glyph, t.label, tipOf(t.label, t.meaning), { text: triggerWords(X, n, cue.on) })}</dd>
      <dt>${esc(I.wait)}</dt><dd>${esc(sec(W, cue.wait ?? 0))}</dd>
      <dt>${esc(I.source)}</dt><dd>${esc(W.states[cue.source === 'type' ? 'type' : cue.source === 'added' ? 'added' : 'scene'].label)}${cue.object ? ` · ${esc(n.typeName(cue.object))}` : ''}</dd>
      ${changes.length ? `<dt>${esc(I.changes)}</dt><dd>${changes.map(([, v]) => esc(v)).join('<br>')}</dd>` : ''}
    </dl>
    <div><h3>${esc(I.plays)}</h3>${cue.muted ? `<p class="sc-quiet">${esc(I.playsNothing)}</p>` : ''}<div class="sc-plays">${rows}</div></div>
    <div><h3>${esc(I.firings)}</h3>${firingList}</div>
    ${form}
  </aside>`;
}
/** @param {Built} X @param {string} key */
const parentLabel = (X, key) => { const f = X.F.find((x) => x.key === key); return X.plan.cues.find((/** @type {any} */ c) => c.key === f?.cue)?.label ?? key; };

/** The mix in force. @param {Built} X */
function mixRules(X) {
  const W = X.W, M = X.plan.mix ?? X.D.mix, R = W.review.mix, u = W.units;
  const w = (/** @type {number} */ v) => fill(u.world, { value: v });
  const line = (/** @type {string} */ key, /** @type {Record<string, string | number>} */ v) => `<li class="sc-line">${guide(R[key].glyph, R[key].label, tipOf(R[key].label, fill(R[key].meaning, v), []))}<span>${esc(fill(R[key].says, v))}</span></li>`;
  return `<ul class="sc-lines">${line('rolloff', { near: w(M.rolloff.near), far: w(M.rolloff.far), floor: pct(W, M.rolloff.floor), step: num(M.rolloff.step) })}${line('limit', { n: M.limit.perClip })}${line('vary', { gain: pct(W, M.vary.gain), rate: fill(u.rate, { value: num(M.vary.rate * 100, 1) }) })}</ul>`;
}

/** The figure and everything the plan needs in the page. @param {{ L: any, plan: any }} X @param {string} id */
function figureWith(X, id) {
  const { figure, data, scripts } = figureOf(X.L, id);
  const clips = Object.fromEntries(Object.entries(X.plan.clips ?? {}).map(([c, k]) => [c, { file: /** @type {any} */ (k).file, seconds: /** @type {any} */ (k).seconds }]));
  const merged = data.replace(/(<script type="application\/json" data-sl-data>)([\s\S]*?)(<\/script>)/, (_m, a, body, c) => {
    const d = JSON.parse(body);
    d.sound = { ...d.sound, clips: { ...(d.sound?.clips ?? {}), ...clips } };
    return `${a}${json(d)}${c}`;
  });
  const at = scripts.findIndex((s) => s.endsWith('timeline.js'));
  const ordered_ = [...scripts.slice(0, at + 1), `${BASE}scripts/cues.js`, ...scripts.slice(at + 1), `${BASE}scripts/sheet.js`];
  return { figure, data: `${merged}\n<script type="application/json" data-sc-plan>${json(X.plan)}</script>`, scripts: ordered_ };
}

// The same figure and cue plan in the export tab, including the edition's own tracks and placements.
/** @param {{L: any, plan: any}} source @param {string} id */
export function filmPage(source, id) {
  const { figure, data, scripts } = figureWith(source, id);
  return shell(load(), {}, { title: source.L.scenes[id].title, crumbs: [], css: [LAYER + 'styles/scene.css'], body: figure, data, scripts });
}

/** The choices of the scene as links: one path at a time. @param {Built} X @param {string} id @param {{ edit?: string | null }} q */
function pathNav(X, id, q) {
  const W = X.W.sheet;
  if (!X.choices.length) return `<p class="sc-quiet">${esc(W.pathOne)}</p>`;
  return X.choices.map((/** @type {any} */ c) => `<div class="sc-paths" role="group" aria-label="${esc(c.ask)}"><span>${esc(c.ask)}</span>${c.options.map((/** @type {any} */ o) => `<a href="${esc(sceneHref(id, { edit: q.edit, choose: chooseText({ ...X.chosen, [c.id]: o.id }) }))}" title="${esc(W.choose)}"${X.chosen[c.id] === o.id ? ' aria-current="true"' : ''}>${esc(o.label)}</a>`).join('')}</div>`).join('');
}

/* ------------------------------------------------------------------------------------------------------------------------------ the pages */
/** @param {Awaited<ReturnType<typeof build>>} X @param {any} v @param {string} id */
function notBuilt(X, v, id) {
  const x = /** @type {any} */ (X), W = x.D?.page?.problems;
  const said_ = !W ? '' : x.head === 'edit' ? fill(W.badEdit, { n: x.found.length }) : x.head === 'none' || x.head === 'absent' ? '' : fill(W.refused, { n: x.found.length });
  const links = x.head === 'edit' ? [{ label: W.back, href: sceneHref(id, { choose: v.choose }) }] : [{ label: x.D?.page?.nav?.home ?? 'Scene cues', href: BASE }];
  return { status: x.status, html: said(x.D, v, id, said_, x.found, links) };
}

/** A scene's cue sheet page. @param {string} id @param {{ edit?: string | null, choose?: string, t?: string, cue?: string, fire?: string, theme?: string, path?: string, search?: URLSearchParams }} v */
export async function scenePage(id, v) {
  seq = 0;
  const X = await build(id, v);
  if (!X.ok) return notBuilt(X, v, id);
  const W = X.W, S = W.sheet, { figure, data, scripts } = figureWith(X, id), q = { edit: v.edit, choose: v.choose, t: v.t, cue: v.cue, fire: v.fire };
  const opening = Number(v.t) || 0;
  const seconds = X.P.seconds;
  const body = `  <header class="sc-head"><p class="sc-badge">${esc(W.design)}</p><h1>${esc(X.scene.title)}</h1><p>${esc(X.sheet.about ?? X.scene.about)}</p></header>
  <div class="sc-figure-wrap" aria-label="${esc(S.figure)}">${pathNav(X, id, q)}
${figure}</div>
  <section class="sc-sheet" data-sc-sheet data-scene="${esc(id)}" data-lead="${W.lead}" data-seconds="${num(seconds, 3)}" data-opening="${num(opening)}" aria-label="${esc(S.title)}">
    <div class="sc-section"><h2 class="sc-hd">${gl(W.glyphs.timeline)}${esc(S.timeline.heading)}</h2><p class="sc-about">${esc(S.timeline.about)}</p>
${timelineOf(X, q, id)}
      <div class="sc-live" data-sc-live aria-live="off" aria-label="${esc(S.live.heading)}"><span class="sc-quiet" data-sc-live-none>${esc(S.live.none)}</span></div></div>
    <div class="sc-split">
      <div class="sc-section"><h2 class="sc-hd">${gl(W.glyphs.stack)}${esc(S.stack.heading)}</h2><p class="sc-about">${esc(S.stack.about)}</p>
${stackOf(X, q, id)}</div>
      <div data-sc-inspector-slot data-href="${esc(`${BASE}scenes/${encodeURIComponent(id)}/inspector`)}" data-edit="${esc(v.edit ?? '')}" data-choose="${esc(v.choose ?? '')}">${inspectorOf(X, q, id)}</div>
    </div>
    <div class="sc-section"><h2 class="sc-hd">${gl(W.glyphs.mix)}${esc(S.mix.heading)}</h2><p class="sc-about">${esc(S.mix.about)}</p>${mixRules(X)}</div>
    <div class="sc-section sc-data"><h2 class="sc-hd">${gl(W.glyphs.data)}${esc(S.data.heading)}</h2><p class="sc-about">${esc(S.data.about)}</p>
      <details><summary>${esc(S.data.open)}</summary><button type="button" class="wb-btn wb-btn-ghost wb-btn-sm" data-sc-copy data-copied="${esc(S.data.copied)}" hidden>${gl(W.glyphs.copy)}<span data-sl-word>${esc(S.data.copy)}</span></button><pre data-sc-sheet-json>${esc(JSON.stringify(X.sheet, null, 2))}</pre></details></div>
  </section>`;
  return { status: 200, html: shell(X.D, v, { title: X.scene.title, crumbs: [{ label: W.nav.home, href: BASE }, { label: X.scene.title }], css: [`${LAYER}styles/scene.css`], body, data, scripts }) };
}

/** The inspector alone, as the sheet swaps it in. @param {string} id @param {{ edit?: string | null, choose?: string, t?: string, cue?: string, fire?: string }} q */
export async function inspectorPage(id, q) {
  seq = 5000;
  const X = await build(id, q);
  if (!X.ok) return { status: X.status, html: `<aside class="sc-inspector" id="sc-inspector" data-sc-inspector><ul class="sc-found">${X.found.map((f) => `<li>${esc(f)}</li>`).join('')}</ul></aside>` };
  return { status: 200, html: inspectorOf(X, q, id) };
}

/** A slug for an id of a cue the director adds. @param {string} s */
const slug = (s) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);

/**
 * A change merged into the edits and held to the contract and to every check; the person is sent on to the page with the new ?edit=, or told what was found.
 * @param {string} id @param {Record<string, string>} q
 */
export async function changePage(id, q) {
  seq = 0;
  const X = await build(id, { edit: q.edit, choose: q.choose });
  const back = { choose: q.choose, t: q.t, theme: q.theme };
  if (!X.ok) return notBuilt(X, { theme: q.theme, choose: q.choose, path: `${BASE}scenes/${id}/change` }, id);
  const W = X.W, key = q.cue ?? '';
  /** @type {any} */
  const edits = JSON.parse(JSON.stringify(X.edits ?? {}));
  if (q.undo) {
    if (q.undo === 'all') return { status: 303, location: sceneHref(id, { ...back, cue: q.cue }) };
    if (edits.change) delete edits.change[q.undo];
    if (edits.add) edits.add = edits.add.filter((/** @type {any} */ c) => c.id !== q.undo);
  } else if (q.op === 'add') {
    const after = X.plan.cues.find((/** @type {any} */ c) => c.key === key);
    if (!after || !q.label) return { status: 422, html: said(X.D, { theme: q.theme }, id, '', [W.problems.needsNothing], [{ label: W.problems.back, href: sceneHref(id, { ...back, edit: q.edit, cue: key }) }]) };
    if (!q.sound && !q.vfx) return { status: 422, html: said(X.D, { theme: q.theme }, id, '', [W.sheet.change.addNeedsOne], [{ label: W.problems.back, href: sceneHref(id, { ...back, edit: q.edit, cue: key }) }]) };
    const taken = new Set([...X.plan.cues.map((/** @type {any} */ c) => c.key)]);
    let cid = slug(q.label) || 'added', k = 2;
    while (taken.has(cid)) cid = `${slug(q.label) || 'added'}-${k++}`;
    /** @type {any[]} */
    const play = [];
    if (q.sound) play.push({ sound: q.sound, gain: W.defaults.addGain, ...(q.from ? { from: q.from } : {}) });
    if (q.vfx) play.push({ vfx: q.vfx, ...(q.from ? { on: q.from } : {}) });
    const cue = { id: cid, label: q.label.slice(0, 60), meaning: fill(W.sheet.change.addMeaning, { cue: after.label }), on: { after: key }, ...(q.wait ? { wait: q.wait === '' ? 0 : Number(q.wait) } : {}), play };
    edits.add = [...(edits.add ?? []), cue];
    q = { ...q, cue: cid };
  } else {
    /** @type {any} */
    const ch = { ...(edits.change?.[key] ?? {}) };
    if (q.mute === '1') ch.mute = true; else if (q.mute === '0') delete ch.mute;
    if (q.wait !== undefined && q.wait !== '') ch.wait = Number.isFinite(Number(q.wait)) ? Number(q.wait) : q.wait;
    if (q.gain !== undefined && q.gain !== '') ch.gain = Number.isFinite(Number(q.gain)) ? Number(q.gain) : q.gain;
    if (q.sound) ch.sound = q.sound;
    if (q.vfx) ch.vfx = q.vfx;
    const cue = X.plan.cues.find((/** @type {any} */ c) => c.key === key), played = playedOf(X, key);
    if (q.mark && cue?.on.kind === 'mark') {
      const first = X.scene.things.find((/** @type {any} */ t) => t.id === cue.on.things?.[0]);
      const raw = played?.on;
      ch.on = raw?.mark !== undefined || raw?.object !== undefined || raw?.thing !== undefined ? { ...raw, mark: q.mark } : { mark: q.mark, action: cue.on.action, object: cue.object ?? first?.object };
    }
    if (q.after) ch.on = { after: q.after };
    if (!Object.keys(ch).length) return { status: 303, location: sceneHref(id, { ...back, edit: q.edit, cue: key }) };
    edits.change = { ...(edits.change ?? {}), [key]: ch };
  }
  if (edits.change && !Object.keys(edits.change).length) delete edits.change;
  if (edits.add && !edits.add.length) delete edits.add;
  const empty = !Object.keys(edits).length;
  const encoded = empty ? null : X.C.encodeEdits(edits);
  // Held to the contract and to every check, before the person is sent on: a change that breaks one is said, not drawn.
  const Y = empty ? X : await build(id, { edit: encoded, choose: q.choose });
  if (!Y.ok) return { status: 422, html: said(Y.D, { theme: q.theme }, id, fill(Y.D.page.problems.badEdit, { n: Y.found.length }), Y.found, [{ label: W.problems.back, href: sceneHref(id, { ...back, edit: q.edit, cue: key }) }]) };
  return { status: 303, location: sceneHref(id, { ...back, edit: encoded, cue: q.cue ?? key }) };
}

/* ------------------------------------------------------------------------------------------------------------------------------ the review page */
/** @param {string} digest this design's clip, by its digest */
export function soundBytes(digest) {
  const D = load(), clip = Object.values(D.sound?.clips ?? {}).find((/** @type {any} */ c) => c.sha256 === digest);
  const file = path.join(DESIGN, 'data/sound', `${digest}.wav`);
  if (!clip || !fs.existsSync(file)) return null;
  const bytes = fs.readFileSync(file);
  return createHash('sha256').update(bytes).digest('hex') === digest ? bytes : null;
}

/** The mode a scene's binding played in. @param {any} W @param {string} mode */
const modeWords = (W, mode) => W.review.scene.modes[mode] ?? mode;

/** Which cues of a plan carry a binding the scene had. @param {any} plan @param {any} scene @param {any} binding */
function carriers(plan, scene, binding) {
  const things = new Map(scene.things.map((/** @type {any} */ t) => [t.id, t]));
  return plan.cues.filter((/** @type {any} */ c) => {
    const sounds = c.play.filter((/** @type {any} */ r) => r.kind === 'sound').flatMap(clipIds);
    if (!sounds.includes(binding.clip)) return false;
    if (binding.link) return c.on.kind === 'arrive' && c.on.link === binding.link;
    if (c.on.kind !== 'mark' && c.on.kind !== 'while') return false;
    const objects = new Set([c.object, ...(c.on.things ?? []).map((/** @type {string} */ t) => /** @type {any} */ (things.get(t))?.object)]);
    return objects.has(binding.object) && c.on.action === binding.action;
  });
}

/** The review page. @param {{ theme?: string, path?: string, search?: URLSearchParams }} v */
export async function reviewPage(v = {}) {
  seq = 0;
  const D = load(), found = pageFound(D);
  if (found.length) return { status: 500, html: said(D, v, 'Scene cues', '', found) };
  const W = D.page, RV = W.review, { C, absent } = await compiler();
  const sceneIds = Object.keys(D.cues);
  /** @type {{ id: string, X: any }[]} */
  const built = [];
  if (C) for (const id of sceneIds) built.push({ id, X: await build(id, {}, { D }) });
  const plans = built.filter((b) => b.X.ok).map((b) => b.X);
  const clips = C ? (() => { try { return C.clipsOf(loadLayer(), D); } catch { return {}; } })() : {};
  const notices = [];
  if (!C) notices.push(`<p class="sc-notice is-bad">${esc(fill(W.problems.noCompile, { file: 'scripts/compile.mjs' }))} ${esc(String(absent?.message ?? ''))}</p>`);
  const scenes = built.map(({ id, X }) => {
    const sc = X.ok ? X.scene : loadLayer().scenes[id];
    const head = `<h3>${esc(sc?.title ?? id)}</h3><p>${esc(D.cues[id].about)}</p>`;
    if (!X.ok) return `<li class="sc-scene">${head}<p class="sc-notice is-bad">${esc(fill(RV.scene.blocked, { n: X.found.length }))}</p><ul class="sc-found">${X.found.map((/** @type {string} */ f) => `<li>${esc(f)}</li>`).join('')}</ul></li>`;
    const own = X.plan.cues.filter((/** @type {any} */ c) => c.source !== 'type').length, typed = X.plan.cues.length - own;
    /** @type {Map<string, number>} */
    const kinds = new Map();
    for (const f of X.F) kinds.set(f.kind, (kinds.get(f.kind) ?? 0) + 1);
    const chips = KINDS.filter((k) => kinds.has(k)).map((k) => { const t = W.triggers[triggerKey(k)]; return `<li class="sc-chip">${guide(t.glyph, t.label, tipOf(t.label, t.meaning, [[RV.scene.firings.replace('{n}', String(kinds.get(k))), '']]), { text: t.label })}<span class="sc-n">${kinds.get(k)}</span></li>`; }).join('');
    const n = namesOf(X);
    const rowsOf = (sc.effects ?? []).map((/** @type {any} */ b) => {
      const by = carriers(X.plan, sc, b), words = b.link ? fill(RV.scene.link, { link: (sc.links ?? []).find((/** @type {any} */ l) => l.id === b.link)?.label ?? b.link }) : fill(RV.scene.object, { object: n.typeName(b.object), action: n.actionName(b.object, b.action), mode: modeWords(W, b.mode) });
      const carried = by.length ? by.map((/** @type {any} */ c) => `<a href="${esc(sceneHref(id, { cue: c.key }))}#sc-inspector">${esc(c.label)}</a>`).join(', ') : `<span class="is-missing">${esc(RV.scene.notCarried)}</span>`;
      return `<tr><td>${esc(words)}</td><td class="is-n">${esc(b.clip)} ${esc(fill(RV.scene.gain, { gain: pct(W, b.gain) }))}</td><td>${carried}</td></tr>`;
    }).join('');
    const table = rowsOf ? `<div class="sc-scroll"><table class="sc-table"><thead><tr><th>${esc(RV.scene.binding)}</th><th>${esc(W.responses.sound.label)}</th><th>${esc(RV.scene.carriedBy)}</th></tr></thead><tbody>${rowsOf}</tbody></table></div>` : `<p class="sc-quiet">${esc(RV.scene.none)}</p>`;
    return `<li class="sc-scene">${head}
      <div class="sc-counts"><span>${esc(fill(RV.scene.cues, { n: own }))}</span><span>${esc(fill(RV.scene.typeCues, { n: typed }))}</span><span>${esc(fill(RV.scene.firings, { n: X.F.length }))}</span></div>
      <h3>${esc(RV.scene.byKind)}</h3><ul class="sc-chips">${chips}</ul>
      <h3>${gl(W.glyphs.scene)} ${esc(RV.scene.nothing)}</h3><p class="sc-quiet">${esc(RV.scene.nothingAbout)}</p>${table}
      <p><a class="wb-btn wb-btn-primary" href="${BASE}scenes/${encodeURIComponent(id)}">${esc(RV.scene.open)}</a></p></li>`;
  }).join('\n');
  const effects = Object.entries(D.vfx?.effects ?? {}).map(([id, e]) => {
    const ee = /** @type {any} */ (e), s = ee.type?.rig?.actions?.run?.seconds, used = plans.reduce((k, X) => k + X.plan.cues.filter((/** @type {any} */ c) => c.play.some((/** @type {any} */ r) => r.kind === 'vfx' && r.effect === id)).length, 0);
    return `<li class="sc-card"><div class="sc-hd">${guide(ee.glyph, ee.label, tipOf(ee.label, ee.meaning, [[RV.effects.lasts, s ? sec(W, s) : ''], [RV.effects.stands, `${W.stands[ee.stands]}${ee.fits ? `, ${W.stands.face}` : ''}`]]), { text: ee.label })}</div><p>${esc(ee.meaning)}</p><p class="sc-quiet">${esc(RV.effects.lasts)} ${esc(s ? sec(W, s) : '')} · ${esc(W.stands[ee.stands])}</p><p class="sc-quiet">${esc(used ? fill(RV.effects.playedBy, { n: used }) : RV.effects.playedByNone)}</p></li>`;
  }).join('');
  const clipRows = Object.entries(clips).map(([id, c]) => {
    const k = /** @type {any} */ (c);
    return `<tr><td><code>${esc(id)}</code><br><span class="sc-quiet">${esc(k.description ?? '')}</span></td><td class="is-n">${esc(sec(W, k.seconds))}</td><td><span class="sc-g" tabindex="0" aria-describedby="sc-tip-${++seq}"><code>${esc(String(k.sha256).slice(0, 12))}</code><span class="sc-tip" role="tooltip" id="sc-tip-${seq}">${tipOf(RV.clips.digest, '', [['sha256', k.sha256]])}</span></span></td><td>${esc(RV.clips.catalogs[k.from] ?? k.from)}</td><td>${k.recipe ? esc(fill(RV.clips.recipeOf, { id: k.recipe.id, digest: String(k.recipe.sha256).slice(0, 12) })) : `<span class="sc-quiet">${esc(RV.clips.noRecipe)}</span>`}</td><td><audio controls preload="none" src="${esc(k.file)}" aria-label="${esc(`${RV.clips.hear}: ${id}`)}"></audio></td></tr>`;
  }).join('');
  const mixer = plans[0] ? mixRules(plans[0]) : (() => { const M = D.mix, R = RV.mix, w = (/** @type {number} */ x) => fill(W.units.world, { value: x }); return `<ul class="sc-lines">${[['rolloff', { near: w(M.rolloff.near), far: w(M.rolloff.far), floor: pct(W, M.rolloff.floor), step: num(M.rolloff.step) }], ['limit', { n: M.limit.perClip }], ['vary', { gain: pct(W, M.vary.gain), rate: fill(W.units.rate, { value: num(M.vary.rate * 100, 1) }) }]].map(([k, vv]) => `<li class="sc-line">${guide(R[/** @type {string} */ (k)].glyph, R[/** @type {string} */ (k)].label, tipOf(R[/** @type {string} */ (k)].label, fill(R[/** @type {string} */ (k)].meaning, /** @type {any} */ (vv)), []))}<span>${esc(fill(R[/** @type {string} */ (k)].says, /** @type {any} */ (vv)))}</span></li>`).join('')}</ul>`; })();
  const body = `  <header class="sc-head"><p class="sc-badge">${esc(W.design)}</p><h1>${esc(RV.title)}</h1><p>${esc(RV.about)}</p></header>
  ${notices.join('')}
  <ul class="sc-lines">${RV.proves.map((/** @type {string} */ p) => `<li class="sc-line"><span>${esc(p)}</span></li>`).join('')}</ul>
  <section class="sc-section"><h2>${esc(RV.modelHeading)}</h2><ul class="sc-lines">${RV.model.map((/** @type {any} */ m) => `<li class="sc-line">${guide(m.glyph, m.label, tipOf(m.label, m.meaning), { text: m.label })}<span>${esc(m.says)}</span></li>`).join('')}</ul></section>
  <section class="sc-section"><h2>${esc(RV.scenesHeading)}</h2><ul class="sc-lines">${scenes || `<li class="sc-line"><span>${esc(RV.scene.noSheet)}</span></li>`}</ul></section>
  <section class="sc-section"><h2 class="sc-hd">${gl(W.glyphs.effects)}${esc(RV.effects.heading)}</h2><p class="sc-about">${esc(RV.effects.about)}</p><ul class="sc-cards">${effects}</ul><p><a class="wb-btn wb-btn-ghost" href="${BASE}effects">${esc(RV.effects.open)}</a></p></section>
  <section class="sc-section"><h2 class="sc-hd">${gl(W.glyphs.clips)}${esc(RV.clips.heading)}</h2><p class="sc-about">${esc(RV.clips.about)}</p>${clipRows ? `<div class="sc-scroll"><table class="sc-table"><thead><tr><th>${esc(RV.clips.clip)}</th><th>${esc(RV.clips.lasts)}</th><th>${esc(RV.clips.digest)}</th><th>${esc(RV.clips.from)}</th><th>${esc(RV.clips.recipe)}</th><th>${esc(RV.clips.hear)}</th></tr></thead><tbody>${clipRows}</tbody></table></div>` : ''}</section>
  <section class="sc-section"><h2 class="sc-hd">${gl(W.glyphs.mix)}${esc(RV.mix.heading)}</h2><p class="sc-about">${esc(RV.mix.about)}</p>${mixer}</section>`;
  return { status: 200, html: shell(D, { path: BASE, ...v }, { title: RV.title, crumbs: [{ label: W.nav.home }], body, narrow: true }) };
}

/* ------------------------------------------------------------------------------------------------------------------------------ the effects gallery */
/** The scene and the cue sheet of the gallery, built from the effects. @param {any} L @param {any} D */
function galleryOf(L, D) {
  const G = D.page.gallery, fx = Object.entries(D.vfx?.effects ?? {}), n = fx.length, cols = Math.min(G.row, n), rows = Math.ceil(n / G.row);
  const seconds = (/** @type {any} */ e) => e.type?.rig?.actions?.run?.seconds ?? 1;
  const step = Math.max(1, ...fx.map(([, e]) => seconds(e))) + G.gap;
  const round = (/** @type {number} */ v) => Math.round(v * 1000) / 1000;
  const things = fx.map(([id, e], i) => ({ id: `${G.pedestal}-${id}`, object: G.pedestal, at: [round(((i % G.row) - (cols - 1) / 2) * G.spacing[0]), 0, round((Math.floor(i / G.row) - (rows - 1) / 2) * G.spacing[1])], label: /** @type {any} */ (e).label }));
  // The camera comes to each effect in turn, close enough to judge it, a little before it plays, and holds there while it plays (a locked shot).
  const shots = things.map((t, i) => ({ shot: [t.id], view: G.view, start: round(Math.max(0, i * step + 0.5 - G.shot.lead)), seconds: round(step), fixed: true, glide: G.shot.glide, zoom: G.shot.zoom }));
  const scene = {
    $schema: '../../contracts/scene.draft.schema.json', id: G.sceneId, title: D.page.gallery.title, about: G.sceneAbout, source: { description: G.sourceDescription },
    objects: [G.floor, G.pedestal], things: [{ id: 'floor', object: G.floor, at: [0, 0, 0], ground: true }, ...things],
    time: { seconds: round(n * step + G.rest), loop: true, autoplay: true }, tracks: shots, camera: { view: G.view, frame: things.map((t) => t.id) },
  };
  const sheet = {
    $schema: '../../contracts/cues.draft.schema.json', scene: G.sceneId, about: G.sceneAbout,
    cues: fx.map(([id, e], i) => ({ id, label: /** @type {any} */ (e).label, meaning: fill(G.cueMeaning, { label: /** @type {any} */ (e).label, meaning: /** @type {any} */ (e).meaning }), on: { at: round(i * step + 0.5) }, play: [{ vfx: id, on: things[i].id }] })),
  };
  void L;
  return { scene, sheet };
}

/** Every effect on a pedestal on a studio floor, played in turn. @param {{ t?: string, fire?: string, theme?: string, path?: string, search?: URLSearchParams }} v */
export async function galleryPage(v = {}) {
  seq = 0;
  const D = load(), found = pageFound(D);
  if (found.length) return { status: 500, html: said(D, v, 'Scene cues', '', found) };
  const W = D.page, G = W.gallery;
  const { scene, sheet } = galleryOf(null, D);
  const X = await build(G.sceneId, {}, { D, scene, sheet });
  if (!X.ok) return notBuilt(X, v, G.sceneId);
  const { figure, data, scripts } = figureWith(X, G.sceneId), n = namesOf(X);
  const list = sheet.cues.map((c) => {
    const f = X.F.find((x) => x.cue === c.id), e = /** @type {any} */ (D.vfx.effects[c.id]), s = e.type?.rig?.actions?.run?.seconds;
    const href = `${BASE}effects?${new URLSearchParams({ t: String(num(Math.max(0, (f?.at ?? 0) - W.lead))), fire: f?.key ?? '' })}`;
    const tip = tipOf(e.label, e.meaning, [[W.sheet.inspector.lasts, s ? sec(W, s) : ''], [W.sheet.inspector.stands, `${W.stands[e.stands]}${e.fits ? `, ${W.stands.face}` : ''}`]]);
    return `<li class="sc-card">${guide(e.glyph, e.label, tip, { text: e.label })}<p>${esc(e.meaning)}</p><p class="sc-quiet">${esc(sec(W, s ?? 0))} · ${esc(W.stands[e.stands])}</p><a class="wb-btn wb-btn-ghost wb-btn-sm" href="${esc(href)}" data-sc-fire="${esc(f?.key ?? '')}" data-cue="${esc(c.id)}" data-at="${num(f?.at ?? 0, 3)}">${gl(W.responses.vfx.glyph)}${esc(fill(G.play, { label: e.label }))}</a></li>`;
  }).join('');
  void n;
  const body = `  <header class="sc-head"><p class="sc-badge">${esc(W.design)}</p><h1>${esc(G.title)}</h1><p>${esc(G.about)}</p></header>
  <div class="sc-figure-wrap" aria-label="${esc(W.sheet.figure)}">
${figure}</div>
  <section class="sc-sheet" data-sc-sheet data-scene="${esc(G.sceneId)}" data-lead="${W.lead}" data-seconds="${num(X.P.seconds, 3)}" data-opening="${num(Number(v.t) || 0)}">
    <div class="sc-section"><h2 class="sc-hd">${gl(W.glyphs.effects)}${esc(G.listHeading)}</h2><ul class="sc-cards">${list}</ul>
      <div class="sc-live" data-sc-live aria-live="off"><span class="sc-quiet" data-sc-live-none>${esc(W.sheet.live.none)}</span></div></div>
  </section>`;
  return { status: 200, html: shell(D, { path: `${BASE}effects`, ...v }, { title: G.title, crumbs: [{ label: W.nav.home, href: BASE }, { label: W.nav.effects }], css: [`${LAYER}styles/scene.css`], body, data, scripts }) };
}
