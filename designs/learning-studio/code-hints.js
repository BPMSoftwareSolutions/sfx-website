(() => {
  const panel = document.getElementById('ls-code-hint');
  const entries = globalThis.learningStudioCodeHints;
  if (!panel || !entries) return;
  const kind = panel.querySelector('[data-hint-kind]');
  const token = panel.querySelector('[data-hint-token]');
  const text = panel.querySelector('[data-hint-text]');
  let current;
  let leaving;
  let hoverPaused = false;

  function term(element) {
    return element?.closest?.('[data-code-hint]');
  }

  function hide() {
    clearTimeout(leaving);
    current?.removeAttribute('aria-describedby');
    current?.classList.remove('ls-code-hint-target');
    current = undefined;
    if (panel.hasAttribute('data-open')) {
      panel.hidePopover?.();
      panel.removeAttribute('data-open');
    }
  }

  function show(control) {
    clearTimeout(leaving);
    if (current === control) return;
    const entry = entries[control.dataset.codeHint];
    if (!entry) return;
    current?.removeAttribute('aria-describedby');
    current?.classList.remove('ls-code-hint-target');
    current = control;
    kind.textContent = entry.kind;
    token.textContent = control.textContent;
    text.textContent = entry.text;
    panel.toggleAttribute('data-top', control.getBoundingClientRect().top > window.innerHeight / 2);
    current.classList.add('ls-code-hint-target');
    if (!panel.hasAttribute('data-open')) {
      panel.setAttribute('data-open', '');
      panel.showPopover?.();
    }
    current.setAttribute('aria-describedby', panel.id);
  }

  function leave() {
    clearTimeout(leaving);
    if (document.activeElement !== current) leaving = setTimeout(hide, 160);
  }

  document.addEventListener('pointerover', (event) => {
    const control = term(event.target);
    if (control && !hoverPaused && event.pointerType !== 'touch') show(control);
  });
  document.addEventListener('pointermove', (event) => {
    if (!hoverPaused || (!event.movementX && !event.movementY)) return;
    hoverPaused = false;
    const control = term(event.target);
    if (control && event.pointerType !== 'touch') show(control);
  });
  document.addEventListener('pointerdown', (event) => {
    // The browser would scroll a tapped button into focus before dispatching its click.
    if (event.pointerType === 'touch' && term(event.target)?.matches('button')) event.preventDefault();
  });
  document.addEventListener('pointerout', (event) => {
    const control = term(event.target);
    if (control && current === control && term(event.relatedTarget) !== control) leave();
  });
  panel.addEventListener('pointerenter', () => clearTimeout(leaving));
  panel.addEventListener('pointerleave', leave);

  document.addEventListener('focusin', (event) => {
    const control = term(event.target);
    if (control) show(control);
    else hide();
  });
  document.addEventListener('click', (event) => {
    const control = term(event.target);
    if (control?.matches('button')) show(control);
    else if (!panel.contains(event.target)) hide();
  });
  document.addEventListener('keydown', (event) => {
    const editor = event.target.closest('[data-code-editor]');
    const control = term(event.target);
    if (event.key === 'Escape' && current) {
      event.preventDefault();
      event.stopPropagation();
      // Hiding a top-layer tooltip may expose another term under the stationary pointer.
      hoverPaused = true;
      hide();
      if (control) editor?.focus({ preventScroll: true });
      return;
    }
    if (!editor || (event.key !== 'F2' && (!control || !['ArrowLeft', 'ArrowRight'].includes(event.key)))) return;
    const controls = [...editor.querySelectorAll('[data-code-hint]')];
    const start = control ?? editor.querySelector('.ls-code-line:target [data-code-hint]');
    const offset = event.key === 'ArrowLeft' ? -1 : 1;
    const next = event.key === 'F2' ? start ?? controls[0] : controls[controls.indexOf(control) + offset];
    if (!next) return;
    event.preventDefault();
    next.focus({ preventScroll: true });
    next.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    show(next);
  }, true);
})();
