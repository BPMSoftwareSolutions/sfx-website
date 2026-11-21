(() => {
  'use strict';

  const { view, catalog, figures, sprite } = window.sceneBuilderFixtures;
  const byId = (id) => document.getElementById(id);
  const query = new URLSearchParams(location.search);
  const lookup = new Map(figures.map((figure) => [figure.id, figure]));
  const choose = (id) => lookup.get(id) ?? lookup.get(view.defaultScene);
  const initial = choose(query.get('example'));
  const reviewForm = byId('prompt-form');
  const description = byId('description');
  const examples = byId('examples');
  const review = byId('review-request');
  const runState = byId('run-state');
  const palette = byId('palette');
  const panels = new Map();
  let current;
  let proposal;

  document.documentElement.dataset.spCatalog = JSON.stringify(catalog);
  byId('icon-sprite').innerHTML = sprite;
  byId('capability').textContent = view.capability;
  description.maxLength = view.descriptionLimit;

  function element(tag, label) {
    const node = document.createElement(tag);
    node.textContent = label;
    return node;
  }

  function state(name) {
    runState.hidden = !name;
    byId('approval').hidden = name !== 'review';
    if (!name) return;
    const copy = view.states[name];
    byId('run-title').textContent = copy.title;
    byId('run-message').textContent = copy.message;
    runState.dataset.tone = copy.tone;
  }

  function showScene(scene, mode) {
    if (current && current !== scene) {
      const expand = panels.get(current.id).querySelector('[data-sp-tool="expand"][aria-pressed="true"]');
      if (expand) expand.click();
    }
    for (const [id, panel] of panels) panel.hidden = id !== scene.id;
    current = scene;
    byId('scene-empty').hidden = true;
    for (const id of ['scene-rule', 'scene-footer', 'scene-fidelity', 'lesson', 'inspector']) byId(id).hidden = false;
    byId('scene-title').textContent = scene.title;
    byId('scene-fidelity').textContent = scene.fidelity;
    byId('scene-rule').querySelector('span').textContent = scene.invariant;
    byId('source').textContent = scene.source;
    byId('digest').textContent = 'sha256:' + scene.digest;
    showTyped(scene.why);
    byId('assumptions').replaceChildren(...scene.assumptions.map((assumption) => element('li', assumption)));
    byId('evidence-question').textContent = scene.evidenceQuestion;
    byId('stages').replaceChildren(...scene.stages.map(({ label, text }) => {
      const stage = element('li', '');
      stage.append(element('h3', label), element('p', text));
      return stage;
    }));
    if (mode === 'spatial') startSpatial(scene);
    if (mode === 'flat') panels.get(scene.id).querySelector('[data-sp-mode="flat"]').click();
  }

  // What System One chose for the scene: its shape, and for each card where its words came from and what it is drawn as.
  function showTyped(why) {
    const T = view.typed;
    const p = (value) => (value ?? 0).toFixed(2);
    byId('typed-heading').textContent = T.heading;
    byId('typed-shape').textContent = T.shape.replace('{pattern}', why.pattern).replace('{p}', p(why.probability));
    byId('typed-roles').replaceChildren(...Object.values(why.roles).map((role) => {
      const item = element('li', '');
      const from = role.from === 'description' ? T.fromDescription.replace('{p}', p(role.probability)) : role.refit ? T.refit : T.notNamed;
      item.append(element('strong', role.words), element('span', from), element('span', T.drawnAs.replace('{kind}', catalog.types[role.kind].label).replace('{p}', p(role.kindProbability))));
      return item;
    }));
    byId('run').textContent = why.run;
    byId('model').textContent = why.model;
    byId('answers-digest').textContent = why.outcomeDigest;
  }

  function startSpatial(scene) {
    const panel = panels.get(scene.id);
    const spatial = panel.querySelector('[data-sp-mode="spatial"]');
    if (spatial.getAttribute('aria-pressed') !== 'true') spatial.click();
    const playing = panel.querySelector('[data-sp-step="play"][aria-pressed="true"]');
    if (playing) playing.click();
    const fit = panel.querySelector('[data-sp-tool="fit"]');
    if (spatial.getAttribute('aria-pressed') === 'true') fit.click();
  }

  function clearProposal() {
    proposal = undefined;
    state();
  }

  for (const scene of figures) {
    const panel = document.createElement('div');
    panel.hidden = true;
    panel.innerHTML = scene.markup;
    panels.set(scene.id, panel);
    byId('scene-mount').append(panel);
    const button = element('button', scene.title);
    button.type = 'button';
    button.addEventListener('click', () => {
      description.value = scene.prompt;
      description.setCustomValidity('');
      clearProposal();
      description.focus();
    });
    examples.append(button);
  }

  const result = query.get('result');
  if (query.get('start') !== 'empty') {
    description.value = initial.prompt;
    showScene(result === 'invalid' ? choose(view.defaultScene) : initial);
    window.addEventListener('load', () => {
      if (current && query.get('mode') !== 'flat') startSpatial(current);
    }, { once: true });
  }

  description.addEventListener('input', () => {
    description.setCustomValidity('');
    if (proposal) clearProposal();
  });

  reviewForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const text = description.value.trim();
    if (!text) {
      description.setCustomValidity('Describe a scenario to continue.');
      description.reportValidity();
      return;
    }
    proposal = Object.freeze({ text, scene: figures.find((figure) => figure.prompt === text) });
    byId('approved-description').textContent = proposal.text;
    state('review');
    byId('approve').focus();
  });

  byId('approve').addEventListener('click', () => {
    if (!proposal) return;
    const accepted = proposal;
    proposal = undefined;
    const announce = byId('run-announcement');
    if (!accepted.scene) {
      state('fixture-only');
      announce.focus();
      return;
    }
    if (result === 'unavailable') {
      state('unavailable');
      announce.focus();
      return;
    }
    description.readOnly = true;
    review.disabled = true;
    for (const button of examples.querySelectorAll('button')) button.disabled = true;
    state('running');
    announce.focus();
    window.setTimeout(() => {
      description.readOnly = false;
      review.disabled = false;
      for (const button of examples.querySelectorAll('button')) button.disabled = false;
      if (result === 'invalid') {
        state('invalid');
        return;
      }
      const mode = current && panels.get(current.id).querySelector('[data-sp-mode][aria-pressed="true"]').dataset.spMode;
      showScene(accepted.scene, mode ?? 'spatial');
      state('ready');
    }, view.runDelayMs);
  });

  for (const id of ['edit-request', 'refine']) {
    byId(id).addEventListener('click', () => {
      if (id === 'edit-request') clearProposal();
      description.focus();
    });
  }

  byId('commands').addEventListener('click', () => palette.showModal());
  document.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      if (!palette.open) palette.showModal();
    }
  });
  for (const button of palette.querySelectorAll('[data-action]')) {
    button.addEventListener('click', () => {
      palette.close();
      byId(button.dataset.action).focus();
    });
  }
})();
