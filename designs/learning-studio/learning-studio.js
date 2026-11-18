// The Learning Studio preview's script. Everything works without it: tabs and cards are links, exercises and the
// capstone checklist are GET forms, a source term opens through the URL fragment. In the app the server draws the
// feedback for the answer in the query; in this static preview this script stands in for it, revealing the feedback
// already drawn for that answer. Like the Workbench's scripts, it builds no markup and sets no inline style.
(() => {
  const query = new URLSearchParams(location.search);

  /* exercises: ?<exercise>=<choice> */
  document.querySelectorAll('[data-exercise]').forEach((form) => {
    const notes = [...form.querySelectorAll('[data-feedback-for]')];
    const show = (choice) => notes.forEach((note) => { note.hidden = note.dataset.feedbackFor !== choice; });
    const answered = query.get(form.dataset.exercise);
    const input = answered === null ? null : form.querySelector(`input[value="${CSS.escape(answered)}"]`);
    if (input) {
      input.checked = true;
      show(answered);
      const fold = form.closest('details');
      if (fold) fold.open = true;
    }
    form.addEventListener('change', () => show(null));
  });

  /* the source inspector: a term opens its card; Clear returns to the term */
  const inspector = document.querySelector('.ls-inspector');
  if (inspector) {
    const clear = inspector.querySelector('[data-clear-symbol]');
    const controls = [...document.querySelectorAll('[data-symbol]')];
    let selected;
    let trigger;

    function select(id, control, moveFocus) {
      selected?.removeAttribute('data-selected');
      selected = id ? document.getElementById('symbol-' + id) : undefined;
      selected?.setAttribute('data-selected', '');
      trigger = control;
      controls.forEach((link) => {
        if (link.dataset.symbol === id) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      });
      if (moveFocus) selected?.focus();
    }

    controls.forEach((link) => link.addEventListener('click', (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      history.replaceState(null, '', '#symbol-' + link.dataset.symbol);
      select(link.dataset.symbol, link, true);
    }));
    clear.addEventListener('click', (event) => {
      event.preventDefault();
      const previous = trigger;
      history.replaceState(null, '', '#explore');
      select('', undefined, false);
      (previous ?? document.querySelector('.ls-symbol'))?.focus();
    });
    // The fragment opens a term without a script; ?term= opens one without scrolling, for the review page's frames.
    const opened = location.hash.startsWith('#symbol-') ? location.hash.slice('#symbol-'.length) : query.get('term');
    if (opened) select(opened, controls.find((link) => link.dataset.symbol === opened), false);
  }

  /* the capstone checklist: ?covered=<dimension>…, and a live count as categories are marked */
  const review = document.querySelector('[data-review]');
  if (review) {
    const boxes = [...review.querySelectorAll('input[type="checkbox"]')];
    const status = review.querySelector('[data-review-status]');
    const covered = new Set(query.getAll('covered'));
    boxes.forEach((box) => { box.checked = covered.has(box.value); });
    const update = () => {
      const missing = boxes.filter((box) => !box.checked);
      status.textContent = missing.length
        ? `${boxes.length - missing.length} of ${boxes.length} categories marked. Missing ${missing.map((box) => box.value).join(', ')}.`
        : `All ${boxes.length} categories marked. Ready for independent review.`;
    };
    review.addEventListener('change', update);
    if (covered.size) update();
  }
})();
