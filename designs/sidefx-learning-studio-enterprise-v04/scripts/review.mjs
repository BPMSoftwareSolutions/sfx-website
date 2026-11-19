// Writes the design review page (../index.html) from what the build produced: view.json, screen-facts.json,
// preview/observed.json, preview/cost.json, the screenshots in preview/, and the design's data. Run after render,
// verify and observe:
//
//   node designs/sidefx-learning-studio-enterprise-v04/scripts/review.mjs
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { html, raw } from '../../../src/lib/html.js';
import { learningCatalog } from '../../../src/content/workbench.js';
import { curriculum, design, officialSources, springRevision, website } from './validate-data.mjs';

const json = async (file) => JSON.parse(await readFile(join(design, file), 'utf8'));
const optional = async (file) => (existsSync(join(design, file)) ? json(file) : null);
const view = await json('view.json');
const facts = await json('screen-facts.json');
const observed = await optional('preview/observed.json');
const cost = await optional('preview/cost.json');
const copy = await json('data/copy.json');
const overlay = await json('data/courses.json');
const refs = await json('data/references.json');
const manifest = await json('MANIFEST.json');
const CUR = await curriculum();
const indexed = await officialSources();
/** @type {any} */ const K = learningCatalog;
/** The interactive-lesson course (Spring Bootcamp), the first of the catalog's courses. */
const SPRING_COURSE = K.courses.find((c) => c.maturity === 'interactive-lesson');
const labs = new Map();
for (const l of view.labs) labs.set(l.id, await json(`data/labs/${l.id}.json`));
const websiteRevision = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: website, encoding: 'utf8' }).trim();
const verified = (() => {
  try { execFileSync(process.execPath, [join(design, 'scripts/verify.mjs')], { encoding: 'utf8', stdio: 'pipe' }); return true; } catch { return false; }
})();

const kb = (n) => (n >= 1024 ? `${(n / 1024).toFixed(1)} KB` : `${n} B`);
const shot2 = (name, caption) => (existsSync(join(design, 'preview/diagrams', name + '.png')) ? html`<div class="shots"><figure><img src="preview/diagrams/${name}.png" alt="${caption}" loading="lazy"><figcaption>${caption}</figcaption></figure></div>` : '');
const frames = [600, 1500, 2600, 3600, 5200, 6000].filter((t) => existsSync(join(design, 'preview/diagrams', `frame-${t}.png`)));
const placed = existsSync(join(design, 'data/diagram-placements.json')) ? (() => {
  const P = JSON.parse(readFileSync(join(design, 'data/diagram-placements.json'), 'utf8')).sections;
  const ids = new Set(P.filter((p) => p.diagram).map((p) => p.diagram));
  const flows = [...ids].reduce((n, id) => n + (JSON.parse(readFileSync(join(design, 'data/diagrams', id + '.json'), 'utf8')).flows?.length ?? 1), 0);
  return { diagrams: ids.size, served: P.filter((p) => p.diagram).length, none: P.filter((p) => p.none).length, flows };
})() : null;
const fid = existsSync(join(design, 'preview/diagrams/fidelity.json')) ? (() => { const f = JSON.parse(readFileSync(join(design, 'preview/diagrams/fidelity.json'), 'utf8')); return `${f.mean} px on average (worst ${f.worst} px)`; })() : null;
const shot = (name, device = 'desktop') => (existsSync(join(design, 'preview', `${name}-${device}.png`)) ? `preview/${name}-${device}.png` : null);
const S = (file) => `screens/${file}`;
const lab = (n) => view.labs[n];
const tab = (l, t) => l.tabs.find((x) => x.tab === t).file;
const courseOf = (id) => CUR.paths.find((c) => c.id === id);
const briefCount = (c) => c.modules.reduce((n, m) => n + m.lessons.length, 0);
const totalBriefs = CUR.paths.reduce((n, c) => n + briefCount(c), 0);
const springLessons = SPRING_COURSE.modules.reduce((n, m) => n + m.lessons.length, 0);
const pe = Array.from({ length: 7 }, (_, i) => `PE-0${i + 1}`);

const figure = (name, caption, link, phone = false) => {
  const desktop = shot(name);
  const mobile = phone ? shot(name, 'phone') : null;
  if (!desktop) return html`<p class="muted">${caption} · <a href="${link}">open the screen</a></p>`;
  return html`<div class="${mobile ? 'shots pair' : 'shots'}">
    <figure><a href="${link}"><img src="${desktop}" alt="${caption}, at 1440 pixels" loading="lazy" width="1440" height="1000"></a><figcaption>${caption} · <a href="${link}">open the screen</a></figcaption></figure>
    ${mobile ? html`<figure class="phone"><a href="${link}"><img src="${mobile}" alt="${caption}, on a phone at 390 pixels" loading="lazy" width="390" height="844"></a><figcaption>On a phone</figcaption></figure>` : ''}
  </div>`;
};
const tag = (kind) => {
  const e = copy.evidence[kind];
  return html`<span class="tag tag-${e.tone}">${e.label}</span>`;
};

