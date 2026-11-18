// The Learning Studio preview's script. Everything works without it: tabs and cards are links, exercises and the
// capstone checklist are GET forms, a source term opens through the URL fragment. In the app the server draws the
// feedback for the answer in the query; in this static preview this script stands in for it, revealing the feedback
// already drawn for that answer. Like the Workbench's scripts, it builds no markup and sets no inline style.
(() => {
  const query = new URLSearchParams(location.search);

  /* the lesson's tab bar: on a narrow screen the bar scrolls sideways, so the open tab is brought into it */
  const tabs = document.querySelector('.ls-tabs');
  const open = tabs?.querySelector('[aria-current="page"]');
  if (open && tabs.scrollWidth > tabs.clientWidth) {
    tabs.scrollLeft = open.offsetLeft - (tabs.clientWidth - open.offsetWidth) / 2;
  }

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
      if (!moveFocus || !selected) return;
      // The inspector stays in view on its own (beside the source, or at the bottom of a narrow view), so focus moves
      // without scrolling; on a narrow view the line just tapped is kept above the card.
      selected.focus({ preventScroll: true });
      const style = getComputedStyle(inspector);
      const view = document.getElementById('wb-view');
      if (control && view && style.position === 'sticky' && style.bottom !== 'auto') {
        const line = control.getBoundingClientRect();
        const card = inspector.getBoundingClientRect();
        if (line.bottom > card.top - 8) view.scrollBy(0, line.bottom - card.top + 16);
      }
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

  /* the capstone checklist: ?covered=<dimension>…, and a count beside the coverage-only note as dimensions are marked */
  const review = document.querySelector('[data-review]');
  if (review) {
    const boxes = [...review.querySelectorAll('input[type="checkbox"]')];
    const count = review.querySelector('[data-review-status]');
    const covered = new Set(query.getAll('covered'));
    boxes.forEach((box) => { box.checked = covered.has(box.value); });
    const update = () => {
      const missing = boxes.filter((box) => !box.checked);
      count.textContent = missing.length === boxes.length ? ''
        : missing.length ? `${boxes.length - missing.length} of ${boxes.length} dimensions marked. Missing ${missing.map((box) => box.value).join(', ')}.`
          : `All ${boxes.length} dimensions marked.`;
    };
    review.addEventListener('change', update);
    update();
  }
})();
