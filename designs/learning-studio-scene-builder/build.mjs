// Usage: node designs/learning-studio-scene-builder/build.mjs [--check]
// Validates the draft contracts and emits the file-preview fixtures. No server or estate connection: each example's scene is assembled
// (scene.mjs) from what System One answered about its description, as ask.mjs recorded it in data/answers/, and a record asked with other
// questions than today's roles and patterns compose is refused until it is asked again.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { assemble, digestOf, request, vocabulary } from './scene.mjs';
import Ajv2020 from 'ajv/dist/2020.js';
import { learningCopy } from '../../src/content/workbench.js';
import { html, raw } from '../../src/lib/html.js';
import { layoutDiagram, lintDiagram, renderDiagram, steps } from '../../src/lib/learning-diagram.js';
import { diagramKit, learningDiagrams } from '../../src/policy/learning-diagram.js';
import { figurePrefix, jsonAttribute, packView, pageCatalog } from '../../src/policy/learning-spatial.js';
import { icon, iconSprite } from '../../src/views/workbench/icons.js';

const here = (name) => new URL(name, import.meta.url);
const json = (name) => JSON.parse(readFileSync(here(name), 'utf8'));
const ajv = new Ajv2020();
const productContracts = [
  'generated/learning-diagram-glyphs.json',
  'generated/learning-diagram-edge-meanings.json',
  'generated/learning-diagram-group-meanings.json',
  'generated/learning-object-types.json',
  'content/workbench-learning-diagram.schema.json',
  'content/workbench-learning-scene.schema.json',
];
for (const name of productContracts) ajv.addSchema(json(`../../contracts/${name}`));
ajv.addSchema(json('../circuit-maintenance/contracts/panels.draft.schema.json'));

function checked(schema, data) {
  const validate = ajv.getSchema(schema.$id) || ajv.compile(schema);
  assert(validate(data), ajv.errorsText(validate.errors, { dataVar: schema.title }));
  return data;
}

const view = checked(json('contracts/view.schema.json'), json('data/view.json'));
const facts = checked(json('contracts/screen-facts.schema.json'), json('data/screen-facts.json'));
// No frozen panels: each page draws its declared panels and loads the splitter, and the stylesheet sizes each from its variable.
const css = readFileSync(here('builder.css'), 'utf8');
for (const [page, file] of [['prototype', 'prototype.html'], ['review', 'index.html']]) {
  const markup = readFileSync(here(file), 'utf8');
  assert(markup.includes(`<body data-panels="${page}">`) && markup.includes('<script type="module" src="panels.js">'), `${file} does not load its panels`);
  for (const p of view.panels[page]) {
    assert(new RegExp(`class="(?:[^"]*\\s)?${p.selector.slice(1)}[\\s"]`).test(markup), `${file} does not draw the panel ${p.id}`);
    assert(css.includes(`var(${p.variable}`), `builder.css does not size the panel ${p.id} from ${p.variable}`);
  }
}
// The examples: each one's typed answers, recorded from its run, assembled into its scene.
const vocab = vocabulary();
checked(json('contracts/roles.schema.json'), vocab.roles);
for (const pattern of vocab.patterns) checked(json('contracts/pattern.schema.json'), pattern);
const records = readdirSync(here('data/answers/')).filter((name) => name.endsWith('.json')).sort()
  .map((name) => checked(json('contracts/answers.schema.json'), json(`data/answers/${name}`)));
const assembled = new Map(records.map((record) => {
  assert.equal(record.requestDigest, digestOf(request(record.description, vocab)), `${record.id} was asked other questions than today's roles and patterns compose: run ask.mjs ${record.id}`);
  const { scene, why } = assemble(record, vocab);
  return [scene.id, { scene, why: { ...why, run: record.run, outcomeDigest: record.outcomeDigest, model: record.model, capability: vocab.roles.capability } }];
}));
const scenes = [...assembled.values()].map(({ scene }) => scene);
const spatialSchema = json('../../contracts/workbench/learning-spatial-view.schema.json');
const candidates = json('contracts/scene-candidate.schema.json');
const G = learningCopy.diagram;
const SP = G.spatial;
const cameraTools = [
  ['top', 'viewpoint', SP.top], ['tilted', 'cube', SP.tilted],
  ['zoom-out', 'zoom-out', SP.zoomOut], ['zoom-in', 'zoom-in', SP.zoomIn], ['fit', 'fit', SP.fit],
  ['expand', 'expand', SP.expand],
];
const modes = [['flat', 'figure', SP.flat], ['spatial', 'cube', SP.spatial]];

