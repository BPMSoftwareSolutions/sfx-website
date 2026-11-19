import { html } from '../../../src/lib/html.js';
import { icon } from '../../../src/views/workbench/icons.js';
import { editorBlock, sourceLines } from './source-editor.mjs';

export function lessonCodeReveals({ reader, lessonCode, activities, material }) {
  if (lessonCode.prediction.answers.length !== activities.prediction.answers.length ||
      lessonCode.assessment.answers.length !== activities.assessment.answers.length ||
      lessonCode.comparison.length !== activities.steps.length ||
      lessonCode.schedules.length !== material.lab.windows.length) {
    throw new Error('Every declared answer, comparison step and failure schedule needs code evidence.');
  }

  const blocks = new Map(Object.entries(lessonCode.snippets).map(([id, snippet]) => {
    if (snippet.kind === 'pinned') {
      const source = reader.get(snippet.path);
      const { first, last } = snippet;
      if (first > last || last > source.lines.length || last - first >= 24) {
        throw new Error('Invalid code evidence range: ' + id);
      }
      return [id, {
        title: source.name + ' · ' + first + '–' + last,
        label: 'Pinned source',
        revision: source.revision,
        href: reader.href(snippet.path, '#L' + first),
        note: snippet.note,
        editor: editorBlock(source.name + ', lines ' + first + ' to ' + last, source.language,
          source.lines.slice(first - 1, last), { firstLine: first, contextForLine: source.contextForLine }),
      }];
    }

    const language = reader.languages.get(snippet.language);
    if (!language?.grammar) throw new Error('Missing editor grammar for code example: ' + id);
    return [id, {
      title: snippet.title,
      label: snippet.label,
      note: snippet.note,
      editor: editorBlock(snippet.title, language, sourceLines(snippet.lines.join('\n'), language)),
    }];
  }));

  function figure(id) {
    const block = blocks.get(id);
    if (!block) throw new Error('Unknown code evidence reference: ' + id);
    return html`<figure class="ls-code-evidence" data-code-evidence="${id}">
      <figcaption class="ls-code-evidence-meta">
        <span class="ls-meta">${block.label}</span>
        ${block.href
          ? html`<a class="ls-text-link" href="${block.href}">${block.title}${icon('arrow-right', 'wb-i-xs')}</a><code class="ls-meta">${block.revision.slice(0, 7)}</code>`
          : html`<b>${block.title}</b>`}
      </figcaption>
      <p>${block.note}</p>
      <div class="ls-panel ls-code-panel ls-file-editor"><div class="ls-code-body">${block.editor}</div></div>
    </figure>`;
  }

  return (references, context) => html`<details class="ls-rationale ls-code-reveal">
    <summary>${icon('chev-right', 'wb-i-xs')}<span>Reveal code${context && html`<span class="visually-hidden"> for ${context}</span>`}</span></summary>
    <div class="ls-code-reveal-body">${references.map(figure)}</div>
  </details>`;
}
