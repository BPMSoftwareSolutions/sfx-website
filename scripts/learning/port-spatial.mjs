// Ports the approved spatial design (designs/sidefx-learning-studio-spatial-v05, approved by the owner 2026-11-19) into the product:
// its draft contracts become the product's contracts and its data becomes the product's policy and content, registered in
// contracts/manifest.json and contracts/boundaries.json. Run it once, from the repository root, with Node alone; afterwards the files
// it wrote are the product's own and are edited by hand. It ran on 2026-11-19, and the product's files have been edited since (the
// policy's controls, which the design held as constants in its scripts), so running it again would rewrite them from the design and
// undo those edits; it registers nothing twice.
//
//   node scripts/learning/port-spatial.mjs
//
// It writes:
//   contracts/policy/learning-spatial.schema.json             the scene's system: colors, tints, plates, floor, arcs, dot, camera, budgets
//   contracts/content/workbench-learning-objects.schema.json  the entity types by family, each with its own 3D object
//   contracts/content/workbench-learning-scene.schema.json    one diagram's scene: the entity type of each of its nodes
//   contracts/workbench/learning-spatial-view.schema.json     the view data a figure's stage carries (data-sp-view)
//   contracts/workbench/learning-spatial-catalog.schema.json  the catalog a page with figures carries (data-sp-catalog)
//   src/policy/learning-spatial.json, src/content/workbench-learning-objects.json, src/content/workbench-learning-scenes/<diagram>.json
// Then run: node scripts/contracts/generate.mjs
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const design = join(root, 'designs/sidefx-learning-studio-spatial-v05');
const read = (/** @type {string} */ file) => JSON.parse(readFileSync(file, 'utf8'));
const write = (/** @type {string} */ file, /** @type {string} */ text) => { mkdirSync(dirname(join(root, file)), { recursive: true }); writeFileSync(join(root, file), text); };
const json = (/** @type {any} */ value) => `${JSON.stringify(value, null, 2)}\n`;
const ID = 'https://www.sidefx.io/contracts';
const APPROVED = 'designs/sidefx-learning-studio-spatial-v05, approved by the owner 2026-11-19';
/** A schema without its prose, for the parts the product words anew. @param {any} value */
const bare = (value) => JSON.parse(JSON.stringify(value, (key, v) => (key === 'description' ? undefined : v)));

const draft = {
  objects: read(join(design, 'contracts/spatial-objects.draft.schema.json')),
  view: read(join(design, 'contracts/spatial-view.draft.schema.json')),
};
const data = read(join(design, 'data/spatial-objects.json'));

/* ------------------------------------------------------------------ the shared definitions */

// The geometry vocabulary the policy, the objects and the catalog share: names, units, vectors, colors and a part.
const D = draft.objects.$defs;
const geometry = {
  name: { ...D.name, description: 'A name: lowercase words joined by hyphens.' },
  unit: { ...D.unit, description: 'A share from 0 to 1.' },
  vec3: { ...D.vec3, description: 'An x, y and z in world units.' },
  dim3: { ...D.dim3, description: 'An extent along x, y and z in world units, more than zero.' },
  color: { ...D.color, description: 'A color: a palette name, "tint" (the tint of the plate the object stands on), or a mix of two of those.' },
  repeat: { ...D.repeat, description: 'Regular features (teeth, rollers, lines, bays) as one part drawn count times, each copy one step further on.' },
  part: { ...D.part, description: 'One shape of an object: a unit box, cylinder, hexagonal prism, ring, sphere, cone or wedge, placed from the middle of the object\'s foot, sized, colored, turned and repeated.' },
};

/* ------------------------------------------------------------------ the policy: the scene's system */

