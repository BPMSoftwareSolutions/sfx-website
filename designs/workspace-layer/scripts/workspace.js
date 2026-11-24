// The workspace layer's runtime (designs/workspace-layer, a design that never ships). It does one thing: when a control of the situation changes, it
// submits the situation's form, so the page draws again from the new values; while a range moves, the readout beside it says the value. Everything
// works without it: the form has its own button. What it uses is declared in data/hooks.json, and scripts/check.mjs holds the two to each other.
(() => {
  const form = document.querySelector('[data-ws-inputs]');
  if (!form) return;
  const outs = [...form.querySelectorAll('[data-ws-value-for]')];
  form.addEventListener('input', (e) => {
    const c = e.target instanceof Element ? e.target.closest('[data-ws-input]') : null;
    if (!c) return;
    for (const o of outs) {
      if (o.getAttribute('data-ws-value-for') !== c.getAttribute('name')) continue;
      const unit = o.getAttribute('data-ws-unit');
      o.textContent = unit ? `${c.value} ${unit}` : c.value;
    }
  });
  form.addEventListener('change', () => form.requestSubmit());
  const go = form.querySelector('[data-ws-go]');
  if (go) go.setAttribute('hidden', '');
})();
