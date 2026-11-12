/* SideFX — the workbench's public front door, /workbench (docs/workbench-plan.md, W8; hooks:
 * contracts/ui/workbench-door-hooks.json). Loaded with `defer`, after site.js; no dependencies, no inline handlers.
 * Everything here is optional: without it, sending opens the workbench through sign-in.
 *
 *   - Sending keeps the objective in this browser's own sessionStorage (key sfx-wb-draft), so the signed-in
 *     workbench can put it back in its composer after sign-in. The form itself carries nothing (its field has no
 *     name), so the objective never reaches a URL, a request or a log.
 *   - Enter sends; Shift+Enter adds a new line. The composer grows with its text.
 *   - A starter fills the composer with its example objective, ready to edit.
 */
(function () {
  'use strict';

  var DRAFT_KEY = 'sfx-wb-draft';
  var form = document.querySelector('.door-composer');
  var input = form && form.querySelector('.door-input');
  var send = form && form.querySelector('.door-send');
  if (!form || !input || !send) return;
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* The composer's height follows its text, up to the stylesheet's max-height. */
  function fit() {
    input.style.setProperty('--door-input-h', 'auto');
    input.style.setProperty('--door-input-h', input.scrollHeight + 'px');
  }
  function update() {
    send.disabled = !input.value.trim();
    fit();
  }

  /* Keep the draft for the workbench. Storage can be unavailable (a private window, blocked site data): then the
     form still opens the workbench, and the objective is typed again there. */
  function keep(text) {
    try {
      window.sessionStorage.setItem(DRAFT_KEY, text);
    } catch (e) {
      /* nothing kept */
    }
  }

  /* ------------------------------------------------------------ starters */
  var typing = null;
  var pending = '';
  function caretToEnd() {
    var end = input.value.length;
    if (input.setSelectionRange) input.setSelectionRange(end, end);
  }
  /* Finish a starter's text at once (the visitor typed, or sent, while it was still being written). */
  function finishTyping() {
    if (!typing) return;
    clearInterval(typing);
    typing = null;
    input.value = pending;
    update();
    caretToEnd();
  }
  function pulse() {
    form.classList.remove('is-filled');
    void form.offsetWidth;
    form.classList.add('is-filled');
  }
  function fill(text) {
    finishTyping();
    pending = text;
    input.focus();
    pulse();
    if (reduceMotion) {
      input.value = text;
      update();
      caretToEnd();
      return;
    }
    var shown = 0;
    input.value = '';
    typing = setInterval(function () {
      shown = Math.min(text.length, shown + 3);
      input.value = text.slice(0, shown);
      update();
      if (shown >= text.length) finishTyping();
    }, 14);
  }
  Array.prototype.forEach.call(document.querySelectorAll('.door-starter'), function (starter) {
    starter.addEventListener('click', function () {
      var text = starter.getAttribute('data-objective');
      if (text) fill(text);
    });
  });
  form.addEventListener('animationend', function (e) {
    if (e.animationName === 'door-filled') form.classList.remove('is-filled');
  });

  /* ------------------------------------------------------------ composer */
  input.addEventListener('input', update);
  input.addEventListener('keydown', function (e) {
    finishTyping();
    if (e.key !== 'Enter' || e.shiftKey || e.isComposing || e.keyCode === 229) return;
    e.preventDefault();
    if (!input.value.trim()) return;
    if (form.requestSubmit) form.requestSubmit();
    else send.click();
  });
  form.addEventListener('submit', function (e) {
    finishTyping();
    var text = input.value.trim();
    if (!text) {
      e.preventDefault();
      input.focus();
      return;
    }
    keep(text);
  });
  /* Back from sign-in (the back/forward cache, or a restored field): the send button follows the text again. */
  window.addEventListener('pageshow', update);
  /* A new width rewraps the text: refit the height. */
  window.addEventListener('resize', fit);
  update();
})();