const gates = [
  ['A01', 'Every new course maps to PE-01…PE-07 and the five stages', 'path-crosswalk'],
  ['A02', 'Stable unique ids; Spring referenced, not recopied', 'catalog-courses, course-briefs, nav-courses-in-catalog'],
  ['A03', 'Each lesson has an outcome and a discriminating prediction', 'course-briefs, lab-drills-unanswered'],
  ['A04', 'Each lesson says what proves the claim and what stays unproven', 'catalog-no-false-readiness, course-labs, lab-check-honest, all-no-claimed-runs'],
  ['A05', 'Repository code, standards, examples, fixtures and live effects labeled apart', 'lab-evidence-labels, lab-pinned-bytes'],
  ['A06', 'Instruction reads naturally aloud', 'editorial review of the data (not a crawl fact)'],
  ['A07', 'Each lab names who owns meaning, mechanics and observation', 'case-study-page; each lab’s Compare and Check'],
  ['A08', 'Each module names what product teams gain', 'course-briefs'],
  ['B01', 'Sources and standards open inside the Studio', 'course-references-in-studio, reference-reader, lab-terms'],
  ['B02', 'A comparison step shows the matching code in each lane', 'lab-compare-lanes'],
  ['B03', 'Opening code, terms or a standard never loses an Explain draft', 'lab-explain-draft'],
  ['B04', 'Every wrong answer explains why, on evidence', 'lab-predict-get'],
  ['B05', 'Keyboard, screen reader, phone', 'lab-terms, observed widths 320–1440'],
  ['B06', 'Practice reveals freely; assessment keeps the answer unaided', 'lab-assessment-mode'],
  ['B07', 'No code fabrication', 'lab-evidence-labels, reference-reader'],
  ['B08', 'Pinned bytes never retarget to main', 'lab-pinned-bytes; the build holds on a changed handoff file'],
  ['C01', 'Reading a page deploys and invokes nothing', 'all-get-only'],
  ['C02', 'Live cloud labs need explicit authorization', 'lab-check-honest (No run recorded), no run control anywhere'],
  ['C03', 'No credentials in any page', 'all-no-secrets'],
  ['C04', 'No invented SFX API', 'all-get-only; routes are presentation routes'],
  ['C05', 'Cross-language compares obligations, not syntax', 'case-study-page (portability)'],
  ['C06', 'Fixture and emulator results never stand in for cloud evidence', 'lab-evidence-labels, lab-check-honest'],
  ['C07', 'Design, checks once, owner’s local proof, then one push', 'this review; nothing is pushed'],
];

const changes = [
  ['Sidebar and palette', 'Catalog, path, Spring Bootcamp, three practice entries', 'The path and all six courses sit inside the catalog; the palette also reaches every worked lab and the case study'],
  ['Catalog', 'One course, three planned paths', 'Six courses with honest labels (Spring is interactive; the five new ones are lesson briefs with worked labs), the shared case study, two planned paths'],
  ['Course page', 'Spring Bootcamp only', 'One course page for any course of briefs: modules, mechanisms, competencies, what product teams gain, references in the Studio, and every brief with its question, investigation, counterexample and evidence'],
  ['Lesson', 'Lesson 04.2, Spring source only', 'The same five activities for worked labs, with every figure labeled by evidence kind, term cards that say where a guarantee stops, practice and assessment modes, failure drills, and a maturity ladder'],
  ['Reference reader', 'Outbound links only', 'Each published reference opens in the Studio: publisher, address, date checked, what it can and can’t support, an exact excerpt or a no-excerpt state, and where the courses use it'],
  ['Case study', 'None', 'Retail Settlement & Reconciliation: people, eight invariants with the briefs that test them, the target-neutral path, candidate providers, scenarios'],
  ['Principal path', 'Stages, competencies, demonstrations', 'Each competency also lists where the courses practice it'],
];

const handoff = [
  ['contracts/content/workbench-learning-catalog.schema.json', 'course becomes courses[], each with a maturity; a course may own worked labs and list others by reference; references and the case study are declared once'],
  ['src/content/workbench-learning-catalog.json', 'the five courses’ briefs (from specs/curriculum.json), the five labs (from data/labs), the case study and the reference entries, as declared content'],
  ['src/content/workbench-learning.json', 'the new chrome words in data/copy.json (evidence labels, maturity, modes, reader)'],
  ['src/views/workbench/learning-nav.js', 'courses inside the catalog row; palette entries for courses, labs and the case study'],
  ['src/views/workbench/learning.js', 'catalog over courses[]; one course page for briefs; the lesson page drawing any lab; the reference and case pages'],
  ['src/lib/workbench-paths.js', 'learningReference and learningCaseStudy routes; lesson routes already take a lab id'],
  ['src/policy/learning-source.json', 'xml, sql, hcl and gherkin profiles (drafted in data/source-languages.json)'],
  ['contracts/workbench/learning-view.schema.json, contracts/observed/learning-studio.schema.json', 'the view data and crawl facts pinned here (contracts/, screen-facts.json)'],
  ['src/lib/ (a pure diagram renderer) and src/policy/ (its theme)', 'scripts/diagram.mjs and data/diagram-theme.json as they are: content from declared diagrams, every visual value from the theme, text laid out from recorded font metrics'],
  ['public/fonts/', 'Inter, self-hosted: the Workbench’s font stack already names it, and the infographics draw with it'],
  ['the course source reader', 'Back returns to the lab tab a pinned excerpt was opened from (?from=), as it already does for lesson 04.2'],
];

const crosswalk = html`<table><thead><tr><th>Course</th>${pe.map((p) => html`<th>${p}</th>`)}</tr></thead><tbody>
  <tr><td>${SPRING_COURSE.title}</td>${pe.map((p) => { const ids = SPRING_COURSE.modules.filter((m) => m.lessons.some((l) => l.competencies.includes(p))).map((m) => m.id); return html`<td>${ids.length ? ids.join(' ') : '—'}</td>`; })}</tr>
  ${CUR.paths.map((c) => html`<tr><td>${c.title}</td>${pe.map((p) => { const ids = c.modules.filter((m) => m.competencies.includes(p)).map((m) => m.id); return html`<td>${ids.length ? ids.join(' ') : '—'}</td>`; })}</tr>`)}
</tbody></table>`;

