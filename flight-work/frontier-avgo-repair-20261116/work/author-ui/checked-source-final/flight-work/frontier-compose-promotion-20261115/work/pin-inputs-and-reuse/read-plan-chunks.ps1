# Step 1.1 (pin-inputs-and-reuse): read the retained revision-10 plan text in bounded chunks through
# sql-database-reader on sfx-identity-database, because read-flight-plan / read-flight-recording hang on it.
param([int]$ChunkChars = 8000, [int]$Total = 36770)
$ErrorActionPreference = 'Stop'
$dir = Join-Path $PSScriptRoot 'plan-rev10'
$where = "p.principal_id = '565de6d4-ebcd-408b-9359-04d21dc62183' AND p.agent_id = N'frontier-compose-promotion-20261115' AND p.plan_revision = 10"
function Read-Value([string]$expr, [string]$name) {
  $stmt = "SELECT (SELECT $expr AS v FROM evidence.flight_plan p WHERE $where FOR JSON PATH, WITHOUT_ARRAY_WRAPPER) AS value;"
  $out = [ordered]@{dataSource='sfx-identity-database'; statement=$stmt; resultColumn='value'} | ConvertTo-Json -Compress |
    sfx-api capability observe sql-database-reader --namespace sidefx:capabilities --input - --input-type json --json --timeout 120 --idempotency-key ([guid]::NewGuid().ToString())
  if ($LASTEXITCODE -ne 0) { throw "chunk $name failed: exit $LASTEXITCODE" }
  [IO.File]::WriteAllText((Join-Path $dir "$name.json"), ($out | Out-String).Trim(), [Text.UTF8Encoding]::new($false))
  "$name ok"
}
Read-Value 'p.objective' 'objective'
for ($i = 0; $i * $ChunkChars -lt $Total; $i++) { Read-Value ("SUBSTRING(p.steps_json, {0}, {1})" -f ($i * $ChunkChars + 1), $ChunkChars) ("steps-{0:d2}" -f $i) }
