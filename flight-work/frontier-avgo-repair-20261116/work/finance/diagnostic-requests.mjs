// Candidate read requests for the successor flight. Exporting this file performs no estate effect.
// The selected-definition view and column names are used by the existing repository build tooling.
export const selectedFinanceAuthorityRequest = {
  dataSource: 'sfx-estate-database',
  resultColumn: 'value',
  statement: "SELECT (SELECT d.object_kind AS objectKind, d.namespace_id AS namespaceId, d.declared_id AS declaredId, d.definition_json AS definitionJson FROM analysis.v_selected_semantic_definition d WHERE d.estate_model_pk = (SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1) AND ((d.namespace_id=N'sidefx:capability:fetch-finance15-module' AND d.object_kind=N'PORT') OR (d.object_kind=N'EXECUTION_AUTHORITY' AND d.declared_id=N'fetch-finance15-module.v1') OR (d.object_kind=N'PROVIDER' AND d.declared_id=N'http-exchange')) ORDER BY d.object_kind,d.namespace_id,d.declared_id FOR JSON PATH) AS value;"
};

export const declaredSourceRequests = [
  { capability: 'read-declared-capability-document', input: { capabilityId: 'fetch-finance15-module', namespaceId: 'sidefx:capabilities' } },
  { capability: 'read-declared-capability-document', input: { capabilityId: 'http-exchange', namespaceId: 'sidefx:capabilities' } },
  { capability: 'sql-database-reader', input: selectedFinanceAuthorityRequest },
  { capability: 'probe-runtime-modules', input: {} }
];

export const causalReproductionRequest = {
  capability: 'fetch-finance15-module',
  input: { ticker: 'AVGO', module: 'financial-data' },
  purpose: 'Capture the exact exchange failure in a small standalone run before mutation; do not automatically repeat it.'
};

export const requiredProof = {
  modules: ['financial-data', 'statistics'],
  observations: ['Actual exchange executed through the admitted selected authority', 'Successful HTTP response retained', 'Parsed module data is nonempty and contains usable financial values', 'Capability outcome is FETCHED', 'No failure testimony for either finance exchange', 'Details/conformance and executable scenario agree on the selected exchange binding'],
  note: 'The currently published result schema alone is insufficient: status is not required and all other properties are unconstrained. These are explicit repair-flight acceptance observations, not fabricated provider success.'
};