const totalPages = view.files.length;
const pageBytes = cost ? Object.values(cost.pages) : [];
const o = observed?.summary;

const doc = html`<!DOCTYPE html>
<!--
  Design review: Learning Studio, enterprise curriculum expansion (v0.4 candidate, 2026-11-18). Generated by
  scripts/review.mjs. Every screen it links is the Workbench's own shell and stylesheets (public/css), rendered by
  scripts/render.mjs from this package's data. A design never ships.
-->
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Enterprise Curriculum Review</title>
<meta name="description" content="Design review: five new courses in the Learning Studio, drawn in the Workbench's own shell, and the contracts that hold an implementation to them.">
<meta name="robots" content="noindex, nofollow">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600&display=swap">
<style>
:root {
  --bg: #f4f4f8; --surface: #ffffff; --fg: #17181e; --muted: #5b5e6d; --line: #dddee8;
  --accent: #4b53c4; --accent-soft: #e6e7fa; --gold: #8a6100; --gold-soft: #f8eccc; --orchid: #8a3fa8; --orchid-soft: #f3e6f8;
  --green: #0f7a58; --green-soft: #dcf3ea; --code-bg: #f6f6fa;
  --sans: "IBM Plex Sans", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  --mono: "IBM Plex Mono", ui-monospace, "Cascadia Mono", Consolas, monospace;
  color-scheme: light;
}
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) {
  --bg: #0f1014; --surface: #16181e; --fg: #eceef4; --muted: #9a9eac; --line: #2a2d37;
  --accent: #8b93f0; --accent-soft: #23264a; --gold: #e2b53e; --gold-soft: #2e2716; --orchid: #d49ae8; --orchid-soft: #2c1b33;
  --green: #4ec9a0; --green-soft: #13291f; --code-bg: #12141a; color-scheme: dark; } }
:root[data-theme="dark"] {
  --bg: #0f1014; --surface: #16181e; --fg: #eceef4; --muted: #9a9eac; --line: #2a2d37;
  --accent: #8b93f0; --accent-soft: #23264a; --gold: #e2b53e; --gold-soft: #2e2716; --orchid: #d49ae8; --orchid-soft: #2c1b33;
  --green: #4ec9a0; --green-soft: #13291f; --code-bg: #12141a; color-scheme: dark; }
* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
body { margin: 0; background: var(--bg); color: var(--fg); font: 15px/1.6 var(--sans); }
a { color: var(--accent); }
code { font-family: var(--mono); font-size: .88em; overflow-wrap: anywhere; }
.wrap { max-width: 1120px; margin: 0 auto; padding: 0 24px; }
header.hero { padding: 48px 0 28px; border-bottom: 1px solid var(--line); background: var(--surface); }
.eyebrow { margin: 0 0 6px; font-size: 12.5px; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; color: var(--accent); }
h1 { margin: 0 0 10px; font-size: 34px; line-height: 1.15; letter-spacing: -.025em; }
.lede { max-width: 820px; margin: 0 0 14px; font-size: 18px; line-height: 1.55; }
.meta { max-width: 900px; margin: 0; font-size: 13.5px; color: var(--muted); }
.toc { display: flex; flex-wrap: wrap; gap: 6px 14px; margin-top: 18px; font-size: 13.5px; }
.toc a { text-decoration: none; } .toc a:hover { text-decoration: underline; }
section { padding: 40px 0 8px; }
section > .wrap > h2 { margin: 0 0 6px; font-size: 24px; letter-spacing: -.015em; }
section > .wrap > .sub { max-width: 860px; margin: 0 0 18px; color: var(--muted); }
h3 { margin: 30px 0 4px; font-size: 17px; }
p, li { max-width: 860px; }
.ask { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: 16px; margin-top: 22px; }
.ask > div { padding: 16px 18px; border: 1px solid var(--line); border-radius: 14px; background: var(--bg); }
.ask h2 { margin: 0 0 8px; font-size: 15px; }
.ask ol, .ask ul { margin: 0; padding-left: 20px; } .ask li { margin: 4px 0; }
.ask .rec { border-left: 4px solid var(--green); }
.table-scroll { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; margin: 14px 0; font-size: 14px; background: var(--surface); border: 1px solid var(--line); border-radius: 12px; overflow: hidden; }
th { text-align: left; padding: 10px 12px; font-size: 12px; font-weight: 600; letter-spacing: .05em; text-transform: uppercase; color: var(--muted); background: var(--code-bg); border-bottom: 1px solid var(--line); }
td { padding: 10px 12px; border-bottom: 1px solid var(--line); vertical-align: top; }
tr:last-child td { border-bottom: 0; }
td:first-child { font-weight: 600; }
.shots { display: grid; grid-template-columns: minmax(0, 1fr); gap: 18px; margin-top: 14px; }
.shots.pair { grid-template-columns: minmax(0, 3.2fr) minmax(0, 1fr); align-items: start; }
.shots figure { margin: 0; }
.shots img { display: block; width: 100%; height: auto; border: 1px solid var(--line); border-radius: 12px; background: #08090a; }
.shots figcaption { margin-top: 6px; font-size: 13px; color: var(--muted); }
.frames { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; margin-top: 14px; }
.frames figure { margin: 0; } .frames img { display: block; width: 100%; height: auto; border: 1px solid var(--line); border-radius: 10px; }
.frames figcaption { font-size: 12.5px; color: var(--muted); margin-top: 4px; }
.tag { display: inline-block; padding: 1px 8px; border-radius: 6px; font: 600 11px/1.6 var(--mono); letter-spacing: .04em; text-transform: uppercase; border: 1px solid var(--line); white-space: nowrap; }
.tag-indigo { color: var(--accent); background: var(--accent-soft); }
.tag-orchid { color: var(--orchid); background: var(--orchid-soft); }
.tag-gold { color: var(--gold); background: var(--gold-soft); }
.tag-green { color: var(--green); background: var(--green-soft); }
.tag-muted { color: var(--muted); background: var(--code-bg); }
.status { display: inline-block; padding: 2px 10px; border-radius: 999px; font-size: 12.5px; font-weight: 600; }
.ok { color: var(--green); background: var(--green-soft); }
.no { color: var(--gold); background: var(--gold-soft); }
.muted { color: var(--muted); }
.grid2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
.card { padding: 14px 16px; border: 1px solid var(--line); border-radius: 12px; background: var(--surface); }
.card h3 { margin: 0 0 4px; font-size: 15px; }
pre { margin: 10px 0; padding: 12px 14px; background: var(--code-bg); border: 1px solid var(--line); border-radius: 10px; overflow-x: auto; font: 13px/1.6 var(--mono); }
footer.end { padding: 36px 0 60px; color: var(--muted); font-size: 13.5px; }
@media (max-width: 760px) {
  .wrap { padding: 0 16px; }
  h1 { font-size: 27px; }
  .lede { font-size: 16px; }
  .ask, .grid2, .shots.pair, .frames { grid-template-columns: minmax(0, 1fr); }
  .shots.pair .phone { max-width: 260px; }
}
</style>
</head>
<body>
<header class="hero"><div class="wrap">
  <p class="eyebrow">Design review · Learning Studio · enterprise curriculum v0.4 candidate</p>
  <h1>Five new courses, one way to teach them</h1>
  <p class="lede">The Learning Studio grows from one course to six without a second framework. The five new courses are lesson briefs with five worked labs, drawn by the same catalog, course page and five-activity lesson. Every code excerpt, standard, example and result says what kind of evidence it is.</p>
  <p class="meta"><b>DRAFT_NOT_ADMITTED</b> · 18 November 2026 · website <code>${websiteRevision.slice(0, 7)}</code> · Spring source <code>${springRevision.slice(0, 7)}</code> · handoff package bytes checked against <code>MANIFEST.json</code> (${Object.keys(manifest.files).length} files) · screen facts ${verified ? html`<span class="status ok">all ${facts.facts.length} hold</span>` : html`<span class="status no">not all hold: run scripts/verify.mjs</span>`}</p>
  <nav class="toc" aria-label="On this page"><a href="#look">What to look at</a><a href="#changed">What changes</a><a href="#journey">The journey</a><a href="#evidence">Evidence labels</a><a href="#coverage">Coverage</a><a href="#contracts">Contracts</a><a href="#cost">Cost</a><a href="#infographics">Diagrams</a><a href="#gates">Acceptance gates</a><a href="#package">Found in the package</a><a href="#handoff">Implementation handoff</a><a href="#build">Rebuild and check</a></nav>
  <div class="ask" id="look">
    <div>
      <h2>What to look at</h2>
      <ol>
        <li><a href="${S('catalog.html')}">The catalog</a>: six courses, and what each one has written.</li>
        <li><a href="${S('course-gcp-platform-engineering.html')}">A course of briefs</a> (Google Cloud Platform Engineering) and <a href="${S('course-cross-language-engineering.html')}">one with no lab yet</a>.</li>
        ${lab(0) ? html`<li><a href="${S(tab(lab(0), 'explore'))}">Lab ${lab(0).number}</a>: Explore, <a href="${S(tab(lab(0), 'predict'))}">Predict</a> (and <a href="${S(lab(0).assessment.file)}">assessment mode</a>), <a href="${S(tab(lab(0), 'compare'))}">Compare</a>, <a href="${S(tab(lab(0), 'explain'))}">Explain</a>, <a href="${S(tab(lab(0), 'check'))}">Check</a>.</li>` : ''}
        <li><a href="${S('reference-oauth-bcp.html')}">The reference reader</a> and <a href="${S('case-study.html')}">the shared case study</a>.</li>
        <li><a href="${S('path.html')}">The principal path</a>: where each competency is practiced.</li>
        ${lab(0) ? html`<li><a href="${S(tab(lab(0), 'explore'))}#wb-ls-explore">Lab ${lab(0).number}’s infographic</a>, drawn from your reference, with the request animating through it.</li>` : ''}
      </ol>
    </div>
    <div class="rec">
      <h2>What this design settles</h2>
      <ul>
        <li>One course page and one lesson draw every course and lab from declared content; no course has its own code.</li>
        <li>The path and courses sit inside the catalog in the sidebar.</li>
        <li>A brief is never shown as a lesson; a lab never as run.</li>
        <li>Standards open in the Studio; the publisher's page is provenance.</li>
        <li>Assessment mode opens code and reasoning only after an answer.</li>
        <li>Google Cloud Reliability Engineering leaves the planned list: two new courses cover it.</li>
        <li>Infographics are data: one theme measured from your reference image draws every one.</li>
      </ul>
    </div>
  </div>
</div></header>

<section id="changed"><div class="wrap">
  <h2>What changes from the built Studio</h2>
  <p class="sub">The Workbench shell, stylesheets, icons and page language stay as they are. Pages the expansion doesn't change (Projects, the project page, Spring Bootcamp's course, the clinic, the modernization lab, the capstone review) are drawn by the app's own page modules here, only so the expanded sidebar shows on them. Spring's lesson 04.2 and its source reader open in the <a href="../learning-studio/index.html">existing Learning Studio design</a>.</p>
  <div class="table-scroll"><table><thead><tr><th>Screen</th><th>Built today</th><th>This design</th></tr></thead><tbody>
    ${changes.map(([a, b, c]) => html`<tr><td>${a}</td><td>${b}</td><td>${c}</td></tr>`)}
  </tbody></table></div>
</div></section>

<section id="journey"><div class="wrap">
  <h2>The journey</h2>
  <p class="sub">Every screen is a page of the Workbench, clickable without a script: tabs and cards are links, exercises are GET forms, disclosures are native. In this static preview a small script stands in for the server's feedback.</p>
  <h3>1. The catalog</h3>
  <p>Spring Bootcamp keeps its interactive lesson. Each new course says how many lesson briefs and worked labs it has. The shared case study sits beside the courses, and Azure and AI stay planned.</p>
  ${figure('catalog', 'The learning catalog', S('catalog.html'), true)}
  <h3>2. A course of lesson briefs</h3>
  <p>Its overview says what's written and lists the worked labs. Each module names its mechanisms, competencies and what product teams gain, and opens its references in the Studio. Each brief shows the question, what to investigate, a counterexample and what to bring back. It's labeled as a brief and can't be opened as a lesson.</p>
  ${figure('course-gcp', 'Google Cloud Platform Engineering', S('course-gcp-platform-engineering.html'), true)}
  ${figure('course-gcp-outline', 'A module and its briefs', S('course-gcp-platform-engineering.html') + '#module-G01')}
  ${figure('course-cross-language', 'A course with no worked lab yet', S('course-cross-language-engineering.html'))}
  ${lab(0) ? html`<h3>3. A worked lab, in the lesson's five activities</h3>
  <p><b>Explore</b> shows the evidence, numbered, each item labeled: repository lines with their file, lines and revision, a standard, a teaching example or a proposed implementation. Underlined terms open a card that says what the term means, why it's here, where its guarantee stops and how you'd prove the outcome.</p>
  ${figure('lab01-explore', `Lab ${lab(0).number}: Explore`, S(tab(lab(0), 'explore')), true)}
  ${figure('lab01-evidence', 'Labeled evidence beside the term inspector', S(tab(lab(0), 'explore')) + '#wb-ls-explore')}
  <p><b>Predict</b> is a GET form. Each answer's feedback says what it rests on. In <b>assessment</b> mode the code and reasoning open only after you answer, so the answer is your own.</p>
  ${figure('lab01-predict-answered', 'Predict, after an answer', S(tab(lab(0), 'predict')) + '?tab=predict&answer=0#wb-ls-predict', true)}
  ${figure('lab01-predict-assessment', 'Predict in assessment mode', S(lab(0).assessment.file))}
  <p><b>Compare</b> runs both lanes row by row, each with its own code. Failure drills ask for decisions and draw no answers.</p>
  ${figure('lab01-compare', 'Compare', S(tab(lab(0), 'compare')))}
  ${lab(1) ? figure('lab02-compare', `Lab ${lab(1).number}: Compare`, S(tab(lab(1), 'compare')), true) : ''}
  ${lab(2) ? figure('lab03-drills', `Lab ${lab(2).number}: failure drills`, S(tab(lab(2), 'compare'))) : ''}
  <p><b>Explain</b> keeps your draft while code and standards open in place. <b>Check</b> lists what to hand in, each piece of evidence with its kind, what the lab doesn't prove, and how far the lab has come.</p>
  ${figure('lab01-explain', 'Explain', S(tab(lab(0), 'explain')))}
  ${figure('lab01-check', 'Check', S(tab(lab(0), 'check')))}
  ${lab(4) ? figure('lab05-check', `Lab ${lab(4).number}: Check`, S(tab(lab(4), 'check'))) : ''}` : ''}
  <h3>4. The reference reader</h3>
  <p>A standard opens in the Studio with its publisher, address, the date it was checked, and what it can and can't support. It shows an exact excerpt when one was read, or says none is kept. It also lists every module and lab that cites it.</p>
  ${figure('reference-oauth-bcp', 'RFC 9700 in the reader', S('reference-oauth-bcp.html'), true)}
  ${figure('reference-gke-autopilot', 'A reference with no excerpt kept', S('reference-gke-autopilot.html'))}
  <h3>5. The shared case study</h3>
  <p>Every new course works on Retail Settlement & Reconciliation. Its page names the people who depend on it, the eight rules it must keep, the lesson briefs that test each one, the candidate providers and the six scenarios.</p>
  ${figure('case-study', 'Retail Settlement & Reconciliation', S('case-study.html'), true)}
  <h3>6. The principal path</h3>
  <p>Each competency lists the Spring lessons and course modules that practice it.</p>
  ${figure('path', 'Where PE-03 is practiced', S('path.html') + '#competency-PE-03')}
</div></section>

<section id="evidence"><div class="wrap">
  <h2>How the studio labels evidence</h2>
  <p class="sub">The package's non-negotiable separation, drawn with the Workbench's existing tag styles, each with a glyph and words. A label's title says what that kind can show.</p>
  <div class="table-scroll"><table><thead><tr><th>Label</th><th>What it can show</th><th>In this design</th></tr></thead><tbody>
    ${Object.entries(copy.evidence).map(([kind, e]) => html`<tr><td>${tag(kind)}</td><td>${e.proves}</td><td>${{
      'repository-source': `${view.labs.reduce((n, l) => n + l.pinned.length, 0)} excerpts from sfx-springboot at ${springRevision.slice(0, 7)}, checked line by line against the file`,
      'framework-standard': `${indexed.size} references; ${Object.values(refs.references).filter((r) => r.excerpt).length} with an exact excerpt`,
      'teaching-example': `${view.labs.reduce((n, l) => n + Object.values(l.figures).filter((k) => k === 'teaching-example').length, 0)} examples, none run`,
      'proposed-implementation': `${view.labs.reduce((n, l) => n + Object.values(l.figures).filter((k) => k === 'proposed-implementation').length, 0)} proposals, none in a repository`,
      'local-fixture-result': 'None recorded. Check marks every fixture “No run recorded”.',
      'cloud-integration-result': 'None recorded. No page can start a run.',
      'learner-demonstration': 'What the learner hands in on Check; nothing is kept in this preview',
    }[kind]}</td></tr>`)}
  </tbody></table></div>
  <h3>How far content has come</h3>
  <p>${copy.maturity.levels.map((l, i) => html`${i ? ' → ' : ''}<b>${l.label}</b>`)}. The ${totalBriefs} new briefs are <b>Lesson briefs</b>. The five labs are complete teaching designs waiting for editorial review: their ladder stands at <b>Authored lesson</b> and nothing above it is reached.</p>
</div></section>

<section id="coverage"><div class="wrap">
  <h2>Coverage</h2>
  <div class="table-scroll"><table><thead><tr><th>Course</th><th>Modules</th><th>Lessons</th><th>Worked labs</th><th>Audience</th></tr></thead><tbody>
    <tr><td>${SPRING_COURSE.title}</td><td>${SPRING_COURSE.modules.length}</td><td>${springLessons} investigations (existing)</td><td>lesson ${SPRING_COURSE.lesson.id}</td><td>${SPRING_COURSE.audience}</td></tr>
    ${CUR.paths.map((c) => html`<tr><td>${c.title}</td><td>${c.modules.length}</td><td>${briefCount(c)} lesson briefs</td><td>${[...overlay.courses[c.id].labs, ...overlay.courses[c.id].sharedLabs].map((id) => { const l = labs.get(id); return l ? `Lab ${l.number}${overlay.courses[c.id].sharedLabs.includes(id) ? ' (by reference)' : ''}` : id; }).join(', ') || '—'}</td><td>${c.audience}</td></tr>`)}
  </tbody></table></div>
  <h3>Where each competency is practiced</h3>
  <p class="muted">Spring lesson modules, then the new courses' modules whose declared competencies include it. The new courses invent no competency (gate A01).</p>
  <div class="table-scroll">${crosswalk}</div>
  <h3>The five worked labs</h3>
  <div class="table-scroll"><table><thead><tr><th>Lab</th><th>Course</th><th>Briefs it works through</th><th>Evidence</th></tr></thead><tbody>
    ${[...labs.values()].map((l) => html`<tr><td><a href="${S(`lab-${l.id}.html`)}">${l.number} · ${l.title}</a></td><td>${courseOf(l.course).title}${(l.alsoIn ?? []).length ? html`<br><span class="muted">also ${l.alsoIn.map((x) => courseOf(x).title).join(', ')}</span>` : ''}</td><td>${l.relatedBriefs.join(', ')}</td><td>${[...new Set(Object.values(l.code).map((x) => x.kind))].map((k) => tag(k))}</td></tr>`)}
  </tbody></table></div>
</div></section>

<section id="contracts"><div class="wrap">
  <h2>The contracts that hold an implementation to this design</h2>
  <p class="sub">Drafts, not registered in <code>contracts/manifest.json</code>. The port turns them into the website's versioned content, view and crawl contracts. The build stops when a handoff file's bytes differ from MANIFEST.json, when authored data breaks its draft, or when an excerpt falls outside its file at the Spring revision.</p>
  <div class="grid2">
    <div class="card"><h3><a href="contracts/lab-lesson.draft.schema.json">lab-lesson</a></h3><p class="muted">A worked lab in five activities. Every figure has an evidence kind; repository code is named by path, revision and lines, never copied; every answer rests on code or a standard.</p></div>
    <div class="card"><h3><a href="contracts/course-overlay.draft.schema.json">course-overlay</a></h3><p class="muted">What the catalog and a course page say beyond specs/curriculum.json, which stays the source of the briefs.</p></div>
    <div class="card"><h3><a href="contracts/references.draft.schema.json">references</a></h3><p class="muted">The reader's words for each indexed source; an excerpt is exact text with its section and date, or absent.</p></div>
    <div class="card"><h3><a href="contracts/case-study.draft.schema.json">case-study</a></h3><p class="muted">The shared case: people, eight invariants with the briefs that test them, candidate providers.</p></div>
    <div class="card"><h3><a href="contracts/view.draft.schema.json">view</a></h3><p class="muted">Routes, navigation, courses, labs and pinned excerpt digests (<a href="view.json">view.json</a>). Presentation routes, not SFX Host operations.</p></div>
    <div class="card"><h3><a href="contracts/screen-facts.draft.schema.json">screen-facts</a> and <a href="contracts/observed.draft.schema.json">observed</a></h3><p class="muted">${facts.facts.length} facts the crawl measures (<a href="screen-facts.json">screen-facts.json</a>), and what Chrome laid out at ${observed ? observed.widths.join(', ') : '320, 390, 900, 1440'} pixels (<a href="preview/observed.json">observed.json</a>).</p></div>
  </div>
  <h3>Screen facts</h3>
  <div class="table-scroll"><table><thead><tr><th>Fact</th><th>Screen</th><th>Gates</th><th>Observable</th></tr></thead><tbody>
    ${facts.facts.map((f) => html`<tr><td><code>${f.id}</code></td><td>${f.screen}</td><td>${f.gates.join(' ')}</td><td>${f.observable}</td></tr>`)}
  </tbody></table></div>
  ${o ? html`<h3>What Chrome measured</h3><p>${o.pages} pages at ${observed.widths.join(', ')} pixels. Horizontal overflow: ${o.horizontalOverflow.length ? o.horizontalOverflow.join(', ') : 'none'}. Lab pages without exactly one current tab: ${o.labPagesWithoutOneCurrentTab.length || 'none'}. Figures without exactly one evidence label: ${o.unlabeledFigures.length || 'none'}. Posting forms: ${o.postForms}. Feedback drawn for a chosen answer: ${o.feedbackDrawnForAnswer ? 'yes, on every lab' : 'no'}.</p>` : ''}
</div></section>

<section id="cost"><div class="wrap">
  <h2>Cost</h2>
  <p class="sub">Measured on what the screens read (<a href="preview/cost.json">cost.json</a>). Nothing is copied per learner, and no page runs anything.</p>
  ${cost ? html`<div class="table-scroll"><table><thead><tr><th>View</th><th>Reads</th><th>Bytes read</th><th>Estate runs</th><th>Grows with</th></tr></thead><tbody>
    <tr><td>Catalog</td><td>The catalog's course summaries</td><td>${kb(cost.catalog)}</td><td>0</td><td>The number of courses, not their briefs</td></tr>
    <tr><td>Course page</td><td>One course's declaration</td><td>${kb(Math.min(...Object.values(cost.course)))} to ${kb(Math.max(...Object.values(cost.course)))}</td><td>0</td><td>That course's briefs</td></tr>
    <tr><td>Lab tab</td><td>One lab's declaration, plus each pinned file it cites, read once by reference</td><td>${kb(Math.min(...Object.values(cost.lab).map((x) => x.declaration)))} to ${kb(Math.max(...Object.values(cost.lab).map((x) => x.declaration)))}, plus ${[...new Set(Object.values(cost.lab).flatMap((x) => x.pinnedFiles.map((p) => p.path)))].map((p) => { const f = Object.values(cost.lab).flatMap((x) => x.pinnedFiles).find((x) => x.path === p); return `${p.split('/').at(-1)} ${kb(f.bytes)}`; }).join(', ') || 'no pinned file'}</td><td>0</td><td>That lab; each file is bounded by the reader's 64 KB limit</td></tr>
    <tr><td>Reference page</td><td>One reference entry</td><td>up to ${kb(cost.reference)}</td><td>0</td><td>Nothing</td></tr>
    <tr><td>Answering, revealing, switching mode</td><td>The same page again (GET)</td><td>—</td><td>0</td><td>Nothing; no attempt is stored</td></tr>
  </tbody></table></div>
  <p class="muted">Rendered pages: ${totalPages}, from ${kb(Math.min(...pageBytes))} to ${kb(Math.max(...pageBytes))} of HTML each, most of it the Workbench shell and icon sprite.</p>` : html`<p class="muted">Run scripts/render.mjs.</p>`}
</div></section>

<section id="infographics"><div class="wrap">
  <h2>Diagrams from learning material</h2>
  <p class="sub">Every diagram meets <a href="DIAGRAMS.md">the diagram standard</a>. A section's related units share one orchestrated diagram of the system they act on, each unit a named path through it: the case's people and scenarios, a module's briefs, a Spring module's investigations. The learner picks a path, its dot runs, and what is off it dims. One theme, measured from your reference image (<a href="data/diagram-theme.json">diagram-theme.json</a>), draws them all; the renderer (<a href="scripts/diagram.mjs">scripts/diagram.mjs</a>) lays each out on a grid, lints it and writes SVG. Reduced motion hides the motion, and each figure has a control that stops it.</p>
  ${placed ? html`<p>${String(placed.diagrams)} diagrams serve ${String(placed.served)} sections, offering ${String(placed.flows)} named paths; ${String(placed.none)} sections have none, each with its reason, in <a href="data/diagram-placements.json">the placements</a>. A code excerpt never carries one.</p>` : ''}
  ${existsSync(join(design, 'preview/diagrams/sheets/all.png')) ? html`<div class="shots"><figure><img src="preview/diagrams/sheets/all.png" alt="Every placed diagram, still, with its lint result" loading="lazy"><figcaption>Every placed diagram, still, with its lint result (<code>diagram.mjs --sheet</code>)</figcaption></figure></div>` : ''}
  <h3>Lab 01, against your reference</h3>
  ${shot2('fidelity-pair', 'Your reference (top) and the generator’s output (bottom), drawn with the reference’s routing')}
  <p>Measured on 31 elements (text, icons, pills and arrows): the generator's output lands within ${fid ? fid : 'a few'} of the reference. The largest gap is the reference's own lettering in one note, which no real font reproduces.</p>
  <h3>One deliberate difference in the lab's version</h3>
  <p>Your reference draws the authenticated API request straight into the Spring service. Read with a moving dot, that says the browser skips Apigee. Your sketch and the lab say the opposite (<code>browser/client -&gt; Apigee API proxy -&gt; Spring service</code>), so the lab's diagram routes that one connector into Apigee. Everything else is the reference. To draw the reference's routing, set <code>edges[client-gateway].to</code> to <code>spring</code>, as <a href="diagrams/reference/request-authorization-architecture.overrides.json">the fidelity check</a> does.</p>
  ${shot2('request-authorization-architecture', 'The lab’s diagram, still')}
  ${frames.length ? html`<div class="frames">${frames.map((f) => html`<figure><img src="preview/diagrams/frame-${f}.png" alt="The flow at ${f} milliseconds" loading="lazy" width="836" height="471"><figcaption>${(f / 1000).toFixed(1)} s</figcaption></figure>`)}</div>` : ''}
  <h3>Make one</h3>
  <pre>node designs/sidefx-learning-studio-enterprise-v04/scripts/diagram.mjs --lint data/diagrams/&lt;id&gt;.json
node designs/sidefx-learning-studio-enterprise-v04/scripts/diagram.mjs --sheet preview/diagrams/sheets/&lt;name&gt;.png data/diagrams/&lt;id&gt;.json
node designs/sidefx-learning-studio-enterprise-v04/scripts/diagram-fidelity.mjs</pre>
  <p class="muted">A diagram names what it draws (derivedFrom): a lab's path figure, which stays its text version, or the units of a source it orchestrates. Diagrams other than lab 01 lay themselves out on the reference's grid: rows of cards, notes under their card, straight arrows between neighbours, drops between rows and the staircase.</p>
</div></section>

<section id="gates"><div class="wrap">
  <h2>Acceptance gates</h2>
  <p class="sub">acceptance/ACCEPTANCE.md, and where this design shows each gate. The design can't make the readiness claims in section F: <code>LEARNING_STUDIO_INTERACTIVE_CONFORMANT</code> needs the website's own view, contract and browser tests on a pinned change, and <code>LAB_AUTHORING_COMPLETE</code> needs editorial review of the five lab documents.</p>
  <div class="table-scroll"><table><thead><tr><th>Gate</th><th>Required</th><th>Held by</th></tr></thead><tbody>
    ${gates.map(([id, what, by]) => html`<tr><td>${id}</td><td>${what}</td><td>${by}</td></tr>`)}
  </tbody></table></div>
</div></section>

<section id="package"><div class="wrap">
  <h2>Found in the package</h2>
  <p class="sub">Building the screens turned up these gaps in the handoff itself. Its files are pinned by MANIFEST.json, so they're listed here, not edited.</p>
  <ul>
    <li><code>specs/retail-settlement.feature</code> is tagged <code>@course:enterprise-platform-engineering</code>, which matches none of the five course ids.</li>
    <li><code>references/OFFICIAL-SOURCES.md</code> has no Kubernetes entry (probes, Services, NetworkPolicy) and no Cloud Run entry. G01, R03 and lab 03 rest on them, so those standards can't open in the Studio until the index adds them.</li>
    <li>The Helm pages read on 18 November 2026 describe Helm 4. The index should pin the Helm edition before a course ships.</li>
    <li>The <code>otel-conventions</code> address is OpenTelemetry's concepts overview, not the semantic conventions specification it links to.</li>
    <li>Lab 05's story mentions “thirteen product teams”. The lesson leaves the number out until someone confirms it's a story detail and not a profile figure.</li>
    <li>Labs 03 and 05 give no feedback for their answer options. The lessons' feedback for those options is written from each specimen's own reasoning and needs the editorial review the package already calls for.</li>
  </ul>
</div></section>

<section id="handoff"><div class="wrap">
  <h2>Implementation handoff</h2>
  <p class="sub">After you approve the screens, the port extends what exists. It adds no SFX Host operation, executor, sandbox, credential or separate curriculum store. Learner records still wait for approved identity and evidence contracts.</p>
  <div class="table-scroll"><table><thead><tr><th>File</th><th>Change</th></tr></thead><tbody>
    ${handoff.map(([f, c]) => html`<tr><td><code>${f}</code></td><td>${c}</td></tr>`)}
  </tbody></table></div>
  <p>Then run the checks the change can affect, once (docs/testing.md), and prove it locally with <code>node scripts/proof/local.mjs</code> before one push on your word.</p>
</div></section>

<section id="build"><div class="wrap">
  <h2>Rebuild and check</h2>
  <p class="sub">From the sfx-website root, with Node and the sibling sfx-springboot checkout at its pinned revision. Chrome draws the screenshots; nothing starts a server.</p>
  <pre>node designs/sidefx-learning-studio-enterprise-v04/scripts/validate-data.mjs
node designs/sidefx-learning-studio-enterprise-v04/scripts/render.mjs
node designs/sidefx-learning-studio-enterprise-v04/scripts/verify.mjs
node designs/sidefx-learning-studio-enterprise-v04/scripts/observe.mjs
node designs/sidefx-learning-studio-enterprise-v04/scripts/review.mjs</pre>
  <p>Design sources: <a href="README.md">README</a>, <a href="LEARNING-ARCHITECTURE.md">learning architecture</a>, <a href="INTEGRATION-HANDOFF.md">integration handoff</a>, <a href="acceptance/ACCEPTANCE.md">acceptance</a>, <a href="DESIGN.md">design notes</a>, <a href="specs/curriculum.json">curriculum</a>, the <a href="labs/">lab specimens</a> and their <a href="data/labs/">lesson data</a>, <a href="data/copy.json">the screens' words</a>, <a href="data/source-languages.json">proposed grammars</a>.</p>
</div></section>
<footer class="end"><div class="wrap">A design never ships. The prototype uses a sample Workbench session; answers, drafts and checklists are not kept.</div></footer>
</body>
</html>
`;
await writeFile(join(design, 'index.html'), doc.toString());
console.log(join(design, 'index.html'));
