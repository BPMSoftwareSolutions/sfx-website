// @ts-check
/**
 * The Learning Studio's pages (designs/learning-studio v0.7), drawn with the workbench's own page language: a kicker,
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
 * What the studio teaches is declared content (content/workbench-learning-catalog), drawn as it is; the chrome's
 * words are content/workbench-learning's. ctx.data: contracts/workbench/learning-view.schema.json.
 */
import { html, raw, cx } from '../../lib/html.js';
import { renderMarkdown } from '../../lib/markdown.js';
import { learningCopy, learningCatalog } from '../../content/workbench.js';
import { sourceLanguage, fenceLanguage, languageById } from '../../policy/learning-source.js';
import { workbenchPage, crumb, pageTitle, paths } from './shell.js';
import { studioEntries } from './learning-nav.js';
import { icon } from './icons.js';
import { ui, fill } from './copy.js';

/** @type {any} */
const C = learningCopy;
/** @type {any} */
const K = learningCatalog;

/** @typedef {import('../layout.js').PageContext} PageContext */
/** @typedef {'catalog'|'path'|'course'|'lesson'|'source'|'cases'|'lab'|'review'} Screen */
/** @typedef {import('../../lib/source-syntax.js').SyntaxToken} SyntaxToken */
/** @typedef {import('../../policy/learning-source.js').SourceLanguage} SourceLanguage */
/** @typedef {{name: string, path: string, digest: string, state: 'ok'|'held'|'missing', text?: string}} DrawnFile */

/* ------------------------------------------------------------------ the page language */

/** @param {string} glyph @param {unknown} label */
const kicker = (glyph, label) => html`<p class="wb-kicker">${icon(glyph, 'wb-i-xs')}${label}</p>`;
/** @param {string} glyph @param {unknown} label @param {unknown} title @param {unknown} lede */
const head = (glyph, label, title, lede) => html`<div class="wb-page-head"><div>${kicker(glyph, label)}<h1>${title}</h1><p class="wb-lede">${lede}</p></div></div>`;
/** @param {unknown} title @param {unknown} body @param {unknown} [note] */
const section = (title, body, note) => html`<section><div class="wb-section-h"><h2>${title}</h2>${note ? html`<span class="wb-muted">${note}</span>` : ''}</div>${body}</section>`;
/** @param {string} href @param {unknown} text @param {boolean} [primary] */
const button = (href, text, primary = false) => html`<a class="${cx('wb-btn', primary ? 'wb-btn-primary' : 'wb-btn-ghost')}" href="${href}">${text}${primary ? icon('arrow-right', 'wb-i-sm') : ''}</a>`;
/** @param {unknown} back @param {unknown} forward */
const onward = (back, forward) => html`<nav class="wb-row wb-ls-actions" aria-label="${C.lesson.continue}">${back}${forward}</nav>`;
/** A link in a text: its arrow is spaced by its margin, so the underline ends at the last letter. @param {string} href @param {unknown} text */
const textLink = (href, text) => html`<a class="wb-ls-link" href="${href}">${text}${icon('arrow-right', 'wb-i-xs')}</a>`;
/** A link out of the workbench (noopener noreferrer, as the workbench's other outbound links). @param {string} href @param {unknown} text */
const outLink = (href, text) => html`<a class="wb-ls-link" href="${href}" rel="noopener noreferrer">${text}${icon('arrow-right', 'wb-i-xs')}</a>`;
/**
 * A disclosure: a module, a stage, a case.
 * @param {unknown} title @param {unknown} body @param {{group?: string, open?: boolean, meta?: unknown, heading?: boolean}} [o]
 */
const disclosure = (title, body, o = {}) => html`<details class="wb-ls-details"${o.group ? html` name="${o.group}"` : ''}${o.open ? raw(' open') : ''}>
    <summary>${icon('chev-right', 'wb-i-xs')}${o.heading ? html`<h3 class="wb-ls-summary-h">${title}</h3>` : html`<span>${title}</span>`}${o.meta ? html`<small>${o.meta}</small>` : ''}</summary><div class="wb-ls-detail">${body}</div>
  </details>`;
