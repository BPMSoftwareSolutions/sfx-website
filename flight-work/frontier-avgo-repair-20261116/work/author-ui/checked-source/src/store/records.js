// @ts-check
/**
 * Lead records crossing the storage boundary (Ring 0). Every LeadStore goes through this module:
 *
 *   assertNewLead(lead)    BEFORE writing: the lead contract (contracts/lead.schema.json, generated
 *                          validator). A violation is a server bug: LeadContractError, never a silent save.
 *   readLeads(raw, report) AFTER reading: the declared migrations (src/store/migrations/lead.json, its own
 *                          contract contracts/migrations/lead.schema.json) upgrade records stored under
 *                          earlier contract versions, then the lead contract decides. Records that still
 *                          violate it are excluded and counted in `report` (ids only, never content).
 *
 * The same functions back scripts/data/check-leads.mjs (inspectLead), so the report a person runs and
 * what the site shows can never disagree.
 */
import fs from 'node:fs';
import { validate as validateLead } from '../generated/validators/lead.js';
import { validate as validateMigrations } from '../generated/validators/lead-migrations.js';
import { describeErrors } from '../lib/validate.js';

export const LEAD_CONTRACT = 'https://www.sidefx.io/contracts/lead/v1.json';

/** A record that violates the lead contract was about to be written. */
export class LeadContractError extends Error {
  /** @param {string[]} problems value-free descriptions (paths, rules, property names) */
  constructor(problems) {
    super(`lead violates ${LEAD_CONTRACT}: ${problems.join('; ')}`);
    this.name = 'LeadContractError';
    this.problems = problems;
  }
}

/**
 * @typedef {{id: string, type: string, reason: string, rename?: Record<string, string>, drop?: string[]}} Migration
 */

/** @returns {Migration[]} */
function loadMigrations() {
  const file = new URL('./migrations/lead.json', import.meta.url);
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!validateMigrations(data)) {
    throw new Error(`src/store/migrations/lead.json violates contracts/migrations/lead.schema.json:\n  ${describeErrors(validateMigrations.errors).join('\n  ')}`);
  }
  return data.migrations;
}

/** Declared, contract-checked migrations, in application order. */
export const MIGRATIONS = Object.freeze(loadMigrations());

/**
 * @param {Record<string, unknown>} lead  a lead about to be written (no `id` yet)
 * @throws {LeadContractError}
 */
export function assertNewLead(lead) {
  if (validateLead(lead)) return;
  throw new LeadContractError(describeErrors(validateLead.errors));
}

/**
 * Apply the declared migrations for the record's type.
 * @param {unknown} raw
 * @returns {{record: Record<string, unknown>, applied: string[]}}
 */
export function migrateLead(raw) {
  /** @type {Record<string, unknown>} */
  const record = raw && typeof raw === 'object' && !Array.isArray(raw) ? { ...raw } : {};
  /** @type {string[]} */
  const applied = [];
  for (const m of MIGRATIONS) {
    if (record.type !== m.type) continue;
    let changed = false;
    for (const [from, to] of Object.entries(m.rename ?? {})) {
      if (Object.hasOwn(record, from) && !Object.hasOwn(record, to)) {
        record[to] = record[from];
        delete record[from];
        changed = true;
      }
    }
    for (const field of m.drop ?? []) {
      if (Object.hasOwn(record, field)) {
        delete record[field];
        changed = true;
      }
    }
    if (changed) applied.push(m.id);
  }
  return { record, applied };
}

/**
 * What a stored record becomes: the migrations that apply, and the contract verdict.
 * @param {unknown} raw
 * @returns {{id: string, type: string, applied: string[], lead: import('./keys.js').Lead | null, problems: string[]}}
 */
export function inspectLead(raw) {
  const { record, applied } = migrateLead(raw);
  const id = typeof record.id === 'string' ? record.id : '';
  let problems = id ? [] : ['(root) stored record has no id'];
  if (id && !validateLead(record)) problems = describeErrors(validateLead.errors);
  return {
    id,
    type: typeof record.type === 'string' ? record.type : '',
    applied,
    lead: problems.length === 0 ? /** @type {import('./keys.js').Lead} */ (/** @type {unknown} */ (record)) : null,
    problems,
  };
}

/**
 * @typedef {{unreadable: number, unreadableIds: string[], migrated: number}} ReadReport
 */

/** @returns {ReadReport} */
export function newReadReport() {
  return { unreadable: 0, unreadableIds: [], migrated: 0 };
}

/**
 * Stored records -> contract-valid leads (migrations applied). Violators are excluded and counted.
 * @param {unknown[]} rows
 * @param {ReadReport} [report]
 * @returns {import('./keys.js').Lead[]}
 */
export function readLeads(rows, report) {
  /** @type {import('./keys.js').Lead[]} */
  const leads = [];
  for (const raw of rows) {
    const r = inspectLead(raw);
    if (r.lead) {
      leads.push(r.lead);
      if (report && r.applied.length) report.migrated++;
    } else if (report) {
      report.unreadable++;
      report.unreadableIds.push(r.id || '(no id)');
    }
  }
  return leads;
}
