// Data-driven conformance for the poster's spatial version. The data is the authority and spatial.mjs trusts it, so this is
// where conformance is proven, and nowhere else:
//   the data conforms to its contracts: spatial/poster.json, every stage's view data and the types the vocabulary lacks;
//   every name the data uses resolves, by contracts built from the data itself: each stage's tone, each node's type and
//     group, each edge's ends, each flow's edges, the camera preset; type ids are the family's own and no two types draw
//     the same object; every arc is long enough for its dot to be seen between its objects;
//   the drawing spatial.mjs wrote conforms to the data: read back in Chrome by the names it gives its parts, its facts hold to
//     spatial/observed.schema.json (the governed flow's invariants) and to what the data declares, every word drawn among
//     them, both ways. The facts are written to spatial/observed.json.
//
//   node designs/strategy-policy-contract-governance/spatial.mjs     (draws the SVG and the still from the data)
//   node --test designs/strategy-policy-contract-governance/spatial.test.mjs
//
// Headless Chrome with a throwaway profile for the drawing's facts, closed at the end. Set CHROME to use another browser.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import Ajv2020Import from 'ajv/dist/2020.js';
import { DEFAULT_CONFIG, data, launch, settings, url } from './spatial.mjs';

const Ajv = Ajv2020Import.default ?? Ajv2020Import;
const load = (file) => JSON.parse(readFileSync(file, 'utf8'));
const cfg = settings(DEFAULT_CONFIG), ref = cfg.paths.reference;
const { family, views, unit } = data(cfg);
const vocabulary = Object.assign({}, ...readdirSync(join(ref, 'data', 'objects')).map((f) => load(join(ref, 'data', 'objects', f)).types));
const catalog = load(join(ref, 'data', 'spatial-objects.json'));
const contracts = new Ajv({ allErrors: true, strict: false });
for (const name of ['spatial-objects', 'spatial-object-types', 'spatial-view']) contracts.addSchema(load(join(ref, 'contracts', `${name}.draft.schema.json`)));

/** Holds a value to a contract, naming every place it breaks. */
function holds(validate, value, what) {
  assert.ok(validate(value), `${what}: ${(validate.errors ?? []).map((e) => `${e.instancePath || '/'} ${e.message}${e.params?.allowedValues ? ` ${JSON.stringify(e.params.allowedValues)}` : ''}${e.params?.allowedValue !== undefined ? ` (${JSON.stringify(e.params.allowedValue)})` : ''}`).join('; ')}`);
}
const contract = (schema) => new Ajv({ allErrors: true, strict: false }).compile(schema);

test('poster.json conforms to its contract', () => {
  holds(contract(load(join(cfg.paths.dir, 'poster.schema.json'))), load(DEFAULT_CONFIG), 'spatial/poster.json');
});

test('the types the vocabulary lacks conform to its object-types contract', () => {
  holds(contracts.getSchema('spatial-object-types.draft.schema.json'), load(cfg.paths.types), cfg.paths.types);
});

for (const [i, file] of cfg.paths.views.entries()) {
  test(`stage ${i + 1}'s scene conforms to the spatial view contract`, () => {
    holds(contracts.getSchema('spatial-view.draft.schema.json'), views[i], file);
  });
}

test('every name the data uses resolves', () => {
  holds(contract({
    properties: {
      stages: { items: { properties: { tone: { enum: Object.keys(cfg.tones) } } } },
      camera: { properties: { preset: { enum: Object.keys(catalog.camera.presets) } } },
    },
  }), cfg, 'spatial/poster.json');
  holds(contract({ propertyNames: { not: { enum: Object.keys(vocabulary) } } }), family, 'the new types\' ids');
  holds(contract({ uniqueItems: true }), Object.values({ ...vocabulary, ...family }).map((t) => JSON.stringify(t.parts)), 'every type\'s object');
  const types = [...Object.keys(vocabulary), ...Object.keys(family)];
  views.forEach((view, i) => {
    const ids = (list) => list.map((x) => x.id);
    holds(contract({
      properties: {
        nodes: { items: { properties: { object: { enum: types }, group: { enum: ids(view.groups) } } } },
        edges: { items: { properties: { from: { enum: ids(view.nodes) }, to: { enum: ids(view.nodes) } } } },
        flows: { items: { properties: { edges: { items: { enum: ids(view.edges) } } } } },
      },
    }), view, cfg.paths.views[i]);
  });
});

