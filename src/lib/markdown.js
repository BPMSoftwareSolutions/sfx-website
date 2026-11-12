// @ts-check
/**
 * Markdown for CMS article bodies (Ring 0, pure). A deliberate subset, rendered to escaped HTML: the source
 * can never inject markup, because raw HTML is never passed through and every text run is escaped.
 *
 *   blocks   ATX headings (# renders as h2, ## as h3 ... so the page keeps its single h1), with id anchors;
 *            paragraphs (hard breaks: two trailing spaces or a trailing backslash); fenced code blocks
 *            (``` or ~~~, language in data-lang); blockquotes; ordered and unordered lists, nested by
 *            indentation; GFM tables; horizontal rules; and the line directive `::video[<YouTube id>]`.
 *   inline   *em* / _em_, **strong** / __strong__, `code`, [links](url), <https://autolinks>,
 *            images ![alt](media:<24-hex media id>), backslash escapes.
 *
 * Links: internal paths (/...) and in-page anchors (#...) as they are; https:// links get
 * rel="noopener noreferrer"; any other scheme renders as plain text. Images and videos are resolved by the
 * caller (`image`, `video`): an unknown media id renders nothing. Output never carries style attributes,
 * event handlers or scripts (the CSP would refuse them), and its only class names are fixed ones
 * (code-block, table-scroll, md-table), so the stylesheet styles everything it can produce.
 */
import { SafeHtml, escapeHtml } from './html.js';

/**
 * @typedef {Object} MarkdownOptions
 * @property {(id: string, alt: string) => SafeHtml | string | null | undefined} [image]  a media image; null to omit
 * @property {(id: string) => SafeHtml | string | null | undefined} [video]              a `::video[id]` line; null to omit
 * @property {Iterable<string>} [reservedIds]   ids the surrounding page already uses (heading anchors avoid them)
 * @property {string} [anchorPrefix]   isolates heading IDs and local fragment links within the surrounding content
 */

