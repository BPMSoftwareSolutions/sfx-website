/* The Capability Composer's script (docs/capability-composer-plan.md 7.7, 6.5 to 6.8, CC16, CD5). It only enhances what
 * the server rendered: every edit is one of the composition's own forms, which work without it. It builds no markup,
 * sets no inline style, and uses exactly the hooks contracts/ui/workbench-compose-hooks.json declares (every selector,
 * class and attribute here is a literal, so the hooks the suite extracts are all the hooks there are).
 *
 *   Edits by pointer  A card dragged follows the pointer on the grid over its ghosted place; the drop submits that
 *                     card's move form (the outline's) with its new column and row. A catalog row dropped on the canvas
 *                     posts its Add form with where it was dropped, and the card shows as being read until the server
 *                     answers. A connector drawn from a product's mark: while it is drawn every input is a target and
 *                     none is judged (CC4); dropped on an input it submits that product's bind form with the input
 *                     chosen from the form's own list.
 *   After an edit     The page the server answers is fetched and its regions are swapped in as it rendered them (the
 *                     canvas has one renderer); its notice shows as the shell's toast. Whatever fails falls back to the
 *                     ordinary post, so the server's own page says what happened, and a dragged card returns to where
 *                     the server says it is (7.7).
 *   Pan and zoom      Drag the ground or scroll to pan; the zoom tools, Ctrl and the wheel, or a pinch to zoom. Zoom is
 *                     only size (6.6): the SVG's width and height, never its drawing.
 *   The keyboard      (6.8) On a focused card the arrows move focus card to card along the bindings (else to the
 *                     nearest card that way); Enter opens it in the inspector (its link); M moves it (the arrows nudge
 *                     it, Shift by five, Enter submits, Esc cancels); C connects from its product, the outline's list of
 *                     every input; Delete removes it. On a focused connector, Delete removes its binding and Left or
 *                     Right go to its ends. Ctrl+Z and Ctrl+Shift+Z submit Undo and Redo. Esc cancels a drag or closes
 *                     the inspector. On an evidence replay, Left and Right step through the kept steps. Keys typed into
 *                     a field are the field's.
 *   Touch             Drag a card to move it, drag the ground to pan, pinch to zoom; a long press opens the card in the
 *                     outline with its menu, where its products connect.
 *   Screen readers    The page's polite status line (outside the regions an edit swaps) says, in the frame's words its
 *                     data attributes carry, when a move or a connection starts, moves, ends or is cancelled.
 *   The toast's Undo  A change of meaning's notice offers Undo; it posts like any edit, and the page is swapped in.
 *   Conveniences      Kept in this browser only (6.7): the catalog folded, the OV3 panel's width, each composition's
 *                     pan and zoom. Every read and write is guarded, and the page is right without them.
 * Nothing here admits a run or posts anything but the composition's own edit forms, and none of those runs anything
 * (CC1, CC7). Under reduced motion nothing animates: everything moves in steps.
 */
