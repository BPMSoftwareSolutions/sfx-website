// @ts-check
/**
 * The troubleshooting view, pure: the state a scene leaves after each beat, and the shell and the agent's dock drawn from it. The shell is
 * circuit maintenance's (its top bar, view bar and stage, drawn by its stylesheet), each place's page held in its frame or drawn as its lenses;
 * the dock is the repair agent's ag-dock in Troubleshoot, one question worked across places. What it shows follows from the investigation's data and what has been done:
 * the angles read, the explanations each one bears on, the findings their angles raise, the fix and where it was checked.
 *
 *   initial(D, scene) → state     apply(D, s, target) → state     typeIn(s, target, text) → state     seek(D, scene, k) → state after k beats
 *   statusOf(D, inv, s, h)        standing, refuted, established or unresolved, with the places that support it
 *   targets(D, s)                 every target the screen draws now, as a beat names it
 *   shellHtml(D, s)               the whole page but the held page itself, which the browser puts in its frame (js/mount.js)
 */
import { fill } from '../../circuit-maintenance/js/model.js';
import { icon } from '../../circuit-maintenance/js/lens.js';
import { paintOf } from '../../coding-agent/js/syntax.js';
import GL from '../data/glyphs.json' with { type: 'json' };

/** @param {any} v */
export const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ------------------------------------------------------------------ the state

/** The beats of a scene, each with its chapter. @param {any} scene */
export const beatsOf = (scene) => scene.chapters.flatMap((/** @type {any} */ c) => c.beats.map((/** @type {any} */ b) => ({ ...b, chapter: c.id })));

/** @param {any} D @param {string} id */
export function initial(D, id) {
  const scene = D.scenes[id];
  return { scene: id, at: 0, screen: scene.start.screen, cont: false, presses: /** @type {string[]} */ ([]), dock: false, asked: false, form: /** @type {Record<string, string>} */ ({}), read: /** @type {string[]} */ ([]), drafted: /** @type {string[]} */ ([]), verified: /** @type {string[]} */ ([]), made: /** @type {string[]} */ ([]), open: /** @type {any} */ (null), done: false };
}

/** @param {any} D @param {any} s */
export const invOf = (D, s) => D.investigations[D.scenes[s.scene].use];
/** @param {any} D @param {string} id */
const screenOf = (D, id) => D.screens[id];
/** The frame a screen holds its page in, by its design and scene (or address), so two moments of one page are one frame. @param {any} D @param {string} id */
export const keyOf = (D, id) => screenOf(D, id)?.held?.key ?? null;

/** Every item still to do, in order: the angles to read, the fixes to make, the checks to make. @param {any} D @param {any} s */
export function pendingOf(D, s) {
  const inv = invOf(D, s);
  return [
    ...inv.angles.filter((/** @type {any} */ a) => !s.read.includes(a.id)).map((/** @type {any} */ a) => ({ kind: 'angle', id: a.id, screen: a.screen })),
    ...inv.remedies.filter((/** @type {any} */ r) => !s.made.includes(r.id)).map((/** @type {any} */ r) => ({ kind: 'remedy', id: r.id, screen: r.screen })),
    ...inv.verify.filter((/** @type {any} */ v) => !s.verified.includes(v.id)).map((/** @type {any} */ v) => ({ kind: 'verify', id: v.id, screen: v.screen })),
  ];
}

/** The screen a place opens on: where the next thing to do there is, else the screen the investigation last used there. @param {any} D @param {any} s @param {string} place */
export function screenAt(D, s, place) {
  const next = pendingOf(D, s).find((x) => screenOf(D, x.screen).place === place);
  if (next) return next.screen;
  const inv = invOf(D, s);
  const all = [inv.symptom.screen, ...inv.angles.map((/** @type {any} */ a) => a.screen), ...inv.remedies.flatMap((/** @type {any} */ r) => [r.screen, r.then].filter(Boolean)), ...inv.verify.map((/** @type {any} */ v) => v.screen)];
  return [...all].reverse().find((id) => screenOf(D, id).place === place) ?? null;
}

/** Whether an item's screen is the one shown, or a later moment of the same held page the agent has worked it to. @param {any} D @param {any} s @param {string} screen */
const here = (D, s, screen) => s.screen === screen || (s.presses.length > 0 && keyOf(D, screen) !== null && keyOf(D, screen) === keyOf(D, s.screen));

/** Move to a screen: the held page is kept where the agent worked it there, else opened afresh. @param {any} D @param {any} s @param {string} screen */
function go(D, s, screen) {
  if (screen === s.screen) return s;
  const cont = s.presses.length > 0 && keyOf(D, screen) !== null && keyOf(D, screen) === keyOf(D, s.screen);
  return { ...s, screen, cont, presses: [] };
}