test('every arc is long enough for its dot to be seen between its objects', () => {
  views.forEach((view, i) => {
    const [x0, y0, w, h] = view.content, at = new Map(view.nodes.map((n) => [n.id, [(n.box[0] + n.box[2] / 2 - x0 - w / 2) / unit, (n.box[1] + n.box[3] / 2 - y0 - h / 2) / unit]]));
    const lengths = Object.fromEntries(view.edges.map((e) => [e.id, Math.hypot(at.get(e.to)[0] - at.get(e.from)[0], at.get(e.to)[1] - at.get(e.from)[1])]));
    holds(contract({ additionalProperties: { exclusiveMinimum: 2 * cfg.flow.clearance } }), lengths, `${cfg.paths.views[i]}, its arcs in world units`);
  });
});

/** Runs in the page that shows the written SVG: the facts it draws, read by the names it gives its parts. */
function observe() {
  const svg = document.documentElement, all = (sel) => [...svg.querySelectorAll(sel)];
  const animations = all('animate, animateMotion'), period = parseFloat(animations[0].getAttribute('dur'));
  const times = (a) => a.getAttribute('keyTimes').split(';').map((k) => Number(k) * period);
  const opacity = (el) => el.querySelector(':scope > animate[attributeName="opacity"]');
  const brightest = (a) => {
    const v = a.getAttribute('values').split(';').map(Number), t = times(a), top = Math.max(...v), runs = [];
    let from = null;
    v.forEach((x, i) => { if (x === top) { from ??= t[i]; if (v[i + 1] !== top) { runs.push([from, t[i]]); from = null; } } });
    return runs;
  };
  const stages = all('[data-frame]').map((frame) => {
    const n = Number(frame.dataset.frame), edges = {}, pulses = {}, b = frame.getBoundingClientRect();
    for (const dot of all(`[data-edge][data-stage="${n}"]`)) {
      const id = dot.dataset.edge, m = dot.querySelector('animateMotion'), kp = m.getAttribute('keyPoints').split(';').map(Number), kt = times(m);
      edges[id] ??= { dots: 0, moves: [kt[kp.findIndex((p, i) => p === 0 && kp[i + 1] > 0)], kt[kp.indexOf(1)]], shown: brightest(opacity(dot))[0] };
      edges[id].dots++;
    }
    for (const g of all(`[data-node][data-stage="${n}"]`)) pulses[g.dataset.node] ??= brightest(opacity(g))[0][0];
    const badge = svg.querySelector(`[data-badge="${n}"]`), moving = Object.values(edges);
    return {
      n, title: svg.querySelector(`[data-title="${n}"]`).textContent, line: svg.querySelector(`[data-line="${n}"]`).textContent,
      frame: { x: b.left, y: b.top, width: b.width, height: b.height },
      badge: { fill: badge.getAttribute('fill'), stroke: badge.getAttribute('stroke') },
      lit: brightest(opacity(svg.querySelector(`[data-badge-light="${n}"]`))),
      moves: [Math.min(...moving.map((e) => e.moves[0])), Math.max(...moving.map((e) => e.moves[1]))],
      edges, pulses,
    };
  });
  return {
    canvas: { width: parseFloat(svg.getAttribute('width')), height: parseFloat(svg.getAttribute('height')) },
    period, onePeriod: new Set(animations.map((a) => a.getAttribute('dur'))).size === 1,
    texts: [...new Set(all('title, desc, text').map((t) => t.textContent))], stages,
  };
}