/** Labels and values side by side, as the incident view's lists. @param {[unknown, unknown][]} items */
const pairs = (items) => html`<dl class="wb-ls-pairs">${items.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>`;
/** @param {{title: string, text: string}[]} items */
const titled = (items) => pairs(items.map((x) => [x.title, x.text]));
/** @param {string} href @param {string} glyph @param {unknown} title @param {unknown} text @param {string} color */
const card = (href, glyph, title, text, color) => html`<a class="wb-proj-card wb-pc-${color}" href="${href}"><span class="wb-pc-ico">${icon(glyph)}</span><div><b>${title}</b><span>${text}</span></div>${icon('arrow-right', 'wb-i-sm')}</a>`;
/** @param {unknown} label @param {unknown} body */
const reasoning = (label, body) => html`<details class="wb-ls-rationale"><summary>${icon('chev-right', 'wb-i-xs')}<span>${label}</span></summary>${body}</details>`;
/** A situation in paragraphs: a pull request, an exercise input. @param {string[]} paragraphs */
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

/**
 * A run of a line's tokens, from one column to another, each in its role's color. A line wraps where code reads
 * naturally: after a dot, an opening parenthesis or a comma.
 * @param {SyntaxToken[]} tokens @param {number} from @param {number} to
 */
function spans(tokens, from, to) {
  let offset = 0;
  return tokens.map(({ role, text }) => {
    const start = offset;
    offset += text.length;
    if (offset <= from || start >= to) return '';
    const value = text.slice(Math.max(0, from - start), Math.min(text.length, to - start));
    if (!role) return value;
    return html`<span class="wb-ls-syn-${role}">${value}</span>${role === 'punctuation' && /^[.(,]$/.test(value) ? raw('<wbr>') : ''}`;
  });
}

/** The lesson's terms: each label as the source spells it, matched whole. */
const terms = (() => {
  const ids = new Map(K.course.lesson.terms.map((/** @type {any} */ t) => [t.label, t.id]));
  const labels = [...ids.keys()].sort((a, b) => b.length - a.length).map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return { ids, pattern: new RegExp(`(?<![\\w$])(?:${labels.join('|')})(?![\\w$])`, 'g') };
})();

/**
 * One line of source: its number, its indentation (drawn with guides at the language's tab stops, a class: no inline
 * style), and its tokens. With terms, a term the lesson defines is a link that opens its card, unless it falls in a
 * comment or a string. With anchor, the line is a target (#L<n>) the reader marks.
 * @param {number} n @param {SyntaxToken[]} tokens @param {SourceLanguage} language @param {{anchor?: boolean, withTerms?: boolean}} [o]
 */
function sourceLine(n, tokens, language, o = {}) {
  const text = tokens.map((t) => t.text).join('');
  const indent = /^[ \t]*/.exec(text)?.[0] ?? '';
  const width = Math.min(24, indent.length - (indent.length % 2));
  /** @type {unknown[]} */
  const parts = [];
  let cursor = indent.length;
  if (o.withTerms) {
    for (const m of text.matchAll(terms.pattern)) {
      const start = /** @type {number} */ (m.index);
      const end = start + m[0].length;
      let offset = 0;
      const opaque = tokens.some(({ role, text: value }) => {
        const at = offset;
        offset += value.length;
        return offset > start && at < end && (role === 'comment' || role === 'string');
      });
      if (opaque || start < cursor) continue;
      const id = terms.ids.get(m[0]);
      parts.push(spans(tokens, cursor, start));
      parts.push(html`<a class="wb-ls-term" href="#wb-ls-term-${id}" data-wb-ls-term="${id}" aria-label="${fill(C.lesson.explore.inspect, { term: m[0] })}">${spans(tokens, start, end)}</a>`);
      cursor = end;
    }
  }
  parts.push(spans(tokens, cursor, text.length));
  return html`<span class="wb-ls-line"${o.anchor ? html` id="L${String(n)}"` : ''}><span class="wb-ls-num" aria-hidden="true">${String(n)}</span><span class="wb-ls-text wb-ls-in-${String(width)} wb-ls-tab-${String(language.tabWidth)}">${indent ? html`<span class="wb-ls-indent">${indent}</span>` : ''}${parts}</span></span>`;
}

