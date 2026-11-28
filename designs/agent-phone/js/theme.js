// @ts-check
/**
 * Light and dark. The theme is ?theme=, else the one the person chose (kept in this browser), else the system's. Every colour is the data's
 * (data/look.json palettes and data/channels.json): the page's are set on the root, a channel's on its phone, each time the theme changes.
 */
const KEY = 'agent-phone-theme';
/** @type {Set<(t: string) => void>} */
const watchers = new Set();
const system = () => (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
const kept = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

let chosen = new URLSearchParams(location.search).get('theme') ?? kept();
if (chosen !== 'light' && chosen !== 'dark') chosen = null;

export const theme = () => chosen ?? system();

/** @param {string} t */
export function setTheme(t) {
  chosen = t;
  try { localStorage.setItem(KEY, t); } catch { /* kept for this page only */ }
  apply();
}

/** @param {(t: string) => void} fn */
export function onTheme(fn) { watchers.add(fn); fn(theme()); return () => watchers.delete(fn); }

/** Set a palette's colours as custom properties. @param {HTMLElement} el @param {string} prefix @param {Record<string, string>} palette */
export function paint(el, prefix, palette) {
  for (const [k, v] of Object.entries(palette)) el.style.setProperty(`--${prefix}-${k}`, v);
}

/** @type {any} */
let LOOK = null;
/** @param {any} look */
export function useLook(look) { LOOK = look; apply(); }

function apply() {
  const t = theme();
  document.documentElement.dataset.theme = t;
  if (LOOK) for (const [prefix, p] of Object.entries(LOOK.palettes)) paint(document.documentElement, prefix, /** @type {any} */ (p)[t]);
  for (const fn of watchers) fn(t);
}

matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (!chosen) apply(); });
