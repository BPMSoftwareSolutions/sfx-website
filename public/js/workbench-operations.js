// The incident operations' script (docs/incident-operations-plan.md 6.7; contracts/ui/workbench-operations-hooks.json):
// it only enhances. Without it every tab and section is a link, every act a form post, polling does not happen and
// "Check now" is a link. It builds no markup and sets no inline style. One section per track: each track writes its own
// code inside its own marked section, and the hooks it uses join contracts/ui/workbench-operations-hooks.json.
(() => {
  'use strict';

  /* === frame === */
  // A tab bar is an ARIA tablist of plain links (6.7): the arrow keys move between its tabs, Home and End to the first
  // and the last; Enter follows the link, as without the script.
  for (const bar of document.querySelectorAll('[data-wb-ops-tabs]')) {
    bar.addEventListener('keydown', (event) => {
      const tabs = Array.from(bar.querySelectorAll('[role="tab"]'));
      const at = tabs.indexOf(document.activeElement);
      if (at < 0) return;
      const last = tabs.length - 1;
      const to = { ArrowRight: at === last ? 0 : at + 1, ArrowLeft: at === 0 ? last : at - 1, Home: 0, End: last }[event.key];
      if (to === undefined) return;
      event.preventDefault();
      tabs[to].focus();
    });
  }

  /* === track: runs === */

  /* === track: health === */

  /* === track: incident === */

  /* === track: views === */

  /* === track: person === */
})();
