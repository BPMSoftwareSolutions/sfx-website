// @ts-check
/**
 * Times, durations, digests and initials as the workbench shows them. Every timestamp the views receive is
 * UTC (contracts/workbench/defs.schema.json timestamp), so the server writes UTC and says so;
 * public/js/workbench.js rewrites each <time data-wb-time> into the viewer's own time zone.
 */
import { html } from '../../lib/html.js';
import { ui } from './copy.js';

const DAY = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' });
const CLOCK = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', hour: '2-digit', minute: '2-digit', hour12: false });

/** "Nov 11, 18:08 UTC". @param {string} iso */
export function utcText(iso) {
  const d = new Date(iso);
  return `${DAY.format(d)}, ${CLOCK.format(d)} ${ui.utc}`;
}

/** A timestamp the script can localize. @param {string} iso */
export const time = (iso) => html`<time datetime="${iso}" data-wb-time>${utcText(iso)}</time>`;

/** "42s", "3m 05s", "1h 02m". @param {number} seconds */
export function duration(seconds) {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h) return `${h}h ${String(m).padStart(2, '0')}m`;
  if (m) return `${m}m ${String(r).padStart(2, '0')}s`;
  return `${r}s`;
}

/** Seconds between two timestamps, or null. @param {string | undefined} from @param {string | undefined} to */
export function secondsBetween(from, to) {
  if (!from || !to) return null;
  const ms = Date.parse(to) - Date.parse(from);
  return Number.isFinite(ms) && ms >= 0 ? Math.round(ms / 1000) : null;
}

/** "sha256:3f1a9c0d2b7e…" for display; the full digest stays in the title and the copy button. @param {string} digest */
export const shortDigest = (digest) => (digest.length > 19 ? `${digest.slice(0, 19)}…` : digest);

/** Up to two initials of a name: "Sidney Jones" -> "SJ", "admin" -> "A". @param {string} name */
export function initials(name) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = (words.length > 1 ? [words[0], words[words.length - 1]] : words).map((w) => Array.from(w)[0] ?? '');
  return letters.join('').toUpperCase() || '?';
}

/**
 * A reply or summary as paragraphs: blank lines split them, single line breaks stay (CSS pre-wrap). Plain text,
 * never markup.
 * @param {string} text
 */
export const paragraphs = (text) => text.split(/\n[ \t]*\n+/).map((p) => p.replace(/^\n+|\n+$/g, '')).filter((p) => p.trim());