/**
 * A block of source in the editor, numbered from its first line.
 * @param {string} label @param {SourceLanguage} language @param {SyntaxToken[][]} lines @param {{first?: number, anchor?: boolean}} [o]
 */
const editor = (label, language, lines, o = {}) =>
  html`<pre tabindex="0" aria-label="${label}"><code>${lines.map((tokens, i) => sourceLine((o.first ?? 1) + i, tokens, language, { anchor: o.anchor }))}</code></pre>`;

/** A block in an editor panel of its own, as the reader draws a file. @param {unknown} body */
const editorPanel = (body) => html`<div class="wb-ls-panel wb-ls-code wb-ls-file"><div class="wb-ls-code-body">${body}</div></div>`;

/* ------------------------------------------------------------------ exercises and Reveal code */

/**
 * Reveal code (designs/learning-studio v0.7): a native disclosure, closed, beside the claim it supports, so the code
 * opens in place without a script, a submit or losing a draft. Each figure says what it is and what to look for:
 * pinned source with its own line numbers, the file and revision, and a link to those lines in the reader (back to the
 * activity it came from); or code the lesson authors, labeled, never linked as source.
 * @param {any} d the lesson's view data @param {string[]} ids @param {string} context what it is the code for
 */
function reveal(d, ids, context) {
  const R = K.course;
  const figures = ids.map((id) => {
    const x = R.lesson.code[id];
    if (x.kind !== 'pinned') {
      const language = /** @type {SourceLanguage} */ (languageById(x.language));
      return html`<figure class="wb-ls-evidence">
        <figcaption class="wb-ls-evidence-meta"><span class="wb-ls-meta">${C.reveal[x.kind]}</span><b>${x.title}</b></figcaption>
        <p>${x.note}</p>
        ${editorPanel(editor(x.title, language, textLines(x.lines.join('\n'), language)))}
      </figure>`;
    }
    /** @type {DrawnFile} */
    const file = d.sources[x.path];
    const where = fill(C.reveal.lines, { file: file.name, first: String(x.first), last: String(x.last) });
    const href = `${paths.withQuery(paths.learningSource(d.project.id, R.id, file.name), { from: d.tab })}#L${x.first}`;
    return html`<figure class="wb-ls-evidence">
      <figcaption class="wb-ls-evidence-meta"><span class="wb-ls-meta">${C.reveal.pinned}</span>${textLink(href, where)}<code class="wb-ls-meta">${R.source.revision.slice(0, 7)}</code></figcaption>
      <p>${x.note}</p>
      ${editorPanel(file.text === undefined ? unavailable(file)
        : editor(fill(C.reveal.excerpt, { file: file.name, first: String(x.first), last: String(x.last) }), sourceLanguage(file.path), fileLines(/** @type {any} */ (file)).slice(x.first - 1, x.last), { first: x.first }))}
    </figure>`;
  });
  return html`<details class="wb-ls-rationale wb-ls-reveal"><summary>${icon('chev-right', 'wb-i-xs')}<span>${C.reveal.label}<span class="visually-hidden"> ${fill(C.reveal.for, { context })}</span></span></summary><div class="wb-ls-reveal-body">${figures}</div></details>`;
}

