// @ts-check
/**
 * The Learning Studio's pages (designs/learning-studio v0.9), drawn with the workbench's own page language: a kicker,
 * the title and a lede in .wb-page-head; .wb-section-h sections; .wb-proj-card links; the OV3 network's section tabs (a
 * nav of .wbm-tab links, ./network-tabs.js) for a lesson's activities; .wb-badge-soon for what is not written yet;
 * .wb-note for feedback and states; .wb-field-hint for hints. Everything works without a script: tabs and cards are
 * links, the exercises and the capstone checklist are GET forms whose answers the server draws feedback for, a source
 * term opens its card through the URL fragment, and Reveal code is a native disclosure that opens in place, so a draft
 * or an answer stays where it is. public/js/workbench.js only keeps the reader where they are (the inspector, the
 * lesson's tab bar on a phone).
 *
 * Source is drawn by one editor renderer: the retained file's text (handed in by the server only when its bytes match
 * the declared digest), classified by its language's declared grammar (policy/learning-source; src/lib/source-syntax.js)
 * into the workbench's shared palette, with its own line numbers, its whitespace, and indentation guides at the
 * language's tab stops. A held or missing file is a note, never other bytes. Pinned code links to its lines in the
 * course's reader; code the lesson authors is labeled as what it is and links nowhere.
 *
 * Code tooltips (v0.9): after the grammar classifies a block, each term it draws carries a reference to the entry that
 * explains it (src/lib/code-hints.js): a lesson note on its pinned line of the lesson file, else the glossary's entry
 * for its language, every language or its role. A page draws the references in its code and, once after its content,
 * the entries they name and the one tooltip they share; public/js/workbench.js opens it on hover, tap or F2. Without
 * a script the code reads as it always did. Analyze code (v0.8) draws a file's published investigation in five views,
 * with the code behind each claim under Reveal code.
 *
 * Courses (designs/sidefx-learning-studio-enterprise-v04): the catalog draws every course the catalog declares, Spring
 * Bootcamp (the interactive-lesson course, with the lesson, the source reader and Analyze code) first and then the courses of
 * lesson briefs. A briefs course's page draws its modules (mechanisms, competencies, what teams gain, the references it uses
 * and its briefs, each labeled a brief and never linked as a lesson), its worked labs in their empty state and each
 * module's diagram. A reference opens in the studio's own reader: its provenance, what it can and cannot support and the
 * exact excerpt the content keeps, with a way back to the course it was opened from. The principal path's crosswalk
 * lists, for each competency, where every course practices it. The shared case study has a page of its own (who depends on
 * it, the invariants, one batch's path with its topology, the candidate providers, the scenarios and the feature file as a
 * teaching example, and how the Studio labels evidence), a card on the catalog and on every briefs course, and a palette entry.
 *
 * Teaching diagrams (designs/sidefx-learning-studio-enterprise-v04, DIAGRAMS.md): the catalog places a diagram under a
 * course module, on the lesson's Explore tab and in the lab, each in a closed Reveal flow. The figure is the animated SVG
 * (src/lib/learning-diagram.js, drawn at the theme's page scale through its width and height, with no style of its own),
 * a Trace picker when the diagram has several flows (one radio per offered flow: the stylesheet shows the picked flow's
 * dot and dims what is off its path, with no script), a stop control, and a text version of every offered flow. The
 * script only pauses the animation's clock (public/js/workbench.js).
 *
 * Worked labs (designs/sidefx-learning-studio-enterprise-v04, content/workbench-learning-lab): each lab is a lesson of the
 * course that owns it, in the five activities. A course page draws the labs it owns and the ones it lists by reference, the
 * catalog counts them, the case study links each invariant's, and the palette lists every one. Every figure of a lab
 * carries exactly one evidence label (repository code from the retained Spring file, a published reference, an example, a
 * proposal), a term it declares is a link in its code that opens its card, and a reader opened from one of its tabs
 * returns to that tab.
 *
 * What the studio teaches is declared content (content/workbench-learning-catalog), drawn as it is; the chrome's
 * words are content/workbench-learning's. ctx.data: contracts/workbench/learning-view.schema.json.
 */
import { html, raw, cx } from '../../lib/html.js';
import { renderMarkdown } from '../../lib/markdown.js';
import { compileHints, labTermPattern, termPattern } from '../../lib/code-hints.js';
import { labReferenceRefs } from '../../lib/learning-labs.js';
import { sectionOf, moduleReferences } from '../../lib/learning-modules.js';
import { renderDiagram } from '../../lib/learning-diagram.js';
import { learningCopy, learningCatalog, learningHints, learningReferences, learningCaseStudy, learningLabs, learningModules } from '../../content/workbench.js';
import { learningSourcePolicy, sourceLanguage, fenceLanguage, languageById } from '../../policy/learning-source.js';
import { diagramKit, learningDiagrams } from '../../policy/learning-diagram.js';
import { ESTATE_SCRIPT, ESTATE_STYLES } from '../../policy/workbench-estate.js';
import { spatialView, packView, pageCatalog, jsonAttribute, figurePrefix, spatialObjects, SPATIAL_ENGINE, SPATIAL_SCRIPT, SPATIAL_STYLES } from '../../policy/learning-spatial.js';
import { TIMELINE_SCRIPT, SCENE_SCRIPT, INFOGRAPHIC_SCRIPT, INFOGRAPHIC_STYLES, SCENE_STYLES, infographicLayer } from '../../policy/infographic.js';
import { infographicFigure, layoutsOf } from './infographic-figure.js';
import { workbenchPage, crumb, pageTitle, paths } from './shell.js';
import { studioEntries, interactiveCourse, referenceLabel, sceneBuilderCopy } from './learning-nav.js';
import { icon } from './icons.js';
import { ui, fill, fillHtml } from './copy.js';

/** @type {any} */
const C = learningCopy;
/** @type {any} */
const K = learningCatalog;
/** The interactive-lesson course (Spring Bootcamp): its lesson, source reader and investigations. @type {any} */
const S = interactiveCourse;
/** The shared case study (content/workbench-learning-case-study). @type {any} */
const Q = learningCaseStudy;
/** Every course by id. @type {Map<string, any>} */
const courseById = new Map(K.courses.map((/** @type {any} */ c) => [c.id, c]));

/** @typedef {import('../layout.js').PageContext} PageContext */
/** @typedef {'catalog'|'path'|'course'|'lesson'|'worked-lab'|'module'|'laboratory'|'source'|'analysis'|'cases'|'lab'|'review'|'reference'|'case-study'|'flow'|'scene-builder'} Screen */
/** @typedef {import('../../lib/source-syntax.js').SyntaxToken} SyntaxToken */
/** @typedef {import('../../policy/learning-source.js').SourceLanguage} SourceLanguage */
/** @typedef {{name: string, path: string, digest: string, state: 'ok'|'held'|'missing', text?: string}} DrawnFile */

/* ------------------------------------------------------------------ the page language */

/** @param {string} glyph @param {unknown} label */
const kicker = (glyph, label) => html`<p class="wb-kicker">${icon(glyph, 'wb-i-xs')}${label}</p>`;
/** @param {string} glyph @param {unknown} label @param {unknown} title @param {unknown} lede */
const head = (glyph, label, title, lede) => html`<div class="wb-page-head"><div>${kicker(glyph, label)}<h1>${title}</h1><p class="wb-lede">${lede}</p></div></div>`;
/** @param {unknown} title @param {unknown} body @param {unknown} [note] @param {string} [id] */
const section = (title, body, note, id) => html`<section${id ? html` id="${id}"` : ''}><div class="wb-section-h"><h2>${title}</h2>${note ? html`<span class="wb-muted">${note}</span>` : ''}</div>${body}</section>`;
/** @param {string} href @param {unknown} text @param {boolean} [primary] */
const button = (href, text, primary = false) => html`<a class="${cx('wb-btn', primary ? 'wb-btn-primary' : 'wb-btn-ghost')}" href="${href}">${text}${primary ? icon('arrow-right', 'wb-i-sm') : ''}</a>`;
/** @param {unknown} back @param {unknown} forward */
const onward = (back, forward) => html`<nav class="wb-row wb-ls-actions" aria-label="${C.lesson.continue}">${back}${forward}</nav>`;
/** A link in a text: its arrow is spaced by its margin, so the underline ends at the last letter. @param {string} href @param {unknown} text */
const textLink = (href, text) => html`<a class="wb-ls-link" href="${href}">${text}${icon('arrow-right', 'wb-i-xs')}</a>`;
/** A link out of the workbench (noopener noreferrer, as the workbench's other outbound links). @param {string} href @param {unknown} text */
const outLink = (href, text) => html`<a class="wb-ls-link" href="${href}" rel="noopener noreferrer">${text}${icon('arrow-right', 'wb-i-xs')}</a>`;
/**
 * A disclosure: a module, a stage, a case. With an id, a link to it lands on it.
 * @param {unknown} title @param {unknown} body @param {{id?: string, group?: string, open?: boolean, meta?: unknown, heading?: boolean}} [o]
 */
const disclosure = (title, body, o = {}) => html`<details class="wb-ls-details"${o.id ? html` id="${o.id}"` : ''}${o.group ? html` name="${o.group}"` : ''}${o.open ? raw(' open') : ''}>
    <summary>${icon('chev-right', 'wb-i-xs')}${o.heading ? html`<h3 class="wb-ls-summary-h">${title}</h3>` : html`<span>${title}</span>`}${o.meta ? html`<small>${o.meta}</small>` : ''}</summary><div class="wb-ls-detail">${body}</div>
  </details>`;
/** Labels and values side by side, as the incident view's lists. @param {[unknown, unknown][]} items */
const pairs = (items) => html`<dl class="wb-ls-pairs">${items.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>`;
/** @param {{title: string, text: string}[]} items */
const titled = (items) => pairs(items.map((x) => [x.title, x.text]));
/** @param {string} href @param {string} glyph @param {unknown} title @param {unknown} text @param {string} color @param {unknown} [meta] */
const card = (href, glyph, title, text, color, meta) => html`<a class="wb-proj-card wb-pc-${color}" href="${href}"><span class="wb-pc-ico">${icon(glyph)}</span><div><b>${title}</b><span>${text}</span>${meta ? html`<span class="wb-ls-card-meta">${meta}</span>` : ''}</div>${icon('arrow-right', 'wb-i-sm')}</a>`;
/** @param {unknown} label @param {unknown} body */
const reasoning = (label, body) => html`<details class="wb-ls-rationale"><summary>${icon('chev-right', 'wb-i-xs')}<span>${label}</span></summary>${body}</details>`;
/** A situation in paragraphs (a text, or a text whose `spans` are code): a pull request, an exercise input. @param {unknown[]} paragraphs */
const scenario = (paragraphs) => html`<div class="wb-ls-panel wb-ls-stack">${paragraphs.map((x) => html`<p>${x}</p>`)}</div>`;
/** A text whose `spans` are code. @param {string} text */
const codeText = (text) => text.split('`').map((part, i) => (i % 2 ? html`<code>${part}</code>` : part));
/** A file's own name. @param {string} path */
const nameOf = (path) => path.slice(path.lastIndexOf('/') + 1);
/** A file the reader cannot draw: held (its bytes do not match) or missing (not retained). @param {DrawnFile} file */
const unavailable = (file) => html`<p class="wb-note wb-note-warn">${icon('alert', 'wb-i-sm')}<span>${file.state === 'held' ? C.reader.held : C.reader.missing}</span></p>`;

/* ------------------------------------------------------------------ the editor */

/** Classified lines by digest: a retained file's text is fixed by its digest, so it is classified once. @type {Map<string, SyntaxToken[][]>} */
const classified = new Map();

/** A file's lines, classified, as the reader numbers them (a final line break opens no new line). @param {DrawnFile & {text: string}} file */
function fileLines(file) {
  let lines = classified.get(file.digest);
  if (!lines) {
    lines = sourceLanguage(file.path).classify(file.text);
    if (file.text.endsWith('\n')) lines.pop();
    classified.set(file.digest, lines);
  }
  return lines;
}

/** Lines that are not a retained file's (an example, a fence), classified in a language. @param {string} text @param {SourceLanguage} language */
const textLines = (text, language) => language.classify(text);

/* ------------------------------------------------------------------ code tooltips */

/** The glossary, compiled once and shared by every read (src/lib/code-hints.js): which entry explains a token. */
const glossary = compileHints(learningHints, Object.fromEntries(Object.entries(learningSourcePolicy.languages)
  .map(([id, profile]) => [id, { ignoreCase: Boolean(profile.grammar?.ignoreCase) }])));

/** The lesson's terms by id. @type {Map<string, any>} */
const termById = new Map(S.lesson.terms.map((/** @type {any} */ t) => [t.id, t]));

/** The lesson's terms, each label as the source spells it, matched whole: in Explore, each opens its card. */
const terms = termPattern(S.lesson.terms.map((/** @type {any} */ t) => [t.label, t.id]));

/**
 * The lesson's notes by line of the lesson file (lesson.context): there, a tooltip explains a term in the lesson's own
 * words. Drawn only on lines of that file whose bytes matched its digest: the course's pinned revision.
 */
const notes = new Map(Object.entries(/** @type {Record<string, string[]>} */ (S.lesson.context))
  .map(([line, ids]) => [Number(line), termPattern(ids.map((id) => [termById.get(id).label, id]))]));

/**
 * A page's tooltips: the entries its code's terms reference, each drawn once after the page's content, with the one
 * tooltip they share (designs/learning-studio v0.9: load the glossary once and put only term references in the markup).
 * @typedef {{use: (key: string) => string, panel: () => unknown}} PageHints
 */

/** What an entry says and where it comes from: a lesson note, or the glossary's. @param {string} key */
function hintEntry(key) {
  if (key.startsWith('lesson:')) {
    const t = termById.get(key.slice('lesson:'.length));
    return { kind: t.kind, text: t.meaning };
  }
  const e = /** @type {import('../../lib/code-hints.js').HintEntry} */ (glossary.entry(key));
  const kind = e.scope === 'role' ? C.hints.syntax : e.scope === 'common' ? C.hints.common : fill(C.hints.language, { language: C.reader.languages[e.scope] ?? e.scope });
  return { kind, text: e.text };
}

/** @returns {PageHints} */
function pageHints() {
  /** @type {Set<string>} */
  const used = new Set();
  return {
    use: (key) => { used.add(key); return key; },
    panel: () => (used.size ? html`<p id="wb-ls-code-keys" class="visually-hidden">${C.hints.keys}</p>
      <div class="wb-ls-code-hint" id="wb-ls-code-hint" role="tooltip" popover="manual" data-wb-ls-hint-panel><p class="wb-ls-meta" data-wb-ls-hint-kind></p><code data-wb-ls-hint-token></code><p data-wb-ls-hint-text></p></div>
      <dl hidden data-wb-ls-hints>${[...used].map((key) => {
        const e = hintEntry(key);
        return html`<div data-wb-ls-hint-entry="${key}"><dt>${e.kind}</dt><dd>${e.text}</dd></div>`;
      })}</dl>` : ''),
  };
}

/** A term the tooltip explains: a button with no Tab stop of its own (F2 browses a block's terms). @param {string} key @param {unknown} content */
const codeTerm = (key, content) => html`<button type="button" class="wb-ls-code-term" tabindex="-1" data-wb-ls-hint="${key}">${content}</button>`;

/* ------------------------------------------------------------------ the editor's lines */

/**
 * A run of a line's tokens, from one column to another, each in its role's color. A line wraps where code reads
 * naturally: after a dot, an opening parenthesis or a comma. With hint, a whole token the glossary explains is a term.
 * @param {SyntaxToken[]} tokens @param {number} from @param {number} to @param {(role: SyntaxToken['role'], value: string) => string} [hint]
 */
function spans(tokens, from, to, hint) {
  let offset = 0;
  return tokens.map(({ role, text }) => {
    const start = offset;
    offset += text.length;
    if (offset <= from || start >= to) return '';
    const value = text.slice(Math.max(0, from - start), Math.min(text.length, to - start));
    const markup = role ? html`<span class="wb-ls-syn-${role}">${value}</span>${role === 'punctuation' && /^[.(,]$/.test(value) ? raw('<wbr>') : ''}` : value;
    const key = hint && value === text ? hint(role, value) : '';
    return key ? codeTerm(key, markup) : markup;
  });
}

/**
 * One line of source: its number, its indentation (drawn with guides at the language's tab stops, a class: no inline
 * style), and its tokens. With withTerms (Explore), a term the lesson defines is a link that opens its card, unless it
 * falls in a comment or a string. With a page's hints, every term the glossary or a lesson note explains carries its
 * reference: on a line of the lesson file with notes, a noted term is the lesson's (notes: the file's verified lines);
 * a term that spans tokens (a PowerShell command) is matched whole. With terms (a worked lab's), those terms are the links
 * instead. With anchor, the line is a target (#L<n>).
 * @param {number} n @param {SyntaxToken[]} tokens @param {SourceLanguage} language
 * @param {{anchor?: boolean, withTerms?: boolean, terms?: import('../../lib/code-hints.js').TermPattern, notes?: boolean, hints?: PageHints, block?: {terms: number}}} [o]
 */
function sourceLine(n, tokens, language, o = {}) {
  const text = tokens.map((t) => t.text).join('');
  const indent = /^[ \t]*/.exec(text)?.[0] ?? '';
  const width = Math.min(24, indent.length - (indent.length % 2));
  const { hints, block } = o;
  const note = o.notes ? notes.get(n) : undefined;
  /** @param {string} key */
  const use = (key) => {
    if (block) block.terms += 1;
    return hints ? hints.use(key) : key;
  };
  /** @type {((role: SyntaxToken['role'], value: string) => string) | undefined} */
  const hint = hints ? (role, value) => {
    const key = glossary.resolve(language.id, role, value);
    return key ? use(key) : '';
  } : undefined;
  const linked = Boolean(o.withTerms || o.terms);
  const named = o.terms ?? (o.withTerms ? terms : note ?? (hints ? glossary.compound(language.id) : undefined));
  /** @type {unknown[]} */
  const parts = [];
  let cursor = indent.length;
  if (named) {
    for (const m of text.matchAll(named.pattern)) {
      const start = /** @type {number} */ (m.index);
      const end = start + m[0].length;
      let offset = 0;
      const opaque = tokens.some(({ role, text: value }) => {
        const at = offset;
        offset += value.length;
        return offset > start && at < end && (role === 'comment' || role === 'string');
      });
      if (opaque || start < cursor) continue;
      const id = /** @type {string} */ (named.ids.get(m[0]));
      parts.push(spans(tokens, cursor, start, hint));
      if (linked) {
        const noted = note?.ids.get(m[0]);
        const key = hints ? use(noted ? `lesson:${noted}` : glossary.resolve(language.id, 'keyword', m[0])) : '';
        parts.push(html`<a class="wb-ls-term" href="#wb-ls-term-${id}" data-wb-ls-term="${id}" aria-label="${fill(C.lesson.explore.inspect, { term: m[0] })}"${key ? html` data-wb-ls-hint="${key}"` : ''}>${spans(tokens, start, end)}</a>`);
      } else {
        parts.push(codeTerm(use(named === note ? `lesson:${id}` : id), spans(tokens, start, end)));
      }
      cursor = end;
    }
  }
  parts.push(spans(tokens, cursor, text.length, hint));
  return html`<span class="wb-ls-line"${o.anchor ? html` id="L${String(n)}"` : ''}><span class="wb-ls-num" aria-hidden="true">${String(n)}</span><span class="wb-ls-text wb-ls-in-${String(width)} wb-ls-tab-${String(language.tabWidth)}">${indent ? html`<span class="wb-ls-indent">${indent}</span>` : ''}${parts}</span></span>`;
}

/**
 * A code block in its language: its lines, and the attributes of a block whose terms the keyboard can browse (F2, then
 * Left and Right), described by the keys the tooltip draws.
 * @param {(block: {terms: number}) => unknown} lines @param {string} label @param {SourceLanguage} language
 */
