import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { posix } from 'node:path';
import { html, raw } from '../../../src/lib/html.js';
import { renderMarkdown } from '../../../src/lib/markdown.js';
import { icon } from '../../../src/views/workbench/icons.js';
import { editorBlock, editorLanguage, sourceLines } from './source-editor.mjs';

const entities = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" };

export function sourceReader({ checkout, course, settings, sourcePaths, hints }) {
  const { repository, revision } = course.source;
  const languages = new Map(Object.entries(settings.languages).map(([id, profile]) => [id, editorLanguage(id, profile, hints)]));
  const formats = new Map([...languages.values()].flatMap((language) => language.extensions.map((extension) => [extension, language])));
  const documents = new Map();
  const names = new Set();
  for (const path of new Set(sourcePaths)) {
    // The catalog names the exact, bounded set of files. A browser URL never selects a Git path or revision for the builder.
    if (path.split('/').some((segment) => !/^[A-Za-z0-9_][A-Za-z0-9._-]*$/.test(segment))) {
      throw new Error('Invalid course source path: ' + path);
    }
    const bytes = execFileSync('git', ['-C', checkout, 'show', revision + ':' + path], { maxBuffer: settings.maxBytes });
    const source = new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/\r\n?/g, '\n');
    const name = posix.basename(path);
    const filename = 'source/' + name + '.html';
    if (names.has(filename.toLowerCase())) throw new Error('Source page name collision: ' + path);
    names.add(filename.toLowerCase());
    const language = formats.get(posix.extname(path)) ?? languages.get('plain');
    const document = {
      name, path, filename, language, source, revision, repository,
      digest: createHash('sha256').update(bytes).digest('hex'),
      lines: sourceLines(source, language),
    };
    document.contextForLine = hints?.contextFor(document);
    documents.set(path, document);
  }
  const get = (path) => {
    const document = documents.get(path);
    if (!document) throw new Error('Course did not declare a reader for ' + path);
    return document;
  };
  const href = (path, fragment = '') => get(path).filename + fragment;
  const exampleLanguages = settings.examples.map(({ language }) => language);
  if (new Set(exampleLanguages).size !== exampleLanguages.length ||
      settings.examples.some((entry) => formats.get(posix.extname(entry.filename))?.id !== entry.language)) {
    throw new Error('Source examples need unique, matching language profiles.');
  }
  const testReferences = settings.testReferences.map(({ path, line, label }) => {
    if (line > get(path).lines.length) throw new Error('Missing course source line: ' + path + ':' + line);
    return { path, label, href: href(path, '#L' + line) };
  });
  return { documents, languages, get, href, testReferences, examples: settings.examples };
}

function fileEditor(document) {
  return html`<section class="ls-panel ls-code-panel ls-file-editor" aria-label="Source code">
    <div class="ls-code-head">${icon('file', 'wb-i-sm')}<b>${document.name}</b><span class="wb-grow"></span><span class="ls-meta">${document.language.label}</span></div>
    <div class="ls-code-body">${editorBlock(document.name, document.language, document.lines, { anchor: true, contextForLine: document.contextForLine })}</div>
  </section>`;
}

