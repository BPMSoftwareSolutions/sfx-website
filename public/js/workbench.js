/* SideFX Workbench: progressive enhancements for the signed-in workbench (docs/workbench-plan.md).
 * Everything works without this script: every action is a link, a form or a disclosure the server renders.
 * This adds: menus that float, move by keyboard and close on an outside click or Esc; dragging a conversation
 * onto a project (it submits that conversation's own move form); the command palette (Ctrl/Cmd+K); keyboard
 * shortcuts and their dialog; the phone drawer and the collapsible sidebar; toasts that dismiss themselves;
 * live run state (polling the conversation's state, reloading when a turn changes phase, and when a running
 * turn's progress revision or observation state changes, fetching this page again and swapping in that turn's
 * running card as the server rendered it: docs/gcp-integration-plan.md GD9); Check now as an immediate poll; the
 * review panel's tablist keys, Esc and the phone sheet; the front door's draft in the new-objective composer;
 * Enter to send; the Learning Studio's teaching diagrams' animation pausing with their stop control and Reveal flow. No markup is built from strings and no style is inline: classes and CSSOM custom properties only
 * (CSP). Every selector is a literal, so the hooks the test suite extracts are all the hooks there are:
 * contracts/ui/workbench-hooks.json declares exactly those.
 */
(function () {
  'use strict';

  var app = document.getElementById('wb-app');
  if (!app) return;
  var doc = document;
  var list = function (nodes) { return Array.prototype.slice.call(nodes); };
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var phoneQuery = window.matchMedia ? window.matchMedia('(max-width: 767px)') : null;
  var isPhone = function () { return !!(phoneQuery && phoneQuery.matches); };
  var isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || '');
  var byKeyboard = false;
  var editable = function (el) { return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)); };
  var storage = function (kind) {
    try { return kind === 'session' ? window.sessionStorage : window.localStorage; } catch (_) { return null; }
  };

  doc.addEventListener('keydown', function () { byKeyboard = true; }, true);
  doc.addEventListener('pointerdown', function () { byKeyboard = false; }, true);

  /* ---------------------------------------------- controls only a script can run */
  list(doc.querySelectorAll('[data-wb-keys], [data-wb-search], [data-wb-side-toggle]')).forEach(function (el) { el.hidden = false; });
  if (isMac) list(doc.querySelectorAll('kbd[data-wb-mod]')).forEach(function (k) { k.textContent = '⌘'; });

  /* ------------------------------------------------------------- local times */
  var today = new Date().toDateString();
  // Also run on markup the server rendered later (a running card or the review panel swapped in).
  function localize(root) {
    list(root.querySelectorAll('time[data-wb-time]')).forEach(function (t) {
      var d = new Date(t.getAttribute('datetime') || '');
      if (isNaN(d.getTime())) return;
      t.textContent = d.toDateString() === today
        ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : d.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
      t.title = d.toLocaleString();
    });
  }
  localize(doc);

  /* -------------------------------------------- copy buttons swapped in later */
  // site.js shows and arms the page's copy buttons when it loads; markup swapped in afterwards is armed the same way.
  function armCopy(root) {
    if (!navigator.clipboard || !navigator.clipboard.writeText) return;
    list(root.querySelectorAll('[data-copy]')).forEach(function (btn) {
      btn.hidden = false;
      btn.addEventListener('click', function () {
        navigator.clipboard.writeText(btn.getAttribute('data-copy') || '').then(function () {
          btn.classList.add('is-copied');
          window.setTimeout(function () { btn.classList.remove('is-copied'); }, 2500);
        });
      });
    });
  }

  // Fetch a page of this workbench as the server renders it, for parts of it to be swapped in (never built here).
  function fetchPage(href) {
    return window.fetch(href, { headers: { Accept: 'text/html' }, credentials: 'same-origin', cache: 'no-store' })
      .then(function (res) {
        if (!res.ok) throw new Error('page ' + res.status);
        return res.text();
      })
      .then(function (text) { return new window.DOMParser().parseFromString(text, 'text/html'); });
  }

  /* ------------------------------------------------------------------- menus */
  var openMenus = function () { return list(doc.querySelectorAll('details.wb-menu[open]')); };
  function closeMenus(keep) {
    openMenus().forEach(function (m) { if (!(keep && (m === keep || m.contains(keep)))) m.open = false; });
  }
  function menuItems(menu) {
    return list(menu.querySelectorAll('.wb-pop .wb-mi, .wb-pop .wb-minput')).filter(function (el) { return el.getClientRects().length > 0; });
  }
  /** Float an open menu's popover in the viewport beside its summary, flipping when it would not fit. */
  function place(menu) {
    var pop = menu.querySelector('.wb-pop');
    var sum = menu.querySelector('summary');
    if (!pop || !sum) return;
    menu.classList.add('wb-float');
    var W = window.innerWidth;
    var H = window.innerHeight;
    if (isPhone()) {
      pop.style.setProperty('--wb-w', (W - 16) + 'px');
      pop.style.setProperty('--wb-maxh', Math.round(H * 0.7) + 'px');
      pop.style.setProperty('--wb-x', '8px');
      pop.style.setProperty('--wb-y', Math.max(8, H - pop.offsetHeight - 8) + 'px');
      return;
    }
    pop.style.removeProperty('--wb-w');
    pop.style.setProperty('--wb-maxh', (H - 16) + 'px');
    var r = sum.getBoundingClientRect();
    var w = pop.offsetWidth;
    var h = pop.offsetHeight;
    var where = menu.getAttribute('data-wb-place') || 'below-start';
    var x = /end$/.test(where) ? r.right - w : r.left;
    var y = r.bottom + 6;
    if (where === 'right-end') {
      x = r.right + 12;
      y = r.bottom - h;
    } else if (/^above/.test(where) ? r.top - h - 6 >= 8 : y + h > H - 8 && r.top - h - 6 >= 8) {
      y = r.top - h - 6;
    }
    x = Math.max(8, Math.min(x, W - w - 8));
    y = Math.max(8, Math.min(y, H - Math.min(h, H - 16) - 8));
    pop.style.setProperty('--wb-x', Math.round(x) + 'px');
    pop.style.setProperty('--wb-y', Math.round(y) + 'px');
    pop.style.setProperty('--wb-ox', Math.round(Math.max(0, Math.min(w, r.left + r.width / 2 - x))) + 'px');
    pop.style.setProperty('--wb-oy', (y < r.top ? h : 0) + 'px');
  }
  doc.addEventListener('toggle', function (e) {
    var el = e.target;
    if (!el.matches) return;
    if (el.matches('details.wb-menu')) {
      if (!el.open) {
        el.classList.remove('wb-float');
        list(el.querySelectorAll('details.wb-msub[open]')).forEach(function (s) { s.open = false; });
        return;
      }
      closeMenus(el);
      place(el);
      var first = byKeyboard ? menuItems(el)[0] : null;
      if (first) first.focus();
    } else if (el.matches('details.wb-msub')) {
      var menu = el.closest('details.wb-menu');
      if (menu && menu.open) place(menu);
      var sub = el.open && byKeyboard ? el.querySelector('.wb-msub-list .wb-mi') : null;
      if (sub) sub.focus();
    }
  }, true);
  doc.addEventListener('pointerdown', function (e) {
    openMenus().forEach(function (m) { if (!m.contains(e.target)) m.open = false; });
  }, true);
  doc.addEventListener('focusin', function (e) {
    openMenus().forEach(function (m) { if (!m.contains(e.target)) m.open = false; });
  });
  window.addEventListener('resize', function () { closeMenus(null); });
  doc.addEventListener('scroll', function (e) {
    openMenus().forEach(function (m) { if (!m.contains(e.target)) place(m); });
  }, true);
  doc.addEventListener('keydown', function (e) {
    var menu = e.target.closest ? e.target.closest('details.wb-menu[open]') : null;
    if (!menu) return;
    var items = menuItems(menu);
    var i = items.indexOf(e.target);
    var inInput = e.target.tagName === 'INPUT';
    var go = function (n) { if (items.length) items[(n + items.length) % items.length].focus(); };
    var sub = e.target.closest('details.wb-msub[open]');
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      var owner = sub || menu;
      owner.open = false;
      var summary = owner.querySelector('summary');
      if (summary) summary.focus();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      go(i + 1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      go(i < 0 ? -1 : i - 1);
    } else if ((e.key === 'Home' || e.key === 'End') && !inInput) {
      e.preventDefault();
      go(e.key === 'Home' ? 0 : -1);
    } else if (e.key === 'ArrowRight' && !inInput) {
      var closed = e.target.closest('details.wb-msub:not([open])');
      if (closed) { e.preventDefault(); closed.open = true; }
    } else if (e.key === 'ArrowLeft' && !inInput && sub) {
      e.preventDefault();
      sub.open = false;
      var back = sub.querySelector('summary');
      if (back) back.focus();
    }
  });

  /* ------------------------------------------------- sidebar and phone drawer */
  var drawerButton = doc.querySelector('[data-wb-drawer]');
  var sideToggle = doc.querySelector('[data-wb-side-toggle]');
  var side = doc.getElementById('wb-side');
  function setDrawer(open, focus) {
    app.classList.toggle('wb-drawer-open', open);
    if (drawerButton) drawerButton.setAttribute('aria-expanded', String(open));
    var target = open ? side && side.querySelector('a[href], button:not([hidden]), summary') : drawerButton;
    if (focus && target) target.focus();
  }
  function setSideClosed(closed, remember) {
    app.classList.toggle('wb-side-closed', closed);
    if (sideToggle) {
      var label = (closed ? sideToggle.getAttribute('data-wb-open-label') : sideToggle.getAttribute('data-wb-close-label')) || '';
      sideToggle.setAttribute('aria-expanded', String(!closed));
      sideToggle.setAttribute('aria-label', label);
      sideToggle.setAttribute('data-tip', label);
    }
    var local = remember ? storage('local') : null;
    try { if (local) local.setItem('sfx-wb-side', closed ? 'closed' : 'open'); } catch (_) { /* a convenience */ }
  }
  function toggleSide() {
    if (isPhone()) setDrawer(!app.classList.contains('wb-drawer-open'), true);
    else setSideClosed(!app.classList.contains('wb-side-closed'), true);
  }
  (function restoreSide() {
    var local = storage('local');
    var saved = null;
    try { saved = local ? local.getItem('sfx-wb-side') : null; } catch (_) { saved = null; }
    if (saved !== 'closed' || isPhone()) return;
    app.classList.add('wb-instant');
    setSideClosed(true, false);
    window.requestAnimationFrame(function () { window.requestAnimationFrame(function () { app.classList.remove('wb-instant'); }); });
  })();
  doc.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    if (e.target.closest('[data-wb-drawer]')) { e.preventDefault(); setDrawer(true, true); }
    else if (e.target.closest('[data-wb-drawer-close]') || e.target.closest('[data-wb-scrim]')) { e.preventDefault(); setDrawer(false, true); }
    else if (e.target.closest('[data-wb-side-toggle]')) { e.preventDefault(); toggleSide(); }
  });
  if (phoneQuery && phoneQuery.addEventListener) phoneQuery.addEventListener('change', function () { setDrawer(false, false); });

  /* ------------------------------------------------- dialogs: shortcuts, palette */
  var keysDialog = doc.getElementById('wb-keys');
  var palette = doc.getElementById('wb-pal');
  var palInput = palette ? palette.querySelector('[data-wb-pal-input]') : null;
  var palItems = palette ? list(palette.querySelectorAll('.wb-pal-item')) : [];
  var palGroups = palette ? list(palette.querySelectorAll('.wb-pal-grp')) : [];
  var palEmpty = palette ? palette.querySelector('[data-wb-pal-empty]') : null;
  var selected = -1;
  function openDialog(d) {
    if (!d || d.open || typeof d.showModal !== 'function') return;
    closeMenus(null);
    if (keysDialog && keysDialog.open) keysDialog.close();
    if (palette && palette.open) palette.close();
    d.showModal();
  }
  [keysDialog, palette].forEach(function (d) {
    if (d) d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
  });
  var shownItems = function () { return palItems.filter(function (i) { return !i.hidden; }); };
  function select(n) {
    var shown = shownItems();
    palItems.forEach(function (i) { i.setAttribute('aria-selected', 'false'); });
    selected = shown.length ? (n + shown.length) % shown.length : -1;
    if (palInput) palInput.setAttribute('aria-activedescendant', selected < 0 ? '' : shown[selected].id);
    if (selected < 0) return;
    shown[selected].setAttribute('aria-selected', 'true');
    shown[selected].scrollIntoView({ block: 'nearest' });
  }
  function filterPalette(q) {
    var query = q.trim().toLowerCase();
    palItems.forEach(function (i) { i.hidden = !!query && (i.getAttribute('data-wb-pal') || '').indexOf(query) < 0; });
    palGroups.forEach(function (g) { g.hidden = !g.querySelector('.wb-pal-item:not([hidden])'); });
    if (palEmpty) palEmpty.hidden = shownItems().length > 0;
    select(0);
  }
  function openPalette() {
    if (!palette || !palInput) return;
    palInput.value = '';
    filterPalette('');
    openDialog(palette);
    palInput.focus();
  }
  if (palInput) {
    palInput.addEventListener('input', function () { filterPalette(palInput.value); });
    palInput.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); select(selected + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); select(selected - 1); }
      else if (e.key === 'Enter') {
        e.preventDefault();
        var item = shownItems()[selected];
        if (item) item.click();
      }
    });
  }
  doc.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    if (e.target.closest('[data-wb-keys]')) { e.preventDefault(); openDialog(keysDialog); }
    else if (e.target.closest('[data-wb-search]')) { e.preventDefault(); openPalette(); }
  });

  /* ----------------------------------------------------------- the composer */
  var composer = doc.querySelector('form[data-wb-composer]');
  var objective = composer ? composer.querySelector('textarea[name="objective"]') : null;
  var send = composer ? composer.querySelector('.wb-send') : null;
  function fit() {
    if (!objective) return;
    objective.style.setProperty('--wb-ta-h', 'auto');
    objective.style.setProperty('--wb-ta-h', Math.min(objective.scrollHeight + 2, 240) + 'px');
    if (send) send.disabled = !objective.value.trim();
  }
  function focusComposer(text) {
    if (!objective) return;
    if (text && !objective.value.trim()) objective.value = text;
    fit();
    objective.focus();
    try { objective.setSelectionRange(objective.value.length, objective.value.length); } catch (_) { /* not a text control */ }
  }
  if (objective) {
    fit();
    objective.addEventListener('input', fit);
    objective.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' || e.shiftKey || e.isComposing || e.altKey || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      if (objective.value.trim() && send && !send.disabled) send.click();
    });
  }
  // The front door keeps a visitor's objective in this browser only (W8). It lands here unsent: the person
  // sends it, and approval comes after (W1).
  if (objective && doc.querySelector('.wb-landing')) {
    var session = storage('session');
    var draft = null;
    try {
      draft = session ? session.getItem('sfx-wb-draft') : null;
      if (session) session.removeItem('sfx-wb-draft');
    } catch (_) {
      draft = null;
    }
    if (draft && draft.trim() && !objective.value.trim()) focusComposer(draft);
  }
  doc.addEventListener('click', function (e) {
    var edit = e.target.closest ? e.target.closest('[data-wb-edit]') : null;
    if (!edit || !objective) return;
    e.preventDefault();
    var turn = edit.closest('[data-wb-turn]');
    var said = turn ? turn.querySelector('[data-wb-objective-text]') : null;
    focusComposer(said ? said.textContent : '');
  });

  /* --------------------------------------------------------------- shortcuts */
  doc.addEventListener('keydown', function (e) {
    var mod = e.ctrlKey || e.metaKey;
    var key = (e.key || '').toLowerCase();
    if (mod && !e.shiftKey && !e.altKey && key === 'k') {
      e.preventDefault();
      if (palette && palette.open) palette.close();
      else openPalette();
    } else if (mod && e.shiftKey && key === 'o') {
      e.preventDefault();
      var home = doc.querySelector('[data-wb-new]');
      if (home) home.click();
    } else if (mod && e.shiftKey && key === 's') {
      e.preventDefault();
      toggleSide();
    } else if (mod && (key === '/' || e.code === 'Slash')) {
      e.preventDefault();
      if (keysDialog && keysDialog.open) keysDialog.close();
      else openDialog(keysDialog);
    } else if (key === '/' && !mod && !e.altKey && !editable(e.target) && objective && !doc.querySelector('dialog[open]')) {
      e.preventDefault();
      focusComposer('');
    } else if (key === 'escape' && app.classList.contains('wb-drawer-open')) {
      e.preventDefault();
      setDrawer(false, true);
    }
  });

  /* ------------------------------------------------------------------- toasts */
  (function forgetNotice() {
    // A reload shouldn't repeat the toast: the notice leaves the address once shown.
    if (!window.history || !window.history.replaceState || !window.URL) return;
    var url = new URL(window.location.href);
    if (!url.searchParams.has('notice') && !url.searchParams.has('from')) return;
    url.searchParams.delete('notice');
    url.searchParams.delete('from');
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
  })();
  var toast = doc.querySelector('[data-wb-toast]');
  if (toast) {
    var timer = null;
    var left = toast.querySelector('form[data-undo]') ? 9000 : 6000;
    var started = 0;
    var hide = function () {
      clearTimeout(timer);
      toast.classList.add('wb-toast-out');
      window.setTimeout(function () { toast.hidden = true; }, reduceMotion ? 0 : 260);
    };
    var run = function () { started = Date.now(); timer = window.setTimeout(hide, left); };
    var hold = function () { clearTimeout(timer); left = Math.max(1500, left - (Date.now() - started)); toast.classList.add('wb-toast-hold'); };
    var resume = function () { toast.classList.remove('wb-toast-hold'); run(); };
    if (toast.getAttribute('data-wb-toast') === 'ok') {
      toast.style.setProperty('--wb-toast-ms', left + 'ms');
      toast.classList.add('wb-toast-timed');
      run();
      toast.addEventListener('mouseenter', hold);
      toast.addEventListener('mouseleave', resume);
      toast.addEventListener('focusin', hold);
      toast.addEventListener('focusout', resume);
    }
    var dismiss = toast.querySelector('[data-wb-dismiss]');
    if (dismiss) dismiss.addEventListener('click', function (e) { e.preventDefault(); hide(); });
  }

  /* ------------------------------------------------------ delete confirmation */
  var confirmBox = doc.querySelector('[data-wb-confirm]');
  if (confirmBox) {
    var cancel = confirmBox.querySelector('[data-wb-cancel]');
    app.inert = true;
    if (cancel) cancel.focus();
    confirmBox.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && cancel) { e.preventDefault(); cancel.click(); return; }
      if (e.key !== 'Tab') return;
      var stops = list(confirmBox.querySelectorAll('a[href], button'));
      var first = stops[0];
      var last = stops[stops.length - 1];
      if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
    });
  }

  /* --------------------------------------------------------- the review panel */
  // The panel's tabs are links (docs/gcp-integration-plan.md 6.7): this adds the tablist's keys (arrows, Home, End
  // move focus; Enter or Space opens a tab), opens a tab in place (the panel as the server renders that tab is
  // swapped in, the conversation keeps its scroll, and the address and history follow), Esc to close the panel (its
  // close link), focus on the open tab when the page opens, and on a phone, where the panel is a full-screen sheet,
  // the page behind it out of reach.
  var review = doc.querySelector('[data-wb-review]');
  if (review) {
    var tabs = [];
    // Without a script every tab is a Tab stop; with one, the open tab is the tablist's only one (a roving tabindex).
    var bindTabs = function () {
      tabs = list(review.querySelectorAll('[data-wb-tab]'));
      tabs.forEach(function (t) { t.setAttribute('tabindex', t.getAttribute('aria-selected') === 'true' ? '0' : '-1'); });
    };
    bindTabs();
    // The address the panel shows: a history step that changes only the hash (an in-page link) loads nothing.
    var where = function () { return window.location.pathname + window.location.search; };
    var shown = where();
    var openTab = function (href, remember) {
      if (!window.fetch || !window.DOMParser || !window.history || !window.history.pushState) { window.location.assign(href); return; }
      var focused = review.contains(doc.activeElement) ? doc.activeElement.id : '';
      fetchPage(href)
        .then(function (page) {
          var next = page.querySelector('[data-wb-review]');
          if (!next) throw new Error('no review panel');
          while (review.firstChild) review.removeChild(review.firstChild);
          list(next.childNodes).forEach(function (n) { review.appendChild(doc.importNode(n, true)); });
          if (remember) window.history.pushState({ wbReview: true }, '', href);
          shown = where();
          bindTabs();
          localize(review);
          armCopy(review);
          var again = focused ? doc.getElementById(focused) : null;
          if (again) again.focus();
        })
        .catch(function () { window.location.assign(href); });
    };
    review.addEventListener('click', function (e) {
      var tab = e.target.closest ? e.target.closest('[data-wb-tab]') : null;
      if (!tab || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      if (tab.getAttribute('aria-selected') !== 'true') openTab(tab.href, true);
    });
    window.addEventListener('popstate', function () { if (where() !== shown) openTab(window.location.href, false); });
    review.addEventListener('keydown', function (e) {
      var i = tabs.indexOf(e.target);
      if (i < 0) return;
      var go = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : null;
      if (go !== null) {
        e.preventDefault();
        go = (go + tabs.length) % tabs.length;
        tabs.forEach(function (t, n) { t.setAttribute('tabindex', n === go ? '0' : '-1'); });
        tabs[go].focus();
      } else if (e.key === ' ') {
        e.preventDefault();
        e.target.click();
      }
    });
    doc.addEventListener('keydown', function (e) {
      var closer = review.querySelector('[data-wb-review-close]');
      if (e.key !== 'Escape' || e.defaultPrevented || !closer || editable(e.target)) return;
      if (doc.querySelector('dialog[open]') || doc.querySelector('details.wb-menu[open]') || doc.querySelector('[data-wb-confirm]')) return;
      e.preventDefault();
      closer.click();
    });
    var current = review.querySelector('[data-wb-tab][aria-selected="true"]');
    if (current && !window.location.hash && (!doc.activeElement || doc.activeElement === doc.body)) current.focus({ preventScroll: true });
    var behind = [doc.querySelector('.wb-top'), doc.getElementById('wb-view'), doc.querySelector('.wb-dock')].filter(Boolean);
    var sheet = function () { behind.forEach(function (el) { el.inert = isPhone(); }); };
    sheet();
    if (phoneQuery && phoneQuery.addEventListener) phoneQuery.addEventListener('change', sheet);
  }

  /* ------------------------------------------------------ the learning studio */
  // A lesson's source terms (src/views/workbench/learning.js): without this script a term opens its card through the
  // URL fragment. With it, the card opens where the reader is (beside the source, or at the bottom of a narrow view with
  // the line just chosen kept above it), focus moves to the card, and Clear returns to the term. A lesson's tab bar
  // scrolls sideways on a phone: its open tab is brought into it.
  var lsTabs = doc.querySelector('[data-wb-ls-tabs]');
  var lsOpen = lsTabs ? lsTabs.querySelector('[aria-current="page"]') : null;
  if (lsOpen && lsTabs.scrollWidth > lsTabs.clientWidth) lsTabs.scrollLeft = lsOpen.offsetLeft - (lsTabs.clientWidth - lsOpen.offsetWidth) / 2;
  var lsInspector = doc.querySelector('[data-wb-ls-inspector]');
  if (lsInspector) {
    var lsTerms = list(doc.querySelectorAll('[data-wb-ls-term]'));
    var lsClear = lsInspector.querySelector('[data-wb-ls-clear]');
    var lsView = doc.getElementById('wb-view');
    var lsChosen = null;
    var lsFrom = null;
    var lsChoose = function (id, term, focus) {
      if (lsChosen) lsChosen.removeAttribute('data-wb-ls-chosen');
      lsChosen = id ? doc.getElementById('wb-ls-term-' + id) : null;
      if (lsChosen) lsChosen.setAttribute('data-wb-ls-chosen', '');
      lsFrom = term;
      lsTerms.forEach(function (t) {
        if (t.getAttribute('data-wb-ls-term') === id) t.setAttribute('aria-current', 'true');
        else t.removeAttribute('aria-current');
      });
      if (!focus || !lsChosen) return;
      lsChosen.focus({ preventScroll: true });
      // At the bottom of a narrow view the card would cover the line just chosen: keep the line above it.
      var style = window.getComputedStyle(lsInspector);
      if (term && lsView && style.position === 'sticky' && style.bottom !== 'auto') {
        var line = term.getBoundingClientRect();
        var card = lsInspector.getBoundingClientRect();
        if (line.bottom > card.top - 8) lsView.scrollBy(0, line.bottom - card.top + 16);
      }
    };
    lsTerms.forEach(function (term) {
      term.addEventListener('click', function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        var id = term.getAttribute('data-wb-ls-term');
        history.replaceState(null, '', '#wb-ls-term-' + id);
        lsChoose(id, term, true);
      });
    });
    if (lsClear) {
      lsClear.addEventListener('click', function (e) {
        e.preventDefault();
        var from = lsFrom;
        history.replaceState(null, '', '#wb-ls-explore');
        lsChoose('', null, false);
        var back = from || doc.querySelector('[data-wb-ls-term]');
        if (back) back.focus();
      });
    }
    var lsHash = window.location.hash.indexOf('#wb-ls-term-') === 0 ? window.location.hash.slice('#wb-ls-term-'.length) : '';
    if (lsHash) lsChoose(lsHash, lsTerms.filter(function (t) { return t.getAttribute('data-wb-ls-term') === lsHash; })[0] || null, false);
  }

  // A link to a module, a brief or a competency lands inside a disclosure: open the ones around the target (and the target
  // itself when it is one), so the reader sees what the link promised. Without this script the anchor still scrolls there.
  if (doc.querySelector('.wb-ls-page')) {
    var lsOpenTarget = function () {
      var id = decodeURIComponent(window.location.hash.slice(1));
      var target = id ? doc.getElementById(id) : null;
      if (!target || !target.closest('details.wb-ls-details')) return;
      for (var node = target; node; node = node.parentElement) if (node.tagName === 'DETAILS') node.open = true;
      target.scrollIntoView({ block: 'start' });
    };
    lsOpenTarget();
    window.addEventListener('hashchange', lsOpenTarget);
  }

  // The studio's code tooltips (designs/learning-studio v0.9): every term the server drew carries a reference to an entry
  // the page draws once. One tooltip moves between terms: on hover with a pointer, on a tap, and from the keyboard, where
  // F2 enters a code block's terms, Left and Right move between them and Escape returns to the block. A source term in
  // Explore keeps its link to its card. Without this script the code reads as it always did.
  var hintPanel = doc.querySelector('[data-wb-ls-hint-panel]');
  if (hintPanel) {
    var hintEntries = {};
    list(doc.querySelectorAll('[data-wb-ls-hint-entry]')).forEach(function (entry) {
      hintEntries[entry.getAttribute('data-wb-ls-hint-entry')] = { kind: entry.firstElementChild.textContent, text: entry.lastElementChild.textContent };
    });
    var hintKind = hintPanel.querySelector('[data-wb-ls-hint-kind]');
    var hintToken = hintPanel.querySelector('[data-wb-ls-hint-token]');
    var hintText = hintPanel.querySelector('[data-wb-ls-hint-text]');
    var hintAt = null;
    var hintLeaving = 0;
    // Escape hides the tooltip under a pointer that has not moved; hover waits for the pointer to move again.
    var hintPaused = false;
    var hintTerm = function (el) { return el && el.closest ? el.closest('[data-wb-ls-hint]') : null; };
    var isButton = function (el) { return Boolean(el) && el.tagName === 'BUTTON'; };
    var hintRelease = function () {
      if (!hintAt) return;
      hintAt.removeAttribute('aria-describedby');
      hintAt.removeAttribute('data-wb-ls-hint-current');
      hintAt = null;
    };
    var hintHide = function () {
      clearTimeout(hintLeaving);
      hintRelease();
      if (!hintPanel.hasAttribute('data-wb-ls-hint-open')) return;
      if (hintPanel.hidePopover) { try { hintPanel.hidePopover(); } catch (e) { /* already closed */ } }
      hintPanel.removeAttribute('data-wb-ls-hint-open');
    };
    var hintShow = function (term) {
      clearTimeout(hintLeaving);
      if (hintAt === term) return;
      var entry = hintEntries[term.getAttribute('data-wb-ls-hint')];
      if (!entry) return;
      hintRelease();
      hintAt = term;
      hintKind.textContent = entry.kind;
      hintToken.textContent = term.textContent;
      hintText.textContent = entry.text;
      if (term.getBoundingClientRect().top > window.innerHeight / 2) hintPanel.setAttribute('data-wb-ls-hint-top', '');
      else hintPanel.removeAttribute('data-wb-ls-hint-top');
      term.setAttribute('data-wb-ls-hint-current', '');
      if (!hintPanel.hasAttribute('data-wb-ls-hint-open')) {
        hintPanel.setAttribute('data-wb-ls-hint-open', '');
        if (hintPanel.showPopover) { try { hintPanel.showPopover(); } catch (e) { /* already open */ } }
      }
      term.setAttribute('aria-describedby', hintPanel.id);
    };
    var hintLeave = function () {
      clearTimeout(hintLeaving);
      if (doc.activeElement !== hintAt) hintLeaving = setTimeout(hintHide, 160);
    };
    doc.addEventListener('pointerover', function (e) {
      var term = hintTerm(e.target);
      if (term && !hintPaused && e.pointerType !== 'touch') hintShow(term);
    });
    doc.addEventListener('pointermove', function (e) {
      if (!hintPaused || (!e.movementX && !e.movementY)) return;
      hintPaused = false;
      var term = hintTerm(e.target);
      if (term && e.pointerType !== 'touch') hintShow(term);
    });
    doc.addEventListener('pointerdown', function (e) {
      // A tapped term is not scrolled into focus: the line stays where the reader put it.
      if (e.pointerType === 'touch' && isButton(hintTerm(e.target))) e.preventDefault();
    });
    doc.addEventListener('pointerout', function (e) {
      var term = hintTerm(e.target);
      if (term && hintAt === term && hintTerm(e.relatedTarget) !== term) hintLeave();
    });
    hintPanel.addEventListener('pointerenter', function () { clearTimeout(hintLeaving); });
    hintPanel.addEventListener('pointerleave', hintLeave);
    doc.addEventListener('focusin', function (e) {
      var term = hintTerm(e.target);
      if (term) hintShow(term);
      else hintHide();
    });
    doc.addEventListener('click', function (e) {
      var term = hintTerm(e.target);
      if (isButton(term)) hintShow(term);
      else if (!hintPanel.contains(e.target)) hintHide();
    });
    doc.addEventListener('keydown', function (e) {
      var block = e.target.closest ? e.target.closest('[data-wb-ls-editor]') : null;
      var term = hintTerm(e.target);
      if (e.key === 'Escape' && hintAt) {
        e.preventDefault();
        e.stopPropagation();
        hintPaused = true;
        hintHide();
        if (term && block) block.focus({ preventScroll: true });
        return;
      }
      if (!block || (e.key !== 'F2' && (!term || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')))) return;
      var terms = list(block.querySelectorAll('[data-wb-ls-hint]'));
      var start = term || block.querySelector('.wb-ls-line:target [data-wb-ls-hint]');
      var next = e.key === 'F2' ? start || terms[0] : terms[terms.indexOf(term) + (e.key === 'ArrowLeft' ? -1 : 1)];
      if (!next) return;
      e.preventDefault();
      next.focus({ preventScroll: true });
      next.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      hintShow(next);
    }, true);
  }

  /* ----------------------------------------------- dragging onto a project */
  var dragged = null;
  var dropTarget = function (el) { return el && el.closest ? el.closest('[data-wb-drop]') : null; };
  function moveForm(row, target) {
    var to = target.getAttribute('data-wb-drop');
    return list(row.querySelectorAll('form[data-intent="move"]')).filter(function (f) { return f.getAttribute('data-project') === to; })[0] || null;
  }
  var clearDrop = function () { list(doc.querySelectorAll('.wb-drop-ok')).forEach(function (el) { el.classList.remove('wb-drop-ok'); }); };
  if (side) {
    list(side.querySelectorAll('.wb-conv[data-wb-conv]')).forEach(function (row) {
      row.setAttribute('draggable', 'true');
      var link = row.querySelector('.wb-conv-link');
      if (link) link.setAttribute('draggable', 'false');
      row.addEventListener('dragstart', function (e) {
        dragged = row;
        closeMenus(null);
        row.classList.add('wb-dragging-row');
        app.classList.add('wb-dragging');
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', row.getAttribute('data-wb-conv') || '');
        }
      });
      row.addEventListener('dragend', function () {
        row.classList.remove('wb-dragging-row');
        app.classList.remove('wb-dragging');
        clearDrop();
        dragged = null;
      });
    });
    side.addEventListener('dragover', function (e) {
      var target = dropTarget(e.target);
      if (!dragged || !target || !moveForm(dragged, target)) { clearDrop(); return; }
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      if (!target.classList.contains('wb-drop-ok')) { clearDrop(); target.classList.add('wb-drop-ok'); }
    });
    side.addEventListener('dragleave', function (e) {
      var target = dropTarget(e.target);
      if (target && !target.contains(e.relatedTarget)) target.classList.remove('wb-drop-ok');
    });
    side.addEventListener('drop', function (e) {
      var target = dropTarget(e.target);
      var form = dragged && target ? moveForm(dragged, target) : null;
      clearDrop();
      if (!form) return;
      e.preventDefault();
      if (typeof form.requestSubmit === 'function') form.requestSubmit();
      else form.submit();
    });
  }

  /* ------------------------------------------ the studio's teaching diagrams */
  // A diagram's stop control (public/css/workbench-learning.css hides the motion when it is checked, and one flow shows at a
  // time without a script): here the animation's clock pauses too, so the flow resumes where it stopped, and it pauses
  // while its Reveal flow is closed. Picking another flow starts its path from the beginning. A device that asks for less
  // motion starts with it stopped.
  var motion = function (box) {
    var figure = box.closest('.dg-figure');
    var svg = figure && figure.querySelector('svg.dg');
    if (!svg || !svg.pauseAnimations) return;
    var preference = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    if (preference && preference.matches) box.checked = true;
    var sync = function () {
      var disclosure = box.closest('[data-flow-reveal]');
      if (box.checked || (preference && preference.matches) || (disclosure && !disclosure.open)) svg.pauseAnimations();
      else svg.unpauseAnimations();
    };
    list(figure.querySelectorAll('.dg-pick-input')).forEach(function (pick) { pick.addEventListener('change', function () { svg.setCurrentTime(0); }); });
    box.addEventListener('change', sync);
    doc.addEventListener('toggle', function (e) { if (e.target && e.target.contains && e.target.contains(figure)) sync(); }, true);
    if (preference) preference.addEventListener('change', sync);
    sync();
  };
  list(doc.querySelectorAll('[data-dg-motion]')).forEach(motion);
  // Beside every Reveal code a Reveal flow of its own (DIAGRAMS.md §6): the first time one opens it draws its figure, a copy of
  // the page's drawing of its diagram (a template) with ids of its own, showing only the path its code takes and marking the
  // edges that code carries out. Any two can be open side by side. Without a script it reads its path as text, marked the same.
  doc.addEventListener('toggle', function (e) {
    var reveal = e.target;
    if (!reveal || !reveal.open || !reveal.matches || !reveal.matches('[data-dg-template]') || reveal.querySelector('.dg-figure')) return;
    var template = doc.getElementById(reveal.getAttribute('data-dg-template'));
    var path = reveal.querySelector('.dg-reveal-path');
    if (!template || !path) return;
    var figure = template.content.cloneNode(true).querySelector('.dg-figure');
    if (!figure) return;
    // The copy's ids become its own: every attribute that names the template's prefix (an id, a reference to one, a radio group,
    // the Spatial view's data) names the Reveal flow's instead.
    var from = template.getAttribute('data-dg-prefix');
    var to = reveal.getAttribute('data-dg-prefix');
    [figure].concat(list(figure.querySelectorAll('*'))).forEach(function (el) {
      list(el.attributes).forEach(function (a) { if (a.value.indexOf(from) >= 0) el.setAttribute(a.name, a.value.split(from).join(to)); });
    });
    figure.setAttribute('data-section', reveal.getAttribute('data-section'));
    var flow = reveal.getAttribute('data-dg-flow');
    list(figure.querySelectorAll('.dg-pick-input')).forEach(function (pick) { pick.checked = pick.value === flow; });
    // Only this path's steps stay in the figure's text version: its other flows are not this code's.
    list(figure.querySelectorAll('ol.dg-steps')).forEach(function (ol) {
      if (ol.getAttribute('data-flow') === flow) return;
      var name = ol.previousElementSibling;
      if (name && name.matches('.dg-flow-name')) name.remove();
      ol.remove();
    });
    var marked = (reveal.getAttribute('data-dg-focus') || '').split(' ');
    list(figure.querySelectorAll('[data-edge]')).forEach(function (edge) { if (marked.indexOf(edge.getAttribute('data-edge')) >= 0) edge.setAttribute('data-dg-marked', ''); });
    path.parentNode.insertBefore(figure, path.nextSibling);
    list(figure.querySelectorAll('[data-dg-motion]')).forEach(motion);
    // The Spatial view (public/js/workbench-spatial.js) takes the new figure as its own.
    figure.dispatchEvent(new CustomEvent('dg-figure', { bubbles: true }));
  }, true);

  /* -------------------------------------------------------------- live runs */
  function duration(seconds) {
    var s = Math.max(0, Math.round(seconds));
    var h = Math.floor(s / 3600);
    var m = Math.floor((s % 3600) / 60);
    var r = s % 60;
    var two = function (n) { return (n < 10 ? '0' : '') + n; };
    return h ? h + 'h ' + two(m) + 'm' : m ? m + 'm ' + two(r) + 's' : r + 's';
  }
  // Elapsed times count up between polls. They are found again on every tick, so a running card swapped in
  // below keeps counting from the seconds the server rendered it with.
  var clocks = {};
  var syncClock = function (el) {
    clocks[el.getAttribute('data-wb-elapsed')] = { base: parseInt(el.getAttribute('data-wb-seconds') || '0', 10) || 0, at: Date.now() };
  };
  list(doc.querySelectorAll('[data-wb-elapsed]')).forEach(syncClock);
  if (Object.keys(clocks).length) {
    window.setInterval(function () {
      list(doc.querySelectorAll('[data-wb-elapsed]')).forEach(function (el) {
        var c = clocks[el.getAttribute('data-wb-elapsed')];
        if (c) el.textContent = duration(c.base + (Date.now() - c.at) / 1000);
      });
    }, 1000);
  }
  var poll = doc.querySelector('[data-wb-poll]');
  if (poll && window.fetch) {
    var stateUrl = poll.getAttribute('data-wb-poll');
    var every = parseInt(poll.getAttribute('data-wb-poll-seconds') || '3', 10) || 3;
    var phases = {};
    list(doc.querySelectorAll('[data-wb-turn]')).forEach(function (t) { phases[t.getAttribute('data-wb-turn')] = t.getAttribute('data-wb-phase'); });
    // Each running card's progress revision and observation state as rendered (docs/gcp-integration-plan.md GD9), and the
    // revision of the advisory it shows (person track, docs/incident-operations-plan.md RD8: workbench/state v3 advisory).
    var seen = {};
    var advisoryIn = function (card) {
      var a = card.querySelector('[data-wb-advisory]');
      return a ? a.getAttribute('data-wb-advisory') || '' : '';
    };
    list(doc.querySelectorAll('[data-wb-live]')).forEach(function (card) {
      seen[card.getAttribute('data-wb-live')] = { revision: card.getAttribute('data-wb-revision') || '', observation: card.getAttribute('data-wb-observation') || '', advisory: advisoryIn(card) };
    });
    var status = doc.querySelector('[data-wb-status]');
    var fetching = false;
    var cardOf = function (root, id) {
      return list(root.querySelectorAll('[data-wb-live]')).filter(function (c) { return c.getAttribute('data-wb-live') === id; })[0] || null;
    };
    // Put the server's newer rendering of a running card in place of the old one: no markup is built here, and
    // focus stays on the same control when it was inside the card.
    var swap = function (now, next) {
      var stops = list(now.querySelectorAll('a[href], button'));
      var at = stops.indexOf(doc.activeElement);
      var node = doc.importNode(next, true);
      now.parentNode.replaceChild(node, now);
      list(node.querySelectorAll('[data-wb-elapsed]')).forEach(syncClock);
      localize(node);
      armCopy(node);
      if (at >= 0) {
        var again = list(node.querySelectorAll('a[href], button'))[at];
        if (again) again.focus();
      }
      var say = node.querySelector('[data-wb-announce]');
      if (status && say) status.textContent = say.textContent;
    };
    // Fetch this page again and swap in the cards whose progress changed. Their new state is taken as seen only once
    // the swap is done, so a failed fetch is tried again at the next poll.
    var refreshCards = function (changed) {
      if (fetching || !changed.length || !window.DOMParser) return;
      fetching = true;
      fetchPage(window.location.href)
        .then(function (page) {
          changed.forEach(function (c) {
            var now = cardOf(doc, c.id);
            var next = cardOf(page, c.id);
            if (now && next) swap(now, next);
            seen[c.id] = c.state;
          });
        })
        .catch(function () { /* the next poll tries again */ })
        .then(function () { fetching = false; });
    };
    var failures = 0;
    var pending = null;
    var schedule = function (seconds) { clearTimeout(pending); pending = window.setTimeout(check, seconds * 1000); };
    var reloadOnce = function () {
      // Never a loop: at most three reloads of this page by the poll within a minute.
      var session = storage('session');
      var now = Date.now();
      var recent = [];
      try {
        recent = JSON.parse((session && session.getItem('sfx-wb-poll-reloads')) || '[]').filter(function (x) { return x.p === window.location.pathname && now - x.t < 60000; });
      } catch (_) {
        recent = [];
      }
      if (recent.length >= 3) return false;
      try { if (session) session.setItem('sfx-wb-poll-reloads', JSON.stringify(recent.concat([{ p: window.location.pathname, t: now }]))); } catch (_) { /* a convenience */ }
      window.location.reload();
      return true;
    };
    var apply = function (t) {
      list(doc.querySelectorAll('[data-wb-runstate]')).forEach(function (el) { if (t.runState && el.getAttribute('data-wb-runstate') === t.turnId) el.textContent = t.runState; });
      list(doc.querySelectorAll('[data-wb-unavailable]')).forEach(function (el) { if (el.getAttribute('data-wb-unavailable') === t.turnId) el.hidden = !t.unavailable; });
      if (typeof t.elapsedSeconds === 'number' && clocks[t.turnId]) {
        clocks[t.turnId].base = t.elapsedSeconds;
        clocks[t.turnId].at = Date.now();
      }
    };
    // The running cards whose progress revision, observation state or advisory revision differs from what is on the page.
    var progressed = function (turns) {
      return turns.filter(function (t) { return seen[t.turnId] && !t.terminal; }).map(function (t) {
        return { id: t.turnId, state: { revision: typeof t.revision === 'number' ? String(t.revision) : '', observation: t.observation || '', advisory: typeof t.advisory === 'number' ? String(t.advisory) : '' } };
      }).filter(function (c) {
        return c.state.revision !== seen[c.id].revision || c.state.observation !== seen[c.id].observation || c.state.advisory !== seen[c.id].advisory;
      });
    };
    var check = function () {
      if (doc.hidden) { schedule(every); return; }
      window.fetch(stateUrl, { headers: { Accept: 'application/json' }, credentials: 'same-origin', cache: 'no-store' })
        .then(function (res) {
          if (!res.ok) throw new Error('state ' + res.status);
          return res.json();
        })
        .then(function (state) {
          failures = 0;
          var turns = state && state.turns ? state.turns : [];
          turns.forEach(apply);
          var changed = turns.some(function (t) { return phases[t.turnId] !== t.phase; });
          var inFlight = turns.some(function (t) { return !t.terminal; });
          if ((changed || !inFlight) && reloadOnce()) return;
          refreshCards(progressed(turns));
          schedule(Math.max(1, Math.min(30, state.pollSeconds || every)));
        })
        .catch(function () {
          failures += 1;
          schedule(Math.min(30, every * Math.pow(2, failures)));
        });
    };
    schedule(every);
    doc.addEventListener('visibilitychange', function () { if (!doc.hidden) schedule(0.2); });
    // Check now: the same read as a poll, at once, instead of loading the page again.
    doc.addEventListener('submit', function (e) {
      if (!e.target.matches || !e.target.matches('form[data-wb-check]')) return;
      e.preventDefault();
      schedule(0);
    });
  }

  /* A page restored from the back/forward cache shows stale state: read it again. */
  window.addEventListener('pageshow', function (e) { if (e.persisted) window.location.reload(); });
})();