// Use the existing catalog projection and include only the declared types these samples draw.
const { types, ...spatialSystem } = pageCatalog([...learningDiagrams.keys()]);
const usedTypes = new Set(scenes.flatMap((scene) => Object.values(scene.objects)));
const catalog = { ...spatialSystem, types: Object.fromEntries([...usedTypes].map((type) => [type, types[type]])) };

const box = (value) => {
  const { x, y, w, h } = Array.isArray(value) ? { x: value[0], y: value[1], w: value[2], h: value[3] } : value;
  return [Math.floor(x), Math.floor(y), Math.ceil(x + w) - Math.floor(x), Math.ceil(y + h) - Math.floor(y)];
};

// The prototype adapts a draft graph to the same packed Spatial view the product already consumes.
function project(scene) {
  const layout = layoutDiagram(scene.graph, diagramKit);
  const nodes = [...layout.nodes.values()];
  const labels = layout.edges.filter((edge) => edge.label);
  const boxes = [
    ...layout.groups.flatMap((group) => [group.box, group.labelBox]), ...nodes.map((node) => node.box),
    ...layout.notes.map((note) => note.box), ...labels.map((edge) => edge.label.box),
  ].map(box);
  const left = Math.min(...boxes.map(([x]) => x));
  const top = Math.min(...boxes.map(([, y]) => y));
  return {
    diagram: scene.id,
    prefix: figurePrefix(scene.id),
    viewBox: [layout.W, layout.H],
    content: [left, top, Math.max(...boxes.map(([x, , w]) => x + w)) - left, Math.max(...boxes.map(([, y, , h]) => y + h)) - top],
    scale: diagramKit.theme.page.scale,
    groups: layout.groups.map((group) => ({ id: group.id, label: group.detail ? `${group.label} ${group.detail}` : group.label, box: box(group.box) })),
    nodes: nodes.map((node) => ({ id: node.id, label: node.label, group: node.group.id, object: scene.objects[node.id], box: box(node.box) })),
    notes: layout.notes.map((note) => ({ node: note.node, label: note.label, box: box(note.box) })),
    edges: layout.edges.map(({ id, from, to, label }) => ({ id, from, to, ...(label && { label: label.text }) })),
    flows: layout.flows.map((flow, i) => ({ n: i + 1, edges: flow.edges, steps: flow.steps })),
  };
}

function meanings(graph, scale) {
  const theme = diagramKit.theme;
  const line = (dash, stroke, width) => html`<svg class="dg-legend-line" viewBox="0 0 36 8" aria-hidden="true"><line x1="0" y1="4" x2="36" y2="4" stroke="${stroke}" stroke-width="${String(width * scale)}" stroke-dasharray="${dash.map((value) => value * scale).join(' ')}"></line></svg>`;
  const edgeKinds = [...new Set(graph.edges.map((edge) => edge.means))];
  const groupKinds = [...new Set(graph.groups.map((group) => group.means))];
  return html`<div class="dg-legend">
    <p class="dg-legend-h">${G.meaningsHeading}</p>
    <ul>${edgeKinds.map((kind) => html`<li>${line(theme.meanings.edges[kind].dash, theme.edge.color, theme.edge.width)}${G.meanings.edges[kind]}</li>`)}</ul>
    <p class="dg-legend-h">${G.groupsHeading}</p>
    <ul>${groupKinds.map((kind) => html`<li>${line(theme.meanings.groups[kind].dash, theme.group.stroke, theme.group.width)}<span><b>${G.meanings.groups[kind].word}</b> ${G.meanings.groups[kind].says}</span></li>`)}</ul>
  </div>`;
}