test('the drawing conforms to the data and keeps the governed flow', async () => {
  const chrome = launch();
  let observed;
  try {
    const [, width, height] = /<svg[^>]*\swidth="([\d.]+)"[^>]*\sheight="([\d.]+)"/.exec(readFileSync(cfg.paths.svg, 'utf8')).map(Number);
    const page = await chrome.page(width, height, 1);
    await page.goto(url(cfg.paths.svg));
    observed = await page.evaluate(`(${observe.toString()})()`);
  } finally {
    await chrome.close();
  }
  // The relations the flow's invariants name, measured; the keyTimes are written to five places of the pass.
  const slack = observed.period * 2e-4, near = (a, b) => Math.abs(a - b) <= slack, every = (list) => list.every(Boolean);
  observed.stages.forEach((stage, i) => {
    const view = views[i], prev = observed.stages[i - 1], E = stage.edges;
    const groups = (by) => [...view.edges.reduce((m, e) => m.set(e[by], [...(m.get(e[by]) ?? []), e]), new Map()).values()].filter((g) => g.length > 1);
    const into = (id) => view.edges.filter((e) => e.to === id);
    stage.checks = {
      afterPrevious: !prev || stage.moves[0] >= prev.moves[1] - slack,
      framesInOrder: !prev || stage.frame.y >= prev.frame.y + prev.frame.height,
      forksTogether: every(groups('from').map((g) => every(g.map((e) => near(E[e.id].moves[0], E[g[0].id].moves[0]) && near(E[e.id].moves[1], E[g[0].id].moves[1]))))),
      joinsTogether: every(groups('to').map((g) => every(g.map((e) => near(E[e.id].moves[1], E[g[0].id].moves[1]))))),
      stepsInOrder: every(view.edges.map((e) => every(into(e.from).map((before) => E[e.id].moves[0] >= E[before.id].moves[1] - slack)))),
      litOnArrival: every(view.nodes.map((n) => {
        const arrivals = into(n.id).map((e) => E[e.id].shown[1]), at = arrivals.length ? Math.max(...arrivals) : stage.moves[0];
        return stage.pulses[n.id] >= at - slack && stage.pulses[n.id] <= at + cfg.pulse.rise + slack;
      })),
      badgeLit: stage.lit.some(([from, to]) => from <= stage.moves[0] + slack && to >= stage.moves[1] - slack),
    };
  });
  writeFileSync(cfg.paths.observed, `${JSON.stringify({ $schema: 'observed.schema.json', ...observed }, null, 2)}\n`);
  holds(contract(load(join(cfg.paths.dir, 'observed.schema.json'))), observed, 'the drawing, by spatial/observed.schema.json');
  // What the data declares, as a contract for this drawing: every word drawn is one the data gives, and every word it gives
  // is drawn.
  const ids = (list) => list.map((x) => x.id);
  const words = [...new Set([cfg.title, cfg.description, cfg.heading.text + cfg.heading.accent,
    ...cfg.stages.flatMap((s, i) => [s.title, s.line, String(i + 1).padStart(2, '0')]),
    ...views.flatMap((v) => [...v.groups.map((g) => g.label), ...v.nodes.map((n) => n.label)])])];
  holds(contract({
    properties: {
      texts: { items: { enum: words }, allOf: words.map((w) => ({ contains: { const: w } })) },
      canvas: { properties: { width: { const: cfg.canvas.width } } },
      stages: {
        minItems: cfg.stages.length, maxItems: cfg.stages.length,
        prefixItems: cfg.stages.map((s, i) => ({
          properties: {
            n: { const: i + 1 }, title: { const: s.title }, line: { const: s.line },
            frame: { properties: { x: { const: cfg.frame.x }, width: { const: cfg.frame.width }, height: { const: cfg.frame.height } } },
            badge: { properties: { fill: { const: cfg.tones[s.tone].badge }, stroke: { const: cfg.tones[s.tone].badgeStroke } } },
            edges: { required: ids(views[i].edges), propertyNames: { enum: ids(views[i].edges) } },
            pulses: { required: ids(views[i].nodes), propertyNames: { enum: ids(views[i].nodes) } },
          },
        })),
      },
    },
  }), observed, 'the drawing, by what the data declares');
});