function codeBlock(lines, label, language) {
  const block = { terms: 0 };
  const body = lines(block);
  return html`<pre tabindex="0" aria-label="${label}" data-wb-ls-language="${language.id}"${block.terms ? raw(' data-wb-ls-editor aria-describedby="wb-ls-code-keys"') : ''}><code>${body}</code></pre>`;
}

/**
 * A block of source in the editor, numbered from its first line. notes: its lines are the lesson file's, verified.
 * @param {string} label @param {SourceLanguage} language @param {SyntaxToken[][]} lines
 * @param {{first?: number, anchor?: boolean, notes?: boolean, hints?: PageHints, terms?: import('../../lib/code-hints.js').TermPattern}} [o]
 */
const editor = (label, language, lines, o = {}) => codeBlock((block) =>
  lines.map((tokens, i) => sourceLine((o.first ?? 1) + i, tokens, language, { anchor: o.anchor, notes: o.notes, hints: o.hints, terms: o.terms, block })), label, language);

/** A block in an editor panel of its own, as the reader draws a file. @param {unknown} body */
const editorPanel = (body) => html`<div class="wb-ls-panel wb-ls-code wb-ls-file"><div class="wb-ls-code-body">${body}</div></div>`;

/* ------------------------------------------------------------------ exercises and Reveal code */

/**
 * Reveal code (designs/learning-studio v0.7): a native disclosure, closed, beside the claim it supports, so the code
 * opens in place without a script, a submit or losing a draft. Each figure says what it is and what to look for:
 * pinned source with its own line numbers, the file and revision, and a link to those lines in the reader (back to the
 * activity it came from); or code the lesson authors, labeled, never linked as source. Its terms carry the page's
 * tooltips, and a pinned excerpt of the lesson file its lesson notes.
 * @param {any} d the page's view data (its project and the files it draws) @param {string[]} ids @param {string} context what it is the code for
 * @param {{hints: PageHints, code: Record<string, any>, from?: string, flow: unknown}} o the page's tooltips, the code its ids name,
 *   the activity a reader link returns to, and the Reveal flow that stands beside it (revealFlows), drawing the path this code takes
 */
function reveal(d, ids, context, o) {
  const R = S;
  const figures = ids.map((id) => {
    const x = o.code[id];
    if (x.kind !== 'pinned') {
      const language = /** @type {SourceLanguage} */ (languageById(x.language));
      return html`<figure class="wb-ls-evidence">
        <figcaption class="wb-ls-evidence-meta"><span class="wb-ls-meta">${C.reveal[x.kind]}</span><b>${x.title}</b></figcaption>
        <p>${x.note}</p>
        ${editorPanel(editor(x.title, language, textLines(x.lines.join('\n'), language), { hints: o.hints }))}
      </figure>`;
    }
    /** @type {DrawnFile} */
    const file = d.sources[x.path];
    const where = fill(C.reveal.lines, { file: file.name, first: String(x.first), last: String(x.last) });
    const source = paths.learningSource(d.project.id, R.id, file.name);
    const href = `${o.from ? paths.withQuery(source, { from: o.from }) : source}#L${x.first}`;
    return html`<figure class="wb-ls-evidence">
      <figcaption class="wb-ls-evidence-meta"><span class="wb-ls-meta">${C.reveal.pinned}</span>${textLink(href, where)}<code class="wb-ls-meta">${R.source.revision.slice(0, 7)}</code></figcaption>
      <p>${x.note}</p>
      ${editorPanel(file.text === undefined ? unavailable(file)
        : editor(fill(C.reveal.excerpt, { file: file.name, first: String(x.first), last: String(x.last) }), sourceLanguage(file.path), fileLines(/** @type {any} */ (file)).slice(x.first - 1, x.last), { first: x.first, notes: x.path === R.lesson.file, hints: o.hints }))}
    </figure>`;
  });
  return html`<details class="wb-ls-rationale wb-ls-reveal"><summary>${icon('chev-right', 'wb-i-xs')}<span>${C.reveal.label}<span class="visually-hidden"> ${fill(C.reveal.for, { context })}</span></span></summary><div class="wb-ls-reveal-body">${figures}</div></details>${o.flow}`;
}

/**
 * An exercise: a GET form to its own page, its answers, and the feedback the server drew for the answer chosen, with
 * the code behind that answer and behind the reasoning when the exercise names it. A lesson's tab is part of its route
 * (?tab=) and a GET form replaces its action's query, so a tab's form carries the tab; a case's form carries its case. The code of an
 * answer and of the reasoning each stand with their own Reveal flow, the pairing beside the code in the exercise's data.
 * @param {{id: string, action: string, fields: Record<string, string>, exercise: any, chosen?: number, code?: (ids: string[], context: string, pairing: any) => unknown}} o
 */
function exercise({ id, action, fields, exercise: x, chosen, code }) {
  const answered = chosen === undefined ? null : x.answers[chosen];
  const right = chosen === x.correct;
  return html`<form class="wb-ls-panel wb-ls-exercise" method="get" action="${action}#${id}" id="${id}">
      ${Object.entries(fields).map(([k, v]) => html`<input type="hidden" name="${k}" value="${v}">`)}
      <fieldset class="wb-ls-fieldset">
        <legend>${x.prompt}</legend>
        ${x.answers.map((/** @type {any} */ a, /** @type {number} */ i) => html`<label class="wb-ls-option"><input type="radio" name="answer" value="${String(i)}" required${i === chosen ? raw(' checked') : ''}><span>${a.text}</span></label>`)}
      </fieldset>
      <div class="wb-row wb-ls-exercise-actions"><button class="wb-btn wb-btn-primary" type="submit">${C.lesson.checkAnswer}</button></div>
      ${answered ? html`<div class="wb-ls-feedback"><p class="${cx('wb-note', right ? 'wb-ls-note-ok' : 'wb-note-warn')}" role="status">${icon(right ? 'check-circle' : 'info', 'wb-i-sm')}<span>${answered.feedback}</span></p>${code && answered.code ? code(answered.code, C.lesson.answerCode, answered.flow) : ''}</div>` : ''}
      ${reasoning(C.lesson.reasoning, html`<p>${x.rationale}</p>${code && x.code ? code(x.code, C.lesson.reasoningCode, x.flow) : ''}`)}
    </form>`;
}

/* ------------------------------------------------------------------ the frame */

/**
 * A studio page in the workbench: the breadcrumb follows the route (Projects, the project, its catalog, the course)
 * and ends at the page; a lesson's tabs, the course's source and Analyze code share the course's breadcrumb. A page
 * whose code carries tooltips draws them once, after its content.
 * @param {PageContext} ctx @param {{screen: Screen, entry: string, inside?: boolean, glyph: string, title: string, crumbTitle?: string, course?: any, body: unknown, hints?: PageHints, spatialCatalog?: ReturnType<typeof pageCatalog>, worldPlayer?: boolean, estatePlayer?: boolean, infographic?: boolean}} o
 *   course: a course of lesson briefs the page sits inside (a worked lab), named in the breadcrumb as the sidebar names it
 */
function frame(ctx, { screen, entry, inside, glyph, title, crumbTitle, course, body, hints, spatialCatalog, worldPlayer, estatePlayer, infographic }) {
  const d = /** @type {any} */ (ctx.data);
  const p = d.project;
  const catalogEntry = studioEntries(p.id)[0];
  const inCourse = screen === 'lesson' || screen === 'source' || screen === 'analysis';
  const top = html`${crumb(paths.projects(), 'folders', ui.side.projects)}${crumb(paths.project(p.id), 'folder', p.name, `wb-pc-${p.color}`)}${screen === 'catalog' ? '' : crumb(catalogEntry.href, catalogEntry.icon, catalogEntry.title)}${inCourse ? crumb(paths.learningCourse(p.id, S.id), S.icon, S.title) : ''}${course ? crumb(paths.learningCourse(p.id, course.id), course.icon, course.navTitle) : ''}${pageTitle(glyph, crumbTitle ?? title)}`;
  // A page that draws figures carries the Spatial view's catalog of the types they draw (contracts/workbench/learning-spatial-catalog),
  // read from its own figures as they were drawn, and loads the layer's script and stylesheet; a page without one loads neither.
  const figures = spatialCatalog ? [] : [...String(body).matchAll(/<figure class="dg-figure" data-evidence="teaching-example" data-diagram="([^"]+)"/g)].map((m) => /** @type {string} */ (m[1]));
  const catalog = spatialCatalog ?? (figures.length ? pageCatalog(figures) : undefined);
  const spatial = catalog !== undefined;
  // A page whose figures offer layouts (a Reveal flow's Layout drop-down; designs/infographic-layer), or that draws a layout itself, loads the
  // infographic layer: the scene layer's clock and runtime, then its own, on the shared 3D layer.
  const layered = Boolean(infographic) || figures.some((id) => layoutsOf(id).length > 0);
  return workbenchPage(ctx, {
    title: `${title} · ${p.name} · ${ui.brand}`,
    where: { kind: 'project', id: p.id, entry, ...(inside ? { inside: true } : {}) },
    styles: ['/css/workbench-machinery.css', '/css/workbench-learning.css',
      ...(spatial || worldPlayer ? [SPATIAL_STYLES] : []),
      ...(layered ? [INFOGRAPHIC_STYLES, SCENE_STYLES] : []),
      ...(worldPlayer ? ['/css/workbench-learning-world.css'] : []),
      ...(estatePlayer ? ['/css/workbench-compose.css', ESTATE_STYLES] : []),
    ],
    ...(estatePlayer ? { scripts: [SPATIAL_ENGINE, ESTATE_SCRIPT] } : worldPlayer ? { scripts: [SPATIAL_ENGINE, '/js/learning-world-simulate.js', '/js/learning-world-stage.js', '/js/learning-world-story.js', '/js/learning-world-player.js'] }
      : spatial || layered ? { scripts: [SPATIAL_ENGINE, ...(spatial ? [SPATIAL_SCRIPT] : []), ...(layered ? [TIMELINE_SCRIPT, SCENE_SCRIPT, INFOGRAPHIC_SCRIPT] : [])] } : {}),
    top,
    body: html`<div class="${cx('wb-page wb-ls-page', (screen === 'source' || screen === 'analysis') && 'wb-ls-reader')}"${spatial ? raw(` data-sp-catalog='${jsonAttribute(catalog)}'`) : ''}>${body}${hints ? hints.panel() : ''}</div>`,
  });
}

/** @param {PageContext} ctx @param {{title: string, body: unknown, spatialCatalog?: ReturnType<typeof pageCatalog>, worldPlayer?: boolean, estatePlayer?: boolean}} o */
export function sceneBuilderFrame(ctx, { title, body, spatialCatalog, worldPlayer, estatePlayer }) {
  return frame(ctx, { screen: 'scene-builder', entry: 'scene-builder', glyph: 'cube', title, body, spatialCatalog, worldPlayer, estatePlayer });
}

/* ------------------------------------------------------------------ teaching diagrams */

/** The teaching diagram figure's words. @type {any} */
const G = C.diagram;
/** A diagram's SVG by id prefix and id, drawn once: pure and deterministic. @type {Map<string, string>} */
const drawn = new Map();
/** @param {string} id @param {string} prefix */
function drawing(id, prefix) {
  const key = `${prefix}|${id}`;
  if (!drawn.has(key)) drawn.set(key, renderDiagram(/** @type {any} */ (learningDiagrams.get(id)).spec, diagramKit, { idPrefix: prefix, scale: diagramKit.theme.page.scale }));
  return /** @type {string} */ (drawn.get(key));
}

/**
 * One step of a flow in words: each edge's ends, its label and what it means; a fork's or a join's edges together. An edge the code
 * beside a Reveal flow carries out is marked.
 * @param {{id: string, from: string, to: string, label: string | null, means: string}[]} step @param {ReadonlySet<string>} [marked]
 */
const stepWords = (step, marked) => {
  const said = step.map((s) => {
    const words = html`${fill(G.step, { from: s.from, to: s.to })} <span class="dg-muted">(${s.label ? `${s.label} · ` : ''}${G.meanings.edges[s.means]})</span>`;
    return marked?.has(s.id) ? html`<mark class="dg-mark">${words}</mark>` : words;
  });
  return step.length > 1 ? fillHtml(G.together, { edges: said.map((x, i) => html`${i ? '; ' : ''}${x}`) }) : said[0];
};

/**
 * What a figure's lines and outlines mean: one sample of each meaning it draws, its dash the theme's, its word the copy's.
 * @param {any} spec the diagram
 */
const meaningsLegend = (spec) => {
  const T = diagramKit.theme;
  const edges = [...new Set(spec.edges.map((/** @type {any} */ e) => e.means))];
  const groups = [...new Set(spec.groups.map((/** @type {any} */ g) => g.means))];
  // A sample is drawn as the page draws the figure: the theme's stroke, width and dash at the page's scale.
  const at = (/** @type {number} */ x) => String(Math.round(x * T.page.scale * 100) / 100);
  const sample = (/** @type {number[]} */ dash, /** @type {string} */ stroke, /** @type {number} */ width) => html`<svg class="dg-legend-line" viewBox="0 0 36 8" aria-hidden="true" focusable="false"><line x1="0" y1="4" x2="36" y2="4" stroke="${stroke}" stroke-width="${at(width)}"${dash.length ? raw(` stroke-dasharray="${dash.map(at).join(' ')}"`) : ''}></line></svg>`;
  return html`<div class="dg-legend"><p class="dg-legend-h">${G.meaningsHeading}</p><ul>${edges.map((m) => html`<li>${sample(T.meanings.edges[m].dash, T.edge.color, T.edge.width)}${G.meanings.edges[m]}</li>`)}</ul>
    <p class="dg-legend-h">${G.groupsHeading}</p><ul>${groups.map((m) => html`<li>${sample(T.meanings.groups[m].dash, T.group.stroke, T.group.width)}<b>${G.meanings.groups[m].word}</b> ${G.meanings.groups[m].says}</li>`)}</ul></div>`;
};

/**
 * The figure of a diagram the catalog places (what it is, the Trace picker, the drawing, the stop control and the text
 * version of every offered flow), alone, as a section draws one that stands open. The first offered flow is picked; a
 * flow's number is its place among the diagram's own, which the stylesheet's picking and the drawing's data-on share. With
 * extra, more text version after the notes (the case study's topology, a lab's path figure); with note, a sentence above the drawing.
 * @param {{diagram: string, flows?: string[]}} placed @param {string} section where it is placed (a stable name) @param {unknown} [extra] @param {unknown} [note]
 */
function diagramFigure(placed, section, extra, note) {
  const diagram = /** @type {import('../../policy/learning-diagram.js').LearningDiagram} */ (learningDiagrams.get(placed.diagram));
  const prefix = figurePrefix(section);
  return renderDiagramFigure(diagram, section, spatialView(diagram.id, prefix), drawing(diagram.id, prefix), placed.flows, extra, note);
}

/**
 * Draw a validated declaration through the same Studio figure as published diagrams.
 * @param {import('../../policy/learning-diagram.js').LearningDiagram} diagram
 * @param {string} section
 * @param {ReturnType<typeof spatialView>} view
 */
export function declaredDiagramFigure(diagram, section, view) {
  const svg = renderDiagram(diagram.spec, diagramKit, { idPrefix: view.prefix, scale: diagramKit.theme.page.scale });
  return renderDiagramFigure(diagram, section, view, svg);
}

/**
 * @param {import('../../policy/learning-diagram.js').LearningDiagram} diagram
 * @param {string} section
 * @param {ReturnType<typeof spatialView>} view
 * @param {string} svg
 * @param {string[]} [flows]
 * @param {unknown} [extra]
 * @param {unknown} [note]
 */
function renderDiagramFigure(diagram, section, view, svg, flows, extra, note) {
  const text = diagram.steps;
  const all = text.flows.map((flow, i) => ({ ...flow, n: i + 1 }));
  const shown = flows ? flows.map((id) => all.find((flow) => flow.id === id)).filter((flow) => flow !== undefined) : all;
  const several = all.length > 1;
  const prefix = view.prefix;
  const figure = html`<figure class="dg-figure" data-evidence="teaching-example" data-diagram="${diagram.id}" data-section="${section}">
    <figcaption class="dg-cap"><span class="dg-tag">${G.tag}</span><b>${diagram.title}</b><span class="dg-meta">${G.animated}</span>${layoutSwitch(diagram, prefix)}${spatialSwitch()}${themeSwitch(diagram, prefix)}</figcaption>
    ${note ? html`<p class="dg-note">${note}</p>` : ''}
    ${several ? html`<fieldset class="dg-picks"><legend>${G.trace}</legend>${shown.map((flow, i) => html`<label class="dg-pick"><input type="radio" class="dg-pick-input" name="${prefix}-flow" value="${String(flow.n)}"${i === 0 ? raw(' checked') : ''}><span>${flow.label}</span></label>`)}</fieldset>` : ''}
    <div class="dg-frame" tabindex="0" role="region" aria-label="${diagram.title}"><div class="sp-stage" data-sp-view=${raw(`'${jsonAttribute(packView(view))}'`)}>${raw(svg)}${spatialScene(view)}</div>${spatialTools()}</div>
    ${/** @type {any} */ (view).labelBudget ? html`<div class="sp-shot-labels">${spatialPills(view, true)}</div>` : ''}
    ${spatialSteps()}
    ${spatialSide(view, several ? shown : [])}
    <div class="dg-tools"><label class="dg-stop"><input type="checkbox" class="dg-stop-input" data-dg-motion> ${G.stop}</label><span class="dg-hint">${G.motionNote}</span>${spatialKeys()}</div>
    <details class="dg-text"><summary>${icon('chev-right', 'wb-i-xs')}<span>${G.text}</span></summary><div class="dg-text-body">
      ${text.groups.map((g) => html`<p><b>${g.label}${g.detail ? ` ${g.detail}` : ''}:</b> ${g.nodes.join(', ')}.${g.caption ? html` <span class="dg-muted">${g.caption}</span>` : ''}</p>`)}
      ${shown.map((flow) => html`${several ? html`<p class="dg-flow-name"><b>${flow.label}</b></p>` : ''}<ol class="dg-steps" data-flow="${String(flow.n)}">${flow.steps.map((step) => html`<li>${stepWords(step)}</li>`)}</ol>`)}
      ${text.notes.length ? html`<p>${text.notes.map((n, i) => html`${i ? ' ' : ''}<b>${n.node}:</b> ${n.label}.`)}</p>` : ''}
      ${extra ?? ''}
    </div></details>
    ${meaningsLegend(diagram.spec)}
  </figure>`;
  return figure;
}

/* The Spatial view (designs/sidefx-learning-studio-spatial-v05, policy/learning-spatial): every figure carries what the scene needs
 * and is drawn by the server, hidden until public/js/workbench-spatial.js turns the figure to Spatial. Without the script the figure
 * is exactly the animated drawing above, its picker, stop control and text version; the switch stays hidden. */

/** The Spatial view's words. @type {any} */
const SP = G.spatial;

/* A Reveal flow's layouts (designs/infographic-layer, approved by the owner 2026-11-22; src/policy/infographic.js): where the layer offers a
 * diagram in several layouts, its figure carries a Layout drop-down and Dark | Light beside Flat | Spatial. This figure is the first layout
 * (the studio's own drawing, in the dark theme); picking another opens the Reveal flow's page in it, which public/js/infographic.js puts in
 * this figure's place, on the same trace and view. Without a script the form and the links open that page. */

/** The infographic layer's words. @type {any} */
const IW = infographicLayer.words;

/**
 * The Layout drop-down, for a diagram the layer offers layouts on: a form (its button shows the layout picked, with no script).
 * @param {import('../../policy/learning-diagram.js').LearningDiagram} diagram @param {string} prefix
 */