const kept = ['palette', 'tints', 'world', 'base', 'selected', 'current', 'dim', 'lighting', 'plates', 'floor', 'edges', 'dot', 'camera'];
const policySchema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: `${ID}/policy/learning-spatial/v1.json`,
  title: 'Learning Studio spatial scene',
  description: 'How the Learning Studio\'s Spatial view draws a teaching diagram as a scene (src/policy/learning-spatial.json, held at load by src/policy/learning-spatial.js and drawn by public/js/workbench-spatial.js): the named colors, resolved at load to design tokens (designs/tokens.json through src/generated/tokens.js) and to the diagram theme (policy/learning-diagram-theme); the plate tints; the world scale; what every object stands on; the rings; how objects off the flow fade; the light; the plates; the floor; the arcs; the dot; the camera; and the byte budgets. The objects are content (content/workbench-learning-objects) and each diagram\'s scene names its nodes\' types (content/workbench-learning-scene), so the renderer holds no geometry, color or size of its own (docs/testing.md rule 8).',
  $comment: `v1 (${APPROVED}, admitted): the design's catalog without the object sheet's layout and the label styles, which the stylesheet holds (public/css/workbench-spatial.css); the budgets are the design's holds.`,
  type: 'object',
  additionalProperties: false,
  required: ['$schema', ...kept, 'budgets'],
  properties: {
    $schema: { const: '../../contracts/editor/policy/learning-spatial.schema.json' },
    ...Object.fromEntries(kept.map((k) => [k, draft.objects.properties[k]])),
    budgets: {
      type: 'object',
      additionalProperties: false,
      required: ['viewData', 'layer'],
      description: 'Bytes, held at load (src/policy/learning-spatial.js): a change that passes one stops the server rather than raising it (AGENTS.md rule 13).',
      properties: {
        viewData: { type: 'integer', minimum: 512, maximum: 8192, description: 'The most bytes one figure\'s view data may take (its data-sp-view).' },
        layer: { type: 'integer', minimum: 32768, maximum: 262144, description: 'The most bytes the spatial layer may take on the heaviest page with figures, raw: the script, the stylesheet and the page\'s catalog.' },
      },
    },
  },
  $defs: {
    ...geometry,
    tokenRef: { ...D.tokenRef, properties: { token: { $ref: '#/$defs/name', description: 'A design token (designs/tokens.json) whose value is a hex color.' } } },
    paletteMix: D.paletteMix,
    paletteEntry: D.paletteEntry,
    edgeState: D.edgeState,
  },
};
// The draft's prose names the design's own files; the product's are these.
const reword = (/** @type {string} */ text) => text
  .replaceAll('scripts/render.mjs holds', 'src/policy/learning-spatial.js holds')
  .replaceAll('scripts/render.mjs', 'src/policy/learning-spatial.js')
  .replaceAll('data/spatial-objects.json', 'policy/learning-spatial')
  .replaceAll('data/objects/<family>.json', 'content/workbench-learning-objects')
  .replaceAll('data/scenes/<diagram>.json', 'content/workbench-learning-scene');
const policySchemaText = json(policySchema).replace(/"description": "((?:[^"\\]|\\.)*)"/g, (_, d) => `"description": ${JSON.stringify(reword(JSON.parse(`"${d}"`)))}`);
write('contracts/policy/learning-spatial.schema.json', policySchemaText);

const policy = {
  $schema: '../../contracts/editor/policy/learning-spatial.schema.json',
  ...Object.fromEntries(kept.map((k) => [k, data[k]])),
  budgets: { viewData: 2560, layer: 102400 },
};
write('src/policy/learning-spatial.json', json(policy));

/* ------------------------------------------------------------------ the content: the entity types and their objects */

const objectsSchema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: `${ID}/content/workbench-learning-objects/v1.json`,
  title: 'Learning Studio entity types',
  description: 'Every kind of thing a Learning Studio diagram shows, by family, each with its own 3D object and one plain sentence on what it is (src/content/workbench-learning-objects.json, held at load by src/policy/learning-spatial.js). A type is its word, its meaning, the height its label hangs at and the shapes of its object, drawn on the shared base of policy/learning-spatial: its own shapes start just above the pedestal\'s top, about 0.115, within about 1.3 wide by 1.0 deep and 0.9 to 1.9 high, the front facing +z. Every type is modeled as the thing it is, so a learner can tell a test from a service by its object alone: there is no stand-in, and the load stops if two types draw the same shapes. Colors are palette names of policy/learning-spatial, "tint" or a mix of two.',
  $comment: `v1 (${APPROVED}, admitted): the design's ten family files in one, each type naming its family.`,
  type: 'object',
  additionalProperties: false,
  required: ['$schema', 'families', 'types'],
  properties: {
    $schema: { const: '../../contracts/editor/content/workbench-learning-objects.schema.json' },
    families: {
      type: 'array',
      minItems: 1,
      maxItems: 16,
      description: 'The families, in the order a list of them shows.',
      items: { type: 'object', additionalProperties: false, required: ['id', 'label'], properties: { id: { $ref: '#/$defs/name' }, label: { type: 'string', minLength: 1, maxLength: 24, description: 'The family\'s word.' } } },
    },
    types: {
      type: 'object',
      minProperties: 1,
      maxProperties: 120,
      propertyNames: { $ref: '#/$defs/name' },
      additionalProperties: { $ref: '#/$defs/type' },
      description: 'The types by id, family by family.',
    },
  },
  $defs: {
    ...geometry,
    type: {
      ...bare(D.type),
      required: ['family', ...D.type.required],
      description: 'One entity type: its family, what it is called, what it means and the object that depicts it.',
      properties: {
        family: { $ref: '#/$defs/name', description: 'The id of its family.' },
        label: { ...bare(D.type.properties.label), description: 'The word an object\'s label shows as its kind.' },
        meaning: { ...bare(D.type.properties.meaning), description: 'One line, in plain words, that says what the type is.' },
        labelHeight: { ...bare(D.type.properties.labelHeight), description: 'How far above the object\'s foot its label hangs, in world units: a little above its top.' },
        parts: { ...bare(D.type.properties.parts), description: 'The shapes, in the order they are drawn.' },
      },
    },
  },
};
write('contracts/content/workbench-learning-objects.schema.json', json(objectsSchema));

