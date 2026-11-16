// @ts-check
/**
 * RFC 4180 reader for the admin CSV export, producing the shape contracts/observed/csv-export.schema.json
 * describes: rows keyed by column KEY (header titles mapped back through the same csvColumns the server uses).
 */
import { csvColumns } from '../../src/server/admin.js';
import { forms, formIds } from '../../src/content/forms.js';
import { loadContent } from '../../src/content/load.js';

const adminCopy = loadContent('messages.json').admin;

/** @param {string} text */
export function parseCsvExport(text) {
  const bom = text.startsWith('﻿');
  const body = bom ? text.slice(1) : text;
  /** @type {string[][]} */
  const records = [];
  /** @type {Set<string>} */
  const endings = new Set();
  /** @type {string[]} */
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (quoted) {
      if (c === '"' && body[i + 1] === '"') (cell += '"'), i++;
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') row.push(cell), (cell = '');
    else if (c === '\n' || (c === '\r' && body[i + 1] === '\n')) {
      endings.add(c === '\r' ? '\r\n' : '\n');
      if (c === '\r') i++;
      row.push(cell);
      records.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  if (cell || row.length) records.push([...row, cell]);
  const keyOf = new Map(csvColumns(formIds, forms, adminCopy.csvColumns).map((c) => [c.header, c.key]));
  const [header = [], ...rows] = records;
  return {
    bom,
    lineEnding: [...endings].join(' and '),
    header,
    rows: rows.map((r) => Object.fromEntries(header.map((h, i) => [keyOf.get(h) ?? h, r[i]]))),
  };
}