const layoutSwitch = (diagram, prefix) => {
  const list = layoutsOf(diagram.id);
  if (!list.length) return '';
  const own = infographicLayer.layer.layouts.default;
  return html`<form class="dg-layout" method="get" action="${paths.learningFlow(C.project, diagram.id)}"><label class="dg-layout-label"><span>${IW.layout}</span><select name="layout" data-dg-layout data-dg-studio="${own}" data-dg-theme="${infographicLayer.layer.themes.default}" data-dg-flows='${raw(jsonAttribute(diagram.steps.flows.map((flow) => flow.id)))}'>${list.map((x) => html`<option value="${x.layout}" title="${x.about}"${x.layout === own ? raw(' selected') : ''}>${x.label}</option>`)}</select></label><input type="hidden" name="part" value="${prefix}"><button type="submit" class="wb-btn wb-btn-ghost wb-btn-sm dg-layout-go" data-dg-layout-go>${IW.layoutGo}</button></form>`;
};

/**
 * Dark | Light, for a diagram the layer offers layouts on: the studio's drawing stands in the layer's default theme; the other opens its first layout in it.
 * @param {import('../../policy/learning-diagram.js').LearningDiagram} diagram @param {string} prefix
 */
const themeSwitch = (diagram, prefix) => {
  if (!layoutsOf(diagram.id).length) return '';
  const own = infographicLayer.layer.layouts.default, at = `${paths.learningFlow(C.project, diagram.id)}?layout=${own}&part=${prefix}`;
  return html`<nav class="dg-themes" aria-label="${IW.theme}">${infographicLayer.layer.themes.list.map((/** @type {any} */ t) => html`<a class="dg-theme" href="${at}&theme=${t.id}" data-dg-theme="${t.id}"${t.id === infographicLayer.layer.themes.default ? raw(' aria-current="page"') : ''}>${t.label}</a>`)}</nav>`;
};

/** The Flat and Spatial switch in the figure's head, hidden until the script can draw the scene. */
const spatialSwitch = () => html`<span class="sp-switch" role="group" aria-label="${SP.presentation}" hidden><button type="button" class="sp-opt" data-sp-mode="flat" aria-pressed="true">${icon('figure')}${SP.flat}</button><button type="button" class="sp-opt" data-sp-mode="spatial" aria-pressed="false">${icon('cube')}${SP.spatial}</button></span>`;

/**
 * The scene's canvas and the words over it: each plate's name, a pill for each node with its type's word, a tag for each note and
 * labeled edge, and a leader from each pill to its object. The script places them; their color is the plate's tint.
 * @param {any} view the figure's spatial view data
 */
const spatialScene = (view) => html`<canvas class="sp-canvas" role="img" aria-label="${SP.scene}"></canvas><div class="sp-labels"${view.labelBudget ? raw(' hidden') : ''}><svg class="sp-leaders" aria-hidden="true" focusable="false">${view.nodes.map((/** @type {any} */ n) => html`<line data-sp-leader="${n.id}"></line><circle data-sp-tip="${n.id}"></circle>`)}</svg>${view.groups.map((/** @type {any} */ g) => html`<span class="sp-plate-label" data-sp-plate="${g.id}">${g.label}</span>`)}${view.labelBudget ? '' : spatialPills(view)}${view.notes.map((/** @type {any} */ n) => html`<span class="sp-tag sp-note" data-sp-note="${n.node}">${n.label}</span>`)}${view.edges.filter((/** @type {any} */ e) => e.label).map((/** @type {any} */ e) => html`<span class="sp-tag sp-edge-tag" data-sp-edge="${e.id}">${e.label}</span>`)}</div>`;

/** @param {any} view @param {boolean} [hidden] */
const spatialPills = (view, hidden = false) => view.nodes.map((/** @type {any} */ n) =>
  html`<button type="button" class="sp-pill" data-sp-pill="${n.id}" aria-pressed="false" title="${n.label}"${hidden ? raw(' hidden') : ''}><span class="sp-pill-name">${n.label}</span><small class="sp-pill-kind">${spatialObjects.types[n.object].label}</small></button>`);

/** One camera tool. @param {string} name @param {string} glyph @param {string} label @param {boolean} [toggle] whether it is pressed or not */
const spatialTool = (name, glyph, label, toggle) => html`<button type="button" class="wb-icon-btn sp-tool" data-sp-tool="${name}" aria-label="${label}" title="${label}"${toggle ? raw(' aria-pressed="false"') : ''}>${icon(glyph, 'wb-i-sm')}</button>`;

/** The camera's toolbar over the scene, and the hint under it (for a pointer, or for touch). */
const spatialTools = () => html`<div class="sp-tools" role="toolbar" aria-label="${SP.camera}">${spatialTool('top', 'viewpoint', SP.top, true)}${spatialTool('tilted', 'cube', SP.tilted, true)}${spatialTool('zoom-out', 'zoom-out', SP.zoomOut)}${spatialTool('zoom-in', 'zoom-in', SP.zoomIn)}${spatialTool('fit', 'fit', SP.fit)}<button type="button" class="wb-icon-btn sp-tool" data-sp-tool="expand" aria-label="${SP.expand}" title="${SP.expand}" aria-pressed="false" data-sp-on="${SP.collapse}" data-sp-off="${SP.expand}">${icon('expand', 'wb-i-sm sp-when-off')}${icon('collapse', 'wb-i-sm sp-when-on')}</button></div><p class="sp-hint"><span class="sp-hint-fine">${SP.hint}</span><span class="sp-hint-coarse">${SP.hintTouch}</span></p>`;

/** The step bar: Previous, Play or Pause, Next, which step it is ("Step {k} of {n}") and the step's line from the text version. */
const spatialSteps = () => html`<div class="sp-stepbar" role="group" aria-label="${SP.steps}"><button type="button" class="wb-btn wb-btn-ghost wb-btn-sm sp-step-btn" data-sp-step="prev">${icon('step-back')}${SP.previous}</button><button type="button" class="wb-btn wb-btn-ghost wb-btn-sm sp-step-btn" data-sp-step="play" aria-pressed="false">${icon('play', 'sp-when-off')}${icon('pause', 'sp-when-on')}<span class="sp-when-off">${SP.play}</span><span class="sp-when-on">${SP.pause}</span></button><button type="button" class="wb-btn wb-btn-ghost wb-btn-sm sp-step-btn" data-sp-step="next">${icon('step-fwd')}${SP.next}</button><span class="sp-step-count" data-sp-count="${SP.stepOf}"></span><p class="sp-step-text" aria-live="polite"></p></div>`;

/**
 * The object inspector and the components list. The inspector's card holds every row once: the script writes the picked object's
 * name, type, meaning, group and note into it and shows the edges in and out of it and the flows it is on; the rest stay hidden.
 * @param {any} view the figure's spatial view data @param {{n: number, label: string}[]} flows the flows the Trace picker offers (none for one flow)
 */
const spatialSide = (view, flows) => {
  const name = (/** @type {string} */ id) => /** @type {any} */ (view.nodes.find((/** @type {any} */ n) => n.id === id)).label;
  const edge = (/** @type {any} */ e, /** @type {'in' | 'out'} */ way) => html`<span class="sp-ins-edge" data-sp-${raw(way)}="${way === 'in' ? e.to : e.from}" hidden><button type="button" class="sp-link" data-sp-select="${way === 'in' ? e.from : e.to}">${name(way === 'in' ? e.from : e.to)}</button>${e.label ? html`<span class="sp-ins-label">${e.label}</span>` : ''}</span>`;
  return html`<div class="sp-side"><section class="sp-inspector" aria-label="${SP.inspector}" aria-live="polite"><p class="sp-empty">${SP.empty}</p><div class="sp-card" hidden><h4 class="sp-ins-h" data-sp-field="name"></h4><dl class="sp-ins">
    <dt>${SP.type}</dt><dd data-sp-field="type"></dd><dt>${SP.means}</dt><dd data-sp-field="means"></dd><dt>${SP.inside}</dt><dd data-sp-field="inside"></dd>
    <dt data-sp-row="note">${SP.note}</dt><dd data-sp-row="note" data-sp-field="note"></dd>
    <dt data-sp-row="in">${SP.comesIn}</dt><dd data-sp-row="in">${view.edges.map((/** @type {any} */ e) => edge(e, 'in'))}</dd>
    <dt data-sp-row="out">${SP.goesOut}</dt><dd data-sp-row="out">${view.edges.map((/** @type {any} */ e) => edge(e, 'out'))}</dd>
    ${flows.length ? html`<dt data-sp-row="flows">${SP.onFlows}</dt><dd data-sp-row="flows">${flows.map((flow) => html`<button type="button" class="sp-flow" data-sp-flow="${String(flow.n)}" hidden>${flow.label}</button>`)}</dd>` : ''}
  </dl></div></section><ul class="sp-chips" aria-label="${SP.components}">${view.nodes.map((/** @type {any} */ n) => html`<li><button type="button" class="sp-chip" data-sp-chip="${n.id}" aria-pressed="false">${n.label}</button></li>`)}</ul></div>`;
};

/** The keyboard, in the figure's tools, as a disclosure. */
const spatialKeys = () => html`<details class="sp-keys"><summary>${SP.keys}</summary><dl>${SP.keyList.map((/** @type {{key: string, does: string}} */ k) => html`<dt>${k.key}</dt><dd>${k.does}</dd>`)}</dl></details>`;

/** A Reveal flow's summary: its name, and for a reader of the page by its headings what it is for. @param {string} context */
const revealSummary = (context) => html`<summary>${icon('chev-right', 'wb-i-xs')}<span>${G.reveal}<span class="visually-hidden"> ${fill(G.revealFor, { context })}</span></span></summary>`;

/**
 * A closed "Reveal flow" holding a diagram the catalog places: its figure, behind a disclosure named for what it is for.
 * @param {{diagram: string, flows?: string[]}} placed @param {string} section where it is placed (a stable name) @param {string} context what the disclosure is for, for a reader of the page by its headings
 */
function flowReveal(placed, section, context) {
  return html`<details class="dg-reveal" data-flow-reveal data-section="${section}">${revealSummary(context)}<div class="dg-reveal-body">${diagramFigure(placed, section)}</div></details>`;
}

/**
 * The Reveal flows of one page (designs/sidefx-learning-studio-enterprise-v04/DIAGRAMS.md §6; src/lib/learning-reveals.js): beside
 * each Reveal code a closed Reveal flow of its own, which draws the path its code takes through the page's diagram with the edges that
 * code carries out marked, as the code's pairing declares. Code that differs takes another path or marks other edges, so no two on a
 * page are the same (the loader refuses two that are). The page draws the diagram once, as a template after its content;
 * public/js/workbench.js copies it into a Reveal flow the first time that opens, each copy with ids of its own, so any two can be open
 * side by side. Without a script a Reveal flow reads its path as text, its marked steps the same.
 * @param {string} id the diagram the page's Reveal flows open @param {string} scope the page (a stable name)
 */
function revealFlows(id, scope) {
  const flows = /** @type {import('../../policy/learning-diagram.js').LearningDiagram} */ (learningDiagrams.get(id)).steps.flows;
  const template = figurePrefix(`tpl:${scope}`);
  let k = 0;
  return {
    /** The Reveal flow beside a Reveal code. @param {{flow: string, focus: string[]}} pairing @param {string} context what the Reveal code is for */
    flow(pairing, context) {
      k += 1;
      const section = `${scope}:${k}`;
      const n = flows.findIndex((f) => f.id === pairing.flow);
      const marked = new Set(pairing.focus);
      return html`<details class="dg-reveal" data-flow-reveal data-section="${section}" data-dg-template="${template}" data-dg-prefix="${figurePrefix(section)}" data-dg-flow="${String(n + 1)}" data-dg-focus="${pairing.focus.join(' ')}">${revealSummary(context)}<div class="dg-reveal-body">
        <p class="dg-reveal-path"><span class="wb-ls-meta">${G.path}</span> <b>${flows[n].label}</b></p>
        <ol class="dg-flow-steps">${flows[n].steps.map((step) => html`<li${step.some((s) => marked.has(s.id)) ? raw(' class="dg-focus"') : ''}>${stepWords(step, marked)}</li>`)}</ol>
        <p class="dg-hint">${G.marked}</p>
      </div></details>`;
    },
    /** The diagram, drawn once for the page's Reveal flows to copy; nothing when the page drew none. */
    template: () => (k ? html`<template id="${template}" data-dg-prefix="${template}">${diagramFigure({ diagram: id }, `tpl:${scope}`)}</template>` : ''),
  };
}

/* ------------------------------------------------------------------ the catalog */

/** A course's lesson briefs, all its modules. @param {any} c */
const briefsOf = (c) => c.modules.flatMap((/** @type {any} */ m) => m.briefs);
/** The lesson briefs the briefs courses declare. */
const briefTotal = K.courses.reduce((/** @type {number} */ n, /** @type {any} */ c) => n + (c.maturity === 'briefs' ? briefsOf(c).length : 0), 0);

/** Every worked lab by id (content/workbench-learning-lab). @type {Map<string, any>} */
const labById = new Map(learningLabs.map((/** @type {any} */ l) => [l.id, l]));

/** The case study's card, where a course or the catalog offers it (the shared case; content/workbench-learning-case-study). @param {string} project @param {string} color */
const caseCard = (project, color) => card(paths.learningCaseStudy(project, Q.id), 'ledger', Q.title, codeText(Q.lede), color);

/** The label that says a module's briefs are briefs and no lesson: its words say what one is, never a lesson. */
const briefTag = () => html`<span class="wb-tag wb-tag-muted wb-ls-maturity" data-maturity="brief" title="${C.course.briefTitle}">${C.course.brief}</span>`;

/** What a course of lesson briefs says of its worked labs: the ones it owns, else the ones it lists by reference, else none. @param {any} c */
function labsLine(c) {
  const n = c.labs.length;
  if (n === 0 && c.sharedLabs.length) return fill(C.catalog.labsShared, { n: String(c.sharedLabs.length), course: courseById.get(/** @type {any} */ (labById.get(c.sharedLabs[0])).course).title });
  return n === 0 ? C.catalog.labsNone : n === 1 ? C.catalog.labsOne : fill(C.catalog.labsMany, { n: String(n) });
}

/**
 * A course's card in the catalog, each saying truthfully what it has: Spring Bootcamp its investigations and the one
 * interactive lesson; a briefs course the lesson briefs it has written (with the Brief label) and its worked labs.
 * @param {string} project @param {any} c @param {string} color
 */
function courseCard(project, c, color) {
  const meta = c.maturity === 'briefs'
    ? html`${briefTag()}<span class="wb-muted">${fill(C.catalog.courseMeta, { briefs: String(briefsOf(c).length), labs: labsLine(c) })}</span>`
    : html`<span class="wb-muted">${fill(C.catalog.springMeta, { lessons: String(c.modules.reduce((/** @type {number} */ n, /** @type {any} */ m) => n + m.lessons.length, 0)), lesson: c.lesson.id })}</span>`;
  return card(paths.learningCourse(project, c.id), c.icon, c.title, c.maturity === 'briefs' ? codeText(c.card) : c.card, color, meta);
}

/** @param {PageContext} ctx */
export function catalogPage(ctx) {
  const d = /** @type {any} */ (ctx.data);
  const p = d.project;
  const color = p.color;
  const body = html`
    ${head('folder', C.kickers.catalog, C.nav.catalog, C.catalog.lede)}
    <section class="wb-soon-hero" aria-labelledby="wb-ls-featured">
      <div class="wb-soon-copy">
        <h2 id="wb-ls-featured">${K.path.title}</h2>
        <p>${K.path.summary}</p>
        <div class="wb-row">${button(paths.learningPath(p.id, K.path.id), C.catalog.explore, true)}${button(paths.learningLesson(p.id, S.id, S.lesson.id), fill(C.lesson.open, { lesson: S.lesson.id }))}${learningLabs.length ? button(labHref(p.id, learningLabs[0]), C.catalog.openLab) : ''}</div>
      </div>
      <ol class="wb-ls-stages" aria-label="${C.path.progression}">${K.path.stages.map((/** @type {any} */ s) => html`<li>${s.label}</li>`)}</ol>
    </section>
    ${section(C.catalog.courses, html`<div class="wb-proj-cards wb-ls-course-cards">${K.courses.map((/** @type {any} */ c) => courseCard(p.id, c, color))}</div>`, fill(C.catalog.coursesNote, { courses: String(K.courses.length), briefs: String(briefTotal), labs: String(learningLabs.length) }))}
    ${section(C.catalog.caseStudy, html`<div class="wb-proj-cards">${caseCard(p.id, color)}</div>`, C.catalog.caseStudyNote)}
    ${section(C.catalog.practice, html`<div class="wb-proj-cards">
      ${card(paths.learningSceneBuilder(p.id), 'cube', sceneBuilderCopy.title, sceneBuilderCopy.card, color)}
      ${card(paths.learningCases(p.id), 'advisory', K.clinic.title, K.clinic.card, color)}
      ${card(paths.learningLab(p.id, K.lab.id), 'release', K.lab.title, K.lab.card, color)}
      ${card(paths.learningReview(p.id, K.review.id), 'checklist', K.review.title, K.review.card, color)}
    </div>`)}
    ${K.planned.length ? section(C.catalog.planned, html`<ul class="wb-ls-list">${K.planned.map((/** @type {any} */ x) => html`<li><span>${x.title}</span><span class="wb-badge-soon">${ui.soon}</span></li>`)}</ul>`, C.catalog.plannedNote) : ''}`;
  return frame(ctx, { screen: 'catalog', entry: 'catalog', glyph: 'catalog', title: C.nav.catalog, body });
}

/* ------------------------------------------------------------------ a learning path */

/** @param {PageContext} ctx */
export function pathPage(ctx) {
  const d = /** @type {any} */ (ctx.data);
  const p = d.project;
  const P = K.path;
  /**
   * Where each course practices a competency: Spring's lessons that declare it, and the modules of each briefs course
   * that do, each linking its place in the course.
   * @param {string} pe
   */
  const practice = (pe) => html`<ul class="wb-ls-crosswalk">${K.courses.map((/** @type {any} */ c) => {
    const here = c.maturity === 'briefs'
      ? c.modules.filter((/** @type {any} */ m) => m.competencies.includes(pe)).map((/** @type {any} */ m) => html`<a class="wb-tag wb-tag-muted wb-ls-chip" href="${paths.learningCourse(p.id, c.id)}#module-${m.id}" title="${m.title}">${m.id}<span class="visually-hidden"> ${m.title}</span></a>`)
      : c.modules.flatMap((/** @type {any} */ m) => m.lessons.filter((/** @type {any} */ l) => l.competencies.includes(pe)).map((/** @type {any} */ l) => html`<code class="wb-tag wb-tag-muted wb-ls-chip">${l.id}</code>`));
    return here.length ? html`<li><a href="${paths.learningCourse(p.id, c.id)}">${c.title}</a><span class="wb-ls-chips">${here}</span></li>` : '';
  })}</ul>`;
  const body = html`
    ${head('stages', C.kickers.path, P.title, P.lede)}
    ${section(C.path.progression, html`<div class="wb-ls-stack">${P.stages.map((/** @type {any} */ s, /** @type {number} */ i) => disclosure(s.label, pairs([[C.path.outcome, s.outcome], [C.path.evidence, s.evidence], [C.path.guardrail, s.guardrail]]), { group: 'progression', open: i === 0, meta: fill(C.path.stage, { n: String(i + 1) }) }))}</div>`)}
    ${section(C.path.competencies, html`<div class="wb-ls-stack">${P.competencies.map((/** @type {any} */ c, /** @type {number} */ i) => disclosure(c.title, html`<p>${c.question}</p><p class="wb-muted">${c.antiPattern}</p><h4 class="wb-ls-sub">${C.path.practice}</h4>${practice(c.id)}`, { id: `competency-${c.id}`, group: 'competency', meta: c.id, open: i === 0, heading: true }))}</div>`)}
    ${section(C.path.demonstrations, html`<div class="wb-ls-stack">${P.demonstrations.map((/** @type {any} */ x) => disclosure(x.title, pairs([[C.path.outcome, x.expectedOutcome], [C.path.proof, x.proofRequired], [C.path.competencies, x.competencies.join(', ')]]), { group: 'demonstration', meta: x.id }))}</div>`, C.path.noneRecorded)}
    ${onward(button(paths.learning(p.id), C.path.back), button(paths.learningCourse(p.id, S.id), fill(C.path.next, { course: S.title }), true))}`;
  return frame(ctx, { screen: 'path', entry: 'path', glyph: 'stages', title: P.title, body });
}