/** The state after a target is pressed. @param {any} D @param {any} s0 @param {string} t */
export function apply(D, s0, t) {
  const inv = invOf(D, s0);
  const [kind, ...rest] = t.split(':');
  const id = rest.join(':');
  let s = { ...s0 };
  const find = (/** @type {any[]} */ list) => list.find((x) => x.id === id);
  switch (kind) {
    case 'agent': return { ...s, dock: !s.dock };
    case 'ask': return { ...s, asked: true };
    case 'place': return { ...go(D, s, screenAt(D, s, id) ?? s.screen), open: null };
    case 'status': return { ...go(D, s, screenAt(D, s, 'workspace') ?? s.screen), open: null };
    case 'section': {
      const sc = Object.values(D.screens).find((/** @type {any} */ x) => x.place === 'workspace' && x.section === id);
      return { ...go(D, s, /** @type {any} */ (sc).id), open: null };
    }
    case 'read': case 'run': {
      const a = find(inv.angles);
      s = go(D, s, a.screen);
      return { ...s, read: [...s.read, a.id], open: null };
    }
    case 'angle': {
      const a = find(inv.angles);
      if (!s.read.includes(id) && a.run) return { ...s, drafted: [...s.drafted, id], open: { kind: 'angle', id } };
      return { ...s, open: s.open?.kind === 'angle' && s.open.id === id ? null : { kind: 'angle', id } };
    }
    case 'hyp': return { ...s, open: { kind: 'hyp', id } };
    case 'finding': return { ...s, open: { kind: 'finding', id } };
    case 'need': return s;
    case 'remedy': {
      const r = find(inv.remedies);
      s = { ...go(D, s, r.screen), open: { kind: 'remedy', id } };
      return r.who === 'platform' && !s.made.includes(id) ? { ...s, made: [...s.made, id] } : s;
    }
    case 'approve': return { ...s, made: [...s.made, id], open: null };
    case 'objective': {
      const r = inv.remedies.find((/** @type {any} */ x) => x.objective);
      return { ...go(D, { ...s, made: [...s.made, r.id] }, r.then), presses: [] };
    }
    case 'verify': {
      const v = find(inv.verify);
      s = go(D, s, v.screen);
      return { ...s, verified: [...s.verified, v.id], open: null };
    }
    case 'done': return { ...s, done: true, open: null };
    case 'close': return { ...s, open: null };
    case 'in': return { ...s, presses: [...s.presses, id] };
    case 'screen': return s;
    default: throw new Error(`no target ${t}`);
  }
}

/** @param {any} s @param {string} t @param {string} text */
export const typeIn = (s, t, text) => (t.startsWith('in:') ? { ...s, presses: [...s.presses, `${t.slice(3)}\n${text}`] } : { ...s, form: { ...s.form, [t.replace(/^input:/, '')]: text } });

/** The state after the first k beats of a scene, each action done as the player does it. @param {any} D @param {string} id @param {number} k */
export function seek(D, id, k) {
  let s = initial(D, id);
  for (const b of beatsOf(D.scenes[id]).slice(0, k)) {
    for (const a of b.do) {
      if (a.click) s = apply(D, s, a.click);
      else if (a.type) s = typeIn(s, a.type, a.text);
    }
  }
  return { ...s, at: k };
}

// ------------------------------------------------------------------ what follows from the state

/** @param {any} D @param {any} inv @param {string} angleId */
const placeOfAngle = (D, inv, angleId) => screenOf(D, inv.angles.find((/** @type {any} */ a) => a.id === angleId).screen).place;

/** The explanations in play: from the start, or raised by an angle read. @param {any} inv @param {any} s */
export const shownHyps = (inv, s) => inv.hypotheses.filter((/** @type {any} */ h) => !h.raisedBy || s.read.includes(h.raisedBy));

/** How an explanation stands on the record angles read so far. @param {any} D @param {any} inv @param {any} s @param {string} h */
export function statusOf(D, inv, s, h) {
  const rec = inv.angles.filter((/** @type {any} */ a) => s.read.includes(a.id) && a.kind === 'record' && a.bears[h]);
  const places = [...new Set(rec.filter((/** @type {any} */ a) => a.bears[h] === 'supports').map((/** @type {any} */ a) => placeOfAngle(D, inv, a.id)))];
  if (rec.some((/** @type {any} */ a) => a.bears[h] === 'refutes')) return { status: 'refuted', places };
  if (rec.some((/** @type {any} */ a) => a.bears[h] === 'unresolved')) return { status: 'unresolved', places };
  return { status: places.length >= D.look.troubleshoot.establishedFrom ? 'established' : 'standing', places };
}

/** The findings whose angles have all been read. @param {any} inv @param {any} s */
export const shownFindings = (inv, s) => inv.findings.filter((/** @type {any} */ f) => f.from.every((/** @type {string} */ a) => s.read.includes(a)));

/** The needs filed so far: each shown finding's, and each fix the platform makes. @param {any} inv @param {any} s */
export const filedNeeds = (inv, s) => [...new Set([...shownFindings(inv, s).map((/** @type {any} */ f) => f.need), ...inv.remedies.filter((/** @type {any} */ r) => s.made.includes(r.id)).map((/** @type {any} */ r) => r.need)].filter(Boolean))];

