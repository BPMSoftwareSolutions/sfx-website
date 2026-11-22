// @ts-check
/**
 * The Learning Studio in the crawls (designs/learning-studio v0.9; src/server/workbench/learning-admin.js,
 * src/views/workbench/learning.js), wired into both crawls by the foundation:
 *
 *   renderWorkbenchLearningPages  every page state, through the real app, for G2 and the rendered-classes and
 *                                 client-hooks contracts (real-app.js)
 *   observeWorkbenchLearning      for the contract crawl (observe.js): every page context (page-context, whose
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
 * policy/learning-diagram-theme), the Spatial view's scenes and objects (src/policy/learning-spatial.js) and the paths, never typed by hand.
 * Every figure's view data (data-sp-view) and every page's catalog (data-sp-catalog) is also observed against its own contract
 * (workbench/learning-spatial-view, workbench/learning-spatial-catalog). Nothing the studio does
 * admits a run or stores anything: the crawl asserts it against the fake API and the store.
 */
import assert from 'node:assert/strict';
import { escapeHtml } from '../../src/lib/html.js';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT_DIR } from '../../src/config.js';
import { defaultViewLoader } from '../../src/app.js';
import { endpoints } from '../../src/policy/endpoints.js';
import { learningSourcePolicy } from '../../src/policy/learning-source.js';
import { diagramKit, learningDiagrams } from '../../src/policy/learning-diagram.js';
import { sceneOf, spatialObjects, unpackView } from '../../src/policy/learning-spatial.js';
import { infographicLayer } from '../../src/policy/infographic.js';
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
  practice: [paths.learningCases(P), paths.learningLab(P, K.lab.id), paths.learningReview(P, K.review.id), paths.learningSceneBuilder(P)],
};
const LESSON = paths.learningLesson(P, R.id, L.id);
/** The case study's address, and the briefs course each brief and module it names belongs to. */
const CASE = paths.learningCaseStudy(P, Q.id);
/** @param {string} id */
const courseOfBrief = (id) => BRIEFS.find((/** @type {any} */ c) => briefsOf(c).some((/** @type {any} */ b) => b.id === id));
/** @param {string} id */
const courseOfModule = (id) => BRIEFS.find((/** @type {any} */ c) => c.modules.some((/** @type {any} */ m) => m.id === id));
const TABS = ['explore', 'predict', 'compare', 'explain', 'check'];
const STUDIO_KEYS = ['workbench-learning', 'workbench-learning-path', 'workbench-learning-course', 'workbench-learning-lesson', 'workbench-learning-cases', 'workbench-learning-lab', 'workbench-learning-review', 'workbench-learning-source', 'workbench-learning-analysis', 'workbench-learning-reference', 'workbench-learning-case-study', 'workbench-learning-worked-lab', 'workbench-learning-module', 'workbench-learning-laboratory'];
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

/** The teaching diagram figure's words. @type {any} */
const G = C.diagram;
/** The stylesheet the studio's pages load, as the app serves it. */
const STYLESHEET = '/css/workbench-learning.css';
const css = fs.readFileSync(path.join(PUBLIC_DIR, STYLESHEET), 'utf8');
/**
 * Where the catalog and the case study place a diagram, and the page that draws it; open: it stands in its section
 * (the case study's Follow one batch), otherwise in a closed Reveal flow.
 * @type {{section: string, diagram: string, flows: string[] | undefined, context: string, page: string, open?: boolean}[]}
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
  ...LABS.filter((l) => l.diagram).map((l) => ({ section: `lab:${l.id}`, diagram: l.diagram, flows: undefined, context: l.title, page: `worked:${l.id}`, open: true })),
  { section: 'case:people', diagram: Q.diagrams.people, flows: undefined, context: C.case.people, page: 'case' },
  { section: 'case:follow', diagram: Q.diagrams.follow, flows: undefined, context: C.case.follow, page: 'case', open: true },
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
 * The placement a page's Reveal code adds (DIAGRAMS.md §6; src/lib/learning-reveals.js): the page's diagram drawn once, as the template
 * every Reveal flow beside a Reveal code draws its own figure from (the lesson's and its investigations' reveals diagram, a worked lab's
 * own); none on a page without Reveal code, and none on the case study, whose Reveal code stands beside the Scenarios diagram it places.
 * @param {string} at @param {string} html
 */
function pairedOn(at, html) {
  if (!codeRevealsOf(html).length) return null;
  const page = pageOf(at);
  if (page === 'case') return null;
  /** @param {string} scope @param {string} diagram */
  const template = (scope, diagram) => ({ section: `tpl:${scope}`, diagram, flows: undefined, context: '', page, template: true });
  if (page === 'analysis') return template('reveal:analysis', L.reveals);
  if (TABS.includes(page)) return template(`reveal:lesson:${L.id}:${page}`, L.reveals);
  const lab = LABS.find((l) => page.startsWith(`worked:${l.id}:`));
  return lab ? template(`reveal:lab:${lab.id}:${page.slice(`worked:${lab.id}:`.length)}`, lab.diagram) : null;
}
/**
 * A page's Reveal flows as data, for contracts/observed/learning-reveal-flows (the owner, 2026-11-20: tests driven by the contract):
 * what stands directly after each Reveal code, and each Reveal flow that draws its own figure: whether the page holds the template it
 * draws from, the flow it shows and the edges it marks (sorted, so two that mark the same edges read the same).
 * @param {string} html
 */