/* ------------------------------------------------------------------ a course */

/**
 * A course: the interactive one (Spring Bootcamp) with its lesson and its files, or a course of lesson briefs.
 * @param {PageContext} ctx
 */
export function coursePage(ctx) {
  const d = /** @type {any} */ (ctx.data);
  const c = courseById.get(d.course);
  return c.maturity === 'briefs' ? briefsCoursePage(ctx, c) : interactiveCoursePage(ctx);
}

/**
 * A module's way into its lesson and its laboratory on its course page, when it is taught to the authoring standard
 * (content/workbench-learning-module): tagged a lesson, before its briefs or its investigations, which keep their anchors.
 * @param {string} project @param {any} course @param {any} m the course's module
 */
const taughtLinks = (project, course, m) => {
  const t = taughtModule(course.id, m.id);
  return t ? html`<div class="wb-row wb-ls-taught"><span class="wb-tag wb-tag-indigo" title="${C.course.lessonTagTitle}">${C.course.lessonTag}</span>${button(moduleHref(project, t), C.course.openModule, true)}${button(laboratoryHref(project, t), C.course.openLab)}</div>` : '';
};
/** How many scenario lessons a course's taught modules hold. @param {any} course */
const taughtCount = (course) => course.modules.reduce((/** @type {number} */ n, /** @type {any} */ m) => n + (sectionOf(taughtModule(course.id, m.id) ?? { sections: [] }, 'lessons')?.lessons.length ?? 0), 0);

/**
 * A course of lesson briefs: what is written, its worked labs (none yet), and every module with its mechanisms,
 * competencies, what product teams gain, the references it uses (each opens in the reader), its diagram in a closed Reveal
 * flow and its briefs. A brief is labeled a brief and links nowhere: it is an obligation, not a lesson.
 * @param {PageContext} ctx @param {any} c
 */
function briefsCoursePage(ctx, c) {
  const d = /** @type {any} */ (ctx.data);
  const p = d.project;
  const figures = new Map(d.figures.map((/** @type {{module: string, diagram: string}} */ f) => [f.module, f]));
  const competency = new Map(K.path.competencies.map((/** @type {any} */ x) => [x.id, x.title]));
  const count = briefsOf(c).length;
  const own = c.labs.map((/** @type {string} */ id) => labById.get(id));
  const shared = c.sharedLabs.map((/** @type {string} */ id) => labById.get(id));
  const first = own[0] ?? shared[0];
  const body = html`
    ${head(c.icon, C.kickers.course, c.title, codeText(c.lede))}
    <div class="wb-ls-intro wb-ls-course-intro">
      <section class="wb-ls-panel" aria-label="${C.course.overview}">${pairs([
        [C.course.audience, c.audience],
        [C.course.prerequisites, c.prerequisites.join(' · ')],
        [C.course.outcome, codeText(c.outcome)],
        [C.course.status, html`${briefTag()} ${fill(C.course.statusText, { briefs: String(count), modules: String(c.modules.length) })}`],
      ])}</section>
      <section class="wb-ls-panel wb-ls-context" aria-labelledby="wb-ls-labs-h"><h2 id="wb-ls-labs-h">${C.course.labs}</h2>
        ${own.length + shared.length
          ? html`<p>${C.course.labsText}</p><div class="wb-proj-cards wb-ls-lab-cards">${own.map((/** @type {any} */ l) => labCard(p.id, p.color, l, false))}${shared.map((/** @type {any} */ l) => labCard(p.id, p.color, l, true))}</div>`
          : html`<p class="wb-ls-none" data-empty="labs"><b>${C.course.noLabs}</b><span class="wb-muted">${C.course.noLabsText}</span></p>`}
      </section>
    </div>
    ${section(C.course.caseStudy, html`<div class="wb-proj-cards">${caseCard(p.id, p.color)}</div>`)}
    ${section(C.course.outline, html`<div class="wb-ls-stack">${c.modules.map((/** @type {any} */ m, /** @type {number} */ i) => disclosure(m.title, html`
        ${pairs([
          [C.course.mechanisms, codeText(m.mechanisms)],
          [C.course.competencies, m.competencies.map((/** @type {string} */ x) => `${x} ${competency.get(x)}`).join(' · ')],
          [C.course.benefit, codeText(m.downstreamTeamBenefit)],
          ...(m.references.length ? [/** @type {[unknown, unknown]} */ ([C.course.references, html`<span class="wb-ls-inline-links">${m.references.map((/** @type {string} */ r) => html`<a href="${paths.withQuery(paths.learningReference(p.id, r), { from: `course:${c.id}` })}">${referenceLabel(r)}</a>`)}</span>`])] : []),
        ])}
        ${figures.has(m.id) ? flowReveal(figures.get(m.id), `module:${m.id}`, m.title) : ''}
        ${taughtLinks(p.id, c, m)}
        ${m.briefs.map((/** @type {any} */ b) => {
          const worked = learningLabs.filter((/** @type {any} */ l) => l.relatedBriefs.includes(b.id));
          return html`<article class="wb-ls-lesson-row" id="brief-${b.id.replace('.', '-')}" data-brief="${b.id}">
          <h3><code>${b.id}</code> ${codeText(b.title)} ${briefTag()}</h3>
          <p class="wb-ls-question">${codeText(b.learnerQuestion)}</p>
          ${pairs([[C.course.investigate, codeText(b.investigation)], [C.course.counterexample, codeText(b.failureCounterexample)], [C.course.bring, codeText(b.evidenceObligation)]])}
          ${worked.length ? html`<p class="wb-ls-worked"><span class="wb-ls-meta">${C.course.workedIn}</span>${worked.map((/** @type {any} */ l) => html`<a href="${labHref(p.id, l)}">${labName(l)}</a>`)}</p>` : ''}
        </article>`;
        })}`, { id: `module-${m.id}`, group: 'modules', open: i === 0, meta: fill(C.course.module, { id: m.id }) }))}</div>`, taughtCount(c) ? fill(C.course.mixedCounts, { modules: String(c.modules.length), briefs: String(count), lessons: String(taughtCount(c)) }) : fill(C.course.briefCounts, { modules: String(c.modules.length), briefs: String(count) }))}
    ${onward(button(paths.learning(p.id), C.course.backCatalog), first ? button(labHref(p.id, first), fill(C.course.startLab, { nn: first.number }), true) : button(paths.learningCaseStudy(p.id, Q.id), C.course.openCase, true))}`;
  return frame(ctx, { screen: 'course', entry: `course:${c.id}`, glyph: c.icon, title: c.title, body });
}

/** @param {PageContext} ctx */
function interactiveCoursePage(ctx) {
  const d = /** @type {any} */ (ctx.data);
  const p = d.project;
  const R = S;
  const lessonHref = paths.learningLesson(p.id, R.id, R.lesson.id);
  const figures = new Map(d.figures.map((/** @type {{module: string, diagram: string}} */ f) => [f.module, f]));
  const lessons = R.modules.reduce((/** @type {number} */ n, /** @type {any} */ m) => n + m.lessons.length, 0);
  const body = html`
    ${head('learning', C.kickers.course, R.title, R.lede)}
    <div class="wb-ls-intro">
      <section class="wb-ls-panel" aria-label="${C.course.overview}">${pairs([[C.course.audience, R.audience], [C.course.prerequisites, R.prerequisites.join(' · ')], [C.course.outcome, R.outcome]])}</section>
      <section class="wb-ls-panel wb-ls-context"><h2>${C.course.interactive}</h2><p>${R.lesson.summary}</p>${button(lessonHref, fill(C.lesson.open, { lesson: R.lesson.id }), true)}</section>
    </div>
    ${section(C.course.outline, html`<div class="wb-ls-stack">${R.modules.map((/** @type {any} */ m) => disclosure(m.title, html`
        <p class="wb-ls-module-outcome">${m.outcome}</p>
        ${figures.has(m.id) ? flowReveal(figures.get(m.id), `module:${m.id}`, m.title) : ''}
        ${taughtLinks(p.id, R, m)}
        ${m.lessons.map((/** @type {any} */ l) => html`<article class="wb-ls-lesson-row">
          <h3><code>${l.id}</code> ${l.title}</h3>
          ${l.id === R.lesson.id ? button(lessonHref, C.course.openInteractive) : ''}
          <p>${l.setup}</p>
          ${pairs([[C.course.investigate, l.task], [C.course.bring, l.evidence], [C.course.pressure, l.pressure], [C.course.competencies, l.competencies.join(', ')]])}
          <ul class="wb-ls-sources">${l.sources.map((/** @type {string} */ s) => html`<li><a href="${paths.withQuery(paths.learningSource(p.id, R.id, nameOf(s)), { from: 'course' })}">${nameOf(s)}</a></li>`)}</ul>
        </article>`)}
      `, { group: 'modules', open: m.lessons.some((/** @type {any} */ l) => l.id === R.lesson.id), meta: fill(C.course.module, { id: m.id }) }))}</div>`, fill(C.course.counts, { modules: String(R.modules.length), lessons: String(lessons) }))}
    ${onward(button(paths.learningPath(p.id, K.path.id), C.course.back), button(lessonHref, fill(C.course.start, { lesson: R.lesson.id }), true))}`;
  return frame(ctx, { screen: 'course', entry: 'course', glyph: R.icon, title: R.title, body });
}

/* ------------------------------------------------------------------ a course's source, in the reader */

/**
 * A Markdown file, drawn as a readable document: the site's own renderer (escaped, no raw markup), a link to a file the
 * course declares at the same revision kept in the reader, any other repository link reduced to its text, and fenced
 * code drawn in the editor in its fence's language, its terms carrying the page's tooltips.
 * @param {any} d @param {DrawnFile & {text: string}} file @param {PageHints} hints
 */
function documentBody(d, file, hints) {
  const R = S;
  const revision = `https://github.com/${R.source.repository}/blob/${R.source.revision}/`;
  const declared = new Map(R.source.files.map((/** @type {any} */ f) => [f.path, nameOf(f.path)]));
  /** @param {string} s */
  const decode = (s) => s.replace(/&(?:amp|lt|gt|quot|#39);/g, (e) => ({ '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" })[e] ?? e);
  const content = renderMarkdown(file.text, { anchorPrefix: 'doc-' }).toString()
    .replace(/<a href="(https:\/\/github\.com\/[^"]+)" rel="noopener noreferrer">([\s\S]*?)<\/a>/g, (_, href, label) => {
      const url = new URL(decode(href));
      const target = url.href.startsWith(revision) ? declared.get(decodeURIComponent(url.pathname.split('/').slice(5).join('/'))) : undefined;
      if (!target) return label;
      const line = /^#L[1-9][0-9]*$/.test(url.hash) ? url.hash : '';
      return html`<a href="${paths.learningSource(d.project.id, R.id, target)}${line}">${raw(label)}</a>`.toString();
    })
    .replace(/<pre class="code-block"(?: data-lang="([^"]*)")?><code>([\s\S]*?)<\/code><\/pre>/g, (_, fence, text) => {
      const language = fenceLanguage(fence ?? '');
      return editorPanel(editor(C.reader.languages[language.id] ?? language.id, language, textLines(decode(text), language), { hints })).toString();
    });
  return html`<article class="prose wb-ls-document">${raw(content)}</article>`;
}

/** @param {PageContext} ctx */
export function sourcePage(ctx) {
  const d = /** @type {any} */ (ctx.data);
  const p = d.project;
  const R = S;
  /** @type {DrawnFile} */
  const file = d.file;
  const language = sourceLanguage(file.path);
  const lesson = paths.learningLesson(p.id, R.id, R.lesson.id);
  // Back to the activity the file was opened from: a worked lab's tab, a lesson's tab or the course outline.
  const [backHref, backText] = d.lab ? [labHref(p.id, labById.get(d.lab.id), d.lab.tab), fill(C.reader.backTab, { tab: C.lesson.tabs[d.lab.tab] })]
    : d.from === 'course' ? [paths.learningCourse(p.id, R.id), C.reader.backCourse]
    : d.from === 'explore' ? [lesson, C.reader.backLesson]
      : [paths.withQuery(lesson, { tab: d.from }), fill(C.reader.backTab, { tab: C.lesson.tabs[d.from] })];
  const hints = pageHints();
  const drawn = file.text === undefined ? unavailable(file)
    : language.kind === 'document' ? documentBody(d, /** @type {any} */ (file), hints)
      : html`<section class="wb-ls-panel wb-ls-code wb-ls-file" aria-label="${C.reader.code}">
        <div class="wb-ls-code-head">${icon('file', 'wb-i-sm')}<b>${file.name}</b><span class="wb-grow"></span><span class="wb-ls-meta">${C.reader.languages[language.id] ?? language.id}</span></div>
        <div class="wb-ls-code-body">${editor(file.name, language, fileLines(/** @type {any} */ (file)), { anchor: true, notes: file.path === R.lesson.file, hints })}</div>
      </section>`;
  // Analyze code: the file's published investigation, or its unavailable state, drawn here with the file still readable.
  const investigated = R.analyses.some((/** @type {any} */ a) => a.file === file.path);
  const body = html`
    <div class="wb-page-head"><div>${kicker('file', C.kickers.source)}<h1>${file.name}</h1><p class="wb-lede"><code>${file.path}</code></p></div></div>
    <nav class="wb-ls-reader-bar" aria-label="${C.reader.navigation}"><div class="wb-row"><a class="wb-btn wb-btn-ghost" href="${backHref}">${backText}</a><a class="wb-btn wb-btn-ghost" href="${investigated ? paths.learningAnalysis(p.id, R.id, file.name) : '#wb-ls-analysis-unavailable'}">${C.reader.analyze}</a></div><code class="wb-ls-meta" aria-label="${C.reader.revision}">${R.source.revision.slice(0, 12)}</code></nav>
    ${investigated ? '' : html`<section id="wb-ls-analysis-unavailable" tabindex="-1" class="wb-ls-panel wb-ls-analysis-unavailable" aria-labelledby="wb-ls-analysis-unavailable-h"><h2 id="wb-ls-analysis-unavailable-h">${C.reader.unavailable}</h2><p>${C.reader.unavailableText}</p></section>`}
    <div class="wb-ls-provenance">${reasoning(C.reader.provenance, pairs([[C.reader.repository, html`<code>${R.source.repository}</code>`], [C.reader.commit, html`<code>${R.source.revision}</code>`], [C.reader.digest, html`<code>${file.digest.replace(/^sha256:/, '')}</code>`]]))}</div>
    ${drawn}`;
  return frame(ctx, { screen: 'source', entry: 'course', inside: true, glyph: 'file', title: file.name, body, hints });
}

/* ------------------------------------------------------------------ Analyze code */

/** An investigation's views, in order: each a section of the page and a link in its nav. */
const LENSES = /** @type {const} */ ([['explain', 'explanation'], ['smells', 'finding'], ['solid', 'layers'], ['quality', 'checklist'], ['refactor', 'comparison']]);

/**
 * Analyze code (designs/learning-studio v0.8): a file's published investigation, opened from the reader. Five views,
 * each a section the nav links to (no script): Explain traces what the code does and what it has to guarantee, Code
 * smells starts an investigation (a candidate concern is never a verified defect), SOLID says where each principle
 * applies at this scope, Quality says what the tests' source exercises and what still needs evidence, and Refactor
 * compares the code as written with two proposals on seven dimensions before the learner drafts a decision that stays
 * on the page. The code behind every claim is under Reveal code; a reader link from it returns to where the course
 * cites that file.
 * @param {PageContext} ctx
 */
export function analysisPage(ctx) {
  const d = /** @type {any} */ (ctx.data);
  const p = d.project;
  const R = S;
  const A = R.analyses.find((/** @type {any} */ a) => a.file === d.file.path);
  const W = C.analysis;
  const hints = pageHints();
  // The investigation reads the lesson's file: the Reveal flow beside each claim's code opens the diagram of the system that code acts
  // on, at the path the claim's code takes.
  const flows = revealFlows(R.lesson.reveals, 'reveal:analysis');
  /** @param {string[]} ids @param {string} context @param {{flow: string, focus: string[]}} pairing */
  const code = (ids, context, pairing) => reveal(d, ids, context, { hints, code: { ...R.lesson.code, ...A.code }, flow: flows.flow(pairing, context) });
  /** @param {unknown} title @param {unknown} body @param {unknown} [status] */
  const panel = (title, body, status) => html`<article class="wb-ls-panel wb-ls-stack">${status ? html`<p class="wb-ls-meta">${status}</p>` : ''}<h3>${title}</h3>${body}</article>`;
  /** A claim, what it says and the code behind it. @param {{title: string, text: string, code: string[], reveal: any}} x @param {unknown} [status] */
  const claim = (x, status) => panel(x.title, html`<p>${x.text}</p>${code(x.code, x.title, x.reveal)}`, status);
  /** @param {string} lens @param {unknown} heading @param {unknown} body */
  const view = (lens, heading, body) => html`<section id="wb-ls-${lens}" tabindex="-1" class="wb-ls-analysis-section" aria-labelledby="wb-ls-${lens}-h"><div class="wb-section-h"><h2 id="wb-ls-${lens}-h">${heading}</h2></div>${body}</section>`;
  const source = paths.learningSource(p.id, R.id, d.file.name);
  const body = html`
    <div class="wb-page-head"><div>${kicker('inspect', C.kickers.analysis)}<h1>${fill(W.title, { file: d.file.name, symbol: A.symbol })}</h1><p class="wb-lede">${A.objective}</p></div></div>
    <nav class="wb-ls-reader-bar" aria-label="${W.navigation}"><a class="wb-btn wb-btn-ghost" href="${source}#L${A.line}">${W.back}</a><span class="wb-ls-meta">${C.reveal.pinned} · <code>${R.source.revision.slice(0, 12)}</code></span></nav>
    <nav class="wbm-tabs wb-ls-tabs wb-ls-analysis-nav" aria-label="${W.lenses}">${LENSES.map(([lens, glyph]) => html`<a class="wbm-tab" href="#wb-ls-${lens}">${icon(glyph, 'wb-i-sm')}<span>${W.lens[lens]}</span></a>`)}</nav>
    ${view('explain', A.question, html`
      <div class="wb-note wb-note-quiet">${icon('contract', 'wb-i-sm')}<p><strong>${W.guarantee}</strong><br>${A.invariant}</p></div>
      <ol class="wb-ls-analysis-trace wb-ls-stack" aria-label="${A.flowLabel}">${A.flow.map((/** @type {any} */ x) => html`<li>${claim(x)}</li>`)}</ol>`)}
    ${view('smells', W.headings.smells, html`<div class="wb-ls-stack">
      ${A.findings.map((/** @type {any} */ x) => panel(x.title, html`<p>${x.text}</p>${code(x.code, x.title, x.reveal)}${x.kind === 'concern' ? textLink('#wb-ls-refactor', W.compare) : ''}`, W.kinds[x.kind]))}
      <p class="wb-muted">${A.unverified}</p>
    </div>`)}
    ${view('solid', W.headings.solid, html`<div class="wb-ls-stack">${A.solid.map((/** @type {any} */ x) => panel(fill(W.principle, { letter: x.letter, label: x.label }),
      html`<p><strong>${x.question}</strong></p><p>${x.judgment}</p>${code(x.code, x.label, x.reveal)}`, W.status[x.status]))}</div>`)}
    ${view('quality', W.headings.quality, html`<div class="wb-ls-stack">${A.proof.map((/** @type {any} */ x) => claim(x, W.proof[x.kind]))}</div>`)}
    ${view('refactor', W.headings.refactor, html`
      <div class="wb-ls-analysis-options">${A.alternatives.map((/** @type {any} */ x) => panel(x.title, html`<p>${x.summary}</p>${code(x.code, x.title, x.reveal)}`, W.nature[x.nature]))}</div>
      <div class="wb-out-md table-scroll wb-ls-analysis-matrix" tabindex="0" role="region" aria-label="${W.matrix}">
        <table class="md-table">
          <thead><tr><th scope="col">${W.dimension}</th>${A.alternatives.map((/** @type {any} */ x) => html`<th scope="col">${x.title}</th>`)}</tr></thead>
          <tbody>${A.dimensions.map((/** @type {any} */ x) => html`<tr><th scope="row">${x.name}</th>${x.values.map((/** @type {string} */ v) => html`<td>${v}</td>`)}</tr>`)}</tbody>
        </table>
      </div>
      <p class="wb-ls-analysis-evidence">${textLink('#wb-ls-quality', W.tests)}</p>
      <div class="wb-ls-panel wb-ls-stack wb-ls-analysis-decision">
        <fieldset class="wb-ls-fieldset">
          <legend>${W.decision}</legend>
          ${A.alternatives.map((/** @type {any} */ x) => html`<label class="wb-ls-option"><input type="radio" name="refactor-choice" value="${x.id}"><span>${x.title}<small>${x.decision}</small></span></label>`)}
        </fieldset>
        <label class="wb-ls-field-label" for="wb-ls-decision">${W.draft}</label>
        <textarea id="wb-ls-decision" rows="4" placeholder="${W.placeholder}"></textarea>
        <p class="wb-field-hint">${W.kept}</p>
      </div>`)}
    ${flows.template()}`;
  return frame(ctx, { screen: 'analysis', entry: 'course', inside: true, glyph: 'file', title: C.kickers.analysis, body, hints });
}

