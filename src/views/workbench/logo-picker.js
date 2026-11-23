// @ts-check
/**
 * Insert a logo (the approved design, designs/marks): the library's search over every set, in a dialog over what is being edited, and Insert
 * writes the chosen logo's reference (`mark:<id>`) into the field the button that opened it names, at the caret. public/js/logo-picker.js
 * (contracts/ui/logo-picker-hooks.json) reads the library's page of that search (?set=all) and shows its tiles; without a script the button stays
 * hidden, and the library (Workbench › Library › Logos) has every reference to copy. Every word is the library's copy (content/workbench-library).
 *
 *   logoPicker()          the dialog, once per page (the shell's overlay)
 *   logoPick(target)      the button that opens it for the field whose id is target
 */
import { html } from '../../lib/html.js';
import { libraryCopy as C } from '../../content/workbench.js';
import { icon } from './icons.js';
import { paths } from './menus.js';
import { ALL_SETS } from '../../lib/marks.js';

/** The script that runs the picker: a page that draws it loads this. */
export const LOGO_PICKER_SCRIPT = '/js/logo-picker.js';
/** The library's stylesheet, whose tiles the picker shows. */
export const LOGO_PICKER_STYLES = '/css/workbench-library.css';

/** @param {string} target the id of the field Insert writes into */
export const logoPick = (target) => html`<button class="wb-btn wb-btn-sm wb-logo-pick" type="button" data-wb-logo-pick="${target}" hidden>${icon('product-mark', 'wb-i-xs')}<span>${C.picker.open}</span></button>`;

export function logoPicker() {
  const P = C.picker;
  return html`<dialog class="wb-logo-picker" id="wb-logo-picker" aria-labelledby="wb-logo-picker-title" data-wb-logo-src="${paths.withQuery(paths.libraryLogos(), { set: ALL_SETS })}" data-wb-logo-inserted="${P.inserted}" data-wb-logo-searching="${P.searching}" data-wb-logo-failed="${P.failed}">
  <div class="wb-logo-picker-box">
    <div class="wb-logo-picker-head">
      <h2 id="wb-logo-picker-title">${P.title}</h2>
      <div class="wb-lib-search">${icon('search', 'wb-i-sm')}<input type="search" id="wb-logo-picker-q" maxlength="80" placeholder="${C.search}" aria-label="${C.search}" autocomplete="off" spellcheck="false"></div>
    </div>
    <div class="wb-logo-picker-results" id="wb-logo-picker-results" role="listbox" aria-label="${P.title}"></div>
    <p class="wb-logo-picker-status" id="wb-logo-picker-status" role="status"></p>
    <div class="wb-logo-picker-foot">
      <button class="wb-btn" type="button" id="wb-logo-picker-cancel">${P.cancel}</button>
      <button class="wb-btn wb-btn-primary" type="button" id="wb-logo-picker-insert" disabled>${P.insert}</button>
    </div>
  </div>
</dialog>`;
}