function sceneFigure(scene, projection, packed) {
  const { nodes, groups, notes, edges, prefix, scale } = projection;
  const flowText = steps(scene.graph, diagramKit).flows;
  const name = new Map(nodes.map((node) => [node.id, node.label]));
  const several = flowText.length > 1;
  const links = (direction) => edges.map((edge) => {
    const [here, other] = direction === 'in' ? [edge.to, edge.from] : [edge.from, edge.to];
    return html`<span class="sp-ins-edge" ${raw(`data-sp-${direction}`)}="${here}" hidden><button type="button" class="sp-link" data-sp-select="${other}">${name.get(other)}</button><span class="sp-ins-label">${edge.label ?? ''}</span></span>`;
  });
  const cameraBar = cameraTools.map(([id, glyph, label]) => html`
    <button type="button" class="wb-icon-btn sp-tool" data-sp-tool="${id}" aria-label="${label}" title="${label}"
      ${['top', 'tilted', 'expand'].includes(id) ? raw('aria-pressed="false"') : ''}
      ${id === 'expand' ? html`data-sp-on="${SP.collapse}" data-sp-off="${SP.expand}"` : ''}>
      ${icon(glyph, id === 'expand' ? 'wb-i-sm sp-when-off' : 'wb-i-sm')}${id === 'expand' ? icon('collapse', 'wb-i-sm sp-when-on') : ''}
    </button>`);
  return String(html`
    <figure class="dg-figure" data-diagram="${scene.id}" data-section="${scene.id}">
      <figcaption class="dg-cap"><b>${several ? scene.graph.title : flowText[0].label}</b>
        <span class="sp-switch" role="group" aria-label="${SP.presentation}" hidden>
          ${modes.map(([id, glyph, label]) => html`<button type="button" class="sp-opt" data-sp-mode="${id}" aria-pressed="${String(id === 'flat')}">${icon(glyph)}${label}</button>`)}
        </span>
      </figcaption>
      ${several ? html`<fieldset class="dg-picks"><legend>${G.trace}</legend>
        ${flowText.map((flow, i) => html`<label class="dg-pick"><input type="radio" class="dg-pick-input" name="${prefix}-flow" value="${i + 1}" ${i === 0 ? raw('checked') : ''}><span>${flow.label}</span></label>`)}
      </fieldset>` : ''}
      <div class="dg-frame" tabindex="0" role="region" aria-label="${scene.graph.title}">
        <div class="sp-stage" data-sp-view='${raw(jsonAttribute(packed))}'>
          ${raw(renderDiagram(scene.graph, diagramKit, { idPrefix: prefix, scale }))}
          <canvas class="sp-canvas" role="img" aria-label="${SP.scene}"></canvas>
          <div class="sp-labels">
            <svg class="sp-leaders" aria-hidden="true" focusable="false">${nodes.map((node) => html`<line data-sp-leader="${node.id}"></line><circle data-sp-tip="${node.id}"></circle>`)}</svg>
            ${groups.map((group) => html`<span class="sp-plate-label" data-sp-plate="${group.id}">${group.label}</span>`)}
            ${nodes.map((node) => html`<button type="button" class="sp-pill" data-sp-pill="${node.id}" aria-pressed="false" title="${node.label}"><span class="sp-pill-name">${node.label}</span><small class="sp-pill-kind">${catalog.types[node.object].label}</small></button>`)}
            ${notes.map((note) => html`<span class="sp-tag sp-note" data-sp-note="${note.node}">${note.label}</span>`)}
            ${edges.filter((edge) => edge.label).map((edge) => html`<span class="sp-tag sp-edge-tag" data-sp-edge="${edge.id}">${edge.label}</span>`)}
          </div>
        </div>
        <div class="sp-tools" role="toolbar" aria-label="${SP.camera}">${cameraBar}</div>
        <p class="sp-hint"><span class="sp-hint-fine">${SP.hint}</span><span class="sp-hint-coarse">${SP.hintTouch}</span></p>
      </div>
      <div class="sp-stepbar" role="group" aria-label="${SP.steps}">
        <button type="button" class="wb-btn wb-btn-ghost wb-btn-sm sp-step-btn" data-sp-step="prev">${icon('step-back')}${SP.previous}</button>
        <button type="button" class="wb-btn wb-btn-ghost wb-btn-sm sp-step-btn" data-sp-step="play" aria-pressed="false">${icon('play', 'sp-when-off')}${icon('pause', 'sp-when-on')}<span class="sp-when-off">${SP.play}</span><span class="sp-when-on">${SP.pause}</span></button>
        <button type="button" class="wb-btn wb-btn-ghost wb-btn-sm sp-step-btn" data-sp-step="next">${icon('step-fwd')}${SP.next}</button>
        <span class="sp-step-count" data-sp-count="${SP.stepOf}"></span><p class="sp-step-text" aria-live="polite"></p>
      </div>
      <div class="sp-side">
        <section class="sp-inspector" aria-label="${SP.inspector}" aria-live="polite">
          <p class="sp-empty">${SP.empty}</p>
          <div class="sp-card" hidden><h4 class="sp-ins-h" data-sp-field="name"></h4>
            <dl class="sp-ins">
              <dt>${SP.type}</dt><dd data-sp-field="type"></dd><dt>${SP.means}</dt><dd data-sp-field="means"></dd>
              <dt>${SP.inside}</dt><dd data-sp-field="inside"></dd><dt data-sp-row="note">${SP.note}</dt><dd data-sp-row="note" data-sp-field="note"></dd>
              <dt data-sp-row="in">${SP.comesIn}</dt><dd data-sp-row="in">${links('in')}</dd>
              <dt data-sp-row="out">${SP.goesOut}</dt><dd data-sp-row="out">${links('out')}</dd>
            </dl>
          </div>
        </section>
        <ul class="sp-chips" aria-label="${SP.components}">${nodes.map((node) => html`<li><button type="button" class="sp-chip" data-sp-chip="${node.id}" aria-pressed="false">${node.label}</button></li>`)}</ul>
      </div>
      <div class="dg-tools">
        <label class="dg-stop"><input type="checkbox" class="dg-stop-input" data-dg-motion> ${G.stop}</label>
        <details class="sp-keys"><summary>${SP.keys}</summary><dl>${SP.keyList.map((entry) => html`<dt>${entry.key}</dt><dd>${entry.does}</dd>`)}</dl></details>
      </div>
      <details class="dg-text">
        <summary>${G.text}</summary>
        <div class="dg-text-body">${flowText.map((flow, i) => html`
          ${several ? html`<p class="dg-flow-name"><b>${flow.label}</b></p>` : ''}
          <ol class="dg-steps" data-flow="${i + 1}">${flow.steps.map((step) => {
            const words = step.map((edge) => `${G.step.replace('{from}', edge.from).replace('{to}', edge.to)} (${G.meanings.edges[edge.means]})`);
            return html`<li>${step.length > 1 ? G.together.replace('{edges}', words.join(' · ')) : words[0]}</li>`;
          })}</ol>`)}</div>
      </details>
      ${meanings(scene.graph, scale)}
    </figure>`);
}

