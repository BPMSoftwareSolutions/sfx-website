// @ts-check
/**
 * The Learning Studio in the observation tests (designs/learning-studio v0.9; src/server/workbench/learning-admin.js,
 * src/views/workbench/learning.js), wired into both observation runs by the foundation:
 *
 *   renderWorkbenchLearningPages  every page state, through the real app, for G2 and the rendered-classes and
 *                                 client-hooks contracts (real-app.js)
 *   observeWorkbenchLearning      for the contract observation tests (observe.js): every page context (page-context, whose
 *                                 workbench-learning keys take workbench/learning-view), the learning query on every link
 *                                 and GET form the pages render and on a hostile query (query/workbench-learning), the
 *                                 studio's screen facts (observed/learning-studio) and every log line
 *
 * A signed-in viewer (role workbench) walks the studio the way a person does, through the rendered links and forms only:
 * the project's page and its Learning card, the catalog (every course's card), the path (its crosswalk), the course and every
 * file it links in the reader, every course of lesson briefs (its modules, briefs, references and diagrams) and every
 * published reference in the studio's own reader with the way back it was opened with,
 * the shared case study (its people, invariants, path, providers, scenarios, feature file and evidence legend, and the cards
 * and palette entry that reach it),
 * the lesson's five tabs, every answer of Predict, Check and each case's form (GET forms: the query is what the browser
 * would send), every Reveal code disclosure, the reader's way back from each tab, Analyze code from the reader and back,
 * the lab, and the capstone checklist with none, some and all of its dimensions marked, then cleared. On every page that
 * draws code, every term's tooltip reference is checked against the order that picks it and the entries the page draws.
 * A second app retains one file's bytes changed and another's not at all, and the reader, Explore and Reveal code
 * (in a lesson and in Analyze code) draw them as held and missing. Undeclared ids and a project that does not host the
 * studio answer 404; a hostile query draws the page and no feedback. Every expectation comes from the content
 * (content/workbench-learning-catalog, content/workbench-learning, content/workbench-learning-hints, content/workbench-learning-references, content/workbench-learning-case-study), the retained source
 * (content/workbench-learning-sources), the reader's policy, the diagrams (content/workbench-learning-diagram,
 * policy/learning-diagram-theme), the figure's words and the Spatial view's scenes and objects (src/policy/infographic.js, src/policy/learning-spatial.js,
 * src/policy/scene-figure.js) and the paths, never typed by hand. Every figure the pages hold, open in a page or behind a Reveal flow's link, is the
 * infographic layer's (src/views/workbench/infographic-figure.js): the walk requests each address a Reveal flow fetches its figure from, and
 * measures that figure as it measures one standing open (figurePageFacts). Nothing the studio does
 * admits a run or stores anything: the observation run asserts it against the fake API and the store.
 */
import assert from 'node:assert/strict';
import { escapeHtml } from '../../src/lib/html.js';
import { effective, renderWorkspace } from '../../src/lib/workspace/render.js';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT_DIR } from '../../src/config.js';
import { defaultViewLoader } from '../../src/app.js';
import { endpoints } from '../../src/policy/endpoints.js';
import { learningWorkspacePlacements, workspaceLayer } from '../../src/policy/workspace.js';
import { learningSourcePolicy } from '../../src/policy/learning-source.js';
import { diagramKit, learningDiagrams } from '../../src/policy/learning-diagram.js';
import { sceneOf, figurePrefix, SPATIAL_ENGINE } from '../../src/policy/learning-spatial.js';
import { infographicLayer, layoutsOf, INFOGRAPHIC_SCRIPT, INFOGRAPHIC_STYLES, SCENE_SCRIPT, SCENE_STYLES, TIMELINE_SCRIPT } from '../../src/policy/infographic.js';
import { sceneLayer } from '../../src/policy/scene-figure.js';
import { workbenchPaths } from '../../src/lib/workbench-paths.js';
import { readQueryValues } from '../../src/lib/validate.js';
import { schemas as querySchemas, validators as queryValidators } from '../../src/generated/query.js';
import { learningCopy, learningCatalog, learningSources, learningHints, learningReferences, learningCaseStudy, learningLabs, learningModules, workbenchProjects } from '../../src/content/workbench.js';
import { sectionOf, moduleReferences } from '../../src/lib/learning-modules.js';
import { bootIdentity, signIn } from './identity.js';
import { startApp } from './server-harness.js';
import { workbenchBrowser } from './workbench-admin.js';
import { formFields } from './cms-admin.js';

const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const paths = workbenchPaths(endpoints.adminWorkbench);
/** @type {any} */
const C = learningCopy;
/** @type {any} */
const K = learningCatalog;
const P = C.project;
const WORKSPACES = [...learningWorkspacePlacements.values()].filter((p) => p.placement.project === P);
/** The address that opens switch-controlled figures in a declared workspace. @param {any} entry */
export function workspaceFigurePage({ route, placement }) {
  const { ws } = effective(workspaceLayer, workspaceLayer.workspaces[placement.workspace]);
  const switches = Object.entries(ws.inputs ?? {}).filter(([, input]) => /** @type {any} */ (input).kind === 'switch');
  return switches.length ? paths.withQuery(paths.learningWorkspace(placement.project, route), Object.fromEntries(switches.map(([name]) => [name, 'on']))) : null;
}
/** The interactive-lesson course (Spring Bootcamp) and the courses of lesson briefs. */
/** The shared case study (content/workbench-learning-case-study). @type {any} */
const Q = learningCaseStudy;
const R = K.courses.find((/** @type {any} */ c) => c.maturity === 'interactive-lesson');
/** @type {any[]} */
const BRIEFS = K.courses.filter((/** @type {any} */ c) => c.maturity === 'briefs');
const L = R.lesson;
/** A course's lesson briefs, all its modules. @param {any} c */
const briefsOf = (c) => c.modules.flatMap((/** @type {any} */ m) => m.briefs);
/** A declared text as a page reads it: its code spans are plain text. @param {string} t */
const plain = (t) => t.replaceAll('`', '');
/** The studio's entries in the sidebar's order, by address: the catalog; the path and every course inside it; the practice entries. */
const entryHrefs = {
  catalog: paths.learning(P),
  inside: [paths.learningPath(P, K.path.id), ...K.courses.map((/** @type {any} */ c) => paths.learningCourse(P, c.id))],
  practice: [paths.learningCases(P), paths.learningLab(P, K.lab.id), paths.learningReview(P, K.review.id), paths.learningSceneBuilder(P),
    ...WORKSPACES.map((p) => paths.learningWorkspace(P, p.route))],
};
const LESSON = paths.learningLesson(P, R.id, L.id);
/** The case study's address, and the briefs course each brief and module it names belongs to. */
const CASE = paths.learningCaseStudy(P, Q.id);
/** @param {string} id */
const courseOfBrief = (id) => BRIEFS.find((/** @type {any} */ c) => briefsOf(c).some((/** @type {any} */ b) => b.id === id));
/** @param {string} id */
const courseOfModule = (id) => BRIEFS.find((/** @type {any} */ c) => c.modules.some((/** @type {any} */ m) => m.id === id));
const TABS = ['explore', 'predict', 'compare', 'explain', 'check'];
const STUDIO_KEYS = ['workbench-learning', 'workbench-learning-path', 'workbench-learning-course', 'workbench-learning-lesson', 'workbench-learning-cases', 'workbench-learning-lab', 'workbench-learning-review', 'workbench-learning-source', 'workbench-learning-analysis', 'workbench-learning-reference', 'workbench-learning-case-study', 'workbench-learning-worked-lab', 'workbench-learning-module', 'workbench-learning-laboratory', 'workbench-learning-workspace'];
const ROLES = ['keyword', 'branch', 'type', 'function', 'annotation', 'string', 'comment'];
/** Analyze code's views, in the order its words name them (content/workbench-learning analysis.lens). */
const LENSES = Object.keys(C.analysis.lens);
/** @type {any} */
const H = learningHints;

/** @param {string} s */
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
/** A page's text as a person reads it: tags dropped, entities decoded. @param {string} html */
const textOf = (html) => decode(html.replace(/<[^>]+>/g, ''));
/** Every href a page renders. @param {string} html */
const hrefs = (html) => [...html.matchAll(/\shref="([^"]*)"/g)].map((m) => decode(m[1]));
/** The html of the element with this opening tag pattern up to its closing tag, or ''. @param {string} html @param {RegExp} open @param {string} tag */
const element = (html, open, tag) => {
  const m = open.exec(html);
  if (!m) return '';
  const end = html.indexOf(`</${tag}>`, m.index);
  return end < 0 ? '' : html.slice(m.index, end + tag.length + 3);
};
/**
 * Like element, for a tag that nests itself: the element's html up to the closing tag that matches its opening one (a figure's inspector is a
 * section inside the section that holds the figure), or ''. @param {string} html @param {RegExp} open @param {string} tag
 */
const whole = (html, open, tag) => {
  const m = open.exec(html);
  if (!m) return '';
  const tags = new RegExp(`<(/?)${tag}[\\s>]`, 'g');
  tags.lastIndex = m.index;
  let depth = 0;
  for (let t = tags.exec(html); t; t = tags.exec(html)) {
    depth += t[1] ? -1 : 1;
    if (depth === 0) return html.slice(m.index, html.indexOf('>', t.index) + 1);
  }
  return '';
};
/**
 * Every step of a comparison, whole (a step holds the Reveal flow beside each lane's Reveal code, and that figure's lists are its own):
 * as a match of the step's opening would give it, [its html, its class, its number, its inside]. @param {string} html
 */
const stepsOf = (html) => [...html.matchAll(/<li class="(wb-ls-step[^"]*)" id="wb-ls-step-(\d+)">/g)].map((m) => {
  const li = whole(html.slice(/** @type {number} */ (m.index)), /<li\b/, 'li');
  return [li, m[1], m[2], li.slice(m[0].length, li.length - '</li>'.length)];
});
/** A block of html without its Reveal flows (each a figure with controls of its own, measured by the diagram facts). @param {string} html */
const withoutFlows = (html) => {
  let out = html;
  for (let at = out.indexOf('<details class="dg-reveal'); at >= 0; at = out.indexOf('<details class="dg-reveal', at)) out = out.slice(0, at) + out.slice(at + whole(out.slice(at), /<details\b/, 'details').length);
  return out;
};
/** The rendered form posting (or getting) to this action, as a browser fills it. @param {string} html @param {string} action */
const form = (html, action) => formFields(html, action);
/** What a GET form sends: its action without the fragment, with its fields. @param {string} action @param {URLSearchParams} fields */
const submitted = (action, fields) => `${action.split('#')[0]}?${fields.toString()}`;
/** A file's own name. @param {string} p */
const nameOf = (p) => p.slice(p.lastIndexOf('/') + 1);
/** A course file in the reader, as the studio links it. @param {string} p @param {string} [from] @param {number} [line] */
const readerHref = (p, from, line) => `${from ? paths.withQuery(paths.learningSource(P, R.id, nameOf(p)), { from }) : paths.learningSource(P, R.id, nameOf(p))}${line ? `#L${line}` : ''}`;
/** A retained file's lines as the reader numbers them. @param {string} text */
const linesOf = (text) => (text.endsWith('\n') ? text.slice(0, -1) : text).split('\n');
/** The retained text of a declared file. @param {string} p */
const retained = (p) => learningSources[R.source.files.find((/** @type {any} */ f) => f.path === p).digest];
/** Whether a file is drawn as a document. @param {string} p */
const isDocument = (p) => Object.values(learningSourcePolicy.languages).some((l) => l.kind === 'document' && l.extensions.includes(p.slice(p.lastIndexOf('.'))));

/**
 * The source lines a block of html draws, in order: each its number, whether it is a target, and its text; a gap between
 * two lines is a null.
 * @param {string} html @returns {({n: number, anchor: boolean, text: string} | null)[]}
 */
function codeLines(html) {
  const marked = html.replace(/<span class="wb-ls-gap">[\s\S]*?<\/span><\/span>/g, '<span class="wb-ls-line" data-gap>');
  return marked.split('<span class="wb-ls-line"').slice(1).map((chunk) => {
    if (chunk.startsWith(' data-gap>')) return null;
    const m = /^( id="L(\d+)")?><span class="wb-ls-num" aria-hidden="true">(\d+)<\/span>([\s\S]*)$/.exec(chunk);
    if (!m) return { n: -1, anchor: false, text: '' };
    // A line's own markup ends where the next line, or the block, begins.
    const own = m[4].replace(/<\/code><\/pre>[\s\S]*$/, '');
    return { n: Number(m[3]), anchor: Boolean(m[1]) && m[2] === m[3], text: textOf(own) };
  });
}

/**
 * Every Reveal code disclosure in a block of html, in order: whether it is closed, and each figure's html.
 * @param {string} html @returns {{closed: boolean, figures: string[]}[]}
 */
function revealsOf(html) {
  return [...html.matchAll(/<details class="wb-ls-rationale wb-ls-reveal"( open)?>([\s\S]*?)<\/details>/g)]
    .map((m) => ({ closed: !m[1], figures: m[2].split('<figure class="wb-ls-evidence">').slice(1) }));
}

/**
 * Whether a Reveal code disclosure draws exactly this code, in order, opened from this tab: a pinned excerpt with its
 * own numbered lines as the retained file has them and a link to its first line in the reader; authored code with
 * its label, its lines and no link. With states, a file drawn as held or missing shows its note and no line. Without
 * a tab (Analyze code), the reader link carries no activity to return to.
 * @param {{closed: boolean, figures: string[]} | undefined} reveal @param {string[]} ids @param {string | undefined} tab
 * @param {Record<string, 'ok'|'held'|'missing'>} [states] by path @param {Record<string, any>} [code] the code the ids name
 */
function revealHolds(reveal, ids, tab, states = {}, code = L.code) {
  if (!reveal || !reveal.closed || reveal.figures.length !== ids.length) return false;
  return ids.every((id, i) => {
    const x = code[id];
    const figure = reveal.figures[i];
    const lines = codeLines(figure).filter((l) => l !== null);
    if (x.kind !== 'pinned') {
      return textOf(figure).trim().startsWith(C.reveal[x.kind] + x.title) && !/<a\s/.test(figure)
        && JSON.stringify(lines.map((l) => [l?.n, l?.text])) === JSON.stringify(x.lines.map((/** @type {string} */ t, /** @type {number} */ k) => [k + 1, t]));
    }
    const link = hrefs(figure)[0];
    const caption = C.reveal.lines.replace('{file}', nameOf(x.path)).replace('{first}', String(x.first)).replace('{last}', String(x.last));
    const linked = link === readerHref(x.path, tab, x.first) && textOf(figure).includes(caption);
    const state = states[x.path] ?? 'ok';
    if (state !== 'ok') return linked && lines.length === 0 && textOf(figure).includes(state === 'held' ? C.reader.held : C.reader.missing);
    const text = linesOf(retained(x.path));
    return linked && JSON.stringify(lines.map((l) => [l?.n, l?.text])) === JSON.stringify(text.slice(x.first - 1, x.last).map((t, k) => [x.first + k, t]));
  });
}

/* ------------------------------------------------------------------ the worked labs */

/** The worked labs (content/workbench-learning-lab). @type {any[]} */
const LABS = [...learningLabs];
/** The worked labs' own words (content/workbench-learning worked). @type {any} */
const X = C.worked;
/** @param {string} id */
const courseById = (id) => K.courses.find((/** @type {any} */ c) => c.id === id);
/** A lab's address, on a tab, in a Predict mode: the way the studio links it. @param {any} lab @param {string} [tab] @param {string} [mode] */
const labAt = (lab, tab = 'explore', mode = 'practice') => {
  const base = paths.learningLesson(P, lab.course, lab.id);
  const query = { ...(tab === 'explore' ? {} : { tab }), ...(mode === 'assessment' ? { mode } : {}) };
  return Object.keys(query).length ? paths.withQuery(base, query) : base;
};
/** A lab's number and title as the cards and the palette name it. @param {any} lab */
const labName = (lab) => C.nav.lab.replace('{nn}', lab.number).replace('{title}', lab.title);
/** Whether an evidence kind is a run's result, which says so until a run is recorded (content/workbench-learning evidence). @param {string} kind */
const isResult = (kind) => Boolean(/** @type {any} */ (C.evidence)[kind].result);
/** What a course's card says of its worked labs, as the content words it. @param {any} c */
const labsSaid = (c) => (c.labs.length === 0 && c.sharedLabs.length
  ? C.catalog.labsShared.replace('{n}', String(c.sharedLabs.length)).replace('{course}', courseById(LABS.find((l) => l.id === c.sharedLabs[0]).course).title)
  : c.labs.length === 0 ? C.catalog.labsNone : c.labs.length === 1 ? C.catalog.labsOne : C.catalog.labsMany.replace('{n}', String(c.labs.length)));
/** The labs that work through a brief. @param {string} id */
const labsOfBrief = (id) => LABS.filter((l) => l.relatedBriefs.includes(id));

/**
 * Every evidence figure a lab page draws, in order: the kind it declares, the code or the reference it shows, and its html.
 * @param {string} html @returns {{kind: string, code: string | undefined, reference: string | undefined, html: string}[]}
 */
function labFigures(html) {
  const open = '<figure class="wb-ls-evidence wb-ls-figure"';
  return html.split(open).slice(1).map((chunk) => {
    const body = chunk.slice(0, chunk.indexOf('</figure>'));
    const head = body.slice(0, body.indexOf('>'));
    const attr = (/** @type {string} */ n) => new RegExp(`\\sdata-${n}="([^"]*)"`).exec(head)?.[1];
    return { kind: attr('evidence') ?? '', code: attr('code'), reference: attr('reference'), html: `${open}${body}</figure>` };
  });
}
/**
 * Every Reveal disclosure of a block of a lab page, in order: whether it is closed, the words of its summary and the figures
 * it holds. @param {string} html
 */
function labReveals(html) {
  return [...html.matchAll(/<details class="wb-ls-rationale wb-ls-reveal"( open)?><summary>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/g)]
    .map((m) => ({ closed: !m[1], summary: textOf(m[2]), figures: labFigures(m[3]), html: m[0] }));
}
/**
 * Whether a Reveal draws exactly the code, then the references, a claim names, closed, under the words for what it holds;
 * a claim that names none has no Reveal.
 * @param {ReturnType<typeof labReveals>[number] | undefined} reveal @param {{code?: string[], references?: string[]}} o
 */
function labRevealHolds(reveal, { code = [], references = [] }) {
  if (!code.length && !references.length) return reveal === undefined;
  const words = code.length && references.length ? X.revealBoth : code.length ? X.revealCode : X.revealStandard;
  return reveal !== undefined && reveal.closed && reveal.summary.startsWith(words)
    && JSON.stringify(reveal.figures.map((f) => f.code ?? f.reference)) === JSON.stringify([...code, ...references]);
}
/** The part of a lab page the lab draws: from its page body to its way onward (the studio's own chrome has forms of its own). @param {string} html */
const labBody = (html) => html.slice(html.search(/<div class="wb-page wb-ls-page"[ >]/), html.indexOf('<nav class="wb-row wb-ls-actions"'));

/* ------------------------------------------------------------------ code tooltips */

/** Whether a language's grammar ignores case, so its glossary names terms in lower case. @param {string} language */
const folds = (language) => Boolean(/** @type {any} */ (learningSourcePolicy.languages[language])?.grammar?.ignoreCase);
/** A term as its language's entries name it. @param {string} language @param {string} text */
const fold = (language, text) => (folds(language) ? text.toLowerCase() : text);
/**
 * The entry the order picks for a whole token: the term in its language, in every language, then its role's guide.
 * @param {string} language @param {string} role @param {string} text
 */
const ordered = (language, role, text) => {
  const term = fold(language, text);
  if (H.languages[language] && Object.hasOwn(H.languages[language], term)) return `${language}:${term}`;
  if (Object.hasOwn(H.common, term)) return `common:${term}`;
  return Object.hasOwn(H.fallbacks, role) ? `role:${role}` : '';
};
/**
 * What an entry says, as the content words it: a lesson note's kind and meaning, or the glossary's text with its kind.
 * @param {string} key @returns {{kind: string, text: string} | undefined}
 */
const entryOf = (key) => {
  const at = key.indexOf(':');
  const [scope, term] = [key.slice(0, at), key.slice(at + 1)];
  if (scope === 'lesson') {
    const t = L.terms.find((/** @type {any} */ x) => x.id === term);
    return t && { kind: t.kind, text: t.meaning };
  }
  if (scope === 'role') return Object.hasOwn(H.fallbacks, term) ? { kind: C.hints.syntax, text: H.fallbacks[term] } : undefined;
  if (scope === 'common') return Object.hasOwn(H.common, term) ? { kind: C.hints.common, text: H.common[term] } : undefined;
  return H.languages[scope] && Object.hasOwn(H.languages[scope], term) ? { kind: C.hints.language.replace('{language}', C.reader.languages[scope] ?? scope), text: H.languages[scope][term] } : undefined;
};
/** A code term: a button out of the Tab order, or Explore's source term link, and the entry it references. */
const TERM = /<button type="button" class="wb-ls-code-term" tabindex="-1" data-wb-ls-hint="([^"]*)">([\s\S]*?)<\/button>|<a class="wb-ls-term" href="[^"]*" data-wb-ls-term="[^"]*" aria-label="[^"]*" data-wb-ls-hint="([^"]*)">([\s\S]*?)<\/a>/g;
/** Labels of the blocks that draw the lesson file's own lines: the reader's file, Explore's sections and their excerpts. */
const lessonLabels = new Set([nameOf(L.file), ...L.sections.map((/** @type {any} */ s) => C.lesson.explore.excerpt.replace('{section}', s.title))]);
const lessonExcerpt = C.reveal.excerpt.replace('{file}', nameOf(L.file)).split('{first}')[0];

/**
 * The code tooltips of one page, measured: every term carries the reference the order picks (a lesson note only on the
 * lesson file's noted lines and every noted term there, else the term in its block's language, every language, then its
 * role's guide; a term spanning tokens a declared compound), no keyword, branch or annotation is drawn outside a term and
 * no term holds a comment or a string, a block is browsable exactly when it draws terms, and the page draws exactly the
 * entries its terms reference, once each, as the content words them, with one tooltip and its keys.
 * @param {string} html
 * @returns {{resolved: boolean, coverage: boolean, keyboard: boolean, terms: number, notes: number, compound: number}}
 */