/* ------------------------------------------------------------------ the lesson */

/** The lesson's tabs, in order: one each, Explore on the lesson's own path. */
const TABS = /** @type {const} */ ([['explore', 'inspect'], ['predict', 'hypothesis'], ['compare', 'comparison'], ['explain', 'explanation'], ['check', 'question']]);

/** @param {PageContext} ctx */
export function lessonPage(ctx) {
  const d = /** @type {any} */ (ctx.data);
  const p = d.project;
  const R = S;
  const L = R.lesson;
  const base = paths.learningLesson(p.id, R.id, L.id);
  /** @param {string} tab */
  const tabHref = (tab) => (tab === 'explore' ? base : paths.withQuery(base, { tab }));
  /** @param {string} tab */
  const tabName = (tab) => C.lesson.tabs[tab];
  const at = TABS.findIndex(([t]) => t === d.tab);
  /** The tab before or after the open one, as a button. @param {number} step */
  const near = (step) => {
    const t = TABS[at + step];
    return t ? button(tabHref(t[0]), fill(step < 0 ? C.lesson.back : C.lesson.next, { tab: tabName(t[0]) }), step > 0) : null;
  };
  /** A file in the reader, opened from this tab. @param {string} path @param {number} [line] */
  const reader = (path, line) => `${paths.withQuery(paths.learningSource(p.id, R.id, nameOf(path)), { from: d.tab })}${line ? `#L${line}` : ''}`;
  const hints = pageHints();
  // Beside every Reveal code on a tab, a Reveal flow of its own: the path that code takes through the system the lesson's code acts on.
  const flows = revealFlows(L.reveals, `reveal:lesson:${L.id}:${d.tab}`);
  /** @param {string[]} ids @param {string} context @param {{flow: string, focus: string[]}} pairing */
  const code = (ids, context, pairing) => reveal(d, ids, context, { hints, code: L.code, from: d.tab, flow: flows.flow(pairing, context) });
  // The OV3 network's section tabs: a nav of links, the open one current, each a Tab stop with or without a script.
  const tabs = html`<nav class="wbm-tabs wb-ls-tabs" aria-label="${C.lesson.tabsLabel}" data-wb-ls-tabs>${TABS.map(([t, glyph]) => html`<a class="wbm-tab" href="${tabHref(t)}"${t === d.tab ? raw(' aria-current="page"') : ''}>${icon(glyph, 'wb-i-sm')}<span>${tabName(t)}</span></a>`)}</nav>`;
  const header = html`${head('learning', fill(C.kickers.lesson, { course: R.title, lesson: L.id }), L.title, L.lede)}${tabs}`;
  /** @type {Record<string, () => unknown>} */
  const bodies = {
    explore: () => {
      /** @type {DrawnFile} */
      const file = d.sources[L.file];
      const language = sourceLanguage(L.file);
      const lines = file.text === undefined ? null : fileLines(/** @type {any} */ (file));
      const gap = html`<span class="wb-ls-gap"><span aria-hidden="true">…</span><span class="visually-hidden">${C.lesson.explore.gap}</span></span>`;
      return html`${section(C.lesson.explore.pullRequest, scenario(L.case), C.lesson.explore.pullRequestNote)}
      ${d.figure ? flowReveal(d.figure, `lesson:${L.id}`, L.title) : ''}
      <section id="wb-ls-explore" aria-labelledby="wb-ls-explore-h">
        <div class="wb-section-h"><h2 id="wb-ls-explore-h">${C.lesson.explore.heading}</h2>${textLink(reader(L.file, L.sections[0].ranges[0].first), C.lesson.explore.full)}</div>
        <div class="wb-ls-source">
          <div class="wb-ls-panel wb-ls-code">
            <div class="wb-ls-code-head">${icon('file', 'wb-i-sm')}<b>${file.name}</b><code>${R.source.revision.slice(0, 7)}</code></div>
            <div class="wb-ls-code-body">${lines ? L.sections.map((/** @type {any} */ s) => html`<section>
              <h3>${s.title}</h3>
              ${codeBlock((block) => s.ranges.map((/** @type {any} */ r, /** @type {number} */ i) => html`${i > 0 && s.ranges[i - 1].last + 1 < r.first ? gap : ''}${lines.slice(r.first - 1, r.last).map((tokens, k) => sourceLine(r.first + k, tokens, language, { withTerms: true, notes: true, hints, block }))}`), fill(C.lesson.explore.excerpt, { section: s.title }), language)}
            </section>`) : unavailable(file)}</div>
            <p class="wb-ls-caption">${C.lesson.explore.caption}</p>
          </div>
          <aside class="wb-ls-panel wb-ls-inspector" aria-label="${C.lesson.explore.inspector}" data-wb-ls-inspector>
            <div class="wb-ls-inspector-head"><h3>${icon('panel-right', 'wb-i-sm')}${C.lesson.explore.inspector}</h3><a class="wb-icon-btn wb-sm" href="#wb-ls-explore" aria-label="${C.lesson.explore.clear}" title="${C.lesson.explore.clear}" data-wb-ls-clear>${icon('x', 'wb-i-xs')}</a></div>
            <p class="wb-ls-empty wb-muted">${C.lesson.explore.empty}</p>
            ${L.terms.map((/** @type {any} */ t) => html`<article class="wb-ls-card" id="wb-ls-term-${t.id}" tabindex="-1"><p class="wb-ls-meta">${t.kind}</p><h4><code>${t.label}</code></h4><p>${t.meaning}</p></article>`)}
            ${reasoning(C.lesson.explore.browse, html`<ul class="wb-ls-sources">${L.terms.map((/** @type {any} */ t) => html`<li><a href="#wb-ls-term-${t.id}" data-wb-ls-term="${t.id}">${t.label}</a></li>`)}</ul>`)}
          </aside>
        </div>
      </section>
      ${section(C.lesson.explore.references, html`<ul class="wb-ls-sources">${L.references.map((/** @type {any} */ x) => html`<li>${outLink(x.url, x.title)}</li>`)}</ul>`)}`;
    },
    predict: () => html`${section(C.lesson.predict.setup, scenario(L.case))}
      ${section(C.lesson.predict.heading, exercise({ id: 'wb-ls-predict', action: base, fields: { tab: 'predict' }, exercise: L.predict, chosen: d.answered?.choice, code }), C.lesson.feedbackOnly)}`,
    compare: () => html`${section(C.lesson.compare.invariant, scenario([L.compare.invariant]))}
      ${section(C.lesson.compare.heading, html`
      <div class="wb-ls-two wb-ls-key">
        <p><span class="wb-ls-meta">${C.lesson.compare.written}</span> <span>${codeText(L.compare.written)}</span></p>
        <p><span class="wb-ls-meta">${C.lesson.compare.hypothetical}</span> <span>${codeText(L.compare.hypothetical)}</span></p>
      </div>
      <ol class="wb-ls-steps">${L.compare.steps.map((/** @type {any} */ s, /** @type {number} */ i) => {
        const n = i + 1;
        const diverges = n === L.compare.divergesAt;
        return html`<li class="${cx('wb-ls-step', diverges && 'wb-ls-step-diverges')}" id="wb-ls-step-${String(n)}">
          <div class="wb-ls-step-h"><span class="wb-ls-step-n" aria-hidden="true">${String(n)}</span><h3><span class="visually-hidden">${fill(C.lesson.compare.step, { n: String(n) })}</span>${s.title}</h3>${diverges ? html`<span class="wb-pill wb-pill-warn">${C.lesson.compare.diverges}</span>` : ''}</div>
          <div class="wb-ls-two">
            <div class="wb-ls-track"><p class="wb-ls-meta">${C.lesson.compare.written}</p><p>${codeText(s.written)}</p>${code(s.code.written, fill(C.lesson.compare.writtenLane, { step: s.title }), s.flows.written)}</div>
            <div class="wb-ls-track"><p class="wb-ls-meta">${C.lesson.compare.hypothetical}</p><p>${codeText(s.hypothetical)}</p>${code(s.code.hypothetical, fill(C.lesson.compare.hypotheticalLane, { step: s.title }), s.flows.hypothetical)}</div>
          </div>
          <p class="wb-ls-why">${codeText(s.why)}</p>
        </li>`;
      })}</ol>`, C.lesson.compare.note)}
      ${section(C.lesson.compare.profiles, html`<div class="wb-ls-panel">${titled(L.compare.profiles.items)}${code(L.compare.profiles.code, C.lesson.compare.profilesCode, L.compare.profiles.flow)}</div>`, fill(C.lesson.compare.profilesNote, { n: String(L.compare.profiles.items.length) }))}
      ${section(C.lesson.compare.schedules, html`<div class="wb-ls-stack">${L.compare.schedules.map((/** @type {any} */ s, /** @type {number} */ i) => disclosure(s.title, html`${pairs([[C.lesson.compare.outcome, s.outcome], [C.lesson.compare.capture, s.evidence]])}${code(s.code, s.title, s.flow)}`, { group: 'failure-window', open: i === 0 }))}</div>`)}`,
    explain: () => section(C.lesson.explain.heading, html`<div class="wb-ls-panel wb-ls-stack">
      <label class="wb-ls-question" for="wb-ls-recall">${L.explain.question}</label>
      <textarea id="wb-ls-recall" rows="5" placeholder="${C.lesson.explain.placeholder}"></textarea>
      <p class="wb-field-hint">${C.lesson.explain.notKept}</p>
      ${disclosure(C.lesson.explain.criteria, html`<p>${L.explain.criteria}</p>${code(L.explain.code, C.lesson.explain.criteriaCode, L.explain.flow)}`)}
    </div>`),
    check: () => html`${section(C.lesson.check.heading, exercise({ id: 'wb-ls-check', action: base, fields: { tab: 'check' }, exercise: L.check, chosen: d.answered?.choice, code }), C.lesson.check.note)}
      ${section(C.lesson.check.limits, html`<div class="wb-ls-panel wb-ls-stack">
        <ul class="wb-ls-bullets">${L.check.limits.items.map((/** @type {string} */ x) => html`<li>${x}</li>`)}</ul>
        <div class="wb-ls-sources">${L.check.limits.tests.map((/** @type {any} */ t) => textLink(reader(t.path, t.line), t.label))}</div>
        ${code(L.check.limits.code, C.lesson.check.limitsCode, L.check.limits.flow)}
      </div>`)}
      ${section(C.lesson.check.choices, html`<div class="wb-ls-panel">${titled(L.check.choices)}</div>`)}
      ${section(C.lesson.check.evidence, html`<div class="wb-ls-panel wb-ls-stack"><p>${L.check.plan.text}</p>
        <label class="wb-ls-field-label" for="wb-ls-plan">${C.lesson.check.plan}</label><textarea id="wb-ls-plan" rows="4" placeholder="${C.lesson.check.placeholder}"></textarea>
        <p class="wb-field-hint">${C.lesson.check.notKept}</p>
        ${code(L.check.plan.code, C.lesson.check.planCode, L.check.plan.flow)}
      </div>`)}`,
  };
  const forward = d.tab === 'check' ? button(paths.learningCases(p.id), C.lesson.check.practice, true) : near(1);
  const back = d.tab === 'explore' ? button(paths.learningCourse(p.id, R.id), C.lesson.outline) : near(-1);
  const body = html`${header}${bodies[d.tab]()}${onward(back, forward)}${flows.template()}`;
  return frame(ctx, { screen: 'lesson', entry: 'course', inside: true, glyph: 'inspect', title: L.title, body, hints });
}

/* ------------------------------------------------------------------ the incident clinic */

/** @param {PageContext} ctx */
export function casesPage(ctx) {
  const d = /** @type {any} */ (ctx.data);
  const p = d.project;
  const I = K.clinic;
  const action = paths.learningCases(p.id);
  const body = html`
    ${head('advisory', C.kickers.practice, I.title, I.lede)}
    ${section(C.clinic.cases, html`<div class="wb-ls-stack">${I.cases.map((/** @type {any} */ c, /** @type {number} */ i) => disclosure(c.title, html`<div class="wb-ls-two">
        <div class="wb-ls-panel wb-ls-stack">
          <h4>${C.clinic.brief}</h4>${pairs([[C.clinic.reported, c.fact], [C.clinic.uncertainty, c.uncertainty], [C.clinic.promise, c.promise]])}
          <p class="wb-ls-meta">${C.clinic.sources}</p><ul class="wb-ls-sources">${c.sources.map((/** @type {any} */ s) => html`<li>${outLink(s.url, s.label)}</li>`)}</ul>
        </div>
        <div class="wb-ls-panel wb-ls-stack">
          <h4>${C.clinic.question}</h4><p>${c.prompt}</p><p class="wb-ls-meta">${C.clinic.bring}</p><ul class="wb-ls-bullets">${c.evidence.map((/** @type {string} */ e) => html`<li>${e}</li>`)}</ul>
        </div>
      </div>
      <div class="wb-ls-primary">${scenario(c.practice)}</div>
      <div class="wb-ls-primary">${exercise({ id: `wb-ls-case-${c.id}`, action, fields: { case: c.id }, exercise: c.exercise, chosen: d.answered?.case === c.id ? d.answered.choice : undefined })}</div>`,
      { group: 'case', open: d.answered ? d.answered.case === c.id : i === 0, meta: c.date, heading: true }))}</div>`, C.lesson.feedbackOnly)}
    ${onward(button(paths.learning(p.id), C.clinic.back), button(paths.learningLab(p.id, K.lab.id), C.clinic.next, true))}`;
  return frame(ctx, { screen: 'cases', entry: 'cases', glyph: 'advisory', title: I.title, body });
}

/* ------------------------------------------------------------------ the modernization lab */

/** @param {PageContext} ctx */
export function labPage(ctx) {
  const d = /** @type {any} */ (ctx.data);
  const p = d.project;
  const B = K.lab;
  const body = html`
    ${head('release', C.kickers.practice, B.title, B.lede)}
    <div class="wb-ls-primary"><p class="wb-note wb-note-quiet">${icon('info', 'wb-i-sm')}<span>${B.note}</span></p></div>
    ${d.figure ? flowReveal(d.figure, `lab:${B.id}`, B.title) : ''}
    ${section(C.lab.promise, html`<div class="wb-ls-two">
      <div class="wb-ls-panel"><h3>${B.promise.title}</h3><p>${B.promise.text}</p></div>
      <div class="wb-ls-panel"><h3>${B.boundary.title}</h3><p>${B.boundary.text}</p></div>
    </div>`)}
    ${section(C.lab.options, html`<div class="wb-ls-stack">${B.options.map((/** @type {any} */ o) => disclosure(o.title, pairs([[C.lab.benefit, o.benefit], [C.lab.risk, o.risk], [C.lab.evidence, o.evidence], [C.lab.hold, o.hold]]), { group: 'option' }))}</div>`)}
    ${section(C.lab.gates, html`<div class="wb-ls-stack">${B.gates.map((/** @type {any} */ g, /** @type {number} */ i) => disclosure(g.title, html`<p>${g.text}</p>`, { group: 'gate', meta: fill(C.lab.gate, { n: String(i + 1) }), open: i === 0 }))}</div>`)}
    ${section(C.lab.parity, html`<div class="wb-ls-panel">${titled(B.parity)}</div>`)}
    ${onward(button(paths.learningCases(p.id), C.lab.back), button(paths.learningReview(p.id, K.review.id), C.lab.next, true))}`;
  return frame(ctx, { screen: 'lab', entry: 'lab', glyph: 'release', title: B.title, body });
}

/* ------------------------------------------------------------------ the capstone review */

/** @param {PageContext} ctx */
export function reviewPage(ctx) {
  const d = /** @type {any} */ (ctx.data);
  const p = d.project;
  const V = K.review;
  const action = paths.learningReview(p.id, V.id);
  const marked = new Set(d.covered);
  const missing = V.dimensions.filter((/** @type {any} */ x) => !marked.has(x.id)).map((/** @type {any} */ x) => x.id);
  const count = !marked.size ? '' : missing.length
    ? fill(C.review.marked, { marked: String(marked.size), total: String(V.dimensions.length), missing: missing.join(', ') })
    : fill(C.review.allMarked, { total: String(V.dimensions.length) });
  const body = html`
    ${head('checklist', C.kickers.practice, V.title, V.lede)}
    <div class="wb-ls-primary">${disclosure(C.review.assignment, html`<p>${V.assignment}</p><ol class="wb-ls-assignment">${V.artifacts.map((/** @type {any} */ a) => html`<li><b>${a.title}</b><p>${a.description}</p></li>`)}</ol>`, { meta: fill(C.review.artifacts, { n: String(V.artifacts.length) }) })}</div>
    ${section(C.review.challenge, scenario([V.challenge]))}
    <form class="wb-ls-primary wb-ls-stack wb-ls-coverage" method="get" action="${action}#wb-ls-coverage" id="wb-ls-coverage" aria-labelledby="wb-ls-coverage-h">
      <div class="wb-ls-panel wb-ls-review-head">
        <div><h2 id="wb-ls-coverage-h">${C.review.material}</h2><p class="wb-muted">${C.review.materialText}</p></div>
        <p class="wb-note wb-note-quiet" role="status">${icon('info', 'wb-i-sm')}<span>${C.review.coverageOnly}${count ? html` ${count}` : ''}</span></p>
      </div>
      ${V.dimensions.map((/** @type {any} */ x) => html`<label class="wb-ls-option wb-ls-review-item"><input type="checkbox" name="covered" value="${x.id}"${marked.has(x.id) ? raw(' checked') : ''}><span><b>${x.name}</b><span>${x.required}</span></span><code>${x.id}</code></label>`)}
      <div class="wb-row"><button class="wb-btn wb-btn-primary" type="submit">${C.review.check}</button><a class="wb-btn wb-btn-quiet" href="${action}#wb-ls-coverage">${C.review.clear}</a></div>
    </form>
    ${section(C.review.independent, html`<div class="wb-ls-panel"><p>${V.independent}</p></div>`)}
    ${onward(button(paths.learningLab(p.id, K.lab.id), C.review.back), button(paths.learningPath(p.id, K.path.id), C.review.next, true))}`;
  return frame(ctx, { screen: 'review', entry: 'review', glyph: 'checklist', title: V.title, body });
}