assert.deepEqual(scenes.map((scene) => scene.id).sort(), Object.keys(facts.scenes).sort());
assert(scenes.some((scene) => scene.id === view.defaultScene));
const figures = scenes.map((candidate) => {
  const scene = checked(candidates, candidate);
  assert.equal(scene.graph.id, scene.id);
  assert.deepEqual(Object.keys(scene.objects).sort(), scene.graph.nodes.map((node) => node.id).sort());
  assert.deepEqual(lintDiagram(scene.graph, diagramKit), [], scene.id);
  const projection = project(scene);
  const packed = checked(spatialSchema, packView(projection));
  const { graph, objects, ...details } = scene;
  const markup = sceneFigure(scene, projection, packed);
  const observed = {
    camera: Array.from(markup.matchAll(/data-sp-tool="([^"]+)"/g), (match) => match[1]),
    modes: Array.from(markup.matchAll(/data-sp-mode="([^"]+)"/g), (match) => match[1]),
    stages: scene.stages.map((stage) => stage.label),
    simultaneousEdges: projection.flows[0].steps.map((step) => step.length),
  };
  assert.deepEqual(observed, { camera: facts.cameraTools, modes: facts.viewModes, stages: facts.stageOrder, ...facts.scenes[scene.id] });
  assert.equal(scene.fidelity, facts.draftBadge);
  const digest = createHash('sha256').update(JSON.stringify(scene)).digest('hex');
  return { ...details, title: graph.title, digest, markup, why: assembled.get(scene.id)?.why };
});
const icons = new Set(['cube', ...figures.flatMap((figure) => Array.from(figure.markup.matchAll(/href="#(i-[a-z0-9-]+)"/g), (match) => match[1].slice(2)))]);
const sprite = String(iconSprite()).replace(/<symbol id="i-([^"]+)"[^>]*>.*?<\/symbol>/gs, (symbol, name) => icons.has(name) ? symbol : '');
const output = `// Generated by build.mjs. Prototype only.\nwindow.sceneBuilderFixtures = ${JSON.stringify({ view, catalog, figures, sprite })};\n`;
if (process.argv.includes('--check')) {
  assert.equal(readFileSync(here('fixtures.js'), 'utf8'), output, 'Run build.mjs to regenerate fixtures.js');
} else {
  writeFileSync(here('fixtures.js'), output);
}
process.stdout.write(`Validated ${figures.length} scene fixtures and both view projections.\n`);
