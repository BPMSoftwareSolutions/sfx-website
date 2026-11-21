// @ts-check
import { html } from '../../lib/html.js';
import { steps } from '../../lib/learning-diagram.js';
import { diagramKit } from '../../policy/learning-diagram.js';
import { sceneBuilderPolicy } from '../../policy/learning-scene-builder.js';
import { pageCatalogForTypes, unpackView } from '../../policy/learning-spatial.js';
import { declaredDiagramFigure, sceneBuilderFrame } from '../workbench/learning.js';
import { sceneBuilderCopy as C } from '../workbench/learning-nav.js';
import { paths } from '../workbench/menus.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const { builder, token } = /** @type {any} */ (ctx.data);
  const { state, description, href, turn, runId, scene, poll } = builder;
  const status = C.states[state];
  const candidate = scene?.candidate;
  const graph = candidate?.graph;
  const figure = scene ? declaredDiagramFigure(
    { id: graph.id, title: graph.title, spec: graph, steps: steps(graph, diagramKit) },
    graph.id,
    unpackView(scene.view),
  ) : '';
  const catalog = scene ? pageCatalogForTypes(Object.values(candidate.objects)) : undefined;

  const body = html`
    <header class="wb-ls-builder-heading"><h1>${C.title}</h1><p class="wb-muted">${C.lede}</p></header>
    <div class="wb-ls-builder-grid">
      <section class="wb-ls-panel" aria-labelledby="wb-ls-builder-preview">
        <div class="wb-ls-builder-bar">
          <h2 id="wb-ls-builder-preview">${C.preview}</h2>
          ${scene ? html`<span class="wb-muted">${C.illustrative}</span><a href="#wb-ls-builder-description">${C.refine}</a>` : ''}
        </div>
        ${candidate ? html`<p><strong>${C.invariant}</strong> ${candidate.invariant}</p>` : ''}
        ${figure || html`<div class="wb-ls-builder-empty"><h3>${C.emptyTitle}</h3><p class="wb-muted">${C.emptyMessage}</p></div>`}
        ${scene ? html`<details class="wb-ls-builder-evidence"><summary>${C.evidence}</summary><dl>
          <dt>${C.run}</dt><dd><a href="${paths.networkRun(scene.runId)}"><code>${scene.runId}</code></a></dd>
          <dt>${C.digest}</dt><dd><code>${scene.digest}</code></dd>
          ${scene.provider ? html`<dt>${C.provider}</dt><dd>${scene.provider}</dd>` : ''}
          ${scene.model ? html`<dt>${C.model}</dt><dd>${scene.model}</dd>` : ''}
        </dl></details>` : ''}
      </section>
      <aside class="wb-ls-panel" aria-labelledby="wb-ls-builder-assistant">
        <h2 id="wb-ls-builder-assistant">${C.assistant}</h2>
        <form method="post" action="${href}" class="wb-ls-builder-form">
          <input type="hidden" name="_token" value="${token}">
          <input type="hidden" name="intent" value="learning-scene">
          <label for="wb-ls-builder-description">${C.description}</label>
          <textarea id="wb-ls-builder-description" name="description" maxlength="${C.descriptionLimit}" placeholder="${C.placeholder}" required>${description}</textarea>
          ${state === 'sign-in'
            ? ctx.signIn && html`<a class="wb-btn wb-btn-primary" href="${ctx.signIn.href}">${C.signIn}</a>`
            : html`<button type="submit" class="wb-btn wb-btn-primary">${C.review}</button>`}
        </form>
        <section class="wb-ls-builder-status" aria-labelledby="wb-ls-builder-status"${poll ? html` data-wb-poll="${paths.state(poll.conversationId)}" data-wb-poll-seconds="${poll.pollSeconds}"` : ''}>
          ${poll ? poll.turns.map((/** @type {{turnId: string, phase: string}} */ item) => html`<span hidden data-wb-turn="${item.turnId}" data-wb-phase="${item.phase}"></span>`) : ''}
          <h3 id="wb-ls-builder-status">${status.title}</h3>
          <p class="wb-muted">${status.message}</p>
          ${turn && state === 'ready' ? html`<form method="post" action="${href}" class="wb-ls-builder-review">
            <input type="hidden" name="_token" value="${token}">
            <input type="hidden" name="intent" value="approve">
            <input type="hidden" name="turn" value="${turn}">
            <p>${C.capability} <code>${sceneBuilderPolicy.capabilityId}</code></p><blockquote>${description}</blockquote>
            <div class="wb-row"><button type="submit" class="wb-btn wb-btn-primary">${C.approve}</button><a class="wb-btn wb-btn-ghost" href="#wb-ls-builder-description">${C.edit}</a></div>
          </form>` : ''}
          ${state === 'running' || state === 'uncertain' || state === 'busy' ? html`<div class="wb-row"><a class="wb-btn wb-btn-ghost" href="${href}">${C.progress}</a>${runId ? html`<a href="${paths.networkRun(runId)}">${C.run}</a>` : ''}</div>` : ''}
        </section>
      </aside>
    </div>
    ${candidate ? html`<section class="wb-ls-panel wb-ls-builder-lesson" aria-labelledby="wb-ls-builder-lesson">
      <h2 id="wb-ls-builder-lesson">${C.lesson}</h2>
      <ol class="wb-ls-builder-stages">${candidate.stages.map((/** @type {{label: string, text: string}} */ stage) => html`<li><h3>${stage.label}</h3><p>${stage.text}</p></li>`)}</ol>
      ${candidate.assumptions.length ? html`<h3>${C.assumptions}</h3><ul>${candidate.assumptions.map((/** @type {string} */ text) => html`<li>${text}</li>`)}</ul>` : ''}
      <h3>${C.question}</h3><p>${candidate.evidenceQuestion}</p>
    </section>` : ''}`;
  return sceneBuilderFrame(ctx, { title: C.title, body, spatialCatalog: catalog });
}
