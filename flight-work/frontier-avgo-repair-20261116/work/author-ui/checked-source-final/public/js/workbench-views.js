(() => {
  'use strict';

  const editor = document.querySelector('#wv-editor');
  if (!editor) return;

  const form = document.querySelector('#wv-draft');
  const source = document.querySelector('#wv-declaration');
  const name = document.querySelector('#wv-name');
  const blocks = document.querySelector('#wv-blocks');
  const add = document.querySelector('#wv-add');
  const inspector = document.querySelector('#wv-inspector');
  const maps = document.querySelector('#wv-maps');
  const mapName = document.querySelector('#wv-map-name');
  const formats = Array.from(document.querySelector('#wv-formats').options, ({ value }) => value);
  const preview = document.querySelector('#wv-preview');
  const checks = document.querySelector('#wv-checks');
  const progress = document.querySelector('#wv-progress');
  const publish = document.querySelector('#wv-publish');
  const desktop = document.querySelector('#wv-desktop');
  const phone = document.querySelector('#wv-phone');
  const saved = source.value;
  const maxBytes = Number(source.getAttribute('data-wv-max-bytes'));
  const maxBlocks = Number(add.getAttribute('data-wv-max-blocks'));
  const templates = Object.fromEntries(Array.from(add.options, ({ value }) => value).filter(Boolean).map((value) => {
    const template = JSON.parse(value);
    return [template.primitive, template];
  }));
  const labels = {
    up: blocks.getAttribute('data-wv-up'),
    down: blocks.getAttribute('data-wv-down'),
    remove: blocks.getAttribute('data-wv-remove'),
    empty: inspector.getAttribute('data-wv-empty'),
    addItem: inspector.getAttribute('data-wv-add-item'),
    condition: inspector.getAttribute('data-wv-condition'),
    code: maps.getAttribute('data-wv-code'),
    label: maps.getAttribute('data-wv-label'),
    tone: maps.getAttribute('data-wv-tone'),
    addCode: maps.getAttribute('data-wv-add-code'),
    refreshing: editor.getAttribute('data-wv-refreshing'),
    failed: editor.getAttribute('data-wv-failed'),
    unsaved: editor.getAttribute('data-wv-unsaved'),
  };
  const tones = ['', 'positive', 'neutral', 'caution', 'negative'];
  const operators = ['equals', 'in', 'exists'];
  const formatFields = { code: 'map', decimal: 'places', percent: 'encoding', currency: 'currency', 'date-time': 'encoding' };
  const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
  const put = (object, key, value) => Object.defineProperty(object, key, { value, enumerable: true, configurable: true, writable: true });
  let draft;
  let selection = 0;
  let debounce;
  let request;

  function parse() {
    try {
      if (new TextEncoder().encode(source.value).byteLength > maxBytes) return undefined;
      const value = JSON.parse(source.value);
      return isObject(value) && Array.isArray(value.blocks) && value.blocks.length <= maxBlocks && isObject(value.maps) ? value : undefined;
    } catch {
      return undefined;
    }
  }

  function dirtyState() {
    const changed = source.value !== saved;
    publish.hidden = changed;
    return changed && publish.childElementCount ? labels.unsaved : '';
  }

  async function refresh() {
    if (request) request.abort();
    const pending = new AbortController();
    request = pending;
    const body = new URLSearchParams(new FormData(form));
    body.set('mode', 'preview');
    progress.textContent = labels.refreshing;
    preview.setAttribute('aria-busy', 'true');
    try {
      const response = await fetch(form.action, { method: 'POST', body, signal: pending.signal, redirect: 'error' });
      if (!response.ok && response.status !== 422) throw new Error('Preview request failed');
      const page = new DOMParser().parseFromString(await response.text(), 'text/html');
      if (pending.signal.aborted) return;
      const updatedPreview = page.querySelector('#wv-preview');
      const updatedChecks = page.querySelector('#wv-checks');
      if (!updatedPreview || !updatedChecks) throw new Error('Preview response was incomplete');
      preview.replaceChildren(...updatedPreview.childNodes);
      checks.replaceChildren(...updatedChecks.childNodes);
      progress.textContent = dirtyState();
    } catch {
      if (!pending.signal.aborted) progress.textContent = labels.failed;
    } finally {
      if (request === pending) {
        preview.setAttribute('aria-busy', 'false');
        request = undefined;
      }
    }
  }

  function schedulePreview() {
    if (request) request.abort();
    progress.textContent = dirtyState();
    clearTimeout(debounce);
    debounce = setTimeout(refresh, 400);
  }

  function changed() {
    const pretty = JSON.stringify(draft, null, 2);
    source.value = new TextEncoder().encode(pretty).byteLength <= maxBytes ? pretty : JSON.stringify(draft);
    schedulePreview();
  }

  function button(text, handler) {
    const control = document.createElement('button');
    control.className = 'wb-btn wb-btn-ghost';
    control.type = 'button';
    control.textContent = text;
    control.addEventListener('click', handler);
    return control;
  }

  function labeled(text, control) {
    const label = document.createElement('label');
    label.className = 'wv-control';
    const title = document.createElement('span');
    title.textContent = text;
    label.append(title, control);
    return label;
  }

  function textInput(value) {
    const input = document.createElement('input');
    input.type = 'text';
    input.value = value;
    return input;
  }

  function selectInput(value, options) {
    const select = document.createElement('select');
    for (const item of new Set([...options, value])) {
      const option = document.createElement('option');
      option.value = item;
      option.textContent = item || '—';
      select.append(option);
    }
    select.value = value;
    return select;
  }

  function setFormat(binding, format) {
    const field = formatFields[format];
    for (const old of new Set(Object.values(formatFields))) if (old !== field) delete binding[old];
    if (field === 'map') {
      const map = binding.map ?? Object.keys(draft.maps)[0] ?? 'codes';
      binding.map = map;
      if (!Object.hasOwn(draft.maps, map)) put(draft.maps, map, {});
    } else if (format === 'percent') binding.encoding = 'ratio';
    else if (format === 'date-time') binding.encoding = 'iso';
    else if (format === 'currency') binding.currency ??= { pointer: '' };
    else if (format === 'decimal') binding.places ??= 2;
    renderInspector();
    renderMaps();
  }

  function conditionInput(value) {
    if (!Object.hasOwn(value, 'pointer')) return [];
    const operator = operators.find((key) => Object.hasOwn(value, key));
    if (!operator) return [];
    const select = selectInput(operator, operators);
    select.addEventListener('change', () => {
      const prior = operator === 'in' && Array.isArray(value.in) ? value.in[0] : value[operator];
      delete value[operator];
      put(value, select.value, select.value === 'exists' ? true : select.value === 'in' ? [prior ?? ''] : prior ?? '');
      renderInspector();
      changed();
    });
    return [labeled(labels.condition, select)];
  }

  function arrayInput(value, path, template, depth) {
    const group = document.createElement('fieldset');
    group.className = 'wv-array';
    const legend = document.createElement('legend');
    legend.textContent = path;
    group.append(legend);
    const first = (Array.isArray(template) ? template[0] : undefined) ?? value[0];
    value.forEach((_, index) => {
      const row = document.createElement('div');
      row.className = 'wv-array-item';
      row.append(...fieldInput(value, index, `${index + 1}`, first, depth + 1), button(labels.remove, () => {
        value.splice(index, 1);
        renderInspector();
        changed();
      }));
      group.append(row);
    });
    if (first !== undefined) group.append(button(labels.addItem, () => {
      const item = structuredClone(first);
      value.push(item);
      createTemplateMaps(item);
      renderInspector();
      renderMaps();
      changed();
    }));
    return [group];
  }

  function fieldInput(parent, key, path, template, depth = 0) {
    const value = parent[key];
    if (depth >= 12) return [];
    if (Array.isArray(value)) return arrayInput(value, path, template, depth);
    if (isObject(value)) {
      return [...conditionInput(value), ...Object.keys(value).flatMap((child) => fieldInput(value, child, `${path} / ${child}`, template?.[child], depth + 1))];
    }
    let control;
    if (typeof value === 'boolean') {
      control = document.createElement('input');
      control.type = 'checkbox';
      control.checked = value;
    } else if (typeof value === 'number') {
      control = document.createElement('input');
      control.type = 'number';
      control.step = 'any';
      control.value = String(value);
    } else if (key === 'as' || key === 'tone' || key === 'map') {
      control = selectInput(value, key === 'as' ? formats : key === 'tone' ? tones.slice(1) : Object.keys(draft.maps));
    } else {
      control = textInput(value ?? '');
      if (key === 'pointer') control.setAttribute('list', 'wv-pointers');
    }
    control.addEventListener('change', () => {
      if (control.type === 'number' && !Number.isFinite(control.valueAsNumber)) return;
      const next = control.type === 'checkbox' ? control.checked : control.type === 'number' ? control.valueAsNumber : control.value;
      put(parent, key, next);
      if (key === 'as') setFormat(parent, next);
      changed();
    });
    return [labeled(path, control)];
  }

  function renderInspector() {
    const block = draft?.blocks[selection];
    if (!isObject(block)) {
      inspector.textContent = labels.empty;
      return;
    }
    const template = Object.hasOwn(templates, block.primitive) ? templates[block.primitive] : {};
    inspector.replaceChildren(...Object.keys(block).filter((key) => key !== 'primitive').flatMap((key) => fieldInput(block, key, key, template[key])));
  }

  function move(index, to) {
    const [block] = draft.blocks.splice(index, 1);
    draft.blocks.splice(to, 0, block);
    selection = to;
    renderBlocks();
    changed();
  }

  function renderBlocks() {
    blocks.replaceChildren(...(draft?.blocks ?? []).map((block, index) => {
      const row = document.createElement('li');
      row.className = 'wv-block';
      const choose = button(`${index + 1}. ${block?.primitive ?? '—'}`, () => {
        selection = index;
        renderBlocks();
      });
      choose.setAttribute('aria-pressed', String(index === selection));
      const actions = document.createElement('div');
      actions.className = 'wv-block-actions';
      const up = button(labels.up, () => move(index, index - 1));
      const down = button(labels.down, () => move(index, index + 1));
      up.disabled = index === 0;
      down.disabled = index === draft.blocks.length - 1;
      actions.append(up, down, button(labels.remove, () => {
        draft.blocks.splice(index, 1);
        selection = Math.max(0, Math.min(index, draft.blocks.length - 1));
        renderBlocks();
        changed();
      }));
      row.append(choose, actions);
      return row;
    }));
    add.disabled = !draft || draft.blocks.length >= maxBlocks;
    renderInspector();
  }

  function mapEntry(map, code, entry) {
    const row = document.createElement('div');
    row.className = 'wv-map-row';
    const codeText = document.createElement('code');
    codeText.textContent = code;
    const label = textInput(entry.label ?? '');
    const tone = selectInput(entry.tone ?? '', tones);
    label.addEventListener('change', () => { entry.label = label.value; changed(); });
    tone.addEventListener('change', () => {
      if (tone.value) entry.tone = tone.value;
      else delete entry.tone;
      changed();
    });
    const remove = button(labels.remove, () => {
      delete map[code];
      renderMaps();
      changed();
    });
    row.append(codeText, labeled(labels.label, label), labeled(labels.tone, tone), remove);
    return row;
  }

  function mapEditor(key, map) {
    const panel = document.createElement('details');
    panel.className = 'wv-map';
    panel.open = true;
    const heading = document.createElement('summary');
    heading.textContent = key;
    const input = textInput('');
    const create = button(labels.addCode, () => {
      const code = input.value.trim();
      if (!code || Object.hasOwn(map, code)) return;
      put(map, code, { label: code });
      renderMaps();
      changed();
    });
    const remove = button(labels.remove, () => {
      delete draft.maps[key];
      renderMaps();
      renderInspector();
      changed();
    });
    const entries = Object.entries(map).filter(([, entry]) => isObject(entry));
    panel.append(heading, ...entries.map(([code, entry]) => mapEntry(map, code, entry)), labeled(labels.code, input), create, remove);
    return panel;
  }

  function renderMaps() {
    maps.replaceChildren(...Object.entries(draft?.maps ?? {}).filter(([, map]) => isObject(map)).map(([key, map]) => mapEditor(key, map)));
  }

  function createTemplateMaps(value) {
    if (Array.isArray(value)) value.forEach(createTemplateMaps);
    else if (isObject(value)) {
      if (typeof value.map === 'string' && !Object.hasOwn(draft.maps, value.map)) put(draft.maps, value.map, {});
      Object.values(value).forEach(createTemplateMaps);
    }
  }

  add.addEventListener('change', () => {
    if (!add.value || !draft) return;
    const block = JSON.parse(add.value);
    draft.blocks.push(block);
    selection = draft.blocks.length - 1;
    add.selectedIndex = 0;
    createTemplateMaps(block);
    renderBlocks();
    renderMaps();
    changed();
  });
  name.addEventListener('change', () => { if (draft) { draft.name = name.value; changed(); } });
  document.querySelector('#wv-map-add').addEventListener('click', () => {
    const key = mapName.value.trim();
    if (!draft || !key || Object.hasOwn(draft.maps, key)) return;
    put(draft.maps, key, {});
    mapName.value = '';
    renderMaps();
    renderInspector();
    changed();
  });

  function readSource() {
    draft = parse();
    name.disabled = !draft;
    name.value = typeof draft?.name === 'string' ? draft.name : '';
    renderBlocks();
    renderMaps();
  }
  source.addEventListener('input', () => { readSource(); schedulePreview(); });
  form.addEventListener('submit', (event) => {
    if (event.submitter?.value !== 'preview') return;
    event.preventDefault();
    clearTimeout(debounce);
    void refresh();
  });

  function size(asPhone) {
    preview.classList.toggle('wv-phone', asPhone);
    phone.setAttribute('aria-pressed', String(asPhone));
    desktop.setAttribute('aria-pressed', String(!asPhone));
  }
  desktop.addEventListener('click', () => size(false));
  phone.addEventListener('click', () => size(true));

  readSource();
  document.querySelector('#wv-visual').hidden = false;
  document.querySelector('#wv-options').hidden = false;
  document.querySelector('#wv-size').hidden = false;
  if (draft) document.querySelector('#wv-json').open = false;
})();
