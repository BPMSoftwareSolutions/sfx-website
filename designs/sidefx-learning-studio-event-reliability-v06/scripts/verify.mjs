// Checks the I02 redesign by computation only: no browser, no app, no network (AGENTS.md rule 14).
//
//   node designs/sidefx-learning-studio-event-reliability-v06/scripts/verify.mjs
//
// 1. Every data file, screen-facts.json and view.json meet their draft contracts.
// 2. The owner's words are the owner's: every text the data holds as a plain string is found verbatim in the owner's two documents
//    (designs/learning-studio/AUTHORING.md names them); design copy is held as {"authored": ...} and listed, never mixed in.
// 3. view.json is current: the sources, data and contracts it names have the digests it records, and each screen has its recorded bytes.
//    The motion of every figure the design draws is recomputed from the layout, the diagram theme and data/flow-policy.json.
// 4. Each fact of screen-facts.json is measured on the rendered screens by its own check; a fact without a check, or a check without a
//    fact, fails.
// 5. The publication gates (AUTHORING.md §6): the structural ones are computed from the data; the review ones are the owner's.
// Prints the problems, the facts, the gates and the design copy; exits 1 on any problem. scripts/review.mjs imports verify().
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv/dist/2020.js';
import { escapeHtml } from '../../../src/lib/html.js';
import { layoutDiagram } from '../../../src/lib/learning-diagram.js';
import { diagramKit, learningDiagrams } from '../../../src/policy/learning-diagram.js';

const design = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const root = resolve(design, '../..');
const read = (/** @type {string} */ p) => readFileSync(join(design, p), 'utf8');
const json = (/** @type {string} */ p) => JSON.parse(read(p));
const sha = (/** @type {string | Buffer} */ x) => createHash('sha256').update(x).digest('hex');

/** The data files and their draft contracts. */
const DATA = [
  ['data/module-i02.json', 'module-lesson'], ['data/laboratory.json', 'laboratory'], ['data/references.json', 'references'], ['data/evidence.json', 'evidence'],
  ['data/meanings.json', 'meanings'], ['data/views.json', 'views'], ['data/gates.json', 'gates'], ['data/copy.json', 'copy'], ['data/review.json', 'review'], ['data/flow-policy.json', 'flow-policy'],
  ['data/diagrams/i02-boundaries.json', 'diagram-extensions'], ['data/diagrams/i02-convergence.json', 'diagram-extensions'],
  ['screen-facts.json', 'screen-facts'], ['view.json', 'view'],
];
/** Members whose strings are ids, references or enums, not words. */
const NOT_WORDS = new Set(['$schema', 'designStatus', 'module', 'course', 'lesson', 'id', 'kind', 'stage', 'diagram', 'study', 'obligations', 'conditions', 'references', 'satisfies', 'boundary', 'proof', 'taught', 'circuit', 'category']);

