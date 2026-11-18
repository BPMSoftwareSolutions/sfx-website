// The incident operations' script (docs/incident-operations-plan.md 6.7; contracts/ui/workbench-operations-hooks.json):
// it only enhances. Without it every tab and section is a link, every act a form post, polling does not happen and
// "Check now" is a link. It builds no markup and sets no inline style. One section per track: each track writes its own
// code inside its own marked section, and the hooks it uses join contracts/ui/workbench-operations-hooks.json.
(() => {
  'use strict';

  /* === frame === */
  // A tab bar is an ARIA tablist of plain links (6.7). Without this script every tab is a Tab stop; with it the bar is one
  // (a roving tabindex: the open tab, then the one focused), the arrow keys move between its tabs, Home and End to the
  // first and the last, and Enter follows the link, as without the script. site.js leaves a bar of links to this script.
  for (const bar of document.querySelectorAll('[data-wb-ops-tabs]')) {
    const tabs = Array.from(bar.querySelectorAll('[role="tab"]'));
    for (const tab of tabs) tab.setAttribute('tabindex', tab.getAttribute('aria-selected') === 'true' ? '0' : '-1');
    bar.addEventListener('keydown', (event) => {
      const at = tabs.indexOf(document.activeElement);
      if (at < 0) return;
      const last = tabs.length - 1;
      const to = { ArrowRight: at === last ? 0 : at + 1, ArrowLeft: at === 0 ? last : at - 1, Home: 0, End: last }[event.key];
      if (to === undefined) return;
      event.preventDefault();
      tabs.forEach((tab, n) => tab.setAttribute('tabindex', n === to ? '0' : '-1'));
      tabs[to].focus();
    });
  }

  /* === track: runs === */

  /* === track: health === */

  /* === track: incident === */
  // On a phone an incident's head folds its states and its owner (the design's DS3 finding), so the section tabs come
  // within the first screen; the person opens them. Without this script they stay open.
  if (window.matchMedia && window.matchMedia('(max-width: 600px)').matches) {
    for (const fold of document.querySelectorAll('[data-wb-incident-fold]')) fold.open = false;
  }

  // An active incident's page follows it while open (docs/incident-operations-plan.md RD7, 6.7): every pollSeconds it
  // asks for the content-free state answer (workbench/incident-state); when the revision or whether the read held
  // differs from what the page was drawn at, it fetches the page the server renders and swaps in its parts (the head and
  // the section; the tab bar stays, so its keys keep working). A page drawn from a kept read, or no longer active,
  // carries no poll attribute, so the motion stops. Without this script every load is current and "Check now" is a link.
  const incident = document.querySelector('[data-wb-incident][data-wb-incident-poll]');
  const every = incident ? Number(incident.getAttribute('data-wb-incident-seconds')) : 0;
  if (incident && every > 0 && window.fetch && window.DOMParser) {
    let busy = false;
    const timer = setInterval(async () => {
      const url = incident.getAttribute('data-wb-incident-poll');
      if (!url) {
        clearInterval(timer);
        return;
      }
      if (busy || document.hidden) return;
      busy = true;
      try {
        const res = await fetch(url, { headers: { Accept: 'application/json' }, credentials: 'same-origin' });
        if (!res.ok) return;
        const answer = await res.json();
        if (String(answer.revision) === incident.getAttribute('data-wb-incident-revision') && String(answer.held) === incident.getAttribute('data-wb-incident-held')) return;
        const page = await fetch(window.location.href, { credentials: 'same-origin' });
        if (!page.ok) return;
        const next = new DOMParser().parseFromString(await page.text(), 'text/html').querySelector('[data-wb-incident]');
        if (!next) return;
        for (const part of next.querySelectorAll('[data-wb-incident-part]')) {
          const name = part.getAttribute('data-wb-incident-part');
          const here = Array.from(incident.querySelectorAll('[data-wb-incident-part]')).find((el) => el.getAttribute('data-wb-incident-part') === name);
          if (!here) continue;
          // The person's fold stays as they left it.
          const was = here.querySelector('[data-wb-incident-fold]');
          const swapped = document.importNode(part, true);
          const fold = swapped.querySelector('[data-wb-incident-fold]');
          if (was && fold) fold.open = was.open;
          here.replaceWith(swapped);
        }
        if (next.hasAttribute('data-wb-incident-poll')) {
          incident.setAttribute('data-wb-incident-revision', next.getAttribute('data-wb-incident-revision') || '');
          incident.setAttribute('data-wb-incident-held', next.getAttribute('data-wb-incident-held') || '');
        } else {
          incident.removeAttribute('data-wb-incident-poll');
          clearInterval(timer);
        }
      } catch {
        // The next interval asks again; the page as drawn stays as it is.
      } finally {
        busy = false;
      }
    }, every * 1000);
  }

  /* === track: views === */

  /* === track: person === */
})();