/* ------------------------------------------------------------------ a published reference, in the studio's own reader */

/** The reference reader's words. @type {any} */
const W = C.reference;

/** A reference's short name for the breadcrumb: an RFC by its number, a long title cut at its first clause. @param {string} id */
function referenceCrumb(id) {
  const label = referenceLabel(id);
  const rfc = /^RFC \d+/.exec(label);
  return rfc ? rfc[0] : label.length <= 28 ? label : label.split(/ incorporating|: | — /)[0].slice(0, 40);
}

/**
 * A published reference in the studio's own reader (designs/sidefx-learning-studio-enterprise-v04): who publishes it, its
 * kind, the address as an outbound link (provenance, never how the Studio shows it), the day it was checked, what it can
 * and cannot support, the exact excerpt the content keeps with its section and date or a statement that none is kept, and
 * every module that uses it. Back returns to the course it was opened from, else to the catalog.
 * @param {PageContext} ctx
 */
export function referencePage(ctx) {
  const d = /** @type {any} */ (ctx.data);
  const p = d.project;
  const r = /** @type {any} */ (learningReferences.references.get(d.reference));
  const url = new URL(r.address);
  const tag = html`<span class="wb-tag wb-tag-orchid wb-ls-evidence-tag" data-evidence="framework-standard" title="${W.evidence.proves}">${icon('basis', 'wb-i-xs')}${W.evidence.label}</span>`;
  const x = r.excerpt;
  // A numbered section says its number; a named one (a documentation page's heading) is said once.
  const quote = x ? excerptQuote(x) : '';
  const citedBy = K.courses.flatMap((/** @type {any} */ c) => (c.maturity === 'briefs' ? c.modules.filter((/** @type {any} */ m) => m.references.includes(r.id)).map((/** @type {any} */ m) => ({ c, m })) : []));
  const from = d.from ? courseById.get(d.from) : undefined;
  const citedByLabs = learningLabs.filter((/** @type {any} */ l) => labReferenceRefs(l).includes(r.id));
  // A module taught to the authoring standard cites it where a scenario's mechanics or its laboratory rest on it.
  const citedByModules = learningModules.filter((/** @type {any} */ m) => moduleReferences(m).includes(r.id));
  // Back to the worked lab's tab it was opened from, else the course, else the catalog.
  const back = d.lab ? button(labHref(p.id, labById.get(d.lab.id), d.lab.tab), W.backLab)
    : from ? button(paths.learningCourse(p.id, from.id), W.backCourse) : button(paths.learning(p.id), W.backCatalog);
  const body = html`
    ${head('basis', C.kickers.reference, referenceLabel(r.id), r.summary)}
    <div class="wb-ls-status">${tag}<span class="wb-muted">${W.forms[r.form]} · ${r.publisher}</span></div>
    <div class="wb-ls-intro">
      <section class="wb-ls-panel" aria-labelledby="wb-ls-prov-h"><h2 id="wb-ls-prov-h" class="wb-ls-panel-h">${W.provenance}</h2>${pairs([
        [W.publisher, r.publisher],
        [W.form, W.forms[r.form]],
        [W.address, outLink(r.address, url.host + url.pathname)],
        [W.checked, fill(W.checkedText, { date: learningReferences.checked })],
      ])}</section>
      <section class="wb-ls-panel" aria-labelledby="wb-ls-limits-h"><h2 id="wb-ls-limits-h" class="wb-ls-panel-h">${W.limits}</h2>${pairs([[W.supports, codeText(r.supports)], [W.cannot, codeText(r.cannot)]])}</section>
    </div>
    ${section(W.excerpt, x
    ? html`<figure class="wb-ls-evidence" data-evidence="framework-standard"><figcaption class="wb-ls-evidence-meta">${tag}<b>${x.heading}</b>${outLink(x.url, /^\d/.test(x.section) ? fill(W.openSection, { section: x.section }) : W.openPublisher)}</figcaption>${quote}</figure>`
    : html`<p class="wb-ls-none" data-empty="excerpt">${icon('info', 'wb-i-sm')}<span>${W.noExcerpt}</span></p>`)}
    ${section(W.citedBy, html`<div class="wb-ls-panel"><ul class="wb-ls-sources">${citedBy.map(({ c, m }) => html`<li><a href="${paths.learningCourse(p.id, c.id)}#module-${m.id}"><code>${m.id}</code> ${m.title}</a> <span class="wb-muted">${c.title}</span></li>`)}${citedByLabs.map((/** @type {any} */ l) => html`<li><a href="${labHref(p.id, l)}">${labName(l)}</a> <span class="wb-muted">${courseTitle(l.course)}</span></li>`)}${citedByModules.map((/** @type {any} */ m) => html`<li><a href="${moduleHref(p.id, m)}"><code>${m.module}</code> ${m.title}</a> <span class="wb-muted">${courseTitle(m.course)}</span></li>`)}</ul></div>`)}
    ${onward(back, outLink(r.address, W.openDocument))}`;
  return frame(ctx, { screen: 'reference', entry: 'catalog', inside: true, glyph: 'basis', title: referenceLabel(r.id), crumbTitle: referenceCrumb(r.id), body });
}

/* ------------------------------------------------------------------ the shared case study */

/** The evidence legend's words by kind (content/workbench-learning evidence). @type {Record<string, {label: string, icon: string, tone: string, proves: string}>} */
const EVIDENCE = C.evidence;
/** An evidence label: its glyph and its words, never its color alone; its title says what the kind can show. @param {string} kind */
const evidenceTag = (kind) => {
  const e = EVIDENCE[kind];
  return html`<span class="${cx('wb-tag', e.tone !== 'green' && `wb-tag-${e.tone}`, 'wb-ls-evidence-tag')}" data-evidence="${kind}" title="${e.proves}">${icon(e.icon, 'wb-i-xs')}${e.label}</span>`;
};
/** Every lesson brief of a briefs course, with the course it belongs to. @type {Map<string, {title: string, course: string}>} */
const briefCourse = new Map(K.courses.flatMap((/** @type {any} */ c) => (c.maturity === 'briefs' ? briefsOf(c).map((/** @type {any} */ b) => [b.id, { title: b.title, course: c.id }]) : [])));
/** Every module of a briefs course, with the course it belongs to. @type {Map<string, {title: string, course: string}>} */
const moduleCourse = new Map(K.courses.flatMap((/** @type {any} */ c) => (c.maturity === 'briefs' ? c.modules.map((/** @type {any} */ m) => [m.id, { title: m.title, course: c.id }]) : [])));

/**
 * The shared case study (designs/sidefx-learning-studio-enterprise-v04): the synthetic retail settlement case every
 * briefs course uses, drawn as declared. Who depends on it, with the people diagram in a closed Reveal flow; the
 * invariants, each a disclosure with its rule, its question, its briefs (each linking its place in its course) and its
 * worked labs; one batch's path, its diagram open and the topology as the last part of its text version; the candidate
 * providers with the modules that teach them; the scenarios, each a disclosure, their diagram in a closed Reveal flow
 * and the feature file under Reveal code as a teaching example; and the legend of how the Studio labels evidence.
 * @param {PageContext} ctx
 */
export function caseStudyPage(ctx) {
  const d = /** @type {any} */ (ctx.data);
  const p = d.project;
  const W = C.case;
  const plain = /** @type {SourceLanguage} */ (languageById('plain'));
  const gherkin = /** @type {SourceLanguage} */ (languageById('gherkin'));
  const tag = evidenceTag('teaching-example');
  const reveal = html`<details class="wb-ls-rationale wb-ls-reveal"><summary>${icon('chev-right', 'wb-i-xs')}<span>${C.reveal.label}<span class="visually-hidden"> ${fill(C.reveal.for, { context: Q.feature.file })}</span></span></summary><div class="wb-ls-reveal-body">
        <figure class="wb-ls-evidence" data-evidence="teaching-example"><figcaption class="wb-ls-evidence-meta">${tag}<b>${Q.feature.file}</b><span class="wb-ls-meta">${C.reader.languages.gherkin}</span></figcaption>
        ${editorPanel(editor(Q.feature.file, gherkin, textLines(Q.feature.text, gherkin)))}</figure>
      </div></details>`;
  const body = html`
    ${head('ledger', C.kickers.caseStudy, Q.title, Q.lede)}
    <div class="wb-ls-primary">${html`<p class="wb-note wb-note-quiet">${icon('info', 'wb-i-sm')}<span>${codeText(Q.note)}</span></p>`}</div>
    ${section(W.people, html`<div class="wb-ls-panel">${pairs(Q.people.map((/** @type {any} */ x) => [x.role, codeText(x.need)]))}${flowReveal({ diagram: Q.diagrams.people }, 'case:people', W.people)}</div>`)}
    ${section(W.invariants, html`<div class="wb-ls-stack">${Q.invariants.map((/** @type {any} */ v, /** @type {number} */ i) => disclosure(v.title, pairs([
      [W.rule, codeText(v.rule)],
      [W.question, codeText(v.question)],
      [W.briefs, html`<span class="wb-ls-inline-links">${v.briefs.map((/** @type {string} */ b) => html`<a href="${paths.learningCourse(p.id, /** @type {any} */ (briefCourse.get(b)).course)}#brief-${b.replace('.', '-')}"><code>${b}</code> ${/** @type {any} */ (briefCourse.get(b)).title}</a>`)}</span>`],
      [W.labs, v.labs.length ? html`<span class="wb-ls-inline-links">${v.labs.map((/** @type {string} */ id) => html`<a href="${labHref(p.id, labById.get(id))}">${labName(/** @type {any} */ (labById.get(id)))}</a>`)}</span>` : html`<span class="wb-muted">${W.noLabs}</span>`],
    ]), { id: `invariant-${v.id}`, group: 'invariant', open: i === 0 }))}</div>`)}
    ${section(W.follow, diagramFigure({ diagram: Q.diagrams.follow }, 'case:follow', html`<p class="wb-ls-meta">${G.topology}</p>${editorPanel(editor(W.follow, plain, textLines(Q.follow.topology, plain)))}`), W.followNote, 'follow-one-batch')}
    ${section(W.providers, html`<div class="wb-ls-panel wb-ls-stack"><p class="wb-ls-instruction">${codeText(Q.question)}</p>${pairs(Q.providers.map((/** @type {any} */ x) => [x.name, html`${codeText(x.role)}<span class="wb-ls-chips">${x.modules.map((/** @type {string} */ m) => {
      const at = /** @type {any} */ (moduleCourse.get(m));
      return html`<a class="wb-tag wb-tag-muted wb-ls-chip" href="${paths.learningCourse(p.id, at.course)}#module-${m}" title="${at.title}">${m}<span class="visually-hidden"> ${at.title}</span></a>`;
    })}</span>`]))}</div>`, W.providersNote)}
    ${section(W.scenarios, html`<div class="wb-ls-panel wb-ls-stack"><p>${W.scenariosText}</p>
      <div class="wb-ls-stack">${Q.scenarios.map((/** @type {any} */ s, /** @type {number} */ i) => disclosure(s.title, html`<ul class="wb-ls-gherkin">${s.steps.map((/** @type {any} */ x) => html`<li><b>${x.keyword}</b> ${x.text}</li>`)}</ul><p class="wb-ls-meta"><code>@scenario:${s.tag}</code></p>`, { id: `scenario-${s.tag}`, group: 'scenario', open: i === 0 }))}</div>
      ${reveal}
      ${flowReveal({ diagram: Q.diagrams.scenarios }, 'case:scenarios', W.scenarios)}</div>`, W.scenariosNote)}
    ${section(W.evidence, html`<div class="wb-ls-panel"><dl class="wb-ls-pairs wb-ls-legend">${Object.keys(EVIDENCE).map((kind) => html`<div><dt>${evidenceTag(kind)}</dt><dd>${EVIDENCE[kind].proves}</dd></div>`)}</dl></div>`, W.evidenceNote)}
    ${onward(button(paths.learning(p.id), W.back), '')}`;
  return frame(ctx, { screen: 'case-study', entry: 'catalog', inside: true, glyph: 'ledger', title: Q.title, body });
}

/**
 * A Reveal flow's diagram in one of its layouts (designs/infographic-layer, approved by the owner 2026-11-22): its figure on a page of its
 * own, in the layout, trace, view and theme its address carries. A Reveal flow's Layout drop-down opens it with no script; with one,
 * public/js/infographic.js takes the figure from it and puts it in the Reveal flow's place. ctx.data: the diagram, and the figure's state
 * (contracts/query/workbench-learning v5).
 * @param {PageContext} ctx
 */
export function flowPage(ctx) {
  const d = /** @type {any} */ (ctx.data);
  const p = d.project;
  const diagram = /** @type {import('../../policy/learning-diagram.js').LearningDiagram} */ (learningDiagrams.get(d.diagram));
  const list = layoutsOf(d.diagram);
  const body = html`
    ${head('figure', IW.revealFlow, diagram.title, fill(IW.studioFlow, { n: list.length, layouts: list.map((x) => x.label).join(', ') }))}
    <div class="wb-ls-primary">${infographicFigure(paths.learningFlow(p.id, d.diagram), d.diagram, d.state)}</div>
    ${onward(button(paths.learning(p.id), C.course.backCatalog), '')}`;
  return frame(ctx, { screen: 'flow', entry: 'catalog', inside: true, glyph: 'figure', title: diagram.title, body, infographic: true });
}

/* ------------------------------------------------------------------ a worked lab */

/** The worked labs' words (content/workbench-learning worked), kept apart from the modernization lab's. @type {any} */
const X = C.worked;
/** The reference reader's words, for the references a lab shows in place. @type {any} */
const RW = C.reference;
/** A lab's evidence figure that is a run's result says so until a run is recorded: the kind's own declaration (content/workbench-learning evidence). @param {string} kind */
const isResult = (kind) => Boolean(/** @type {any} */ (EVIDENCE[kind]).result);
/** The tag a lab carries: the step of the maturity ladder it stands at. */
const labTag = () => html`<span class="wb-tag wb-tag-indigo wb-ls-maturity" data-maturity="lab-design" title="${X.maturity.labTitle}">${X.maturity.lab}</span>`;
/** What a result's kind says until a run is recorded. */
const noRunTag = () => html`<span class="wb-tag wb-tag-muted wb-ls-norun" data-evidence-state="not-run" title="${X.noRunHint}">${icon('clock', 'wb-i-xs')}${X.noRun}</span>`;
/** A link that opens a new browser tab and says so (a draft on the page stays where it is). @param {string} href @param {unknown} text */
const newTabLink = (href, text) => html`<a class="wb-ls-link" href="${href}" target="_blank" rel="noopener">${text}<span class="visually-hidden"> ${X.newTab}</span>${icon('external', 'wb-i-xs')}</a>`;
/** @param {string} glyph @param {unknown} text @param {string} [tone] */
const labNote = (glyph, text, tone = 'quiet') => html`<p class="wb-note wb-note-${tone}">${icon(glyph, 'wb-i-sm')}<span>${text}</span></p>`;
/** @param {string[]} items @param {boolean} [ordered] */
const bullets = (items, ordered = false) => (ordered
  ? html`<ol class="wb-ls-bullets wb-ls-ordered">${items.map((x) => html`<li>${codeText(x)}</li>`)}</ol>`
  : html`<ul class="wb-ls-bullets">${items.map((x) => html`<li>${codeText(x)}</li>`)}</ul>`);

/** A lab's address, on a tab, with its Predict mode when that is assessment. @param {string} project @param {any} lab @param {string} [tab] @param {string} [mode] */
function labHref(project, lab, tab = 'explore', mode = 'practice') {
  const base = paths.learningLesson(project, lab.course, lab.id);
  const query = { ...(tab === 'explore' ? {} : { tab }), ...(mode === 'assessment' ? { mode } : {}) };
  return Object.keys(query).length ? paths.withQuery(base, query) : base;
}
/** A lab's number and title as the palette and the cards say them. @param {any} lab */
const labName = (lab) => fill(C.nav.lab, { nn: lab.number, title: lab.title });
/** A course's own title. @param {string} id */
const courseTitle = (id) => courseById.get(id).title;

/**
 * A card for a lab: the lab's name and lede, its maturity, and (where a course lists it by reference) the course that owns it.
 * @param {string} project @param {string} color @param {any} lab @param {boolean} shared
 */
const labCard = (project, color, lab, shared) => card(labHref(project, lab), 'inspect', labName(lab), codeText(lab.lede), color,
  html`${labTag()}${shared ? html`<span class="wb-muted">${fill(C.course.sharedFrom, { course: courseTitle(lab.course) })}</span>` : ''}`);

/**
 * One of a published reference's excerpts, quoted with where it was read.
 * @param {any} x the reference's excerpt
 */
const excerptQuote = (x) => html`<blockquote class="wb-ls-quote" cite="${x.url}">${x.quote.map((/** @type {string} */ q) => html`<p>${q}</p>`)}<footer class="wb-ls-meta">${/^\d/.test(x.section)
  ? html`${fill(RW.excerptMeta, { section: x.section, date: x.retrieved })} · ${x.heading}`
  : html`${x.heading} · ${fill(RW.excerptMetaNamed, { date: x.retrieved })}`}</footer></blockquote>`;

/**
 * A worked lab (content/workbench-learning-lab), a lesson of its owning course in the five activities. Every figure carries
 * exactly one evidence label: repository code names its file, lines and revision and links those lines in Spring's reader,
 * where the lines are drawn from the retained file; an example or a proposal is labeled as one and links nowhere; a
 * standard is the published reference, opened in the studio's reader. A reader opened from a tab returns to that tab, and
 * in Explain and Compare (which hold a draft) a link out of a reveal opens a new browser tab and says so. A term the
 * lab declares is a link in its code (outside comments and strings) that opens its card in the inspector. Predict is a GET
 * form: the server draws only the chosen answer's feedback, and in assessment mode the reasoning, its code and the term cards
 * only after an answer. Nothing is kept, scored or sent.
 * @param {PageContext} ctx
 */
