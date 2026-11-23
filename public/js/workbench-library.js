/* SideFX — the logo library, Workbench › Library › Logos (designs/marks; hooks: contracts/ui/workbench-library-hooks.json). Loaded with
 * `defer`, after workbench.js; no dependencies, no inline handlers. Everything here is optional: without it every tab, chip, page and detail
 * is a link and the search a form.
 *
 *   - The search is live: what is typed is asked of the server as the form would ask it, and the logos that match take the place of the ones
 *     shown, the address following. `/` puts the caret in it.
 *   - Copy puts a logo's reference (mark:<id>) on the clipboard, and says so.
 *   - Show more adds the next page of logos in place.
 *   - Escape closes a logo's detail.
 */
(function () {
  'use strict';

  var form = document.querySelector('[data-wb-lib-search]');
  var input = document.getElementById('wb-lib-q');
  var results = document.getElementById('wb-lib-results');
  var asked = 0;
  var timer = 0;

  /** The page at an address, as a document. */
  function read(url) {
    return fetch(url, { credentials: 'same-origin', headers: { Accept: 'text/html' } }).then(function (res) {
      if (!res.ok) throw new Error(String(res.status));
      return res.text();
    }).then(function (html) {
      return new DOMParser().parseFromString(html, 'text/html');
    });
  }

  /* The search: the form's own query, its answer's results in place of these. */
  function search() {
    if (!form || !results) return;
    var ask = ++asked;
    var url = new URL(form.getAttribute('action'), location.href);
    new FormData(form).forEach(function (value, key) {
      if (String(value).trim()) url.searchParams.set(key, String(value).trim());
    });
    read(url).then(function (doc) {
      if (ask !== asked) return;
      var next = doc.getElementById('wb-lib-results');
      if (!next) return;
      results.replaceChildren.apply(results, Array.prototype.map.call(next.childNodes, function (node) { return document.importNode(node, true); }));
      history.replaceState(null, '', url.pathname + url.search);
    }).catch(function () { /* the form still searches */ });
  }
  if (input) {
    input.addEventListener('input', function () {
      clearTimeout(timer);
      timer = setTimeout(search, 250);
    });
  }

  document.addEventListener('keydown', function (e) {
    var t = e.target;
    var typing = t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement || (t instanceof HTMLElement && t.isContentEditable);
    if (e.key === '/' && !typing && input) {
      e.preventDefault();
      input.focus();
      input.select();
    }
    if (e.key === 'Escape' && !typing) {
      var close = document.querySelector('[data-wb-lib-close]');
      if (close) location.href = close.getAttribute('href');
    }
  });

  /* Copy: shown only where the clipboard can be written. */
  if (navigator.clipboard) {
    document.querySelectorAll('[data-wb-lib-copy]').forEach(function (button) { button.hidden = false; });
  }

  document.addEventListener('click', function (e) {
    var target = e.target instanceof Element ? e.target : null;
    var copy = target && target.closest('[data-wb-lib-copy]');
    if (copy) {
      var holder = copy.closest('[data-wb-lib-reference]');
      if (!holder || !navigator.clipboard) return;
      navigator.clipboard.writeText(holder.getAttribute('data-wb-lib-reference')).then(function () {
        var label = copy.querySelector('span');
        if (label) label.textContent = copy.getAttribute('data-wb-lib-copied');
      });
      return;
    }
    var more = target && target.closest('[data-wb-lib-more]');
    if (more) {
      e.preventDefault();
      read(more.getAttribute('href')).then(function (doc) {
        var grid = document.querySelector('[data-wb-lib-grid]');
        var added = doc.querySelector('[data-wb-lib-grid]');
        var count = document.querySelector('[data-wb-lib-count]');
        var counted = doc.querySelector('[data-wb-lib-count]');
        var next = doc.querySelector('[data-wb-lib-more]');
        if (!grid || !added) return;
        while (added.firstElementChild) grid.appendChild(added.firstElementChild);
        if (count && counted) count.textContent = counted.textContent;
        if (next) more.setAttribute('href', next.getAttribute('href'));
        else more.remove();
      }).catch(function () { location.href = more.getAttribute('href'); });
    }
  });
})();