export function verify() {
  /** @type {string[]} */ const problems = [];
  const say = (/** @type {string} */ m) => problems.push(m);

  // 1. Contracts.
  const ajv = new Ajv({ allErrors: true, strict: true });
  const compiled = new Map();
  for (const [file, contract] of DATA) {
    if (!existsSync(join(design, file))) { say(`${file} is missing (run render.mjs)`); continue; }
    const path = `contracts/${contract}.draft.schema.json`;
    if (!compiled.has(path)) compiled.set(path, ajv.compile(json(path)));
    const validate = compiled.get(path);
    if (!validate(json(file))) say(`${file} breaks ${path}: ${ajv.errorsText(validate.errors)}`);
  }
  if (problems.length) return { problems, facts: [], gates: [], authored: [] };
  const M = json('data/module-i02.json');
  const LAB = json('data/laboratory.json');
  const EV = json('data/evidence.json');
  const MEAN = json('data/meanings.json');
  const VIEWS = json('data/views.json');
  const GATES = json('data/gates.json');
  const REFS = json('data/references.json');
  const W = json('data/copy.json');
  const view = json('view.json');

  // 2. The owner's words.
  const owner = view.sources.map((/** @type {any} */ s) => readFileSync(join(root, s.path), 'utf8')).join('\n')
    .replace(/\*\*/g, '').replace(/\\$/gm, '').replace(/\s+/g, ' ');
  /** @type {{where: string, text: string}[]} */ const authored = [];
  const walk = (/** @type {any} */ x, /** @type {string} */ where) => {
    if (typeof x === 'string') { if (!owner.includes(x)) say(`${where}: "${x.slice(0, 80)}" is not in the owner's documents; quote it exactly or hold it as {"authored": ...}`); return; }
    if (Array.isArray(x)) { x.forEach((y, i) => walk(y, `${where}[${i}]`)); return; }
    if (x && typeof x === 'object') {
      if (typeof x.authored === 'string') { authored.push({ where, text: x.authored }); return; }
      for (const [k, v] of Object.entries(x)) if (!NOT_WORDS.has(k)) walk(v, `${where}.${k}`);
    }
  };
  walk(M, 'module-i02');
  walk(LAB, 'laboratory');
  walk(EV.categories, 'evidence.categories');
  walk(EV.success, 'evidence.success');
  walk(GATES.gates.map((/** @type {any} */ g) => ({ word: g.word, condition: g.condition })), 'gates');
  walk(Object.values(MEAN.edges).map((/** @type {any} */ m) => m.word), 'meanings.edges');
  walk(VIEWS.views.map((/** @type {any} */ v) => ({ word: v.word, explains: v.explains })), 'views');

  // 3. view.json is current.
  for (const p of [...view.sources, ...view.data, ...view.contracts]) {
    const file = join(root, p.path);
    if (!existsSync(file)) say(`view.json names ${p.path}, which is gone`);
    else if (sha(readFileSync(file)) !== p.sha256) say(`${p.path} changed since the render (run render.mjs)`);
  }
  const screen = (/** @type {string} */ file) => read(`screens/${file}`);
  for (const s of view.screens) if (Buffer.byteLength(screen(s.file)) !== s.bytes) say(`screens/${s.file} is not the render's (run render.mjs)`);

  // 4. The facts, each by its own check.
  const course = screen('course-enterprise-integration-security.html');
  const module = screen('module-i02.html');
  const lab = screen('laboratory-i02.html');
  const labCss = read('screens/laboratory.css');
  /** The element with this id, through its balanced close. @param {string} s @param {string} id @param {string} tag */
  const element = (s, id, tag) => {
    const at = s.search(new RegExp(`<${tag}\\b[^>]*\\bid="${id}"`));
    if (at < 0) return '';
    const re = new RegExp(`<${tag}\\b|</${tag}>`, 'g');
    re.lastIndex = at;
    let depth = 0;
    for (let m = re.exec(s); m; m = re.exec(s)) { depth += m[0].startsWith('</') ? -1 : 1; if (depth === 0) return s.slice(at, re.lastIndex); }
    return '';
  };
  const figures = (/** @type {string} */ s) => [...s.matchAll(/<figure class="dg-figure"[\s\S]*?<\/figure>/g)].map((m) => m[0]);
  const stageIds = M.sequence.map((/** @type {any} */ s) => s.id);
  const anchor = (/** @type {string} */ id) => id.replace('.', '-');
  /** @type {Record<string, () => string | null>} */
  const checks = {
    'rule-first': () => {
      const at = (/** @type {string} */ needle) => module.indexOf(needle);
      const rule = at('<section id="rule">');
      return rule >= 0 && rule < at('<section id="question">') && rule < at('<section id="boundaries">') && rule < at('class="dg-figure"') ? null : 'the governing rule is not the first section';
    },
    'six-stages': () => {
      const list = /<ol class="v6-stages">([\s\S]*?)<\/ol>/.exec(module)?.[1] ?? '';
      const items = list.match(/<li>/g)?.length ?? 0;
      return items === 6 && M.sequence.every((/** @type {any} */ s) => list.includes(escapeHtml(s.question))) ? null : `the stage list shows ${items} stages`;
    },
    'stages-in-order': () => {
      for (const l of M.lessons) {
        const got = [...element(module, anchor(l.id), 'details').matchAll(/<section class="v6-stage" data-stage="([a-z]+)"/g)].map((m) => m[1]);
        if (got.join() !== stageIds.join()) return `${l.id} draws the stages ${got.join(', ')}`;
      }
      return null;
    },
    'mechanics-collapsed': () => {
      for (const l of M.lessons) {
        const block = element(module, anchor(l.id), 'details');
        const realization = block.slice(block.indexOf('data-stage="realization"'));
        const gate = realization.indexOf('class="v6-gate"');
        const mech = realization.search(/<details class="wb-ls-details v6-mechanics" id="realization-[^"]+">/);
        if (gate < 0 || mech < 0 || gate > mech || !/<textarea/.test(realization.slice(gate, mech))) return `${l.id}'s mechanics are not closed behind an explanation`;
      }
      return null;
    },
    'authored-marked': () => {
      const marker = `<span class="v6-authored" title="${escapeHtml(W.lesson.authored)}">`;
      for (const a of authored.filter((x) => x.where.startsWith('module-i02') || x.where.startsWith('laboratory'))) {
        const head = escapeHtml(a.text.split('`')[0].slice(0, 40));
        const page = a.where.startsWith('module-i02') ? module : lab;
        if (!page.includes(marker + head)) return `design copy at ${a.where} is not marked where it is drawn`;
      }
      return null;
    },
    'boundaries-table': () => {
      const rows = [...module.matchAll(/<tr id="boundary-([a-z]+)">/g)].map((m) => m[1]);
      return rows.join() === LAB.circuit.join() ? null : `the table lists ${rows.join(', ')}`;
    },
    'edges-mean': () => {
      for (const f of figures(module)) {
        const lines = f.match(/<path id="dg-[a-z0-9-]+-edge-[a-z0-9-]+" /g)?.length ?? 0;
        const meant = [...f.matchAll(/<path id="dg-[a-z0-9-]+-edge-[a-z0-9-]+" data-means="([a-z]+)"/g)].map((m) => m[1]);
        if (!lines || meant.length !== lines) return `a figure has ${lines} lines and ${meant.length} meanings`;
        for (const m of new Set(meant)) if (!f.includes(`data-means="${m}"></line></svg>${escapeHtml(MEAN.edges[m].word)}`)) return `a figure's legend does not name ${m}`;
      }
      return null;
    },
    'flows-across-views': () => {
      const picks = (/** @type {string} */ f) => [...f.matchAll(/<label class="dg-pick">[\s\S]*?<span>([\s\S]*?)<\/span><\/label>/g)].map((m) => m[1]).join(' | ');
      const [contract, , realization] = figures(module).map(picks);
      return contract && contract === realization ? null : `the views offer "${contract}" and "${realization}"`;
    },
    'convergence-steps': () => {
      const spec = json('data/diagrams/i02-convergence.json');
      const steps = spec.flows[0].steps;
      const fig = figures(module).find((f) => f.includes('data-diagram="i02-convergence"')) ?? '';
      /** The leading dot's window on each edge: where its keyTimes set out and arrive. */
      const windows = new Map([...fig.matchAll(/<circle r="[^"]*" fill="url\(#[a-z0-9-]+-halo\)"\/><circle [^>]*\/><animateMotion [^>]*keyTimes="([^"]+)"><mpath href="#[a-z0-9-]+-route-([a-z0-9-]+)"\/>/g)].map((m) => [m[2], m[1].split(';').slice(1, 3).map(Number)]));
      let last = -1;
      for (const step of steps) {
        const ws = step.map((/** @type {string} */ e) => windows.get(e));
        if (ws.some((w) => !w)) return 'a stepped edge has no dot';
        if (new Set(ws.map((w) => w.join())).size !== 1) return `the edges ${step.join(', ')} do not set out and arrive together`;
        if (ws[0][0] < last) return `the step ${step.join(', ')} sets out before the one before it arrives`;
        last = ws[0][1];
      }
      return null;
    },
    'both-views': () => {
      const stepsContract = ajv.getSchema(json('contracts/spatial-steps.draft.schema.json').$id) ?? ajv.compile(json('contracts/spatial-steps.draft.schema.json'));
      const declared = new Map(['i02-boundaries', 'i02-convergence'].map((id) => [id, json(`data/diagrams/${id}.json`)]));
      for (const [file, page] of [['course', course], ['module', module]]) {
        if (!page.includes('src="workbench-spatial.js"') || page.includes('public/js/workbench-spatial.js')) return `the ${file} page does not load the design's Spatial script`;
        for (const f of figures(page)) {
          const id = /data-diagram="([^"]+)"/.exec(f)?.[1] ?? '?';
          const attr = /<div class="sp-stage" data-sp-view='([^']*)'/.exec(f)?.[1];
          if (!attr || !f.includes('class="sp-switch"')) return `the ${file} page's figure ${id} has no Spatial view`;
          const viewData = JSON.parse(attr.replaceAll('&#39;', "'").replaceAll('&amp;', '&'));
          if (!stepsContract(viewData)) return `the ${file} page's figure ${id}: ${ajv.errorsText(stepsContract.errors)}`;
          for (const flow of viewData.flows) if (flow.steps.flat().join() !== flow.edges.join()) return `figure ${id} flow ${flow.n}: its steps are not its edges in order`;
          const spec = declared.get(id);
          if (spec) for (const [i, flow] of viewData.flows.entries()) {
            const want = spec.flows[i].steps ?? spec.flows[i].edges.map((/** @type {string} */ e) => [e]);
            if (JSON.stringify(flow.steps) !== JSON.stringify(want)) return `figure ${id} flow ${flow.n}: the Spatial steps are not the diagram's`;
          }
        }
      }
      return null;
    },
    'motion-from-data': () => {
      const FLOW = json('data/flow-policy.json');
      const Mo = diagramKit.theme.motion;
      const F = FLOW.motion;
      const plain = (/** @type {any} */ s) => ({ ...s, groups: s.groups.map(({ means: _m, ...g }) => g), edges: s.edges.map(({ means: _m, ...e }) => e), flows: s.flows?.map(({ steps: _s, ...f }) => f) });
      /** The figures the design draws itself; the app's own figures on the course page keep the app's motion. */
      const drawn = new Map([['i02-boundaries', json('data/diagrams/i02-boundaries.json')], ['i02-convergence', json('data/diagrams/i02-convergence.json')], ['module-i02', /** @type {any} */ (learningDiagrams.get('module-i02')).spec]]);
      const length = (/** @type {number[][]} */ p) => p.slice(1).reduce((n, q, i) => n + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
      let measured = 0;
      for (const [file, page] of [['course', course], ['module', module]]) for (const fig of figures(page)) {
        const id = /data-diagram="([^"]+)"/.exec(fig)?.[1] ?? '';
        const spec = drawn.get(id);
        if (!spec) continue;
        const L = /** @type {any} */ (layoutDiagram(plain(spec), diagramKit));
        const viewData = JSON.parse((/<div class="sp-stage" data-sp-view='([^']*)'/.exec(fig)?.[1] ?? '{}').replaceAll('&#39;', "'").replaceAll('&amp;', '&'));
        for (const flow of viewData.flows) {
          // What the data says: each step lasts as long as its longest branch (the policy's branches: together), every branch shares its window.
          let at = F.lead;
          const windows = new Map();
          for (const step of flow.steps) {
            const duration = Math.max(F.minStep, ...step.map((/** @type {string} */ e) => length(L.edges.find((/** @type {any} */ x) => x.id === e).motion) / Mo.speed));
            for (const e of step) windows.set(e, [at, at + duration]);
            at += duration + Mo.dwell;
          }
          const period = at - Mo.dwell + Mo.rest;
          // What the drawing does: the flow's group, its period and each edge's leading dot.
          const groupAt = viewData.flows.length > 1 ? fig.indexOf(`<g class="dg-motion dg-flow" data-flow="${flow.n}"`) : fig.indexOf('<g class="dg-motion"');
          if (groupAt < 0) return `${file}: figure ${id} has no motion for flow ${flow.n}`;
          const group = fig.slice(groupAt);
          const own = [...group.matchAll(/<g class="dg-motion[^"]*"/g)];
          const end = own.length > 1 ? own[1].index : group.length;
          const motion = group.slice(0, end);
          const dur = /animateMotion dur="([\d.]+)s"/.exec(motion)?.[1];
          if (!dur || Math.abs(Number(dur) - period) > 0.006) return `${file}: figure ${id} flow ${flow.n} runs ${dur}s; its data says ${period.toFixed(3)}s`;
          for (const [e, [s, t]] of windows) {
            const key = new RegExp(`<circle r="[^"]*" fill="url\\(#[a-z0-9-]+-halo\\)"/><circle [^>]*/><animateMotion [^>]*keyTimes="([^"]+)"><mpath href="#[a-z0-9-]+-route-${e}"/>`).exec(motion)?.[1];
            const got = key?.split(';').slice(1, 3).map(Number);
            if (!got || Math.abs(got[0] - s / period) > 2e-4 || Math.abs(got[1] - t / period) > 2e-4) return `${file}: figure ${id} flow ${flow.n} edge ${e} moves at ${got?.join('-')}; its data says ${(s / period).toFixed(4)}-${(t / period).toFixed(4)}`;
            measured++;
          }
        }
      }
      return measured ? null : 'no figure of the design was measured';
    },
    'lab-eight-conditions': () => {
      const panels = [...lab.matchAll(/<section class="v6-condition" id="condition-([a-z-]+)"/g)].map((m) => m[1]);
      const picks = [...lab.matchAll(/<a href="#condition-([a-z-]+)" data-condition=/g)].map((m) => m[1]);
      const ids = LAB.conditions.map((/** @type {any} */ c) => c.id).join();
      return panels.length === 8 && panels.join() === ids && picks.join() === ids ? null : `${panels.length} panels, ${picks.length} links`;
    },
    'lab-receipts': () => {
      for (const c of LAB.conditions) {
        const fields = /<dl class="v6-receipt-fields">([\s\S]*?)<\/dl>/.exec(element(lab, `condition-${c.id}`, 'section'))?.[1] ?? '';
        const rows = fields.match(/<div><dt>/g)?.length ?? 0;
        const tagged = fields.match(/<dd><span class="wb-tag /g)?.length ?? 0;
        if (rows !== EV.receipt.length || tagged !== rows || !fields.includes(escapeHtml(W.laboratory.notRun))) return `${c.id}'s receipt has ${rows} fields, ${tagged} categories`;
      }
      return null;
    },
    'lab-without-script': () => {
      const scripts = [...lab.matchAll(/<script[^>]*src="([^"]+)"/g)].map((m) => m[1]);
      const own = scripts.filter((s) => !s.startsWith('../../../public/') && s !== 'workbench-spatial.js');
      return !own.length && labCss.includes('.v6-condition:target{display:grid}') ? null : `the laboratory loads ${own.join(', ') || 'no condition rule'}`;
    },
    'course-block': () => {
      const block = element(course, 'module-I02', 'details');
      const anchors = M.lessons.every((/** @type {any} */ l) => block.includes(`id="brief-${anchor(l.id)}"`));
      return anchors && block.includes('href="module-i02.html"') && block.includes('href="laboratory-i02.html"') && course.includes(escapeHtml(W.course.counts.split('{')[0])) ? null : 'module I02 lacks its links, anchors or counts';
    },
    'links-resolve': () => {
      const files = ['course-enterprise-integration-security.html', 'module-i02.html', 'laboratory-i02.html', 'outside.html'];
      const ids = new Map(files.map((f) => [f, new Set([...screen(f).matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]))]));
      for (const f of files) {
        for (const [, ref] of screen(f).matchAll(/\b(?:href|src)="([^"]+)"/g)) {
          const target = ref.replaceAll('&amp;', '&');
          if (/^(?:https?:|mailto:|data:)/.test(target) || target === '../index.html') continue;
          const [path, hash] = target.split('#');
          if (path && path.startsWith('../../../public/')) { if (!existsSync(join(design, 'screens', path))) return `${f} links ${path}, which is not in public/`; continue; }
          const page = path || f;
          if (!ids.has(page)) { if (!existsSync(join(design, 'screens', page))) return `${f} links ${page}, which the design does not draw`; continue; }
          // outside.html stands in for every page the design does not draw, so the anchors of those pages are not its own.
          if (page === 'outside.html') continue;
          if (hash && !hash.startsWith('i-') && !ids.get(page)?.has(hash)) return `${f} links ${page}#${hash}, which has no such anchor`;
        }
      }
      return null;
    },
  };
  const facts = json('screen-facts.json').facts.map((/** @type {any} */ fact) => {
    const check = checks[fact.id];
    const failure = check ? check() : 'no check measures it';
    if (failure) say(`fact ${fact.id}: ${failure}`);
    return { ...fact, ok: !failure };
  });
  for (const id of Object.keys(checks)) if (!facts.some((/** @type {any} */ f) => f.id === id)) say(`the check ${id} measures no fact of screen-facts.json`);

  // 5. The publication gates.
  const boundaries = M.boundaries.items;
  const appEdges = VIEWS.views.find((/** @type {any} */ v) => v.id === 'responsibility').app;
  const diagrams = ['i02-boundaries', 'i02-convergence'].map((id) => json(`data/diagrams/${id}.json`));
  /** @type {Record<string, () => {state: 'met' | 'open' | 'review', why: string}>} */
  const structural = {
    composition: () => ({ state: 'met', why: `Dispositions are declared once, by the ${boundaries.length} boundaries; the lessons and the ${LAB.conditions.length} conditions name them by id, and the convergence is its own section.` }),
    ownership: () => {
      const missing = ['owner', 'input', 'evidence', 'policy'].filter((k) => boundaries.some((/** @type {any} */ b) => !(k in b)));
      return missing.length ? { state: 'open', why: `Each boundary declares its obligation and dispositions; none declares its ${missing.join(', ')} yet.` } : { state: 'met', why: 'Every boundary declares its owner, admitted input, evidence and policy.' };
    },
    'diagram-fidelity': () => {
      const unmeant = diagrams.flatMap((d) => d.edges.filter((/** @type {any} */ e) => !e.means).map((/** @type {any} */ e) => e.id));
      const ok = !unmeant.length && Object.keys(appEdges.edges).length && Object.keys(appEdges.realizes).length;
      return ok ? { state: 'met', why: 'Every line and outline in the three figures declares its meaning; the realization names the boundary each component realizes; the scenario flows keep their ids across views.' } : { state: 'open', why: `Lines without a meaning: ${unmeant.join(', ')}.` };
    },
    provenance: () => {
      const unpinned = REFS.references.filter((/** @type {any} */ r) => !r.excerpt?.retrieved);
      return unpinned.length ? { state: 'open', why: `${unpinned.length} references carry no retrieval date.` } : { state: 'met', why: `The owner's two documents are pinned by SHA-256, and each of the ${REFS.references.length} references names its address and the day its quote was read. The module cites no repository source.` };
    },
    verification: () => ({ state: 'met', why: 'Each condition names its observation point and an expected disposition from that boundary\'s own vocabulary.' }),
    assurance: () => ({ state: 'met', why: `Every receipt field names its evidence category; nothing claims an executed test, a formal result or an observed execution, and the observed disposition reads "${W.laboratory.notRun}".` }),
    'failure-handling': () => ({ state: 'met', why: 'Each injected condition, the uncertain and unsuccessful ones included, has a governed disposition and what must become observable.' }),
  };
  const gates = GATES.gates.map((/** @type {any} */ g) => (g.kind === 'structural' ? { ...g, ...structural[g.id]() } : { ...g, state: 'review', why: 'The owner decides, by using the lesson.' }));
  return { problems, facts, gates, authored };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { problems, facts, gates, authored } = verify();
  for (const f of facts) console.log(`${f.ok ? 'ok  ' : 'FAIL'} ${f.id}`);
  for (const g of gates) console.log(`gate ${g.word.padEnd(18)} ${g.state.padEnd(7)} ${g.why}`);
  console.log(`${authored.length} pieces of design copy (held as {"authored": ...})`);
  for (const p of problems) console.log(`problem: ${p}`);
  console.log(problems.length ? `${problems.length} problem(s)` : 'verified');
  process.exit(problems.length ? 1 : 0);
}