function documentBody(document, reader) {
  const { repository, revision } = document;
  const sameRevision = 'https://github.com/' + repository + '/blob/' + revision + '/';
  // Markdown has already been escaped by the site's renderer. Rewrite only rendered anchors; known source
  // files stay in the reader, and other repository links show their text.
  const content = renderMarkdown(document.source, { anchorPrefix: 'doc-' }).toString()
    .replace(/<a href="(https:\/\/github\.com\/[^"]+)" rel="noopener noreferrer">([\s\S]*?)<\/a>/g, (_, href, label) => {
      const url = new URL(href);
      if (!url.href.startsWith(sameRevision)) return label;
      const target = reader.documents.get(url.pathname.split('/').slice(4).join('/'));
      if (!target) return label;
      const fragment = /^#L[1-9][0-9]*$/.test(url.hash) ? url.hash : '';
      return html`<a href="${posix.basename(target.filename) + fragment}">${raw(label)}</a>`.toString();
    })
    .replace(/<pre class="code-block"(?: data-lang="([a-zA-Z0-9_+#.-]+)")?><code>([\s\S]*?)<\/code><\/pre>/g, (_, alias, text) => {
      const id = { js: 'javascript', node: 'javascript', ts: 'typescript', py: 'python', cs: 'csharp', sh: 'bash', shell: 'bash', ps1: 'powershell', xml: 'markup' }[alias] ?? alias;
      const language = reader.languages.get(id) ?? reader.languages.get('plain');
      const source = text.replace(/&(amp|lt|gt|quot|#39);/g, (entity) => entities[entity]);
      return html`<div class="ls-panel ls-code-panel ls-file-editor"><div class="ls-code-body">${editorBlock(
        language.label, language, sourceLines(source, language))}</div></div>`.toString();
    });
  return html`<article class="prose ls-source-document">${raw(content)}</article>`;
}

export function sourcePage(document, reader, lessonPath, analysisFile) {
  const jumpBack = document.path === lessonPath ? ['../lesson.html', 'Back to lesson'] :
    reader.testReferences.some(({ path }) => path === document.path) ? ['../assessment.html', 'Back to Check'] :
      ['../course.html', 'Back to course'];
  return html`
    <div class="wb-page-head"><div>
      <p class="wb-kicker">${icon('file', 'wb-i-xs')}Course source</p>
      <h1>${document.name}</h1>
      <p class="wb-lede"><code>${document.path}</code></p>
    </div></div>
    <nav class="ls-reader-toolbar" aria-label="Source navigation">
      <div class="wb-row">
        <a class="wb-btn wb-btn-ghost" href="${jumpBack[0]}">${jumpBack[1]}</a>
        <a class="wb-btn wb-btn-ghost" href="${analysisFile ?? '#analysis-unavailable'}">Analyze code</a>
      </div>
      <code class="ls-meta" aria-label="Pinned revision">${document.revision.slice(0, 12)}</code>
    </nav>${analysisFile ? '' : html`
    <section id="analysis-unavailable" tabindex="-1" class="ls-panel ls-analysis-unavailable">
      <h2>Analysis unavailable</h2><p>There’s no investigation for this file yet. You can read the source below.</p>
    </section>`}
    <div class="ls-source-meta ls-stack">
      <details class="ls-rationale"><summary>About this source</summary>
        <dl class="ls-pairs"><div><dt>Repository</dt><dd><code>${document.repository}</code></dd></div><div><dt>Commit</dt><dd><code>${document.revision}</code></dd></div><div><dt>SHA-256</dt><dd><code>${document.digest}</code></dd></div></dl>
      </details>
    </div>
    ${document.language.id === 'markdown' ? documentBody(document, reader) : fileEditor(document)}
  `;
}

export function editorExamples(reader) {
  return html`
    <div class="wb-page-head"><div><p class="wb-kicker">${icon('learning', 'wb-i-xs')}Source editor</p>
      <h1>Language examples</h1><p class="wb-lede">Read the same receipt-handling example in each language.</p>
    </div></div>
    <nav class="wbm-tabs ls-tabs" aria-label="Example languages">
      ${reader.examples.map(({ language }) => html`<a class="wbm-tab" href="#sample-${language}">${reader.languages.get(language).label}</a>`)}
    </nav>
    ${reader.examples.map((example) => {
      const language = reader.languages.get(example.language);
      return html`<section id="sample-${language.id}"><div class="wb-section-h"><h2>${language.label}</h2></div>
        ${fileEditor({ name: example.filename, language, lines: sourceLines(example.lines.join('\n'), language) })}
      </section>`;
    })}
  `;
}