function revealFlowsObserved(html) {
  const templates = new Set([...html.matchAll(/<template id="([^"]+)" data-dg-prefix="\1">/g)].map((m) => m[1]));
  return {
    afterCode: codeRevealsOf(html).map((r) => (/^\s*<details class="dg-reveal" data-flow-reveal[ >]/.test(html.slice(r.end)) ? 'reveal-flow' : 'other')),
    flows: [...html.matchAll(/<details class="dg-reveal" data-flow-reveal data-section="[^"]*" data-dg-template="([^"]+)" data-dg-prefix="[^"]+" data-dg-flow="(\d+)" data-dg-focus="([^"]*)">/g)]
      .map((m) => ({ template: templates.has(m[1]) ? 'on-page' : 'missing', flow: Number(m[2]), focus: m[3].split(' ').sort() })),
  };
}
/**
 * Every Layout drop-down a page draws (designs/infographic-layer), for contracts/observed/learning-flow-layouts: in a figure's bar, the
 * picker it is (a select inside a form with a submit button, so a layout is reachable with no script), its options' values in order, the
 * one selected, and the order the bar stands in (the drop-down, Flat | Spatial, Dark | Light). The studio's own figure (dg-) and a layout's
 * figure (ig-) are measured alike. @param {string} html
 */
export function layoutsObserved(html) {
  return [...html.matchAll(/<figcaption class="(?:ig|dg)-cap">([\s\S]*?)<\/figcaption>/g)].map((m) => m[1]).filter((cap) => /<form class="(?:ig|dg)-layout"/.test(cap)).map((cap) => {
    const form = /<form class="(?:ig|dg)-layout"[^>]*>([\s\S]*?)<\/form>/.exec(cap)?.[1] ?? '';
    const select = /<select name="layout"[^>]*>([\s\S]*?)<\/select>/.exec(form)?.[1];
    const options = [...(select ?? '').matchAll(/<option value="([^"]+)"/g)].map((o) => decode(o[1]));
    const selected = /<option value="([^"]+)"[^>]* selected[ >]/.exec(select ?? '')?.[1];
    const at = /** @type {[string, number][]} */ ([['layout', cap.search(/<form class="(?:ig|dg)-layout"/)], ['views', cap.search(/<nav class="ig-views" |<span class="sp-switch"/)], ['themes', cap.search(/<nav class="ig-views ig-themes"|<nav class="dg-themes"/)]]);
    return {
      picker: select !== undefined && /<button type="submit"/.test(form) ? 'select-in-form' : 'other',
      options, ...(selected === undefined ? {} : { selected: decode(selected) }),
      inBar: at.filter(([, i]) => i >= 0).sort((a, b) => a[1] - b[1]).map(([k]) => k),
    };
  });
}
const REVEAL_END = '</figure></div></details>';
/**
 * Every Reveal flow a page draws holding its figure: its section, whether it is open, and its html to the end of its figure. A Reveal
 * flow beside a Reveal code holds none (its script copies one from the page's template), so it is not one of these.
 * @param {string} html
 */
function revealFlows(html) {
  return [...html.matchAll(/<details class="dg-reveal" data-flow-reveal( open)? data-section="([^"]*)"([^>]*)>/g)].filter((m) => !m[3].includes('data-dg-template=')).map((m) => {
    const end = html.indexOf(REVEAL_END, m.index);
    return { section: decode(m[2]), open: Boolean(m[1]), template: false, html: end < 0 ? '' : html.slice(m.index, end + REVEAL_END.length) };
  });
}
/**
 * Every figure a page draws: in a Reveal flow (open: false), standing in its section (open: true) or in the template its Reveal flows
 * copy (template: true, section tpl:...): its section and its html, from the figure to its end (a figure holds no other figure).
 * @param {string} html
 */
