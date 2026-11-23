/* SideFX — Insert a logo (designs/marks; hooks: contracts/ui/logo-picker-hooks.json). Loaded with `defer`, after workbench.js, on a page that
 * draws the picker (src/views/workbench/logo-picker.js); no dependencies, no inline handlers. Without it the buttons that open the picker stay
 * hidden, and the library (Workbench › Library › Logos) has every reference to copy.
 *
 *   - A button that names a field (data-wb-logo-pick) opens the picker for that field: the library's search across every set (its page at
 *     data-wb-logo-src), each logo it finds a choice. Typing searches again; arrow keys move between the choices.
 *   - Insert (or Enter on a choice) writes the chosen logo's reference, mark:<id>, into the field at the caret, and says so.
 */
(function () {
  'use strict';

  var dialog = document.getElementById('wb-logo-picker');
  if (!(dialog instanceof HTMLDialogElement)) return;
  var q = document.getElementById('wb-logo-picker-q');
  var list = document.getElementById('wb-logo-picker-results');
  var status = document.getElementById('wb-logo-picker-status');
  var insert = document.getElementById('wb-logo-picker-insert');
  var cancel = document.getElementById('wb-logo-picker-cancel');
  var src = dialog.getAttribute('data-wb-logo-src');
  var field = null;
  var picked = null;
  var asked = 0;
  var timer = 0;

  document.querySelectorAll('[data-wb-logo-pick]').forEach(function (button) { button.hidden = false; });

  function say(text) { status.textContent = text || ''; }

  function choose(option) {
    picked = option.getAttribute('data-wb-lib-reference');
    Array.prototype.forEach.call(list.children, function (o) { o.setAttribute('aria-selected', String(o === option)); });
    insert.disabled = false;
  }

  /* A choice made from one of the library's tiles: its reference, its tile and its title. */
  function choiceOf(tile) {
    var img = tile.querySelector('img');
    var option = document.createElement('button');
    option.type = 'button';
    option.classList.add('wb-logo-option');
    option.setAttribute('role', 'option');
    option.setAttribute('aria-selected', 'false');
    option.setAttribute('data-wb-lib-reference', tile.getAttribute('data-wb-lib-reference'));
    var plate = document.createElement('span');
    plate.classList.add('wb-lib-plate');
    var image = document.createElement('img');
    image.setAttribute('src', img ? img.getAttribute('src') : '');
    image.setAttribute('alt', '');
    image.setAttribute('loading', 'lazy');
    plate.appendChild(image);
    var name = document.createElement('span');
    name.classList.add('wb-lib-name');
    name.textContent = img ? img.getAttribute('alt') : '';
    option.appendChild(plate);
    option.appendChild(name);
    return option;
  }

  function search() {
    var ask = ++asked;
    var url = new URL(src, location.href);
    var text = q.value.trim();
    if (text) url.searchParams.set('q', text);
    say(dialog.getAttribute('data-wb-logo-searching'));
    fetch(url, { credentials: 'same-origin', headers: { Accept: 'text/html' } }).then(function (res) {
      if (!res.ok) throw new Error(String(res.status));
      return res.text();
    }).then(function (html) {
      if (ask !== asked) return;
      var doc = new DOMParser().parseFromString(html, 'text/html');
      var tiles = doc.querySelectorAll('a[data-wb-lib-reference]');
      list.replaceChildren.apply(list, Array.prototype.map.call(tiles, choiceOf));
      picked = null;
      insert.disabled = true;
      var count = doc.querySelector('[data-wb-lib-count]');
      var none = doc.querySelector('.wb-lib-empty b');
      say(tiles.length ? (count ? count.textContent : '') : (none ? none.textContent : ''));
    }).catch(function () {
      if (ask === asked) say(dialog.getAttribute('data-wb-logo-failed'));
    });
  }

  function put() {
    if (!picked || !(field instanceof HTMLTextAreaElement || field instanceof HTMLInputElement)) return;
    var at = field.selectionStart == null ? field.value.length : field.selectionStart;
    var end = field.selectionEnd == null ? at : field.selectionEnd;
    var before = field.value.slice(0, at), after = field.value.slice(end);
    var text = (before && !/\s$/.test(before) ? ' ' : '') + picked + (after && !/^\s/.test(after) ? ' ' : '');
    field.setRangeText(text, at, end, 'end');
    field.dispatchEvent(new Event('input', { bubbles: true }));
    var done = dialog.getAttribute('data-wb-logo-inserted').replace('{reference}', picked);
    dialog.close();
    field.focus();
    say(done);
  }

  document.addEventListener('click', function (e) {
    var target = e.target instanceof Element ? e.target : null;
    var opener = target && target.closest('[data-wb-logo-pick]');
    if (!opener) return;
    field = document.getElementById(opener.getAttribute('data-wb-logo-pick'));
    dialog.showModal();
    q.focus();
    search();
  });
  q.addEventListener('input', function () {
    clearTimeout(timer);
    timer = setTimeout(search, 250);
  });
  list.addEventListener('click', function (e) {
    var option = e.target instanceof Element ? e.target.closest('[data-wb-lib-reference]') : null;
    if (option) choose(option);
  });
  list.addEventListener('dblclick', function (e) {
    var option = e.target instanceof Element ? e.target.closest('[data-wb-lib-reference]') : null;
    if (option) { choose(option); put(); }
  });
  list.addEventListener('keydown', function (e) {
    var option = e.target instanceof Element ? e.target.closest('[data-wb-lib-reference]') : null;
    if (!option) return;
    if (e.key === 'Enter') { e.preventDefault(); choose(option); put(); return; }
    var step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    var options = Array.prototype.slice.call(list.children);
    var next = options[options.indexOf(option) + step];
    if (next) { next.focus(); choose(next); }
  });
  insert.addEventListener('click', put);
  cancel.addEventListener('click', function () { dialog.close(); });
})();