/**
 * An exercise: a GET form to its own page, its answers, and the feedback the server drew for the answer chosen, with
 * the code behind that answer and behind the reasoning when the exercise names it. A lesson's tab is part of its route
 * (?tab=) and a GET form replaces its action's query, so a tab's form carries the tab; a case's form carries its case.
 * @param {{id: string, action: string, fields: Record<string, string>, exercise: any, chosen?: number, code?: (ids: string[], context: string) => unknown}} o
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
      ${answered ? html`<div class="wb-ls-feedback"><p class="${cx('wb-note', right ? 'wb-ls-note-ok' : 'wb-note-warn')}" role="status">${icon(right ? 'check-circle' : 'info', 'wb-i-sm')}<span>${answered.feedback}</span></p>${code && answered.code ? code(answered.code, C.lesson.answerCode) : ''}</div>` : ''}
      ${reasoning(C.lesson.reasoning, html`<p>${x.rationale}</p>${code && x.code ? code(x.code, C.lesson.reasoningCode) : ''}`)}
    </form>`;
}

/* ------------------------------------------------------------------ the frame */

/**
 * A studio page in the workbench: the breadcrumb follows the route (Projects, the project, its catalog, the course)
 * and ends at the page; a lesson's tabs and the course's source share the course's breadcrumb.
 * @param {PageContext} ctx @param {{screen: Screen, entry: string, inside?: boolean, glyph: string, title: string, body: unknown}} o
 */
function frame(ctx, { screen, entry, inside, glyph, title, body }) {
  const d = /** @type {any} */ (ctx.data);
  const p = d.project;
  const catalogEntry = studioEntries(p.id)[0];
  const inCourse = screen === 'lesson' || screen === 'source';
  const top = html`${crumb(paths.projects(), 'folders', ui.side.projects)}${crumb(paths.project(p.id), 'folder', p.name, `wb-pc-${p.color}`)}${screen === 'catalog' ? '' : crumb(catalogEntry.href, catalogEntry.icon, catalogEntry.title)}${inCourse ? crumb(paths.learningCourse(p.id, K.course.id), 'learning', K.course.title) : ''}${pageTitle(glyph, title)}`;
  return workbenchPage(ctx, {
    title: `${title} · ${p.name} · ${ui.brand}`,
    where: { kind: 'project', id: p.id, entry, ...(inside ? { inside: true } : {}) },
    styles: ['/css/workbench-machinery.css', '/css/workbench-learning.css'],
    top,
    body: html`<div class="${cx('wb-page wb-ls-page', screen === 'source' && 'wb-ls-reader')}">${body}</div>`,
  });
}