/** A part on one line, so an object reads shape by shape. @param {any} part */
const partLine = (part) => JSON.stringify(part).replace(/([:,])(?=[[{"\d-])/g, '$1 ').replace(/\{"/g, '{ "').replace(/\}$/, ' }');
const families = data.families;
const types = [];
for (const fam of families) {
  const doc = read(join(design, `data/objects/${fam.id}.json`));
  for (const [id, type] of Object.entries(doc.types)) types.push([id, { family: fam.id, ...type }]);
}
const typeText = types.map(([id, t]) => [
  `    ${JSON.stringify(id)}: {`,
  `      "family": ${JSON.stringify(t.family)},`,
  `      "label": ${JSON.stringify(t.label)},`,
  `      "meaning": ${JSON.stringify(t.meaning)},`,
  `      "labelHeight": ${JSON.stringify(t.labelHeight)},`,
  '      "parts": [',
  t.parts.map((/** @type {any} */ p) => `        ${partLine(p)}`).join(',\n'),
  '      ]',
  '    }',
].join('\n')).join(',\n');
write('src/content/workbench-learning-objects.json', [
  '{',
  '  "$schema": "../../contracts/editor/content/workbench-learning-objects.schema.json",',
  `  "families": [\n${families.map((/** @type {any} */ f) => `    { "id": ${JSON.stringify(f.id)}, "label": ${JSON.stringify(f.label)} }`).join(',\n')}\n  ],`,
  `  "types": {\n${typeText}\n  }`,
  '}',
  '',
].join('\n'));
// The formatting is only for reading: what it holds is exactly the design's.
const written = read(join(root, 'src/content/workbench-learning-objects.json'));
if (JSON.stringify(written.types) !== JSON.stringify(Object.fromEntries(types))) throw new Error('the objects file does not hold the design\'s types exactly');

/* ------------------------------------------------------------------ the content: one scene per diagram */

const sceneSchema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: `${ID}/content/workbench-learning-scene/v1.json`,
  title: 'Learning Studio diagram scene',
  description: 'Which entity type each node of one Learning Studio diagram is (src/content/workbench-learning-scenes/<diagram>.json), by node id. The Spatial view draws a node as the object of its type (content/workbench-learning-objects); nothing infers a type from a node\'s icon or its words. The load (src/policy/learning-spatial.js) stops unless the file is named for a declared diagram, names every node of it and no other, and names types that exist; every diagram has one.',
  $comment: `v1 (${APPROVED}, admitted).`,
  type: 'object',
  additionalProperties: false,
  required: ['$schema', 'diagram', 'objects'],
  properties: {
    $schema: { const: '../../../contracts/editor/content/workbench-learning-scene.schema.json' },
    diagram: { type: 'string', pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$', maxLength: 64, description: 'The diagram\'s id, as the file\'s name without .json.' },
    objects: {
      type: 'object',
      minProperties: 2,
      maxProperties: 16,
      propertyNames: { type: 'string', pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$', maxLength: 64 },
      additionalProperties: { type: 'string', pattern: '^[a-z][a-z0-9-]*$', maxLength: 32 },
      description: 'Each node\'s id and the id of its entity type.',
    },
  },
};
write('contracts/content/workbench-learning-scene.schema.json', json(sceneSchema));

const sceneFiles = readdirSync(join(design, 'data/scenes')).filter((f) => f.endsWith('.json')).sort();
for (const file of sceneFiles) {
  const scene = read(join(design, 'data/scenes', file));
  const body = Object.entries(scene.objects).map(([node, type]) => `    ${JSON.stringify(node)}: ${JSON.stringify(type)}`).join(',\n');
  write(`src/content/workbench-learning-scenes/${file}`, `{\n  "$schema": "../../../contracts/editor/content/workbench-learning-scene.schema.json",\n  "diagram": ${JSON.stringify(scene.diagram)},\n  "objects": {\n${body}\n  }\n}\n`);
}

/* ------------------------------------------------------------------ what the page carries: view data and catalog */

const V = draft.view;
const { v: _v, ...viewProps } = V.properties;
const viewSchema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: `${ID}/workbench/learning-spatial-view/v1.json`,
  title: 'Learning Studio figure spatial view',
  description: 'What the Spatial view reads from one teaching figure beyond what the page already shows, carried as JSON in the figure stage\'s data-sp-view attribute (src/policy/learning-spatial.js spatialView, drawn by public/js/workbench-spatial.js): the content box the scene is centered on, the groups with their labels and boxes (each a plate), the nodes with their entity type and card box (each the object of its type at its card\'s center), the notes (each a tag under its object), the edges (each an arc between object tops) and the order of each flow\'s edges. Every value comes from layoutDiagram(spec, diagramKit) and the diagram\'s scene (content/workbench-learning-scene); nothing is chosen by a node\'s icon. A flow\'s name and its step lines come from the figure itself (the Trace picker and the text version). The learning observation tests validates every figure\'s view data against this contract, and the load holds each within policy/learning-spatial budgets.viewData.',
  $comment: `v1 (${APPROVED}, admitted): the design's view data v4, carried in an attribute rather than a script element, without its version field.`,
  type: 'object',
  additionalProperties: false,
  required: V.required.filter((/** @type {string} */ k) => k !== 'v'),
  properties: bare(viewProps),
  $defs: bare(V.$defs),
};
write('contracts/workbench/learning-spatial-view.schema.json', json(viewSchema));

const PACKED = [
  { enum: ['box', 'cylinder', 'hex', 'ring', 'sphere', 'cone', 'wedge'] },
  { $ref: '#/$defs/vec3' },
  { $ref: '#/$defs/dim3' },
  { oneOf: [{ $ref: '#/$defs/name' }, { type: 'array', minItems: 3, maxItems: 3, prefixItems: [{ $ref: '#/$defs/name' }, { $ref: '#/$defs/name' }, { $ref: '#/$defs/unit' }], items: false }] },
  { type: 'object', additionalProperties: false, minProperties: 1, properties: { rotate: { $ref: '#/$defs/vec3' }, glow: { $ref: '#/$defs/unit' }, taper: { $ref: '#/$defs/unit' }, apex: { $ref: '#/$defs/unit' }, repeat: { $ref: '#/$defs/repeat' } } },
];
const catalogSchema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: `${ID}/workbench/learning-spatial-catalog/v1.json`,
  title: 'Learning Studio page spatial catalog',
  description: 'The catalog a Learning Studio page with figures carries as JSON in its page\'s data-sp-catalog attribute (src/policy/learning-spatial.js pageCatalog), read by public/js/workbench-spatial.js: the scene\'s system from policy/learning-spatial with every color resolved to [r, g, b] in 0 to 1, and only the entity types the page\'s figures draw, each part packed as [mesh, at, size, color, options] with a mix as its [a, b, amount]. The learning observation tests validates every page\'s catalog against this contract, and the load holds the heaviest page within policy/learning-spatial budgets.layer.',
  $comment: `v1 (${APPROVED}, admitted): the design's per-page catalog, carried in an attribute rather than a generated script.`,
  type: 'object',
  additionalProperties: false,
  required: ['palette', ...kept.filter((k) => k !== 'palette'), 'types'],
  properties: {
    palette: {
      type: 'object',
      minProperties: 1,
      propertyNames: { $ref: '#/$defs/name' },
      additionalProperties: { type: 'array', minItems: 3, maxItems: 3, items: { $ref: '#/$defs/unit' } },
      description: 'Every named color, resolved to [r, g, b] in 0 to 1.',
    },
    ...Object.fromEntries(kept.filter((k) => k !== 'palette').map((k) => [k, bare(draft.objects.properties[k])])),
    types: {
      type: 'object',
      minProperties: 1,
      propertyNames: { $ref: '#/$defs/name' },
      description: 'The entity types the page\'s figures draw, by id.',
      additionalProperties: {
        type: 'object',
        additionalProperties: false,
        required: ['label', 'meaning', 'labelHeight', 'parts'],
        properties: {
          label: bare(D.type.properties.label),
          meaning: bare(D.type.properties.meaning),
          labelHeight: bare(D.type.properties.labelHeight),
          parts: { type: 'array', minItems: 3, maxItems: 24, items: { $ref: '#/$defs/packedPart' } },
        },
      },
    },
  },
  $defs: {
    ...bare(geometry),
    edgeState: bare(D.edgeState),
    // A part packed is exactly four members, or five with its options: two whole tuples, as a strict validator requires.
    packedPart: {
      description: 'A part packed: its shape, where it stands, its size, its color (a name, or a mix as [a, b, amount]) and, when it has any, its turn, glow, taper, apex and repeat.',
      oneOf: [4, 5].map((count) => ({ type: 'array', minItems: count, maxItems: count, prefixItems: PACKED.slice(0, count), items: false })),
    },

  },
};
write('contracts/workbench/learning-spatial-catalog.schema.json', json(catalogSchema));

/* ------------------------------------------------------------------ registration */

const manifestFile = join(root, 'contracts/manifest.json');
const manifest = read(manifestFile);
/** @param {any} entry */
const source = (entry) => { if (!manifest.sources.some((/** @type {any} */ s) => s.file === entry.file)) manifest.sources.push(entry); };
source({ schema: policySchema.$id, file: 'src/policy/learning-spatial.json', description: 'The Learning Studio\'s Spatial scene: the named colors (resolved to design tokens and the diagram theme), plate tints, world scale, base, rings, fading, light, plates, floor, arcs, dot, camera and byte budgets, held at load (src/policy/learning-spatial.js).' });
source({ schema: objectsSchema.$id, file: 'src/content/workbench-learning-objects.json', description: 'Every entity type a Learning Studio diagram shows, by family, each with its own 3D object and its meaning (designs/sidefx-learning-studio-spatial-v05), held at load by src/policy/learning-spatial.js.' });
for (const file of sceneFiles) source({ schema: sceneSchema.$id, file: `src/content/workbench-learning-scenes/${file}`, description: `The scene of the teaching diagram ${file.slice(0, -5)}: the entity type of each of its nodes, held at load by src/policy/learning-spatial.js.` });
/** @param {string} schema @param {string} description */
const observed = (schema, description) => { if (!manifest.observed.some((/** @type {any} */ o) => o.schema === schema)) manifest.observed.push({ schema, description }); };
observed(viewSchema.$id, 'Each teaching figure\'s spatial view data (data-sp-view): measured by the learning observation tests (test/helpers/workbench-learning.js) on every page that draws a figure');
observed(catalogSchema.$id, 'Each Learning Studio page\'s spatial catalog (data-sp-catalog): measured by the learning observation tests (test/helpers/workbench-learning.js) on every page that draws a figure');
writeFileSync(manifestFile, json(manifest));

const boundariesFile = join(root, 'contracts/boundaries.json');
const boundaries = read(boundariesFile);
/** @param {string} id @param {string} schema @param {string[]} enforcedBy */
const carry = (id, schema, enforcedBy) => {
  const b = boundaries.boundaries.find((/** @type {any} */ x) => x.id === id);
  if (!b) throw new Error(`contracts/boundaries.json has no boundary ${id}`);
  if (!b.contracts.some((/** @type {any} */ c) => c.schema === schema)) b.contracts.push({ schema, enforcedBy });
};
carry('learning-studio', policySchema.$id, ['runtime-data', 'manifest-source', 'editor-bundle']);
carry('learning-studio', viewSchema.$id, ['observed']);
carry('learning-studio', catalogSchema.$id, ['observed']);
carry('site-content', objectsSchema.$id, ['runtime-data', 'editor-bundle']);
carry('site-content', sceneSchema.$id, ['runtime-data', 'editor-bundle']);
writeFileSync(boundariesFile, json(boundaries));

console.log(`ported: 5 contracts, the policy, ${types.length} types in ${families.length} families, ${sceneFiles.length} scenes; registered in contracts/manifest.json and contracts/boundaries.json. Next: node scripts/contracts/generate.mjs`);