export function workedLabPage(ctx) {
  const d = /** @type {any} */ (ctx.data);
  const p = d.project;
  const lab = /** @type {any} */ (labById.get(d.lab));
  const course = courseById.get(lab.course);
  const tab = /** @type {string} */ (d.tab);
  const mode = /** @type {string} */ (d.mode);
  const terms = labTermPattern(lab.explore.terms.map((/** @type {any} */ t) => [t.label, t.id]));
  /** @param {string} t @param {string} [m] */
  const href = (t, m) => labHref(p.id, lab, t, m);
  const at = TABS.findIndex(([t]) => t === tab);
  /** The tab before or after the open one, as a button. @param {number} step */
  const near = (step) => {
    const t = TABS[at + step];
    return t ? button(href(t[0]), fill(step < 0 ? C.lesson.back : C.lesson.next, { tab: C.lesson.tabs[t[0]] }), step > 0) : null;
  };
  // Explain and Compare hold a draft: there, a link out of a reveal opens a new browser tab.
  const keep = tab === 'explain' || tab === 'compare';
  const from = `lab:${lab.id}:${tab}`;
  /** A language the lab's example names, as the reader draws it (a fence's name: Shell and text draw as plain text). @param {string} id */
  const exampleLanguage = (id) => fenceLanguage(id);
  /** A published reference in the studio's reader, returning to this tab. @param {string} id */
  const referenceHref = (id) => paths.withQuery(paths.learningReference(p.id, id), { from });

  /** A code figure: pinned lines with their file, revision and a link to them in the reader; or code the lab authors, labeled and linked nowhere. @param {string} id */
  const codeFigure = (id) => {
    const x = lab.code[id];
    if (x.kind === 'repository-source') {
      /** @type {DrawnFile} */
      const file = d.sources[x.path];
      const where = { file: file.name, first: String(x.first), last: String(x.last) };
      const source = `${paths.withQuery(paths.learningSource(p.id, S.id, file.name), { from })}#L${x.first}`;
      return html`<figure class="wb-ls-evidence wb-ls-figure" data-evidence="repository-source" data-code="${id}">
        <figcaption class="wb-ls-evidence-meta">${evidenceTag('repository-source')}${keep ? newTabLink(source, fill(X.linesFrom, where)) : textLink(source, fill(X.linesFrom, where))}<code class="wb-ls-meta" title="${X.fromSpring}">${x.revision.slice(0, 7)}</code></figcaption>
        <p class="wb-ls-figure-title"><b>${codeText(x.title)}</b></p>
        <p>${codeText(x.note)}</p>
        ${editorPanel(file.text === undefined ? unavailable(file) : editor(fill(X.excerptFrom, where), sourceLanguage(file.path), fileLines(/** @type {any} */ (file)).slice(x.first - 1, x.last), { first: x.first, terms }))}
      </figure>`;
    }
    const language = exampleLanguage(x.language);
    return html`<figure class="wb-ls-evidence wb-ls-figure" data-evidence="${x.kind}" data-code="${id}">
      <figcaption class="wb-ls-evidence-meta">${evidenceTag(x.kind)}<b>${codeText(x.title)}</b><span class="wb-ls-meta">${C.reader.languages[x.language]}</span></figcaption>
      <p>${codeText(x.note)}</p>
      ${editorPanel(editor(x.title, language, textLines(x.lines.join('\n'), language), { terms }))}
    </figure>`;
  };

  /** A published reference in place: its title linked to the reader, what it can and cannot support, and its excerpt when one is kept. @param {string} id @param {{section?: string, note?: string}} [o] */
  const referenceFigure = (id, o = {}) => {
    const r = /** @type {any} */ (learningReferences.references.get(id));
    const link = keep ? newTabLink(referenceHref(id), referenceLabel(id)) : textLink(referenceHref(id), referenceLabel(id));
    return html`<figure class="wb-ls-evidence wb-ls-figure" data-evidence="framework-standard" data-reference="${id}">
      <figcaption class="wb-ls-evidence-meta">${evidenceTag('framework-standard')}<span class="wb-ls-meta">${RW.forms[r.form]}</span>${link}${o.section ? html`<span class="wb-ls-meta">${o.section}</span>` : ''}</figcaption>
      ${o.note ? html`<p>${codeText(o.note)}</p>` : ''}
      ${r.excerpt ? excerptQuote(r.excerpt) : ''}
      ${pairs([[RW.supports, codeText(r.supports)], [RW.cannot, codeText(r.cannot)]])}
    </figure>`;
  };

  /** Beside every Reveal code of a tab, a Reveal flow of its own: the path that code takes through the lab's diagram. */
  const flows = revealFlows(lab.diagram, `reveal:lab:${lab.id}:${tab}`);
  /**
   * Reveal code, a native disclosure beside the claim, closed, so code opens in place without a submit or losing a draft; with code,
   * the Reveal flow its pairing declares stands after it.
   * @param {{code?: string[], references?: string[], flow?: any}} o @param {string} context
   */
  const reveals = ({ code = [], references: refs = [], flow }, context) => {
    if (!code.length && !refs.length) return '';
    const label = code.length && refs.length ? X.revealBoth : code.length ? X.revealCode : X.revealStandard;
    return html`<details class="wb-ls-rationale wb-ls-reveal"><summary>${icon('chev-right', 'wb-i-xs')}<span>${label}<span class="visually-hidden"> ${fill(C.reveal.for, { context })}</span></span></summary><div class="wb-ls-reveal-body">${code.map(codeFigure)}${refs.map((r) => referenceFigure(r))}</div></details>${code.length ? flows.flow(flow, context) : ''}`;
  };

  /** What an answer's feedback rests on, by evidence kind. @param {any} a */
  const restsOn = (a) => {
    const kinds = [...new Set([...(a.code ?? []).map((/** @type {string} */ c) => lab.code[c].kind), ...((a.references ?? []).length ? ['framework-standard'] : [])])];
    return html`<p class="wb-ls-rests"><span class="wb-ls-meta">${X.rests}</span>${kinds.map((k) => evidenceTag(k))}</p>`;
  };

  /** The code-terms inspector: a card for each term (what it means, why it is here, where it stops, how to prove it). @param {boolean} dock */
  const inspector = (dock) => html`<aside class="${cx('wb-ls-panel wb-ls-inspector', dock && 'wb-ls-dock')}" aria-label="${C.lesson.explore.inspector}" data-wb-ls-inspector>
      <div class="wb-ls-inspector-head"><h3>${icon('panel-right', 'wb-i-sm')}${C.lesson.explore.inspector}</h3><a class="wb-icon-btn wb-sm" href="#wb-ls-explore" aria-label="${C.lesson.explore.clear}" title="${C.lesson.explore.clear}" data-wb-ls-clear>${icon('x', 'wb-i-xs')}</a></div>
      <p class="wb-ls-empty wb-muted">${dock ? X.inspectorDock : X.inspectorEmpty}</p>
      ${lab.explore.terms.map((/** @type {any} */ t) => html`<article class="wb-ls-card wb-ls-term-card" id="wb-ls-term-${t.id}" tabindex="-1"><p class="wb-ls-meta">${codeText(t.kind)}</p><h4><code>${t.label}</code></h4>${pairs([[X.termMeaning, codeText(t.meaning)], [X.termWhy, codeText(t.whyHere)], [X.termLimit, codeText(t.limit)], [X.termProof, codeText(t.proof)]])}</article>`)}
      ${reasoning(C.lesson.explore.browse, html`<ul class="wb-ls-sources">${lab.explore.terms.map((/** @type {any} */ t) => html`<li><a href="#wb-ls-term-${t.id}" data-wb-ls-term="${t.id}">${t.label}</a></li>`)}</ul>`)}
    </aside>`;

  /** The lab's diagram, open in Explore: its path figure, when it has one, is the note above it and the last part of its text version. */
  const diagram = () => {
    const sketch = lab.explore.path ? lab.code[lab.explore.path] : null;
    if (!sketch) return diagramFigure(d.figure, `lab:${lab.id}`);
    const language = exampleLanguage(sketch.language);
    return diagramFigure(d.figure, `lab:${lab.id}`, html`<p class="wb-ls-meta">${G.sketch}</p>${editorPanel(editor(sketch.title, language, textLines(sketch.lines.join('\n'), language), { terms }))}`, codeText(sketch.note));
  };

  const tabs = html`<nav class="wbm-tabs wb-ls-tabs" aria-label="${C.lesson.tabsLabel}" data-wb-ls-tabs>${TABS.map(([t, glyph]) => html`<a class="wbm-tab" href="${href(t)}"${t === tab ? raw(' aria-current="page"') : ''}>${icon(glyph, 'wb-i-sm')}<span>${C.lesson.tabs[t]}</span></a>`)}</nav>`;
  const header = html`${head('inspect', fill(C.kickers.lab, { course: course.title, nn: lab.number }), lab.title, codeText(lab.lede))}
    <div class="wb-ls-status">${labTag()}<span class="wb-muted">${codeText(lab.status)}</span></div>
    ${tabs}`;

  /** @type {Record<string, () => unknown>} */
  const bodies = {
    explore: () => html`
      ${section(X.situation, scenario(lab.story.map(codeText)))}
      <section id="wb-ls-explore" aria-labelledby="wb-ls-evidence-h">
        <div class="wb-section-h"><h2 id="wb-ls-evidence-h">${X.evidence}</h2><span class="wb-muted wb-hide-phone">${X.evidenceNote}</span></div>
        ${d.figure ? html`<div class="wb-ls-reveal-item wb-ls-diagram-item"><h3 class="wb-ls-reveal-h">${X.path}</h3>${diagram()}</div>` : ''}
        <div class="wb-ls-source">
          <div class="wb-ls-stack">
            <div class="wb-ls-panel wb-ls-stack wb-ls-lookfor"><h3>${X.lookFor}</h3>${lab.explore.intro.map((/** @type {string} */ x) => html`<p>${codeText(x)}</p>`)}</div>
            ${!d.figure && lab.explore.path ? html`<div class="wb-ls-reveal-item"><h3 class="wb-ls-reveal-h">${X.path}</h3>${codeFigure(lab.explore.path)}</div>` : ''}
            ${lab.explore.reveals.map((/** @type {any} */ r, /** @type {number} */ i) => html`<article class="wb-ls-reveal-item" id="wb-ls-evidence-${String(i + 1)}" aria-labelledby="wb-ls-evidence-${String(i + 1)}-h">
              <h3 class="wb-ls-reveal-h" id="wb-ls-evidence-${String(i + 1)}-h"><span class="wb-ls-step-n" aria-hidden="true">${String(i + 1)}</span><span class="visually-hidden">${fill(X.evidenceN, { n: String(i + 1) })} </span>${codeText(r.title)}</h3>
              ${r.kind === 'framework-standard'
                ? referenceFigure(r.reference, { section: r.section, note: r.note })
                : html`<p>${codeText(r.note)}</p>${(r.code ?? []).map(codeFigure)}`}
            </article>`)}
          </div>
          ${inspector(false)}
        </div>
      </section>
      ${section(X.basis, html`<ul class="wb-ls-sources">${lab.basis.map((/** @type {string} */ id) => html`<li>${textLink(referenceHref(id), referenceLabel(id))} <span class="wb-muted">${RW.forms[/** @type {any} */ (learningReferences.references.get(id)).form]} · ${/** @type {any} */ (learningReferences.references.get(id)).publisher}</span></li>`)}</ul>`)}
      ${section(X.related, html`<ul class="wb-ls-links">${lab.relatedBriefs.map((/** @type {string} */ b) => {
        const at2 = /** @type {any} */ (briefCourse.get(b));
        return html`<li><a href="${paths.learningCourse(p.id, at2.course)}#brief-${b.replace('.', '-')}"><code>${b}</code> ${at2.title}</a> <span class="wb-muted">${courseTitle(at2.course)}</span></li>`;
      })}</ul>`)}`,

    predict: () => {
      const x = lab.predict;
      const assessment = mode === 'assessment';
      const chosen = /** @type {number | undefined} */ (d.answered?.choice);
      const answered = chosen === undefined ? null : x.answers[chosen];
      const right = chosen === x.correct;
      const modes = html`<nav class="wb-ls-mode" aria-label="${X.mode}">${['practice', 'assessment'].map((m) => html`<a class="wb-ls-mode-opt" href="${href('predict', m)}"${m === mode ? raw(' aria-current="page"') : ''}>${X[m]}</a>`)}</nav>`;
      // Assessment keeps the code and the reasoning for after the answer, so the answer given is the learner's own.
      const waiting = assessment && !answered;
      const form = html`<form class="wb-ls-panel wb-ls-exercise" method="get" action="${paths.learningLesson(p.id, lab.course, lab.id)}#wb-ls-predict" id="wb-ls-predict">
        <input type="hidden" name="tab" value="predict">${assessment ? html`<input type="hidden" name="mode" value="assessment">` : ''}
        <fieldset class="wb-ls-fieldset"><legend>${codeText(x.prompt)}</legend>
          ${x.answers.map((/** @type {any} */ a, /** @type {number} */ i) => html`<label class="wb-ls-option"><input type="radio" name="answer" value="${String(i)}" required${i === chosen ? raw(' checked') : ''}><span>${codeText(a.text)}</span></label>`)}
        </fieldset>
        <div class="wb-row wb-ls-exercise-actions"><button class="wb-btn wb-btn-primary" type="submit">${C.lesson.checkAnswer}</button></div>
        ${answered ? html`<div class="wb-ls-feedback">
          <p class="${cx('wb-note', right ? 'wb-ls-note-ok' : 'wb-note-warn')}" role="status">${icon(right ? 'check-circle' : 'info', 'wb-i-sm')}<span><b class="wb-ls-verdict">${right ? X.verdictRight : X.verdictWrong}</b> ${codeText(answered.feedback)}</span></p>
          ${restsOn(answered)}
          ${reveals(answered, C.lesson.answerCode)}
        </div>` : ''}
        ${waiting ? html`<p class="wb-field-hint">${X.afterAnswer}</p>` : reasoning(C.lesson.reasoning, html`<p>${codeText(x.rationale)}</p>${reveals(x, C.lesson.reasoningCode)}`)}
      </form>`;
      return html`${section(X.given, scenario(x.given.map(codeText)))}
        <section id="wb-ls-predict-section" aria-labelledby="wb-ls-predict-h">
          <div class="wb-section-h"><h2 id="wb-ls-predict-h">${X.predict}</h2>${modes}</div>
          ${labNote(assessment ? 'lock' : 'info', assessment ? X.assessmentNote : X.practiceNote)}
          ${form}
          <p class="wb-field-hint">${C.lesson.feedbackOnly}</p>
        </section>
        ${waiting ? '' : inspector(true)}`;
    },

    compare: () => {
      const x = lab.compare;
      return html`${section(x.heading, scenario([codeText(x.question)]))}
        ${section(X.lanes, html`
          <div class="wb-ls-two wb-ls-key">${x.lanes.map((/** @type {any} */ l) => html`<p><span class="wb-ls-meta">${l.title}</span>${l.note ? html` <span>${codeText(l.note)}</span>` : ''}</p>`)}</div>
          <ol class="wb-ls-steps">${x.rows.map((/** @type {any} */ r, /** @type {number} */ i) => {
            const n = String(i + 1);
            return html`<li class="${cx('wb-ls-step', r.key && 'wb-ls-step-diverges')}" id="wb-ls-step-${n}">
              <div class="wb-ls-step-h"><a class="wb-ls-step-n wb-ls-step-link" href="#wb-ls-step-${n}" aria-label="${fill(C.lesson.compare.step, { n })}${r.title}">${n}</a><h3>${codeText(r.title)}</h3>${r.key ? html`<span class="wb-pill wb-pill-warn">${X.key}</span>` : ''}</div>
              <div class="wb-ls-two">${[0, 1].map((k) => html`<div class="wb-ls-track"><p class="wb-ls-meta">${x.lanes[k].title}</p><p>${codeText(r.cells[k])}</p>${reveals({ code: r.code?.[k] ?? [], flow: r.flows?.[k] }, `${r.title}, ${x.lanes[k].title}`)}</div>`)}</div>
              ${r.why ? html`<p class="wb-ls-why">${codeText(r.why)}</p>` : ''}
            </li>`;
          })}</ol>
          ${labNote('alert', codeText(x.takeaway), 'warn')}`)}
        ${x.drills ? section(X.drills, html`<p class="wb-ls-instruction"><b>${codeText(x.drills.heading)}.</b> ${codeText(x.drills.instruction)}</p>
          <div class="wb-ls-stack">${x.drills.items.map((/** @type {any} */ dr, /** @type {number} */ i) => disclosure(codeText(dr.title), html`<p>${codeText(dr.text)}</p>
            ${reveals({ code: dr.code ?? [], flow: dr.flow }, dr.title)}
            <div class="wb-ls-panel wb-ls-drill-fields">${x.drills.prompts.map((/** @type {string} */ q, /** @type {number} */ k) => html`<label class="wb-ls-field-label" for="wb-ls-drill-${String(i)}-${String(k)}">${codeText(q)}</label><textarea id="wb-ls-drill-${String(i)}-${String(k)}" rows="2" placeholder="${X.drillAnswer}"></textarea>`)}</div>`,
            { group: 'drill', open: i === 0, meta: String(i + 1) }))}</div>`, X.drillsNote) : ''}
        ${inspector(true)}`;
    },

    explain: () => html`${section(C.lesson.explain.heading, html`<div class="wb-ls-panel wb-ls-stack">
        <label class="wb-ls-question" for="wb-ls-recall">${codeText(lab.explain.question)}</label>
        <textarea id="wb-ls-recall" rows="6" placeholder="${C.lesson.explain.placeholder}"></textarea>
        <p class="wb-field-hint">${X.explainNote}</p>
        ${disclosure(X.criteria, bullets(lab.explain.criteria))}
        ${reveals(lab.explain, X.explainContext)}
      </div>`)}
      ${inspector(true)}`,

    check: () => {
      const x = lab.check;
      const levels = X.maturity.levels;
      const standsAt = levels.findIndex((/** @type {any} */ l) => l.id === lab.maturity);
      return html`${section(X.deliverables, html`<div class="wb-ls-panel wb-ls-stack">${bullets(x.deliverables, true)}${labNote('info', X.handIn)}</div>`)}
        ${section(X.retain, html`<div class="wb-ls-panel"><ul class="wb-ls-retain">${x.retain.map((/** @type {any} */ r) => html`<li>${evidenceTag(r.kind)}${isResult(r.kind) ? noRunTag() : ''}<span>${codeText(r.text)}</span></li>`)}</ul></div>`)}
        ${section(X.notProven, html`<div class="wb-ls-panel">${bullets(x.notProven)}</div>`)}
        ${section(X.impact, html`<div class="wb-ls-panel wb-ls-stack"><p>${codeText(x.impact)}</p>${labNote('person-required', X.reviewer)}${reveals({ code: x.code ?? [], flow: x.flow }, X.impact)}</div>`)}
        ${section(X.maturity.heading, html`<ol class="wb-ls-ladder" aria-label="${X.maturity.heading}">${levels.map((/** @type {any} */ l, /** @type {number} */ i) => {
          const state = i < standsAt ? 'reached' : i === standsAt ? 'here' : 'not';
          // Only the reached step and the lab's own step are styled; a step not yet reached is the ladder's plain row.
          return html`<li${state === 'not' ? '' : html` class="wb-ls-ladder-${state}"`} data-maturity-level="${l.id}" data-state="${state}"><span class="wb-ls-ladder-mark">${icon(state === 'reached' ? 'check-circle' : state === 'here' ? 'pencil' : 'clock', 'wb-i-xs')}</span><div><b>${l.label}</b><span>${l.text}</span><small>${state === 'reached' ? X.maturity.reached : state === 'here' ? X.maturity.here : X.maturity.notYet}</small></div></li>`;
        })}</ol><p class="wb-field-hint">${X.maturity.note}</p>`)}
        ${inspector(true)}`;
    },
  };

  // Onward: the tab before and after; Check goes to the course's next lab, else back to the course.
  const owned = course.labs.map((/** @type {string} */ id) => /** @type {any} */ (labById.get(id)));
  const nextLab = owned[owned.indexOf(lab) + 1];
  const forward = tab === 'check'
    ? (nextLab ? button(labHref(p.id, nextLab), fill(X.nextLab, { nn: nextLab.number }), true) : button(paths.learningCourse(p.id, course.id), fill(X.backCourse, { course: course.title }), true))
    : near(1);
  const back = tab === 'explore' ? button(paths.learningCourse(p.id, course.id), fill(X.backCourse, { course: course.title })) : near(-1);
  return frame(ctx, { screen: 'worked-lab', entry: `course:${course.id}`, inside: true, glyph: 'inspect', title: lab.title, crumbTitle: fill(X.crumb, { nn: lab.number }), course, body: html`${header}${bodies[tab]()}${onward(back, forward)}${flows.template()}` });
}

/* ------------------------------------------------------------------ a module taught to the authoring standard */

