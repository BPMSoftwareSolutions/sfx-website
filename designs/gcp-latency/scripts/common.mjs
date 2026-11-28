// @ts-check
/**
 * What the GCP latency workbench's scripts share (designs/gcp-latency): where the design is, reading its JSON, its words, and how numbers and
 * moments are written. Prototype only: nothing here ships.
 *
 *   import { DESIGN, ROOT, read, say, fmt, moment, windowText, clockOf } from './common.mjs';
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ROOT = path.resolve(DESIGN, '../..');
/** @param {string} p */
export const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));

/** A word of the panel, its {placeholders} filled. @param {any} D @param {string} key @param {Record<string, string | number>} [fill] */
export function say(D, key, fill = {}) {
  const w = D.panel.words[key];
  if (w === undefined) throw new Error(`no word ${key} in data/panel.json`);
  return w.replace(/\{([a-z][a-zA-Z0-9-]*)\}/g, (/** @type {string} */ m, /** @type {string} */ n) => (n in fill ? String(fill[n]) : m));
}

/** A number as the pages write it. @param {number} v @param {number} [digits] */
export function fmt(v, digits = 0) {
  if (typeof v !== 'number' || !Number.isFinite(v)) return String(v);
  return v.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
const zone = { timeZone: 'America/Chicago', hour12: false };
/** A moment as "Nov 20, 17:00 CST". @param {string} iso */
export const moment = (iso) => new Date(iso).toLocaleString('en-US', { ...zone, month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' CST';
/** A window as "Nov 20, 17:00–18:00 CST". @param {string} iso its start @param {number} step its length in seconds */
export const windowText = (iso, step) => `${moment(iso).replace(' CST', '')}–${new Date(new Date(iso).getTime() + step * 1000).toLocaleTimeString('en-US', { ...zone, hour: '2-digit', minute: '2-digit' })} CST`;
/** A fixture's point as "21:00". @param {number} minutes */
export const clockOf = (minutes) => `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(Math.round(minutes % 60)).padStart(2, '0')}`;