const FENCE = /^ {0,3}(`{3,}|~{3,})\s*([A-Za-z0-9_+#.-]{0,30})\s*$/;
const VIDEO = /^ {0,3}::video\[([A-Za-z0-9_-]{11})\]\s*$/;
const HEADING = /^ {0,3}(#{1,6})[ \t]+(.+?)[ \t]*#*[ \t]*$/;
const RULE = /^ {0,3}(?:(?:-[ \t]*){3,}|(?:\*[ \t]*){3,}|(?:_[ \t]*){3,})$/;
const QUOTE = /^ {0,3}>[ ]?(.*)$/;
const ITEM = /^( *)([-*+]|\d{1,9}[.)])[ \t]+(.*)$/;
const TABLE_DIVIDER = /^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)*\|?\s*$/;
const STANDALONE_IMAGE = /^\s*!\[[^\]\n]*\]\(\s*media:[a-f0-9]{24}\s*\)\s*$/;

/**
 * Render Markdown to HTML.
 * @param {string} source
 * @param {MarkdownOptions} [opts]
 * @returns {SafeHtml}
 */
export function renderMarkdown(source, opts = {}) {
  const lines = String(source ?? '').replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n');
  const ids = new Set(opts.reservedIds ?? []);
  const anchorPrefix = opts.anchorPrefix?.replace(/[^A-Za-z0-9_-]/g, '') ?? '';
  return new SafeHtml(blocks(lines, { ...opts, anchorPrefix, ids, headingCounts: new Map() }, 0).join('\n'));
}

/**
 * Plain text of a Markdown source (no markup, single spaces): feed summaries and snippets.
 * @param {string} source
 */
export function markdownText(source) {
  return String(source ?? '')
    .replace(/^ {0,3}(`{3,}|~{3,}).*$/gm, '')
    .replace(/^ {0,3}::video\[[^\]]*\]\s*$/gm, '')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_`|~\\-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** @typedef {MarkdownOptions & {ids: Set<string>, headingCounts: Map<string, number>}} Ctx */

// Bound the stack used by lists, quotes, emphasis and link text. The deepest source remains escaped text.
const MAX_NESTING = 32;

/**
 * @param {string[]} lines
 * @param {Ctx} ctx
 * @param {number} depth
 * @returns {string[]}
 */
function blocks(lines, ctx, depth) {
  if (depth >= MAX_NESTING) return [`<p>${escapeHtml(lines.join('\n'))}</p>`];
  /** @type {string[]} */
  const out = [];
  let i = 0;
  /** @type {string[]} */
  let para = [];
  const flush = () => {
    // An image alone in its paragraph is a block of its own (a figure never sits inside a <p>).
    if (para.length === 1 && STANDALONE_IMAGE.test(para[0])) out.push(inline(para[0].trim(), ctx));
    else if (para.length) out.push(`<p>${paragraph(para, ctx)}</p>`);
    para = [];
  };

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      flush();
      i++;
      continue;
    }

    const fence = FENCE.exec(line);
    if (fence) {
      flush();
      const marker = fence[1];
      const closing = new RegExp(`^ {0,3}\\${marker[0]}{${marker.length},}\\s*$`);
      const body = [];
      i++;
      while (i < lines.length && !closing.test(lines[i])) body.push(lines[i++]);
      i++; // the closing fence (or the end of the input)
      const lang = fence[2] ? ` data-lang="${escapeHtml(fence[2].toLowerCase())}"` : '';
      out.push(`<pre class="code-block"${lang}><code>${escapeHtml(body.join('\n'))}</code></pre>`);
      continue;
    }

    const video = VIDEO.exec(line);
    if (video) {
      flush();
      const rendered = ctx.video?.(video[1]);
      if (rendered) out.push(String(rendered));
      i++;
      continue;
    }

    const heading = HEADING.exec(line);
    if (heading) {
      flush();
      const level = Math.min(6, heading[1].length + 1);
      const text = heading[2];
      out.push(`<h${level} id="${anchor(text, ctx)}">${inline(text, ctx)}</h${level}>`);
      i++;
      continue;
    }

    if (RULE.test(line)) {
      flush();
      out.push('<hr>');
      i++;
      continue;
    }

    if (QUOTE.test(line)) {
      flush();
      const inner = [];
      while (i < lines.length && lines[i].trim() && QUOTE.test(lines[i])) {
        inner.push(/** @type {RegExpExecArray} */ (QUOTE.exec(lines[i]))[1]);
        i++;
      }
      out.push(`<blockquote>\n${blocks(inner, ctx, depth + 1).join('\n')}\n</blockquote>`);
      continue;
    }

    // A line like "2019. was a year" inside a paragraph is text, not a list (only "1." may interrupt one).
    if (ITEM.test(line) && !(para.length && /^\s*\d/.test(line) && !/^\s*1[.)]/.test(line))) {
      flush();
      const { html, next } = list(lines, i, ctx, depth);
      out.push(html);
      i = next;
      continue;
    }

    if (line.includes('|') && i + 1 < lines.length && TABLE_DIVIDER.test(lines[i + 1])) {
      flush();
      const { html, next } = table(lines, i, ctx);
      out.push(html);
      i = next;
      continue;
    }

    para.push(line);
    i++;
  }
  flush();
  return out;
}

/**
 * A list starting at `start`: items at the first item's indentation, each item's content being its first
 * line plus the following lines indented deeper (parsed as blocks, so lists nest).
 * @param {string[]} lines @param {number} start @param {Ctx} ctx @param {number} depth
 */
function list(lines, start, ctx, depth) {
  const first = /** @type {RegExpExecArray} */ (ITEM.exec(lines[start]));
  const indent = first[1].length;
  const ordered = /\d/.test(first[2]);
  const startNumber = ordered ? parseInt(first[2], 10) : 1;
  /** @param {RegExpExecArray | null} m */
  const sibling = (m) => Boolean(m && m[1].length === indent && /\d/.test(m[2]) === ordered);
  /** @type {string[][]} */
  const items = [];
  let loose = false;
  let i = start;
  while (i < lines.length) {
    const m = ITEM.exec(lines[i]);
    if (sibling(m)) {
      items.push([/** @type {RegExpExecArray} */ (m)[3]]);
      i++;
      continue;
    }
    const current = items[items.length - 1];
    if (!lines[i].trim()) {
      // A blank line continues the list only when more of it (deeper content or another item) follows.
      let j = i + 1;
      while (j < lines.length && !lines[j].trim()) j++;
      if (j >= lines.length) break;
      if (!sibling(ITEM.exec(lines[j])) && leading(lines[j]) <= indent) break;
      loose = true;
      for (let k = i; k < j; k++) current.push('');
      i = j;
      continue;
    }
    if (leading(lines[i]) > indent) {
      current.push(lines[i].slice(Math.min(leading(lines[i]), indent + 2)));
      i++;
      continue;
    }
    // A lazy continuation line of the item's paragraph (anything that does not start a new block).
    if (!ITEM.test(lines[i]) && !FENCE.test(lines[i]) && !HEADING.test(lines[i]) && !QUOTE.test(lines[i]) && !RULE.test(lines[i]) && !VIDEO.test(lines[i])) {
      current.push(lines[i]);
      i++;
      continue;
    }
    break;
  }
  const tag = ordered ? 'ol' : 'ul';
  const startAttr = ordered && startNumber !== 1 ? ` start="${startNumber}"` : '';
  const rendered = items.map((content) => {
    const inner = blocks(content, ctx, depth + 1);
    // A tight item holding a paragraph renders its text without the <p>.
    if (!loose && inner.length && inner[0].startsWith('<p>')) inner[0] = inner[0].slice(3, -4);
    return `<li>${inner.join('\n')}</li>`;
  });
  return { html: `<${tag}${startAttr}>\n${rendered.join('\n')}\n</${tag}>`, next: i };
}

/** @param {string} line */
function leading(line) {
  return /** @type {RegExpExecArray} */ (/^ */.exec(line))[0].length;
}

/**
 * A GFM table: header row, divider, then body rows until a blank line or a line without a pipe.
 * Column alignment is not rendered (it would need style attributes).
 * @param {string[]} lines @param {number} start @param {Ctx} ctx
 */
function table(lines, start, ctx) {
  const head = cells(lines[start]);
  let i = start + 2;
  /** @type {string[][]} */
  const rows = [];
  while (i < lines.length && lines[i].trim() && lines[i].includes('|')) rows.push(cells(lines[i++]));
  const width = head.length;
  const row = (/** @type {string[]} */ r, /** @type {'th'|'td'} */ tag) =>
    `<tr>${Array.from({ length: width }, (_, k) => `<${tag}${tag === 'th' ? ' scope="col"' : ''}>${inline(r[k] ?? '', ctx)}</${tag}>`).join('')}</tr>`;
  const body = rows.length ? `\n<tbody>\n${rows.map((r) => row(r, 'td')).join('\n')}\n</tbody>` : '';
  return { html: `<div class="table-scroll"><table class="md-table">\n<thead>\n${row(head, 'th')}\n</thead>${body}\n</table></div>`, next: i };
}

/** Cells of a table row: split on unescaped pipes; outer pipes are optional. @param {string} line */
function cells(line) {
  const trimmed = line.trim().replace(/^\|/, '').replace(/(?<!\\)\|$/, '');
  return trimmed.split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
}

/**
 * A paragraph's lines, with hard breaks where a line ends in two spaces or a backslash.
 * @param {string[]} lines @param {Ctx} ctx
 */
function paragraph(lines, ctx) {
  return lines
    .map((l, k) => {
      const last = k === lines.length - 1;
      const hard = !last && (/ {2,}$/.test(l) || /\\$/.test(l));
      const text = hard ? l.trim().replace(/\\$/, '') : l.trim();
      return inline(text, ctx) + (hard ? '<br>' : '');
    })
    .join('\n');
}

/** Heading anchor: lowercase words joined by hyphens, unique on the page. @param {string} text @param {Ctx} ctx */
function anchor(text, { ids, anchorPrefix, headingCounts }) {
  const slug =
    text
      .toLowerCase()
      .replace(/[`*_[\]()!\\]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60)
      .replace(/-+$/, '') || 'section';
  const base = (anchorPrefix ?? '') + slug;
  let id = base;
  let next = headingCounts.get(base) ?? 2;
  while (ids.has(id)) id = `${base}-${next++}`;
  headingCounts.set(base, next);
  ids.add(id);
  return id;
}

