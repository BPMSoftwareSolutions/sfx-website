// Candidate read-only requests for root's recorded successor; not executed by this file.
export const requests = [
  {name:'ov3-declaration',capabilityId:'read-declared-capability-document',inputContract:'read-capability-meaning-request.v1',input:{capabilityId:'request-capability-from-objective-v3',namespaceId:'sidefx:capabilities'}},
  {name:'objective-outcome-declaration',capabilityId:'read-declared-capability-document',inputContract:'read-capability-meaning-request.v1',input:{capabilityId:'declare-objective-outcome',namespaceId:'sidefx:capabilities'}},
  {name:'objective-loop-source',capabilityId:'sql-database-reader',inputContract:'sql-database-reader-request.v1',input:{dataSource:'sfx-estate-database',resultColumn:'value',statement:"SELECT (SELECT s.name + N'.' + o.name AS name, o.type_desc AS type, m.definition FROM sys.sql_modules m JOIN sys.objects o ON o.object_id=m.object_id JOIN sys.schemas s ON s.schema_id=o.schema_id WHERE m.definition LIKE N'%SEGMENT_BUDGET_RETAINED_CONTINUATION%' OR m.definition LIKE N'%declare-objective-outcome%' ORDER BY s.name,o.name FOR JSON PATH, INCLUDE_NULL_VALUES) AS value;"}},
];