/** The places a fix has been checked from. @param {any} D @param {any} inv @param {any} s */
export const checkedFrom = (D, inv, s) => [...new Set(inv.verify.filter((/** @type {any} */ v) => s.verified.includes(v.id)).map((/** @type {any} */ v) => screenOf(D, v.screen).place))];

/** Whether the investigation can close: the cause established, every fix made, every check made from enough places. @param {any} D @param {any} s */
export function complete(D, s) {
  const inv = invOf(D, s);
  return statusOf(D, inv, s, inv.cause).status === 'established' && inv.remedies.every((/** @type {any} */ r) => s.made.includes(r.id)) && inv.verify.every((/** @type {any} */ v) => s.verified.includes(v.id)) && checkedFrom(D, inv, s).length >= D.look.troubleshoot.verifiedFrom;
}

/** The places the view bar's switch draws, in the rail's order. @param {any} D */
export const placesShown = (D) => D.shell.places.filter((/** @type {any} */ x) => D.surface.shell.rail.includes(x.id));

/** Every target the screen draws now, as beats name them (the held page's own parts aside: in:<target>). @param {any} D @param {any} s */
export function targets(D, s) {
  const inv = invOf(D, s), sc = screenOf(D, s.screen), out = new Set(['agent', 'status:workspace']);
  if (sc.held || sc.kind === 'reads' || sc.kind === 'workspace') out.add('screen:frame');
  if (sc.kind === 'observed') out.add('screen:words');
  // An open explanation is pressed to close it; nothing else open draws a close.
  if (s.dock && s.open?.kind === 'hyp') out.add('close');
  for (const p of placesShown(D)) out.add(`place:${p.id}`);
  if (sc.place === 'workspace') for (const x of D.surface.shell.sections.workspace) out.add(`section:${x.id}`);
  if (sc.kind === 'strip' && !sc.strip.run) { out.add('input:objective'); out.add('objective:go'); }
  if (!s.dock) return out;
  if (!s.asked) { out.add('input:ask'); out.add('ask:go'); return out; }
  for (const h of shownHyps(inv, s)) out.add(`hyp:${h.id}`);
  for (const a of inv.angles) {
    if (s.read.includes(a.id)) out.add(`angle:${a.id}`);
    else if (here(D, s, a.screen)) { if (a.run) out.add(s.drafted.includes(a.id) ? `run:${a.id}` : `angle:${a.id}`); else out.add(`read:${a.id}`); }
  }
  for (const f of shownFindings(inv, s)) { out.add(`finding:${f.id}`); if (f.need) out.add(`need:${f.need}`); }
  if (statusOf(D, inv, s, inv.cause).status === 'established') {
    for (const r of inv.remedies) { out.add(`remedy:${r.id}`); if (r.need) out.add(`need:${r.need}`); if (r.who === 'person' && !r.objective && s.open?.kind === 'remedy' && s.open.id === r.id && !s.made.includes(r.id)) out.add(`approve:${r.id}`); }
    if (inv.remedies.every((/** @type {any} */ r) => s.made.includes(r.id))) for (const v of inv.verify) if (!s.verified.includes(v.id) && here(D, s, v.screen)) out.add(`verify:${v.id}`);
  }
  if (complete(D, s) && !s.done) out.add('done');
  return out;
}

// ------------------------------------------------------------------ drawing: circuit maintenance's shell and dock, drawn by its stylesheet

/** A glyph that guides: the shared chip with its popup, on hover or keyboard focus, themed, with no script. Icon-only where cls says so. @param {string} g @param {string} title @param {string} [about] @param {string} [cls] */
export const guide = (g, title, about = '', cls = '') => `<span class="chips tb-g"><span class="chip ${cls}" tabindex="0" aria-label="${esc(title)}">${icon(g)}<span class="chip-w">${esc(title)}</span><span class="pop" role="tooltip"><b>${esc(title)}</b>${about ? `<span>${esc(about)}</span>` : ''}</span></span></span>`;
/** @param {string} t @param {string} inner @param {string} [cls] @param {string} [label] */
const btn = (t, inner, cls = '', label = '') => `<button type="button" class="${cls}" data-t="${esc(t)}"${label ? ` aria-label="${esc(label)}" title="${esc(label)}"` : ''}>${inner}</button>`;

/** @param {any} D @param {string} id */
const placeOf = (D, id) => D.shell.places.find((/** @type {any} */ p) => p.id === id);
/** The view or section a screen stands on, within its place. @param {any} D @param {any} sc */
const viewOf = (D, sc) => (placeOf(D, sc.place).views?.items ?? []).find((/** @type {any} */ v) => v.id === sc.view) ?? (sc.place === 'workspace' ? D.surface.shell.sections.workspace.find((/** @type {any} */ x) => x.id === sc.section) : null);

