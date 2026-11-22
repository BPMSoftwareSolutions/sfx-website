// @ts-check
/**
 * A sheet (designs/infographic-layer/data/sheets/<id>.json): several infographics' traces at once, each in its own panel, all playing together on
 * one clock, so nobody picks them one at a time. A sheet names what it shows by reference (an infographic and one of its traces per panel) and says
 * nothing else of it: each panel is the window of that infographic's one orchestrated diagram that its trace reaches, every card standing where the
 * diagram has it, at one scale for the whole sheet; never a diagram of its own (designs/sidefx-learning-studio-enterprise-v04/DIAGRAMS.md §2). A
 * panel's tab says the trace's own unit and name; its foot says each step as the trace plays it (a caption: Captions puts it away).
 *
 * The sheet is laid out as one infographic is (sheetOf): its panels' parts offset into their places on one canvas, their ids prefixed by panel, the
 * panels' frames, tabs and captions things of the layer's types, its time every trace at once from the end of the opening (scripts/layer.mjs timeOf,
 * together). So the one renderer (scripts/draw.mjs), the one runtime (scripts/play.js) and the one Spatial projection (scripts/spatial.mjs) take it as
 * they take an infographic, and nothing is written for it: its page is built when asked for. Sizes, types and tones are data (data/layer.json sheet,
 * the look's tokens).
 *
 *   import { sheetOf, sheetProblems } from './sheet.mjs';
 *   sheetOf(L, id)         -> { X, time }: the sheet laid out as one infographic, and its time on the scene layer's clock
 *   sheetProblems(L, id)   -> string[] (and .checked): its contract, every name it uses, each panel's infographic's own checks and the trace it names,
 *                             and the checks a laid-out infographic is held to (layer.mjs standingProblems)
 */
import { references } from '../../scene-layer/scripts/layer.mjs';
import { contracts, expand, findings, problems, standingProblems } from './layer.mjs';
import { sheetOf } from '../../../src/lib/infographic/sheet.js';

/** A sheet laid out as one infographic is the app's (src/lib/infographic/sheet.js). */
export { sheetOf };

/**
 * Every way a sheet breaks its contract, a name it uses, a panel's infographic's own checks or the trace a panel names, or what a laid-out
 * infographic is held to; [] when it holds.
 * @param {import('./layer.mjs').Layer} L @param {string} id @returns {string[] & { checked: number }}
 */
export function sheetProblems(L, id) {
  const file = `data/sheets/${id}.json`, sh = L.sheets[id], out = [...L.found], { validators, SCHEMAS } = contracts();
  const stop = (/** @type {number} */ checked) => Object.assign(out, { checked });
  if (!sh) return Object.assign([`${file}: there is no such sheet`], { checked: 0 });
  if (!validators.sheet(sh)) return Object.assign([...out, ...findings(file, validators.sheet.errors)], { checked: 0 });
  if (sh.id !== id) out.push(`${file}: its id is ${sh.id}, not its file's name`);
  const given = { looks: new Set(Object.keys(L.looks)), artwork: new Set(Object.keys(L.artwork)), infographics: new Set(Object.keys(L.infographics)) };
  const refs = references(SCHEMAS.sheet, sh, given, L.types);
  out.push(...refs.map((p) => `${file} ${p}`));
  if (out.length > L.found.length) return stop(refs.checked);
  // Each panel's infographic holds its own checks, and the trace the panel names is one of its traces; no trace stands twice.
  /** @type {Map<string, string[]>} */
  const held = new Map();
  const seen = new Set();
  for (const [k, p] of sh.panels.entries()) {
    if (!held.has(p.infographic)) held.set(p.infographic, problems(L, p.infographic));
    const found = /** @type {string[]} */ (held.get(p.infographic));
    if (found.length) { out.push(`${file} /panels/${k}: its infographic ${p.infographic} breaks its own checks (${found.length} found: node designs/infographic-layer/scripts/check.mjs)`); continue; }
    const traces = expand(L, p.infographic).flows.map((/** @type {any} */ f) => f.id);
    if (!traces.includes(p.trace)) out.push(`${file} /panels/${k}/trace: ${p.trace} is none of ${p.infographic}'s traces (${traces.join(', ')})`);
    const key = `${p.infographic} ${p.trace}`;
    if (seen.has(key)) out.push(`${file} /panels/${k}: ${p.infographic}'s trace ${p.trace} already stands in a panel before it`);
    seen.add(key);
  }
  if (out.length > L.found.length) return stop(refs.checked);
  /** @type {any} */
  let S;
  try { S = sheetOf(L, id); } catch (e) { return Object.assign([...out, `${file}: it cannot be laid out: ${/** @type {Error} */ (e).message}`], { checked: refs.checked }); }
  const standing = standingProblems(L, file, S.X);
  out.push(...standing);
  return stop(refs.checked + standing.checked);
}
