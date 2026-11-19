import { html } from '../../../src/lib/html.js';
import { icon } from '../../../src/views/workbench/icons.js';

export const analysisLenses = [
  ['explain', 'Explain', 'explanation'],
  ['smells', 'Code smells', 'finding'],
  ['solid', 'SOLID', 'layers'],
  ['quality', 'Quality', 'checklist'],
  ['refactor', 'Refactor', 'comparison'],
];

const findingKinds = {
  observed: 'Observed fact',
  concern: 'Candidate concern',
  tradeoff: 'Accepted trade-off · review example',
  unproven: 'Proof needed',
};

const headings = [
  'What happens when you approve a request?', 'What would you flag in review?', 'Which SOLID principles apply here?',
  'What do the tests tell us?', 'Which version would you keep?',
];

export function codeAnalysisPage({ document, analysis, revealCode }) {
  const panel = (title, body, status, id) => html`
    <article class="ls-panel ls-stack" data-analysis-item="${id}">
      ${status && html`<p class="ls-meta">${status}</p>`}
      <h3>${title}</h3>${body}
    </article>`;
  const trace = (entry, status) => panel(entry.title,
    html`<p>${entry.text}</p>${revealCode(entry.code, entry.title)}`, status, 'evidence');
  const section = (index, body) => html`<section id="${analysisLenses[index][0]}" tabindex="-1" class="ls-analysis-section">
    <div class="wb-section-h"><h2>${headings[index]}</h2></div>${body}
  </section>`;
  const { alternatives, dimensions } = analysis;

  return html`
    <div class="wb-page-head"><div>
      <p class="wb-kicker">${icon('inspect', 'wb-i-xs')}Analyze code</p>
      <h1>${document.name} · ${analysis.subject.symbol}</h1>
      <p class="wb-lede">${analysis.objective}</p>
    </div></div>
    <nav class="ls-reader-toolbar" aria-label="Analysis source">
      <a class="wb-btn wb-btn-ghost" href="${document.name}.html#L${analysis.subject.line}">Back to source</a>
      <span class="ls-meta">Pinned source · <code>${document.revision.slice(0, 12)}</code></span>
    </nav>
    <nav class="wbm-tabs ls-tabs ls-analysis-nav" aria-label="Analysis views">${analysisLenses.map(([id, label, glyph]) =>
      html`<a class="wbm-tab" href="#${id}">${icon(glyph, 'wb-i-sm')}<span>${label}</span></a>`)}</nav>

    ${section(0, html`
      <div class="wb-note wb-note-quiet">${icon('contract', 'wb-i-sm')}<p><strong>What the service has to guarantee</strong><br>${analysis.invariant}</p></div>
      <ol class="ls-analysis-trace ls-stack" aria-label="Approval protocol">
        ${analysis.flow.map((entry) => html`<li>${trace(entry)}</li>`)}
      </ol>`)}

    ${section(1, html`<div class="ls-stack">
      ${analysis.findings.map((item) => panel(item.title, html`<p>${item.text}</p>
        ${revealCode(item.code, item.title)}
        ${item.kind === 'concern' && html`<a class="ls-text-link" href="#refactor">Compare refactoring options ${icon('arrow-right', 'wb-i-xs')}</a>`}
      `, findingKinds[item.kind], item.kind))}
      <p class="wb-muted">We haven’t run the proposed test here. To call this a verified defect, reproduce a case where the Host gets the request before the claim commits.</p>
    </div>`)}

    ${section(2, html`<div class="ls-stack">${analysis.solid.map((item) => panel(item.letter + ' · ' + item.label,
      html`<p><strong>${item.question}</strong></p><p>${item.judgment}</p>
        ${revealCode(item.code, item.label)}`, item.status, item.letter.toLowerCase()))}</div>`)}

    ${section(3, html`<div class="ls-stack">
      ${analysis.proof.map((entry) => trace(entry,
        entry.kind === 'test-source' ? 'Test source · run not recorded' : 'Proposed controlled test'))}
    </div>`)}

    ${section(4, html`
      <div class="ls-analysis-options">
        ${alternatives.map((item) => panel(item.title, html`<p>${item.summary}</p>
          ${revealCode(item.code, item.title)}`, item.nature, item.id))}
      </div>
      <div class="wb-out-md table-scroll ls-analysis-matrix" tabindex="0" role="region" aria-label="Refactor comparison">
        <table class="md-table">
          <thead><tr><th scope="col">Dimension</th>${alternatives.map((item) => html`<th scope="col">${item.title}</th>`)}</tr></thead>
          <tbody>${dimensions.map(([dimension, ...values]) => html`<tr><th scope="row">${dimension}</th>
            ${values.map((value) => html`<td>${value}</td>`)}</tr>`)}</tbody>
        </table>
      </div>
      <p class="ls-analysis-evidence"><a class="ls-text-link" href="#quality">Inspect the tests and proposed fixture ${icon('arrow-right', 'wb-i-xs')}</a></p>
      <div class="ls-panel ls-stack ls-analysis-decision">
        <fieldset class="ls-fieldset">
          <legend>What would you recommend in review?</legend>
          ${alternatives.map((item) => html`<label class="ls-option">
            <input type="radio" name="refactor-choice" value="${item.id}"><span>${item.title}<small>${item.decision}</small></span>
          </label>`)}
        </fieldset>
        <label class="ls-field-label" for="refactor-defense">Your review decision</label>
        <textarea id="refactor-defense" rows="4" placeholder="Tell a teammate what you’d choose, what has to stay true and how you’d check it."></textarea>
        <p class="wb-field-hint">Your draft stays on this page until you leave.</p>
      </div>`)}
  `;
}
