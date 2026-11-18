/* SideFX — progressive enhancements. Loaded with `defer`; no dependencies, no inline handlers.
 * Everything here is optional: the site is fully usable with JavaScript disabled.
 */
(function () {
  'use strict';

  var doc = document.documentElement;
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ------------------------------------------------------------ mobile nav */
  function initNav() {
    var nav = document.querySelector('.site-nav');
    if (!nav) return;
    var toggle = nav.querySelector('.nav-toggle');
    var menu = toggle && document.getElementById(toggle.getAttribute('aria-controls'));
    if (!toggle || !menu) return;

    function isOpen() {
      return toggle.getAttribute('aria-expanded') === 'true';
    }
    function setOpen(open, focusToggle) {
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      nav.classList.toggle('is-open', open);
      if (open) {
        var first = menu.querySelector('a');
        if (first) first.focus();
      } else if (focusToggle) {
        toggle.focus();
      }
    }

    toggle.addEventListener('click', function () {
      setOpen(!isOpen(), false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && isOpen()) setOpen(false, true);
    });
    document.addEventListener('click', function (e) {
      if (isOpen() && !nav.contains(e.target)) setOpen(false, false);
    });
    menu.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('a')) setOpen(false, false);
    });
    // Keep focus inside the open menu: tabbing past the last link closes it.
    menu.addEventListener('focusout', function (e) {
      if (isOpen() && e.relatedTarget && !nav.contains(e.relatedTarget)) setOpen(false, false);
    });
    if (window.matchMedia) {
      var desktop = window.matchMedia('(min-width: 861px)');
      var onChange = function (e) {
        if (e.matches && isOpen()) setOpen(false, false);
      };
      if (desktop.addEventListener) desktop.addEventListener('change', onChange);
      else if (desktop.addListener) desktop.addListener(onChange);
    }
  }

  /* --------------------------------------------------------- scroll reveal */
  // A rAF-throttled scroll/resize check rather than IntersectionObserver: there are only a few dozen
  // elements, and this behaves identically in every engine (including headless renderers), so
  // content can never get stuck hidden.
  function initReveal() {
    if (reduceMotion || !window.requestAnimationFrame) return;
    var pending = Array.prototype.slice.call(document.querySelectorAll('[data-reveal]'));
    if (!pending.length) return;
    var ticking = false;

    function inView(el, ratio) {
      var r = el.getBoundingClientRect();
      var vh = window.innerHeight || doc.clientHeight;
      return (r.width > 0 || r.height > 0) && r.top < vh * ratio && r.bottom > 0;
    }
    function revealVisible(ratio) {
      pending = pending.filter(function (el) {
        if (inView(el, ratio)) {
          el.classList.add('is-visible');
          return false;
        }
        return true;
      });
      if (!pending.length) {
        window.removeEventListener('scroll', schedule);
        window.removeEventListener('resize', schedule);
      }
    }
    function schedule() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(function () {
        ticking = false;
        revealVisible(0.94);
      });
    }

    // Anything already on screen is marked visible *before* hiding kicks in, so nothing flashes.
    revealVisible(1);
    doc.classList.add('reveal-ready');
    if (pending.length) {
      window.addEventListener('scroll', schedule, { passive: true });
      window.addEventListener('resize', schedule, { passive: true });
    }
    window.addEventListener('beforeprint', function () {
      pending.forEach(function (el) {
        el.classList.add('is-visible');
      });
    });
  }

  /* ------------------------------------------------------------- card glow */
  function initGlow() {
    if (reduceMotion || !window.PointerEvent) return;
    document.addEventListener(
      'pointermove',
      function (e) {
        if (e.pointerType && e.pointerType !== 'mouse') return;
        var card = e.target && e.target.closest ? e.target.closest('.card') : null;
        if (!card) return;
        var r = card.getBoundingClientRect();
        if (!r.width) return;
        // CSSOM custom-property writes are allowed under a strict style-src CSP.
        card.style.setProperty('--mx', (((e.clientX - r.left) / r.width) * 100).toFixed(1) + '%');
      },
      { passive: true }
    );
  }

  /* ------------------------------------------------------------------ tabs */
  function initTabs() {
    var lists = document.querySelectorAll('[role="tablist"]');
    Array.prototype.forEach.call(lists, function (list) {
      var tabs = Array.prototype.slice.call(list.querySelectorAll('[role="tab"]'));
      // Only an in-page tab set, whose every tab names its panel (the home product preview). A tab bar of links (the
      // workbench's review panel and incident operations) is its own script's: two handlers would move it twice.
      if (!tabs.length || tabs.some(function (t) { return !t.getAttribute('aria-controls'); })) return;
      var title = list.getAttribute('data-title-target') ? document.getElementById(list.getAttribute('data-title-target')) : null;

      function select(tab, focus) {
        tabs.forEach(function (t) {
          var on = t === tab;
          t.setAttribute('aria-selected', String(on));
          t.tabIndex = on ? 0 : -1;
          var panel = document.getElementById(t.getAttribute('aria-controls'));
          if (panel) panel.hidden = !on;
        });
        if (title && tab.getAttribute('data-title')) title.textContent = tab.getAttribute('data-title');
        if (focus) tab.focus();
      }

      list.addEventListener('click', function (e) {
        var tab = e.target.closest ? e.target.closest('[role="tab"]') : null;
        if (tab && list.contains(tab)) select(tab, false);
      });
      list.addEventListener('keydown', function (e) {
        var i = tabs.indexOf(document.activeElement);
        if (i < 0) return;
        var next = null;
        if (e.key === 'ArrowDown' || e.key === 'ArrowRight') next = (i + 1) % tabs.length;
        else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') next = (i - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = tabs.length - 1;
        if (next !== null) {
          e.preventDefault();
          select(tabs[next], true);
        }
      });
    });
  }

  /* ----------------------------------------------------------------- forms */
  var SENDING = 'Sending…';

  function resetButtons() {
    Array.prototype.forEach.call(document.querySelectorAll('form[data-submitting]'), function (form) {
      form.removeAttribute('data-submitting');
      var btn = form.querySelector('.is-loading');
      if (btn) {
        btn.disabled = false;
        btn.classList.remove('is-loading');
        btn.removeAttribute('aria-busy');
        if (btn.getAttribute('data-label')) btn.textContent = btn.getAttribute('data-label');
      }
    });
  }

  function initForms() {
    Array.prototype.forEach.call(document.querySelectorAll('form'), function (form) {
      if ((form.getAttribute('method') || 'get').toLowerCase() !== 'post') return;
      form.addEventListener('submit', function (e) {
        if (form.hasAttribute('data-submitting')) {
          e.preventDefault(); // block double submits
          return;
        }
        form.setAttribute('data-submitting', 'true');
        var btn = e.submitter || form.querySelector('button[type="submit"], button:not([type])');
        if (!btn) return;
        // Defer so the browser builds the form data set before the button is disabled.
        window.setTimeout(function () {
          btn.setAttribute('data-label', btn.textContent);
          btn.disabled = true;
          btn.classList.add('is-loading');
          btn.setAttribute('aria-busy', 'true');
          btn.textContent = SENDING;
        }, 0);
      });
    });
    // Restore buttons when the page is shown again from the back/forward cache.
    window.addEventListener('pageshow', function (e) {
      if (e.persisted) resetButtons();
    });

    var summary = document.querySelector('.error-summary');
    if (summary) {
      if (!summary.hasAttribute('tabindex')) summary.setAttribute('tabindex', '-1');
      summary.focus();
    }
  }

  /* ------------------------------------------------------------- copy link */
  // Share controls for channels without a share URL (Slack, community channels): copy the permanent link.
  // The control is rendered hidden and only shown where the clipboard is available.
  function initCopy() {
    if (!navigator.clipboard || !navigator.clipboard.writeText) return;
    Array.prototype.forEach.call(document.querySelectorAll('[data-copy]'), function (btn) {
      btn.hidden = false;
      btn.addEventListener('click', function () {
        navigator.clipboard.writeText(btn.getAttribute('data-copy')).then(function () {
          btn.classList.add('is-copied');
          window.setTimeout(function () {
            btn.classList.remove('is-copied');
          }, 2500);
        });
      });
    });
  }

  function init() {
    initNav();
    initReveal();
    initGlow();
    initTabs();
    initForms();
    initCopy();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
