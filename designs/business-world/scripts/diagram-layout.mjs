// Usage: node designs/business-world/scripts/diagram-layout.mjs <diagram.json>
// Prints the pinned layout of a Learning Studio diagram spec (cards, groups, edge lines) so a "via" route can be chosen.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const root = resolve(import.meta.dirname, '../../..');
const { layoutDiagram } = await import(pathToFileURL(`${root}/src/lib/learning-diagram.js`).href);
const { diagramKit } = await import(pathToFileURL(`${root}/src/policy/learning-diagram.js`).href);
const L = layoutDiagram(JSON.parse(readFileSync(process.argv[2], 'utf8')), diagramKit);
console.log('canvas', L.W, L.H);
for (const g of L.groups) console.log('group', g.id, JSON.stringify(g.box), 'label', JSON.stringify(g.labelBox));
for (const n of L.nodes.values()) console.log('node', n.id, JSON.stringify(n.box));
for (const n of L.notes) console.log('note', n.node, JSON.stringify(n.box));
for (const e of L.edges) console.log('edge', e.id, JSON.stringify(e.line));