/** The top bar: the brand, the trail of the place and view open, and the bar's actions (the page's reads, Agent, the theme). @param {any} D @param {any} s */
function top(D, s) {
  const B = Object.fromEntries(D.shell.bar.map((/** @type {any} */ b) => [b.id, b])), sc = screenOf(D, s.screen), p = placeOf(D, sc.place), v = viewOf(D, sc);
  const reads = D.surface.shell.sections.workspace.find((/** @type {any} */ x) => x.id === 'reads');
  const crumbs = [btn(`place:${p.id}`, `${icon(p.glyph)}<span>${esc(p.label)}</span>`, `crumb${v ? '' : ' here'}`), ...(v ? [`<span class="crumb here">${icon(v.glyph)}<span>${esc(v.label)}</span></span>`] : [])];
  return `<header class="top"><span class="brand">${icon(B.brand.glyph)}<b>${esc(B.brand.label)}</b><span>${esc(D.surface.shell.client)}</span></span>`
    + `<nav class="crumbs" aria-label="${esc(D.shell.trail.label ?? p.label)}">${crumbs.join(`<i class="sep">${icon(GL.onward)}</i>`)}</nav>`
    + `<div class="top-acts">${guide(B.environment.glyph, B.environment.label, B.environment.about)}`
    + btn('status:workspace', `${icon(reads.glyph)}<span>${esc(reads.label)}</span>`, `tb${sc.section === 'reads' ? ' on' : ''}`, reads.about)
    + btn('agent', `${icon(B.agent.glyph)}<span>${esc(B.agent.label)}</span>`, `tb${s.dock ? ' on' : ''}`, B.agent.about)
    + btn('theme', `${icon(B.theme.glyph)}<span class="sr">${esc(B.theme.label)}</span>`, 'tb icon-only', B.theme.label)
    + `</div></header>`;
}

/** The view bar: the places as the switch, and the open place's views or sections beside it. @param {any} D @param {any} s */
function viewbar(D, s) {
  const sc = screenOf(D, s.screen), p = placeOf(D, sc.place);
  const places = placesShown(D);
  const seg = places.map((/** @type {any} */ x) => btn(`place:${x.id}`, `${icon(x.glyph)}${x.id === p.id ? `<span>${esc(x.label)}</span>` : `<span class="sr">${esc(x.label)}</span>`}`, `seg-b${x.id === p.id ? ' on' : ''}`, x.title)).join('');
  const views = (p.views?.items ?? []).map((/** @type {any} */ v) => `<span class="seg-b${v.id === sc.view ? ' on' : ''}" title="${esc(v.about)}">${icon(v.glyph)}<span>${esc(v.label)}</span></span>`).join('');
  const sections = sc.place === 'workspace' ? D.surface.shell.sections.workspace.map((/** @type {any} */ x) => btn(`section:${x.id}`, `${icon(x.glyph)}<span>${esc(x.label)}</span>`, `seg-b${x.id === sc.section ? ' on' : ''}`, x.about)).join('') : '';
  return `<div class="viewbar"><div class="seg" role="tablist" aria-label="${esc(D.shell.rail.label)}">${seg}</div>${views || sections ? `<div class="seg">${views}${sections}</div>` : ''}<p class="hint">${esc(sc.title)}</p></div>`;
}

/** Explorer's run strip: the shell's own, holding a run or none. @param {any} D @param {any} s @param {any} sc */
function strip(D, s, sc) {
  const W = D.shell.strip, X = D.surface.strip;
  const controls = Object.fromEntries(placeOf(D, 'explorer').strip.controls.map((/** @type {any} */ c) => [c.id, c]));
  const st = sc.strip.run ? D.shell.strips[sc.strip.run] : null;
  const objective = st ? '' : `<label class="tb-obj">${icon(controls.objective.glyph)}<input data-t="input:objective" data-form="objective" value="${esc(s.form.objective ?? '')}" placeholder="${esc(W['objective-hint'])}" aria-label="${esc(X.objective)}" autocomplete="off"></label>${btn('objective:go', `${icon(GL.objectiveGo)}<span>${esc(W['objective-go'])}</span>`, 'act primary')}`;
  const ctl = (/** @type {string} */ id) => guide(controls[id].glyph, controls[id].label, controls[id].about, 'icon-only');
  const run = st
    ? `<span class="tb-run tone-ok">${icon(GL.checkCircle)}<b>${esc(st.run.short)}</b><span>${esc(st.run.state)}</span></span>`
    : `<span class="tb-run tone-plain" title="${esc(W['none-about'])}">${icon(GL.none)}<b>${esc(W.none)}</b><span>${esc(W['none-about'])}</span></span>`;
  const most = st ? Math.max(st.x, ...st.marks.map((/** @type {any} */ m) => m.x)) : 1;
  const track = st ? `<span class="tb-track">${st.marks.map((/** @type {any} */ m) => `<i class="tb-mark ${esc(m.state)}" style="left:${(100 * m.x) / most}%" title="${esc(m.label)}"></i>`).join('')}<i class="tb-head" style="left:${(100 * st.x) / most}%"></i></span><span class="tb-at">${esc(st.at)}</span>` : '<span class="tb-track empty"></span>';
  return `<div class="tb-strip">${btn('strip:run', `${icon(controls.run.glyph)}<span>${esc(controls.run.label)}</span>`, 'tb', controls.run.about)}${objective}${run}${ctl('replay')}${ctl('pause')}${ctl('step')}${track}${ctl('speed')}${ctl('live')}</div>`;
}

