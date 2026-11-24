// The workspace layer's runtime (designs/workspace-layer, a design that never ships). It does two things. While a range moves, the readout beside it
// says the value. When a control of the situation or the architecture changes, it asks the server for the page at the new situation and puts the
// new page in place beside the panels: the view, the right panel's body and the theme links, so the panels stay where the person left them and the
// page follows. Everything works without it: the page is a form with its own button, and a submit draws the page again whole. What it uses is
// declared in data/hooks.json, and scripts/check.mjs holds the two to each other.
(() => {
  const form = document.querySelector('[data-ws-inputs]');
  if (!form) return;
  form.addEventListener('input', (e) => {
    const c = e.target instanceof Element ? e.target.closest('[data-ws-input]') : null;
    if (!c) return;
    for (const o of form.querySelectorAll('[data-ws-value-for]')) {
      if (o.getAttribute('data-ws-value-for') !== c.getAttribute('name')) continue;
      const unit = o.getAttribute('data-ws-unit');
      o.textContent = unit ? `${c.value} ${unit}` : c.value;
    }
  });
  const go = form.querySelector('[data-ws-go]');
  if (go) go.setAttribute('hidden', '');
  let turn = 0;
  form.addEventListener('change', async () => {
    const url = new URL(location.href);
    url.search = new URLSearchParams(new FormData(form)).toString();
    const mine = ++turn;
    form.setAttribute('aria-busy', 'true');
    try {
      const answer = await fetch(url.href, { headers: { accept: 'text/html' } });
      const next = new DOMParser().parseFromString(await answer.text(), 'text/html');
      if (mine !== turn) return;
      const view = document.querySelector('[data-ws-view]'), nextView = next.querySelector('[data-ws-view]');
      if (view && nextView) view.replaceChildren(...nextView.childNodes);
      const right = document.querySelector('[data-ws-panel-body="right"]'), nextRight = next.querySelector('[data-ws-panel-body="right"]');
      if (right && nextRight) right.replaceChildren(...nextRight.childNodes);
      const themes = document.querySelector('[data-ws-themes]'), nextThemes = next.querySelector('[data-ws-themes]');
      if (themes && nextThemes) themes.replaceChildren(...nextThemes.childNodes);
      history.replaceState(null, '', url.href);
    } catch {
      form.submit();
    } finally {
      if (mine === turn) form.removeAttribute('aria-busy');
    }
  });
})();