/** The authoring standard's words (content/workbench-learning standard): the governing rule, the six stages, the views, the evidence. @type {any} */
const STD = C.standard;
/** A module lesson's words. @type {any} */
const MW = C.module;
/** A laboratory's words. @type {any} */
const LW = C.laboratory;
/** Every module taught to the authoring standard (content/workbench-learning-module), by its course and module id. @type {Map<string, any>} */
const moduleById = new Map(learningModules.map((/** @type {any} */ m) => [`${m.course}/${m.module}`, m]));
/** The module lesson of a course's module, when the module is taught to the standard. @param {string} course @param {string} id */
const taughtModule = (course, id) => moduleById.get(`${course}/${id}`);
/** A scenario lesson's anchor on its module page (I02.1 is I02-1). @param {string} id */
const unitAnchor = (id) => id.replace('.', '-');
/** A module lesson's address among its course's lessons. @param {string} project @param {any} m */
const moduleHref = (project, m) => paths.learningLesson(project, m.course, m.slug);
/** A module's laboratory's address, at a condition when one is named. @param {string} project @param {any} m @param {string} [condition] */
const laboratoryHref = (project, m, condition) => `${paths.learningLesson(project, m.course, sectionOf(m, 'laboratory').slug)}${condition ? `#condition-${condition}` : ''}`;
/** A number in a stage's, a view's or a condition's badge. @param {number} n */
const badge = (n) => html`<span class="wb-ls-badge" aria-hidden="true">${String(n)}</span>`;
/** Paragraphs whose `spans` are code. @param {readonly string[]} xs */
const paragraphsOf = (xs) => xs.map((x) => html`<p>${codeText(x)}</p>`);
/** The sidebar entry and the breadcrumb a module's pages sit under: their course's. @param {any} course */
const courseFrame = (course) => ({ entry: course.maturity === 'briefs' ? `course:${course.id}` : 'course', inside: true, course });

/**
 * A module's lesson (designs/sidefx-learning-studio-event-reliability-v06; designs/learning-studio/AUTHORING.md): the governing rule
 * first, the studio's six stages, the way through the page, then the module's sections by kind in the module's own order, each scenario
 * lesson taken through the six stages. Every word is the module's (content/workbench-learning-module) or the studio's (content/
 * workbench-learning standard and module); a module that declares other sections, or orders them otherwise, needs no change here.
 * @param {PageContext} ctx
 */
export function modulePage(ctx) {
  const d = /** @type {any} */ (ctx.data);
  const p = d.project;
  const M = /** @type {any} */ (taughtModule(d.course, d.module));
  const course = courseById.get(M.course);
  const lab = sectionOf(M, 'laboratory');
  const proofs = new Map((sectionOf(M, 'proof')?.obligations ?? []).map((/** @type {any} */ o) => [o.id, o]));
  const conditions = new Map(lab.conditions.map((/** @type {any} */ c) => [c.id, c]));
  const B = sectionOf(M, 'boundaries');
  const lessons = sectionOf(M, 'lessons')?.lessons ?? [];
  const reference = (/** @type {string} */ id) => html`<li>${textLink(paths.withQuery(paths.learningReference(p.id, id), { from: `course:${M.course}` }), referenceLabel(id))} <span class="wb-muted">${RW.forms[/** @type {any} */ (learningReferences.references.get(id)).form]} · ${/** @type {any} */ (learningReferences.references.get(id)).publisher}</span></li>`;
  const obligations = (/** @type {string[]} */ ids) => html`<ul class="wb-ls-proof">${ids.map((id) => html`<li><b>${proofs.get(id).name}:</b> ${codeText(proofs.get(id).text)}</li>`)}</ul>`;
  const label = (/** @type {unknown} */ text) => html`<span class="wb-ls-part-label">${text}</span>`;

  /** One part of a scenario's stage, by its kind. @param {any} x @param {any} l @param {string} key */
  const part = (x, l, key) => {
    const id = `wb-ls-${unitAnchor(l.id)}-${key}`;
    switch (x.kind) {
      case 'paragraph': return html`<p>${codeText(x.text)}</p>`;
      case 'labeled': return html`<p>${label(x.label)}${x.label === STD.labels.question ? html`<b>${codeText(x.text)}</b>` : codeText(x.text)}</p>`;
      case 'exercise': return html`<div class="wb-ls-exercise-part">${x.name ? html`<b>${codeText(x.name)}</b>` : ''}<p>${label(MW.exercise)}${codeText(x.prompt)}</p>
        <label class="wb-ls-field-label" for="${id}">${MW.predict}</label><textarea id="${id}" rows="2"></textarea>
        ${reasoning(MW.reveal, html`<div class="wb-ls-stack">${label(MW.expected)}${paragraphsOf(x.expected)}</div>`)}</div>`;
      case 'proof': return html`<div>${label(MW.proof)}${obligations(x.obligations)}</div>`;
      case 'mechanics': return html`<div class="wb-ls-gate">${label(STD.gateHeading)}<p>${codeText(M.gate ?? STD.gate)}</p>
          <label class="wb-ls-field-label" for="${id}">${MW.explain}</label><textarea id="${id}" rows="3"></textarea></div>
        ${disclosure(fillHtml(MW.mechanics, { title: codeText(x.title) }), html`${paragraphsOf(x.paragraphs)}
          ${pairs([[MW.satisfies, x.satisfies.map((/** @type {string} */ s) => proofs.get(s).name).join(' · ')], [MW.worked, codeText(x.evidence)]])}
          ${x.references.length ? html`<ul class="wb-ls-sources">${x.references.map(reference)}</ul>` : ''}`, { id: `realization-${unitAnchor(l.id)}` })}`;
      case 'laboratory': return html`<div>${label(MW.laboratory)}<p class="wb-ls-inline-links">${x.conditions.map((/** @type {string} */ c) => textLink(laboratoryHref(p.id, M, c), conditions.get(c).condition))}</p></div>`;
      default: return '';
    }
  };
  /** A scenario lesson taken through the six stages, each numbered with the question it answers. @param {any} l @param {number} i */
  const scenarioLesson = (l, i) => disclosure(html`<code>${l.id}</code> ${codeText(l.title)}`, html`${l.stages.map((/** @type {any} */ s, /** @type {number} */ n) => {
    const stage = STD.sequence.find((/** @type {any} */ x) => x.id === s.stage);
    return html`<section class="wb-ls-stage" data-stage="${s.stage}"><h4 class="wb-ls-stage-h">${badge(n + 1)}${stage.title}<small>${stage.question}</small></h4>
      <div class="wb-ls-stage-body">${s.parts.map((/** @type {any} */ x, /** @type {number} */ k) => part(x, l, `${n + 1}-${k + 1}`))}</div></section>`;
  })}`, { id: unitAnchor(l.id), group: 'lessons', open: i === 0, heading: true });

  /** Each section by its kind, under its own heading and anchor. @type {Record<string, (s: any) => unknown>} */
  const kinds = {
    question: (s) => html`<p class="wb-ls-question">${codeText(s.text)}</p>${paragraphsOf(s.paragraphs)}
      ${s.invariant ? html`<h3>${s.invariant.title}</h3><ol class="wb-ls-formula">${s.invariant.terms.map((/** @type {string} */ x) => html`<li>${x}</li>`)}</ol>${paragraphsOf(s.invariant.paragraphs)}` : ''}`,
    situation: (s) => html`${paragraphsOf(s.paragraphs)}<ul class="wb-ls-distinctions">${s.distinctions.map((/** @type {any} */ x) => html`<li><b>${x.term}</b> ${codeText(x.text)}</li>`)}</ul>${s.closing ? html`<p>${codeText(s.closing)}</p>` : ''}`,
    boundaries: (s) => html`<div class="wb-out-md table-scroll" tabindex="0" role="region" aria-label="${s.title}"><table class="md-table">
        <thead><tr><th scope="col">${MW.table.boundary}</th><th scope="col">${MW.table.obligation}</th><th scope="col">${MW.table.dispositions}</th><th scope="col">${MW.table.owner}</th></tr></thead>
        <tbody>${s.items.map((/** @type {any} */ b) => html`<tr id="boundary-${b.id}"><th scope="row">${b.name}</th><td>${codeText(b.obligation)}</td><td>${b.dispositions.join(', ')}</td><td>${codeText(b.owner)}</td></tr>`)}</tbody>
      </table></div>
      <div class="wb-ls-stack">${s.items.map((/** @type {any} */ b) => disclosure(b.name, pairs([[MW.table.input, codeText(b.input)], [MW.table.evidence, codeText(b.evidence)], [MW.table.policy, codeText(b.policy)]]), { group: 'boundaries' }))}</div>
      ${s.note ? html`<p>${codeText(s.note)}</p>` : ''}
      ${diagramFigure({ diagram: s.diagram }, `module:${M.module}:${s.id}`)}`,
    convergence: (s) => html`${paragraphsOf(s.paragraphs)}${flowReveal({ diagram: s.diagram }, `module:${M.module}:${s.id}`, s.title)}`,
    lessons: (s) => html`${s.intro ? html`<p>${codeText(s.intro)}</p>` : ''}${s.lessons.map(scenarioLesson)}`,
    views: (s) => {
      const realization = /** @type {any} */ (learningDiagrams.get(s.realization.diagram)).spec;
      const contract = /** @type {any} */ (learningDiagrams.get(B.diagram)).spec;
      const named = (/** @type {any} */ spec, /** @type {string} */ id) => spec.nodes.find((/** @type {any} */ n) => n.id === id).label;
      return html`${s.intro ? html`<p>${codeText(s.intro)}</p>` : ''}
        <ol class="wb-ls-views">${STD.views.map((/** @type {any} */ v, /** @type {number} */ n) => html`<li><b>${badge(n + 1)}${v.word}</b><span>${v.explains}</span>${v.id === 'contract' ? textLink(`#${B.id}`, B.title) : v.id === 'execution' ? html`<span class="wb-ls-inline-links">${lessons.map((/** @type {any} */ l) => textLink(`#realization-${unitAnchor(l.id)}`, l.id))}</span>` : ''}</li>`)}</ol>
        ${disclosure(fill(MW.realization, { view: STD.views[1].word }), html`${diagramFigure({ diagram: s.realization.diagram }, `module:${M.module}:${s.id}`)}
          <ul class="wb-ls-realizes">${realization.nodes.map((/** @type {any} */ n) => html`<li>${fill(MW.realizes, { node: n.label, boundary: named(contract, s.realization.realizes[n.id]) })}</li>`)}</ul>`, { id: `${s.id}-realization` })}`;
    },
    scenario: (s) => html`<div class="wb-ls-panel wb-ls-stack"><p><b>${MW.feature}:</b> ${s.feature}</p><p><b>${MW.scenario}:</b> ${s.name}</p>
        <ul class="wb-ls-gherkin">${s.steps.map((/** @type {any} */ x) => html`<li><b>${x.keyword}</b> ${codeText(x.text)}</li>`)}</ul></div>${paragraphsOf(s.paragraphs ?? [])}`,
    laboratory: (s) => html`<p>${codeText(s.lede)}</p>${paragraphsOf(s.paragraphs)}
      ${label(MW.conditions)}<ol class="wb-ls-list">${s.conditions.map((/** @type {any} */ c) => html`<li>${textLink(laboratoryHref(p.id, M, c.id), c.condition)}</li>`)}</ol>
      <p>${button(laboratoryHref(p.id, M), MW.openLab, true)}</p>`,
    proof: (s) => html`${paragraphsOf(s.intro ?? [])}${pairs(s.obligations.map((/** @type {any} */ o) => [o.name, codeText(o.text)]))}${paragraphsOf(s.paragraphs ?? [])}`,
    text: (s) => html`${paragraphsOf(s.paragraphs)}`,
    outcome: (s) => html`<div class="wb-ls-panel wb-ls-stack"><p>${codeText(s.text)}</p>${s.measure ? html`<p class="wb-ls-measure">${codeText(s.measure)}</p>` : ''}</div>`,
  };
  const toc = [['rule', STD.heading], ['sequence', STD.sequenceHeading], ...M.sections.map((/** @type {any} */ s) => [s.id, s.title])];
  const body = html`
    ${head('stages', fill(MW.kicker, { id: M.module, course: course.title }), M.title, codeText(M.principle))}
    <div class="wb-ls-intro"><section class="wb-ls-panel">${pairs([
      ...(M.path ? [/** @type {[unknown, unknown]} */ ([MW.path, M.path])] : []),
      ...(M.caseStudy ? [/** @type {[unknown, unknown]} */ ([MW.caseStudy, textLink(paths.learningCaseStudy(p.id, Q.id), M.caseStudy)])] : []),
      [MW.principle, codeText(M.principle)],
    ])}</section></div>
    ${section(STD.heading, html`<div class="wb-ls-panel wb-ls-stack wb-ls-rule"><p class="wb-ls-rule-text">${codeText(STD.rule)}</p>${paragraphsOf(STD.scope)}</div>`, undefined, 'rule')}
    ${section(STD.sequenceHeading, html`<div class="wb-ls-stack"><p>${STD.sequenceIntro}</p><ol class="wb-ls-sequence">${STD.sequence.map((/** @type {any} */ s, /** @type {number} */ n) => html`<li><b>${badge(n + 1)}${s.title}</b><small>${s.question}</small></li>`)}</ol></div>`, undefined, 'sequence')}
    <nav class="wb-ls-panel wb-ls-toc" aria-label="${MW.onThisPage}"><b>${MW.onThisPage}</b>${toc.map(([id, title]) => html`<a href="#${id}">${title}</a>`)}</nav>
    ${M.sections.map((/** @type {any} */ s) => section(s.title, html`<div class="wb-ls-stack">${kinds[s.kind](s)}</div>`, undefined, s.id))}
    ${onward(button(paths.learningCourse(p.id, course.id), MW.back), button(laboratoryHref(p.id, M), MW.openLab, true))}`;
  return frame(ctx, { screen: 'module', ...courseFrame(course), glyph: 'stages', title: M.title, body });
}

/**
 * A module's laboratory (designs/sidefx-learning-studio-event-reliability-v06): its circuit of boundaries in the order its fixture
 * crosses them, and each condition the learner injects, opened by the address's fragment (#condition-<id>), with the receipt its
 * contracts require: every field with its evidence category, its observed disposition empty because nothing was run. The stylesheet
 * shows the condition the address names and lights the boundary that decides it, so the page needs no script.
 * @param {PageContext} ctx
 */
export function laboratoryPage(ctx) {
  const d = /** @type {any} */ (ctx.data);
  const p = d.project;
  const M = /** @type {any} */ (taughtModule(d.course, d.module));
  const course = courseById.get(M.course);
  const lab = sectionOf(M, 'laboratory');
  const B = sectionOf(M, 'boundaries');
  const boundaries = new Map(B.items.map((/** @type {any} */ b) => [b.id, b]));
  const proofs = new Map((sectionOf(M, 'proof')?.obligations ?? []).map((/** @type {any} */ o) => [o.id, o]));
  const lessons = new Map((sectionOf(M, 'lessons')?.lessons ?? []).map((/** @type {any} */ l) => [l.id, l]));
  const categories = new Map(STD.evidence.categories.map((/** @type {any} */ c) => [c.id, c]));
  const contract = fill(LW.contract, { file: M.source.file, digest: M.source.digest.slice(0, 12) });
  const none = (/** @type {unknown} */ text) => html`<span class="wb-ls-unrun">${text}</span>`;
  /** Where the module teaches a condition: a scenario lesson, or a section of the module. @param {string} id */
  const taught = (id) => {
    const l = lessons.get(id);
    const s = M.sections.find((/** @type {any} */ x) => x.id === id);
    return l ? textLink(`${moduleHref(p.id, M)}#${unitAnchor(l.id)}`, `${l.id} ${l.title}`) : textLink(`${moduleHref(p.id, M)}#${s.id}`, s.title);
  };
  /** A condition's receipt, field by field, each with its evidence category. @param {any} c */
  const receipt = (c) => {
    const b = boundaries.get(c.boundary);
    /** @type {Record<string, unknown>} */
    const values = {
      obligation: codeText(b.obligation),
      contract,
      implementation: none(LW.noImplementation),
      input: codeText(lab.fixture),
      condition: c.condition,
      observation: b.name,
      expected: html`<b>${c.disposition}</b>`,
      observed: none(LW.notRun),
      scope: fill(LW.scope, { boundary: b.name }),
    };
    return html`<dl class="wb-ls-receipt">${STD.evidence.receipt.map((/** @type {any} */ f) => html`<div data-field="${f.id}"><dt>${f.word}</dt><dd>${values[f.id]}</dd><dd><span class="wb-tag wb-tag-muted" title="${categories.get(f.category).establishes}">${categories.get(f.category).word}</span></dd></div>`)}</dl>`;
  };
  const body = html`
    ${head('release', fill(LW.kicker, { id: M.module }), lab.title, codeText(lab.lede))}
    <div class="wb-ls-intro"><section class="wb-ls-panel wb-ls-stack">${pairs([[LW.fixture, codeText(lab.fixture)]])}<p class="wb-note wb-note-quiet">${icon('info', 'wb-i-sm')}<span>${LW.norun}</span></p></section></div>
    <div class="wb-ls-lab">
      ${section(LW.circuit, html`<div class="wb-ls-stack"><p>${LW.circuitIntro}</p><ol class="wb-ls-circuit">${B.items.map((/** @type {any} */ b) => html`<li data-boundary="${b.id}"><b>${b.name}</b>${codeText(b.obligation)}</li>`)}</ol></div>`, undefined, 'circuit')}
      ${section(LW.pick, html`<div class="wb-ls-stack"><ol class="wb-ls-picks">${lab.conditions.map((/** @type {any} */ c, /** @type {number} */ n) => html`<li><a href="#condition-${c.id}" data-condition="${c.id}">${badge(n + 1)}${c.condition}</a></li>`)}</ol>
        ${lab.conditions.map((/** @type {any} */ c, /** @type {number} */ n) => html`<section class="wb-ls-condition" id="condition-${c.id}" data-condition="${c.id}" aria-labelledby="condition-${c.id}-h"><h3 id="condition-${c.id}-h">${badge(n + 1)}${c.condition}</h3>
          <ol class="wb-ls-circuit wb-ls-circuit-line" aria-label="${LW.circuit}">${B.items.map((/** @type {any} */ b) => html`<li data-boundary="${b.id}"${b.id === c.boundary ? raw(' aria-current="step"') : ''}><b>${b.name}</b></li>`)}</ol>
          <p>${LW.prompt}</p><label class="wb-ls-field-label" for="wb-ls-c-${c.id}">${MW.predict}</label><textarea id="wb-ls-c-${c.id}" rows="2"></textarea>
          ${reasoning(LW.receipt, html`<div class="wb-ls-stack">${pairs([
            ...(c.question ? [/** @type {[unknown, unknown]} */ ([LW.question, codeText(c.question)])] : []),
            [LW.observable, html`<b>${codeText(c.observable)}</b>`],
            [LW.proof, html`<ul class="wb-ls-proof">${c.proof.map((/** @type {string} */ id) => html`<li><b>${proofs.get(id).name}:</b> ${codeText(proofs.get(id).text)}</li>`)}</ul>`],
            [LW.taught, taught(c.taught)],
          ])}${receipt(c)}</div>`)}
        </section>`)}</div>`, undefined, 'conditions')}
    </div>
    ${section(STD.successHeading, html`<div class="wb-ls-panel wb-ls-stack"><p class="wb-ls-measure">${codeText(STD.success)}</p>${paragraphsOf(lab.paragraphs)}</div>`, undefined, 'success')}
    ${section(STD.evidence.heading, html`<ul class="wb-ls-categories">${STD.evidence.categories.map((/** @type {any} */ c) => html`<li><b>${c.word}</b>${c.establishes}</li>`)}</ul>`, undefined, 'categories')}
    ${disclosure(codeText(lab.realization.title), html`${paragraphsOf(lab.realization.paragraphs)}${lab.realization.references.length ? html`<ul class="wb-ls-sources">${lab.realization.references.map((/** @type {string} */ id) => html`<li>${textLink(paths.withQuery(paths.learningReference(p.id, id), { from: `course:${M.course}` }), referenceLabel(id))}</li>`)}</ul>` : ''}`, { id: 'realization' })}
    ${onward(button(moduleHref(p.id, M), LW.back), button(paths.learningCourse(p.id, course.id), MW.back))}`;
  return frame(ctx, { screen: 'laboratory', ...courseFrame(course), glyph: 'release', title: lab.title, body });
}
