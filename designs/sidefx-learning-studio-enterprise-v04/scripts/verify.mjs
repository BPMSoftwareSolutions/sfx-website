// Checks the rendered expansion screens against screen-facts.json: every fact there has a check here and every check a
// fact, so the contract and the crawl cannot drift. Reads only the generated pages, the design's data and the Spring
// file bytes at the pinned revision. No network, no browser (scripts/observe.mjs measures layout in Chrome).
//
//   node designs/sidefx-learning-studio-enterprise-v04/scripts/verify.mjs
import { readFile, readdir } from 'node:fs/promises';
import { readFileSync as readFileSyncSafe } from 'node:fs';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { escapeHtml } from '../../../src/lib/html.js';
import { curriculum, design, makeAjv, officialSources, springFile, springRevision } from './validate-data.mjs';

const json = async (file) => JSON.parse(await readFile(file, 'utf8'));
const screens = join(design, 'screens');
const view = await json(join(design, 'view.json'));
const facts = await json(join(design, 'screen-facts.json'));
{
  const ajv = makeAjv();
  const check = ajv.compile(await json(join(design, 'contracts/screen-facts.draft.schema.json')));
  if (!check(facts)) throw new Error('screen-facts.json\n' + ajv.errorsText(check.errors));
}
const CUR = await curriculum();
const overlay = await json(join(design, 'data/courses.json'));
const refData = await json(join(design, 'data/references.json'));
const caseData = await json(join(design, 'data/case-study.json'));
const X = await json(join(design, 'data/copy.json'));
const indexed = await officialSources();
const labData = new Map();
for (const lab of view.labs) labData.set(lab.id, await json(join(design, 'data/labs', lab.id + '.json')));

const pages = new Map();
for (const f of (await readdir(screens)).filter((x) => x.endsWith('.html'))) pages.set(f, await readFile(join(screens, f), 'utf8'));
const page = (f) => { if (!pages.has(f)) throw new Error(`missing page ${f}`); return pages.get(f); };

