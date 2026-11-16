// @ts-check
/**
 * A program's After tab (docs/gcp-integration-plan.md R2, screen 19; docs/incident-operations-plan.md PG1): the
 * progression's stages, the tracks beside them, the verticals and what stays fixed, each from the program's declared
 * data (its label, the verticals' heading and what is in scope are the program's words, not the board's) and each with the
 * document it comes from (X1). Candidate realizations, not a plan to deploy every service: the view shows each as the
 * document states it and derives nothing from its words. A list the program declares empty is left out, and a program
 * that declares none says so.
 * ctx.data: contracts/workbench/view.schema.json#/$defs/projectAfter.
 */
import { html } from '../../lib/html.js';
import { machineryCopy } from '../../content/workbench.js';
import { fill, fillHtml } from './copy.js';
import { sourceTitle } from './program.js';
import { emptyState } from './lists.js';

/** Which document a section comes from, at which revision. @param {any} source */
const from = (source) => html`<span class="wb-muted wbm-src">${fillHtml(machineryCopy.after.from, { title: sourceTitle(source), revision: source.revision })}</span>`;

/** An optional passage under a section's heading. @param {string | undefined} text */
const sub = (text) => (text ? html`<p class="wbm-h-sub">${text}</p>` : '');

/**
 * The After the MVP tab's body, below the project's head and tabs.
 * @param {any} d ctx.data (after)
 */
export function afterBody(d) {
  const a = d.after;
  const m = machineryCopy.after;
  // PG1: a program that declares nothing after its first goal says so (4.3 rule 1).
  if (!a.stages.length && !a.tracks.length && !a.verticals.length && !a.fixed.length) return emptyState('route', m.emptyTitle, m.emptyText);
  return html`${a.stages.length
      ? html`<section aria-labelledby="wbm-stages-h">
          <div class="wb-section-h wbm-wrap"><h2 id="wbm-stages-h">${m.progression}</h2>${from(a.source)}</div>
          ${sub(a.intro)}
          <ol class="wbm-stages">${a.stages.map(
            (/** @type {any} */ s, /** @type {number} */ i) => html`<li class="wbm-stage">
              <p class="wbm-stage-n">${fill(m.stage, { number: i + 1 })}</p>
              <h3>${s.title}</h3>
              <p>${s.understand}</p>
              <dl class="wbm-stage-dl"><div><dt>${m.candidates}</dt><dd>${s.candidates}</dd></div><div><dt>${m.startsWhen}</dt><dd>${s.startsWhen}</dd></div></dl>
            </li>`
          )}</ol>
        </section>`
      : ''}
    ${a.tracks.length
      ? html`<section aria-labelledby="wbm-tracks-h">
          <div class="wb-section-h wbm-wrap"><h2 id="wbm-tracks-h">${m.tracks}</h2>${a.stages.length ? '' : from(a.source)}</div>
          ${sub(a.tracksIntro)}
          <div class="wbm-tracks">${a.tracks.map(
            (/** @type {any} */ t) => html`<div class="wbm-track"><b>${t.title}</b>${t.detail ? html`<p>${t.detail}</p>` : ''}${t.trigger ? html`<p class="wbm-when"><b>${m.trigger}</b> ${t.trigger}</p>` : ''}</div>`
          )}</div>
        </section>`
      : ''}
    ${a.verticals.length
      ? html`<section aria-labelledby="wbm-verticals-h">
          <div class="wb-section-h wbm-wrap"><h2 id="wbm-verticals-h">${a.verticalsTitle}</h2>${from(a.verticalsSource ?? a.source)}</div>
          ${sub(a.verticalsIntro)}
          <div class="wbm-verts">${a.verticals.map(
            (/** @type {any} */ v, /** @type {number} */ i) => html`<article class="wbm-vert" aria-labelledby="wbm-vert-${i + 1}">
              <div class="wbm-vert-h"><b aria-hidden="true">${i + 1}</b><h3 id="wbm-vert-${i + 1}">${v.title}</h3></div>
              <p class="wbm-vert-q">${v.question}</p>
              <ul class="wbm-vert-c" aria-label="${m.candidates}">${v.candidates.map((/** @type {string} */ c) => html`<li>${c}</li>`)}</ul>
              <p class="wbm-when"><b>${a.inScope}</b> ${v.inMvp}</p>
            </article>`
          )}</div>
        </section>`
      : ''}
    ${a.fixed.length
      ? html`<section aria-labelledby="wbm-fixed-h">
          <div class="wb-section-h wbm-wrap"><h2 id="wbm-fixed-h">${m.fixed}</h2>${a.verticals.length ? '' : from(a.verticalsSource ?? a.source)}</div>
          ${sub(a.fixedIntro)}
          <ol class="wbm-fixed">${a.fixed.map((/** @type {any} */ f) => html`<li><b>${f.title}</b>${f.detail ? html` ${f.detail}` : ''}</li>`)}</ol>
        </section>`
      : ''}`;
}
