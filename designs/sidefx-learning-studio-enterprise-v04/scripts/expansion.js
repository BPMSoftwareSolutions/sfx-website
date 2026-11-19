// Stands in for the server in this static preview (design draft, never shipped). In the app the server draws an
// exercise's feedback from the GET form's query; here the feedback for every answer is in the page, hidden, and this
// script shows the one the query names. Nothing is stored anywhere.
//
// With ?lx-observe in the address, it also records what the browser laid out (the page's width against the viewport,
// the tabs, the evidence labels) into a JSON element for scripts/observe.mjs, which reads the DOM headless Chrome dumps.
(function () {
  var doc = document;
  var params = new URLSearchParams(window.location.search);
  var form = doc.querySelector('[data-lx-exercise]');
  if (form && params.has('answer')) {
    var n = params.get('answer');
    var radio = form.querySelector('input[name="answer"][value="' + n + '"]');
    var feedback = form.querySelector('[data-lx-answer="' + n + '"]');
    if (radio && feedback) {
      radio.checked = true;
      feedback.hidden = false;
      // In assessment, the reasoning and the term cards wait for the answer.
      doc.querySelectorAll('[data-lx-after]').forEach(function (el) { el.hidden = false; });
      var before = form.querySelector('[data-lx-before]');
      if (before) before.hidden = true;
    }
  }

  // A diagram's stop control (diagram-reveal.css hides the motion when it is checked): here the clock pauses too, so the
  // flow resumes where it stopped, and it pauses while its Reveal flow is closed. A device that asks for less motion
  // starts with it stopped.
  doc.querySelectorAll('[data-dg-motion]').forEach(function (box) {
    var figure = box.closest('.dg-figure');
    var svg = figure && figure.querySelector('svg.dg');
    if (!svg || !svg.pauseAnimations) return;
    var disclosure = box.closest('[data-flow-reveal]');
    var preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (preference.matches) box.checked = true;
    var sync = function () {
      if (box.checked || preference.matches || (disclosure && !disclosure.open)) svg.pauseAnimations();
      else svg.unpauseAnimations();
    };
    // Picking another flow starts its path from the beginning.
    figure.querySelectorAll('.dg-pick-input').forEach(function (pick) { pick.addEventListener('change', function () { svg.setCurrentTime(0); }); });
    box.addEventListener('change', sync);
    if (disclosure) disclosure.addEventListener('toggle', sync);
    preference.addEventListener('change', sync);
    sync();
  });

  // A reference page opened from a lab, a course or the case study: Back returns there (the server draws this in the app).
  var back = doc.querySelector('[data-lx-back]');
  var from = params.get('from');
  if (back && from && /^[a-z0-9-]+\.html$/.test(from)) {
    var kind = from.indexOf('lab-') === 0 ? 'lab' : from.indexOf('course-') === 0 ? 'course' : from.indexOf('case-study') === 0 ? 'case' : from.indexOf('path') === 0 ? 'path' : null;
    if (kind && back.getAttribute('data-' + kind)) {
      back.setAttribute('href', from);
      back.textContent = back.getAttribute('data-' + kind);
    }
  }

  // A link to a brief, a module or a competency lands inside a disclosure: open the ones around it (and the target
  // itself when it is one), so the reader sees what the link promised. Without the script the anchor still scrolls there.
  function reveal() {
    var id = decodeURIComponent(window.location.hash.slice(1));
    var target = id ? doc.getElementById(id) : null;
    if (!target || target.closest('[data-wb-ls-inspector]')) return;
    for (var node = target; node; node = node.parentElement) if (node.tagName === 'DETAILS') node.open = true;
    target.scrollIntoView({ block: 'start' });
  }
  reveal();
  window.addEventListener('hashchange', reveal);

  if (!params.has('lx-observe')) return;
  function observe() {
    var width = window.innerWidth;
    var wide = [];
    var all = doc.querySelectorAll('body *');
    for (var i = 0; i < all.length && wide.length < 8; i++) {
      var el = all[i];
      if (el.closest('dialog, .wb-sprite, [hidden], details:not([open]) > :not(summary)')) continue;
      var box = el.getBoundingClientRect();
      if (box.width && box.right > width + 1 && getComputedStyle(el).position !== 'fixed') {
        var scroller = el.parentElement && el.parentElement.closest('pre, .wbm-tabs, .wb-ls-code-body, .dg-frame');
        if (!scroller) wide.push((el.tagName.toLowerCase()) + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : '') + ' right=' + Math.round(box.right));
      }
    }
    var tabs = doc.querySelectorAll('[data-wb-ls-tabs] .wbm-tab');
    var current = doc.querySelectorAll('[data-wb-ls-tabs] .wbm-tab[aria-current="page"]');
    var figures = doc.querySelectorAll('figure.lx-figure');
    var labeled = 0;
    figures.forEach(function (f) { if (f.querySelectorAll(':scope > figcaption .lx-evidence').length === 1) labeled++; });
    var result = {
      viewport: width,
      documentWidth: doc.documentElement.scrollWidth,
      horizontalOverflow: doc.documentElement.scrollWidth > width + 1,
      overflowing: wide,
      h1: (doc.querySelector('h1') || {}).textContent || null,
      tabs: tabs.length,
      currentTabs: current.length,
      figures: figures.length,
      figuresWithOneLabel: labeled,
      postForms: doc.querySelectorAll('form[method="post" i]').length,
      sidebarCurrent: Array.prototype.map.call(doc.querySelectorAll('.wb-ls-side [aria-current]'), function (a) { return a.textContent.trim() + ':' + a.getAttribute('aria-current'); }),
      feedbackShown: doc.querySelectorAll('[data-lx-answer]:not([hidden])').length,
    };
    var out = doc.createElement('script');
    out.type = 'application/json';
    out.id = 'lx-observed';
    out.textContent = JSON.stringify(result);
    doc.body.appendChild(out);
  }
  if (doc.readyState === 'complete') observe(); else window.addEventListener('load', observe);
})();