/* ------------------------------------------------------------------ the catalog */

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
        <div class="wb-row">${button(paths.learningPath(p.id, K.path.id), C.catalog.explore, true)}${button(paths.learningLesson(p.id, K.course.id, K.course.lesson.id), fill(C.lesson.open, { lesson: K.course.lesson.id }))}</div>
      </div>
      <ol class="wb-ls-stages" aria-label="${C.path.progression}">${K.path.stages.map((/** @type {any} */ s) => html`<li>${s.label}</li>`)}</ol>
    </section>
    ${section(C.catalog.course, html`<div class="wb-proj-cards">${card(paths.learningCourse(p.id, K.course.id), 'learning', K.course.title, K.course.card, color)}</div>`)}
    ${section(C.catalog.practice, html`<div class="wb-proj-cards">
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
  const body = html`
    ${head('stages', C.kickers.path, P.title, P.lede)}
    ${section(C.path.progression, html`<div class="wb-ls-stack">${P.stages.map((/** @type {any} */ s, /** @type {number} */ i) => disclosure(s.label, pairs([[C.path.outcome, s.outcome], [C.path.evidence, s.evidence], [C.path.guardrail, s.guardrail]]), { group: 'progression', open: i === 0, meta: fill(C.path.stage, { n: String(i + 1) }) }))}</div>`)}
    ${section(C.path.competencies, html`<div class="wb-ls-stack">${P.competencies.map((/** @type {any} */ c) => disclosure(c.title, html`<p>${c.question}</p><p class="wb-muted">${c.antiPattern}</p>`, { group: 'competency', meta: c.id }))}</div>`)}
    ${section(C.path.demonstrations, html`<div class="wb-ls-stack">${P.demonstrations.map((/** @type {any} */ x) => disclosure(x.title, pairs([[C.path.outcome, x.expectedOutcome], [C.path.proof, x.proofRequired], [C.path.competencies, x.competencies.join(', ')]]), { group: 'demonstration', meta: x.id }))}</div>`, C.path.noneRecorded)}
    ${onward(button(paths.learning(p.id), C.path.back), button(paths.learningCourse(p.id, K.course.id), fill(C.path.next, { course: K.course.title }), true))}`;
  return frame(ctx, { screen: 'path', entry: 'path', glyph: 'stages', title: P.title, body });
}

/* ------------------------------------------------------------------ a course */

/** @param {PageContext} ctx */
export function coursePage(ctx) {
  const d = /** @type {any} */ (ctx.data);
  const p = d.project;
  const R = K.course;
  const lessonHref = paths.learningLesson(p.id, R.id, R.lesson.id);
  const lessons = R.modules.reduce((/** @type {number} */ n, /** @type {any} */ m) => n + m.lessons.length, 0);
  const body = html`
    ${head('learning', C.kickers.course, R.title, R.lede)}
    <div class="wb-ls-intro">
      <section class="wb-ls-panel" aria-label="${C.course.overview}">${pairs([[C.course.audience, R.audience], [C.course.prerequisites, R.prerequisites.join(' · ')], [C.course.outcome, R.outcome]])}</section>
      <section class="wb-ls-panel wb-ls-context"><h2>${C.course.interactive}</h2><p>${R.lesson.summary}</p>${button(lessonHref, fill(C.lesson.open, { lesson: R.lesson.id }), true)}</section>
    </div>
    ${section(C.course.outline, html`<div class="wb-ls-stack">${R.modules.map((/** @type {any} */ m) => disclosure(m.title, html`
        <p class="wb-ls-module-outcome">${m.outcome}</p>
        ${m.lessons.map((/** @type {any} */ l) => html`<article class="wb-ls-lesson-row">
          <h3><code>${l.id}</code> ${l.title}</h3>
          ${l.id === R.lesson.id ? button(lessonHref, C.course.openInteractive) : ''}
          <p>${l.setup}</p>
          ${pairs([[C.course.investigate, l.task], [C.course.bring, l.evidence], [C.course.pressure, l.pressure], [C.course.competencies, l.competencies.join(', ')]])}
          <ul class="wb-ls-sources">${l.sources.map((/** @type {string} */ s) => html`<li><a href="${paths.withQuery(paths.learningSource(p.id, R.id, nameOf(s)), { from: 'course' })}">${nameOf(s)}</a></li>`)}</ul>
        </article>`)}
      `, { group: 'modules', open: m.lessons.some((/** @type {any} */ l) => l.id === R.lesson.id), meta: fill(C.course.module, { id: m.id }) }))}</div>`, fill(C.course.counts, { modules: String(R.modules.length), lessons: String(lessons) }))}
    ${onward(button(paths.learningPath(p.id, K.path.id), C.course.back), button(lessonHref, fill(C.course.start, { lesson: R.lesson.id }), true))}`;
  return frame(ctx, { screen: 'course', entry: 'course', glyph: 'learning', title: R.title, body });
}

/* ------------------------------------------------------------------ a course's source, in the reader */

/**
 * A Markdown file, drawn as a readable document: the site's own renderer (escaped, no raw markup), a link to a file the
 * course declares at the same revision kept in the reader, any other repository link reduced to its text, and fenced
 * code drawn in the editor in its fence's language.
 * @param {any} d @param {DrawnFile & {text: string}} file
 */
function documentBody(d, file) {
  const R = K.course;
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
      return editorPanel(editor(C.reader.languages[language.id] ?? language.id, language, textLines(decode(text), language))).toString();
    });
  return html`<article class="prose wb-ls-document">${raw(content)}</article>`;
}

/** @param {PageContext} ctx */
export function sourcePage(ctx) {
  const d = /** @type {any} */ (ctx.data);
  const p = d.project;
  const R = K.course;
  /** @type {DrawnFile} */
  const file = d.file;
  const language = sourceLanguage(file.path);
  const lesson = paths.learningLesson(p.id, R.id, R.lesson.id);
  // Back to the activity the file was opened from.
  const [backHref, backText] = d.from === 'course' ? [paths.learningCourse(p.id, R.id), C.reader.backCourse]
    : d.from === 'explore' ? [lesson, C.reader.backLesson]
      : [paths.withQuery(lesson, { tab: d.from }), fill(C.reader.backTab, { tab: C.lesson.tabs[d.from] })];
  const drawn = file.text === undefined ? unavailable(file)
    : language.kind === 'document' ? documentBody(d, /** @type {any} */ (file))
      : html`<section class="wb-ls-panel wb-ls-code wb-ls-file" aria-label="${C.reader.code}">
        <div class="wb-ls-code-head">${icon('file', 'wb-i-sm')}<b>${file.name}</b><span class="wb-grow"></span><span class="wb-ls-meta">${C.reader.languages[language.id] ?? language.id}</span></div>
        <div class="wb-ls-code-body">${editor(file.name, language, fileLines(/** @type {any} */ (file)), { anchor: true })}</div>
      </section>`;
  const body = html`
    <div class="wb-page-head"><div>${kicker('file', C.kickers.source)}<h1>${file.name}</h1><p class="wb-lede"><code>${file.path}</code></p></div></div>
    <nav class="wb-ls-reader-bar" aria-label="${C.reader.navigation}"><a class="wb-btn wb-btn-ghost" href="${backHref}">${backText}</a><code class="wb-ls-meta" aria-label="${C.reader.revision}">${R.source.revision.slice(0, 12)}</code></nav>
    <div class="wb-ls-provenance">${reasoning(C.reader.provenance, pairs([[C.reader.repository, html`<code>${R.source.repository}</code>`], [C.reader.commit, html`<code>${R.source.revision}</code>`], [C.reader.digest, html`<code>${file.digest.replace(/^sha256:/, '')}</code>`]]))}</div>
    ${drawn}`;
  return frame(ctx, { screen: 'source', entry: 'course', inside: true, glyph: 'file', title: file.name, body });
}

/* ------------------------------------------------------------------ the lesson */

/** The lesson's tabs, in order: one each, Explore on the lesson's own path. */
const TABS = /** @type {const} */ ([['explore', 'inspect'], ['predict', 'hypothesis'], ['compare', 'comparison'], ['explain', 'explanation'], ['check', 'question']]);

/** @param {PageContext} ctx */
export function lessonPage(ctx) {
  const d = /** @type {any} */ (ctx.data);
  const p = d.project;
  const R = K.course;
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
  /** @param {string[]} ids @param {string} context */
  const code = (ids, context) => reveal(d, ids, context);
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
      <section id="wb-ls-explore" aria-labelledby="wb-ls-explore-h">
        <div class="wb-section-h"><h2 id="wb-ls-explore-h">${C.lesson.explore.heading}</h2>${textLink(reader(L.file, L.sections[0].ranges[0].first), C.lesson.explore.full)}</div>
        <div class="wb-ls-source">
          <div class="wb-ls-panel wb-ls-code">
            <div class="wb-ls-code-head">${icon('file', 'wb-i-sm')}<b>${file.name}</b><code>${R.source.revision.slice(0, 7)}</code></div>
            <div class="wb-ls-code-body">${lines ? L.sections.map((/** @type {any} */ s) => html`<section>
              <h3>${s.title}</h3>
              <pre tabindex="0" aria-label="${fill(C.lesson.explore.excerpt, { section: s.title })}"><code>${s.ranges.map((/** @type {any} */ r, /** @type {number} */ i) => html`${i > 0 && s.ranges[i - 1].last + 1 < r.first ? gap : ''}${lines.slice(r.first - 1, r.last).map((tokens, k) => sourceLine(r.first + k, tokens, language, { withTerms: true }))}`)}</code></pre>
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
            <div class="wb-ls-track"><p class="wb-ls-meta">${C.lesson.compare.written}</p><p>${codeText(s.written)}</p>${code(s.code.written, fill(C.lesson.compare.writtenLane, { step: s.title }))}</div>
            <div class="wb-ls-track"><p class="wb-ls-meta">${C.lesson.compare.hypothetical}</p><p>${codeText(s.hypothetical)}</p>${code(s.code.hypothetical, fill(C.lesson.compare.hypotheticalLane, { step: s.title }))}</div>
          </div>
          <p class="wb-ls-why">${codeText(s.why)}</p>
        </li>`;
      })}</ol>`, C.lesson.compare.note)}
      ${section(C.lesson.compare.profiles, html`<div class="wb-ls-panel">${titled(L.compare.profiles.items)}${code(L.compare.profiles.code, C.lesson.compare.profilesCode)}</div>`, fill(C.lesson.compare.profilesNote, { n: String(L.compare.profiles.items.length) }))}
      ${section(C.lesson.compare.schedules, html`<div class="wb-ls-stack">${L.compare.schedules.map((/** @type {any} */ s, /** @type {number} */ i) => disclosure(s.title, html`${pairs([[C.lesson.compare.outcome, s.outcome], [C.lesson.compare.capture, s.evidence]])}${code(s.code, s.title)}`, { group: 'failure-window', open: i === 0 }))}</div>`)}`,
    explain: () => section(C.lesson.explain.heading, html`<div class="wb-ls-panel wb-ls-stack">
      <label class="wb-ls-question" for="wb-ls-recall">${L.explain.question}</label>
      <textarea id="wb-ls-recall" rows="5" placeholder="${C.lesson.explain.placeholder}"></textarea>
      <p class="wb-field-hint">${C.lesson.explain.notKept}</p>
      ${disclosure(C.lesson.explain.criteria, html`<p>${L.explain.criteria}</p>${code(L.explain.code, C.lesson.explain.criteriaCode)}`)}
    </div>`),
    check: () => html`${section(C.lesson.check.heading, exercise({ id: 'wb-ls-check', action: base, fields: { tab: 'check' }, exercise: L.check, chosen: d.answered?.choice, code }), C.lesson.check.note)}
      ${section(C.lesson.check.limits, html`<div class="wb-ls-panel wb-ls-stack">
        <ul class="wb-ls-bullets">${L.check.limits.items.map((/** @type {string} */ x) => html`<li>${x}</li>`)}</ul>
        <div class="wb-ls-sources">${L.check.limits.tests.map((/** @type {any} */ t) => textLink(reader(t.path, t.line), t.label))}</div>
        ${code(L.check.limits.code, C.lesson.check.limitsCode)}
      </div>`)}
      ${section(C.lesson.check.choices, html`<div class="wb-ls-panel">${titled(L.check.choices)}</div>`)}
      ${section(C.lesson.check.evidence, html`<div class="wb-ls-panel wb-ls-stack"><p>${L.check.plan.text}</p>
        <label class="wb-ls-field-label" for="wb-ls-plan">${C.lesson.check.plan}</label><textarea id="wb-ls-plan" rows="4" placeholder="${C.lesson.check.placeholder}"></textarea>
        <p class="wb-field-hint">${C.lesson.check.notKept}</p>
        ${code(L.check.plan.code, C.lesson.check.planCode)}
      </div>`)}`,
  };
  const forward = d.tab === 'check' ? button(paths.learningCases(p.id), C.lesson.check.practice, true) : near(1);
  const back = d.tab === 'explore' ? button(paths.learningCourse(p.id, R.id), C.lesson.outline) : near(-1);
  const body = html`${header}${bodies[d.tab]()}${onward(back, forward)}`;
  return frame(ctx, { screen: 'lesson', entry: 'course', inside: true, glyph: 'inspect', title: L.title, body });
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
