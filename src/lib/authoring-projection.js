// @ts-check
/**
 * The request projection grammar (docs/authoring-conformance-plan.md 6.3; Ring 0, pure): one generic mechanism that
 * applies a request form's copy rules to a source {document, candidate} and gives the request, the source members it
 * left out and its diagnostics. Closed and data-only: rules are JSON pointer pairs, a `*` segment in from iterates an
 * array and in to takes the source's indexes in order; no script, no function name, no producer identity. Rules apply in
 * order; a destination is created as an object (an array when the next segment is numeric); a member written into an
 * object an earlier rule created is allowed; a destination that already holds a different value is a conflict. A
 * missing source member is omitted, never invented. Every bound is injected (policy/workbench authoring.projection).
 *
 * Contracted diagnostic codes (contracts/workbench/author/requests v1 diagnostic): source-missing,
 * destination-conflict, wildcard-mismatch, rules-exceeded, expansion-exceeded, unsupported-construct. The measurer's
 * independent projectedRequest (test/helpers/authoring-measure.js) is the reference: identical canonical text.
 *
 * The RQ track fills project(); until then nothing calls it (the grammar's forms are applied by
 * ./authoring.js requestOf, whose texts policy authoring.grammarForms reproduces exactly), and it answers every form
 * with unsupported-construct, never a request.
 */

/**
 * @typedef {{from: string, to: string}} Rule
 *   contracts/workbench/authoring-profile v1 rule.
 * @typedef {'source-missing'|'destination-conflict'|'wildcard-mismatch'|'rules-exceeded'|'expansion-exceeded'|'unsupported-construct'} DiagnosticCode
 * @typedef {{code: DiagnosticCode, rule?: number, at?: string}} ProjectionDiagnostic
 *   contracts/workbench/author/requests v1 diagnostic.
 * @typedef {{rulesMax: number, outputMaxBytes: number}} ProjectionBounds
 *   policy/workbench authoring.projection, injected.
 * @typedef {{document: unknown, candidate: unknown}} ProjectionSource
 * @typedef {{
 *   value?: Record<string, unknown>, text?: string, bytes?: number, omitted: string[], diagnostics: ProjectionDiagnostic[],
 * }} Projection
 *   value and text (canonical-json.v1) and its UTF-8 bytes when the projection produced a request; omitted: the source
 *   members the rules left out (JSON pointers into the source); diagnostics in rule order.
 */

/**
 * Apply a form's rules to a source.
 * @param {ProjectionSource} source @param {Rule[]} rules @param {ProjectionBounds} bounds
 * @returns {Projection}
 */
export function project(source, rules, bounds) {
  void source;
  void rules;
  void bounds;
  return { omitted: [], diagnostics: [{ code: 'unsupported-construct' }] };
}