const ESCAPABLE = /[\\`*_{}[\]()#+\-.!<>|~]/;

/**
 * Inline Markdown to escaped HTML.
 * @param {string} src @param {Ctx} ctx @param {number} [depth]
 * @returns {string}
 */
function inline(src, ctx, depth = 0) {
  if (depth >= MAX_NESTING) return escapeHtml(src);
  const brackets = src.includes('](') ? linkBrackets(src) : null;
  // Searching repeatedly for a closing delimiter can revisit the same source. Keep the
  // work for unmatched emphasis proportional to the length of the text.
  const emphasisSearch = { remaining: 4 * src.length };
  let out = '';
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    const rest = src.slice(i);

    if (c === '\\' && i + 1 < src.length && ESCAPABLE.test(src[i + 1])) {
      out += escapeHtml(src[i + 1]);
      i += 2;
      continue;
    }

    if (c === '`') {
      const run = /** @type {RegExpExecArray} */ (/^`+/.exec(rest))[0];
      const end = src.indexOf(run, i + run.length);
      if (end > -1) {
        const code = src.slice(i + run.length, end).replace(/^ (.+) $/, '$1');
        out += `<code>${escapeHtml(code)}</code>`;
        i = end + run.length;
        continue;
      }
      out += escapeHtml(run);
      i += run.length;
      continue;
    }

    if (c === '!' && src[i + 1] === '[') {
      const m = /^!\[([^\]\n]*)\]\(\s*media:([a-f0-9]{24})\s*\)/.exec(rest);
      if (m) {
        const rendered = ctx.image?.(m[2], m[1]);
        if (rendered) out += String(rendered);
        i += m[0].length;
        continue;
      }
    }

    if (c === '[' && brackets?.has(i)) {
      const link = matchLink(src, i, /** @type {number} */ (brackets.get(i)));
      if (link) {
        const text = inline(link.text, ctx, depth + 1);
        out += linkHtml(link.url, text, ctx.anchorPrefix) ?? text;
        i = link.end;
        continue;
      }
    }

    if (c === '<') {
      const m = /^<(https:\/\/[^\s<>"']+)>/.exec(rest);
      if (m) {
        out += linkHtml(m[1], escapeHtml(m[1])) ?? escapeHtml(m[0]);
        i += m[0].length;
        continue;
      }
    }

    if (c === '*' || c === '_') {
      const em = emphasis(src, i, ctx, depth, emphasisSearch);
      if (em) {
        out += em.html;
        i = em.end;
        continue;
      }
      // An unmatched delimiter run is text.
      const run = /** @type {RegExpExecArray} */ (/^[*_]+/.exec(rest))[0];
      out += escapeHtml(run);
      i += run.length;
      continue;
    }

    out += escapeHtml(c);
    i++;
  }
  return out;
}

/** Balanced link brackets, found once rather than scanning a long unmatched line at every opener. @param {string} src */
function linkBrackets(src) {
  /** @type {Map<number, number>} */
  const closing = new Map();
  /** @type {number[]} */
  const opening = [];
  for (let i = 0; i < src.length; i++) {
    if (src[i] === '\\') i++;
    else if (src[i] === '[') opening.push(i);
    else if (src[i] === ']' && opening.length) {
      const start = opening.pop();
      if (src[i + 1] === '(') closing.set(start, i);
    }
  }
  return closing;
}

/** `[text](url "optional title")` with balanced brackets in the text. @param {string} src @param {number} start @param {number} close */
function matchLink(src, start, close) {
  const m = /^\(\s*([^\s()<>]+)(?:\s+"[^"]*")?\s*\)/.exec(src.slice(close + 1));
  if (!m) return null;
  return { text: src.slice(start + 1, close), url: m[1], end: close + 1 + m[0].length };
}

/**
 * An anchor for an allowed URL, or null (the caller renders the text alone).
 * @param {string} url @param {string} textHtml already-escaped link text
 * @param {string} [anchorPrefix]
 */
function linkHtml(url, textHtml, anchorPrefix = '') {
  if (/^#[A-Za-z0-9_-]+$/.test(url)) url = '#' + anchorPrefix + url.slice(1);
  if (/^\/(?!\/)[^\s"'<>\\]*$/.test(url) || /^#[A-Za-z0-9_-]+$/.test(url)) return `<a href="${escapeHtml(url)}">${textHtml}</a>`;
  if (/^https:\/\/[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+(?::[0-9]{1,5})?(?:[/?#][^\s"'<>\\]*)?$/.test(url)) {
    return `<a href="${escapeHtml(url)}" rel="noopener noreferrer">${textHtml}</a>`;
  }
  return null;
}

/**
 * Emphasis or strong emphasis opening at `start`: the same delimiter run closes it. Underscores never
 * open or close inside a word (snake_case stays text).
 * @param {string} src @param {number} start @param {Ctx} ctx @param {number} depth
 * @param {{remaining: number}} search
 */
function emphasis(src, start, ctx, depth, search) {
  const ch = src[start];
  const run = src.startsWith(ch.repeat(2), start) ? 2 : 1;
  const delim = ch.repeat(run);
  const after = src[start + run];
  if (!after || /\s/.test(after)) return null;
  if (ch === '_' && start > 0 && /[A-Za-z0-9]/.test(src[start - 1])) return null;
  let k = start + run;
  while (search.remaining > 0) {
    const next = src.indexOf(delim, k);
    if (next === -1) {
      search.remaining -= src.length - k;
      return null;
    }
    search.remaining -= next + run - k;
    k = next;
    const before = src[k - 1];
    const afterClosing = src[k + run];
    const closes = k > start + run && !/\s/.test(before) && !(ch === '_' && afterClosing && /[A-Za-z0-9]/.test(afterClosing)) && !(run === 1 && afterClosing === ch);
    if (closes) {
      const tag = run === 2 ? 'strong' : 'em';
      return { html: `<${tag}>${inline(src.slice(start + run, k), ctx, depth + 1)}</${tag}>`, end: k + run };
    }
    k += run;
  }
  return null;
}