(() => {
  'use strict';

  const doc = document;
  const app = doc.getElementById('wb-app');
  if (!app) return;

  const list = (nodes) => Array.prototype.slice.call(nodes);
  const mq = (q) => (window.matchMedia ? window.matchMedia(q) : null);
  const motionQuery = mq('(prefers-reduced-motion: reduce)');
  const reduceMotion = !!(motionQuery && motionQuery.matches);
  const phoneQuery = mq('(max-width: 767px)');
  const isPhone = () => !!(phoneQuery && phoneQuery.matches);
  const editable = (el) => !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName || ''));
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const num = (s, d) => {
    const n = parseFloat(s);
    return isFinite(n) ? n : d;
  };
  const r1 = (n) => Math.round(n * 10) / 10;
  const translate = (x, y) => 'translate(' + r1(x) + ' ' + r1(y) + ')';
  const closest = (el, test) => (el && el.closest ? test(el) : null);

  /* ---------------------------------------------------------- this browser's conveniences (6.7) */
  const KEY = { fold: 'sfx-wb-cc-catalog', width: 'sfx-wb-cc-ov3', view: 'sfx-wb-cc-view' };
  const store = () => {
    try { return window.localStorage; } catch (_) { return null; }
  };
  const load = (key) => {
    try {
      const s = store();
      return s ? s.getItem(key) : null;
    } catch (_) {
      return null;
    }
  };
  const save = (key, value) => {
    try {
      const s = store();
      if (s) s.setItem(key, value);
    } catch (_) { /* a convenience */ }
  };

  // What the script moves is rendered hidden by the server (7.7); an SVG element hides by the attribute alone.
  const show = (el, on) => {
    if (!el) return;
    if (on) el.removeAttribute('hidden');
    else el.setAttribute('hidden', '');
  };

  /* ----------------------------------------------------------------------- the regions */
  const view = () => doc.querySelector('#wb-view');
  const stage = () => doc.querySelector('.wb-cc-stage');
  const scroller = () => doc.querySelector('.wb-cc-canvas');
  /** The canvas drawn on this page (a simulation's is drawn read-only). */
  const anyCanvas = () => doc.querySelector('svg[data-wb-canvas]');
  /** The canvas the person edits: the compose page's. */
  const canvas = () => {
    const svg = anyCanvas();
    return svg && !svg.classList.contains('is-readonly') ? svg : null;
  };
  const compositionOf = (svg) => (svg ? svg.getAttribute('data-wb-canvas') || '' : '');
  const gridOf = (svg) => num(svg.getAttribute('data-wb-grid'), 0);

  /** A point on the screen in the drawing's own units (the SVG's user space, through every scale on the way). */
  function toSvg(svg, x, y) {
    const m = svg.getScreenCTM();
    if (!m || !window.DOMPoint) return null;
    const p = new window.DOMPoint(x, y).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  }
  const centre = (el) => {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };

  /* ---------------------------------------------------------- the composition's own forms */
  // The composer's edits: each changes the candidate or its layout and nothing else (7.5). Nothing else is posted here.
  const EDITS = ['compose-place', 'compose-move', 'compose-arrange', 'compose-expand', 'compose-bind', 'compose-unbind', 'compose-remove', 'compose-repin', 'compose-undo', 'compose-redo', 'compose-restore'];
  const intentOf = (form) => form.getAttribute('data-intent') || '';
  function formsOf(intent) {
    const root = view();
    return root ? list(root.querySelectorAll('form[data-intent]')).filter((f) => intentOf(f) === intent) : [];
  }
  function field(form, name) {
    const el = form.elements.namedItem(name);
    return el && typeof el.value === 'string' ? el : null;
  }
  function formFor(intent, name, value) {
    return formsOf(intent).filter((f) => {
      const el = field(f, name);
      return !!el && el.value === value;
    })[0] || null;
  }
  /** The furthest column and row a card may start at, as the move forms declare them. */
  function bounds() {
    const form = formsOf('compose-move')[0];
    const x = form ? field(form, 'x') : null;
    const y = form ? field(form, 'y') : null;
    return { x: x ? num(x.getAttribute('max'), Infinity) : Infinity, y: y ? num(y.getAttribute('max'), Infinity) : Infinity };
  }

  /* --------------------------------------------------------------- cards, marks, bindings */
  const cardsOf = (svg) => list(svg.querySelectorAll('[data-wb-card]'));
  const cardId = (card) => card.getAttribute('data-wb-card') || '';
  const cardById = (svg, id) => cardsOf(svg).filter((c) => cardId(c) === id)[0] || null;
  const linkOf = (el) => (el ? el.querySelector('a') : null);
  const portValue = (port) => port.getAttribute('data-wb-port') || '';
  /** The card a port value names: "card|role|contractId". */
  const portCard = (value) => value.split('|')[0];
  /** Each connector's binding and the cards at its two ends. */
  const bindingsOf = (svg) =>
    list(svg.querySelectorAll('[data-wb-binding]')).map((b) => ({
      el: b,
      id: b.getAttribute('data-wb-binding') || '',
      from: portCard(b.getAttribute('data-wb-from') || ''),
      to: portCard(b.getAttribute('data-wb-to') || ''),
    }));

  /**
   * The product (out) or input mark within reach of a point on the screen, nearest first; an input of the card a
   * connector starts from is never one (the outline's rule).
   */
  function markNear(svg, x, y, out, except) {
    let best = null;
    let reach = out ? 12 : 18;
    list(svg.querySelectorAll('.wb-cv-port[data-wb-port]')).forEach((port) => {
      const side = out ? port.classList.contains('is-out') : port.classList.contains('is-in');
      const mark = port.querySelector('.wb-cv-mark');
      const value = portValue(port);
      if (!side || !mark || (except && portCard(value) === except)) return;
      const c = centre(mark);
      const d = Math.hypot(c.x - x, c.y - y);
      if (d <= reach) {
        best = { port, value, c };
        reach = d;
      }
    });
    return best;
  }

  /** The card the arrow keys lead to: along the bindings when there are some that way, else the nearest that way. */
  function neighbour(svg, card, key) {
    const id = cardId(card);
    const along = key === 'ArrowRight'
      ? bindingsOf(svg).filter((b) => b.from === id).map((b) => b.to)
      : key === 'ArrowLeft' ? bindingsOf(svg).filter((b) => b.to === id).map((b) => b.from) : [];
    const here = centre(card);
    const across = key === 'ArrowLeft' || key === 'ArrowRight';
    const others = cardsOf(svg).filter((c) => c !== card);
    const bound = others.filter((c) => along.indexOf(cardId(c)) >= 0);
    const ahead = (p) => (key === 'ArrowRight' ? p.x > here.x + 1 : key === 'ArrowLeft' ? p.x < here.x - 1 : key === 'ArrowDown' ? p.y > here.y + 1 : p.y < here.y - 1);
    const pool = bound.length ? bound : others.filter((c) => ahead(centre(c)));
    let best = null;
    let score = Infinity;
    pool.forEach((c) => {
      const p = centre(c);
      const s = across ? Math.abs(p.x - here.x) + 2 * Math.abs(p.y - here.y) : Math.abs(p.y - here.y) + 2 * Math.abs(p.x - here.x);
      if (s < score) {
        best = c;
        score = s;
      }
    });
    return best;
  }
  /** The card nearest another, any way: where focus goes when that one is removed. */
  function nearest(svg, card) {
    const here = centre(card);
    let best = null;
    let d = Infinity;
    cardsOf(svg).forEach((c) => {
      if (c === card) return;
      const p = centre(c);
      const n = Math.hypot(p.x - here.x, p.y - here.y);
      if (n < d) {
        best = c;
        d = n;
      }
    });
    return best;
  }
  const focusCard = (card) => {
    const a = linkOf(card);
    if (a) a.focus();
  };

  /* ------------------------------------- what the canvas says while a card moves or a connector is drawn (6.8) */
  // The frame's words, as the page's status line carries them (6.6): {card} is a card's accessible name as the canvas
  // renders it, {x} and {y} its column and row as its move form has them, {contract} an input's contract id as drawn.
  const SAY = {
    move: (el) => el.getAttribute('data-wb-say-move'),
    drag: (el) => el.getAttribute('data-wb-say-drag'),
    at: (el) => el.getAttribute('data-wb-say-at'),
    placed: (el) => el.getAttribute('data-wb-say-placed'),
    stays: (el) => el.getAttribute('data-wb-say-stays'),
    connect: (el) => el.getAttribute('data-wb-say-connect'),
    connectNone: (el) => el.getAttribute('data-wb-say-connect-none'),
    draw: (el) => el.getAttribute('data-wb-say-draw'),
    over: (el) => el.getAttribute('data-wb-say-over'),
    bind: (el) => el.getAttribute('data-wb-say-bind'),
    cancelled: (el) => el.getAttribute('data-wb-say-cancelled'),
  };
  function say(kind, values) {
    const el = doc.querySelector('[data-wb-say]');
    const words = el ? SAY[kind](el) : '';
    if (!words) return;
    const text = words.replace(/\{([a-z]+)\}/g, (all, k) => (Object.prototype.hasOwnProperty.call(values, k) ? String(values[k]) : all));
    // The same words again are news too: a trailing no-break space makes the status line change.
    el.textContent = el.textContent === text ? text + '\u00a0' : text;
  }
  /** A card's accessible name, as the canvas renders it (its link's label), else its id. */
  const nameOfCard = (card) => {
    const a = card ? linkOf(card) : null;
    return (a && a.getAttribute('aria-label')) || (card ? cardId(card) : '');
  };

  /* ------------------------------------------------- an edit: posted, then the server's page swapped in */
  let busy = false;
  let ghostSize = { w: 0, h: 0 };

  /** The ordinary post: what the form does without this script (a drop's x and y go only where the form has them). */
  function native(form, extra) {
    Object.keys(extra || {}).forEach((k) => {
      const el = field(form, k);
      if (el) el.value = extra[k];
    });
    HTMLFormElement.prototype.submit.call(form);
  }

  /**
   * Post one of the composition's own edit forms as the browser would (urlencoded, same origin, its token and the
   * revision it was rendered at), with any extra fields (where a card was dropped), and swap in the page the server
   * answers. On a failure, undo() puts back what the script moved and the form is posted the ordinary way, or the
   * server's answer is opened. Returns whether the edit was sent.
   */
  function submitEdit(form, extra, undo, focusAfter) {
    if (busy || EDITS.indexOf(intentOf(form)) < 0) return false;
    if (!window.fetch || !window.DOMParser || !window.URLSearchParams || !window.FormData) {
      native(form, extra);
      return true;
    }
    busy = true;
    const st = stage();
    if (st) st.setAttribute('aria-busy', 'true');
    const body = new window.URLSearchParams(new window.FormData(form));
    Object.keys(extra || {}).forEach((k) => body.set(k, extra[k]));
    const id = compositionOf(anyCanvas());
    const failed = () => {
      busy = false;
      const now = stage();
      if (now) now.setAttribute('aria-busy', 'false');
      if (undo) undo();
    };
    window.fetch(form.action, { method: 'POST', body, credentials: 'same-origin', cache: 'no-store', headers: { Accept: 'text/html' } })
      .then((res) => res.text().then((text) => ({ res, text })))
      .then((answer) => {
        const page = new window.DOMParser().parseFromString(answer.text, 'text/html');
        busy = false;
        if (swapIn(page, answer.res.url, id, focusAfter)) return;
        failed();
        if (answer.res.ok) window.location.assign(answer.res.url);
        else native(form, extra);
      })
      .catch(() => {
        failed();
        native(form, extra);
      });
    return true;
  }

  // Any edit form the person submits goes the same way, so pan, zoom, scrolls and focus stay where they were: the
  // regions' own, and the toast's Undo (its toast is replaced, so focus goes to the regions).
  doc.addEventListener('submit', (e) => {
    const form = e.target;
    if (e.defaultPrevented || !form.matches || !form.matches('form[data-intent]') || EDITS.indexOf(intentOf(form)) < 0) return;
    const root = view();
    const svg = canvas();
    const inToast = !!svg && !!form.closest('.wb-toasts');
    if (!root || !anyCanvas() || !(root.contains(form) || inToast)) return;
    e.preventDefault();
    if (busy) return;
    // A connection from the keyboard ends with its bind form (6.8).
    const from = field(form, 'from');
    if (connecting && svg && intentOf(form) === 'compose-bind' && from && portCard(from.value) === connecting.card) say('bind', { card: nameOfCard(cardById(svg, connecting.card)) });
    submitEdit(form, {}, null, inToast ? { view: true } : null);
  });

  /** What had focus in the regions, told so it can be found again in the server's new rendering. */
  function focusKey() {
    const el = doc.activeElement;
    const root = view();
    if (!el || !root || el === root || !root.contains(el)) return null;
    if (el.id) return { id: el.id };
    const card = el.closest('[data-wb-card]');
    if (card) return { card: cardId(card) };
    const bind = el.closest('[data-wb-binding]');
    if (bind) return { binding: bind.getAttribute('data-wb-binding') || '' };
    const row = el.closest('li.wb-cat-row[data-wb-row]');
    if (row) return { row: row.getAttribute('data-wb-row') || '' };
    const form = el.closest('form[data-intent]');
    if (form) {
      const subject = ['card', 'binding', 'from', 'revision'].map((n) => field(form, n)).filter(Boolean)[0];
      return { intent: intentOf(form), name: subject ? subject.name : '', value: subject ? subject.value : '' };
    }
    return { view: true };
  }
  function focusAgain(k) {
    const root = view();
    if (!k || !root) return;
    const svg = canvas();
    let target = null;
    if (k.id) target = doc.getElementById(k.id);
    else if (k.card) target = svg ? linkOf(cardById(svg, k.card)) : null;
    else if (k.binding) target = svg ? linkOf((bindingsOf(svg).filter((b) => b.id === k.binding)[0] || {}).el) : null;
    else if (k.row) {
      const row = list(root.querySelectorAll('li.wb-cat-row[data-wb-row]')).filter((r) => r.getAttribute('data-wb-row') === k.row)[0];
      target = row ? row.querySelector('button') : null;
    } else if (k.intent) {
      const form = k.name ? formFor(k.intent, k.name, k.value) : formsOf(k.intent)[0];
      target = form ? form.querySelector('button') : null;
      const menu = target ? target.closest('details.wb-menu') : null;
      if (menu && !menu.open) target = menu.querySelector('summary');
    }
    if (target) target.focus({ preventScroll: !k.card });
    if (doc.activeElement !== target) root.focus({ preventScroll: true });
  }

  /** Where each region was scrolled, by region. */
  function scrolls() {
    const out = {};
    const at = (key, el) => {
      if (el) out[key] = { x: el.scrollLeft, y: el.scrollTop };
    };
    at('view', view());
    at('canvas', scroller());
    at('outline', doc.querySelector('.wb-cc-olwrap'));
    list(doc.querySelectorAll('.wb-cc-pb')).forEach((pb) => {
      const panel = pb.closest('.wb-cc-panel');
      if (panel && panel.id) at(panel.id, pb);
    });
    return out;
  }
  function scrollAgain(s) {
    const to = (key, el) => {
      if (!el || !s[key]) return;
      el.scrollLeft = s[key].x;
      el.scrollTop = s[key].y;
    };
    to('view', view());
    to('canvas', scroller());
    to('outline', doc.querySelector('.wb-cc-olwrap'));
    list(doc.querySelectorAll('.wb-cc-pb')).forEach((pb) => {
      const panel = pb.closest('.wb-cc-panel');
      if (panel && panel.id) to(panel.id, pb);
    });
  }

  /** Put the server's newer rendering of one region in place of the page's. */
  function replace(now, next) {
    if (now && next) now.parentNode.replaceChild(doc.importNode(next, true), now);
  }

  /**
   * The page the server answered, swapped in: the composer's regions (the catalog, the stage with the canvas and the
   * outline, the panel on the right), the band (the modes and the status strip), the phone's panel bar, the notice as
   * a toast, and the address without the notice. Only for this composition's own page; otherwise false.
   */
  function swapIn(page, url, id, focusAfter) {
    const next = page.querySelector('#wb-view');
    const svg = next ? next.querySelector('svg[data-wb-canvas]') : null;
    const now = view();
    if (!now || !next || !svg || svg.classList.contains('is-readonly') || compositionOf(svg) !== id) return false;
    const kept = scrolls();
    const focus = focusAfter || focusKey();
    const ask = doc.querySelector('#wb-cc-ask-in');
    const draft = ask && ask.value ? ask.value : '';
    gesture = null;
    moving = null;
    connecting = null;
    replace(now, next);
    replace(doc.querySelector('.wb-cc-bar'), page.querySelector('.wb-cc-bar'));
    replace(doc.querySelector('.wb-cc-sheetbar'), page.querySelector('.wb-cc-sheetbar'));
    const main = doc.querySelector('.wb-main');
    const nextMain = page.querySelector('.wb-main');
    if (main && nextMain) main.classList.toggle('has-sheet', nextMain.classList.contains('has-sheet'));
    if (page.title) doc.title = page.title;
    toastFrom(page);
    address(url);
    const again = doc.querySelector('#wb-cc-ask-in');
    if (draft && again && !again.value) again.value = draft;
    [view(), doc.querySelector('.wb-cc-bar')].forEach((root) => {
      if (!root) return;
      localize(root);
      armCopy(root);
    });
    enhance();
    scrollAgain(kept);
    focusAgain(focus);
    return true;
  }

  /** The address the answer was for, without its notice (a reload shouldn't repeat the toast). */
  function address(href) {
    if (!href || !window.history || !window.history.replaceState || !window.URL) return;
    const u = new window.URL(href, window.location.href);
    if (u.origin !== window.location.origin) return;
    u.searchParams.delete('notice');
    u.searchParams.delete('from');
    window.history.replaceState(window.history.state, '', u.pathname + u.search + u.hash);
  }

  /* The answer's notice, shown as the shell shows its toasts: an ok one dismisses itself, and the pointer or focus holds it. */
  function toastFrom(page) {
    list(doc.querySelectorAll('.wb-toasts')).forEach((t) => t.parentNode.removeChild(t));
    const next = page.querySelector('.wb-toasts');
    if (!next) return;
    const node = doc.importNode(next, true);
    app.parentNode.insertBefore(node, app.nextSibling);
    const toast = node.querySelector('[data-wb-toast]');
    if (!toast) return;
    let timer = 0;
    // A toast with Undo stays longer, as the shell's does.
    let left = toast.querySelector('form[data-undo]') ? 9000 : 6000;
    let started = 0;
    const hide = () => {
      clearTimeout(timer);
      toast.classList.add('wb-toast-out');
      window.setTimeout(() => show(toast, false), reduceMotion ? 0 : 260);
    };
    const run = () => {
      started = Date.now();
      timer = window.setTimeout(hide, left);
    };
    const hold = () => {
      clearTimeout(timer);
      left = Math.max(1500, left - (Date.now() - started));
      toast.classList.add('wb-toast-hold');
    };
    const resume = () => {
      toast.classList.remove('wb-toast-hold');
      run();
    };
    if (toast.getAttribute('data-wb-toast') === 'ok') {
      toast.style.setProperty('--wb-toast-ms', left + 'ms');
      toast.classList.add('wb-toast-timed');
      run();
      toast.addEventListener('mouseenter', hold);
      toast.addEventListener('mouseleave', resume);
      toast.addEventListener('focusin', hold);
      toast.addEventListener('focusout', resume);
    }
    const dismiss = toast.querySelector('[data-wb-dismiss]');
    if (dismiss) {
      dismiss.addEventListener('click', (e) => {
        e.preventDefault();
        hide();
      });
    }
  }

  /* Swapped-in times read in the viewer's time zone, and copy buttons armed, as the shell does for the page it loaded. */
  function localize(root) {
    const today = new Date().toDateString();
    list(root.querySelectorAll('time[data-wb-time]')).forEach((t) => {
      const d = new Date(t.getAttribute('datetime') || '');
      if (isNaN(d.getTime())) return;
      t.textContent = d.toDateString() === today
        ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : d.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
      t.title = d.toLocaleString();
    });
  }
  function armCopy(root) {
    if (!navigator.clipboard || !navigator.clipboard.writeText) return;
    list(root.querySelectorAll('[data-copy]')).forEach((btn) => {
      btn.hidden = false;
      btn.addEventListener('click', () => {
        navigator.clipboard.writeText(btn.getAttribute('data-copy') || '').then(() => {
          btn.classList.add('is-copied');
          window.setTimeout(() => btn.classList.remove('is-copied'), 2500);
        });
      });
    });
  }

  /* --------------------------------------------------------- moving a card (pointer and keyboard) */
  /** Lift a card to move it: drawn above the others, its place ghosted, its move form found. */
  function lift(svg, card) {
    const id = cardId(card);
    const form = formFor('compose-move', 'card', id);
    const G = gridOf(svg);
    const fx = form ? field(form, 'x') : null;
    const fy = form ? field(form, 'y') : null;
    if (!form || !fx || !fy || !G) return null;
    const b = bounds();
    const box = card.querySelector('.wb-cv-box');
    const m = { svg, card, id, form, G, gx: num(fx.value, 0), gy: num(fy.value, 0), maxX: b.x, maxY: b.y, transform: card.getAttribute('transform') || '', parent: card.parentNode, next: card.nextSibling };
    m.nx = m.gx;
    m.ny = m.gy;
    const focused = card.contains(doc.activeElement) ? doc.activeElement : null;
    m.parent.appendChild(card);
    if (focused) focused.focus({ preventScroll: true });
    card.classList.add('is-dragged');
    const ghost = svg.querySelector('[data-wb-drag]');
    if (ghost && box) {
      ghost.setAttribute('x', String(m.gx * G));
      ghost.setAttribute('y', String(m.gy * G));
      ghost.setAttribute('width', String(num(box.getAttribute('width'), 0)));
      ghost.setAttribute('height', String(num(box.getAttribute('height'), 0)));
      show(ghost, true);
    }
    return m;
  }
  /** A lifted card at a column and row, within the grid. */
  function moveTo(m, x, y) {
    m.nx = clamp(x, 0, m.maxX);
    m.ny = clamp(y, 0, m.maxY);
    m.card.setAttribute('transform', translate(m.nx * m.G, m.ny * m.G));
  }
  /** A lifted card back where the server drew it. */
  function putBack(m) {
    if (!m || !m.card.isConnected) return;
    m.card.classList.remove('is-dragged');
    if (m.transform) m.card.setAttribute('transform', m.transform);
    const focused = m.card.contains(doc.activeElement) ? doc.activeElement : null;
    if (m.next && m.next.parentNode === m.parent) m.parent.insertBefore(m.card, m.next);
    if (focused) focused.focus({ preventScroll: true });
    show(m.svg.querySelector('[data-wb-drag]'), false);
  }
  /** Submit a lifted card's move form with where it is now; one that didn't move goes back. */
  function settle(m) {
    if (m.nx === m.gx && m.ny === m.gy) {
      putBack(m);
      return;
    }
    if (!submitEdit(m.form, { x: String(m.nx), y: String(m.ny) }, () => putBack(m), { card: m.id })) putBack(m);
  }
  /** A move ended: placed where it is now (its form posts), or back where the server has it; and said so. */
  function endMove(m, place) {
    const card = nameOfCard(m.card);
    if (place && (m.nx !== m.gx || m.ny !== m.gy)) {
      say('placed', { card, x: m.nx, y: m.ny });
      settle(m);
      return;
    }
    say('stays', { card, x: m.gx, y: m.gy });
    putBack(m);
  }

  /* --------------------------------------------------------------------------- drawing a connector */
  /** The bezier the server draws a connector with (src/lib/canvas-layout.js connector), to the point itself. */
  function curve(x1, y1, x2, y2) {
    const dx = x2 > x1 + 40 ? Math.max(48, (x2 - x1) * 0.5) : 120;
    return 'M' + r1(x1) + ' ' + r1(y1) + 'C' + r1(x1 + dx) + ' ' + r1(y1) + ' ' + r1(x2 - dx) + ' ' + r1(y2) + ' ' + r1(x2) + ' ' + r1(y2);
  }
  /** Start drawing from a product: its bind form and the inputs it lists; every input of another card is a target (CC4). */
  function beginDraw(g) {
    const form = formFor('compose-bind', 'from', g.from.value);
    const select = form ? field(form, 'to') : null;
    const drawing = g.svg.querySelector('[data-wb-drawing]');
    const mark = g.from.port.querySelector('.wb-cv-mark');
    if (!form || !select || !select.options || !drawing || !mark) return false;
    const c = centre(mark);
    g.form = form;
    g.targets = list(select.options).map((o) => o.value).filter(Boolean);
    g.fromCard = portCard(g.from.value);
    g.start = toSvg(g.svg, c.x, c.y);
    g.over = null;
    g.from.port.classList.add('is-from');
    list(g.svg.querySelectorAll('.wb-cv-port[data-wb-port]')).forEach((p) => {
      if (p.classList.contains('is-in') && portCard(portValue(p)) !== g.fromCard) p.classList.add('is-target');
    });
    show(drawing, true);
    return !!g.start;
  }
  /** The connector to the pointer, or to the input mark it is over (the hint steps aside: nothing is judged). */
  function drawTo(g, x, y) {
    const over = markNear(g.svg, x, y, false, g.fromCard);
    g.over = over && g.targets.indexOf(over.value) >= 0 ? over : null;
    // Over another input than last said: which card's, and its contract (as drawn; nothing is judged).
    const value = g.over ? g.over.value : '';
    if (value && value !== g.said) say('over', { card: nameOfCard(cardById(g.svg, portCard(value))), contract: value.split('|').slice(2).join('|') });
    g.said = value;
    const end = g.over ? toSvg(g.svg, g.over.c.x, g.over.c.y) : toSvg(g.svg, x, y);
    const drawing = g.svg.querySelector('[data-wb-drawing]');
    if (!end || !drawing) return;
    const path = drawing.querySelector('path');
    const dot = drawing.querySelector('circle');
    const hint = drawing.querySelector('[data-wb-drawing-hint]');
    if (path) path.setAttribute('d', curve(g.start.x, g.start.y, end.x, end.y));
    if (dot) {
      dot.setAttribute('cx', String(r1(end.x)));
      dot.setAttribute('cy', String(r1(end.y)));
    }
    if (hint) {
      hint.setAttribute('transform', translate(end.x, end.y));
      show(hint, !g.over);
    }
  }
  function stopDrawing(g) {
    show(g.svg.querySelector('[data-wb-drawing]'), false);
    list(g.svg.querySelectorAll('.wb-cv-port[data-wb-port]')).forEach((p) => p.classList.remove('is-target', 'is-from'));
  }
  /** Dropped on an input: the product's bind form with that input chosen. Anywhere else: nothing. */
  function finishDraw(g, x, y) {
    drawTo(g, x, y);
    const over = g.over;
    if (!over) {
      stopDrawing(g);
      say('cancelled', {});
      return;
    }
    say('bind', { card: nameOfCard(cardById(g.svg, g.fromCard)) });
    if (!submitEdit(g.form, { to: over.value }, () => stopDrawing(g), { card: g.fromCard })) stopDrawing(g);
  }

  /* ------------------------------------------------------------------------------- pan and zoom */
  const ZOOM = { min: 0.25, max: 2, steps: [0.25, 0.33, 0.5, 0.67, 0.8, 1, 1.25, 1.5, 2] };
  /** 'fit' (the canvas as wide as the stage, at most its own size) or a scale of the drawing's own size. */
  let zoom = 'fit';
  const natural = (svg) => {
    const v = (svg.getAttribute('viewBox') || '').split(/[\s,]+/);
    return { w: num(v[2], 0), h: num(v[3], 0) };
  };
  const scaleOf = (svg) => {
    const n = natural(svg);
    const w = svg.getBoundingClientRect().width;
    return n.w && w ? w / n.w : 0;
  };
  const scaleNow = () => {
    const svg = anyCanvas();
    return zoom === 'fit' ? (svg ? scaleOf(svg) : 0) : zoom;
  };
  /** Zoom is only size (6.6): the SVG's width and height; the point under the anchor stays where it is. */
  function setZoom(z, anchor, remember) {
    const svg = anyCanvas();
    const sc = scroller();
    if (!svg || !sc) return;
    const n = natural(svg);
    if (!n.w || !n.h) return;
    const before = svg.getBoundingClientRect();
    const box = sc.getBoundingClientRect();
    const a = anchor || { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    const fx = before.width ? (a.x - before.left) / before.width : 0.5;
    const fy = before.height ? (a.y - before.top) / before.height : 0.5;
    zoom = z;
    if (z === 'fit') {
      svg.classList.remove('is-zoomed');
      svg.setAttribute('width', String(n.w));
      svg.setAttribute('height', String(n.h));
    } else {
      svg.classList.add('is-zoomed');
      svg.setAttribute('width', String(Math.round(n.w * z)));
      svg.setAttribute('height', String(Math.round(n.h * z)));
    }
    const after = svg.getBoundingClientRect();
    if (before.width && after.width) {
      sc.scrollLeft += after.left + fx * after.width - a.x;
      sc.scrollTop += after.top + fy * after.height - a.y;
    }
    zoomTools();
    if (remember !== false) saveView();
  }
  function zoomBy(dir) {
    const s = scaleNow();
    if (!s) return;
    const next = dir > 0 ? ZOOM.steps.filter((v) => v > s + 0.01)[0] : ZOOM.steps.filter((v) => v < s - 0.01).pop();
    if (next !== undefined) setZoom(next);
  }
  function fit() {
    setZoom('fit');
    const sc = scroller();
    if (sc) {
      sc.scrollLeft = 0;
      sc.scrollTop = 0;
    }
    saveView();
  }
  /** Fit says whether it is on; zoom in and out say when they can go no further. */
  function zoomTools() {
    const s = scaleNow();
    const fitted = zoom === 'fit';
    list(doc.querySelectorAll('[data-wb-zoom]')).forEach((b) => {
      const k = b.getAttribute('data-wb-zoom');
      if (k === 'fit') {
        b.classList.toggle('is-on', fitted);
        b.setAttribute('aria-pressed', String(fitted));
      } else if (s) {
        b.setAttribute('aria-disabled', String(k === 'in' ? s >= ZOOM.max - 0.01 : s <= ZOOM.min + 0.01));
      }
    });
  }
  function onWheel(e) {
    if (!(e.ctrlKey || e.metaKey)) return;
    const s = scaleNow();
    if (!s) return;
    e.preventDefault();
    setZoom(clamp(s * Math.exp(-e.deltaY * 0.002), ZOOM.min, ZOOM.max), { x: e.clientX, y: e.clientY });
  }

  /** Each composition's pan and zoom, the twenty most recent, in this browser. */
  function views() {
    try {
      const all = JSON.parse(load(KEY.view) || '{}');
      return all && typeof all === 'object' ? all : {};
    } catch (_) {
      return {};
    }
  }
  function saveView() {
    const svg = canvas();
    const sc = scroller();
    const id = compositionOf(svg);
    if (!svg || !sc || !id) return;
    const all = views();
    all[id] = { z: zoom, x: Math.round(sc.scrollLeft), y: Math.round(sc.scrollTop), t: Date.now() };
    const kept = {};
    Object.keys(all)
      .filter((k) => all[k] && typeof all[k].t === 'number')
      .sort((a, b) => all[b].t - all[a].t)
      .slice(0, 20)
      .forEach((k) => { kept[k] = all[k]; });
    save(KEY.view, JSON.stringify(kept));
  }
  let scrollTimer = 0;
  function onScroll() {
    clearTimeout(scrollTimer);
    scrollTimer = window.setTimeout(saveView, 250);
  }
  function restoreView() {
    const svg = canvas();
    const sc = scroller();
    const v = views()[compositionOf(svg)];
    if (!svg || !sc || !v || isPhone()) return;
    const z = v.z === 'fit' ? 'fit' : num(v.z, NaN);
    if (z !== 'fit' && !(z >= ZOOM.min && z <= ZOOM.max)) return;
    setZoom(z, null, false);
    sc.scrollLeft = Math.max(0, num(v.x, 0));
    sc.scrollTop = Math.max(0, num(v.y, 0));
  }

  /* -------------------------------------------------------------------------------- pointers */
  const pointers = new Map();
  /** One gesture at a time: a card, a connector, the ground (pan), a pinch, or the OV3 panel's edge. */
  let gesture = null;
  /** The click that ends a drag is the drag's, not the link's under it. */
  let swallowNext = false;
  const capture = (el, id) => {
    try { el.setPointerCapture(id); } catch (_) { /* the pointer has gone */ }
  };
  const pair = () => Array.from(pointers.values()).slice(0, 2);
  const spread = (p) => Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
  const middle = (p) => ({ x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2 });

  /** Leave whatever a gesture moved as the server drew it (and say so of a move or a connector). */
  function cancelGesture() {
    const g = gesture;
    gesture = null;
    if (!g) return;
    clearTimeout(g.press);
    if (g.kind === 'card' && g.m) endMove(g.m, false);
    else if (g.kind === 'draw' && g.live) {
      stopDrawing(g);
      say('cancelled', {});
    } else if (g.kind === 'pan' && g.sc) g.sc.classList.remove('is-panning');
  }

  /**
   * A long press on a card: its menu, as the server renders it. The outline view with the card selected: the inspector
   * on the card, and the card's outline entry with its menu of forms and its products' lists to connect from.
   */
  function cardMenu(id) {
    if (!window.URL) return;
    const u = new window.URL(window.location.href);
    ['notice', 'from', 'binding', 'inspect', 'panel'].forEach((k) => u.searchParams.delete(k));
    u.searchParams.set('outline', '1');
    u.searchParams.set('card', id);
    window.location.assign(u.pathname + u.search);
  }
  function longPress() {
    const g = gesture;
    if (!g || g.kind !== 'card' || g.live) return;
    gesture = null;
    swallowNext = true;
    cardMenu(cardId(g.card));
  }

  doc.addEventListener('pointerdown', (e) => {
    swallowNext = false;
    const t = e.target;
    const sizer = closest(t, (el) => el.closest('[data-wb-size]'));
    if (sizer) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const panel = doc.querySelector('#wb-cc-ov3');
      if (!panel) return;
      e.preventDefault();
      cancelGesture();
      gesture = { kind: 'size', id: e.pointerId, x0: e.clientX, w0: panel.getBoundingClientRect().width };
      capture(sizer, e.pointerId);
      return;
    }
    const sc = closest(t, (el) => el.closest('.wb-cc-canvas'));
    if (!sc || !sc.classList.contains('is-live')) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (e.pointerType === 'touch' && pointers.size === 2) {
      cancelGesture();
      const p = pair();
      gesture = { kind: 'pinch', sc, d0: spread(p), z0: scaleNow() };
      return;
    }
    if (gesture || busy || moving || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const svg = anyCanvas();
    if (!svg) return;
    const touch = e.pointerType !== 'mouse';
    const base = { id: e.pointerId, sc, svg, x0: e.clientX, y0: e.clientY, touch, live: false, press: 0 };
    if (svg === canvas() && svg.contains(t)) {
      const from = markNear(svg, e.clientX, e.clientY, true, '');
      if (from) {
        e.preventDefault();
        gesture = Object.assign(base, { kind: 'draw', from });
        return;
      }
      const card = t.closest('[data-wb-card]');
      if (card) {
        gesture = Object.assign(base, { kind: 'card', card, m: null });
        if (touch) gesture.press = window.setTimeout(longPress, 550);
        return;
      }
    }
    // The ground pans. A connector's link and the empty canvas's ways to begin are for following; a mouse on the
    // canvas's own edge is on its scrollbars.
    if (t.closest('a, button') || (t === sc && !touch)) return;
    e.preventDefault();
    gesture = Object.assign(base, { kind: 'pan', sx: sc.scrollLeft, sy: sc.scrollTop });
  });

  doc.addEventListener('pointermove', (e) => {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture;
    if (!g) return;
    if (g.kind === 'pinch') {
      const p = pair();
      if (p.length === 2 && g.d0 && g.z0) setZoom(clamp((g.z0 * spread(p)) / g.d0, ZOOM.min, ZOOM.max), middle(p), false);
      return;
    }
    if (e.pointerId !== g.id) return;
    if (g.kind === 'size') {
      setWidth(g.w0 + (g.x0 - e.clientX), false);
      return;
    }
    const dx = e.clientX - g.x0;
    const dy = e.clientY - g.y0;
    const far = Math.hypot(dx, dy) >= (g.touch ? 8 : 4);
    if (g.kind === 'card') {
      if (!g.live) {
        if (!far) return;
        clearTimeout(g.press);
        g.m = lift(g.svg, g.card);
        g.p0 = toSvg(g.svg, g.x0, g.y0);
        if (!g.m || !g.p0) {
          if (g.m) putBack(g.m);
          gesture = null;
          return;
        }
        g.live = true;
        capture(g.sc, e.pointerId);
        say('drag', { card: nameOfCard(g.card) });
      }
      const p = toSvg(g.svg, e.clientX, e.clientY);
      if (p) moveTo(g.m, Math.round(g.m.gx + (p.x - g.p0.x) / g.m.G), Math.round(g.m.gy + (p.y - g.p0.y) / g.m.G));
    } else if (g.kind === 'draw') {
      if (!g.live) {
        if (!far) return;
        if (!beginDraw(g)) {
          stopDrawing(g);
          gesture = null;
          return;
        }
        g.live = true;
        capture(g.sc, e.pointerId);
        say('draw', { card: nameOfCard(cardById(g.svg, g.fromCard)) });
      }
      drawTo(g, e.clientX, e.clientY);
    } else if (g.kind === 'pan') {
      if (!g.live) {
        if (!far) return;
        g.live = true;
        g.sc.classList.add('is-panning');
        capture(g.sc, e.pointerId);
      }
      g.sc.scrollLeft = g.sx - dx;
      g.sc.scrollTop = g.sy - dy;
    }
  });

  function pointerEnd(e, cancelled) {
    pointers.delete(e.pointerId);
    const g = gesture;
    if (!g) return;
    if (g.kind === 'pinch') {
      if (pointers.size < 2) {
        gesture = null;
        saveView();
      }
      return;
    }
    if (e.pointerId !== g.id) return;
    gesture = null;
    clearTimeout(g.press);
    if (g.kind === 'size') {
      if (applied) setWidth(applied, true);
      return;
    }
    if (!g.live) return;
    swallowNext = true;
    if (g.kind === 'card') endMove(g.m, !cancelled);
    else if (g.kind === 'draw') {
      if (cancelled) {
        stopDrawing(g);
        say('cancelled', {});
      } else finishDraw(g, e.clientX, e.clientY);
    } else if (g.kind === 'pan') {
      g.sc.classList.remove('is-panning');
      saveView();
    }
  }
  doc.addEventListener('pointerup', (e) => pointerEnd(e, false));
  doc.addEventListener('pointercancel', (e) => pointerEnd(e, true));
  doc.addEventListener('click', (e) => {
    if (!swallowNext) return;
    swallowNext = false;
    e.preventDefault();
    e.stopPropagation();
  }, true);
  // A long press on a card is the card's menu, not the browser's.
  doc.addEventListener('contextmenu', (e) => {
    const g = gesture;
    if ((swallowNext || (g && g.kind === 'card' && g.touch)) && closest(e.target, (el) => el.closest('.wb-cc-canvas'))) e.preventDefault();
  });

  /* --------------------------------------------------------- a catalog row dropped on the canvas */
  let dragRow = null;
  /** Where a card dropped at a point lands: the pointer at its top edge's middle, on the grid. */
  function dropAt(svg, x, y) {
    const G = gridOf(svg);
    const p = toSvg(svg, x, y);
    if (!G || !p) return null;
    const b = bounds();
    return { G, x: clamp(Math.round((p.x - ghostSize.w / 2) / G), 0, b.x), y: clamp(Math.round(p.y / G) - 1, 0, b.y) };
  }
  function endRowDrag() {
    if (dragRow) dragRow.classList.remove('is-dragging');
    dragRow = null;
    const svg = canvas();
    if (svg && !gesture) show(svg.querySelector('[data-wb-drag]'), false);
  }
  doc.addEventListener('dragstart', (e) => {
    const t = e.target;
    if (!t || !t.closest) return;
    // The canvas's own links don't drag as links: a card is moved by the pointer.
    if (t.closest('.wb-cc-canvas')) {
      e.preventDefault();
      return;
    }
    const row = t.closest('li.wb-cat-row[data-wb-row]');
    const form = row ? row.querySelector('form.wb-cat-add') : null;
    if (!row || !form || !canvas() || busy) return;
    dragRow = row;
    row.classList.add('is-dragging');
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'copy';
      e.dataTransfer.setData('text/plain', row.getAttribute('data-wb-row') || '');
    }
  });
  // The canvas takes the drop wherever the pointer enters or moves over it (HTML's drag and drop asks both), and the
  // ghost shows where the card would land.
  const overCanvas = (e) => {
    if (!dragRow) return;
    const sc = closest(e.target, (el) => el.closest('.wb-cc-canvas'));
    const svg = canvas();
    if (!sc || !svg) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
    const at = dropAt(svg, e.clientX, e.clientY);
    const ghost = svg.querySelector('[data-wb-drag]');
    if (!at || !ghost) return;
    ghost.setAttribute('x', String(at.x * at.G));
    ghost.setAttribute('y', String(at.y * at.G));
    ghost.setAttribute('width', String(ghostSize.w));
    ghost.setAttribute('height', String(ghostSize.h));
    show(ghost, true);
  };
  doc.addEventListener('dragenter', overCanvas);
  doc.addEventListener('dragover', overCanvas);
  doc.addEventListener('dragleave', (e) => {
    const sc = dragRow ? closest(e.target, (el) => el.closest('.wb-cc-canvas')) : null;
    const svg = canvas();
    if (sc && svg && !sc.contains(e.relatedTarget)) show(svg.querySelector('[data-wb-drag]'), false);
  });
  doc.addEventListener('drop', (e) => {
    const row = dragRow;
    const sc = row ? closest(e.target, (el) => el.closest('.wb-cc-canvas')) : null;
    const svg = canvas();
    if (!row || !sc || !svg) return;
    e.preventDefault();
    const form = row.querySelector('form.wb-cat-add');
    const at = dropAt(svg, e.clientX, e.clientY);
    const key = { row: row.getAttribute('data-wb-row') || '' };
    endRowDrag();
    if (!form || !at) return;
    // A card whose declaration is being read, where it was dropped, until the server answers (screen 4).
    const reading = svg.querySelector('[data-wb-resolving]');
    if (reading) {
      reading.setAttribute('transform', translate(at.x * at.G, at.y * at.G));
      show(reading, true);
    }
    const undo = () => show(reading, false);
    if (!submitEdit(form, { x: String(at.x), y: String(at.y) }, undo, key)) undo();
  });
  doc.addEventListener('dragend', endRowDrag);

  /* -------------------------------------------------------------------------------- the keyboard */
  /** A card moved from the keyboard (6.8): the arrows nudge it, Enter submits its move form, Esc puts it back. */
  let moving = null;
  /** The outline shown in place of the canvas to connect from a card's product, by its list of every input. */
  let connecting = null;
  const KEYS = 'ArrowLeft ArrowRight ArrowUp ArrowDown Enter M C Delete';

  function connectFrom(card) {
    const id = cardId(card);
    const form = formsOf('compose-bind').filter((f) => {
      const from = field(f, 'from');
      return !!from && portCard(from.value) === id;
    })[0];
    const move = formFor('compose-move', 'card', id);
    const item = move ? move.closest('.wb-ol-card') : null;
    // No product, or no other card's input to offer it to: the card's own outline entry says so.
    const target = form ? field(form, 'to') : item ? item.querySelector('summary') : null;
    const st = stage();
    if (!target || !st) return;
    const shown = st.classList.contains('is-outline');
    if (!shown) st.classList.add('is-outline');
    connecting = { card: id, shown: !shown };
    target.focus();
    say(form ? 'connect' : 'connectNone', { card: nameOfCard(card) });
  }
  function endConnect(refocus) {
    const c = connecting;
    connecting = null;
    if (!c) return;
    const st = stage();
    if (c.shown && st) st.classList.remove('is-outline');
    const svg = canvas();
    if (refocus && svg) {
      const card = cardById(svg, c.card);
      if (card) focusCard(card);
    }
  }

  function moveKeys(e) {
    const m = moving;
    const step = e.shiftKey ? 5 : 1;
    const key = e.key;
    const arrow = key === 'ArrowLeft' || key === 'ArrowRight' || key === 'ArrowUp' || key === 'ArrowDown';
    if (key === 'ArrowLeft') moveTo(m, m.nx - step, m.ny);
    else if (key === 'ArrowRight') moveTo(m, m.nx + step, m.ny);
    else if (key === 'ArrowUp') moveTo(m, m.nx, m.ny - step);
    else if (key === 'ArrowDown') moveTo(m, m.nx, m.ny + step);
    else if (key === 'Enter') {
      moving = null;
      endMove(m, true);
    } else if (key === 'Escape') {
      moving = null;
      endMove(m, false);
    } else {
      if (key === 'Tab') {
        moving = null;
        endMove(m, false);
      }
      return;
    }
    e.preventDefault();
    if (arrow) say('at', { x: m.nx, y: m.ny });
    if (moving && m.card.scrollIntoView) m.card.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  // Focus leaving a card being moved ends the move, where the server has it.
  doc.addEventListener('focusout', (e) => {
    const m = moving;
    if (!m || !m.card.contains(e.target) || (e.relatedTarget && m.card.contains(e.relatedTarget))) return;
    moving = null;
    endMove(m, false);
  });

  function cardKeys(e, svg, card) {
    const key = e.key;
    const id = cardId(card);
    if (key === 'ArrowLeft' || key === 'ArrowRight' || key === 'ArrowUp' || key === 'ArrowDown') {
      e.preventDefault();
      const next = neighbour(svg, card, key);
      if (next) focusCard(next);
    } else if (key === 'm' || key === 'M') {
      e.preventDefault();
      if (!busy) moving = lift(svg, card);
      if (moving) say('move', { card: nameOfCard(card) });
    } else if (key === 'c' || key === 'C') {
      e.preventDefault();
      connectFrom(card);
    } else if (key === 'Delete' || key === 'Backspace') {
      const form = formFor('compose-remove', 'card', id);
      if (!form || busy) return;
      e.preventDefault();
      const after = nearest(svg, card);
      submitEdit(form, {}, null, after ? { card: cardId(after) } : { view: true });
    }
  }
  function bindingKeys(e, svg, el) {
    const key = e.key;
    const b = bindingsOf(svg).filter((x) => x.el === el)[0];
    if (!b) return;
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      e.preventDefault();
      const card = cardById(svg, key === 'ArrowLeft' ? b.from : b.to);
      if (card) focusCard(card);
    } else if (key === 'Delete' || key === 'Backspace') {
      const form = formFor('compose-unbind', 'binding', b.id);
      if (!form || busy) return;
      e.preventDefault();
      submitEdit(form, {}, null, { card: b.from });
    }
  }
  /** Ctrl+Z and Ctrl+Shift+Z: the toolbar's Undo and Redo, while there is something to return to. */
  function undoRedo(e, intent) {
    const form = formsOf(intent)[0];
    if (!form || busy) return;
    e.preventDefault();
    submitEdit(form, {}, null, null);
  }
  /** An evidence replay's kept steps are links: Left and Right follow the one before or after the step shown. */
  function stepReplay(e) {
    const t = e.target;
    const root = view();
    if (t !== doc.body && !(root && root.contains(t))) return;
    const steps = list(doc.querySelectorAll('.wb-rp-a'));
    if (!steps.length) return;
    const at = steps.map((a) => a.getAttribute('aria-current')).indexOf('step');
    const to = e.key === 'ArrowRight' ? at + 1 : at - 1;
    if (to < 0 || to >= steps.length) return;
    e.preventDefault();
    window.location.assign(steps[to].href);
  }
  /** Esc: a drag or a connection stops; otherwise the inspector closes (its own close link). */
  function escape(e) {
    if (gesture && (gesture.live || gesture.kind === 'pinch')) {
      e.preventDefault();
      swallowNext = true;
      cancelGesture();
      return;
    }
    if (connecting) {
      e.preventDefault();
      endConnect(true);
      say('cancelled', {});
      return;
    }
    if (editable(e.target) || doc.querySelector('dialog[open]') || doc.querySelector('details.wb-menu[open]')) return;
    const close = doc.querySelector('.wb-cc-insp .wb-cc-ph a');
    if (close) {
      e.preventDefault();
      close.click();
    }
  }

  doc.addEventListener('keydown', (e) => {
    swallowNext = false;
    if (e.defaultPrevented || e.isComposing) return;
    if (moving) {
      moveKeys(e);
      return;
    }
    const t = e.target;
    const key = e.key;
    const sizer = closest(t, (el) => el.closest('[data-wb-size]'));
    if (sizer) {
      sizeKeys(e);
      return;
    }
    if (key === 'Escape') {
      escape(e);
      return;
    }
    if (editable(t) || doc.querySelector('dialog[open]') || closest(t, (el) => el.closest('details.wb-menu[open]'))) return;
    const mod = e.ctrlKey || e.metaKey;
    if (mod && !e.altKey && (key === 'z' || key === 'Z')) {
      undoRedo(e, e.shiftKey ? 'compose-redo' : 'compose-undo');
      return;
    }
    if (mod || e.altKey) return;
    const svg = canvas();
    const card = svg ? closest(t, (el) => el.closest('[data-wb-card]')) : null;
    if (card && svg.contains(card)) {
      cardKeys(e, svg, card);
      return;
    }
    const bind = svg ? closest(t, (el) => el.closest('[data-wb-binding]')) : null;
    if (bind && svg.contains(bind)) {
      bindingKeys(e, svg, bind);
      return;
    }
    if (key === 'ArrowLeft' || key === 'ArrowRight') stepReplay(e);
  });

  /* ------------------------------------------------- the catalog folded, the OV3 panel's width (6.7) */
  let folded = load(KEY.fold) === 'folded';
  /** On a wide screen the catalog folds to a strip; on a phone it is a sheet, and folding is not offered. */
  function armFold() {
    const panel = doc.querySelector('#wb-cc-cat');
    const close = doc.querySelector('[data-wb-fold]');
    const open = doc.querySelector('[data-wb-unfold]');
    if (!panel || !close || !open) return;
    const wide = !isPhone();
    const shut = wide && folded;
    show(close, wide);
    show(open, shut);
    show(panel, !shut);
    close.setAttribute('aria-expanded', String(!shut));
    open.setAttribute('aria-expanded', String(!shut));
  }
  function fold(on, focus) {
    folded = on;
    save(KEY.fold, on ? 'folded' : 'open');
    armFold();
    if (!focus) return;
    const next = on ? doc.querySelector('[data-wb-unfold]') : doc.querySelector('[data-wb-fold]');
    if (next) next.focus();
  }

  const SIZE = { min: 320, max: 720, step: 16 };
  /** The width the viewer chose (kept), and the width applied now (within what this window allows). */
  let width = num(load(KEY.width), 0);
  let applied = 0;
  /** The widest the panel may be here: the canvas keeps room beside it. */
  const widest = () => Math.max(SIZE.min, Math.min(SIZE.max, window.innerWidth - 480));
  /** The separator says the panel's width, and how narrow and wide it may be (a window splitter's value). */
  function sayWidth(w) {
    const sizer = doc.querySelector('[data-wb-size]');
    if (!sizer) return;
    sizer.setAttribute('aria-valuemin', String(SIZE.min));
    sizer.setAttribute('aria-valuemax', String(widest()));
    sizer.setAttribute('aria-valuenow', String(Math.round(w)));
  }
  function setWidth(w, remember) {
    const panel = doc.querySelector('#wb-cc-ov3');
    if (!panel) return;
    applied = Math.round(clamp(w, SIZE.min, widest()));
    panel.style.setProperty('--wb-cc-ov3-w', applied + 'px');
    sayWidth(applied);
    if (!remember) return;
    width = applied;
    save(KEY.width, String(width));
  }
  /**
   * The panel's edge: shown on a wide screen, where the panel sits beside the canvas (on a phone it is a sheet). The
   * width the viewer chose is applied; until they choose one the panel keeps the stylesheet's.
   */
  function armSizer() {
    const panel = doc.querySelector('#wb-cc-ov3');
    const sizer = doc.querySelector('[data-wb-size]');
    if (!panel || !sizer) return;
    const wide = !isPhone();
    show(sizer, wide);
    if (!wide) return;
    if (width) setWidth(width, false);
    else sayWidth(panel.getBoundingClientRect().width);
  }
  /** The separator's keys (a window splitter): Left widens the panel, Right narrows it, Home and End go to the ends. */
  function sizeKeys(e) {
    const panel = doc.querySelector('#wb-cc-ov3');
    if (!panel) return;
    const now = panel.getBoundingClientRect().width;
    const step = e.shiftKey ? SIZE.step * 4 : SIZE.step;
    const key = e.key;
    const w = key === 'ArrowLeft' ? now + step : key === 'ArrowRight' ? now - step : key === 'Home' ? SIZE.min : key === 'End' ? widest() : null;
    if (w === null) return;
    e.preventDefault();
    setWidth(w, true);
  }

  /* ---------------------------------------------------------------- clicks the script answers */
  doc.addEventListener('click', (e) => {
    const t = e.target;
    if (e.defaultPrevented || !t || !t.closest) return;
    const z = t.closest('[data-wb-zoom]');
    if (z) {
      e.preventDefault();
      const k = z.getAttribute('data-wb-zoom');
      if (k === 'in') zoomBy(1);
      else if (k === 'out') zoomBy(-1);
      else fit();
      return;
    }
    if (t.closest('[data-wb-fold]')) {
      e.preventDefault();
      fold(true, true);
      return;
    }
    if (t.closest('[data-wb-unfold]')) {
      e.preventDefault();
      fold(false, true);
      return;
    }
    // A link into the folded catalog (the empty canvas's Place, the outline's) opens it; a field it names takes focus.
    const a = t.closest('a[href^="#"]');
    const target = a ? doc.getElementById((a.getAttribute('href') || '').slice(1)) : null;
    if (!target) return;
    const panel = doc.querySelector('#wb-cc-cat');
    if (panel && panel.contains(target) && folded && !isPhone()) fold(false, false);
    if (editable(target)) {
      e.preventDefault();
      target.focus();
    }
  });

  /* --------------------------------------------------------------------------------- enhancing */
  /** Everything the script adds to what the server rendered: on load, and again on each region swapped in. */
  function enhance() {
    const sc = scroller();
    const any = anyCanvas();
    const svg = canvas();
    if (sc && any && sc.contains(any)) {
      sc.classList.add('is-live');
      sc.addEventListener('wheel', onWheel, { passive: false });
      if (svg) sc.addEventListener('scroll', onScroll, { passive: true });
    }
    if (svg) {
      const ghost = svg.querySelector('[data-wb-drag]');
      if (ghost) ghostSize = { w: num(ghost.getAttribute('width'), 0), h: num(ghost.getAttribute('height'), 0) };
      list(svg.querySelectorAll('.wb-cv-hit-card')).forEach((a) => a.setAttribute('aria-keyshortcuts', KEYS));
      list(doc.querySelectorAll('li.wb-cat-row[data-wb-row]')).forEach((row) => {
        if (row.querySelector('form.wb-cat-add')) row.setAttribute('draggable', 'true');
      });
    }
    if (any && zoom !== 'fit') setZoom(zoom, null, false);
    zoomTools();
    armFold();
    armSizer();
  }

  /** The outline as the main view with a card selected (a long press, Inspect from its menu): that card's entry in view. */
  function revealSelected() {
    const st = stage();
    const wrap = doc.querySelector('.wb-cc-olwrap');
    const item = doc.querySelector('.wb-ol-card.is-selected');
    if (!st || !wrap || !item || !st.classList.contains('is-outline') || isPhone()) return;
    wrap.scrollTop += item.getBoundingClientRect().top - wrap.getBoundingClientRect().top - 12;
  }

  /**
   * The OV3 panel opens on its newest turn, as a conversation does: on OV3's proposal or explanation when the turn has
   * one (the design's proposal screens open there), else on the turn's start (what the person asked, then the approval
   * card or the run). Only on load: an edit's swap keeps where the viewer had scrolled it.
   */
  function threadToNewest() {
    const pb = doc.querySelector('#wb-cc-ov3 .wb-cc-pb');
    const turns = pb ? pb.querySelectorAll('article.wb-turn') : [];
    const newest = turns.length ? turns[turns.length - 1] : null;
    if (!pb || !newest) return;
    const at = newest.querySelector('.wb-inf') || newest;
    pb.scrollTop += at.getBoundingClientRect().top - pb.getBoundingClientRect().top - 8;
  }

  enhance();
  restoreView();
  revealSelected();
  threadToNewest();
  const relayout = () => {
    cancelGesture();
    armFold();
    armSizer();
    zoomTools();
  };
  if (phoneQuery && phoneQuery.addEventListener) phoneQuery.addEventListener('change', relayout);
  window.addEventListener('resize', () => {
    armSizer();
    zoomTools();
  });
})();