function figuresOf(html) {
  const revealed = revealFlows(html);
  const others = [...html.matchAll(/<figure class="dg-figure" data-evidence="teaching-example" data-diagram="[^"]*" data-section="([^"]*)">/g)]
    .filter((m) => !revealed.some((r) => r.section === decode(m[1])))
    .map((m) => {
      const template = decode(m[1]).startsWith('tpl:') && html.lastIndexOf('<template id="', m.index) > html.lastIndexOf('</template>', m.index);
      return { section: decode(m[1]), open: !template, template, html: html.slice(m.index, html.indexOf('</figure>', m.index) + '</figure>'.length) };
    });
  return [...revealed, ...others];
}

/**
 * What a placed diagram draws, measured from the content against the standard: whether it is in a closed Reveal flow
 * named for what it is for, or standing open where it is placed open (placed); an image with its own title and description, labeled a teaching example and
 * animated, with no style of its own (described: its description is the diagram's own when it declares one, else the engine's, which names every node); one Trace radio per offered flow in order, the first checked, when it
 * has several (flows); a dot for every edge of every flow and a stop control (motion); and a text version of every group,
 * every offered flow's steps and every note (text).
 * @param {{section: string, diagram: string, flows: string[] | undefined, context: string, open?: boolean, template?: boolean}} p @param {{open: boolean, template?: boolean, html: string}} drawn
 */
function figureFacts(p, drawn) {
  const spec = /** @type {any} */ (learningDiagrams.get(p.diagram)).spec;
  const flows = spec.flows ?? [{ id: 'flow', label: spec.title, edges: spec.flow }];
  const offered = p.flows ? p.flows.map((id) => flows.find((/** @type {any} */ x) => x.id === id)) : flows;
  /** @param {string} id */
  const label = (id) => spec.nodes.find((/** @type {any} */ n) => n.id === id).label;
  // As the page and the drawing escape text: & < > " and ' (src/lib/html.js, src/lib/learning-diagram.js).
  const escaped = escapeHtml;
  const h = drawn.html;
  const svg = element(h, /<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/, 'svg');
  const ids = /aria-labelledby="([^"]+) ([^"]+)"/.exec(svg);
  const desc = ids ? textOf((new RegExp(`<desc id="${ids[2]}">([\\s\\S]*?)</desc>`).exec(svg) ?? [])[1] ?? '') : '';
  const text = element(h, /<details class="dg-text">/, 'details');
  const said = textOf(text);
  const radios = [...h.matchAll(/<input type="radio" class="dg-pick-input" name="[^"]+" value="(\d+)"( checked)?>/g)];
  const dots = flows.reduce((/** @type {number} */ n, /** @type {any} */ x) => n + x.edges.length, 0) * (diagramKit.theme.motion.dot.trail + 1);
  return {
    placed: (p.template
      ? Boolean(drawn.template)
      : drawn.open === Boolean(p.open) && !drawn.template
        && (p.open || (h.includes(`<span class="visually-hidden"> ${G.revealFor.replace('{context}', p.context)}</span>`) && textOf(h.slice(0, h.indexOf('</summary>'))).includes(G.reveal))))
      && h.includes(`data-evidence="teaching-example" data-diagram="${p.diagram}" data-section="${p.section}"`),
    described: Boolean(ids) && /role="img"/.test(svg) && svg.includes(`<title id="${ids?.[1]}">${escaped(spec.title)}</title>`)
      && desc.length > 0 && (spec.description === undefined ? spec.nodes.every((/** @type {any} */ n) => desc.includes(n.label)) : desc === spec.description) && !/<style[\s>]|\sstyle=/.test(svg)
      && h.includes(`<span class="dg-tag">${G.tag}</span><b>${escaped(spec.title)}</b><span class="dg-meta">${G.animated}</span>`),
    flows: flows.length > 1
      ? radios.length === offered.length && offered.every((/** @type {any} */ x, /** @type {number} */ i) => Number(radios[i][1]) === flows.indexOf(x) + 1 && Boolean(radios[i][2]) === (i === 0) && h.includes(`<span>${escaped(x.label)}</span></label>`))
        && (svg.match(/class="dg-part" data-on="/g) ?? []).length > 0
      : radios.length === 0 && !/class="dg-part"/.test(svg),
    motion: (svg.match(/<animateMotion /g) ?? []).length === dots && h.includes('<input type="checkbox" class="dg-stop-input" data-dg-motion>') && h.includes(G.stop) && h.includes(G.motionNote),
    text: text.length > 0 && spec.groups.every((/** @type {any} */ g) => said.includes(g.label)) && (spec.notes ?? []).every((/** @type {any} */ n) => said.includes(n.label))
      && offered.every((/** @type {any} */ x) => (flows.length < 2 || said.includes(x.label)) && x.edges.every((/** @type {string} */ id) => {
        const e = spec.edges.find((/** @type {any} */ y) => y.id === id);
        return said.includes(G.step.replace('{from}', label(e.from)).replace('{to}', label(e.to)));
      })),
  };
}

/* ------------------------------------------------------------------ the Spatial view */

/** The Spatial view's words (content/workbench-learning diagram.spatial). @type {any} */
const SP = G.spatial;
/** The scripts and the stylesheet a page that draws a figure loads, the scripts after the workbench's own: the shared 3D engine, then the Spatial view's. */
const SPATIAL_ENGINE = '/js/spatial-engine.js';
const SPATIAL_SCRIPT = '/js/workbench-spatial.js';
const SPATIAL_STYLES = '/css/workbench-spatial.css';
/** Data a page carries in a single-quoted attribute has only its ampersands and apostrophes escaped. @param {string} s */
const unescapeJson = (s) => s.replace(/&(amp|#39);/g, (_, c) => (c === 'amp' ? '&' : "'"));
/**
 * The JSON a block of html carries in each attribute of this name, in order; text that is not JSON is kept as it is, so the contract
 * it is observed against refuses it. @param {string} html @param {string} name @returns {any[]}
 */
const jsonAttributes = (html, name) => [...html.matchAll(new RegExp(`\\s${name}='([^']*)'`, 'g'))].map((m) => {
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

/** A placed figure's own html, from the figure to its end. @param {string} html */
const figureHtml = (html) => { const at = html.indexOf('<figure class="dg-figure"'); return at < 0 ? '' : html.slice(at, html.indexOf('</figure>', at) + '</figure>'.length); };
/** The view data of every figure a page draws, by section (what each figure's stage carries). @param {string} markup */
export const viewsOf = (markup) => figuresOf(markup).map((x) => ({ section: x.section, data: jsonAttributes(figureHtml(x.html), 'data-sp-view') }));

/**
 * What a figure carries for the Spatial view, measured against the content, the diagram's spec and the loaded scene, never typed:
 *   switch  the Flat and Spatial switch stands in the figure's head, hidden, Flat pressed, in the content's words
 *   parts   every node and note of the drawing is one named part (inside its flow part when the diagram has several), and nothing else is
 *   view    the view data names the diagram's groups, nodes (each with its scene's entity type), notes, edges and flows, and the drawing has an edge and a route for each
 *   scene   a pill and a chip for each node, a plate label for each group, a tag for each note and labeled edge, the toolbar, the step bar, the inspector and the keys
 * @param {{section: string, diagram: string, flows: string[] | undefined}} p @param {{html: string}} drawn
 * @returns {{switch: boolean, parts: boolean, view: boolean, scene: boolean}}
 */
function spatialFacts(p, drawn) {
  const spec = /** @type {any} */ (learningDiagrams.get(p.diagram)).spec;
  const flows = flowsOf(spec);
  const offered = p.flows ? p.flows.map((id) => flows.find((/** @type {any} */ x) => x.id === id)) : flows;
  const f = figureHtml(drawn.html);
  const svg = element(f, /<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/, 'svg');
  const prefix = /aria-labelledby="([^"]+)-title [^"]+"/.exec(svg)?.[1] ?? '';
  /** @param {string} id */
  const nodeOf = (id) => spec.nodes.find((/** @type {any} */ n) => n.id === id);
  const kinds = sceneOf(p.diagram);
  const nodeIds = spec.nodes.map((/** @type {any} */ n) => n.id);
  /** @param {any} g */
  const groupLabel = (g) => (g.detail ? `${g.label} ${g.detail}` : g.label);

  // The switch.
  const sw = element(element(f, /<figcaption class="dg-cap">/, 'figcaption'), /<span class="sp-switch"/, 'span');
  const opts = tagsOf(sw, /<button [^>]*class="sp-opt"[^>]*>/g);
  const switchHolds = carries(startOf(sw, /<span class="sp-switch"[^>]*>/), { role: 'group', 'aria-label': SP.presentation, hidden: '' }) && (f.match(/class="sp-switch"/g) ?? []).length === 1
    && same(opts.map((o) => [o.attrs.type, o.attrs['data-sp-mode'], o.attrs['aria-pressed']]), [['button', 'flat', 'true'], ['button', 'spatial', 'false']])
    && same([...sw.matchAll(/<button [^>]*class="sp-opt"[^>]*>([\s\S]*?)<\/button>/g)].map((m) => textOf(m[1])), [SP.flat, SP.spatial]);

  // The named parts: each node and each note exactly once, inside its flow part when there are several flows, and nothing else.
  const named = [...svg.matchAll(/(<g class="dg-part" data-on="[\d ]*">)?<g data-sp="([^"]*)" data-id="([^"]*)">/g)].map((m) => ({ kind: m[2], id: decode(m[3]), inPart: Boolean(m[1]) }));
  const partsHold = (f.match(/\sdata-sp="/g) ?? []).length === named.length
    && same(named.filter((n) => n.kind === 'node').map((n) => n.id).sort(), [...nodeIds].sort())
    && same(named.filter((n) => n.kind === 'note').map((n) => n.id).sort(), (spec.notes ?? []).map((/** @type {any} */ n) => n.node).sort())
    && named.every((n) => (n.kind === 'node' || n.kind === 'note') && n.inPart === (flows.length > 1));

  // The view data: the diagram's own groups, nodes with their scene's types, notes, edges and flows, each edge and route in the drawing.
  const data = jsonAttributes(f, 'data-sp-view');
  // The page carries it packed (every reference a place in the view's own lists); read by id, as the Spatial script reads it.
  const v = data.length === 1 && typeof data[0] === 'object' ? unpackView(data[0]) : undefined;
  const drawn_ = (/** @type {string} */ id) => svg.includes(` id="${prefix}-edge-${id}"`) && svg.includes(` id="${prefix}-route-${id}"`);
  const viewHolds = Boolean(v) && v.diagram === p.diagram && prefix !== '' && v.prefix === prefix
    && same(v.groups.map((/** @type {any} */ g) => [g.id, g.label]), spec.groups.map((/** @type {any} */ g) => [g.id, groupLabel(g)]))
    && same([...v.nodes].map((/** @type {any} */ n) => [n.id, n.label, n.group, n.object]).sort(), spec.nodes.map((/** @type {any} */ n) => [n.id, n.label, spec.groups.find((/** @type {any} */ g) => g.nodes.includes(n.id)).id, kinds[n.id]]).sort())
    && same(v.notes.map((/** @type {any} */ n) => [n.node, n.label]), (spec.notes ?? []).map((/** @type {any} */ n) => [n.node, n.label]))
    && same(v.edges.map((/** @type {any} */ e) => [e.id, e.from, e.to, e.label]), spec.edges.map((/** @type {any} */ e) => [e.id, e.from, e.to, e.label?.text]))
    && same(v.flows.map((/** @type {any} */ x) => [x.n, x.edges]), flows.map((/** @type {any} */ x, /** @type {number} */ i) => [i + 1, x.edges]))
    && v.edges.every((/** @type {any} */ e) => drawn_(e.id)) && v.flows.every((/** @type {any} */ x) => x.edges.every(drawn_));

  // The scene's words and controls.
  const kindWord = (/** @type {string} */ id) => /** @type {any} */ (spatialObjects).types[kinds[id]]?.label;
  /** @param {RegExp} pattern @param {number} n the groups to keep */
  const rows = (pattern, n) => [...f.matchAll(pattern)].map((m) => m.slice(1, n + 1).map((x) => decode(x ?? '')));
  const pills = rows(/<button type="button" class="sp-pill" data-sp-pill="([^"]*)" aria-pressed="false" title="([^"]*)"><span class="sp-pill-name">([^<]*)<\/span><small class="sp-pill-kind">([^<]*)<\/small><\/button>/g, 4);
  const chips = rows(/<button type="button" class="sp-chip" data-sp-chip="([^"]*)" aria-pressed="false">([^<]*)<\/button>/g, 2);
  const plates = rows(/<span class="sp-plate-label" data-sp-plate="([^"]*)">([^<]*)<\/span>/g, 2);
  const notes = rows(/<span class="sp-tag sp-note" data-sp-note="([^"]*)">([^<]*)<\/span>/g, 2);
  const edgeTags = rows(/<span class="sp-tag sp-edge-tag" data-sp-edge="([^"]*)">([^<]*)<\/span>/g, 2);
  const leaders = rows(/<line data-sp-leader="([^"]*)"><\/line><circle data-sp-tip="([^"]*)"><\/circle>/g, 2);
  const bar = element(f, /<div class="sp-tools"/, 'div');
  const tools = tagsOf(bar, /<button [^>]*class="wb-icon-btn sp-tool"[^>]*>/g);
  const toolWords = { top: SP.top, tilted: SP.tilted, 'zoom-out': SP.zoomOut, 'zoom-in': SP.zoomIn, fit: SP.fit, expand: SP.expand };
  const hint = rows(/<p class="sp-hint"><span class="sp-hint-fine">([^<]*)<\/span><span class="sp-hint-coarse">([^<]*)<\/span><\/p>/g, 2);
  const steps = element(f, /<div class="sp-stepbar"/, 'div');
  const stepBtns = tagsOf(steps, /<button [^>]*class="[^"]*sp-step-btn"[^>]*>/g);
  const stepWords = [...steps.matchAll(/<button [^>]*sp-step-btn[^>]*>([\s\S]*?)<\/button>/g)].map((m) => textOf(m[1].replace(/<span class="sp-when-(?:off|on)">([^<]*)<\/span>/g, ' $1 ')).replace(/\s+/g, ' ').trim());
  const count = tagsOf(steps, /<span class="sp-step-count"[^>]*>/g);
  const ins = element(f, /<section class="sp-inspector"/, 'section');
  const insLabels = [...ins.matchAll(/<dt[^>]*>([^<]*)<\/dt>/g)].map((m) => decode(m[1]));
  /** The edges in or out of the inspector's card, in the drawing's order. @param {'in' | 'out'} way */
  const edgeRows = (way) => [...ins.matchAll(new RegExp(`<span class="sp-ins-edge" data-sp-${way}="([^"]*)" hidden><button type="button" class="sp-link" data-sp-select="([^"]*)">([^<]*)</button>(?:<span class="sp-ins-label">([^<]*)</span>)?</span>`, 'g'))].map((m) => [decode(m[1]), decode(m[2]), decode(m[3]), m[4] === undefined ? undefined : decode(m[4])]);
  const flowButtons = [...ins.matchAll(/<button type="button" class="sp-flow" data-sp-flow="(\d+)" hidden>([^<]*)<\/button>/g)].map((m) => [Number(m[1]), decode(m[2])]);
  const keys = element(f, /<details class="sp-keys"/, 'details');
  const sideLabels = [SP.type, SP.means, SP.inside, SP.note, SP.comesIn, SP.goesOut, ...(flows.length > 1 ? [SP.onFlows] : [])];
  const sceneHolds = kindWord(nodeIds[0]) !== undefined && same(pills, spec.nodes.map((/** @type {any} */ n) => [n.id, n.label, n.label, kindWord(n.id)]))
    && same(chips, spec.nodes.map((/** @type {any} */ n) => [n.id, n.label]))
    && same(plates, spec.groups.map((/** @type {any} */ g) => [g.id, groupLabel(g)]))
    && same(notes, (spec.notes ?? []).map((/** @type {any} */ n) => [n.node, n.label]))
    && same(edgeTags, spec.edges.filter((/** @type {any} */ e) => e.label).map((/** @type {any} */ e) => [e.id, e.label.text]))
    && same(leaders, nodeIds.map((/** @type {string} */ id) => [id, id]))
    && f.includes(`<canvas class="sp-canvas" role="img" aria-label="${SP.scene}"></canvas>`)
    && carries(startOf(bar, /<div class="sp-tools"[^>]*>/), { role: 'toolbar', 'aria-label': SP.camera })
    && same(tools.map((t) => [t.attrs['data-sp-tool'], t.attrs['aria-label'], t.attrs.title, 'aria-pressed' in t.attrs]), Object.entries(toolWords).map(([k, w]) => [k, w, w, ['top', 'tilted', 'expand'].includes(k)]))
    && same([tools.at(-1)?.attrs['data-sp-on'], tools.at(-1)?.attrs['data-sp-off']], [SP.collapse, SP.expand])
    && (bar.match(/class="[^"]*sp-when-off"/g) ?? []).length === 1 && (bar.match(/class="[^"]*sp-when-on"/g) ?? []).length === 1
    && same(hint, [[SP.hint, SP.hintTouch]])
    && carries(startOf(steps, /<div class="sp-stepbar"[^>]*>/), { role: 'group', 'aria-label': SP.steps })
    && same(stepBtns.map((b) => [b.attrs['data-sp-step'], 'aria-pressed' in b.attrs]), [['prev', false], ['play', true], ['next', false]])
    && same(stepWords, [SP.previous, `${SP.play} ${SP.pause}`, SP.next])
    && count.length === 1 && count[0].attrs['data-sp-count'] === SP.stepOf && /<p class="sp-step-text" aria-live="polite"><\/p>/.test(steps)
    && carries(startOf(ins, /<section class="sp-inspector"[^>]*>/), { 'aria-label': SP.inspector }) && ins.includes(`<p class="sp-empty">${SP.empty}</p>`)
    && (ins.match(/<div class="sp-card" hidden>/g) ?? []).length === 1 && same(insLabels, sideLabels)
    && ['name', 'type', 'means', 'inside', 'note'].every((k) => (ins.match(new RegExp(`data-sp-field="${k}"`, 'g')) ?? []).length === 1)
    && same(edgeRows('in'), spec.edges.map((/** @type {any} */ e) => [e.to, e.from, nodeOf(e.from).label, e.label?.text]))
    && same(edgeRows('out'), spec.edges.map((/** @type {any} */ e) => [e.from, e.to, nodeOf(e.to).label, e.label?.text]))
    && same(flowButtons, flows.length > 1 ? offered.map((/** @type {any} */ x) => [flows.indexOf(x) + 1, x.label]) : [])
    && carries(startOf(f, /<ul class="sp-chips"[^>]*>/), { 'aria-label': SP.components })
    && keys.length > 0 && textOf(element(keys, /<summary>/, 'summary')) === SP.keys
    && same([...keys.matchAll(/<dt>([^<]*)<\/dt><dd>([^<]*)<\/dd>/g)].map((m) => [decode(m[1]), decode(m[2])]), SP.keyList.map((/** @type {any} */ k) => [k.key, k.does]))
    && element(f, /<div class="dg-tools">/, 'div').includes('<details class="sp-keys">');
  return { switch: switchHolds, parts: partsHold, view: viewHolds, scene: sceneHolds };
}

/**
 * What a page carries for the Spatial view: when it draws a figure, one catalog holding exactly the types its figures' view data name, the
 * script (deferred, after the workbench's own) and the stylesheet; when it draws none, none of them, and the shared 3D engine only when it
 * draws a scene of the scene layer (a Reveal flow's figure in a layout, whose Spatial view the scene layer draws).
 * @param {string} html the page @param {any[]} views the view data of the page's figures
 */
export function catalogHolds(html, views) {
  const found = jsonAttributes(html, 'data-sp-catalog');
  const scripts = tagsOf(html, /<script[^>]*\ssrc="[^"]*"[^>]*>/g).map((s) => ({ src: s.attrs.src.split('?')[0], defer: 'defer' in s.attrs, at: s.at }));
  const sheets = hrefs(html).filter((x) => x.split('?')[0] === SPATIAL_STYLES);
  const mine = scripts.filter((s) => s.src === SPATIAL_SCRIPT), engine = scripts.filter((s) => s.src === SPATIAL_ENGINE);
  if (views.length === 0) return found.length === 0 && !html.includes('data-sp-catalog') && mine.length === 0 && engine.length === (/<figure class="sl-figure" data-sl-figure /.test(html) ? 1 : 0) && sheets.length === 0;
  const named = [...new Set(views.flatMap((v) => (v.nodes ?? []).map((/** @type {any} */ n) => n.object)))].sort();
  const base = scripts.find((s) => s.src === '/js/workbench.js');
  return found.length === 1 && typeof found[0].types === 'object' && same(Object.keys(found[0].types).sort(), named)
    && mine.length === 1 && mine[0].defer && base !== undefined && mine[0].at > base.at && sheets.length === 1
    && engine.length === 1 && engine[0].defer && engine[0].at > base.at && engine[0].at < mine[0].at;
}

/**
 * The stylesheet a page that draws a diagram loads declares the face the diagrams are measured in (normal and italic,
 * from files the app serves), draws the drawing's text in the theme's family, stops the motion under reduced motion and
 * shows the picked flow of every flow number a diagram draws.
 * @param {string} html
 */
function fontAndRulesHold(html) {
  /** @param {string} style */
  const face = (style) => new RegExp(`@font-face\\{font-family:${diagramKit.metrics.family};font-style:${style};[^}]*url\\('([^']+)'\\)`).exec(css);
  const files = ['normal', 'italic'].map((s) => face(s)?.[1]);
  const numbers = [...new Set([...learningDiagrams.values()].flatMap((d) => (d.spec.flows ?? [1]).map((/** @type {unknown} */ _, /** @type {number} */ i) => i + 1)))];
  return hrefs(html).some((x) => x.split('?')[0] === STYLESHEET)
    && files.every((x) => x !== undefined && fs.existsSync(path.join(PUBLIC_DIR, x)))
    && css.includes(`.dg text{font-family:${diagramKit.theme.font.family};`) && diagramKit.theme.font.family.startsWith(diagramKit.metrics.family)
    && css.includes('@media (prefers-reduced-motion:reduce){.dg-motion{display:none !important}')
    && numbers.every((n) => css.includes(`.dg-figure:has(.dg-pick-input[value="${n}"]:checked) .dg-flow[data-flow="${n}"]`) && css.includes(`.dg-figure:has(.dg-pick-input[value="${n}"]:checked) .dg-part[data-on~="${n}"]`));
}

/**
 * Views that record what they draw. @param {(key: string, ctx: any) => void} [record]
 */
function learningViews(record) {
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
  // A Reveal flow's layouts (designs/infographic-layer): every layout of every Reveal flow the infographic layer offers, in each theme, as
  // its Layout drop-down opens it with no script, and a Reveal flow the layer offers none on is not there.
  for (const [diagram, list] of infographicLayer.flowLayouts) {
    for (const y of list) for (const theme of infographicLayer.layer.themes.list) await get(`Reveal flow ${diagram} in ${y.layout}, ${theme.id}`, `${paths.learningFlow(P, diagram)}?layout=${y.layout}&theme=${theme.id}`);
  }
  const unlaid = [...learningDiagrams.keys()].find((id) => !infographicLayer.flowLayouts.has(id));
  if (unlaid) await get(`Reveal flow ${unlaid}, which offers no layouts`, paths.learningFlow(P, unlaid), 404);
  const caseWalk = await get('the case study', CASE);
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
  const followText = element(follow, /<details class="dg-text">/, 'details');
  const topology = Q.follow.topology.split('\n');
  const topologyLines = codeLines(element(followText, /<pre tabindex="0"/, 'pre')).filter((l) => l !== null);
  fact('caseStudyFollow', follow !== '' && textOf(follow).includes(CW.follow) && textOf(follow).includes(CW.followNote) && !follow.includes('data-flow-reveal')
    && follow.includes(`data-diagram="${Q.diagrams.follow}" data-section="case:follow"`) && textOf(followText).includes(G.topology)
    // The topology is the last part of the text version: after the groups, the steps and the notes, drawn in the editor's style, line by line.
    && followText.indexOf(G.topology) > followText.lastIndexOf('<ol class="dg-steps"') && followText.indexOf('<pre ') > followText.indexOf(G.topology) && followText.lastIndexOf('<pre ') === followText.indexOf('<pre ')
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
    && revealed.includes('data-wb-ls-language="gherkin"') && !revealed.includes('dg-figure') && !/<a\s/.test(revealed)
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
      const text = figure ? element(figure.html, /<details class="dg-text">/, 'details') : '';
      const sketch = lab.explore.path ? lab.code[lab.explore.path] : undefined;
      const drawn = codeLines(element(text, /<pre tabindex="0"/, 'pre')).filter((l) => l !== null);
      fact('labDiagram', figuresOf(tabPage.explore).length === 1 && Boolean(figure?.open) && figure?.html.includes(`data-diagram="${lab.diagram}" data-section="lab:${lab.id}"`) === true
        && (sketch
          ? textOf(text).includes(G.sketch) && text.indexOf('<pre ') > text.indexOf(G.sketch) && text.indexOf(G.sketch) > text.lastIndexOf('<ol class="dg-steps"') && text.lastIndexOf('<pre ') === text.indexOf('<pre ')
            && textOf(text.slice(text.lastIndexOf('</pre>'))).trim() === '' && JSON.stringify(drawn.map((l) => [l?.n, l?.text])) === JSON.stringify(sketch.lines.map((/** @type {string} */ t, /** @type {number} */ k) => [k + 1, t]))
          : !text.includes('<pre ')));
    } else fact('labDiagram', figuresOf(tabPage.explore).length === 0 && (!lab.explore.path || tabPage.explore.includes(`data-code="${lab.explore.path}"`)));
    // Every other activity draws the lab's diagram once, as the template its Reveal flows copy, and none when it has no Reveal code.
    for (const t of TABS.filter((x) => x !== 'explore')) {
      const page = tabPage[t] ?? '';
      const drawn = figuresOf(page);
      const section = `tpl:reveal:lab:${lab.id}:${t}`;
      fact('labDiagram', drawn.length === (codeRevealsOf(page).length ? 1 : 0) && drawn.every((x) => x.template && x.section === section && x.html.includes(`data-diagram="${lab.diagram}" data-section="${section}"`)));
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

  // Teaching diagrams: every page walked draws exactly the diagrams the catalog places on it, and the template its Reveal flows copy
  // when it has Reveal code, each as the standard asks, and no Reveal code holds one; every declared diagram is drawn as often as it
  // is placed. The Reveal flows themselves are data the crawl records (contracts/observed/learning-reveal-flows), below.
  /** The template sections of each diagram that a page's Reveal flows copy, by diagram. @type {Map<string, Set<string>>} */
  const paired = new Map();
  for (const [at, markup] of pages) {
    const drawn = figuresOf(markup);
    const besideCode = pairedOn(at, markup);
    if (besideCode) paired.set(besideCode.diagram, new Set([...(paired.get(besideCode.diagram) ?? []), besideCode.section]));
    const here = [...placements.filter((p) => p.page === pageOf(at)), ...(besideCode ? [besideCode] : [])];
    fact('diagramsPlaced', drawn.length === here.length && (markup.match(/class="dg-figure"/g) ?? []).length === drawn.length && revealsOf(markup).every((r) => r.figures.every((x) => !x.includes('dg-figure'))));
    for (const p of here) {
      const x = drawn.find((y) => y.section === p.section);
      const measured = x ? figureFacts(p, x) : { placed: false, described: false, flows: false, motion: false, text: false };
      for (const k of /** @type {const} */ (['placed', 'described', 'flows', 'motion', 'text'])) fact(k === 'placed' ? 'diagramsPlaced' : `diagrams${k[0].toUpperCase()}${k.slice(1)}`, measured[k]);
      const spatial = x ? spatialFacts(p, x) : { switch: false, parts: false, view: false, scene: false };
      fact('spatialSwitch', spatial.switch);
      fact('spatialParts', spatial.parts);
      fact('spatialView', spatial.view);
      fact('spatialScene', spatial.scene);
    }
    fact('spatialCatalog', catalogHolds(markup, viewsOf(markup).flatMap((v) => v.data)));
    if (here.length) fact('diagramsFont', fontAndRulesHold(markup));
  }
  for (const id of learningDiagrams.keys()) {
    const sections = new Set([...pages].flatMap(([, markup]) => figuresOf(markup)).filter((x) => x.html.includes(`data-diagram="${id}"`)).map((x) => x.section));
    fact('diagramsPlaced', sections.size === placements.filter((p) => p.diagram === id).length + (paired.get(id)?.size ?? 0));
  }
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
  // The Spatial view's data, as each page carries it: every figure's view data, and the catalog of every page that draws a figure.
  for (const [at, markup] of pages) {
    const figures = viewsOf(markup);
    for (const v of figures) for (const data of v.data) add('workbench/learning-spatial-view.schema.json', `workbench learning: ${at}: the view data of the figure ${v.section}`, data);
    // Its Reveal flows, as data: the contract says a Reveal flow stands after every Reveal code and no two are the same.
    add('observed/learning-reveal-flows.schema.json', `workbench learning: ${at}: its Reveal flows`, revealFlowsObserved(markup));
    // Each Layout drop-down it draws, as the contract says a learner sees it.
    for (const [n, observed] of layoutsObserved(markup).entries()) add('observed/learning-flow-layouts.schema.json', `workbench learning: ${at}: Layout drop-down ${n + 1}`, observed);
    for (const catalog of jsonAttributes(markup, 'data-sp-catalog')) add('workbench/learning-spatial-catalog.schema.json', `workbench learning: ${at}: the catalog of a page with ${figures.length} figure${figures.length === 1 ? '' : 's'}`, catalog);
  }
  // A hostile query: every parameter the contract names, with a value it refuses.
  query('workbench learning: a hostile query', `${paths.learning(C.project)}?tab=%3Cscript%3E&answer=-1&case=..%2F..&covered=R0&covered=R0&from=%2F%2Fevil`);
  query('workbench learning: a reference with a hostile way back', `${paths.learningReference(C.project, [...learningReferences.references.keys()][0])}?from=course%3A..%2F..`);
  query('workbench learning: a worked lab with a hostile query', `${paths.learningLesson(C.project, LABS[0].course, LABS[0].id)}?tab=%3Cscript%3E&mode=evil&answer=-1&from=lab%3A..%3A..`);
  query('workbench learning: a reference with a hostile lab way back', `${paths.learningReference(C.project, [...learningReferences.references.keys()][0])}?from=lab%3A..%2F..%3Aexplore`);

  add('observed/learning-studio.schema.json', 'workbench learning: the screen facts, measured through the rendered pages and forms', facts);
  app.logs().forEach((/** @type {any} */ record, /** @type {number} */ n) => add('observed/log-record.schema.json', `workbench learning log line ${n + 1} ("${record.msg}")`, record));

  // The crawl drew every studio page.
  const keys = new Set(seen.map((s) => s.key));
  for (const key of STUDIO_KEYS) assert.ok(keys.has(key), `the crawl rendered ${key}`);
  for (const { key, ctx } of seen) add('page-context.schema.json', `workbench learning: ctx for view "${key}" at ${ctx.path}`, ctx);
}
