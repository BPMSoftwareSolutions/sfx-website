// @ts-check
/**
 * The Observational Lens pages (/observe, /observe/worksheet). Every definition comes from
 * src/content/lens.json (contract: contracts/content/lens.schema.json), so each is stated once; props
 * carry only the page's own labels. Props contracts: contracts/content/features/lens-*.schema.json.
 * Styles: public/css/observe.css (o- classes).
 */
import { html } from '../../lib/html.js';
import { pageHero, steps, button, checklist } from '../components.js';
import { lens } from '../../content/lens.js';

/** Replace {name} placeholders. @param {string} text @param {Record<string, string>} values */
const fill = (text, values) => text.replace(/\{(\w+)\}/g, (m, k) => (k in values ? values[k] : m));

/** The changelog entry of the current version. */
const current = () => lens.changelog.find((c) => c.version === lens.version) ?? lens.changelog[0];

/** Every glossary entry: the facets (defined in `facets`) and the other terms, alphabetically. */
const glossary = () =>
  [...lens.facets.map((f) => ({ id: f.id, term: f.name, definition: f.definition })), ...lens.terms].sort((a, b) => a.term.localeCompare(b.term));

/** @param {{draftLabel: string, versionLabel: string}} p */
export function lensHeader(p) {
  const status = lens.status === 'draft' ? html` <span class="o-status">${p.draftLabel}</span>` : '';
  return html`${pageHero({ kicker: lens.name, title: lens.signature, sub: lens.tagline })}

<section class="section o-summary" aria-label="${lens.name}">
  <div class="wrap">
    <p class="o-lead" data-reveal>${lens.summary}</p>
    <p class="o-version">${fill(p.versionLabel, { version: lens.version, date: current().date })}${status}</p>
  </div>
</section>`;
}

export function lensLoop() {
  return steps(lens.loop.map((s) => ({ title: s.name, text: s.text })));
}

/** @param {{notItTitle: string}} p */
export function lensDiscipline(p) {
  return html`${steps(lens.discipline.map((d) => ({ title: d.title, text: d.text })))}
<h3 class="o-subhead">${p.notItTitle}</h3>
${checklist(lens.notIt)}`;
}

/** @param {{askLabel: string, evidenceLabel: string, trapsLabel: string}} p */
export function lensFacets(p) {
  /** @param {string} title @param {string[]} items */
  const list = (title, items) => html`<div><h4>${title}</h4><ul>${items.map((i) => html`<li>${i}</li>`)}</ul></div>`;
  return html`<div class="o-facets">
  ${lens.facets.map(
    (f) => html`<article class="o-facet" id="${f.id}" data-reveal>
    <h3>${f.name}</h3>
    <p>${f.definition}</p>
    <div class="o-facet-lists">${list(p.askLabel, f.ask)}${list(p.evidenceLabel, f.evidence)}${list(p.trapsLabel, f.traps)}</div>
  </article>`
  )}
</div>`;
}

/** @param {{text: string, worksheet: {href: string, label: string}, schema: {href: string, label: string}}} p */
export function lensRecord(p) {
  return html`<div class="o-record" data-reveal>
  <p>${p.text}</p>
  <div class="hero-cta">${button({ href: p.worksheet.href, label: p.worksheet.label })} ${button({ href: p.schema.href, label: p.schema.label, variant: 'ghost' })}</div>
</div>`;
}

export function lensGlossary() {
  return html`<dl class="o-glossary">
  ${glossary().map((t) => html`<div class="o-term" id="term-${t.id}"><dt>${t.term}</dt><dd>${t.definition}</dd></div>`)}
</dl>`;
}

/**
 * @param {{label: string, printHint: string, contextTitle: string, contextFields: string[], notesLabel: string,
 *   characterizationsTitle: string, characterizationsHint: string, decisionsTitle: string, decisionsHint: string, questionsTitle: string}} p
 */
export function lensWorksheet(p) {
  return html`<section class="section o-worksheet" aria-label="${p.label}">
  <div class="wrap">
    <p class="o-print-hint">${p.printHint}</p>
    <div class="o-sheet">
      <h2>${p.contextTitle}</h2>
      <dl class="o-fields">${p.contextFields.map((f) => html`<div><dt>${f}</dt><dd class="o-blank"></dd></div>`)}</dl>
      ${lens.facets.map(
        (f) => html`<section class="o-sheet-facet">
        <h2>${f.name}</h2>
        <p class="o-def">${f.definition}</p>
        <ul class="o-prompts">${f.ask.map((q) => html`<li>${q}</li>`)}</ul>
        <p class="o-notes-label">${p.notesLabel}</p>
        <div class="o-lines" aria-hidden="true"></div>
      </section>`
      )}
      <section class="o-sheet-facet">
        <h2>${p.characterizationsTitle}</h2>
        <p class="o-def">${p.characterizationsHint}</p>
        <div class="o-lines o-lines-tall" aria-hidden="true"></div>
      </section>
      <section class="o-sheet-facet">
        <h2>${p.decisionsTitle}</h2>
        <p class="o-def">${p.decisionsHint}</p>
        <div class="o-lines o-lines-tall" aria-hidden="true"></div>
      </section>
      <section class="o-sheet-facet">
        <h2>${p.questionsTitle}</h2>
        <div class="o-lines" aria-hidden="true"></div>
      </section>
      <p class="o-sheet-foot">${lens.name} ${lens.version} · ${lens.license.name}</p>
    </div>
  </div>
</section>`;
}

/** @param {{label: string, licenseText: string, creditText: string, historyLabel: string}} p */
export function lensFooter(p) {
  return html`<section class="section o-footer" aria-label="${p.label}">
  <div class="wrap">
    <p class="o-license">${p.licenseText} <a class="text-link" href="${lens.license.url}" rel="license">${lens.license.name}</a>.</p>
    <p class="o-license">${fill(p.creditText, { name: lens.name, author: lens.author })}</p>
    <h2 class="o-subhead">${p.historyLabel}</h2>
    <ul class="o-history">
      ${lens.changelog.map((c) => html`<li><strong>${c.version}</strong> · <time datetime="${c.date}">${c.date}</time> · ${c.summary}</li>`)}
    </ul>
  </div>
</section>`;
}
