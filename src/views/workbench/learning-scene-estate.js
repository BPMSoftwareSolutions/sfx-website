// @ts-check
import { html } from '../../lib/html.js';
import { estateQuestions } from '../../policy/learning-scene-conveyor.js';
import { spatialStage } from './compose/spatial.js';

/** @param {ReturnType<typeof import('../../server/workbench/learning-scene-estate-playback.js').estatePlayback>} playback
 * @param {(query: Record<string,string|undefined>)=>string} address
 */
export function estateScene(playback, address) {
  const { screen, stories, story, flat, spatial, outcome } = playback;
  const active = stories.find((/** @type {any} */ state) => state.id === story);
  const { flat: flatLabel, spatial: spatialLabel } = estateQuestions.words.playback;
  const sceneAddress = (/** @type {Record<string,string|undefined>} */ next) => address({
    story, ...(flat ? { mode: 'flat' } : {}), ...(spatial.labels ? {} : { labels: 'off' }), ...next,
  });
  return html`<section class="wb-cc" aria-label="${screen.title}">
    <h3>${screen.title}</h3>
    <p>${screen.about}</p>
    <nav class="wb-cc-bar" aria-label="${screen.words.journey}">
      <a class="wb-cc-tool" aria-current="${flat ? 'true' : 'false'}" href="${sceneAddress({ mode: 'flat' })}">${flatLabel}</a>
      <a class="wb-cc-tool" aria-current="${flat ? 'false' : 'true'}" href="${sceneAddress({ mode: 'spatial' })}">${spatialLabel}</a>
      ${stories.map((/** @type {any} */ item) => html`<a class="wb-cc-tool" aria-current="${item.id === story ? 'true' : 'false'}" href="${sceneAddress({ story: item.id })}">${item.title}</a>`)}
    </nav>
    ${active ? html`<p>${active.note}</p>` : ''}
    ${flat ? html`<div id="outline">
      <p>${screen.flat.note}</p>
      <ul>${spatial.cards.map((/** @type {any} */ board) => html`<li><strong>${board.capabilityId}</strong><ol>
        ${board.circuit.scenarios.flatMap((/** @type {any} */ scenario) => scenario.operations.map((/** @type {any} */ operation) => html`<li>${operation.label}</li>`))}
      </ol></li>`)}</ul>
      <ol>${playback.stepText.map((/** @type {string} */ step) => html`<li>${step}</li>`)}</ol>
    </div>` : spatialStage({ ...playback, sceneAddress })}
    ${outcome ? html`<section aria-label="${outcome.label}"><p>${outcome.says}</p><dl>
      ${outcome.evidence.filter((/** @type {any} */ entry) => !spatial.selection.card || entry.part === spatial.selection.card)
      .map((/** @type {any} */ entry) => entry.facts.map((/** @type {any} */ fact) => html`<dt>${fact.label}</dt><dd>${fact.value}</dd>`))}
    </dl></section>` : ''}
  </section>`;
}