/** A lens: the shared panel with its medal, title and line. @param {string} tone @param {string} g @param {string} title @param {string} line @param {string} body */
const lens = (tone, g, title, line, body) => `<section class="lens"><header class="lens-head tone-${tone}"><span class="medal">${icon(g)}</span><div class="lens-title"><h2>${esc(title)}</h2>${line ? `<p>${esc(line)}</p>` : ''}</div></header>${body}</section>`;

/** The page in the stage, where this design draws it: the shell's own states and places, as lenses. A held page is put in its frame by the browser. @param {any} D @param {any} s */
function page(D, s) {
  const sc = screenOf(D, s.screen), W = D.surface.screen, p = placeOf(D, sc.place), v = viewOf(D, sc);
  if (sc.kind === 'observed') return `<div class="tb-page">${lens('red', v?.glyph ?? p.glyph, v?.label ?? p.label, fill(W.observed, sc.observed), `<p class="tb-said" data-t="screen:words">${icon(GL.alert)}<span>${esc(sc.observed.words)}</span></p>`)}</div>`;
  if (sc.kind === 'empty') return `<div class="tb-page">${strip(D, s, { strip: { run: null } })}${lens('blue', v?.glyph ?? p.glyph, fill(D.shell.states.empty, { place: v?.label ?? p.title }), W.rule, '')}</div>`;
  if (sc.kind === 'strip') return `<div class="tb-page">${strip(D, s, sc)}${sc.held ? `<div class="tb-held" data-t="screen:frame" data-frame="${esc(sc.held.key)}"></div>` : lens('blue', p.glyph, fill(D.shell.states.empty, { place: p.title }), '', '')}</div>`;
  if (sc.kind === 'reads') {
    const from = placeOf(D, sc.reads.page);
    const rows = sc.reads.rows.map((/** @type {any} */ r) => `<tr class="${r.mark ? 'tb-mark-row' : ''}"><td>${esc(r.method)} ${esc(r.route)}</td><td class="tb-ok">${esc(r.status)}</td><td>${esc(r.ms)} ms</td><td>${esc(r.answered)}</td></tr>`).join('');
    return `<div class="tb-page">${lens('cyan', GL.reads, fill(W.readsHead, { page: from.views?.items?.find((/** @type {any} */ x) => x.id === 'estate')?.label ?? from.label }), W.readsAbout, `<table class="lk-table" data-t="screen:frame"><thead><tr>${W.readsCols.map((/** @type {string} */ c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>`)}</div>`;
  }
  if (sc.kind === 'workspace') {
    const inv = invOf(D, s), who = inv.person, st = D.shell.session.states.find((/** @type {any} */ x) => x.id === sc.session.state);
    const tile = (/** @type {string} */ tone, /** @type {string} */ g, /** @type {string} */ l, /** @type {string} */ val, /** @type {string} */ sub) => `<div class="tile tone-${tone}" tabindex="0">${icon(g)}<span class="tile-l">${esc(l)}</span><span class="tile-v">${esc(val)}</span><span class="tile-s">${esc(sub)}</span><span class="pop" role="tooltip"><b>${esc(l)}</b><span>${esc(`${val}\n${sub}`)}</span></span></div>`;
    return `<div class="tb-page">${lens('green', GL.session, W.sessionHead, '', `<div class="tiles" data-t="screen:frame">`
      + tile('ok', st.glyph, D.shell.status.find((/** @type {any} */ x) => x.id === 'session').label, st.label, `${fill(D.shell.session.who, { who: who?.identifier ?? '' })} · ${who?.id ?? ''}`)
      + tile('blue', GL.workspace, D.shell.session.sheet.workspace, sc.session.workspace, D.shell.status.find((/** @type {any} */ x) => x.id === 'workspace').about)
      + tile('plain', GL.expires, fill(D.shell.session.expires, { at: sc.session.expires.slice(11, 16) }), sc.session.expires.slice(11, 16), sc.session.expires)
      + `</div>`)}</div>`;
  }
  return `<div class="tb-page"><div class="tb-held" data-t="screen:frame" data-frame="${esc(sc.held.key)}"></div></div>`;
}

// ------------------------------------------------------------------ the dock: the repair agent's, in Troubleshoot

/** One piece of evidence, whole: words, code in its language's colours, rows, a kept source's lines, a strip, a run, a circuit. @param {any} D @param {any} e */
function evidence(D, e) {
  const head = `<p class="rp-head">${esc(e.title)}</p>`;
  if (e.kind === 'words') return `<div class="tb-ev">${head}<blockquote>${esc(e.text)}</blockquote></div>`;
  if (e.kind === 'code') return `<div class="tb-ev">${head}<pre class="sej-out">${paintOf(D, e.lang, e.text)}</pre></div>`;
  if (e.kind === 'rows') return `<div class="tb-ev">${head}${e.sets.map((/** @type {any} */ x) => `<table class="lk-table"><thead><tr>${x.columns.map((/** @type {string} */ c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${x.rows.map((/** @type {string[]} */ r) => `<tr>${r.map((v) => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`).join('')}</div>`;
  if (e.kind === 'source') return `<div class="tb-ev">${head}<p class="ed-note">${icon(e.read.held ? GL.verified : GL.alert)}<span>${esc(e.read.database)} · ${esc(e.read.object)} · sha256:${esc(e.read.digest.slice(0, 12))}…</span></p>${e.read.parts.map((/** @type {any} */ p) => `<div class="tb-lines"><span>${esc(p.from)}${p.to > p.from ? `–${esc(p.to)}` : ''}</span><pre class="sej-out">${paintOf(D, e.lang, p.text)}</pre></div>`).join('')}</div>`;
  if (e.kind === 'strip') return `<div class="tb-ev">${head}<p class="rp-proof">${icon(GL.replay)}<span><b>${esc(e.read.run)}</b> ${esc(e.read.state)} · ${esc(e.read.at)} · ${esc(e.read.marks)} steps</span></p></div>`;
  if (e.kind === 'run') return `<div class="tb-ev">${head}<p class="rp-proof">${icon(GL.route)}<span><b>${esc(e.read.short)}</b> ${esc(e.read.state)} · ${esc(e.read.seconds)} s · ${esc(e.read.executions)} executions</span></p><span class="chips tb-chips">${e.read.capabilities.map((/** @type {string} */ c) => `<span class="chip">${icon(GL.network)}<span>${esc(c)}</span></span>`).join('')}</span></div>`;
  if (e.kind === 'circuit') return `<div class="tb-ev">${head}<p class="ed-note">${icon(GL.route)}<span>${esc(e.read.name)} · ${esc(e.read.digest.slice(0, 19))}…</span></p><ol class="tb-steps">${e.read.steps.map((/** @type {any} */ x) => `<li>${esc(x.slot)}</li>`).join('')}</ol><span class="chips tb-chips">${e.read.outcomes.map((/** @type {string} */ o) => `<span class="chip">${icon(GL.target)}<span>${esc(o)}</span></span>`).join('')}</span></div>`;
  return '';
}

/** @param {any} D @param {string} kind @param {string} k */
const tone = (D, kind, k) => D.surface.dock[kind][k];
/** How many places agree, in words. @param {any} W @param {number} n */
const agree = (W, n) => fill(n === 1 ? W.placeOne : W.places, { n });

function dock(/** @type {any} */ D, /** @type {any} */ s) {
  const W = D.surface.dock, inv = invOf(D, s), sym = screenOf(D, inv.symptom.screen), symPlace = placeOf(D, sym.place);
  const head = `<header>${icon(GL.sparkle)}<div><b>${esc(W.title)}</b><small>${esc(W.ask)}</small></div>${btn('agent', icon(GL.close), 'tb icon-only', D.shell.dock.label)}</header>`;
  if (!s.asked) return `<aside class="ag-dock tb-dock" aria-label="${esc(D.shell.dock.label)}">${head}<p class="ed-note">${icon(GL.info)}<span>${esc(W.about)}</span></p><textarea class="tb-ask" data-t="input:ask" data-form="ask" rows="3" placeholder="${esc(W.ask)}">${esc(s.form.ask ?? '')}</textarea><span class="opts">${btn('ask:go', `${icon(GL.send)}<span>${esc(W.send)}</span>`, 'act primary')}</span></aside>`;

  const hyps = shownHyps(inv, s);
  const sec = (/** @type {string} */ g, /** @type {string} */ title, /** @type {string} */ body) => body ? `<h4>${icon(g)}<span>${esc(title)}</span></h4>${body}` : '';
  const placeChip = (/** @type {string} */ screenId) => { const sc = screenOf(D, screenId), p = placeOf(D, sc.place); return guide(p.glyph, p.label, sc.title, 'icon-only'); };
  const stChip = (/** @type {any} */ T) => `<span class="tb-st tone-${T.tone}">${icon(T.glyph)}<span>${esc(T.label)}</span></span>`;

  const symptom = `<div class="rp-item tb-row">${placeChip(inv.symptom.screen)}<div><small>${esc(fill(W.where, { place: symPlace.label, screen: sym.title }))}</small><b>${esc(s.form.ask ?? inv.symptom.asked)}</b></div></div>`;

  const chips = hyps.map((/** @type {any} */ h) => {
    const st = statusOf(D, inv, s, h.id), open = s.open?.kind === 'hyp' && s.open.id === h.id;
    let more = '';
    if (open) {
      const rows = inv.angles.filter((/** @type {any} */ a) => s.read.includes(a.id) && a.bears[h.id]).map((/** @type {any} */ a) => `<li class="tb-row">${placeChip(a.screen)}<span>${esc(a.read)}</span>${stChip(tone(D, 'bears', a.bears[h.id]))}${a.kind === 'testimony' ? guide(GL.testimony, W.testimony, W.testimonyAbout, 'icon-only') : ''}</li>`).join('');
      more = `<div class="tb-open" data-t="close">${st.places.length ? `<p class="rp-proof">${icon(GL.comparison)}<span>${esc(agree(W, st.places.length))}: ${st.places.map((/** @type {string} */ p) => esc(placeOf(D, p).label)).join(', ')}</span></p>` : ''}<ul class="tb-bears">${rows}</ul></div>`;
    }
    return `<li class="rp-item tb-hyp st-${st.status}${open ? ' is-open' : ''}">${btn(`hyp:${h.id}`, `${icon(h.glyph)}<span class="tb-says">${esc(h.says)}</span>${stChip(tone(D, 'statuses', st.status))}`, 'tb-rowb')}${more}</li>`;
  }).join('');

  // On this screen: the angle to record, or the query to run, where the screen shown is where it's read.
  const t = targets(D, s);
  const now = inv.angles.filter((/** @type {any} */ a) => !s.read.includes(a.id) && here(D, s, a.screen)).map((/** @type {any} */ a) => {
    const draft = a.run && s.drafted.includes(a.id);
    return `<li class="rp-item tb-now"><div class="tb-row">${placeChip(a.screen)}<b>${esc(a.read)}</b></div>${draft ? `${a.evidence.filter((/** @type {any} */ e) => e.kind === 'code').map((/** @type {any} */ e) => evidence(D, e)).join('')}<p class="ed-note">${icon(GL.personRequired)}<span>${esc(fill(W.runAbout, { how: a.run.how }))}</span></p>` : ''}`
      + `<span class="opts">${a.run ? (draft ? btn(`run:${a.id}`, `${icon(GL.run)}<span>${esc(W.run)}</span>`, 'act primary') : btn(`angle:${a.id}`, `${icon(GL.evidence)}<span>${esc(W.evidence)}</span>`, 'act')) : btn(`read:${a.id}`, `${icon(GL.record)}<span>${esc(W.record)}</span>`, 'act primary')}</span></li>`;
  }).join('');

  const ledger = inv.angles.filter((/** @type {any} */ a) => s.read.includes(a.id)).map((/** @type {any} */ a) => {
    const marks = Object.entries(a.bears).filter(([h]) => hyps.some((/** @type {any} */ x) => x.id === h)).map(([h, b]) => { const B = tone(D, 'bears', b), H = inv.hypotheses.find((/** @type {any} */ x) => x.id === h); return guide(B.glyph, B.label, H.says, `icon-only tone-${B.tone}`); }).join('');
    const open = s.open?.kind === 'angle' && s.open.id === a.id;
    return `<li class="rp-item${a.kind === 'testimony' ? ' tb-testimony' : ''}${open ? ' is-open' : ''}">${btn(`angle:${a.id}`, `${placeChip(a.screen)}<span class="tb-a"><b>${esc(screenOf(D, a.screen).title)}</b><small>${esc(a.shows)}</small></span><span class="tb-marks">${a.kind === 'testimony' ? guide(GL.testimony, W.testimony, W.testimonyAbout, 'icon-only') : ''}${marks}</span>`, 'tb-rowb')}${open ? a.evidence.map((/** @type {any} */ e) => evidence(D, e)).join('') : ''}</li>`;
  }).join('');

  const plan = inv.angles.filter((/** @type {any} */ a) => !s.read.includes(a.id) && !here(D, s, a.screen) && (Object.keys(a.bears).length === 0 || Object.keys(a.bears).some((h) => hyps.some((/** @type {any} */ x) => x.id === h)))).map((/** @type {any} */ a) => `<li class="tb-row">${placeChip(a.screen)}<span>${esc(a.read)}</span></li>`).join('');

  const needChip = (/** @type {any} */ need) => `<span class="chips tb-g"><span class="chip tone-violet" tabindex="0" data-t="need:${esc(need.id)}">${icon(GL.need)}<span class="chip-w">${esc(W.need)}: ${esc(need.title)}</span><span class="pop" role="tooltip"><b>${esc(need.title)}</b><span>${esc(need.what)}</span></span></span></span>`;
  const findings = shownFindings(inv, s).map((/** @type {any} */ f) => {
    const open = s.open?.kind === 'finding' && s.open.id === f.id, need = D.needs.find((/** @type {any} */ n) => n.id === f.need);
    return `<li class="rp-item tb-f lv-${f.level}">${btn(`finding:${f.id}`, `${icon(f.glyph)}<span class="tb-says">${esc(f.says)}</span><small>${esc(W.levels[f.level])}</small>`, 'tb-rowb')}${open && f.rule ? `<p class="ed-note">${icon(GL.rule)}<span><b>${esc(W.rule)}</b> ${esc(f.rule)} <small>${esc(f.ruleFrom ?? '')}</small></span></p>` : ''}${need ? needChip(need) : ''}</li>`;
  }).join('');

  const cause = statusOf(D, inv, s, inv.cause), causeH = inv.hypotheses.find((/** @type {any} */ h) => h.id === inv.cause);
  const causeHtml = cause.status === 'established' ? `<p class="ag-clean">${icon(GL.verified)}<span><b>${esc(causeH.says)}</b> · ${esc(agree(W, cause.places.length))}: ${cause.places.map((/** @type {string} */ p) => esc(placeOf(D, p).label)).join(', ')}</span></p>` : '';

  const remedies = cause.status === 'established' ? inv.remedies.map((/** @type {any} */ r) => {
    const who = W.who[r.who], made = s.made.includes(r.id), need = r.need ? D.needs.find((/** @type {any} */ n) => n.id === r.need) : null;
    return `<li class="rp-item${made ? ' is-done' : ''}">${btn(`remedy:${r.id}`, `${guide(who.glyph, who.label, '', 'icon-only')}<span class="tb-says">${esc(r.says)}</span>${made ? `<span class="rp-done">${icon(GL.filed)}${esc(r.who === 'platform' ? W.filed : W.made)}</span>` : ''}`, 'tb-rowb')}${need ? needChip(need) : ''}${t.has(`approve:${r.id}`) ? `<span class="opts">${btn(`approve:${r.id}`, `${icon(GL.approve)}<span>${esc(W.approve)}</span>`, 'act primary')}</span>` : ''}</li>`;
  }).join('') : '';

  const checks = cause.status === 'established' && inv.remedies.every((/** @type {any} */ r) => s.made.includes(r.id)) ? inv.verify.map((/** @type {any} */ v) => {
    const ok = s.verified.includes(v.id);
    return `<li class="rp-item tb-row${ok ? ' is-done' : ''}">${placeChip(v.screen)}<span class="tb-says">${esc(v.shows)}</span>${ok ? `<span class="rp-done">${icon(GL.checkCircle)}</span>` : t.has(`verify:${v.id}`) ? btn(`verify:${v.id}`, `${icon(GL.check)}<span>${esc(W.check)}</span>`, 'act primary') : ''}</li>`;
  }).join('') : '';

  const closing = s.done
    ? `<p class="ag-clean tb-done">${icon(GL.closed)}<span><b>${esc(W.closed)}</b> ${esc(fill(W.summary, { places: cause.places.map((/** @type {string} */ p) => placeOf(D, p).label).join(', '), angles: s.read.length, findings: shownFindings(inv, s).length, needs: filedNeeds(inv, s).length, verified: checkedFrom(D, inv, s).map((p) => placeOf(D, p).label).join(' and ') }))}</span></p>`
    : t.has('done') ? `<span class="opts">${btn('done', `${icon(GL.done)}<span>${esc(W.done)}</span>`, 'act primary')}</span>` : '';

  return `<aside class="ag-dock tb-dock" aria-label="${esc(D.shell.dock.label)}">${head}`
    + sec(GL.symptom, W.symptom, symptom)
    + sec(GL.hypotheses, W.hypotheses, `<ol class="rp-list">${chips}</ol>`)
    + sec(GL.onScreen, W.onScreen, now ? `<ol class="rp-list">${now}</ol>` : '')
    + sec(GL.angles, W.angles, ledger ? `<ol class="rp-list">${ledger}</ol>` : '')
    + sec(GL.plan, W.plan, plan ? `<ul class="rp-list tb-plan">${plan}</ul>` : '')
    + sec(GL.findings, W.findings, findings ? `<ol class="rp-list">${findings}</ol>` : '')
    + sec(GL.cause, W.cause, causeHtml)
    + sec(GL.remedies, W.remedies, remedies ? `<ol class="rp-list">${remedies}</ol>` : '')
    + sec(GL.verify, W.verify, checks ? `<ol class="rp-list">${checks}</ol>` : '')
    + closing
    + `</aside>`;
}

/** The whole page but the held page, which the browser frames in .tb-held: circuit maintenance's app, its top bar, view bar and stage, the dock in the stage. @param {any} D @param {any} s */
export function shellHtml(D, s) {
  return `<div id="tb" class="app tb-app">${top(D, s)}${viewbar(D, s)}<main class="stage tb-stage${s.dock ? ' has-dock' : ''}">${page(D, s)}${s.dock ? dock(D, s) : ''}</main></div>`;
}
