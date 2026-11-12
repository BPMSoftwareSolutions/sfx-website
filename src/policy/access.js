// @ts-check
/**
 * Admin access policy: which SideFX principals may use which admin surfaces (contracts/policy/access.schema.json),
 * loaded through the contract-validating data loader. The identity database decides who someone is; this
 * list decides what the website lets them do (docs/sfx-api-integration-plan.md, H8).
 */
import { loadData } from '../lib/data.js';

/**
 * @typedef {'content'|'leads'|'workbench'|'views'|'operations'} Role
 * @typedef {{principalId: string, name: string, roles: Role[]}} AccessEntry
 * @typedef {{principals: AccessEntry[]}} AccessPolicy
 */

/** @type {AccessPolicy} */
export const accessPolicy = Object.freeze((({ $schema, ...p }) => ({ principals: Object.freeze(p.principals.map((e) => Object.freeze({ ...e, roles: Object.freeze([...e.roles]) }))) }))(loadData('policy/access.json')));
