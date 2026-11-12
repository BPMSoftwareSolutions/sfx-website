// @ts-check
/**
 * Times, durations, digests and initials as the workbench shows them. Every timestamp the views receive is
 * UTC (contracts/workbench/defs.schema.json timestamp), so the server writes UTC and says so;
 * public/js/workbench.js rewrites each <time data-wb-time> into the viewer's own time zone.
 */
import { html } from '../../lib/html.js';
import { ui, fill } from './copy.js';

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
  const s = exactSecondsBetween(from, to);
  return s === null ? null : Math.round(s);
}

/** Seconds between two timestamps to the millisecond, or null. @param {string | undefined} from @param {string | undefined} to */
export function exactSecondsBetween(from, to) {
  if (!from || !to) return null;
  const ms = Date.parse(to) - Date.parse(from);
  return Number.isFinite(ms) && ms >= 0 ? ms / 1000 : null;
}

/**
 * A step's or an attempt's time as the evidence answered it: "0.8s", "9.7s", "42s", then as duration() writes it.
 * Nothing is rounded up into a claim the evidence didn't make.
 * @param {number} value
 */
export function seconds(value) {
  const s = Math.max(0, value);
  if (s < 10) return `${s.toFixed(1)}s`;
  if (s < 60) return `${Math.round(s)}s`;
  return duration(s);
}

/** A size in bytes, in the copy's units (ui.review.units): "812 B", "61.7 KB", "2.4 MB". @param {number} n */
export function bytes(n) {
  const u = ui.review.units;
  if (n < 1000) return fill(u.bytes, { n });
  if (n < 1_000_000) return fill(u.kilobytes, { n: (n / 1000).toFixed(1) });
  return fill(u.megabytes, { n: (n / 1_000_000).toFixed(1) });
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
