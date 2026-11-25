// The workspace layer's runtime. The splitter beside each side panel
// resizes it: dragged by pointer, or moved by the arrow keys when focused, the width kept in this browser for the panel. While a range moves, the
// readout beside it says the value. When a control of the situation or the architecture changes, it asks the server for the page at the new
// situation and puts the new page in place beside the panels: the view, the right panel's body and the theme links, so the panels stay where the
// person left them and the page follows. Then it lights, for five seconds, every block that carries the changed control among what reaches it
// (data-ws-impact, from the workspace's own impact map: a tile, a poster) and brings the first into view, so the eye goes to the telemetry the
// control impacts. A link that lands on a component (an icon on the map, to a control, a choice card or a tile) lights it the same way.
// Everything works without it: the browser's own handle resizes a panel, the page is a form with its own button, and a submit draws
// the page again whole. What it uses is declared in contracts/ui/workspace-hooks.json.
(() => {
  const split = document.querySelector('[data-ws-split]');
  if (!split) return;
  split.classList.add('is-live');
  // How long what a change reaches stays lit: the layer's policy, carried by the page.
  const litMs = Number(split.getAttribute('data-ws-lit'));
  const panels = [...document.querySelectorAll('[data-ws-panel]')];
  for (const bar of document.querySelectorAll('[data-ws-splitter]')) {
    const side = bar.getAttribute('data-ws-splitter');
    const panel = panels.find((p) => p.getAttribute('data-ws-panel') === side);
    if (!panel) continue;
    const key = `ws-panel-${side}`;
    const set = (/** @type {number} */ w) => {
      const width = Math.round(Math.max(200, Math.min(window.innerWidth * 0.6, w)));
      panel.style.setProperty('--ws-panel-width', `${width}px`);
      try { localStorage.setItem(key, String(width)); } catch { /* a browser that keeps nothing */ }
    };
    try { const kept = Number(localStorage.getItem(key)); if (kept) set(kept); } catch { /* a browser that keeps nothing */ }
    bar.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      bar.setPointerCapture(e.pointerId);
      const from = e.clientX, was = panel.getBoundingClientRect().width;
      const move = (/** @type {PointerEvent} */ ev) => set(was + (side === 'left' ? ev.clientX - from : from - ev.clientX));
      bar.addEventListener('pointermove', move);
      bar.addEventListener('pointerup', () => bar.removeEventListener('pointermove', move), { once: true });
    });
    bar.addEventListener('keydown', (e) => {
      const step = e.key === 'ArrowLeft' ? -24 : e.key === 'ArrowRight' ? 24 : 0;
      if (!step) return;
      e.preventDefault();
      set(panel.getBoundingClientRect().width + (side === 'left' ? step : -step));
    });
  }
  const form = document.querySelector('[data-ws-inputs]');
  if (!form) return;
  // A count with no most is set in its number field; the range beside it, shown only with the runtime, moves that field as far as it reaches, and the
  // field moves the range (held to its reach when the count is past it).
  const fieldOf = (/** @type {Element} */ reach) => form.querySelector(`[data-ws-input][name="${reach.getAttribute('data-ws-reach-for')}"]`);
  for (const r of form.querySelectorAll('[data-ws-reach-for]')) r.removeAttribute('hidden');
  form.addEventListener('input', (e) => {
    const reach = e.target instanceof Element ? e.target.closest('[data-ws-reach-for]') : null;
    const field = reach ? fieldOf(reach) : null;
    if (reach && field) { /** @type {HTMLInputElement} */ (field).value = /** @type {HTMLInputElement} */ (reach).value; }
    const c = field ?? (e.target instanceof Element ? e.target.closest('[data-ws-input]') : null);
    if (!c) return;
    const range = form.querySelector(`[data-ws-reach-for="${c.getAttribute('name')}"]`);
    if (range && range !== reach) /** @type {HTMLInputElement} */ (range).value = /** @type {HTMLInputElement} */ (c).value;
    for (const o of form.querySelectorAll('[data-ws-value-for]')) {
      if (o.getAttribute('data-ws-value-for') !== c.getAttribute('name')) continue;
      const unit = o.getAttribute('data-ws-unit');
      o.textContent = unit ? `${c.value} ${unit}` : c.value;
    }
  });
  const go = form.querySelector('[data-ws-go]');
  if (go) go.setAttribute('hidden', '');
  let turn = 0;
  /** @type {Element[]} */
  let lit = [];
  let litTimer = 0;
  /** Light some elements for five seconds from now, and bring the first into view. @param {Element[]} next */
  const lightUp = (next) => {
    for (const el of lit) el.classList.remove('is-lit');
    lit = next;
    for (const el of lit) el.classList.add('is-lit');
    clearTimeout(litTimer);
    litTimer = setTimeout(() => { for (const el of lit) el.classList.remove('is-lit'); lit = []; }, litMs);
    const first = lit[0];
    if (!first) return;
    const r = first.getBoundingClientRect();
    if (r.top < 0 || r.bottom > window.innerHeight) first.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };
  /** Light what a control reaches. @param {string | null} name */
  const light = (name) => lightUp(name ? [...document.querySelectorAll('[data-ws-impact]')].filter((el) => (el.getAttribute('data-ws-impact') || '').split(/\s+/).includes(name)) : []);
  // A link that lands on a component by its id (an icon on the map): the browser brings it into view, and it lights.
  const landed = () => { const id = location.hash.length > 1 ? decodeURIComponent(location.hash.slice(1)) : ''; const el = id ? document.getElementById(id) : null; if (el) lightUp([el]); };
  window.addEventListener('hashchange', landed);
  landed();
  form.addEventListener('change', async (e) => {
    const reach = e.target instanceof Element ? e.target.closest('[data-ws-reach-for]') : null;
    const control = reach ? fieldOf(reach) : e.target instanceof Element ? e.target.closest('[data-ws-input]') : null;
    if (!control) return;
    const name = control.getAttribute('name');
    const url = new URL(location.href);
    url.search = new URLSearchParams(new FormData(form)).toString();
    const mine = ++turn;
    form.setAttribute('aria-busy', 'true');
    try {
      const answer = await fetch(url.href, { headers: { accept: 'text/html' } });
      if (!answer.ok) throw new Error('Workspace update failed');
      if (mine !== turn) return;
      // A fetched fragment cannot schedule the document's Refresh. Open this scenario so the browser follows its running coach.
      if (answer.headers.has('Refresh')) {
        url.hash = '';
        window.location.replace(url.href);
        return;
      }
      const next = new DOMParser().parseFromString(await answer.text(), 'text/html');
      if (mine !== turn) return;
      const view = document.querySelector('[data-ws-view]'), nextView = next.querySelector('[data-ws-view]');
      if (!view || !nextView) throw new Error('Workspace view is unavailable');
      view.replaceChildren(...nextView.childNodes);
      window.SFXInfographic?.mount(view);
      const right = document.querySelector('[data-ws-panel-body="right"]'), nextRight = next.querySelector('[data-ws-panel-body="right"]');
      if (right && nextRight) right.replaceChildren(...nextRight.childNodes);
      const themes = document.querySelector('[data-ws-themes]'), nextThemes = next.querySelector('[data-ws-themes]');
      if (themes && nextThemes) themes.replaceChildren(...nextThemes.childNodes);
      history.replaceState(null, '', url.href);
      light(name);
    } catch {
      form.submit();
    } finally {
      if (mine === turn) form.removeAttribute('aria-busy');
    }
  });
})();