function hintsOf(html) {
  const out = { resolved: true, coverage: true, keyboard: true, terms: 0, notes: 0, compound: 0 };
  /** @type {Set<string>} */
  const referenced = new Set();
  for (const block of html.matchAll(/<pre tabindex="0" aria-label="([^"]*)" data-wb-ls-language="([^"]+)"( data-wb-ls-editor aria-describedby="wb-ls-code-keys")?><code>([\s\S]*?)<\/code><\/pre>/g)) {
    const label = decode(block[1]);
    const language = block[2];
    const lessonLines = lessonLabels.has(label) || label.startsWith(lessonExcerpt);
    let count = 0;
    for (const chunk of block[4].split('<span class="wb-ls-line"').slice(1)) {
      const n = Number((/<span class="wb-ls-num" aria-hidden="true">(\d+)<\/span>/.exec(chunk) ?? [])[1]);
      const noted = lessonLines ? (L.context[String(n)] ?? []) : [];
      /** @type {Set<string>} */
      const notesHere = new Set();
      const terms = [...chunk.matchAll(TERM)];
      out.resolved &&= terms.length === (chunk.match(/data-wb-ls-hint="/g) ?? []).length;
      for (const m of terms) {
        const link = m[3] !== undefined;
        const key = decode(link ? m[3] : m[1]);
        const inner = link ? m[4] : m[2];
        const text = textOf(inner);
        const one = /^<span class="wb-ls-syn-(\w+)">([^<]*)<\/span>(?:<wbr>)?$/.exec(inner);
        const note = noted.find((id) => L.terms.find((/** @type {any} */ x) => x.id === id)?.label === text);
        const compound = !note && !link && !one && (H.compound[language] ?? []).includes(text);
        const expected = note ? `lesson:${note}` : link ? ordered(language, 'keyword', text) : one ? ordered(language, one[1], decode(one[2])) : compound ? `${language}:${fold(language, text)}` : '';
        out.resolved &&= key === expected && Boolean(entryOf(key));
        out.coverage &&= !/wb-ls-syn-(?:comment|string)/.test(inner);
        if (note) notesHere.add(note);
        if (note) out.notes += 1;
        if (compound) out.compound += 1;
        referenced.add(key);
        count += 1;
      }
      // Every noted term stands on its line (checked at startup): each carries its note.
      out.resolved &&= noted.every((id) => notesHere.has(id)) || !chunk.includes('class="wb-ls-num"');
      out.coverage &&= !/class="wb-ls-syn-(?:keyword|branch|annotation)"/.test(chunk.replace(TERM, ''));
    }
    out.keyboard &&= Boolean(block[3]) === count > 0;
    out.terms += count;
  }
  // No term outside a code block.
  out.resolved &&= (html.match(/data-wb-ls-hint="/g) ?? []).length === out.terms;
  const dl = /<dl hidden data-wb-ls-hints>([\s\S]*?)<\/dl>/.exec(html);
  const entries = dl ? [...dl[1].matchAll(/<div data-wb-ls-hint-entry="([^"]*)"><dt>([\s\S]*?)<\/dt><dd>([\s\S]*?)<\/dd><\/div>/g)].map((m) => ({ key: decode(m[1]), kind: textOf(m[2]), text: textOf(m[3]) })) : [];
  const keys = new Set(entries.map((e) => e.key));
  const panels = (html.match(/ id="wb-ls-code-hint"/g) ?? []).length;
  const help = /<p id="wb-ls-code-keys" class="visually-hidden">([^<]*)<\/p>/.exec(html);
  out.resolved &&= referenced.size
    ? keys.size === entries.length && keys.size === referenced.size && [...referenced].every((k) => keys.has(k))
      && entries.every((e) => { const want = entryOf(e.key); return want && want.kind === e.kind && want.text === e.text; })
      && panels === 1 && Boolean(help) && decode(help?.[1] ?? '') === C.hints.keys
    : !dl && panels === 0 && !help;
  return out;
}

/* ------------------------------------------------------------------ teaching diagrams */

/** The Reveal flow's words (content/workbench-learning diagram). @type {any} */
const G = C.diagram;
/** The figure's words: the infographic layer's own over the learning copy's. @type {any} */
const IW = infographicLayer.words;
/** The Spatial view's words, and the scene layer's (its object types, controls and words). @type {any} */
const SP = IW.spatial;
/** @type {any} */
const SC = sceneLayer;
/** The stylesheet the studio's pages load, and the figure's own, as the app serves them. */
const STYLESHEET = '/css/workbench-learning.css';
const css = fs.readFileSync(path.join(PUBLIC_DIR, STYLESHEET), 'utf8');
const figureCss = fs.readFileSync(path.join(PUBLIC_DIR, INFOGRAPHIC_STYLES), 'utf8');
/**
 * Where the catalog and the case study place a diagram, and the page that draws it; open: it stands in its section (the case study's Follow one
 * batch), otherwise in a closed Reveal flow whose figure is fetched when it first opens. A placement that has more text after its text version
 * says so (extra), and one that has a sentence above the drawing carries it (note).
 * @type {{section: string, diagram: string, flows: string[] | undefined, context: string, page: string, open?: boolean, extra?: boolean, note?: string}[]}
 */
const placements = [
  // A module's lesson places its contract view and its responsibility view standing open, its convergence in a closed Reveal flow.
  ...learningModules.flatMap((/** @type {any} */ m) => m.sections.flatMap((/** @type {any} */ s) => {
    const at = { section: `module:${m.module}:${s.id}`, flows: undefined, context: s.title, page: `module:${m.course}:${m.module}` };
    if (s.kind === 'boundaries') return [{ ...at, diagram: s.diagram, open: true }];
    if (s.kind === 'convergence') return [{ ...at, diagram: s.diagram }];
    if (s.kind === 'views') return [{ ...at, diagram: s.realization.diagram, open: true }];
    return [];
  })),
  ...K.courses.flatMap((/** @type {any} */ c) => c.modules.filter((/** @type {any} */ m) => m.diagram).map((/** @type {any} */ m) => ({ section: `module:${m.id}`, diagram: m.diagram, flows: undefined, context: m.title, page: c === R ? 'course' : `course:${c.id}` }))),
  ...(L.diagram ? [{ section: `lesson:${L.id}`, diagram: L.diagram.id, flows: L.diagram.flows, context: L.title, page: 'explore' }] : []),
  ...(K.lab.diagram ? [{ section: `lab:${K.lab.id}`, diagram: K.lab.diagram, flows: undefined, context: K.lab.title, page: 'lab' }] : []),
  ...LABS.filter((l) => l.diagram).map((l) => {
    const sketch = l.explore.path ? l.code[l.explore.path] : undefined;
    return { section: `lab:${l.id}`, diagram: l.diagram, flows: undefined, context: l.title, page: `worked:${l.id}`, open: true, ...(sketch ? { extra: true, note: plain(sketch.note) } : {}) };
  }),
  { section: 'case:people', diagram: Q.diagrams.people, flows: undefined, context: C.case.people, page: 'case' },
  { section: 'case:follow', diagram: Q.diagrams.follow, flows: undefined, context: C.case.follow, page: 'case', open: true, extra: true },
  { section: 'case:scenarios', diagram: Q.diagrams.scenarios, flows: undefined, context: C.case.scenarios, page: 'case' },
];
/** Which page a path is where diagrams are placed (the course, the lesson's Explore, also for a tab it does not declare, the lab, a worked lab's Explore), or ''. @param {string} at */
function pageOf(at) {
  const u = new URL(at, 'http://localhost');
  if (u.pathname === paths.learningCourse(P, R.id)) return 'course';
  const brief = BRIEFS.find((/** @type {any} */ c) => u.pathname === paths.learningCourse(P, c.id));
  if (brief) return `course:${brief.id}`;
  if (u.pathname === LESSON) { const tab = u.searchParams.get('tab') ?? ''; return TABS.includes(tab) ? tab : 'explore'; }
  if (u.pathname === paths.learningLab(P, K.lab.id)) return 'lab';
  const worked = LABS.find((l) => u.pathname === paths.learningLesson(P, l.course, l.id));
  if (worked) { const tab = u.searchParams.get('tab') ?? ''; return TABS.includes(tab) && tab !== 'explore' ? `worked:${worked.id}:${tab}` : `worked:${worked.id}`; }
  if (u.pathname === CASE) return 'case';
  const taught = learningModules.find((/** @type {any} */ m) => u.pathname === paths.learningLesson(P, m.course, m.slug));
  if (taught) return `module:${taught.course}:${taught.module}`;
  if (u.pathname.endsWith('/analysis') && u.pathname.startsWith(paths.learningCourse(P, R.id))) return 'analysis';
  return '';
}
const [REVEAL_FOR_BEFORE, REVEAL_FOR_AFTER] = C.reveal.for.split('{context}');
/**
 * The Reveal code disclosures of a page, in order (a Reveal reference alone is not one): where each ends and what it is for, as the
 * page writes it.
 * @param {string} html @returns {{end: number, context: string}[]}
 */
function codeRevealsOf(html) {
  return [...html.matchAll(/<details class="wb-ls-rationale wb-ls-reveal"( open)?><summary>[\s\S]*?<span>([^<]*)<span class="visually-hidden"> ([^<]*)<\/span><\/span><\/summary>[\s\S]*?<\/details>/g)]
    .filter((m) => m[2].startsWith(C.reveal.label))
    .map((m) => ({ end: /** @type {number} */ (m.index) + m[0].length, context: m[3].slice(REVEAL_FOR_BEFORE.length, m[3].length - REVEAL_FOR_AFTER.length) }));
}
/**
 * What a page's Reveal code adds (DIAGRAMS.md §6; src/lib/learning-reveals.js): beside each Reveal code a Reveal flow of its own, a closed
 * disclosure holding the link to the figure of the flow that code takes through the page's diagram (the lesson's and its investigations'
 * reveals diagram, a worked lab's own), its edges marked; its sections run scope:1, scope:2 and on. None on a page without Reveal code, and none
 * on the case study, whose Reveal code stands beside the Scenarios diagram it places.
 * @param {string} at @param {string} html @returns {{scope: string, diagram: string, count: number} | null}
 */
function pairedOn(at, html) {
  const count = codeRevealsOf(html).length;
  if (!count) return null;
  const page = pageOf(at);
  if (page === 'case') return null;
  if (page === 'analysis') return { scope: 'reveal:analysis', diagram: L.reveals, count };
  if (TABS.includes(page)) return { scope: `reveal:lesson:${L.id}:${page}`, diagram: L.reveals, count };
  const lab = LABS.find((l) => page.startsWith(`worked:${l.id}:`));
  return lab ? { scope: `reveal:lab:${lab.id}:${page.slice(`worked:${lab.id}:`.length)}`, diagram: lab.diagram, count } : null;
}

/** A diagram's flows as the figure offers them: its own, or the one flow of its edges. @param {string} diagram */
const flowsOfDiagram = (diagram) => flowsOf(/** @type {any} */ (learningDiagrams.get(diagram)).spec);
/**
 * A figure's address as the pages hold it: the diagram whose flow page it is and its query, or null (src/lib/workbench-paths.js learningFlow).
 * @param {string} at @returns {{diagram: string, query: URLSearchParams} | null}
 */
export function flowAddress(at) {
  const u = new URL(at, 'http://localhost');
  const root = paths.learningFlow(P, '');
  const diagram = u.pathname.startsWith(root) ? u.pathname.slice(root.length) : '';
  return learningDiagrams.has(diagram) ? { diagram, query: u.searchParams } : null;
}
/**
 * The placement a flow page's address names: the diagram's figure on a page of its own, for the flows and the edges in focus it carries (a
 * Reveal flow's figure, fetched when the Reveal flow first opens).
 * @param {string} at
 */
function flowPlacement(at) {
  const a = flowAddress(at);
  if (!a) return null;
  const q = readQueryValues(querySchemas['workbench-learning'], queryValidators['workbench-learning'], a.query);
  const diagram = /** @type {any} */ (learningDiagrams.get(a.diagram));
  const available = flowsOfDiagram(a.diagram).map((/** @type {{id: string}} */ f) => f.id);
  /** @param {unknown} value @param {string[]} ids */
  const declared = (value, ids) => typeof value === 'string' ? [...new Set(value.split(','))].filter((id) => ids.includes(id)) : [];
  const flows = declared(q.flows, available);
  const focus = declared(q.focus, diagram.spec.edges.map((/** @type {{id: string}} */ e) => e.id));
  const trace = typeof q.trace === 'string' && (flows.length ? flows : available).includes(q.trace) ? q.trace : undefined;
  const section = `flow:${a.diagram}`;
  return { section, diagram: a.diagram, flows: flows.length ? flows : undefined, trace, focus: focus.length ? focus : undefined, part: typeof q.part === 'string' ? q.part : figurePrefix(section), context: '', open: true };
}
/** The members a placement's figure address carries: its part, the flows when it offers a subset or another order, the trace it is fixed on, the edges in focus. @param {{diagram: string, section: string, part?: string, flows?: string[], trace?: string, focus?: string[]}} p */
function addressOf(p) {
  const all = flowsOfDiagram(p.diagram).map((x) => x.id);
  return { part: p.part ?? figurePrefix(p.section), ...(p.flows && p.flows.join() !== all.join() ? { flows: p.flows.join(',') } : {}), ...(p.trace ? { trace: p.trace } : {}), ...(p.focus?.length ? { focus: p.focus.join(',') } : {}) };
}
/** @param {URLSearchParams} q */
const entriesOf = (q) => JSON.stringify([...q.entries()].sort());
/** Whether a link's address is exactly the placement's own (its diagram's flow page, every member). @param {string | undefined} href @param {Parameters<typeof addressOf>[0]} p */
const addressHolds = (href, p) => {
  const got = href === undefined ? null : flowAddress(decode(href));
  return got !== null && got.diagram === p.diagram && entriesOf(got.query) === entriesOf(new URLSearchParams(addressOf(p)));
};
/** Whether a figure's own address carries the placement's flows, trace and focus (its part is the figure's, which a swap replaces by the one it plays under). @param {string | undefined} href @param {Parameters<typeof addressOf>[0]} p */
const figureAddressHolds = (href, p) => {
  const got = href === undefined ? null : flowAddress(decode(href));
  const want = /** @type {Record<string, string>} */ (addressOf(p));
  return got !== null && got.diagram === p.diagram && got.query.has('part') && ['flows', 'trace', 'focus'].every((k) => (got.query.get(k) ?? undefined) === want[k]);
};

/**
 * A page's Reveal flows as data, for contracts/observed/learning-reveal-flows (the owner, 2026-11-20: tests driven by the contract): what stands
 * directly after each Reveal code, and each Reveal flow beside a Reveal code: whether its figure's address carries the one flow it shows and the
 * edges it marks, the flow (its place among the diagram's flows) and the edges (sorted, so two that mark the same edges read the same).
 * @param {string} html
 */
function revealFlowsObserved(html) {
  return {
    afterCode: codeRevealsOf(html).map((r) => (/^\s*<details class="dg-reveal" data-flow-reveal[ >]/.test(html.slice(r.end)) ? 'reveal-flow' : 'other')),
    flows: revealFlows(html).flatMap((r) => {
      const a = r.link ? flowAddress(r.link.src) : null;
      if (!a || !a.query.has('focus')) return [];
      const trace = a.query.get('trace'), offered = a.query.get('flows');
      return [{ address: trace && (offered === null || offered === trace) ? 'flow-and-focus' : 'missing', flow: flowsOfDiagram(a.diagram).findIndex((x) => x.id === trace) + 1, focus: (a.query.get('focus') ?? '').split(',').sort() }];
    }),
  };
}
/**
 * Every Layout drop-down a page draws (designs/infographic-layer), for contracts/observed/learning-flow-layouts: in a figure's bar, the
 * picker it is (a select inside a form with a submit button, so a layout is reachable with no script), its options' values in order, the
 * one selected, and the order the bar stands in (the drop-down, Flat | Spatial, Dark | Light). @param {string} html
 */
export function layoutsObserved(html) {
  return [...html.matchAll(/<figcaption class="ig-cap">([\s\S]*?)<\/figcaption>/g)].map((m) => m[1]).filter((cap) => /<form class="ig-layout"/.test(cap)).map((cap) => {
    const form = /<form class="ig-layout"[^>]*>([\s\S]*?)<\/form>/.exec(cap)?.[1] ?? '';
    const select = /<select name="layout"[^>]*>([\s\S]*?)<\/select>/.exec(form)?.[1];
    const options = [...(select ?? '').matchAll(/<option value="([^"]+)"/g)].map((o) => decode(o[1]));
    const selected = /<option value="([^"]+)"[^>]* selected[ >]/.exec(select ?? '')?.[1];
    const at = /** @type {[string, number][]} */ ([['layout', cap.search(/<form class="ig-layout"/)], ['views', cap.search(/<nav class="ig-views" /)], ['themes', cap.search(/<nav class="ig-views ig-themes"/)]]);
    return {
      picker: select !== undefined && /<button type="submit"/.test(form) ? 'select-in-form' : 'other',
      options, ...(selected === undefined ? {} : { selected: decode(selected) }),
      inBar: at.filter(([, i]) => i >= 0).sort((a, b) => a[1] - b[1]).map(([k]) => k),
    };
  });
}
/**
 * Every Reveal flow a page draws: its section, whether it is open, the link it holds where its figure goes (the address the figure is
 * fetched from when it first opens, and the words of the link) and whether it holds a figure, which none does.
 * @param {string} html
 */
export function revealFlows(html) {
  return [...html.matchAll(/<details class="dg-reveal" data-flow-reveal( open)? data-section="([^"]*)">/g)].map((m) => {
    const block = whole(html.slice(/** @type {number} */ (m.index)), /<details\b/, 'details');
    const link = /<a class="ig-load" href="([^"]*)" data-ig-src="([^"]*)">([^<]*)<\/a>/.exec(block);
    return { section: decode(m[2]), open: Boolean(m[1]), html: block, holdsFigure: block.includes('data-ig-figure'), link: link ? { href: decode(link[1]), src: decode(link[2]), words: decode(link[3]) } : undefined };
  });
}
/**
 * Every figure a page draws standing open in its section: its diagram, its section and its html, from the figure to its end (a figure holds
 * the Spatial view's figure inside it).
 * @param {string} html
 */
export function figuresOf(html) {
  return [...html.matchAll(/<figure class="ig-figure[^"]*" data-ig-figure data-evidence="teaching-example" data-diagram="([^"]*)" data-section="([^"]*)"/g)].map((m) => ({
    diagram: decode(m[1]), section: decode(m[2]), html: whole(html.slice(/** @type {number} */ (m.index)), /<figure\b/, 'figure'),
  }));
}
/** The figure's own start tag's attributes, and a figure's html without the data its scripts read. @param {string} h */
const rootOf = (h) => attrsOf(startOf(h, /^<figure[^>]*/));
/** @param {string} h */
const bareOf = (h) => h.replace(/\sdata-(?:ig|sl)-data='[^']*'/g, '');

/**
 * What a placed diagram draws, measured from the content against the standard, on the figure that is the layer's (src/views/workbench/infographic-figure.js):
 *   placed     the figure stands as placed: its root names its diagram, section and part, its address carries the flows, the trace and the edges
 *              in focus the placement gives, and the placement's sentence stands above the drawing (or its slot does)
 *   described  an image with its own title and description (the diagram's own, else the engine's, which names every node), labeled a teaching
 *              example and animated, with no style of its own
 *   flows      one Trace chip per offered flow in order, the fixed trace current, when several are offered; none for one; every part says which flows it lies on
 *   motion     the pool of dots as wide as the widest step, each with its trail, a route for every edge, the Still control and the reduced-motion rule
 *   text       the text version names every group, every offered flow's steps in order, every note, the edges in focus marked, the placement's
 *              extra last, and the legend says what each kind of line and outline means; the edges in focus draw their marks
 * @param {{section: string, diagram: string, flows?: string[], trace?: string, focus?: string[], part?: string, extra?: boolean, note?: string}} p @param {string} h the figure's html
 * @returns {{placed: boolean, described: boolean, flows: boolean, motion: boolean, text: boolean}}
 */
