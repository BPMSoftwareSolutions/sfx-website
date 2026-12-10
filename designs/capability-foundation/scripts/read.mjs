// node designs/capability-foundation/scripts/read.mjs [--check]
// Read installed declarations in memory. Keep only version identities and digests.
import fs from 'node:fs';
import { read } from '../../capability-maintenance/scripts/estate.mjs';
const root = new URL('../', import.meta.url);
const ids = JSON.parse(fs.readFileSync(new URL('data/candidates.json', root))).candidates.map((x) => x.id);
if (!ids.length || ids.some((id) => !/^[a-z][a-z-]+$/.test(id))) throw Error('Missing candidates');
const list = ids.map((id) => "N'" + id + "'").join(',');
const [[model], versions, defs] = await read(`SET NOCOUNT ON;
DECLARE @m bigint=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1);
SELECT @m AS model;
SELECT c.capability_id id,v.capability_version_pk version,CONVERT(varchar(64),v.definition_digest,2) digest,v.intent,v.outcome
FROM model.estate_capability e JOIN model.capability_version v ON e.capability_version_pk=v.capability_version_pk JOIN model.capability c ON c.capability_pk=v.capability_pk WHERE e.estate_model_pk=@m AND c.capability_id IN (${list}) ORDER BY id,version;
SELECT declared_id id,object_kind kind,CONVERT(varchar(64),definition_digest,2) digest,definition_json body FROM analysis.v_selected_semantic_definition WHERE estate_model_pk=@m AND (declared_id IN (${list}) OR declared_id IN (SELECT capability_id+'.v1' FROM model.capability WHERE capability_id IN (${list}))) AND object_kind IN ('CAPABILITY','SCENARIO','EXECUTION_AUTHORITY','CAPABILITY_DOCUMENT') ORDER BY id,kind;`);
const sha = (x) => 'sha256:' + x.toLowerCase();
const candidates = ids.map((id) => {
  const rows = versions.filter((v) => v.id === id),
    parts = defs.filter((d) => [id, id + '.v1'].includes(d.id));
  if (!rows.length || !parts.length) throw Error('Missing ' + id);
  console.log(id, rows.length, parts.map((d) => d.kind).join(','), rows.at(-1).intent, rows.at(-1).outcome);
  for (const d of parts) {
    const body = JSON.parse(d.body);
    if (d.kind === 'CAPABILITY') console.log(body.semantics.authority?.userStory?.intent?.slice(0, 180));
    if (process.argv.includes(id)) console.log(JSON.stringify(body).slice(0, 3500));
  }
  return {
    id,
    versions: rows.map((v) => ({ version: Number(v.version), digest: sha(v.digest) })),
    parts: parts.map((d) => ({ kind: d.kind, digest: sha(d.digest) })),
  };
});
const file = new URL('data/candidates.json', root),
  result = { model: Number(model.model), candidates };
if (process.argv.includes('--check')) {
  const { at, ...kept } = JSON.parse(fs.readFileSync(file));
  if (JSON.stringify(kept) !== JSON.stringify(result)) throw Error('Candidate declarations changed');
} else {
  const { at, ...kept } = JSON.parse(fs.readFileSync(file));
  if (JSON.stringify(kept) !== JSON.stringify(result))
    fs.writeFileSync(file, JSON.stringify({ at: new Date().toISOString(), ...result }, null, 2) + '\n');
}
