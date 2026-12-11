// @ts-check
/**
 * No frozen panels, checked from data: every panel a design declares (the panels block's list in a workspace, held to the shared splitter's contract
 * designs/circuit-maintenance/contracts/panels.draft.schema.json) is drawn on the page of the workspace that places it (built here as the design's
 * server builds it), and no stylesheet the design's pages load gives it a width or height (the one its edge drags) that ignores its variable. Used by
 * this design's check and by the designs that place its panels block.
 *
 *   import { panelsHold } from '../../capability-maintenance/scripts/panels-check.mjs';  const found = panelsHold(DESIGN);  // prints one line, answers the count found
 */
import fs from 'node:fs';
import path from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';
import { ROOT, loadLayer } from '../../workspace-layer/scripts/layer.mjs';
import { workspacePageOf } from '../../workspace-layer/scripts/pages.mjs';
import { figuresOf } from '../../workspace-layer/scripts/figures.mjs';

/** @param {string} design the design's folder @returns {number} */
export function panelsHold(design) {
  const L = loadLayer(design), rel = path.relative(ROOT, design).replaceAll('\\', '/');
  const valid = new Ajv2020({ allErrors: true, strict: false }).compile(JSON.parse(fs.readFileSync(path.join(ROOT, 'designs/circuit-maintenance/contracts/panels.draft.schema.json'), 'utf8')));
  const F = figuresOf(), found = [];
  /** @type {{ id: string, selector: string, edge: string, variable: string, drawn: Set<string> }[]} */
  const panels = [];
  for (const id of Object.keys(L.workspaces)) {
    const placed = L.workspaces[id].blocks.filter((/** @type {any} */ b) => b.block === 'panels');
    if (!placed.length) continue;
    // A panel the page opens on a choice (the console's agent dock) is drawn on the page at that choice: the page at its defaults and at each
    // option of a choice that places a panel's block.
    const ws = L.workspaces[id], opens = Object.entries(ws.inputs ?? {}).filter(([name, d]) => d.kind === 'choice' && JSON.stringify(ws.blocks.filter((/** @type {any} */ b) => b.when)).includes(`{@inputs/${name}}`));
    const situations = [{}, ...opens.flatMap(([name, d]) => d.options.map((/** @type {any} */ o) => ({ [name]: o.id })))];
    const drawn = new Set(situations.flatMap((inputs) => [...workspacePageOf(L, id, { figures: F, inputs }).html.matchAll(/\sclass="([^"]*)"/g)].flatMap((m) => m[1].split(/\s+/))));
    for (const b of placed) {
      if (!valid(b.panels)) found.push(`${rel} ${id}: its panels break the contract: ${(valid.errors ?? []).map((e) => `${e.instancePath} ${e.message}`).join('; ')}`);
      panels.push(...b.panels.map((/** @type {any} */ p) => ({ ...p, drawn })));
    }
  }
  const css = L.layer.styles.map((/** @type {string} */ s) => fs.readFileSync(path.join(ROOT, s.replace(/^\//, '')), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')).join('\n');
  for (const p of panels) {
    const cls = [...p.selector.replace(/:not\([^)]*\)/g, '').matchAll(/\.([\w-]+)/g)].map((m) => m[1]);
    if (!cls.every((c) => p.drawn.has(c))) found.push(`${rel} panel ${p.id}: ${p.selector} is not on the page that places it`);
    if (!css.includes(`var(${p.variable}`)) found.push(`${rel} panel ${p.id}: no stylesheet sizes it by its variable ${p.variable}`);
    const prop = p.edge === 'left' || p.edge === 'right' ? 'width' : 'height', last = cls[cls.length - 1];
    for (const [, sel, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (!sel.split(',').some((s) => new RegExp(`\\.${last}(?![\\w-])[^\\s>+~]*$`).test(s.trim()))) continue;
      for (const [, v] of body.matchAll(new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`, 'g'))) if (!v.includes(`var(${p.variable}`) && v.trim() !== 'auto') found.push(`${rel} panel ${p.id}: "${sel.trim()}" sets ${prop}: ${v.trim()}, not its variable ${p.variable}`);
    }
  }
  for (const f of found) console.log(`panels: ${f}`);
  console.log(`panels: ${found.length ? `${found.length} found` : `${panels.length} declared panels, each drawn on its page and sized by its variable, none frozen`}`);
  return found.length;
}