export function figureFacts(p, h) {
  const diagram = /** @type {any} */ (learningDiagrams.get(p.diagram));
  const spec = diagram.spec;
  const flows = flowsOf(spec);
  const offered = p.flows ? p.flows.map((id) => flows.find((/** @type {any} */ x) => x.id === id)) : flows;
  const current = p.trace ?? offered[0].id;
  const part = p.part ?? figurePrefix(p.section);
  /** @param {string} id */
  const label = (id) => spec.nodes.find((/** @type {any} */ n) => n.id === id).label;
  const escaped = escapeHtml;
  const bare = bareOf(h);
  const svg = whole(bare, /<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/, 'svg');
  const ids = /aria-labelledby="([^"]+) ([^"]+)"/.exec(svg);
  const desc = ids ? textOf((new RegExp(`<desc id="${ids[2]}">([\\s\\S]*?)</desc>`).exec(svg) ?? [])[1] ?? '') : '';
  const cap = element(bare, /<figcaption class="ig-cap">/, 'figcaption');
  const root = rootOf(h);
  const text = element(bare, /<details class="ig-text">/, 'details');
  const said = textOf(text);
  const chips = [...bare.matchAll(/<a class="ig-trace" href="[^"]*" data-ig-trace="([^"]*)"( aria-current="true")?>([^<]*)<\/a>/g)];
  const marked = p.focus ?? [];

  const placed = root['data-evidence'] === 'teaching-example' && root['data-diagram'] === p.diagram && root['data-section'] === p.section && root['data-ig-part'] === part
    && figureAddressHolds(root['data-ig-href'], p)
    && (p.note === undefined
      ? /<\/figcaption>\s*<span data-ig-slot="note" hidden><\/span>/.test(bare)
      : /<\/figcaption>\s*<p class="ig-note-place" data-ig-own="note">/.test(bare) && textOf(element(bare, /<p class="ig-note-place" data-ig-own="note">/, 'p')) === p.note);

  const described = Boolean(ids) && ids?.[1] === `${part}-title` && /role="img"/.test(svg) && svg.includes(`<title id="${ids?.[1]}">${escaped(spec.title)}</title>`)
    && desc.length > 0 && (spec.description === undefined ? spec.nodes.every((/** @type {any} */ n) => desc.includes(n.label)) : desc === spec.description) && !/<style[\s>]|\sstyle=/.test(bare)
    && cap.includes(`<span class="ig-tag">${escaped(IW.tag)}</span><span class="ig-title">${escaped(spec.title)}</span>`) && cap.includes(`<span class="ig-meta">${IW.animated}</span>`);

  const parts = [...bare.matchAll(/data-ig-on="([^"]*)"/g)].flatMap((m) => m[1].split(' ').filter(Boolean));
  const flowsHold = offered.length > 1
    ? chips.length === offered.length && offered.every((/** @type {any} */ x, /** @type {number} */ i) => chips[i][1] === x.id && Boolean(chips[i][2]) === (x.id === current) && decode(chips[i][3]) === x.label)
      && parts.length > 0 && parts.every((id) => offered.some((/** @type {any} */ x) => x.id === id))
    : chips.length === 0;

  // The pool of dots is as wide as the widest step any offered flow takes, each dot with its trail; every edge has the route its dots run.
  const steps = offered.flatMap((/** @type {any} */ x) => /** @type {any} */ (diagram.steps.flows.find((/** @type {any} */ f) => f.id === x.id)).steps);
  const heads = (svg.match(/data-ig-trail="0"/g) ?? []).length;
  const trail = jsonAttributes(h, 'data-ig-data')[0]?.dot?.count;
  const motion = heads === Math.max(1, ...steps.map((/** @type {unknown[]} */ s) => s.length)) && typeof trail === 'number' && (svg.match(/data-ig-dot="/g) ?? []).length === heads * (trail + 1)
    && (svg.match(/<g class="ig-motion" aria-hidden="true">/g) ?? []).length === 1 && spec.edges.every((/** @type {any} */ e) => svg.includes(` data-ig-route="${e.id}"`))
    && bare.includes(`<label class="ig-still"><input type="checkbox" data-ig-still> ${escaped(IW.stop)}</label>`) && bare.includes(`<span class="ig-hint">${escaped(IW.hint)}</span>`);

  // An edge in focus draws its marked parts, every other edge hides them.
  const links = [...svg.matchAll(/<g data-ig-link="([^"]*)"/g)].map((m) => ({ id: decode(m[1]), html: whole(svg.slice(/** @type {number} */ (m.index)), /<g\b/, 'g') }));
  const focusHolds = links.every((l) => {
    const parts = [...l.html.matchAll(/<[^>]*class="ig-focus"[^>]*>/g)];
    return marked.includes(l.id) ? parts.length > 0 && parts.every((x) => !x[0].includes('visibility="hidden"')) : parts.every((x) => x[0].includes('visibility="hidden"'));
  }) && marked.every((id) => links.some((l) => l.id === id));
  const stepSaid = (/** @type {string} */ id) => { const e = spec.edges.find((/** @type {any} */ y) => y.id === id); return IW.step.replace('{from}', label(e.from)).replace('{to}', label(e.to)); };
  const legend = element(bare, /<div class="dg-legend">/, 'div');
  const edgeMeans = [...new Set(spec.edges.map((/** @type {any} */ e) => e.means))], groupMeans = [...new Set(spec.groups.map((/** @type {any} */ g) => g.means))];
  const textHolds = text.length > 0 && spec.groups.every((/** @type {any} */ g) => said.includes(g.label) && g.nodes.every((/** @type {string} */ n) => said.includes(label(n)))) && (spec.notes ?? []).every((/** @type {any} */ n) => said.includes(n.label))
    && (text.match(/<ol class="ig-text-steps">/g) ?? []).length === offered.length
    && offered.every((/** @type {any} */ x) => (flows.length < 2 || said.includes(x.label)) && x.edges.every((/** @type {string} */ id) => said.includes(stepSaid(id))))
    // A diagram of several flows names each offered one, in the placement's order.
    && same([...text.matchAll(/<p class="ig-text-flow"><b>([^<]*)<\/b><\/p>/g)].map((m) => decode(m[1])), flows.length > 1 ? offered.map((/** @type {any} */ x) => x.label) : [])
    && (text.match(/<mark class="dg-mark">/g) ?? []).length === marked.length && (marked.length === 0) === ((text.match(/<li class="dg-focus">/g) ?? []).length === 0)
    && /(<div data-ig-own="extra">[\s\S]*<\/div>|<span data-ig-slot="extra" hidden><\/span>)\s*<\/div><\/details>$/.test(text)
    && text.includes(p.extra ? '<div data-ig-own="extra">' : '<span data-ig-slot="extra" hidden></span>')
    && legend !== '' && textOf(legend).includes(IW.meaningsHeading) && textOf(legend).includes(IW.groupsHeading) && (legend.match(/<li>/g) ?? []).length === edgeMeans.length + groupMeans.length
    && edgeMeans.every((m) => textOf(legend).includes(IW.meanings.edges[/** @type {string} */ (m)])) && groupMeans.every((m) => textOf(legend).includes(`${IW.meanings.groups[/** @type {string} */ (m)].word} ${IW.meanings.groups[/** @type {string} */ (m)].says}`))
    && focusHolds;
  return { placed, described, flows: flowsHold, motion, text: textHolds };
}

/* ------------------------------------------------------------------ the Spatial view */

/** The scripts and stylesheets a page that draws a figure loads: the shared 3D engine, the scene layer's clock and runtime, then the infographic layer's, after the workbench's own. */
const FIGURE_SCRIPTS = [SPATIAL_ENGINE, TIMELINE_SCRIPT, SCENE_SCRIPT, INFOGRAPHIC_SCRIPT];
const FIGURE_STYLES = [INFOGRAPHIC_STYLES, SCENE_STYLES];
/** Data a page carries in a single-quoted attribute has only its ampersands and apostrophes escaped. @param {string} s */
const unescapeJson = (s) => s.replace(/&(amp|#39);/g, (_, c) => (c === 'amp' ? '&' : "'"));
/**
 * The JSON a block of html carries in each attribute of this name, in order; text that is not JSON is kept as it is, so the contract
 * it is observed against refuses it. @param {string} html @param {string} name @returns {any[]}
 */
export const jsonAttributes = (html, name) => [...html.matchAll(new RegExp(`\\s${name}='([^']*)'`, 'g'))].map((m) => {
  const text = unescapeJson(m[1]);
  try { return JSON.parse(text); } catch { return text; }
});
/** The attributes of one start tag, by name (a boolean attribute is ''). @param {string} tag @returns {Record<string, string>} */
const attrsOf = (tag) => Object.fromEntries([...tag.replace(/^<[\w-]+/, '').matchAll(/\s([\w-]+)(?:="([^"]*)")?/g)].map((m) => [m[1], decode(m[2] ?? '')]));
/** Whether a start tag (or '') carries exactly these attribute values. @param {string} tag @param {Record<string, string>} want */
const carries = (tag, want) => { const a = attrsOf(tag); return tag !== '' && Object.entries(want).every(([k, v]) => a[k] === v); };
/** Every start tag of a block of html matching a pattern, with its attributes and where it stands. @param {string} html @param {RegExp} pattern */
const tagsOf = (html, pattern) => [...html.matchAll(pattern)].map((m) => ({ attrs: attrsOf(m[0]), at: /** @type {number} */ (m.index) }));
/** The first start tag of a block of html matching a pattern, or ''. @param {string} html @param {RegExp} pattern */
const startOf = (html, pattern) => pattern.exec(html)?.[0] ?? '';
/** @param {unknown} a @param {unknown} b */
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** A diagram's flows as the layout draws them: its own, or the one flow of its edges. @param {any} spec */
const flowsOf = (spec) => spec.flows ?? [{ id: 'flow', label: spec.title, edges: spec.flow ?? spec.edges.map((/** @type {any} */ e) => e.id) }];

/**
 * What a figure carries for the Spatial view, measured against the content, the diagram's spec and its scene map, never typed:
 *   switch  Flat | Spatial and Dark | Light stand in the figure's head as links, in the layer's words, Flat and the theme drawn current; the Spatial view
 *           stays hidden until the script that can draw it turns it on, so without the script the figure is the animated drawing
 *   parts   every group, node and note of the diagram is a thing of the drawing and every edge a link of it, and nothing else is named but the canvas and the title
 *   view    the figure's data names the diagram's flows, and its scene the groups, nodes (each as the kind of object its scene map names), notes, edges and flows
 *   scene   a pill for each group and node, a chip for each node and note in the components list, the camera tools in order (Top view, Tilted view, Zoom
 *           out, Zoom in, Fit, Expand), the time controls, the card of each thing with its facts (Inside, Note, On these flows) and its links, the keys
 * @param {{section: string, diagram: string, flows?: string[], trace?: string}} p @param {string} h the figure's html
 * @returns {{switch: boolean, parts: boolean, view: boolean, scene: boolean}}
 */
export function spatialFacts(p, h) {
  const spec = /** @type {any} */ (learningDiagrams.get(p.diagram)).spec;
  const flows = flowsOf(spec);
  const offered = p.flows ? p.flows.map((id) => flows.find((/** @type {any} */ x) => x.id === id)) : flows;
  const bare = bareOf(h);
  const svg = whole(bare, /<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/, 'svg');
  const root = rootOf(h);
  const kinds = sceneOf(p.diagram);
  /** @param {string} id */
  const nodeOf = (id) => spec.nodes.find((/** @type {any} */ n) => n.id === id);
  /** @param {any} g */
  const groupOfNode = (g) => spec.groups.find((/** @type {any} */ x) => x.nodes.includes(g));
  const noteThing = (/** @type {any} */ n) => `${n.node}-note`;

  // The switches: Flat | Spatial and the theme.
  const cap = element(bare, /<figcaption class="ig-cap">/, 'figcaption');
  const views = element(cap, /<nav class="ig-views" /, 'nav');
  const viewLinks = tagsOf(views, /<a [^>]*data-ig-view="[^"]*"[^>]*>/g);
  const themes = element(cap, /<nav class="ig-views ig-themes" /, 'nav');
  const themeLinks = tagsOf(themes, /<a [^>]*data-ig-theme="[^"]*"[^>]*>/g);
  const textsOf = (/** @type {string} */ block) => [...block.matchAll(/<a [^>]*>([\s\S]*?)<\/a>/g)].map((m) => textOf(m[1]));
  const themeList = infographicLayer.layer.themes.list;
  const switchHolds = carries(startOf(views, /<nav [^>]*>/), { 'aria-label': IW.views }) && viewLinks.length === 2
    && same(viewLinks.map((l) => [l.attrs['data-ig-view'], l.attrs['aria-current']]), [['flat', 'page'], ['spatial', undefined]]) && same(textsOf(views), [SP.flat, SP.spatial])
    && new URL(viewLinks[1].attrs.href, 'http://localhost').searchParams.get('view') === 'spatial'
    && (bare.match(/<div class="ig-spatial" data-ig-spatial hidden>/g) ?? []).length === 1
    && carries(startOf(themes, /<nav [^>]*>/), { 'aria-label': IW.theme }) && same(themeLinks.map((l) => [l.attrs['data-ig-theme'], l.attrs['aria-current']]), themeList.map((/** @type {any} */ t) => [t.id, t.id === root['data-theme'] ? 'page' : undefined]))
    && same(textsOf(themes), themeList.map((/** @type {any} */ t) => t.label));

  // The named parts: every group, node and note once at least, every edge, and nothing else but the canvas and the title.
  const things = new Set([...svg.matchAll(/data-ig-thing="([^"]*)"/g)].map((m) => decode(m[1])));
  const drawnLinks = new Set([...svg.matchAll(/<g data-ig-link="([^"]*)"/g)].map((m) => decode(m[1])));
  const required = ['canvas', ...spec.groups.map((/** @type {any} */ g) => `${g.id}--group`), ...spec.nodes.map((/** @type {any} */ n) => n.id), ...(spec.notes ?? []).map(noteThing)];
  const known = new Set([...required, 'title', ...spec.edges.filter((/** @type {any} */ e) => e.label).map((/** @type {any} */ e) => `${e.id}-label`)]);
  const partsHold = required.every((id) => things.has(id)) && [...things].every((id) => known.has(id))
    && same([...drawnLinks].sort(), spec.edges.map((/** @type {any} */ e) => e.id).sort());

  // The data: the figure's flows and where its things stand, and the scene's groups, nodes (each as the kind its scene map names), notes, edges and flows.
  const own = jsonAttributes(h, 'data-ig-data'), spatial = jsonAttributes(h, 'data-sl-data');
  const scene = spatial.length === 1 ? spatial[0].scene : undefined;
  const viewHolds = own.length === 1 && typeof own[0] === 'object' && scene !== undefined && typeof scene === 'object' && !bare.includes('class="ig-found"')
    && same(own[0].flows.map((/** @type {any} */ x) => [x.id, x.label]), offered.map((/** @type {any} */ x) => [x.id, x.label])) && own[0].trace === (p.trace ?? offered[0].id)
    && spec.nodes.every((/** @type {any} */ n) => own[0].things[n.id] !== undefined && scene.things.some((/** @type {any} */ t) => t.id === n.id && t.object === kinds[n.id] && t.label === n.label))
    && spec.groups.every((/** @type {any} */ g) => scene.things.some((/** @type {any} */ t) => t.id === `${g.id}--group` && t.label === g.label))
    && (spec.notes ?? []).every((/** @type {any} */ n) => scene.things.some((/** @type {any} */ t) => t.id === noteThing(n) && JSON.stringify(t.faces).includes(JSON.stringify(n.label).slice(1, -1))))
    && same(scene.links.map((/** @type {any} */ l) => [l.id, l.from, l.to, l.label]).sort(), spec.edges.map((/** @type {any} */ e) => [e.id, e.from, e.to, e.label?.text]).sort())
    // The scene offers the traces as a choice when there are several; one trace is no choice.
    && same((scene.choices?.[0]?.options ?? []).map((/** @type {any} */ o) => o.id), offered.length > 1 ? offered.map((/** @type {any} */ x) => x.id) : [])
    && spec.edges.every((/** @type {any} */ e) => svg.includes(` data-ig-route="${e.id}"`));

  // The scene's words and controls, in the scene layer's own and the learning copy's.
  const SW = SC.layer.words;
  /** @param {RegExp} pattern @param {number} n the groups to keep */
  const rows = (pattern, n) => [...bare.matchAll(pattern)].map((m) => m.slice(1, n + 1).map((x) => decode(x ?? '')));
  const pills = rows(/<button type="button" class="sl-pill" data-sl-label="([^"]*)" aria-pressed="false" hidden>([^<]*)<\/button>/g, 2);
  const chips = rows(/<button type="button" class="sl-chip" data-sl-chip="([^"]*)" aria-pressed="false">([^<]*)<\/button>/g, 2);
  const bar = element(bare, /<div class="sl-toolbar"/, 'div');
  const camera = tagsOf(bar, /<button [^>]*data-sl-tool="[^"]*"[^>]*>/g);
  const time = tagsOf(bar, /<button [^>]*data-sl-time="[^"]*"[^>]*>/g);
  const cameraWords = { top: SP.top, tilted: SP.tilted, 'zoom-out': SP.zoomOut, 'zoom-in': SP.zoomIn, fit: SP.fit, expand: SP.expand };
  const policyTime = SC.layer.controls.time.map((/** @type {any} */ c) => c.id);
  const timeIds = time.map((t) => t.attrs['data-sl-time']);
  const keys = element(bare, /<details class="sl-keys"/, 'details');
  /** The rows of a thing's card, a link list as its items. @param {string} id */
  const cardRows = (id) => {
    const card = element(bare, new RegExp(`<section class="sl-part" data-sl-part="${id}" hidden>`), 'section');
    return { card, rows: [...card.matchAll(/<dt>([^<]*)<\/dt><dd>([\s\S]*?)<\/dd>/g)].map((m) => [decode(m[1]), m[2].includes('<ul class="sl-links">') ? [...m[2].matchAll(/<li>([\s\S]*?)<\/li>/g)].map((x) => textOf(x[1])) : textOf(m[2])]) };
  };
  /** What a node's card says: its group, its notes, the flows it lies on, the edges in and out. @param {any} n */
  const expectedRows = (n) => {
    const g = groupOfNode(n.id), notes = (spec.notes ?? []).filter((/** @type {any} */ x) => x.node === n.id).map((/** @type {any} */ x) => x.label);
    const on = offered.filter((/** @type {any} */ x) => x.edges.some((/** @type {string} */ id) => { const e = spec.edges.find((/** @type {any} */ y) => y.id === id); return e.from === n.id || e.to === n.id; }));
    const way = (/** @type {'from' | 'to'} */ end, /** @type {any} */ e) => (e.label ? SW.link.replace('{thing}', nodeOf(e[end]).label).replace('{label}', e.label.text) : nodeOf(e[end]).label);
    const into = spec.edges.filter((/** @type {any} */ e) => e.to === n.id), out = spec.edges.filter((/** @type {any} */ e) => e.from === n.id);
    return [
      ...(g ? [[SP.inside, [g.label, g.detail].filter(Boolean).join(' ')]] : []), ...(notes.length ? [[SP.note, notes.join(' ')]] : []),
      ...(offered.length > 1 && on.length ? [[SP.onFlows, on.map((/** @type {any} */ x) => x.label).join(', ')]] : []),
      ...(into.length ? [[SW.takesIn, into.map((/** @type {any} */ e) => way('from', e))]] : []), ...(out.length ? [[SW.sendsOut, out.map((/** @type {any} */ e) => way('to', e))]] : []), [SW.now, SW.idle],
    ];
  };
  const cardsHold = spec.nodes.every((/** @type {any} */ n) => {
    const { card, rows: got } = cardRows(n.id);
    const type = SC.catalog[kinds[n.id]];
    return type !== undefined && card.includes(`<p class="sl-card-kind">${escapeHtml(SW.kind.replace('{kind}', type.label))}</p>`) && card.includes(`<h2>${escapeHtml(n.label)}</h2>`) && textOf(card).includes(type.meaning) && same(got, expectedRows(n));
  }) && (spec.notes ?? []).every((/** @type {any} */ n) => same(cardRows(noteThing(n)).rows, [[SW.now, SW.idle]]));
  const sceneHolds = same(pills, [...spec.groups.map((/** @type {any} */ g) => [`${g.id}--group`, g.label]), ...spec.nodes.map((/** @type {any} */ n) => [n.id, n.label])])
    && same(chips, [...spec.nodes.map((/** @type {any} */ n) => [n.id, n.label]), ...(spec.notes ?? []).map((/** @type {any} */ n) => [noteThing(n), n.label])])
    && carries(startOf(bare, /<ul class="sl-chips"[^>]*>/), { 'aria-label': SP.components })
    && bare.includes(`<canvas class="sl-canvas" data-sl-canvas role="img" aria-label="${escapeHtml(SW.scene)}"></canvas>`)
    && carries(startOf(bar, /<div class="sl-toolbar"[^>]*>/), { role: 'toolbar', 'aria-label': SW.camera })
    && same(camera.map((t) => [t.attrs['data-sl-tool'], t.attrs['aria-label'], t.attrs.title, 'aria-pressed' in t.attrs]), Object.entries(cameraWords).map(([k, w]) => [k, w, w, ['top', 'tilted', 'expand'].includes(k)]))
    && same(camera.map((t) => t.attrs['data-sl-tool']), SC.layer.controls.camera.map((/** @type {any} */ c) => c.id))
    && time.length > 0 && same(timeIds, policyTime.filter((/** @type {string} */ id) => timeIds.includes(id))) && timeIds.includes('play') && timeIds.includes('restart')
    && time.every((t) => t.attrs['aria-label'] === SC.layer.controls.time.find((/** @type {any} */ c) => c.id === t.attrs['data-sl-time']).label)
    && /<p class="sl-clock" data-sl-clock aria-live="off"><\/p>/.test(bare) && bare.includes('<p class="sl-chapter" data-sl-chapter aria-live="polite" hidden></p>')
    && bare.includes(`<figcaption class="sl-hint">${escapeHtml(SW.hint)}</figcaption>`)
    && keys.length > 0 && textOf(element(keys, /<summary>/, 'summary')) === SP.keys
    && same([...keys.matchAll(/<dt>([^<]*)<\/dt><dd>([^<]*)<\/dd>/g)].map((m) => [decode(m[1]), decode(m[2])]), SP.keyList.map((/** @type {any} */ k) => [k.key, k.does]))
    && cardsHold;
  return { switch: switchHolds, parts: partsHold, view: viewHolds, scene: sceneHolds };
}

/**
 * What a page loads for the figures it draws: when it draws a figure, or holds a Reveal flow's link to one, the shared 3D engine, the scene layer's
 * clock and runtime and the infographic layer's (each once, deferred, in that order, after the workbench's own) and their two stylesheets; when it
 * draws none, none of them. No page loads the retired Spatial view of the studio's own figure. @param {string} html the page
 */
export function loadsHold(html, interactiveFigures = false) {
  const drawn = interactiveFigures || /<(?:figure|a) [^>]*\bdata-ig-(?:figure|src)\b/.test(html);
  const scripts = tagsOf(html, /<script[^>]*\ssrc="[^"]*"[^>]*>/g).map((s) => ({ src: s.attrs.src.split('?')[0], defer: 'defer' in s.attrs, at: s.at }));
  const sheets = hrefs(html).map((x) => x.split('?')[0]);
  const base = scripts.find((s) => s.src === '/js/workbench.js');
  const retired = !html.includes('data-sp-catalog') && !html.includes('data-sp-view') && scripts.every((s) => !s.src.endsWith('/workbench-spatial.js'));
  if (!drawn) return retired && FIGURE_SCRIPTS.every((src) => scripts.every((s) => s.src !== src)) && FIGURE_STYLES.every((x) => !sheets.includes(x));
  const mine = FIGURE_SCRIPTS.map((src) => scripts.filter((s) => s.src === src));
  return retired && base !== undefined && mine.every((m) => m.length === 1 && m[0].defer && m[0].at > base.at) && mine.every((m, i) => i === 0 || m[0].at > mine[i - 1][0].at)
    && FIGURE_STYLES.every((x) => sheets.filter((s) => s === x).length === 1);
}

/**
 * The stylesheet a page that draws a diagram loads declares the face the diagrams are measured in (normal and italic, from files the app
 * serves); the figure's own stylesheet shows the part off the picked trace dimmed, hides the motion when it is stopped and under reduced motion;
 * and every drawing on the page is in the theme's family. @param {string} html
 */
export function fontAndRulesHold(html) {
  /** @param {string} style */
  const face = (style) => new RegExp(`@font-face\\{font-family:${diagramKit.metrics.family};font-style:${style};[^}]*url\\('([^']+)'\\)`).exec(css);
  const files = ['normal', 'italic'].map((s) => face(s)?.[1]);
  const families = [...html.matchAll(/<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"[^>]*? font-family="([^"]*)"/g)].map((m) => decode(m[1]));
  return hrefs(html).some((x) => x.split('?')[0] === STYLESHEET) && hrefs(html).some((x) => x.split('?')[0] === INFOGRAPHIC_STYLES)
    && files.every((x) => x !== undefined && fs.existsSync(path.join(PUBLIC_DIR, x)))
    && diagramKit.theme.font.family.startsWith(diagramKit.metrics.family) && families.every((f) => f.startsWith(diagramKit.metrics.family))
    && figureCss.includes('@media (prefers-reduced-motion:reduce){.ig-motion{display:none}') && figureCss.includes('.ig-figure.is-still .ig-motion{display:none}') && figureCss.includes('.ig-part.is-off{opacity:var(--ig-dim');
}

/**
 * Measure a workspace's open figures against its bound declarations. The figure runtime
 * is available from the first render so the form can reveal figures in place.
 * @param {any} entry @param {string} at @param {string} markup
 */
export function workspacePageHolds({ route, placement, provenance }, at, markup) {
  const href = paths.learningWorkspace(placement.project, route);
  const url = new URL(at, 'http://localhost');
  const workspace = workspaceLayer.workspaces[placement.workspace];
  const theme = url.searchParams.get('theme') ?? workspace.theme ?? workspaceLayer.layer.themes.default;
  const inputs = Object.fromEntries(url.searchParams);
  const { figures: placed } = renderWorkspace(workspaceLayer, placement.workspace, { inputs, theme });
  const body = whole(markup, /<div class="wb-view"/, 'div');
  const top = whole(markup, /<header class="wb-top"/, 'header');
  const figures = figuresOf(body);
  const addresses = figures.map((figure) => rootOf(figure.html)['data-ig-href']?.split('?')[0]);
  return textOf(markup).includes(provenance) && markup.includes(`<html lang="en" data-theme="${theme}">`) &&
    body.includes('data-ws-view') && (!placement.caseStudy || hrefs(top).includes(paths.learningCaseStudy(placement.project, placement.caseStudy))) &&
    same(addresses, placed.map((figure) => `${href}/figures/${figure.id}`)) &&
    (body.match(/ data-ig-figure\b/g) ?? []).length === placed.length &&
    figures.every(({ html }) => html.includes('data-ig-view="flat"') && html.includes('data-ig-view="spatial"') && html.includes('data-sl-figure')) &&
    loadsHold(markup, true);
}

/**
 * The figure facts one page holds (the observation tests' diagrams and Spatial view facts, and the unit test's before a push): every placement the
 * page has, drawn open in the page or as a Reveal flow's link to its figure, once and as placed; every Reveal flow beside a Reveal code, its link
 * carrying the flow its code takes and the edges it marks; the figure of a flow page, as placed; what the page loads and the font and rules its
 * drawings stand on. Each fact of observed/learning-studio is held by every page it measures. @param {string} at the page's address @param {string} markup
 * @returns {{facts: Record<string, boolean>, red: string[]}} the facts, and what each that is red was measuring
 */
export function figurePageFacts(at, markup) {
  /** @type {Record<string, boolean>} */
  const facts = {};
  /** @type {string[]} */
  const red = [];
  /** @param {string} name @param {boolean} holds @param {string} what */
  const hold = (name, holds, what) => { facts[name] = (facts[name] ?? true) && holds; if (!holds) red.push(`${name}: ${what}`); };
  const onFlowPage = flowPlacement(at);
  const here = onFlowPage ? [onFlowPage] : placements.filter((p) => p.page === pageOf(at));
  const beside = pairedOn(at, markup);
  const figures = figuresOf(markup), reveals = revealFlows(markup);
  const open = here.filter((p) => p.open), closed = here.filter((p) => !p.open);
  hold('diagramsPlaced', figures.length === open.length && (markup.match(/data-ig-figure/g) ?? []).length === figures.length
    && reveals.length === closed.length + (beside?.count ?? 0) && reveals.every((r) => !r.open && !r.holdsFigure)
    && revealsOf(markup).every((r) => r.figures.every((x) => !x.includes('data-ig-figure'))), `${at}: ${figures.length} open figures of ${open.length}, ${reveals.length} Reveal flows of ${closed.length + (beside?.count ?? 0)}`);
  for (const p of open) {
    const x = figures.find((y) => y.section === p.section);
    const measured = x && x.diagram === p.diagram ? { ...figureFacts(p, x.html), ...spatialFacts(p, x.html) } : { placed: false, described: false, flows: false, motion: false, text: false, switch: false, parts: false, view: false, scene: false };
    for (const k of /** @type {const} */ (['placed', 'described', 'flows', 'motion', 'text'])) hold(k === 'placed' ? 'diagramsPlaced' : `diagrams${k[0].toUpperCase()}${k.slice(1)}`, measured[k], `${at}: ${p.section}`);
    for (const k of /** @type {const} */ (['switch', 'parts', 'view', 'scene'])) hold(`spatial${k[0].toUpperCase()}${k.slice(1)}`, measured[k], `${at}: ${p.section}`);
  }
  for (const p of closed) {
    const r = reveals.find((y) => y.section === p.section);
    const summary = r ? textOf(r.html.slice(0, r.html.indexOf('</summary>'))) : '';
    hold('diagramsPlaced', r !== undefined && r.link !== undefined && r.link.href === r.link.src && r.link.words === IW.openFigure && addressHolds(r.link.src, p)
      && summary.includes(G.reveal) && summary.includes(G.revealFor.replace('{context}', p.context)), `${at}: the Reveal flow of ${p.section}`);
  }
  // A Reveal flow beside each Reveal code: its figure is the page's diagram, of the one flow its code takes and the edges it marks.
  for (let k = 1; beside && k <= beside.count; k += 1) {
    const section = `${beside.scope}:${k}`;
    const r = reveals.find((y) => y.section === section);
    const a = r?.link ? flowAddress(r.link.src) : null;
    const trace = a?.query.get('trace') ?? '', focus = (a?.query.get('focus') ?? '').split(',');
    const flow = flowsOfDiagram(beside.diagram).find((x) => x.id === trace);
    hold('diagramsPlaced', r !== undefined && r.link !== undefined && r.link.href === r.link.src && r.link.words === IW.openFigure && a !== null && a.diagram === beside.diagram
      && entriesOf(a.query) === entriesOf(new URLSearchParams({ part: figurePrefix(section), ...(a.query.has('flows') ? { flows: trace } : {}), trace, focus: focus.join(',') }))
      && flow !== undefined && focus.length > 0 && focus.every((id) => flow.edges.includes(id)), `${at}: the Reveal flow beside the Reveal code ${k} (${section})`);
  }
  hold('spatialCatalog', loadsHold(markup), `${at}: what the page loads`);
  if (here.length || beside) hold('diagramsFont', fontAndRulesHold(markup), `${at}: the font and the rules`);
  return { facts, red };
}

/** The addresses of the figures a page's Reveal flows fetch when they first open, in page order. @param {string} markup */
export const figureAddresses = (markup) => revealFlows(markup).flatMap((r) => (r.link ? [r.link.src] : []));

/**
 * The pages that draw figures, one of each kind of placement (a course page with its modules' Reveal flows, the lesson's Explore and the tabs
 * with Reveal code, a worked lab's Explore and a tab with Reveal code, a taught module's lesson, the case study, the modernization lab and an
 * investigation of the lesson's file), as the studio links them.
 */
export function figurePages() {
  const lab = LABS.find((l) => l.diagram);
  const taught = learningModules[0];
  return [
    ['a course page with its modules\' Reveal flows', paths.learningCourse(P, R.id)],
    ['the lesson\'s Explore', LESSON],
    ['the lesson\'s Predict, with Reveal code', paths.withQuery(LESSON, { tab: 'predict' })],
    ['the lesson\'s Compare, with Reveal code', paths.withQuery(LESSON, { tab: 'compare' })],
    ...(lab ? [['a worked lab\'s Explore', labAt(lab)], ['a worked lab\'s Predict, with Reveal code', labAt(lab, 'predict')]] : []),
    ...(taught ? [['a taught module\'s lesson', paths.learningLesson(P, taught.course, taught.slug)]] : []),
    ['the case study', CASE],
    ['the modernization lab', paths.learningLab(P, K.lab.id)],
    ['an investigation of the lesson\'s file', paths.learningAnalysis(P, R.id, nameOf(R.analyses[0].file))],
  ];
}



/**
 * Views that record what they draw. @param {(key: string, ctx: any) => void} [record]
 */
export function learningViews(record) {
  const real = defaultViewLoader();
  return {
    /** @param {string} key */
    loadView: async (key) => {
      const mod = await real(key);
      if (!record || !key.startsWith('workbench-')) return mod;
      return { ...mod, default: (/** @type {any} */ ctx) => { record(key, ctx); return mod.default(ctx); } };
    },
  };
}

/**
 * Walk the studio, measuring the screen facts as it goes.
 * @param {{
 *   t: import('node:test').TestContext,
 *   boot: (t: import('node:test').TestContext, opts?: any) => Promise<any>,
 *   bootOpts: Record<string, unknown>,
 *   fetchFor: (app: any) => (label: string, req: import('./server-harness.js').RequestOptions) => Promise<any>,
 * }} o
 */
async function drive({ t, boot, bootOpts, fetchFor }) {
  const { app, fake } = await bootIdentity(t, boot, { roles: ['workbench'], boot: bootOpts });
  const { cookie } = await signIn(app);
  const b = workbenchBrowser(app, fetchFor(app), { cookie });
  /** @param {string} label @param {string} at @param {number} [status] */
  /** Every page the walk fetched, by address, for the facts about where diagrams are drawn. @type {Map<string, string>} */
  const pages = new Map();
  const get = async (label, at, status = 200) => {
    const res = await b.get(label, at.split('#')[0]);
    assert.equal(res.status, status, `${label}: status`);
    if (status === 200) pages.set(at.split('#')[0], res.text);
    return res;
  };
  const admissionsBefore = fake.admissions.length;
  /** @type {Record<string, boolean>} */
  const facts = {};
  /** A fact holds only if every measurement of it holds. @param {string} name @param {boolean} holds */
  const fact = (name, holds) => { if (!holds && process.env.LDEBUG) console.error('RED', name, (new Error().stack ?? '').split('\n')[2].trim()); facts[name] = (facts[name] ?? true) && holds; };
  /** Where terms carried tooltips, and where lesson notes and compound terms were drawn. */
  const surfaces = { explore: 0, tabs: 0, reader: 0, document: 0, analysis: 0, notes: 0, compound: 0 };
  /** Measure a page's code tooltips. @param {string} html @param {keyof typeof surfaces} [where] */
  const tooltips = (html, where) => {
    const h = hintsOf(html);
    fact('tooltipsResolved', h.resolved);
    fact('tooltipCoverage', h.coverage);
    fact('tooltipKeyboard', h.keyboard);
    if (where) surfaces[where] += h.terms;
    surfaces.notes += h.notes;
    surfaces.compound += h.compound;
  };

  // The project's page: its Learning card links the catalog.
  const project = await get('the project page', paths.project(P));
  fact('entryFromProject', hrefs(project.text).includes(paths.learning(P)));

  /** On every studio page: the sidebar lists the studio's entries under the project, exactly the page's own current (or
   * the course as the location of the lesson and the reader), and the palette's Learning Studio group comes after Go to.
   * @param {string} html @param {string} entry @param {boolean} [inside] */
  const frame = (html, entry, inside = false) => {
    const side = element(html, /<nav class="wb-ls-side"/, 'nav');
    const rows = [...side.matchAll(/<a class="wb-ls-side-row" href="([^"]*)"([^>]*)>/g)];
    const all = [entryHrefs.catalog, ...entryHrefs.inside, ...entryHrefs.practice];
    fact('entryFromProject', rows.length === all.length);
    const current = rows.filter((r) => /aria-current=/.test(r[2]));
    const own = entry === 'catalog' ? entryHrefs.catalog : entry === 'path' ? entryHrefs.inside[0] : entry === 'course' ? paths.learningCourse(P, R.id) : entry.startsWith('course:') ? paths.learningCourse(P, entry.slice('course:'.length))
      : entry.startsWith('workspace:') ? paths.learningWorkspace(P, entry.slice('workspace:'.length))
        : { cases: entryHrefs.practice[0], lab: entryHrefs.practice[1], review: entryHrefs.practice[2] }[entry];
    // The catalog first, then the path and every course inside it, then the practice entries.
    const group = element(side, /<div class="wb-ls-side-group" role="group"/, 'div');
    fact('coursesInSidebar', rows.length > 0 && decode(rows[0][1]) === entryHrefs.catalog && side.indexOf(group) > side.indexOf(rows[0][0]) && JSON.stringify(hrefs(group).filter((h) => h.startsWith('/'))) === JSON.stringify(entryHrefs.inside)
      && JSON.stringify(hrefs(side.slice(side.indexOf(group) + group.length)).filter((h) => h.startsWith('/'))) === JSON.stringify(entryHrefs.practice));
    fact('currentEntry', current.length === 1 && decode(current[0][1]) === own && current[0][2].includes(inside ? 'aria-current="location"' : 'aria-current="page"'));
    const groups = [...html.matchAll(/<div class="wb-pal-grp" role="group" aria-label="([^"]*)">/g)].map((m) => decode(m[1]));
    const items = [...html.matchAll(/<a class="wb-pal-item[^"]*" href="([^"]*)"[^>]*>[\s\S]*?<span class="wb-pal-t">([^<]*)<\/span>/g)];
    fact('paletteAfterWorkbench', groups.indexOf(C.nav.label) > groups.indexOf('Go to') && groups.indexOf('Go to') >= 0 && items.length > 0 && !items[0][1].includes('/learning') && items.some((m) => decode(m[1]) === LESSON));
    // Every entry, the lesson and every worked lab (named as the content names it), each course by its full title.
    fact('paletteReachesCourses', all.every((href) => items.some((m) => decode(m[1]) === href)) && items.some((m) => decode(m[1]) === LESSON)
      && LABS.every((lab) => items.some((m) => decode(m[1]) === labAt(lab) && decode(m[2]) === labName(lab)))
      && K.courses.every((/** @type {any} */ c) => items.some((m) => decode(m[1]) === paths.learningCourse(P, c.id) && decode(m[2]) === c.title)));
    // Every declared reference opens in the studio's reader from the palette, named by its title.
    fact('paletteReachesReferences', [...learningReferences.references.values()].every((/** @type {any} */ r) => items.some((m) => decode(m[1]) === paths.learningReference(P, r.id) && decode(m[2]).includes(r.title))));
    // The case study is in the palette (never the sidebar, whose rows are exactly the entries above).
    fact('paletteReachesCaseStudy', items.some((m) => decode(m[1]) === CASE && decode(m[2]) === C.nav.caseStudy) && !rows.some((r) => decode(r[1]) === CASE));
  };

  // The catalog: the featured path, the course and practice cards, every planned path with the Soon badge and no link.
  const catalog = await get('the catalog', paths.learning(P));
  frame(catalog.text, 'catalog');
  const catalogLinks = hrefs(catalog.text);
  for (const href of [paths.learningPath(P, K.path.id), ...K.courses.map((/** @type {any} */ c) => paths.learningCourse(P, c.id)), LESSON, paths.learningCases(P), paths.learningLab(P, K.lab.id), paths.learningReview(P, K.review.id)]) fact('catalogReachesEverything', catalogLinks.includes(href));
  // One card per declared course in order, each saying what it has written; no briefs course claims an interactive lesson or a lab.
  const courseSection = catalog.text.slice(catalog.text.indexOf('<div class="wb-proj-cards wb-ls-course-cards">'));
  const cards = [...courseSection.slice(0, courseSection.indexOf('</section>')).matchAll(/<a class="wb-proj-card[^"]*" href="([^"]*)">([\s\S]*?)<\/a>/g)];
  fact('coursesListed', cards.length === K.courses.length && K.courses.every((/** @type {any} */ c, /** @type {number} */ i) => {
    const said = textOf(cards[i]?.[2] ?? '');
    const meta = c.maturity === 'briefs'
      ? (cards[i]?.[2] ?? '').includes('data-maturity="brief"') && said.includes(C.catalog.courseMeta.replace('{briefs}', String(briefsOf(c).length)).split('{labs}')[0])
      : said.includes(C.catalog.springMeta.replace('{lessons}', String(c.modules.reduce((/** @type {number} */ n, /** @type {any} */ m) => n + m.lessons.length, 0))).replace('{lesson}', c.lesson.id));
    return decode(cards[i]?.[1] ?? '') === paths.learningCourse(P, c.id) && said.includes(c.title) && meta;
  }));
  // A card says how many worked labs its course lists, in the content's words (or that it has none), and claims no interactive lesson; the catalog counts every lab.
  fact('coursesNotOverstated', BRIEFS.every((/** @type {any} */ c) => {
    const said = textOf(cards[K.courses.indexOf(c)]?.[2] ?? '');
    return said.includes(labsSaid(c)) && !/interactive/i.test(said);
  }) && textOf(catalog.text).includes(C.catalog.coursesNote.replace('{courses}', String(K.courses.length)).replace('{briefs}', String(BRIEFS.reduce((/** @type {number} */ n, /** @type {any} */ c) => n + briefsOf(c).length, 0))).replace('{labs}', String(LABS.length))));
  // The shared case study: a card under its own heading, linking it and saying what it is.
  const caseCardHolds = (/** @type {string} */ block) => {
    const m = /<a class="wb-proj-card[^"]*" href="([^"]*)">([\s\S]*?)<\/a>/.exec(block);
    return Boolean(m) && decode(m?.[1] ?? '') === CASE && textOf(m?.[2] ?? '').includes(Q.title) && textOf(m?.[2] ?? '').includes(plain(Q.lede));
  };
  const caseOffered = (/** @type {string} */ html, /** @type {string} */ heading) => {
    const at = html.indexOf(`<h2>${heading}</h2>`);
    return at >= 0 && html.slice(at, html.indexOf('</section>', at));
  };
  const onCatalog = caseOffered(catalog.text, C.catalog.caseStudy);
  fact('caseStudyCards', Boolean(onCatalog) && caseCardHolds(String(onCatalog)) && textOf(String(onCatalog)).includes(C.catalog.caseStudyNote) && !catalogLinks.some((h) => h.startsWith(`${paths.learning(P)}/case-studies/`) && h !== CASE));
  const planned = element(catalog.text, /<ul class="wb-ls-list">/, 'ul');
  fact('plannedSoon', K.planned.every((/** @type {any} */ x) => planned.includes(`<span>${x.title}</span><span class="wb-badge-soon">`)) && !/<a\s/.test(planned) && (planned.match(/<li>/g) ?? []).length === K.planned.length);

  // The path.
  const pathPage = await get('the learning path', paths.learningPath(P, K.path.id));
  frame(pathPage.text, 'path');
  fact('pathDrawn', (pathPage.text.match(/<details class="wb-ls-details" name="progression"/g) ?? []).length === K.path.stages.length && (pathPage.text.match(/name="competency"/g) ?? []).length === K.path.competencies.length && (pathPage.text.match(/name="demonstration"/g) ?? []).length === K.path.demonstrations.length);

  // Where each competency is practiced: the interactive course's lessons and the briefs courses' modules that declare it, each
  // module linking its place in its course; no competency the path does not declare appears.
  const peIds = K.path.competencies.map((/** @type {any} */ x) => x.id);
  fact('pathCrosswalk', [...pathPage.text.matchAll(/PE-\d\d/g)].every((m) => peIds.includes(m[0])));
  for (const pe of peIds) {
    const block = element(pathPage.text, new RegExp(`<details class="wb-ls-details" id="competency-${pe}"`), 'details');
    const links = hrefs(block);
    fact('pathCrosswalk', block !== '' && links.includes(paths.learningCourse(P, R.id)) === R.modules.some((/** @type {any} */ m) => m.lessons.some((/** @type {any} */ l) => l.competencies.includes(pe)))
      && R.modules.flatMap((/** @type {any} */ m) => m.lessons).filter((/** @type {any} */ l) => l.competencies.includes(pe)).every((/** @type {any} */ l) => block.includes(`>${l.id}</code>`)));
    for (const c of BRIEFS) for (const m of c.modules) fact('pathCrosswalk', links.includes(`${paths.learningCourse(P, c.id)}#module-${m.id}`) === m.competencies.includes(pe));
  }

  // The course: every module and lesson, each lesson's investigation and its files in the reader.
  const course = await get('the course', paths.learningCourse(P, R.id));
  frame(course.text, 'course');
  const lessons = R.modules.flatMap((/** @type {any} */ m) => m.lessons);
  const rows = [...course.text.matchAll(/<article class="wb-ls-lesson-row">([\s\S]*?)<\/article>/g)].map((m) => m[1]);
  fact('courseDrawn', (course.text.match(/<details class="wb-ls-details" name="modules"/g) ?? []).length === R.modules.length && rows.length === lessons.length && hrefs(course.text).includes(LESSON));
  for (const [i, l] of lessons.entries()) {
    const row = rows[i] ?? '';
    const said = textOf(row);
    fact('investigations', [l.setup, l.task, l.evidence, l.pressure, l.competencies.join(', '), C.course.investigate, C.course.bring].every((x) => said.includes(x))
      && l.sources.every((/** @type {string} */ s) => hrefs(row).includes(readerHref(s, 'course'))));
  }

  // A course of lesson briefs: every module (mechanisms, competencies, what teams gain, the references it uses, its diagram)
  // and every brief (a question, what to investigate, a counterexample, what to bring), each brief labeled a brief and linking
  // nothing; the worked labs are none yet, said in the empty state; every reference opens in the studio's own reader.
  const competencyTitles = new Map(K.path.competencies.map((/** @type {any} */ x) => [x.id, x.title]));
  /** The briefs courses whose page was walked. @type {any[]} */
  const labCourses = [];
  for (const c of BRIEFS) {
    const page = await get(`the course of lesson briefs: ${c.title}`, paths.learningCourse(P, c.id));
    frame(page.text, `course:${c.id}`);
    const said = textOf(page.text);
    fact('coursesNotOverstated', said.includes(plain(c.lede)) && said.includes(plain(c.outcome)) && said.includes(C.course.status) && said.includes(C.course.statusText.replace('{briefs}', String(briefsOf(c).length)).replace('{modules}', String(c.modules.length))) && page.text.includes('data-maturity="brief"') && !/interactive lesson/i.test(said.replace(C.course.statusText.replace('{briefs}', String(briefsOf(c).length)).replace('{modules}', String(c.modules.length)), '')));
    // The worked labs the course owns and the ones it lists by reference (marked with the course that owns them), each a card linking its lab;
    // a course that lists none says so in its empty state and draws no lab card.
    const labs = element(page.text, /<section class="wb-ls-panel wb-ls-context"/, 'section');
    const listed = [...c.labs, ...c.sharedLabs].map((/** @type {string} */ id) => LABS.find((l) => l.id === id));
    const cardsHere = [...labs.matchAll(/<a class="wb-proj-card[^"]*" href="([^"]*)">([\s\S]*?)<\/a>/g)];
    fact('labsHonest', listed.length === 0
      ? labs.includes('data-empty="labs"') && textOf(labs).includes(C.course.noLabs) && textOf(labs).includes(C.course.noLabsText) && cardsHere.length === 0
      : !labs.includes('data-empty="labs"') && textOf(labs).includes(C.course.labsText) && !textOf(labs).includes(C.course.noLabs) && cardsHere.length === listed.length
        && listed.every((/** @type {any} */ lab, /** @type {number} */ i) => {
          const card = textOf(cardsHere[i]?.[2] ?? '');
          return decode(cardsHere[i]?.[1] ?? '') === labAt(lab) && card.includes(labName(lab)) && card.includes(plain(lab.lede)) && card.includes(X.maturity.lab) && !/interactive/i.test(card)
            && card.includes(C.course.sharedFrom.replace('{course}', courseById(lab.course).title)) === (lab.course !== c.id);
        }));
    labCourses.push(c);
    // The shared case: its card under its heading, and the page's way onward to it.
    const shared = caseOffered(page.text, C.course.caseStudy);
    const onward = element(page.text, /<nav class="wb-row wb-ls-actions"/, 'nav');
    // The page's way onward: the course's first worked lab, else the case study.
    const firstLab = listed[0];
    fact('caseStudyCards', Boolean(shared) && caseCardHolds(String(shared)) && (firstLab
      ? hrefs(onward).includes(labAt(firstLab)) && textOf(onward).includes(C.course.startLab.replace('{nn}', firstLab.number))
      : hrefs(onward).includes(CASE) && textOf(onward).includes(C.course.openCase)));
    fact('briefsDrawn', (page.text.match(/<details class="wb-ls-details" id="module-[A-Z]\d\d" name="modules"/g) ?? []).length === c.modules.length);
    const at = c.modules.map((/** @type {any} */ m) => page.text.indexOf(`<details class="wb-ls-details" id="module-${m.id}" name="modules"`));
    for (const [i, m] of c.modules.entries()) {
      const block = page.text.slice(at[i], at[i + 1] ?? page.text.length);
      const text = textOf(block);
      fact('briefsDrawn', at[i] >= 0 && [m.title, plain(m.mechanisms), plain(m.downstreamTeamBenefit), C.course.mechanisms, C.course.competencies, C.course.benefit, ...m.competencies.map((/** @type {string} */ x) => `${x} ${competencyTitles.get(x)}`)].every((x) => text.includes(x)));
      const articles = [...block.matchAll(/<article class="wb-ls-lesson-row" id="brief-([A-Z]\d\d-\d+)" data-brief="([^"]*)">([\s\S]*?)<\/article>/g)];
      fact('briefsDrawn', articles.length === m.briefs.length && m.briefs.every((/** @type {any} */ b, /** @type {number} */ k) => {
        const article = articles[k]?.[3] ?? '';
        const t = textOf(article);
        return articles[k]?.[2] === b.id && articles[k]?.[1] === b.id.replace('.', '-') && article.includes('data-maturity="brief"')
          // A brief is no lesson and links none: the only links it draws are to the worked labs that work through it.
          && JSON.stringify(hrefs(article)) === JSON.stringify(labsOfBrief(b.id).map((l) => labAt(l))) && (labsOfBrief(b.id).length === 0 || t.includes(C.course.workedIn))
          && [b.id, plain(b.title), plain(b.learnerQuestion), plain(b.investigation), plain(b.failureCounterexample), plain(b.evidenceObligation), C.course.investigate, C.course.counterexample, C.course.bring].every((x) => t.includes(x));
      }));
      fact('referencesOpenInStudio', m.references.every((/** @type {string} */ r) => hrefs(block).includes(paths.withQuery(paths.learningReference(P, r), { from: `course:${c.id}` })))
        && !hrefs(block).some((h) => /^https?:/.test(h)));
    }
  }

  // The modules taught to the authoring standard (content/workbench-learning-module): each course page links each one's lesson and
  // its laboratory, and both draw; the diagram facts below measure the figures a module's lesson places.
  for (const c of K.courses) {
    const taught = learningModules.filter((/** @type {any} */ m) => m.course === c.id);
    if (!taught.length) continue;
    const links = hrefs((await get(`the course that teaches its modules: ${c.title}`, paths.learningCourse(P, c.id))).text);
    for (const m of taught) {
      const lesson = paths.learningLesson(P, m.course, m.slug);
      const laboratory = paths.learningLesson(P, m.course, sectionOf(m, 'laboratory').slug);
      fact('modulesReached', links.includes(lesson) && links.includes(laboratory));
      await get(`module ${m.module}'s lesson`, lesson);
      await get(`module ${m.module}'s laboratory`, laboratory);
    }
  }

  // The reference reader: every declared reference, opened as a course does, with its provenance, its limits and its excerpt
  // or the statement that none is kept, every module that uses it and the way back it was opened with.
  const REFS = learningReferences;
  /** @param {string} html */
  const backOfReference = (html) => {
    const m = /<a class="wb-btn wb-btn-ghost" href="([^"]*)">([^<]*)<\/a>/.exec(element(html, /<nav class="wb-row wb-ls-actions"/, 'nav'));
    return m ? [decode(m[1]), decode(m[2])] : ['', ''];
  };
  for (const r of REFS.references.values()) {
    // Whoever cites it: a module of a course of lesson briefs (its block on the course page), or a module lesson (its page).
    const users = [
      ...BRIEFS.flatMap((/** @type {any} */ c) => c.modules.filter((/** @type {any} */ m) => m.references.includes(r.id)).map((/** @type {any} */ m) => ({ course: c.id, href: `${paths.learningCourse(P, c.id)}#module-${m.id}` }))),
      ...learningModules.filter((/** @type {any} */ m) => moduleReferences(m).includes(r.id)).map((/** @type {any} */ m) => ({ course: m.course, href: paths.learningLesson(P, m.course, m.slug) })),
    ];
    const page = await get(`the reference ${r.id}`, paths.withQuery(paths.learningReference(P, r.id), { from: `course:${users[0].course}` }));
    frame(page.text, 'catalog', true);
    const said = textOf(page.text);
    const outbound = [...page.text.matchAll(/<a [^>]*href="(https:[^"]*)"[^>]*>/g)];
    fact('referenceReader', said.includes(r.title) && said.includes(r.summary) && said.includes(r.publisher) && said.includes(C.reference.forms[r.form]) && said.includes(C.reference.evidence.label)
      && said.includes(plain(r.supports)) && said.includes(plain(r.cannot)) && said.includes(C.reference.checkedText.replace('{date}', REFS.checked))
      && hrefs(page.text).includes(r.address) && outbound.every((m) => /rel="noopener noreferrer"/.test(m[0]))
      && (r.excerpt
        ? page.text.includes('<blockquote class="wb-ls-quote"') && r.excerpt.quote.every((/** @type {string} */ q) => said.includes(q)) && said.includes(r.excerpt.heading) && said.includes(r.excerpt.retrieved) && hrefs(page.text).includes(r.excerpt.url) && !page.text.includes('data-empty="excerpt"')
        : page.text.includes('data-empty="excerpt"') && said.includes(C.reference.noExcerpt) && !page.text.includes('<blockquote'))
      && users.every((u) => hrefs(page.text).includes(u.href)));
    fact('referenceBack', JSON.stringify(backOfReference(page.text)) === JSON.stringify([paths.learningCourse(P, users[0].course), C.reference.backCourse]));
  }
  const first = [...REFS.references.values()][0];
  for (const at of [paths.learningReference(P, first.id), paths.withQuery(paths.learningReference(P, first.id), { from: 'course:not-declared' }), `${paths.learningReference(P, first.id)}?from=course%3A%3Cscript%3E`]) {
    const page = await get('a reference opened without a way back', at);
    fact('referenceBack', JSON.stringify(backOfReference(page.text)) === JSON.stringify([paths.learning(P), C.reference.backCatalog]));
  }

  // The shared case study, opened from the catalog's card: who depends on it, every invariant with the briefs that
  // investigate it (each linked to its brief in its course) and its worked labs, one batch's path with the topology as the
  // last part of its open diagram's text version, every provider with the modules that teach it, six scenarios and the
  // feature file revealed as a teaching example, and the evidence legend with every kind.
  const caseWalk = await get('the case study', CASE);
  const workspacePages = new Set();
  for (const placement of WORKSPACES) {
    const href = paths.learningWorkspace(P, placement.route);
    const page = await get(placement.title, href);
    frame(page.text, `workspace:${placement.route}`);
    workspacePages.add(href);
    const caseStudy = placement.placement.caseStudy;
    fact('workspacePlacement', catalogLinks.includes(href) && (!caseStudy || hrefs(caseWalk.text).includes(href)) &&
      workspacePageHolds(placement, href, page.text));
    const revealed = workspaceFigurePage(placement);
    if (revealed) {
      workspacePages.add(revealed);
      const { text } = await get(`${placement.title} with figures revealed`, revealed);
      fact('workspacePlacement', workspacePageHolds(placement, revealed, text));
    }
  }
  frame(caseWalk.text, 'catalog', true);
  const cs = caseWalk.text;
  const caseSaid = textOf(cs);
  const CW = C.case;
  fact('caseStudyPeople', caseSaid.includes(plain(Q.note)) && caseSaid.includes(Q.title) && caseSaid.includes(plain(Q.lede)) && caseSaid.includes(CW.people)
    && Q.people.every((/** @type {any} */ x) => caseSaid.includes(x.role) && caseSaid.includes(plain(x.need))));
  fact('caseStudyInvariants', caseSaid.includes(CW.invariants) && (cs.match(/<details class="wb-ls-details" id="invariant-[a-z-]+" name="invariant"/g) ?? []).length === Q.invariants.length);
  for (const v of Q.invariants) {
    const block = element(cs, new RegExp(`<details class="wb-ls-details" id="invariant-${v.id}" name="invariant"`), 'details');
    const text = textOf(block);
    const links = hrefs(block).filter((h) => h.startsWith('/'));
    fact('caseStudyInvariants', block !== '' && text.includes(v.title) && text.includes(plain(v.rule)) && text.includes(plain(v.question)) && [CW.rule, CW.question, CW.briefs, CW.labs].every((x) => text.includes(x))
      // Every brief is linked to its place in its course, which draws it, and says its id and title.
      && v.briefs.every((/** @type {string} */ b) => {
        const owner = courseOfBrief(b);
        const brief = owner && briefsOf(owner).find((/** @type {any} */ x) => x.id === b);
        const target = owner ? `${paths.learningCourse(P, owner.id)}#brief-${b.replace('.', '-')}` : '';
        return Boolean(brief) && links.includes(target) && text.includes(`${b} ${plain(brief.title)}`) && (pages.get(target.split('#')[0]) ?? '').includes(` id="brief-${b.replace('.', '-')}" `);
      })
      // The worked labs: each linked, named as the content names it, in the order the invariant lists them (the labs' own pages are walked below); a row with none says so.
      && JSON.stringify(links.filter((h) => !h.includes('#brief-'))) === JSON.stringify(v.labs.map((/** @type {string} */ id) => labAt(LABS.find((l) => l.id === id))))
      && links.length === v.briefs.length + v.labs.length
      && (v.labs.length === 0 ? text.includes(`${CW.labs}${CW.noLabs}`) : v.labs.every((/** @type {string} */ id) => text.includes(labName(LABS.find((l) => l.id === id))) && !text.includes(`${CW.labs}${CW.noLabs}`))));
  }
  const follow = whole(cs, /<section id="follow-one-batch">/, 'section');
  const followText = element(follow, /<details class="ig-text">/, 'details');
  const topology = Q.follow.topology.split('\n');
  const topologyLines = codeLines(element(followText, /<pre tabindex="0"/, 'pre')).filter((l) => l !== null);
  fact('caseStudyFollow', follow !== '' && textOf(follow).includes(CW.follow) && textOf(follow).includes(CW.followNote) && !follow.includes('data-flow-reveal')
    && follow.includes(`data-diagram="${Q.diagrams.follow}" data-section="case:follow"`) && textOf(followText).includes(IW.topology)
    // The topology is the last part of the text version: after the groups, the steps and the notes, drawn in the editor's style, line by line.
    && followText.indexOf(IW.topology) > followText.lastIndexOf('<ol class="ig-text-steps"') && followText.indexOf('<pre ') > followText.indexOf(IW.topology) && followText.lastIndexOf('<pre ') === followText.indexOf('<pre ')
    && textOf(followText.slice(followText.lastIndexOf('</pre>'))).trim() === ''
    && JSON.stringify(topologyLines.map((l) => [l?.n, l?.text])) === JSON.stringify(topology.map((t, k) => [k + 1, t])));
  const providers = element(cs, new RegExp(`<h2>${CW.providers}</h2>`), 'section');
  const rowsOf = [...providers.matchAll(/<div><dt>([^<]*)<\/dt><dd>([\s\S]*?)<\/dd><\/div>/g)];
  fact('caseStudyProviders', providers.includes(CW.providers) && textOf(providers).includes(plain(Q.question)) && textOf(providers).includes(CW.providersNote) && rowsOf.length === Q.providers.length
    && Q.providers.every((/** @type {any} */ x, /** @type {number} */ i) => {
      const row = rowsOf[i]?.[2] ?? '';
      return decode(rowsOf[i]?.[1] ?? '') === x.name && textOf(row).includes(plain(x.role))
        // Each module is a chip linking its module in its course, which draws it.
        && JSON.stringify(hrefs(row)) === JSON.stringify(x.modules.map((/** @type {string} */ m) => `${paths.learningCourse(P, courseOfModule(m)?.id ?? '')}#module-${m}`))
        && x.modules.every((/** @type {string} */ m) => (pages.get(paths.learningCourse(P, courseOfModule(m)?.id ?? '')) ?? '').includes(`id="module-${m}" `) && textOf(row).includes(courseOfModule(m)?.modules.find((/** @type {any} */ y) => y.id === m).title));
    }));
  const scenarios = [...cs.matchAll(/<details class="wb-ls-details" id="scenario-([a-z-]+)" name="scenario"( open)?>([\s\S]*?)<\/details>/g)];
  fact('caseStudyScenarios', caseSaid.includes(CW.scenarios) && caseSaid.includes(CW.scenariosNote) && caseSaid.includes(CW.scenariosText) && scenarios.length === Q.scenarios.length
    && Q.scenarios.every((/** @type {any} */ s, /** @type {number} */ i) => {
      const block = scenarios[i]?.[3] ?? '';
      const steps = [...block.matchAll(/<li><b>([^<]*)<\/b> ([^<]*)<\/li>/g)].map((m) => [decode(m[1]), decode(m[2])]);
      return scenarios[i]?.[1] === s.tag && textOf(block).includes(s.title) && block.includes(`<code>@scenario:${s.tag}</code>`)
        && JSON.stringify(steps) === JSON.stringify(s.steps.map((/** @type {any} */ x) => [x.keyword, x.text]));
    }));
  // The feature file, under Reveal code, closed, as a teaching example: its own lines, numbered, in Gherkin.
  const revealed = element(cs, /<details class="wb-ls-rationale wb-ls-reveal">/, 'details');
  const featureLines = codeLines(revealed).filter((l) => l !== null);
  const featureText = Q.feature.text.split('\n');
  fact('caseStudyFeature', revealed !== '' && textOf(revealed.slice(0, revealed.indexOf('</summary>'))).includes(C.reveal.label) && revealed.includes('<figure class="wb-ls-evidence" data-evidence="teaching-example">')
    && textOf(revealed).includes(C.evidence['teaching-example'].label) && textOf(revealed).includes(Q.feature.file) && textOf(revealed).includes(C.reader.languages.gherkin)
    && revealed.includes('data-wb-ls-language="gherkin"') && !revealed.includes('ig-figure') && !revealed.includes('data-ig-src') && !/<a\s/.test(revealed)
    && JSON.stringify(featureLines.map((l) => [l?.n, l?.text])) === JSON.stringify(featureText.map((t, k) => [k + 1, t]))
    // Its tags, keywords and comments are drawn in the shared palette's roles.
    && ['annotation', 'keyword', 'comment'].every((role) => revealed.includes(`class="wb-ls-syn-${role}"`)) && cs.indexOf(revealed) > cs.indexOf(`<h2>${CW.scenarios}</h2>`));
  const legend = element(cs, /<dl class="wb-ls-pairs wb-ls-legend">/, 'dl');
  const kinds = Object.keys(C.evidence);
  fact('caseStudyLegend', legend !== '' && caseSaid.includes(CW.evidence) && caseSaid.includes(CW.evidenceNote) && (legend.match(/<div>/g) ?? []).length === kinds.length
    && kinds.every((k) => {
      const e = C.evidence[k];
      return legend.includes(`data-evidence="${k}"`) && legend.includes(`href="#i-${e.icon}"`) && textOf(legend).includes(`${e.label}${e.proves}`) && legend.includes(`title="${e.proves.replace(/'/g, '&#39;')}"`);
    }));
  const back = element(cs, /<nav class="wb-row wb-ls-actions"/, 'nav');
  fact('caseStudyCards', hrefs(back).includes(paths.learning(P)) && textOf(back).includes(CW.back));

  // The reader: every declared file, through the course's own links, inside the course, with its provenance and a way
  // back; a code file whole, a Markdown file as a document; no link to the repository's host.
  const courseLinks = new Set(hrefs(course.text));
  const cited = new Set([L.file, ...L.check.limits.tests.map((/** @type {any} */ x) => x.path), ...Object.values(L.code).flatMap((/** @type {any} */ x) => (x.kind === 'pinned' ? [x.path] : []))]);
  /** The reader's way back. @param {string} html */
  const backOf = (html) => {
    const bar = element(html, /<nav class="wb-ls-reader-bar"/, 'nav');
    const m = /<a class="wb-btn wb-btn-ghost" href="([^"]*)">([^<]*)<\/a>/.exec(bar);
    return m ? [decode(m[1]), decode(m[2])] : ['', ''];
  };
  for (const file of R.source.files) {
    // Every file is linked from the course, or cited by the lesson (and reached from there below).
    fact('sourcesInStudio', courseLinks.has(readerHref(file.path, 'course')) || cited.has(file.path));
    const page = await get(`the reader: ${nameOf(file.path)}`, readerHref(file.path, 'course'));
    frame(page.text, 'course', true);
    const said = textOf(page.text);
    const [back] = backOf(page.text);
    fact('sourcesInStudio', said.includes(file.path) && said.includes(R.source.revision.slice(0, 12)) && said.includes(file.digest.replace('sha256:', '')) && back === paths.learningCourse(P, R.id)
      && !hrefs(page.text).some((h) => h.startsWith('https://github.com/')));
    let shown = false;
    if (isDocument(file.path)) {
      const doc = element(page.text, /<article class="prose wb-ls-document">/, 'article');
      shown = /<h2[ >]/.test(doc) && !/class="wb-ls-line" id="L/.test(page.text);
      fact('documentDrawn', shown);
    } else {
      const drawn = codeLines(element(page.text, /<section class="wb-ls-panel wb-ls-code wb-ls-file"/, 'section')).filter((l) => l !== null);
      const text = linesOf(retained(file.path));
      shown = drawn.length === text.length && drawn.every((l, k) => l?.n === k + 1 && l.anchor && l.text === text[k]);
      fact('wholeFile', shown);
    }
    tooltips(page.text, isDocument(file.path) ? 'document' : 'reader');
    // Analyze code: the file's investigation, or its unavailable state drawn on this page with the file still drawn.
    const analyze = [...element(page.text, /<nav class="wb-ls-reader-bar"/, 'nav').matchAll(/<a class="wb-btn wb-btn-ghost" href="([^"]*)">([^<]*)<\/a>/g)].find((m) => decode(m[2]) === C.reader.analyze);
    const unavailable = element(page.text, /<section id="wb-ls-analysis-unavailable" tabindex="-1" class="wb-ls-panel wb-ls-analysis-unavailable"/, 'section');
    fact('analysisFromReader', Boolean(analyze) && (R.analyses.some((/** @type {any} */ a) => a.file === file.path)
      ? decode(analyze?.[1] ?? '') === paths.learningAnalysis(P, R.id, nameOf(file.path)) && !unavailable
      : decode(analyze?.[1] ?? '') === '#wb-ls-analysis-unavailable' && textOf(unavailable).includes(C.reader.unavailable) && textOf(unavailable).includes(C.reader.unavailableText) && shown));
  }

  // The lesson: every tab, through the tab bar's own links.
  const explore = await get('the lesson', LESSON);
  /** @type {Record<string, any>} */
  const tabPages = { explore };
  const tabHrefs = [...element(explore.text, /<nav class="wbm-tabs wb-ls-tabs"/, 'nav').matchAll(/<a class="wbm-tab" href="([^"]*)"/g)].map((m) => decode(m[1]));
  fact('lessonTabs', tabHrefs.length === TABS.length);
  for (const [i, href] of tabHrefs.entries()) if (i > 0) tabPages[TABS[i]] = await get(`the lesson's ${TABS[i]} tab`, href);
  for (const [i, tab] of TABS.entries()) {
    const page = tabPages[tab];
    if (!page) { fact('lessonTabs', false); continue; }
    frame(page.text, 'course', true);
    tooltips(page.text, tab === 'explore' ? 'explore' : 'tabs');
    const bar = element(page.text, /<nav class="wbm-tabs wb-ls-tabs"/, 'nav');
    const tags = [...bar.matchAll(/<a class="wbm-tab"([^>]*)>[\s\S]*?<span>([^<]*)<\/span>/g)];
    fact('lessonTabs', tags.length === TABS.length
      && tags.every((m, n) => decode(m[2]) === C.lesson.tabs[TABS[n]] && !/\s(?:role|tabindex)=/.test(m[1]))
      && tags.filter((m) => m[1].includes('aria-current="page"')).length === 1 && tags[i][1].includes('aria-current="page"'));
  }

  // Explore: every line of every declared section, numbered, as the retained file has it; terms open cards that exist
  // and never sit in a comment or a string; the pull request and the references; the lesson's Java in the palette.
  const ex = explore.text;
  const panel = element(ex, /<div class="wb-ls-code-body">/, 'div').length ? ex.slice(ex.indexOf('<div class="wb-ls-code-body">'), ex.indexOf('<p class="wb-ls-caption">')) : '';
  const lessonText = linesOf(retained(L.file));
  const declared = L.sections.flatMap((/** @type {any} */ s) => s.ranges.flatMap((/** @type {any} */ r, /** @type {number} */ i) => [
    ...(i > 0 && s.ranges[i - 1].last + 1 < r.first ? [null] : []),
    ...lessonText.slice(r.first - 1, r.last).map((text, k) => ({ n: r.first + k, anchor: false, text })),
  ]));
  fact('sourceExact', JSON.stringify(codeLines(panel)) === JSON.stringify(declared));
  const termTargets = [...ex.matchAll(/<a class="wb-ls-term" href="#([^"]+)" data-wb-ls-term="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)];
  fact('sourceExact', termTargets.length > 0 && termTargets.every((m) => m[1] === `wb-ls-term-${m[2]}` && ex.includes(`<article class="wb-ls-card" id="${m[1]}"`) && !/wb-ls-syn-(?:comment|string)/.test(m[3]))
    && L.terms.every((/** @type {any} */ x) => ex.includes(`id="wb-ls-term-${x.id}"`)));
  fact('syntaxRoles', ROLES.every((role) => panel.includes(`class="wb-ls-syn-${role}"`)));
  const exSaid = textOf(ex);
  fact('workedLab', L.case.every((/** @type {string} */ x) => exSaid.includes(x))
    && L.references.every((/** @type {any} */ r) => new RegExp(`<a class="wb-ls-link" href="${r.url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}" rel="noopener noreferrer">`).test(ex.replace(/&amp;/g, '&'))));

  // The reader's way back: from Explore's link and from each tab, to that tab; from the course, to the course; and
  // opened without one, to where the course cites the file.
  const full = hrefs(ex).find((h) => h === readerHref(L.file, 'explore', L.sections[0].ranges[0].first));
  fact('sourceReturn', Boolean(full));
  for (const tab of TABS) {
    const page = await get(`the lesson's file from ${tab}`, readerHref(L.file, tab));
    const [href, text] = backOf(page.text);
    fact('sourceReturn', tab === 'explore' ? href === LESSON && text === C.reader.backLesson
      : href === paths.withQuery(LESSON, { tab }) && text === C.reader.backTab.replace('{tab}', C.lesson.tabs[tab]));
  }
  const tested = L.check.limits.tests[0].path;
  const other = R.source.files.map((/** @type {any} */ f) => f.path).find((/** @type {string} */ p) => p !== L.file && !L.check.limits.tests.some((/** @type {any} */ x) => x.path === p));
  for (const [p, to, text] of [[L.file, LESSON, C.reader.backLesson], [tested, paths.withQuery(LESSON, { tab: 'check' }), C.reader.backTab.replace('{tab}', C.lesson.tabs.check)], [other, paths.learningCourse(P, R.id), C.reader.backCourse]]) {
    const [href, said] = backOf((await get(`${nameOf(p)} opened without an activity`, readerHref(p))).text);
    fact('sourceReturn', href === to && said === text);
  }

  /**
   * Every answer of one exercise, through its rendered GET form: the declared feedback for that answer, the right one
   * as right, on the same page and tab; with code, the chosen answer's and the reasoning's Reveal code.
   * @param {string} label @param {string} html @param {string} formId @param {any} exercise @param {Record<string, string>} carries @param {string} [tab]
   */
  const answerAll = async (label, html, formId, exercise, carries, tab) => {
    const action = (html.match(new RegExp(`<form class="wb-ls-panel wb-ls-exercise" method="get" action="([^"]*)" id="${formId}"`)) ?? [])[1];
    fact('formsWithoutScript', Boolean(action));
    if (!action) return [];
    const answered = [];
    for (const [i, answer] of exercise.answers.entries()) {
      const fields = form(html, decode(action));
      if (!fields) { fact('formsWithoutScript', false); return answered; }
      fact('formsKeepTheirPlace', Object.entries(carries).every(([k, v]) => fields.get(k) === v));
      fields.set('answer', String(i));
      const res = await get(`${label}: answer ${i + 1}`, submitted(decode(action), fields));
      const at = element(res.text, new RegExp(`<form class="wb-ls-panel wb-ls-exercise" method="get" action="[^"]*" id="${formId}"`), 'form');
      const right = i === exercise.correct;
      fact('feedbackPerAnswer', at.includes(`<p class="wb-note ${right ? 'wb-ls-note-ok' : 'wb-note-warn'}" role="status">`) && textOf(at).includes(answer.feedback) && (at.match(/class="wb-note /g) ?? []).length === 1 && new RegExp(`value="${i}" required checked`).test(at));
      if (tab) {
        const reveals = revealsOf(at);
        fact('codeReveals', reveals.length === 2 && revealHolds(reveals[0], answer.code, tab) && revealHolds(reveals[1], exercise.code, tab));
        tooltips(res.text, 'tabs');
      }
      answered.push(res.text);
    }
    return answered;
  };
  const predicted = await answerAll('the lesson\'s Predict', tabPages.predict.text, 'wb-ls-predict', L.predict, { tab: 'predict' }, 'predict');
  const checked = await answerAll('the lesson\'s Check', tabPages.check.text, 'wb-ls-check', L.check, { tab: 'check' }, 'check');
  fact('codeReveals', predicted.length === L.predict.answers.length && checked.length === L.check.answers.length);
  // Before an answer is checked, only the reasoning's code is there to reveal.
  fact('codeReveals', revealsOf(element(tabPages.predict.text, /<form class="wb-ls-panel wb-ls-exercise"/, 'form')).length === 1);
  fact('workedLab', L.case.every((/** @type {string} */ x) => textOf(tabPages.predict.text).includes(x)));

  // Compare: every step with both paths and the code behind each lane; exactly the declared step marked; what must
  // hold, every profile and every schedule, each with its code.
  const cmp = tabPages.compare.text;
  const steps = stepsOf(cmp);
  fact('divergenceDeclared', steps.length === L.compare.steps.length
    && steps.every((m) => (m[3].match(/<div class="wb-ls-track">/g) ?? []).length === 2)
    && steps.filter((m) => m[1].includes('wb-ls-step-diverges')).map((m) => Number(m[2])).join() === String(L.compare.divergesAt));
  const cmpReveals = revealsOf(cmp);
  const lanes = L.compare.steps.flatMap((/** @type {any} */ s) => [s.code.written, s.code.hypothetical]);
  const cmpCode = [...lanes, L.compare.profiles.code, ...L.compare.schedules.map((/** @type {any} */ s) => s.code)];
  fact('codeReveals', cmpReveals.length === cmpCode.length && cmpCode.every((ids, i) => revealHolds(cmpReveals[i], ids, 'compare')));
  const cmpSaid = textOf(cmp);
  fact('workedLab', cmpSaid.includes(L.compare.invariant)
    && L.compare.profiles.items.every((/** @type {any} */ x) => cmpSaid.includes(x.title) && cmpSaid.includes(x.text))
    && (cmp.match(/<details class="wb-ls-details" name="failure-window"/g) ?? []).length === L.compare.schedules.length
    && L.compare.schedules.every((/** @type {any} */ x) => cmpSaid.includes(x.title) && cmpSaid.includes(x.outcome) && cmpSaid.includes(x.evidence)));

  // Explain: the review criteria's code. Check: every test cited at its line, back to Check; the limits, the choices,
  // the evidence plan, and their code.
  const expReveals = revealsOf(tabPages.explain.text);
  fact('codeReveals', expReveals.length === 1 && revealHolds(expReveals[0], L.explain.code, 'explain'));
  const chk = tabPages.check.text;
  const chkReveals = revealsOf(chk);
  fact('codeReveals', chkReveals.length === 3 && revealHolds(chkReveals[0], L.check.code, 'check') && revealHolds(chkReveals[1], L.check.limits.code, 'check') && revealHolds(chkReveals[2], L.check.plan.code, 'check'));
  const chkSaid = textOf(chk);
  fact('workedLab', L.check.limits.items.every((/** @type {string} */ x) => chkSaid.includes(x)) && L.check.choices.every((/** @type {any} */ x) => chkSaid.includes(x.title) && chkSaid.includes(x.text)) && chkSaid.includes(L.check.plan.text));
  for (const test of L.check.limits.tests) {
    const href = hrefs(chk).find((h) => h === readerHref(test.path, 'check', test.line));
    fact('testCitations', Boolean(href) && chkSaid.includes(test.label));
    if (!href) continue;
    const page = await get(`the citation of ${test.label}`, href);
    const [back] = backOf(page.text);
    fact('testCitations', page.text.includes(`<span class="wb-ls-line" id="L${test.line}">`) && back === paths.withQuery(LESSON, { tab: 'check' }));
  }

  // Analyze code: from the reader of each investigated file, its views in order, every claim with its code, the
  // comparison and the decision draft, and back to the file at the symbol's line.
  const W = C.analysis;
  /** A view's articles, in order. @param {string} view */
  const articles = (view) => [...view.matchAll(/<article class="wb-ls-panel wb-ls-stack">([\s\S]*?)<\/article>/g)].map((m) => m[1]);
  /** An article's label and title. @param {string | undefined} a */
  const metaOf = (a) => { const m = /^<p class="wb-ls-meta">([^<]*)<\/p><h3>([^<]*)<\/h3>/.exec(a ?? ''); return m ? [decode(m[1]), decode(m[2])] : ['', '']; };
  for (const a of R.analyses) {
    const name = nameOf(a.file);
    const reader = await get(`the reader: ${name}, to Analyze code`, readerHref(a.file));
    const to = [...element(reader.text, /<nav class="wb-ls-reader-bar"/, 'nav').matchAll(/<a class="wb-btn wb-btn-ghost" href="([^"]*)">([^<]*)<\/a>/g)].find((m) => decode(m[2]) === C.reader.analyze);
    fact('analysisFromReader', decode(to?.[1] ?? '') === paths.learningAnalysis(P, R.id, name));
    if (!to) continue;
    const html = (await get(`Analyze code: ${name}`, decode(to[1]))).text;
    frame(html, 'course', true);
    tooltips(html, 'analysis');
    const said = textOf(html);
    // The views: the nav's links in order, each to its section and its question.
    const links = [...element(html, /<nav class="wbm-tabs wb-ls-tabs wb-ls-analysis-nav"/, 'nav').matchAll(/<a class="wbm-tab" href="#([^"]+)">[\s\S]*?<span>([^<]*)<\/span><\/a>/g)];
    const sections = [...html.matchAll(/<section id="([^"]+)" tabindex="-1" class="wb-ls-analysis-section" aria-labelledby="[^"]+"><div class="wb-section-h"><h2 id="[^"]+">([^<]*)<\/h2><\/div>/g)];
    /** @type {Record<string, string>} */
    const questions = { explain: a.question, ...W.headings };
    fact('analysisDrawn', links.length === LENSES.length && links.every((m, i) => m[1] === `wb-ls-${LENSES[i]}` && decode(m[2]) === W.lens[LENSES[i]])
      && sections.length === LENSES.length && sections.every((m, i) => m[1] === `wb-ls-${LENSES[i]}` && decode(m[2]) === questions[LENSES[i]])
      && decode((/<h1>([^<]*)<\/h1>/.exec(html) ?? [])[1] ?? '') === W.title.replace('{file}', name).replace('{symbol}', a.symbol)
      && said.includes(a.objective) && said.includes(R.source.revision.slice(0, 12)));
    /** @param {string} lens */
    const view = (lens) => whole(html, new RegExp(`<section id="wb-ls-${lens}" `), 'section');
    const explain = view('explain');
    const steps = articles(explain);
    fact('analysisDrawn', textOf(explain).includes(W.guarantee) && textOf(explain).includes(a.invariant) && steps.length === a.flow.length
      && a.flow.every((/** @type {any} */ x, /** @type {number} */ i) => decode((/^<h3>([^<]*)<\/h3>/.exec(steps[i] ?? '') ?? [])[1] ?? '') === x.title && textOf(steps[i] ?? '').includes(x.text)));
    const smells = view('smells');
    const findings = articles(smells);
    fact('analysisDrawn', findings.length === a.findings.length && textOf(smells).includes(a.unverified)
      && a.findings.every((/** @type {any} */ x, /** @type {number} */ i) => metaOf(findings[i]).join('|') === `${W.kinds[x.kind]}|${x.title}` && textOf(findings[i]).includes(x.text)
        && (x.kind === 'concern') === hrefs(findings[i]).includes('#wb-ls-refactor')));
    const principles = articles(view('solid'));
    fact('analysisDrawn', principles.length === a.solid.length
      && a.solid.every((/** @type {any} */ x, /** @type {number} */ i) => metaOf(principles[i]).join('|') === `${W.status[x.status]}|${W.principle.replace('{letter}', x.letter).replace('{label}', x.label)}`
        && textOf(principles[i]).includes(x.question) && textOf(principles[i]).includes(x.judgment)));
    const proofs = articles(view('quality'));
    fact('analysisDrawn', proofs.length === a.proof.length
      && a.proof.every((/** @type {any} */ x, /** @type {number} */ i) => metaOf(proofs[i]).join('|') === `${W.proof[x.kind]}|${x.title}` && textOf(proofs[i]).includes(x.text)));
    const refactor = view('refactor');
    const options = articles(refactor);
    const head = [...element(refactor, /<thead>/, 'thead').matchAll(/<th scope="col">([^<]*)<\/th>/g)].map((m) => decode(m[1]));
    const rows = [...element(refactor, /<tbody>/, 'tbody').matchAll(/<tr><th scope="row">([^<]*)<\/th>([\s\S]*?)<\/tr>/g)].map((m) => [decode(m[1]), ...[...m[2].matchAll(/<td>([^<]*)<\/td>/g)].map((c) => decode(c[1]))]);
    fact('analysisDrawn', options.length === a.alternatives.length
      && a.alternatives.every((/** @type {any} */ x, /** @type {number} */ i) => metaOf(options[i]).join('|') === `${W.nature[x.nature]}|${x.title}` && textOf(options[i]).includes(x.summary))
      && JSON.stringify(head) === JSON.stringify([W.dimension, ...a.alternatives.map((/** @type {any} */ x) => x.title)])
      && JSON.stringify(rows) === JSON.stringify(a.dimensions.map((/** @type {any} */ x) => [x.name, ...x.values]))
      && hrefs(refactor).includes('#wb-ls-quality') && textOf(refactor).includes(W.tests));
    // The decision: a draft on the page, every alternative a choice with its question, never sent.
    const draft = element(refactor, /<div class="wb-ls-panel wb-ls-stack wb-ls-analysis-decision">/, 'div');
    const choices = [...draft.matchAll(/<label class="wb-ls-option"><input type="radio" name="refactor-choice" value="([^"]+)"><span>([^<]*)<small>([^<]*)<\/small><\/span><\/label>/g)];
    fact('analysisDraft', choices.length === a.alternatives.length
      && a.alternatives.every((/** @type {any} */ x, /** @type {number} */ i) => choices[i]?.[1] === x.id && decode(choices[i][2]) === x.title && decode(choices[i][3]) === x.decision)
      && textOf(draft).includes(W.decision) && /<textarea id="wb-ls-decision" /.test(draft) && textOf(draft).includes(W.kept) && !/<form[\s>]/.test(refactor));
    // Every claim's code, in order: the steps, the findings, the principles, the tests and the alternatives.
    const code = { ...L.code, ...a.code };
    const claims = [...a.flow, ...a.findings, ...a.solid, ...a.proof, ...a.alternatives];
    const reveals = revealsOf(html);
    fact('analysisCodeReveals', reveals.length === claims.length && claims.every((x, i) => revealHolds(reveals[i], x.code, undefined, {}, code)));
    // Back to source: the file at the symbol's line, drawn there as a target.
    const back = [...element(html, /<nav class="wb-ls-reader-bar"/, 'nav').matchAll(/<a class="wb-btn wb-btn-ghost" href="([^"]*)">([^<]*)<\/a>/g)][0];
    fact('analysisReturns', decode(back?.[1] ?? '') === readerHref(a.file, undefined, a.line) && decode(back?.[2] ?? '') === W.back);
    const landed = await get(`back to ${name} at line ${a.line}`, readerHref(a.file, undefined, a.line));
    fact('analysisReturns', landed.text.includes(`<span class="wb-ls-line" id="L${a.line}">`));
  }

  // The incident clinic: every case, its sources and exercise input, every answer.
  const cases = await get('the incident clinic', paths.learningCases(P));
  frame(cases.text, 'cases');
  fact('casesDrawn', K.clinic.cases.every((/** @type {any} */ c) => c.sources.every((/** @type {any} */ s) => hrefs(cases.text).includes(s.url))));
  fact('practiceInputs', K.clinic.cases.every((/** @type {any} */ c) => c.practice.every((/** @type {string} */ x) => textOf(cases.text).includes(x))));
  for (const c of K.clinic.cases) await answerAll(`case ${c.id}`, cases.text, `wb-ls-case-${c.id}`, c.exercise, { case: c.id });

  // The lab.
  const lab = await get('the modernization lab', paths.learningLab(P, K.lab.id));
  frame(lab.text, 'lab');
  fact('labDrawn', (lab.text.match(/name="option"/g) ?? []).length === K.lab.options.length && (lab.text.match(/name="gate"/g) ?? []).length === K.lab.gates.length);
  fact('practiceInputs', K.lab.parity.every((/** @type {any} */ x) => textOf(lab.text).includes(x.title) && textOf(lab.text).includes(x.text)));

  // The capstone checklist: none, some and all marked, through its GET form, then cleared by its link.
  const review = await get('the capstone review', paths.learningReview(P, K.review.id));
  frame(review.text, 'review');
  fact('practiceInputs', textOf(review.text).includes(K.review.challenge));
  const reviewAction = decode((review.text.match(/<form class="wb-ls-primary wb-ls-stack wb-ls-coverage" method="get" action="([^"]*)"/) ?? [])[1] ?? '');
  fact('formsWithoutScript', Boolean(reviewAction));
  const ids = K.review.dimensions.map((/** @type {any} */ x) => x.id);
  for (const marked of [ids.slice(0, 0), ids.slice(0, 3), ids]) {
    const fields = form(review.text, reviewAction);
    if (!fields) { fact('formsWithoutScript', false); break; }
    for (const id of marked) fields.append('covered', id);
    const res = await get(`the capstone checklist with ${marked.length} marked`, submitted(reviewAction, fields));
    const at = element(res.text, /<form class="wb-ls-primary wb-ls-stack wb-ls-coverage"/, 'form');
    const checkedIds = [...at.matchAll(/<input type="checkbox" name="covered" value="([^"]+)"( checked)?>/g)].filter((m) => m[2]).map((m) => m[1]);
    const note = decode(element(at, /<p class="wb-note wb-note-quiet" role="status">/, 'p'));
    fact('coverageOnly', checkedIds.join() === marked.join() && note.includes(C.review.coverageOnly) && !/ready/i.test(note) && (marked.length === 0 || note.includes(marked.length === ids.length ? C.review.allMarked.replace('{total}', String(ids.length)) : `${marked.length} of ${ids.length}`)));
  }
  const clear = hrefs(review.text).find((h) => h === `${paths.learningReview(P, K.review.id)}#wb-ls-coverage`);
  fact('coverageOnly', Boolean(clear));

  // The worked labs (content/workbench-learning-lab): each reached from its course's card, then its five activities through the tab
  // bar's own links, Predict through its GET form with every answer in practice and in assessment, the readers opened from each
  // tab and back, and the hostile queries a lab ignores. Everything is read from the lab's content, never typed by hand.
  /** What a link out of a Reveal does, in the tabs that hold a draft: it opens a new browser tab and says so. @param {string} html */
  const linksOpenNewTab = (html) => labReveals(html).every((r) => [...r.html.matchAll(/<a\s[^>]*href="([^"]*)"([^>]*)>([\s\S]*?)<\/a>/g)]
    .every((a) => decode(a[1]).startsWith('#') || (a[2].includes('target="_blank"') && /rel="noopener"/.test(a[2]) && a[3].includes(X.newTab))));
  for (const lab of LABS) {
    const owner = /** @type {any} */ (courseById(lab.course));
    const base = paths.learningLesson(P, lab.course, lab.id);
    /** Every page of the lab walked: its tab, its Predict mode, its address and its html. @type {{tab: string, mode: string, at: string, html: string}[]} */
    const seenPages = [];
    /** @param {string} label @param {string} at @param {string} tab @param {string} [mode] */
    const visit = async (label, at, tab, mode = 'practice') => {
      const res = await get(`lab ${lab.number}: ${label}`, at);
      seenPages.push({ tab, mode, at, html: res.text });
      return /** @type {string} */ (res.text);
    };
    const waitingWords = [plain(lab.predict.rationale), ...lab.predict.answers.map((/** @type {any} */ a) => plain(a.feedback)), ...lab.explore.terms.map((/** @type {any} */ t) => plain(t.meaning))];

    /** The tab bar, the breadcrumb, the heading and the title of a lab page: five tab links with exactly the open one current, under a breadcrumb that ends at the lab inside its course. @param {string} html @param {string} tab */
    const tabsHold = (html, tab) => {
      const tags = [...element(html, /<nav class="wbm-tabs wb-ls-tabs"/, 'nav').matchAll(/<a class="wbm-tab" href="([^"]*)"([^>]*)>[\s\S]*?<span>([^<]*)<\/span>/g)];
      const top = element(html, /<div class="wb-tb-left">/, 'div');
      const crumbs = [...top.matchAll(/<a class="wb-crumb[^"]*" href="([^"]*)">[\s\S]*?<span>([^<]*)<\/span><\/a>/g)].map((m) => [decode(m[1]), decode(m[2])]);
      const last = /<span class="wb-page-title">[\s\S]*?<span>([^<]*)<\/span><\/span>/.exec(top);
      return tags.length === TABS.length
        && tags.every((m, n) => decode(m[3]) === C.lesson.tabs[TABS[n]] && decode(m[1]) === labAt(lab, TABS[n]) && !/\s(?:role|tabindex)=/.test(m[2]) && m[2].includes('aria-current="page"') === (TABS[n] === tab))
        && JSON.stringify(crumbs.map((c) => c[0])) === JSON.stringify([paths.projects(), paths.project(P), paths.learning(P), paths.learningCourse(P, owner.id)])
        && crumbs[2][1] === C.nav.catalog && crumbs[3][1] === owner.navTitle && decode(last?.[1] ?? '') === X.crumb.replace('{nn}', lab.number)
        && decode((/<title>([^<]*)<\/title>/.exec(html) ?? [])[1] ?? '').includes(lab.title)
        && decode((/<h1>([^<]*)<\/h1>/.exec(html) ?? [])[1] ?? '') === lab.title
        && textOf(element(html, /<p class="wb-kicker">/, 'p')) === C.kickers.lab.replace('{course}', owner.title).replace('{nn}', lab.number);
    };
    /** Practice and Assessment: two links with one current, the form carrying its tab and the mode, the page saying why. @param {string} html @param {string} mode */
    const modeHolds = (html, mode) => {
      const links = [...element(html, /<nav class="wb-ls-mode"/, 'nav').matchAll(/<a class="wb-ls-mode-opt" href="([^"]*)"([^>]*)>([^<]*)<\/a>/g)];
      const body = labBody(html);
      return links.length === 2 && links.every((m, n) => decode(m[1]) === labAt(lab, 'predict', ['practice', 'assessment'][n]) && decode(m[3]) === X[['practice', 'assessment'][n]] && m[2].includes('aria-current="page"') === (['practice', 'assessment'][n] === mode))
        && body.includes('<input type="hidden" name="tab" value="predict">') && body.includes('<input type="hidden" name="mode" value="assessment">') === (mode === 'assessment')
        && textOf(body).includes(mode === 'assessment' ? X.assessmentNote : X.practiceNote);
    };

    // Explore, from the course's card; then the tab bar's own links to every other activity.
    /** @type {Record<string, string>} */
    const tabPage = { explore: await visit('Explore', labAt(lab), 'explore') };
    const tabLinks = [...element(tabPage.explore, /<nav class="wbm-tabs wb-ls-tabs"/, 'nav').matchAll(/<a class="wbm-tab" href="([^"]*)"/g)].map((m) => decode(m[1]));
    fact('labTabs', JSON.stringify(tabLinks) === JSON.stringify(TABS.map((t) => labAt(lab, t))) && hrefs(pages.get(paths.learningCourse(P, owner.id)) ?? '').includes(tabLinks[0]));
    for (const [i, href] of tabLinks.entries()) if (i > 0 && TABS[i]) tabPage[TABS[i]] = await visit(C.lesson.tabs[TABS[i]], href, TABS[i]);
    for (const tab of TABS) {
      if (!tabPage[tab]) { fact('labTabs', false); continue; }
      frame(tabPage[tab], `course:${owner.id}`, true);
      fact('labTabs', tabsHold(tabPage[tab], tab));
    }

    // Predict: the mode links, then every answer through the rendered GET form, in practice and in assessment.
    const modeLinks = [...element(tabPage.predict ?? '', /<nav class="wb-ls-mode"/, 'nav').matchAll(/<a class="wb-ls-mode-opt" href="([^"]*)"/g)].map((m) => decode(m[1]));
    const predictions = { practice: tabPage.predict ?? '', assessment: modeLinks[1] ? await visit('Predict in assessment, before an answer', modeLinks[1], 'predict', 'assessment') : '' };
    const exercise = lab.predict;
    /** What an answer's feedback rests on: the kinds of the code it opens and a standard, when it cites one. @param {any} a */
    const restsOn = (a) => [...new Set([...(a.code ?? []).map((/** @type {string} */ c) => lab.code[c].kind), ...((a.references ?? []).length ? ['framework-standard'] : [])])].sort();
    for (const mode of /** @type {const} */ (['practice', 'assessment'])) {
      const first = predictions[mode];
      const action = decode((first.match(/<form class="wb-ls-panel wb-ls-exercise" method="get" action="([^"]*)" id="wb-ls-predict"/) ?? [])[1] ?? '');
      fact('labPredictGet', action.split('#')[0] === base && [...labBody(first).matchAll(/<form\b[^>]*>/g)].every((f) => /method="get"/.test(f[0]) && decode(/action="([^"]*)"/.exec(f[0])?.[1] ?? '').split('#')[0] === base));
      fact('labAssessmentMode', modeHolds(first, mode));
      const before = labBody(first);
      if (mode === 'assessment') {
        // Before an answer: no feedback, no reasoning, no code, no term card; the page says why.
        fact('labAssessmentUnaided', !before.includes('wb-ls-feedback') && !/class="wb-note (?:wb-ls-note-ok|wb-note-warn)"/.test(before) && !before.includes('wb-ls-card') && !before.includes('data-wb-ls-inspector')
          && !before.includes('wb-ls-rationale') && !before.includes('wb-ls-evidence') && waitingWords.every((w) => !textOf(before).includes(w)) && textOf(before).includes(X.afterAnswer));
      } else {
        fact('labAssessmentMode', textOf(before).includes(plain(exercise.rationale)) && labRevealHolds(labReveals(before)[0], exercise) && labReveals(before).length === ((exercise.code ?? []).length || (exercise.references ?? []).length ? 1 : 0)
          && !before.includes('wb-ls-feedback'));
      }
      for (const [i, answer] of exercise.answers.entries()) {
        const fields = form(first, action);
        if (!fields) { fact('labPredictGet', false); break; }
        fact('labPredictGet', fields.get('tab') === 'predict' && (mode === 'assessment' ? fields.get('mode') === 'assessment' : !fields.has('mode')));
        fields.set('answer', String(i));
        const html = await visit(`Predict in ${mode}, answer ${i + 1}`, submitted(action, fields), 'predict', mode);
        const at = element(html, /<form class="wb-ls-panel wb-ls-exercise" method="get" action="[^"]*" id="wb-ls-predict"/, 'form');
        const right = i === exercise.correct;
        const feedback = at.slice(at.indexOf('<div class="wb-ls-feedback">'), at.indexOf('<details class="wb-ls-rationale"><summary>'));
        const reasoning = at.slice(at.indexOf('<details class="wb-ls-rationale"><summary>'));
        const rests = element(feedback, /<p class="wb-ls-rests">/, 'p');
        // The chosen answer's feedback only, with a line naming the evidence kinds it rests on, and the answer's code and standards behind a Reveal.
        fact('labPredictGet', (at.match(/class="wb-note /g) ?? []).length === 1 && feedback.includes(`<p class="wb-note ${right ? 'wb-ls-note-ok' : 'wb-note-warn'}" role="status">`)
          && textOf(feedback).includes(right ? X.verdictRight : X.verdictWrong) && textOf(feedback).includes(plain(answer.feedback))
          && exercise.answers.every((/** @type {any} */ o, /** @type {number} */ k) => k === i || !textOf(html).includes(plain(o.feedback)))
          && new RegExp(`value="${i}" required checked`).test(at) && textOf(rests).includes(X.rests)
          && JSON.stringify([...new Set([...rests.matchAll(/data-evidence="([a-z-]+)"/g)].map((m) => m[1]))].sort()) === JSON.stringify(restsOn(answer))
          && labRevealHolds(labReveals(feedback)[0], answer) && labReveals(feedback).length === 1);
        // The reasoning and its code open once an answer is checked (in practice, freely): and in assessment the inspector with them.
        fact('labAssessmentMode', textOf(reasoning).includes(plain(exercise.rationale)) && labRevealHolds(labReveals(reasoning)[0], exercise) && modeHolds(html, mode));
        fact('labAssessmentUnaided', labBody(html).includes('data-wb-ls-inspector') && (labBody(html).match(/<article class="wb-ls-card wb-ls-term-card" id="wb-ls-term-/g) ?? []).length === lab.explore.terms.length);
      }
    }

    // Every figure of every page: exactly one evidence label of a declared kind; repository figures name the file, the lines and the
    // seven-character revision and link those lines in the reader, examples and proposals link nowhere; a repository excerpt is the
    // retained file's own lines with its own numbers; every code the lab declares is drawn somewhere, labeled.
    /** @type {Set<string>} */
    const drawnCode = new Set();
    for (const { tab, html } of seenPages) {
      const keep = tab === 'explain' || tab === 'compare';
      const from = `lab:${lab.id}:${tab}`;
      for (const f of labFigures(html)) {
        const x = f.code === undefined ? undefined : lab.code[f.code];
        if (f.code !== undefined) drawnCode.add(f.code);
        const caption = element(f.html, /<figcaption class="wb-ls-evidence-meta">/, 'figcaption');
        const tags = [...caption.matchAll(/<span class="wb-tag[^"]*wb-ls-evidence-tag" data-evidence="([^"]*)"[^>]*>([\s\S]*?)<\/span>/g)];
        const link = /<a class="wb-ls-link" href="([^"]*)"([^>]*)>([\s\S]*?)<\/a>/.exec(caption);
        const labelled = kinds.includes(f.kind) && tags.length === 1 && tags[0][1] === f.kind && textOf(tags[0][2]) === /** @type {any} */ (C.evidence)[f.kind].label;
        // A link out of a reveal in the tabs that hold a draft opens a new browser tab and says so; elsewhere it opens in place.
        const opens = Boolean(link) && (keep ? link?.[2].includes('target="_blank"') === true && link[3].includes(X.newTab) : !link?.[2].includes('target='));
        const said = (/** @type {any} */ y) => textOf(f.html).includes(plain(y.title)) && textOf(f.html).includes(plain(y.note));
        if (f.kind === 'repository-source') {
          const rev = /<code class="wb-ls-meta"[^>]*>([^<]*)<\/code>/.exec(caption);
          const lines = codeLines(f.html).filter((l) => l !== null);
          const text = x?.kind === 'repository-source' ? linesOf(retained(x.path)) : [];
          const where = x?.kind === 'repository-source' ? nameOf(x.path) : '';
          fact('labEvidenceLabels', labelled && x?.kind === 'repository-source' && (caption.match(/<a\s/g) ?? []).length === 1 && opens && said(x)
            && decode(link?.[1] ?? '') === `${paths.withQuery(paths.learningSource(P, R.id, where), { from })}#L${x?.first}`
            && textOf(link?.[3] ?? '').startsWith(X.linesFrom.replace('{file}', where).replace('{first}', String(x?.first)).replace('{last}', String(x?.last)))
            && rev?.[1] === x?.revision.slice(0, 7) && rev?.[1].length === 7);
          fact('labPinnedBytes', x?.kind === 'repository-source' && lines.length > 0 && JSON.stringify(lines.map((l) => [l?.n, l?.text])) === JSON.stringify(text.slice(x.first - 1, x.last).map((t, k) => [x.first + k, t])));
        } else if (f.kind === 'framework-standard') {
          fact('labEvidenceLabels', labelled && f.reference !== undefined && learningReferences.references.has(f.reference) && (caption.match(/<a\s/g) ?? []).length === 1 && opens
            && decode(link?.[1] ?? '') === paths.withQuery(paths.learningReference(P, f.reference), { from }));
        } else {
          fact('labEvidenceLabels', labelled && (f.kind === 'teaching-example' || f.kind === 'proposed-implementation') && x?.kind === f.kind && !/<a\s/.test(caption) && said(x));
        }
      }
    }
    const diagramPath = lab.diagram && lab.explore.path ? [lab.explore.path] : [];
    fact('labEvidenceLabels', Object.keys(lab.code).every((id) => drawnCode.has(id) || diagramPath.includes(id)));
    // Explore draws each reveal of the lab's content: the standard it cites, or the code it names, in order.
    const items = [...tabPage.explore.matchAll(/<article class="wb-ls-reveal-item" id="wb-ls-evidence-(\d+)" aria-labelledby="[^"]*">([\s\S]*?)<\/article>/g)];
    fact('labEvidenceLabels', items.length === lab.explore.reveals.length && lab.explore.reveals.every((/** @type {any} */ r, /** @type {number} */ i) => items[i]?.[1] === String(i + 1)
      && JSON.stringify(labFigures(items[i]?.[2] ?? '').map((f) => f.code ?? f.reference)) === JSON.stringify(r.kind === 'framework-standard' ? [r.reference] : r.code)));

    // The terms: each is a keyboard-reachable link in the lab's code (outside a comment or a string) at least once and opens a card on
    // the same page, which says what it means, why it is here, where it stops and how to prove the outcome.
    for (const { html } of seenPages) {
      const links = [...html.matchAll(/<a class="wb-ls-term" href="#([^"]+)" data-wb-ls-term="([^"]+)"([^>]*)>([\s\S]*?)<\/a>/g)];
      fact('labTerms', links.every((m) => {
        const t = lab.explore.terms.find((/** @type {any} */ x) => x.id === m[2]);
        return Boolean(t) && m[1] === `wb-ls-term-${m[2]}` && html.includes(`<article class="wb-ls-card wb-ls-term-card" id="${m[1]}"`) && !/tabindex=/.test(m[3])
          && decode(/aria-label="([^"]*)"/.exec(m[3])?.[1] ?? '') === C.lesson.explore.inspect.replace('{term}', t?.label) && textOf(m[4]) === t?.label && !/wb-ls-syn-(?:comment|string)/.test(m[4]);
      }));
      const body = labBody(html);
      if (body.includes('data-wb-ls-inspector')) fact('labTerms', (body.match(/<article class="wb-ls-card wb-ls-term-card" id="wb-ls-term-/g) ?? []).length === lab.explore.terms.length);
    }
    for (const t of lab.explore.terms) {
      fact('labTerms', seenPages.some(({ html }) => new RegExp(`<a class="wb-ls-term" href="#wb-ls-term-${t.id}" data-wb-ls-term="${t.id}" aria-label="[^"]*">`).test(html)));
      const card = element(tabPage.explore, new RegExp(`<article class="wb-ls-card wb-ls-term-card" id="wb-ls-term-${t.id}"`), 'article');
      fact('labTerms', card !== '' && textOf(card).includes(t.label) && textOf(card).includes(plain(t.kind))
        && [[X.termMeaning, t.meaning], [X.termWhy, t.whyHere], [X.termLimit, t.limit], [X.termProof, t.proof]].every(([k, v]) => card.includes(`<dt>${k}</dt><dd>`) && textOf(card).includes(plain(v))));
    }

    // The diagram: where the lab places one, it stands open in Explore (the placement facts measure it), its path figure, when the lab
    // has one, the last part of its text version and drawn nowhere else; no other activity draws a diagram.
    const figure = figuresOf(tabPage.explore)[0];
    if (lab.diagram) {
      const text = figure ? element(figure.html, /<details class="ig-text">/, 'details') : '';
      const sketch = lab.explore.path ? lab.code[lab.explore.path] : undefined;
      const drawn = codeLines(element(text, /<pre tabindex="0"/, 'pre')).filter((l) => l !== null);
      fact('labDiagram', figuresOf(tabPage.explore).length === 1 && figure?.html.includes(`data-diagram="${lab.diagram}" data-section="lab:${lab.id}"`) === true
        && (sketch
          // The sketch's note stands above the drawing, and the sketch is the last part of the text version.
          ? textOf(element(figure?.html ?? '', /<p class="ig-note-place" data-ig-own="note">/, 'p')) === plain(sketch.note)
            && textOf(text).includes(IW.sketch) && text.indexOf('<pre ') > text.indexOf(IW.sketch) && text.indexOf(IW.sketch) > text.lastIndexOf('<ol class="ig-text-steps"') && text.lastIndexOf('<pre ') === text.indexOf('<pre ')
            && textOf(text.slice(text.lastIndexOf('</pre>'))).trim() === '' && JSON.stringify(drawn.map((l) => [l?.n, l?.text])) === JSON.stringify(sketch.lines.map((/** @type {string} */ t, /** @type {number} */ k) => [k + 1, t]))
          : !text.includes('<pre ')));
    } else fact('labDiagram', figuresOf(tabPage.explore).length === 0 && (!lab.explore.path || tabPage.explore.includes(`data-code="${lab.explore.path}"`)));
    // Every other activity draws no figure of its own: beside each Reveal code stands a Reveal flow, its figure the lab's diagram.
    for (const t of TABS.filter((x) => x !== 'explore')) {
      const page = tabPage[t] ?? '';
      const flows = revealFlows(page);
      fact('labDiagram', figuresOf(page).length === 0 && flows.length === codeRevealsOf(page).length
        && flows.every((r, k) => r.section === `reveal:lab:${lab.id}:${t}:${k + 1}` && r.link !== undefined && flowAddress(r.link.src)?.diagram === lab.diagram));
    }

    // Compare: both lanes on every row, each lane with its own code where it has any; a row's number selects the row; at most one row is
    // marked as where the lanes part. Failure drills give the decisions to make and empty boxes, and no answer.
    const cmp = labBody(tabPage.compare ?? '');
    const cx = lab.compare;
    const steps = stepsOf(cmp);
    fact('labCompareLanes', steps.length === cx.rows.length && textOf(cmp).includes(plain(cx.question)) && textOf(cmp).includes(plain(cx.takeaway))
      && cx.lanes.every((/** @type {any} */ l) => textOf(element(cmp, /<div class="wb-ls-two wb-ls-key">/, 'div')).includes(l.title))
      && steps.filter((m) => m[1].includes('wb-ls-step-diverges')).length <= 1
      && cx.rows.every((/** @type {any} */ r, /** @type {number} */ i) => {
        const body = steps[i]?.[3] ?? '';
        const tracks = body.split('<div class="wb-ls-track">').slice(1);
        return steps[i]?.[2] === String(i + 1) && steps[i][1].includes('wb-ls-step-diverges') === Boolean(r.key) && body.includes(`<a class="wb-ls-step-n wb-ls-step-link" href="#wb-ls-step-${i + 1}"`)
          && textOf(body).includes(plain(r.title)) && (r.why === undefined || textOf(body).includes(plain(r.why))) && tracks.length === 2
          && tracks.every((t, k) => textOf(t).startsWith(cx.lanes[k].title) && textOf(t).includes(plain(r.cells[k])) && labRevealHolds(labReveals(t)[0], { code: r.code?.[k] ?? [] }) && labReveals(t).length === ((r.code?.[k] ?? []).length ? 1 : 0));
      }));
    const drills = cx.drills;
    const boxes = cmp.match(/<textarea\b[^>]*>/g) ?? [];
    const empty = [...cmp.matchAll(/<textarea id="wb-ls-drill-(\d+)-(\d+)" rows="2" placeholder="([^"]*)"><\/textarea>/g)];
    if (!drills) fact('labDrillsUnanswered', boxes.length === 0 && !textOf(cmp).includes(X.drills));
    else {
      const blocks = cmp.split('<details class="wb-ls-details" name="drill"').slice(1);
      fact('labDrillsUnanswered', textOf(cmp).includes(X.drills) && textOf(cmp).includes(plain(drills.heading)) && textOf(cmp).includes(plain(drills.instruction))
        && empty.length === drills.items.length * drills.prompts.length && boxes.length === empty.length && empty.every((m) => decode(m[3]) === X.drillAnswer)
        && blocks.length === drills.items.length && drills.items.every((/** @type {any} */ dr, /** @type {number} */ i) => textOf(blocks[i] ?? '').includes(plain(dr.title)) && textOf(blocks[i] ?? '').includes(plain(dr.text))
          && drills.prompts.every((/** @type {string} */ q) => textOf(blocks[i] ?? '').includes(plain(q))) && labRevealHolds(labReveals(blocks[i] ?? '')[0], { code: dr.code ?? [] })));
    }

    // Explain: the draft stays on the page, its code, terms and standards open in place, and a link out of a reveal opens a new browser tab
    // and says so (in Compare too, which holds drills).
    const exp = labBody(tabPage.explain ?? '');
    fact('labExplainDraft', /<textarea id="wb-ls-recall" rows="6" placeholder="[^"]*"><\/textarea>/.test(exp) && textOf(exp).includes(plain(lab.explain.question)) && textOf(exp).includes(X.explainNote)
      && lab.explain.criteria.every((/** @type {string} */ c) => textOf(exp).includes(plain(c))) && labRevealHolds(labReveals(exp)[0], lab.explain) && labReveals(exp).length === ((lab.explain.code ?? []).length || (lab.explain.references ?? []).length ? 1 : 0)
      && linksOpenNewTab(exp) && linksOpenNewTab(cmp) && labReveals(cmp).length > 0);

    // Check: what to hand in, each piece of evidence with its kind (a result marked No run recorded), what the lab does not prove and
    // a maturity ladder standing at the lab's step with every later step not yet reached.
    const chk = labBody(tabPage.check ?? '');
    const kx = lab.check;
    const headings = [...chk.matchAll(/<h2>([^<]*)<\/h2>/g)].map((m) => decode(m[1]));
    const retain = [...element(chk, /<ul class="wb-ls-retain">/, 'ul').matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => m[1]);
    const levels = X.maturity.levels;
    const standsAt = levels.findIndex((/** @type {any} */ l) => l.id === lab.maturity);
    const ladder = [...chk.matchAll(/data-maturity-level="([a-z]+)" data-state="([a-z]+)"/g)].map((m) => [m[1], m[2]]);
    fact('labCheckHonest', [X.deliverables, X.retain, X.notProven, X.impact, X.maturity.heading].every((h) => headings.includes(h))
      && JSON.stringify([...element(chk, /<ol class="wb-ls-bullets wb-ls-ordered">/, 'ol').matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => textOf(m[1]))) === JSON.stringify(kx.deliverables.map(plain))
      && retain.length === kx.retain.length && kx.retain.every((/** @type {any} */ r, /** @type {number} */ i) => retain[i].includes(`data-evidence="${r.kind}"`) && textOf(retain[i]).includes(plain(r.text)) && textOf(retain[i]).includes(/** @type {any} */ (C.evidence)[r.kind].label)
        && retain[i].includes('data-evidence-state="not-run"') === isResult(r.kind) && textOf(retain[i]).includes(X.noRun) === isResult(r.kind))
      && kx.notProven.every((/** @type {string} */ n) => textOf(chk).includes(plain(n))) && textOf(chk).includes(plain(kx.impact)) && textOf(chk).includes(X.reviewer)
      && standsAt >= 0 && JSON.stringify(ladder) === JSON.stringify(levels.map((/** @type {any} */ l, /** @type {number} */ i) => [l.id, i < standsAt ? 'reached' : i === standsAt ? 'here' : 'not']))
      && levels.every((/** @type {any} */ l) => textOf(chk).includes(l.label) && textOf(chk).includes(l.text)) && !/<button\b/.test(withoutFlows(chk))
      && labRevealHolds(labReveals(chk)[0], { code: kx.code ?? [] }) && labReveals(chk).length === ((kx.code ?? []).length ? 1 : 0));

    // The readers' way back: a source or a reference opened from a lab's tab returns to that tab (the file's lines land on the line linked).
    for (const tab of TABS) {
      /** @type {Map<string, [string, string]>} */
      const opened = new Map();
      for (const { tab: t, html } of seenPages) {
        if (t !== tab) continue;
        for (const f of labFigures(html)) {
          const link = /<a class="wb-ls-link" href="([^"]*)"/.exec(element(f.html, /<figcaption class="wb-ls-evidence-meta">/, 'figcaption'));
          if (link) opened.set(decode(link[1]).split('#')[0], [decode(link[1]), f.kind]);
        }
      }
      for (const [href, kind] of opened.values()) {
        const page = await get(`lab ${lab.number}: ${href}`, href);
        const isSource = kind === 'repository-source';
        const line = /#L(\d+)$/.exec(href)?.[1];
        fact('labReaders', isSource
          ? JSON.stringify(backOf(page.text)) === JSON.stringify([labAt(lab, tab), C.reader.backTab.replace('{tab}', C.lesson.tabs[tab])]) && Boolean(line) && page.text.includes(`<span class="wb-ls-line" id="L${line}">`)
          : JSON.stringify(backOfReference(page.text)) === JSON.stringify([labAt(lab, tab), C.reference.backLab]));
      }
      fact('labReaders', opened.size > 0 || !seenPages.some((p) => p.tab === tab && labFigures(p.html).some((g) => g.kind === 'repository-source' || g.kind === 'framework-standard')));
    }

    // Hostile queries: an undeclared mode, answer, tab or way back draws the page and no feedback (and in assessment no reasoning).
    const beyond = String(exercise.answers.length);
    for (const [label, query, tab, mode] of /** @type {[string, Record<string, string>, string, string][]} */ ([
      ['an undeclared tab, mode, answer and way back', { tab: 'nope', mode: 'evil', answer: '9', from: 'elsewhere' }, 'explore', 'practice'],
      ['Predict with an undeclared mode', { tab: 'predict', mode: 'evil' }, 'predict', 'practice'],
      ['Predict with an undeclared mode and an answer', { tab: 'predict', mode: 'evil', answer: '9' }, 'predict', 'practice'],
      ['Predict with an answer it does not declare', { tab: 'predict', answer: beyond }, 'predict', 'practice'],
      ['Predict in assessment with an answer it does not declare', { tab: 'predict', mode: 'assessment', answer: beyond }, 'predict', 'assessment'],
      ['Compare with an answer', { tab: 'compare', answer: '0' }, 'compare', 'practice'],
    ])) {
      const html = await get(`lab ${lab.number} with ${label}`, paths.withQuery(base, query)).then((r) => r.text);
      const body = labBody(html);
      fact('hostileIgnored', !html.includes('wb-ls-verdict') && !body.includes('wb-ls-feedback') && tabsHold(html, tab) && (tab !== 'predict' || modeHolds(html, mode))
        && (mode !== 'assessment' || (!body.includes('wb-ls-rationale') && waitingWords.every((w) => !textOf(body).includes(w)))));
    }
    // A way back that names no declared lab or tab is dropped: the reader returns where it would have without one.
    const sourceOf = Object.values(lab.code).find((/** @type {any} */ x) => x.kind === 'repository-source');
    const refOf = lab.basis[0];
    const plainReader = sourceOf ? backOf((await get(`lab ${lab.number}: a file opened without a way back`, paths.learningSource(P, R.id, nameOf(sourceOf.path)))).text) : [];
    for (const token of [`lab:${lab.id}:nope`, 'lab:not-declared:explore', 'lab:..:..', `lab:${lab.id}`]) {
      if (sourceOf) fact('hostileIgnored', JSON.stringify(backOf((await get(`lab ${lab.number}: a file with a hostile way back`, paths.withQuery(paths.learningSource(P, R.id, nameOf(sourceOf.path)), { from: token }))).text)) === JSON.stringify(plainReader));
      fact('hostileIgnored', JSON.stringify(backOfReference((await get(`lab ${lab.number}: a reference with a hostile way back`, paths.withQuery(paths.learningReference(P, refOf), { from: token }))).text)) === JSON.stringify([paths.learning(P), C.reference.backCatalog]));
    }
    // A lab belongs to the course that owns it and answers 404 under any other, and under no course or project that hosts none.
    for (const other of K.courses.filter((/** @type {any} */ c) => c.id !== lab.course)) await get(`lab ${lab.number} under ${other.id}, which does not own it`, paths.learningLesson(P, other.id, lab.id), 404);
    await get(`lab ${lab.number} under an undeclared course`, paths.learningLesson(P, 'not-declared', lab.id), 404);
    const away = workbenchProjects.find((p) => p.id !== P && !p.roles);
    if (away) await get(`lab ${lab.number} under a project that does not host the studio`, paths.learningLesson(away.id, lab.course, lab.id), 404);
    fact('undeclaredNotFound', true);
  }
  for (const c of BRIEFS) await get(`an undeclared lab under ${c.id}`, paths.learningLesson(P, c.id, 'not-declared'), 404);
  // Every lab an invariant names was walked, and each course that lists labs was seen.
  fact('caseStudyInvariants', Q.invariants.every((/** @type {any} */ v) => v.labs.every((/** @type {string} */ id) => pages.has(labAt(LABS.find((l) => l.id === id))))));
  fact('labsHonest', labCourses.some((c) => c.labs.length + c.sharedLabs.length === 0) && labCourses.some((c) => c.labs.length + c.sharedLabs.length > 0));

  // Hostile and undeclared: the page and no feedback; 404 for what isn't declared or a project that doesn't host it.
  const hostile = await get('the lesson with a hostile query', paths.withQuery(LESSON, { tab: 'nope', answer: '9', case: 'Z-99', from: 'elsewhere' }));
  fact('hostileIgnored', hostile.text.includes('aria-current="page"><svg') && !/class="wb-note (?:wb-ls-note-ok|wb-note-warn)"/.test(hostile.text));
  const hostileCase = await get('the clinic with an undeclared case', `${paths.learningCases(P)}?case=Z-99&answer=0`);
  fact('hostileIgnored', !/class="wb-note (?:wb-ls-note-ok|wb-note-warn)"/.test(hostileCase.text));
  const tooFar = await get('the lesson\'s Predict with an answer it does not declare', paths.withQuery(LESSON, { tab: 'predict', answer: String(L.predict.answers.length) }));
  fact('hostileIgnored', !/class="wb-note (?:wb-ls-note-ok|wb-note-warn)"/.test(tooFar.text));
  const hostileFrom = await get('a file with a hostile way back', `${paths.learningSource(P, R.id, nameOf(other))}?from=%3Cscript%3E`);
  fact('hostileIgnored', backOf(hostileFrom.text)[0] === paths.learningCourse(P, R.id));
  const elsewhere = workbenchProjects.find((p) => p.id !== P && !p.roles);
  for (const [label, at] of [
    ['an undeclared path', paths.learningPath(P, 'not-declared')],
    ['an undeclared course', paths.learningCourse(P, 'not-declared')],
    ['an undeclared lesson', paths.learningLesson(P, R.id, '99.9')],
    ['an undeclared lab', paths.learningLab(P, 'not-declared')],
    ['an undeclared review', paths.learningReview(P, 'not-declared')],
    ['an undeclared reference', paths.learningReference(P, 'not-declared')],
    ['an undeclared case study', paths.learningCaseStudy(P, 'not-declared')],
    ['a course file under a course of lesson briefs', paths.learningSource(P, BRIEFS[0].id, nameOf(L.file))],
    ['a lesson under a course of lesson briefs', paths.learningLesson(P, BRIEFS[0].id, L.id)],
    ['an undeclared course file', paths.learningSource(P, R.id, 'Undeclared.java')],
    ['a course file under an undeclared course', paths.learningSource(P, 'not-declared', nameOf(L.file))],
    ['an investigation the course does not publish', paths.learningAnalysis(P, R.id, nameOf(other))],
    ['an investigation of an undeclared file', paths.learningAnalysis(P, R.id, 'Undeclared.java')],
    ...(elsewhere ? [['a project that does not host the studio', paths.learning(elsewhere.id)], ['the case study under a project that does not host the studio', paths.learningCaseStudy(elsewhere.id, Q.id)], ['a course file under a project that does not host the studio', paths.learningSource(elsewhere.id, R.id, nameOf(L.file))],
      ['an investigation under a project that does not host the studio', paths.learningAnalysis(elsewhere.id, R.id, nameOf(R.analyses[0]?.file ?? L.file))]] : []),
  ]) await get(label, at, 404);
  fact('undeclaredNotFound', true);
  // Terms carried tooltips in Explore, on every tab's Reveal code, in the reader's code and documents, and in Analyze
  // code; lesson notes and terms that span tokens were drawn.
  fact('tooltipSurfaces', Object.values(surfaces).every((n) => n > 0));

  // Every Reveal flow's figure, fetched where the Reveal flow's link says, as the script does when it first opens: one request for each address, its
  // page measured with the others. A flow address the diagrams do not declare answers 404, and a hostile query draws the figure with all its flows.
  for (const [n, src] of [...new Set([...pages.values()].flatMap(figureAddresses))].entries()) await get(`the figure of Reveal flow ${n + 1}`, src);
  const several = /** @type {string} */ ([...learningDiagrams.keys()].find((id) => flowsOfDiagram(id).length > 1));
  const hostileFlow = await get('a Reveal flow with a hostile query', paths.withQuery(paths.learningFlow(P, several), { flows: '<script>,nope', focus: 'nope,<b>', trace: 'nope', layout: 'nope', theme: 'nope', part: '<script>', view: 'nope' }));
  const hostileFigure = figuresOf(hostileFlow.text);
  fact('hostileIgnored', hostileFigure.length === 1 && rootOf(hostileFigure[0].html)['data-ig-part'] === figurePrefix(`flow:${several}`) && !/<script(?![^>]*\ssrc=)/.test(hostileFlow.text)
    && same([...bareOf(hostileFigure[0].html).matchAll(/data-ig-trace="([^"]*)"( aria-current="true")?/g)].map((m) => [m[1], Boolean(m[2])]), flowsOfDiagram(several).map((x, i) => [x.id, i === 0])));
  await get('a Reveal flow of an undeclared diagram', paths.learningFlow(P, 'not-declared'), 404);
  // One Reveal flow in every layout it offers, in each theme, as its Layout drop-down opens it with no script: every layout is drawn by one engine,
  // so one diagram shows every kind of figure the layer draws (a backdrop's artwork, the links an opening draws, a sheet's panels) and the pages
  // measured provide what the layer's script queries. They are rendered pages, not pages of the walk: the facts about where diagrams are drawn
  // count the studio's own figures.
  for (const y of layoutsOf(several)) {
    for (const theme of infographicLayer.layer.themes.list) {
      const label = `Reveal flow ${several} in ${y.layout}, ${theme.id}`;
      assert.equal((await b.get(label, paths.withQuery(paths.learningFlow(P, several), { layout: y.layout, theme: theme.id }))).status, 200, `${label}: status`);
    }
  }

  // Teaching diagrams: every page walked draws exactly the diagrams the catalog places on it, open in the page or as a Reveal flow's link to its figure,
  // and a Reveal flow beside each Reveal code, each as the standard asks (figurePageFacts); no Reveal code holds a figure; every declared diagram is drawn
  // as often as it is placed. The Reveal flows themselves are data the observation run records (contracts/observed/learning-reveal-flows), below.
  /** The sections each diagram is drawn in over the pages walked, and the ones a Reveal flow beside a Reveal code is. @type {Map<string, Set<string>>} */
  const drawnIn = new Map(), besideIn = new Map();
  /** @param {Map<string, Set<string>>} map @param {string} id @param {string} section */
  const add = (map, id, section) => map.set(id, new Set([...(map.get(id) ?? []), section]));
  for (const [at, markup] of pages) {
    if (workspacePages.has(at)) continue; // Workspace figures were measured against their own placements above.
    const { facts: held, red } = figurePageFacts(at, markup);
    for (const [k, ok] of Object.entries(held)) fact(k, ok);
    if (process.env.LDEBUG) for (const r of red) console.error('RED', r);
    if (flowAddress(at)) continue;
    const beside = pairedOn(at, markup);
    for (const x of figuresOf(markup)) add(drawnIn, x.diagram, x.section);
    for (const r of revealFlows(markup)) { const a = r.link ? flowAddress(r.link.src) : null; if (a) add(drawnIn, a.diagram, r.section); }
    for (let k = 1; beside && k <= beside.count; k += 1) add(besideIn, beside.diagram, `${beside.scope}:${k}`);
  }
  for (const id of learningDiagrams.keys()) fact('diagramsPlaced', same([...(drawnIn.get(id) ?? [])].sort(), [...placements.filter((p) => p.diagram === id).map((p) => p.section), ...(besideIn.get(id) ?? [])].sort()));
  for (const k of ['diagramsPlaced', 'diagramsDescribed', 'diagramsFlows', 'diagramsMotion', 'diagramsText', 'diagramsFont', 'spatialSwitch', 'spatialParts', 'spatialView', 'spatialCatalog', 'spatialScene']) assert.ok(k in facts, `the walk measured ${k}`);

  // Nothing the studio does admits a run or stores a conversation.
  fact('nothingKept', fake.admissions.length === admissionsBefore && (await app.content.list('workbench')).length === 0);
  return { app, facts, pages };
}

/**
 * A second app that retains the lesson's file with one byte changed and a cited test not at all: the reader, Explore
 * and Reveal code draw them held and missing, never their lines.
 * @param {{
 *   t: import('node:test').TestContext,
 *   boot: (t: import('node:test').TestContext, opts?: any) => Promise<any>,
 *   bootOpts: Record<string, unknown>,
 *   fetchFor: (app: any) => (label: string, req: import('./server-harness.js').RequestOptions) => Promise<any>,
 * }} o
 * @param {(name: string, holds: boolean) => void} fact
 */
async function driveHeld({ t, boot, bootOpts, fetchFor }, fact) {
  const digestOf = (/** @type {string} */ p) => R.source.files.find((/** @type {any} */ f) => f.path === p).digest;
  const missing = L.check.limits.tests.find((/** @type {any} */ x) => x.path !== L.file).path;
  const objects = { ...learningSources };
  objects[digestOf(L.file)] = `${objects[digestOf(L.file)]} `;
  delete objects[digestOf(missing)];
  const { app } = await bootIdentity(t, boot, { roles: ['workbench'], boot: { ...bootOpts, learningSources: objects } });
  const { cookie } = await signIn(app);
  const b = workbenchBrowser(app, fetchFor(app), { cookie });
  /** @param {string} label @param {string} at */
  const get = async (label, at) => {
    const res = await b.get(`held: ${label}`, at.split('#')[0]);
    assert.equal(res.status, 200, `held: ${label}: status`);
    return res.text;
  };
  const held = await get('the lesson\'s file', readerHref(L.file, 'explore'));
  const gone = await get('a cited test', readerHref(missing, 'check'));
  fact('heldFailsClosed', textOf(held).includes(C.reader.held) && !held.includes('class="wb-ls-line"')
    && textOf(gone).includes(C.reader.missing) && !gone.includes('class="wb-ls-line"'));
  const explore = await get('Explore', LESSON);
  const panel = explore.slice(explore.indexOf('<div class="wb-ls-code-body">'), explore.indexOf('<p class="wb-ls-caption">'));
  fact('heldFailsClosed', textOf(panel).includes(C.reader.held) && !panel.includes('class="wb-ls-line"'));
  const states = { [L.file]: /** @type {const} */ ('held'), [missing]: /** @type {const} */ ('missing') };
  const check = await get('Check', paths.withQuery(LESSON, { tab: 'check' }));
  const reveals = revealsOf(check);
  fact('heldFailsClosed', reveals.length === 3 && revealHolds(reveals[0], L.check.code, 'check', states) && revealHolds(reveals[1], L.check.limits.code, 'check', states)
    && [L.check.code, L.check.limits.code].flat().some((/** @type {string} */ id) => L.code[id].path === missing) && [L.check.code, L.check.limits.code].flat().some((/** @type {string} */ id) => L.code[id].path === L.file));
  // Analyze code reveals the same files: held and missing there too.
  for (const a of R.analyses) {
    const page = await get(`Analyze code: ${nameOf(a.file)}`, paths.learningAnalysis(P, R.id, nameOf(a.file)));
    const code = { ...L.code, ...a.code };
    const claims = [...a.flow, ...a.findings, ...a.solid, ...a.proof, ...a.alternatives];
    const shown = revealsOf(page);
    fact('heldFailsClosed', shown.length === claims.length && claims.every((x, i) => revealHolds(shown[i], x.code, undefined, states, code)));
  }
  // The worked labs draw the same held file as held (its note, its link, no line) wherever they excerpt it, and the lab's other
  // excerpts as they are.
  let heldExcerpts = 0;
  for (const lab of LABS.filter((l) => Object.values(l.code).some((/** @type {any} */ x) => x.kind === 'repository-source' && states[x.path]))) {
    for (const tab of TABS) {
      for (const figure of labFigures(await get(`lab ${lab.number} ${tab}`, labAt(lab, tab)))) {
        const x = figure.code === undefined ? undefined : lab.code[figure.code];
        if (x?.kind !== 'repository-source' || !states[x.path]) continue;
        heldExcerpts += 1;
        fact('heldFailsClosed', codeLines(figure.html).filter((l) => l !== null).length === 0 && textOf(figure.html).includes(states[x.path] === 'held' ? C.reader.held : C.reader.missing) && hrefs(figure.html).filter((h) => !h.startsWith('#i-')).length === 1);
      }
    }
  }
  fact('heldFailsClosed', heldExcerpts > 0);
}

/**
 * @param {{
 *   t: import('node:test').TestContext,
 *   grab: (app: any, label: string, req: import('./server-harness.js').RequestOptions) => Promise<any>,
 *   bootReal: (t: import('node:test').TestContext, opts?: any) => Promise<any>,
 * }} ctx
 */
export async function renderWorkbenchLearningPages({ t, grab, bootReal }) {
  const views = learningViews();
  const run = { t, boot: bootReal, bootOpts: { loadView: views.loadView }, fetchFor: (/** @type {any} */ app) => (/** @type {string} */ label, /** @type {any} */ req) => grab(app, `workbench learning: ${label}`, req) };
  await drive(run);
  await driveHeld(run, () => {});
}

/**
 * @param {{t: import('node:test').TestContext, add: (file: string, label: string, value: unknown) => void}} ctx
 */
export async function observeWorkbenchLearning({ t, add }) {
  /** @type {{key: string, ctx: any}[]} */
  const seen = [];
  const views = learningViews((key, ctx) => seen.push({ key, ctx }));
  const query = (/** @type {string} */ label, /** @type {string} */ location) =>
    add('query/workbench-learning.schema.json', label, readQueryValues(/** @type {any} */ (querySchemas)['workbench-learning'], /** @type {any} */ (queryValidators)['workbench-learning'], new URL(location, 'http://redirect.invalid').searchParams));
  const run = {
    t,
    boot: startApp,
    bootOpts: { loadView: views.loadView, publicDir: PUBLIC_DIR, captureLogs: true },
    fetchFor: (/** @type {any} */ app) => async (/** @type {string} */ label, /** @type {any} */ req) => {
      // The query the page reads: every request's own, and every link the studio's pages render.
      if (String(req.path).includes('/learning') && String(req.path).includes('?')) query(`workbench learning: ${label}: request ${req.path}`, String(req.path));
      const res = await app.request(req);
      for (const href of hrefs(res.text ?? '')) {
        if (href.startsWith(paths.learning(C.project)) && href.includes('?')) query(`workbench learning: ${label}: link ${href}`, href);
      }
      return res;
    },
  };
  const { app, facts, pages } = await drive(run);
  await driveHeld(run, (name, holds) => { facts[name] = (facts[name] ?? true) && holds; });
  // What each page carries as data: its Reveal flows, which the contract says stand after every Reveal code, none the same; each Layout drop-down it
  // draws, as the contract says a learner sees it.
  for (const [at, markup] of pages) {
    add('observed/learning-reveal-flows.schema.json', `workbench learning: ${at}: its Reveal flows`, revealFlowsObserved(markup));
    for (const [n, observed] of layoutsObserved(markup).entries()) add('observed/learning-flow-layouts.schema.json', `workbench learning: ${at}: Layout drop-down ${n + 1}`, observed);
  }
  // A hostile query: every parameter the contract names, with a value it refuses.
  query('workbench learning: a Reveal flow with a hostile query', `${paths.learningFlow(C.project, [...learningDiagrams.keys()][0])}?flows=%3Cscript%3E%2Cnope&focus=nope%2C%3Cb%3E&trace=nope&layout=nope&theme=nope&part=%3Cscript%3E&view=nope`);
  query('workbench learning: a hostile query', `${paths.learning(C.project)}?tab=%3Cscript%3E&answer=-1&case=..%2F..&covered=R0&covered=R0&from=%2F%2Fevil`);
  query('workbench learning: a reference with a hostile way back', `${paths.learningReference(C.project, [...learningReferences.references.keys()][0])}?from=course%3A..%2F..`);
  query('workbench learning: a worked lab with a hostile query', `${paths.learningLesson(C.project, LABS[0].course, LABS[0].id)}?tab=%3Cscript%3E&mode=evil&answer=-1&from=lab%3A..%3A..`);
  query('workbench learning: a reference with a hostile lab way back', `${paths.learningReference(C.project, [...learningReferences.references.keys()][0])}?from=lab%3A..%2F..%3Aexplore`);

  add('observed/learning-studio.schema.json', 'workbench learning: the screen facts, measured through the rendered pages and forms', facts);
  app.logs().forEach((/** @type {any} */ record, /** @type {number} */ n) => add('observed/log-record.schema.json', `workbench learning log line ${n + 1} ("${record.msg}")`, record));

  // The observation run drew every studio page.
  const keys = new Set(seen.map((s) => s.key));
  for (const key of STUDIO_KEYS) assert.ok(keys.has(key), `the observation run rendered ${key}`);
  for (const { key, ctx } of seen) add('page-context.schema.json', `workbench learning: ctx for view "${key}" at ${ctx.path}`, ctx);
}
