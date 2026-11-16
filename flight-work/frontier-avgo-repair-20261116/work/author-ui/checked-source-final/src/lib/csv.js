// @ts-check
/**
 * RFC 4180 CSV writer with spreadsheet formula-injection protection.
 */

/** Cells starting with these characters are interpreted as formulas by Excel/Sheets. */
const FORMULA_START = /^[=+\-@\t\r]/;

/** @param {unknown} value */
export function csvCell(value) {
  let s = value == null ? '' : String(value);
  if (FORMULA_START.test(s)) s = `'${s}`;
  if (/[",\r\n]/.test(s) || s !== s.trim()) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

/**
 * @param {Record<string, unknown>[]} rows
 * @param {{key: string, header: string}[]} columns
 * @returns {string} CSV text with a UTF-8 BOM (so Excel detects the encoding) and CRLF line endings
 */
export function toCsv(rows, columns) {
  const lines = [columns.map((c) => csvCell(c.header)).join(',')];
  for (const row of rows) lines.push(columns.map((c) => csvCell(row[c.key])).join(','));
  return '﻿' + lines.join('\r\n') + '\r\n';
}