const decode = (s) => s.replace(/&(?:amp|lt|gt|quot|#39|#x27);/g, (e) => ({ '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&#x27;': "'" })[e]);
const textOf = (fragment) => decode(fragment.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const plain = (text) => text.replaceAll('`', '').replace(/\s+/g, ' ').trim();
const squash = (s) => s.replace(/\s+/g, '');
const has = (fragment, text) => squash(textOf(fragment)).includes(squash(plain(text)));
const between = (markup, startPattern, endTag) => {
  const m = markup.match(startPattern);
  if (!m) return null;
  const start = m.index;
  const end = markup.indexOf(endTag, start);
  return markup.slice(start, end + endTag.length);
};
const all = (markup, pattern) => [...markup.matchAll(pattern)];
const KINDS = ['repository-source', 'framework-standard', 'teaching-example', 'proposed-implementation', 'local-fixture-result', 'cloud-integration-result', 'learner-demonstration'];

const candidates = CUR.paths;
const labsOf = (c) => [...overlay.courses[c.id].labs, ...overlay.courses[c.id].sharedLabs];
const labFiles = (lab) => [...lab.tabs.map((t) => t.file), lab.assessment.file];
const studioPages = [...pages.keys()].filter((f) => !['outside.html', 'projects.html', 'project.html'].includes(f));
const tabFile = (lab, tab) => lab.tabs.find((t) => t.tab === tab).file;

const placements = new Map(JSON.parse(readFileSyncSafe(join(design, 'data/diagram-placements.json'), 'utf8')).sections.map((p) => [p.section, p]));
const figureOf = (markup, section) => between(markup, new RegExp(`<figure class="dg-figure"[^>]*data-section="${section.replace(/[.]/g, '\\.')}"`), '</figure>');
const insideReveal = (markup, section) => new RegExp(`<details class="dg-reveal" data-flow-reveal data-section="${section.replace(/[.]/g, '\\.')}">`).test(markup);

const problems = [];
const expect = (ok, where, message) => { if (!ok) problems.push(`${where}: ${message}`); };

const checks = {
  'catalog-courses'() {
    const p = page('catalog.html');
    const grid = between(p, /<div class="wb-proj-cards lx-course-cards">/, '</section>') ?? '';
    const cards = all(grid, /<a class="wb-proj-card[^"]*" href="([^"]+)">([\s\S]*?)<\/a>/g);
    expect(cards.length === 6, 'catalog', `expected 6 course cards, found ${cards.length}`);
    expect(cards[0]?.[1] === 'course-spring-bootcamp.html', 'catalog', 'the first card is not Spring Bootcamp');
    for (const c of candidates) {
      const card = cards.find(([, href]) => href === `course-${c.id}.html`);
      expect(card, 'catalog', `no card for ${c.id}`);
      if (!card) continue;
      const n = c.modules.reduce((k, m) => k + m.lessons.length, 0);
      expect(card[2].includes('data-maturity="brief"'), 'catalog', `${c.id} card has no Brief label`);
      expect(textOf(card[2]).includes(`${n} lesson briefs`), 'catalog', `${c.id} card does not say ${n} lesson briefs`);
    }
  },
  'catalog-no-false-readiness'() {
    const p = page('catalog.html');
    for (const c of candidates) {
      const card = p.match(new RegExp(`<a class="wb-proj-card[^"]*" href="course-${c.id}\\.html">([\\s\\S]*?)</a>`))?.[1] ?? '';
      const n = labsOf(c).length;
      const words = n === 0 ? 'no worked lab yet' : n === 1 ? '1 worked lab' : `${n} worked labs`;
      expect(textOf(card).includes(words), 'catalog', `${c.id} card should say "${words}"`);
      expect(!/interactive/i.test(textOf(card)), 'catalog', `${c.id} card claims an interactive lesson`);
    }
  },
  'catalog-planned'() {
    const p = page('catalog.html');
    for (const { title } of overlay.planned) expect(new RegExp(`<span>${escapeHtml(title)}</span><span class="wb-badge-soon">`).test(p), 'catalog', `${title} is not planned with Soon`);
    for (const { title } of overlay.superseded) expect(!p.includes(escapeHtml(title)), 'catalog', `${title} still appears`);
  },
  'nav-courses-in-catalog'() {
    const children = ['path.html', 'course-spring-bootcamp.html', ...candidates.map((c) => `course-${c.id}.html`)];
    const practice = ['incident-clinic.html', 'modernization-lab.html', 'capstone-review.html'];
    for (const [f, p] of pages) {
      if (f === 'outside.html') continue;
      const nav = between(p, /<nav class="wb-ls-side"/, '</nav>');
      expect(nav, f, 'no studio rows');
      if (!nav) continue;
      const group = between(nav, /<div class="lx-side-group" role="group"/, '</div>') ?? '';
      expect(JSON.stringify(all(group, /<a\b[^>]*\bhref="([^"]+)"/g).map((m) => m[1])) === JSON.stringify(children), f, 'the catalog group does not hold the path and the six courses in order');
      const after = nav.slice(nav.indexOf(group) + group.length);
      expect(JSON.stringify(all(after, /<a\b[^>]*\bhref="([^"]+)"/g).map((m) => m[1])) === JSON.stringify(practice), f, 'practice entries are not after the catalog group');
      const current = all(nav, /aria-current="(page|location)"/g).length;
      expect(studioPages.includes(f) ? current === 1 : current === 0, f, `${current} current studio entries`);
    }
  },
  'palette-reaches-everything'() {
    const need = ['catalog.html', 'path.html', 'course-spring-bootcamp.html', ...candidates.map((c) => `course-${c.id}.html`), 'incident-clinic.html', 'modernization-lab.html', 'capstone-review.html', '../../learning-studio/lesson.html', ...view.labs.map((l) => `lab-${l.id}.html`), 'case-study.html'];
    for (const [f, p] of pages) {
      const group = between(p, /<div class="wb-pal-grp" role="group" aria-label="Learning Studio">/, '</div>') ?? '';
      const hrefs = new Set(all(group, /<a\b[^>]*\bhref="([^"]+)"/g).map((m) => m[1]));
      for (const h of need) expect(hrefs.has(h), f, `palette lacks ${h}`);
    }
  },
  'path-crosswalk'() {
    const p = page('path.html');
    for (let i = 1; i <= 7; i++) {
      const pe = `PE-0${i}`;
      const block = between(p, new RegExp(`<details class="wb-ls-details" id="competency-${pe}"`), '</details>') ?? '';
      expect(block, 'path', `no ${pe}`);
      const items = all(block, /<li>/g).length;
      expect(items >= 1, 'path', `${pe} lists nowhere to practice`);
      for (const [, course, module] of all(block, /href="course-([a-z-]+)\.html#module-([A-Z]0\d)"/g)) {
        const m = candidates.find((c) => c.id === course)?.modules.find((x) => x.id === module);
        expect(m?.competencies.includes(pe), 'path', `${pe} links ${module}, which does not declare it`);
      }
      for (const c of candidates) for (const m of c.modules.filter((x) => x.competencies.includes(pe))) {
        expect(block.includes(`href="course-${c.id}.html#module-${m.id}"`), 'path', `${pe} misses ${m.id}`);
      }
    }
    expect(!/PE-0[89]|PE-[1-9]\d/.test(p), 'path', 'a competency outside PE-01 to PE-07 appears');
  },
  'course-briefs'() {
    for (const c of candidates) {
      const p = page(`course-${c.id}.html`);
      for (const m of c.modules) {
        expect(p.includes(`id="module-${m.id}"`), c.id, `no module ${m.id}`);
        for (const l of m.lessons) {
          const a = between(p, new RegExp(`<article class="wb-ls-lesson-row lx-brief" id="brief-${l.id.replace('.', '-')}"`), '</article>');
          expect(a, c.id, `no brief ${l.id}`);
          if (!a) continue;
          for (const field of ['title', 'learnerQuestion', 'investigation', 'failureCounterexample', 'evidenceObligation']) expect(has(a, l[field]), c.id, `${l.id} does not show its ${field}`);
          expect(a.includes('data-maturity="brief"'), c.id, `${l.id} has no Brief label`);
          const hrefs = all(a, /<a\b[^>]*\bhref="([^"]+)"/g).map((x) => x[1]);
          expect(hrefs.every((h) => /^lab-[a-z0-9-]+\.html$/.test(h)), c.id, `${l.id} links something other than a worked lab: ${hrefs.join(', ')}`);
        }
      }
    }
  },
  'course-labs'() {
    for (const c of candidates) {
      const p = page(`course-${c.id}.html`);
      const o = overlay.courses[c.id];
      const box = between(p, /<section class="wb-ls-panel wb-ls-context lx-labs"/, '</section>') ?? '';
      const hrefs = all(box, /<a class="wb-proj-card[^"]*" href="([^"]+)"/g).map((m) => m[1]);
      expect(JSON.stringify(hrefs) === JSON.stringify([...o.labs, ...o.sharedLabs].map((l) => `lab-${l}.html`)), c.id, `lab cards ${hrefs.join(', ')}`);
      for (const l of o.sharedLabs) {
        const owner = candidates.find((x) => x.id === labData.get(l).course);
        expect(has(box, `From ${owner.title}`), c.id, `shared lab ${l} does not name its course`);
      }
      if (!hrefs.length) expect(box.includes('data-empty="labs"'), c.id, 'no labs and no empty state');
    }
    expect(page('course-cross-language-engineering.html').includes('data-empty="labs"'), 'cross-language', 'no empty state');
  },
  'course-references-in-studio'() {
    for (const c of candidates) {
      const p = page(`course-${c.id}.html`);
      for (const m of c.modules) {
        const block = between(p, new RegExp(`<details class="wb-ls-details" id="module-${m.id}"`), '</details>') ?? '';
        for (const r of m.officialReferences) expect(new RegExp(`href="reference-${r}\\.html(?:\\?from=course-${c.id}\\.html)?"`).test(block), c.id, `${m.id} does not open ${r} in the reader`);
        expect(!/href="https?:/.test(block), c.id, `${m.id} links out of the studio`);
      }
    }
  },
  'lab-tabs'() {
    for (const lab of view.labs) {
      const course = candidates.find((c) => c.id === lab.course);
      for (const t of [...lab.tabs, { tab: 'predict', file: lab.assessment.file }]) {
        const p = page(t.file);
        const bar = between(p, /<nav class="wbm-tabs wb-ls-tabs"/, '</nav>') ?? '';
        const tabs = all(bar, /<a class="wbm-tab" href="([^"]+)"([^>]*)>/g);
        expect(tabs.length === 5, t.file, `${tabs.length} tabs`);
        const current = tabs.filter((m) => m[2].includes('aria-current="page"'));
        expect(current.length === 1 && current[0][1] === tabFile(lab, t.tab), t.file, 'the open tab is not the one current tab');
        const top = between(p, /<div class="wb-tb-left">/, '</div>') ?? '';
        const crumbs = all(top, /<a class="wb-crumb[^"]*" href="([^"]+)"/g).map((m) => m[1]);
        expect(JSON.stringify(crumbs) === JSON.stringify(['projects.html', 'project.html', 'catalog.html', `course-${course.id}.html`]), t.file, `breadcrumb ${crumbs.join(' / ')}`);
        expect(top.includes(`<span>${escapeHtml(overlay.courses[course.id].navTitle)}</span>`), t.file, 'the course crumb is not the course’s sidebar name');
        expect(top.includes(`<span>${escapeHtml(X.lab.crumb.replace('{nn}', lab.number))}</span>`), t.file, 'the breadcrumb does not end at the lab');
        expect((between(p, /<title>/, '</title>') ?? '').includes(escapeHtml(lab.title)), t.file, 'the page title does not name the lab');
      }
    }
  },
  'lab-evidence-labels'() {
    for (const lab of view.labs) for (const f of labFiles(lab)) {
      for (const [fig, kind] of all(page(f), /<figure class="wb-ls-evidence lx-figure" data-evidence="([a-z-]+)"[\s\S]*?<\/figure>/g).map((m) => [m[0], m[1]])) {
        const caption = between(fig, /<figcaption/, '</figcaption>') ?? '';
        const tags = all(caption, /class="wb-tag[^"]*lx-evidence" data-evidence="([a-z-]+)"/g).map((m) => m[1]);
        expect(KINDS.includes(kind) && tags.length === 1 && tags[0] === kind, f, `a ${kind} figure carries ${tags.length} labels (${tags.join(', ')})`);
        const links = all(caption, /<a [^>]*href="([^"]+)"/g).map((m) => m[1]);
        if (kind === 'repository-source') {
          expect(links.length === 1 && /^\.\.\/\.\.\/learning-studio\/source\/[A-Za-z]+\.java\.html#L\d+$/.test(links[0]), f, `repository figure links ${links.join(', ')}`);
          expect(caption.includes(`>${springRevision.slice(0, 7)}</code>`), f, 'repository figure lacks the revision');
        }
        if (kind === 'teaching-example' || kind === 'proposed-implementation') expect(links.length === 0, f, `${kind} figure links ${links.join(', ')}`);
      }
    }
  },
  'lab-pinned-bytes'() {
    for (const lab of view.labs) {
      const p = page(tabFile(lab, 'explore'));
      for (const pin of lab.pinned) {
        expect(springFile(pin.path).digest === pin.digest, lab.id, `${pin.path} digest changed`);
        const fig = between(p, new RegExp(`<figure class="wb-ls-evidence lx-figure" data-evidence="repository-source" data-code="${pin.id}">`), '</figure>');
        const allFiles = labFiles(lab).map(page).join('\n');
        const anywhere = fig ?? between(allFiles, new RegExp(`<figure class="wb-ls-evidence lx-figure" data-evidence="repository-source" data-code="${pin.id}">`), '</figure>');
        expect(anywhere, lab.id, `excerpt ${pin.id} is not drawn`);
        if (!anywhere) continue;
        const lines = all(anywhere, /<span class="wb-ls-line"><span class="wb-ls-num" aria-hidden="true">(\d+)<\/span><span class="wb-ls-text[^"]*">([\s\S]*?)<\/span><\/span>(?=<span class="wb-ls-line"|<\/code>)/g);
        const want = springFile(pin.path).lines.slice(pin.first - 1, pin.last);
        expect(lines.length === want.length, lab.id, `${pin.id} draws ${lines.length} lines, the range has ${want.length}`);
        lines.forEach(([, n, body], i) => {
          expect(Number(n) === pin.first + i, lab.id, `${pin.id} line ${n} should be ${pin.first + i}`);
          expect(decode(body.replace(/<[^>]+>/g, '')) === want[i], lab.id, `${pin.id} line ${n} differs from the file`);
        });
      }
    }
  },
  'lab-terms'() {
    for (const lab of view.labs) {
      const d = labData.get(lab.id);
      const pagesOfLab = labFiles(lab).map(page);
      for (const t of d.explore.terms) {
        expect(pagesOfLab.some((p) => new RegExp(`<a class="wb-ls-term" href="#wb-ls-term-${t.id}" data-wb-ls-term="${t.id}"`).test(p)), lab.id, `term ${t.label} is never linked in code`);
        const card = between(page(tabFile(lab, 'explore')), new RegExp(`<article class="wb-ls-card lx-term" id="wb-ls-term-${t.id}"`), '</article>') ?? '';
        expect([X.lab.termMeaning, X.lab.termWhy, X.lab.termLimit, X.lab.termProof].every((k) => card.includes(`<dt>${escapeHtml(k)}</dt>`)), lab.id, `term ${t.label} card lacks a part`);
      }
    }
  },
  'lab-predict-get'() {
    for (const lab of view.labs) for (const f of [tabFile(lab, 'predict'), lab.assessment.file]) {
      const form = between(page(f), /<form class="wb-ls-panel wb-ls-exercise" method="get"/, '</form>');
      expect(form, f, 'no GET form');
      if (!form) continue;
      expect(form.includes('<input type="hidden" name="tab" value="predict">'), f, 'the form does not carry its tab');
      const blocks = all(form, /<div class="wb-ls-feedback" data-lx-answer="(\d)" hidden>([\s\S]*?)(?=<div class="wb-ls-feedback"|<p class="wb-field-hint" data-lx-before|<details class="wb-ls-rationale">|<div data-lx-after)/g);
      expect(blocks.length === lab.answers, f, `${blocks.length} feedback blocks for ${lab.answers} answers`);
      for (const [, i, body] of blocks) {
        expect(textOf(between(body, /<p class="wb-note/, '</p>') ?? '').length > 40, f, `answer ${i} feedback is not substantive`);
        expect(/<p class="lx-rests">[\s\S]*?lx-evidence/.test(body), f, `answer ${i} does not say what it rests on`);
      }
    }
  },
  'lab-assessment-mode'() {
    for (const lab of view.labs) {
      const practice = page(tabFile(lab, 'predict'));
      const assessment = page(lab.assessment.file);
      for (const [p, mode, file] of [[practice, 'practice', tabFile(lab, 'predict')], [assessment, 'assessment', lab.assessment.file]]) {
        const nav = between(p, /<nav class="lx-mode"/, '</nav>') ?? '';
        const links = all(nav, /<a class="lx-mode-opt" href="([^"]+)"([^>]*)>/g);
        expect(links.length === 2 && links.filter((m) => m[2].includes('aria-current="page"')).length === 1, file, 'the mode switch is not two links with one current');
        expect(links.find((m) => m[2].includes('aria-current'))?.[1] === file, file, `${mode} is not the current mode`);
      }
      expect(assessment.includes('<input type="hidden" name="mode" value="assessment">'), lab.id, 'assessment form does not carry its mode');
      expect(/<div data-lx-after hidden><details class="wb-ls-rationale">/.test(assessment), lab.id, 'assessment shows the reasoning before an answer');
      expect(!practice.includes('data-lx-after'), lab.id, 'practice withholds the reasoning');
    }
  },
  'lab-assessment-unaided'() {
    for (const lab of view.labs) {
      const p = page(lab.assessment.file);
      const cards = all(p, /<article class="wb-ls-card/g).length;
      const hidden = all(p, /<div data-lx-after hidden>[\s\S]*?<\/aside><\/div>/g).map((m) => all(m[0], /<article class="wb-ls-card/g).length).reduce((a, b) => a + b, 0);
      expect(cards > 0 && cards === hidden, lab.assessment.file, `${cards - hidden} term cards are open before an answer`);
      expect(all(p, /data-lx-answer="\d" hidden/g).length === lab.answers && all(p, /data-lx-answer="\d"/g).length === lab.answers, lab.assessment.file, 'feedback is drawn before an answer');
    }
  },
  'lab-diagram'() {
    // A lab's placed diagram stands open in Explore, its path figure as the last part of its text version.
    for (const lab of view.labs) {
      const p = placements.get('lab:' + lab.id);
      if (!p?.diagram) continue;
      const f = tabFile(lab, 'explore');
      const fig = figureOf(page(f), p.section);
      expect(fig && !insideReveal(page(f), p.section), f, 'the lab diagram is not drawn open in Explore');
      const d = labData.get(lab.id);
      if (fig && d.explore.path) expect(has(fig, X.diagram.sketch), f, 'the text version lacks the lab’s path figure');
      for (const tab of lab.tabs.filter((t) => t.tab !== 'explore')) expect(!page(tab.file).includes('class="dg-figure"'), tab.file, 'a lab activity other than Explore draws a diagram');
    }
  },
  'all-diagrams'() {
    const theme = JSON.parse(readFileSyncSafe(join(design, 'data/diagram-theme.json')));
    const files = {
      lab: (k) => tabFile(view.labs.find((l) => l.id === k), 'explore'),
      case: () => 'case-study.html',
      module: (k) => `course-${CUR.paths.find((c) => c.modules.some((m) => m.id === k)).id}.html`,
      'spring-module': () => 'course-spring-bootcamp.html',
      practice: (k) => ({ modernize: 'modernization-lab.html', capstone: 'capstone-review.html' })[k] ?? 'incident-clinic.html',
    };
    for (const p of placements.values()) {
      const [kind, key] = p.section.split(/:(.*)/s);
      if (!files[kind]) continue;
      const f = files[kind](key);
      const fig = figureOf(page(f), p.section);
      if (!p.diagram) { expect(!fig, f, `${p.section} is placed with none but draws a diagram`); continue; }
      expect(fig, f, `${p.section} does not draw ${p.diagram}`);
      if (!fig) continue;
      const spec = JSON.parse(readFileSyncSafe(join(design, 'data/diagrams', p.diagram + '.json')));
      const flows = spec.flows ?? [{ id: 'flow', label: spec.title, edges: spec.flow }];
      const offered = p.flows ? p.flows.map((id) => flows.find((x) => x.id === id)) : flows;
      expect(/data-evidence="teaching-example"/.test(fig) && /data-evidence="teaching-example"[^>]*>|class="dg-tag"/.test(fig.slice(fig.indexOf('<figcaption'))), f, `${p.section} is not labeled a teaching example`);
      const svg = between(fig, /<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/, '</svg>') ?? '';
      const ids = /aria-labelledby="([^"]+) ([^"]+)"/.exec(svg);
      expect(/role="img"/.test(svg) && ids && svg.includes(`<title id="${ids[1]}">`) && svg.includes(`<desc id="${ids[2]}">`), f, `${p.section}: the diagram has no accessible name and description`);
      expect(svg.includes('@media (prefers-reduced-motion:reduce){.dg-motion{display:none}}'), f, `${p.section}: reduced motion does not stop the animation`);
      expect(/<input type="checkbox" class="dg-stop-input" data-dg-motion>/.test(fig), f, `${p.section}: no control stops the animation`);
      const dots = flows.reduce((n, x) => n + x.edges.length, 0) * (theme.motion.dot.trail + 1);
      expect(all(svg, /<animateMotion /g).length === dots, f, `${p.section}: not every edge of every flow carries its dot`);
      const picks = all(fig, /<input type="radio" class="dg-pick-input" name="[^"]+" value="(\d+)"/g).map((m) => Number(m[1]));
      expect(flows.length > 1 ? picks.length === offered.length && offered.every((x) => picks.includes(flows.indexOf(x) + 1)) : picks.length === 0, f, `${p.section}: the picker does not offer exactly the placed flows`);
      const text = between(fig, /<details class="dg-text">/, '</details>') ?? '';
      const name = (id) => spec.nodes.find((n) => n.id === id).label;
      for (const x of offered) for (const e of x.edges) { const edge = spec.edges.find((y) => y.id === e); expect(has(text, X.diagram.step.replace('{from}', name(edge.from)).replace('{to}', name(edge.to))), f, `${p.section}: the text version lacks ${x.id} / ${e}`); }
      expect(Boolean(p.open) === !insideReveal(page(f), p.section), f, `${p.section} is ${p.open ? 'not drawn open' : 'not in a closed Reveal flow'}`);
      expect(page(f).includes(`href="${theme.font.stylesheet.replaceAll('&', '&amp;')}"`), f, 'the page does not load the diagrams’ font');
    }
    // No code reveal holds a diagram, and nothing of the old per-step flows remains.
    for (const [f, markup] of pages) {
      for (const [reveal] of all(markup, /<details class="wb-ls-rationale wb-ls-reveal">[\s\S]*?<\/details>/g)) expect(!reveal.includes('class="dg-figure"'), f, 'a code reveal holds a diagram');
      expect(!/wb-flow-|data-flow-pair/.test(markup), f, 'a per-step flow from the earlier design remains');
    }
  },
  'lab-compare-lanes'() {
    for (const lab of view.labs) {
      const f = tabFile(lab, 'compare');
      const steps = all(page(f), /<li class="wb-ls-step[^"]*" id="wb-ls-step-(\d+)">([\s\S]*?)<\/li>\s*(?=<li class="wb-ls-step|<\/ol>\s*<p class="wb-note)/g);
      expect(steps.length >= 2, f, 'fewer than two rows');
      for (const [, n, body] of steps) {
        expect(all(body, /<div class="wb-ls-track">/g).length === 2, f, `row ${n} lacks a lane`);
        expect(body.includes(`href="#wb-ls-step-${n}"`), f, `row ${n} cannot be selected`);
      }
      expect(all(page(f), /wb-ls-step-diverges/g).length <= 1, f, 'more than one row marked');
    }
  },
  'lab-drills-unanswered'() {
    for (const lab of view.labs) {
      const d = labData.get(lab.id).compare.drills;
      if (!d) continue;
      const p = page(tabFile(lab, 'compare'));
      const boxes = all(p, /<textarea id="lx-drill-\d+-\d+" rows="2" placeholder="[^"]*"><\/textarea>/g).length;
      expect(boxes === d.items.length * d.prompts.length, lab.id, `${boxes} empty drill boxes for ${d.items.length} drills × ${d.prompts.length} decisions`);
    }
  },
  'lab-explain-draft'() {
    for (const lab of view.labs) for (const tab of ['explain', 'compare']) {
      const f = tabFile(lab, tab);
      const p = page(f);
      if (tab === 'explain') expect(p.includes('<textarea id="wb-ls-recall"'), f, 'no draft box');
      for (const [body] of all(p, /<details class="wb-ls-rationale wb-ls-reveal">[\s\S]*?<\/details>/g)) {
        for (const [a, href] of all(body, /<a [^>]*href="([^"]+)"[^>]*>/g).map((m) => [m[0], m[1]])) {
          expect(href.startsWith('#') || (a.includes('target="_blank"') && /visually-hidden">[^<]*new tab/.test(body)), f, `a reveal link leaves the page: ${href}`);
        }
      }
    }
  },
  'lab-check-honest'() {
    for (const lab of view.labs) {
      const f = tabFile(lab, 'check');
      const p = page(f);
      const d = labData.get(lab.id).check;
      const retain = between(p, /<ul class="lx-retain">/, '</ul>') ?? '';
      const items = all(retain, /<li>([\s\S]*?)<\/li>/g).map((m) => m[1]);
      expect(items.length === d.retain.length, f, 'evidence to keep is incomplete');
      items.forEach((body, i) => {
        const kind = d.retain[i].kind;
        expect(body.includes(`data-evidence="${kind}"`), f, `evidence ${i + 1} is not labeled ${kind}`);
        expect(['local-fixture-result', 'cloud-integration-result'].includes(kind) === body.includes('lx-norun'), f, `evidence ${i + 1} run state is wrong`);
      });
      const states = Object.fromEntries(all(p, /data-maturity-level="([a-z]+)" data-state="([a-z]+)"/g).map((m) => [m[1], m[2]]));
      expect(JSON.stringify(states) === JSON.stringify({ outline: 'reached', brief: 'reached', authored: 'here', local: 'not', cloud: 'not', reviewed: 'not' }), f, `ladder ${JSON.stringify(states)}`);
      for (const k of [X.lab.deliverables, X.lab.retain, X.lab.notProven, X.lab.impact]) expect(p.includes(`<h2>${escapeHtml(k)}</h2>`), f, `no section ${k}`);
    }
  },
  'reference-reader'() {
    for (const [id, row] of indexed) {
      const f = `reference-${id}.html`;
      const p = page(f);
      const r = refData.references[id];
      expect(has(p, r.publisher), f, 'no publisher');
      expect(p.includes(`href="${escapeHtml(row.url)}" rel="noopener noreferrer"`), f, 'no outbound address');
      expect(has(p, refData.checked), f, 'no checked date');
      expect(has(p, row.can) && has(p, row.cannot), f, 'no limits');
      if (r.excerpt) expect(/<blockquote class="lx-quote"/.test(p) && r.excerpt.quote.every((q) => has(p, q)), f, 'excerpt not drawn exactly');
      else expect(p.includes('data-empty="excerpt"'), f, 'no excerpt and no empty state');
      for (const c of candidates) for (const m of c.modules.filter((x) => x.officialReferences.includes(id))) expect(p.includes(`href="course-${c.id}.html#module-${m.id}"`), f, `does not list ${m.id}`);
    }
  },
  'case-study-page'() {
    const p = page('case-study.html');
    expect(has(p, caseData.note), 'case', 'no synthetic note');
    for (const person of caseData.people) expect(has(p, person.role), 'case', `no ${person.role}`);
    for (const v of caseData.invariants) {
      const block = between(p, new RegExp(`<details class="wb-ls-details" id="invariant-${v.id}"`), '</details>') ?? '';
      expect(block && v.briefs.every((b) => block.includes(`#brief-${b.replace('.', '-')}"`)), 'case', `invariant ${v.id} incomplete`);
    }
    expect(caseData.providers.every((x) => has(p, x.name)), 'case', 'a provider is missing');
    const scenarios = all(p, /<details class="wb-ls-details" id="scenario-[a-z-]+" name="scenario"/g);
    expect(scenarios.length === 6, 'case', 'not six linkable scenarios');
    expect(has(p, X.case.scenariosNote), 'case', 'scenarios not labeled');
    const legend = between(p, /<dl class="wb-ls-pairs lx-legend">/, '</dl>') ?? '';
    expect(KINDS.every((k) => legend.includes(`data-evidence="${k}"`)), 'case', 'legend lacks a kind');
  },
  'all-get-only'() {
    for (const [f, p] of pages) {
      expect(!/<form[^>]*method="post"/i.test(p), f, 'a form posts');
      for (const [, action] of all(p, /<form[^>]*action="([^"]*)"/g)) expect(!action.startsWith('outside.html') && !/^https?:/.test(action), f, `a form submits to ${action}`);
    }
  },
  'all-links-resolve'() {
    for (const [f, p] of pages) {
      for (const [tag, href] of all(p, /<a\b[^>]*\bhref="([^"]*)"[^>]*>/g).map((m) => [m[0], decode(m[1])])) {
        if (href.startsWith('#')) continue;
        if (/^https?:/.test(href)) { expect(/rel="noopener noreferrer"/.test(tag) || /^https:\/\/(?:www\.)?sidefx\.io/.test(href), f, `outbound link without rel: ${href}`); continue; }
        if (/^(?:mailto|tel):/.test(href)) continue;
        const target = resolve(screens, href.split('#')[0].split('?')[0]);
        expect(existsSync(target), f, `broken link ${href}`);
      }
    }
  },
  'all-workbench-pieces'() {
    for (const [f, p] of pages) {
      for (const sheet of ['site.css', 'workbench.css', 'workbench-machinery.css', 'workbench-learning.css']) {
        if (f === 'projects.html' || f === 'project.html') { if (sheet === 'workbench-learning.css' || sheet === 'workbench-machinery.css') continue; }
        expect(p.includes(`href="../../../public/css/${sheet}"`), f, `does not load ${sheet}`);
      }
      expect(all(p, /<h1[ >]/g).length === 1, f, 'not one h1');
      expect(!/\sstyle="/.test(p), f, 'inline style');
      if (!['projects.html', 'project.html'].includes(f)) expect(/<div class="wb-page-head"><div><p class="wb-kicker">[\s\S]*?<\/p><h1>/.test(p), f, 'no Workbench page head');
    }
  },
  'all-no-frozen-panels'() {
    const { panels } = JSON.parse(readFileSyncSafe(join(design, 'data/panels.json'), 'utf8'));
    const css = ['scripts/expansion.css', '../../public/css/workbench.css'].map((f) => readFileSyncSafe(join(design, f), 'utf8')).join('\n');
    for (const [f, p] of pages) expect(p.includes('<script type="module" src="panels.js"></script></body>'), f, 'does not load its resizable panels');
    for (const panel of panels) {
      const classes = panel.selector.split(/[\s>]+/).at(-1).split('.').filter(Boolean);
      expect([...pages.values()].some((p) => all(p, /class="([^"]*)"/g).some(([, c]) => classes.every((k) => c.split(' ').includes(k)))), panel.id, 'no page draws the panel');
      expect(css.includes(`var(${panel.variable}`), panel.id, `no stylesheet sizes it from ${panel.variable}`);
    }
  },
  'all-no-secrets'() {
    const patterns = [/Bearer\s+[A-Za-z0-9._~+/-]{20,}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /\bpassword\s*[:=]\s*["']?[^\s"'<]{6,}/i, /\bAKIA[0-9A-Z]{16}\b/, /\bAIza[0-9A-Za-z_-]{35}\b/, /\bya29\.[0-9A-Za-z_-]{20,}/, /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\./];
    for (const [f, p] of pages) for (const re of patterns) expect(!re.test(p), f, `looks like a secret: ${re}`);
  },
  'all-no-claimed-runs'() {
    const claims = /\b(?:pass(?:ed|ing)?|succeeded|success(?:ful)?|deployed|verified|certified|qualified)\b/i;
    for (const [f, p] of pages) {
      for (const [, label] of all(p, /<span class="(?:wb-tag|wb-pill|wb-badge)[^"]*"[^>]*>([\s\S]*?)<\/span>/g)) expect(!claims.test(textOf(label)), f, `a label claims a result: ${textOf(label)}`);
    }
    for (const lab of view.labs) {
      const status = between(page(tabFile(lab, 'explore')), /<div class="lx-lab-status">/, '</div>') ?? '';
      expect(/\b(?:not|nothing|no|never|isn’t|hasn’t|haven’t)\b/i.test(textOf(status)), lab.id, `status does not say what hasn't happened: ${textOf(status)}`);
    }
  },
};

for (const fact of facts.facts) {
  if (!checks[fact.id]) { problems.push(`screen-facts.json: no check for fact ${fact.id}`); continue; }
  try { checks[fact.id](); } catch (error) { problems.push(`${fact.id}: ${error.message}`); }
}
for (const id of Object.keys(checks)) if (!facts.facts.some((x) => x.id === id)) problems.push(`verify.mjs: check ${id} has no fact in screen-facts.json`);

if (problems.length) {
  console.error(problems.join('\n'));
  console.error(`\n${problems.length} problems across ${facts.facts.length} facts`);
  process.exitCode = 1;
} else {
  console.log(`ok: ${facts.facts.length} facts on ${pages.size} pages`);
}
