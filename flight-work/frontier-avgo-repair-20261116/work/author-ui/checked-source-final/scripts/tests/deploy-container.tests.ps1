<#
.SYNOPSIS
  Offline tests for scripts/deploy-container.ps1. No Azure access: `az`, `node`, `npm`,
  Invoke-WebRequest and Start-Sleep are replaced by in-memory mocks, so every state the script can meet
  is exercised deterministically, including the ones a single real deploy never visits.

  The mocked /healthz and /healthz/ready bodies are loaded from test/fixtures/*.json, which the generic
  contract suite validates against contracts/health*.schema.json: the mocks can't drift from the app.

  Run with Windows PowerShell 5.1 (the shell the script targets):
    powershell -NoProfile -ExecutionPolicy Bypass -File scripts/tests/deploy-container.tests.ps1
#>
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$script = Join-Path (Split-Path -Parent $PSScriptRoot) 'deploy-container.ps1'
$fixtures = Join-Path (Split-Path -Parent (Split-Path -Parent $PSScriptRoot)) 'test\fixtures'
$global:HEALTHZ_FIXTURE = Get-Content -Raw (Join-Path $fixtures 'healthz.json')
$global:READY_FIXTURE = Get-Content -Raw (Join-Path $fixtures 'healthz-ready.json')

$SUB = '878efc24-f06f-4255-83c0-2d38e71dc51c'
$SITE_ID = "/subscriptions/$SUB/resourceGroups/sidefx_group/providers/Microsoft.Web/sites/sidefx"
$STORAGE_ID = "/subscriptions/$SUB/resourceGroups/sidefx_group/providers/Microsoft.Storage/storageAccounts/sfxweb878efc24"
$ACR_ID = "/subscriptions/$SUB/resourceGroups/BPMSoftwareSolutions/providers/Microsoft.ContainerRegistry/registries/bpmaiengineacr"

# ------------------------------------------------------------------ mock state
function New-State {
  param([switch] $Deployed)
  # Build collections with New-Object, never inside $( ): a subexpression unrolls an empty collection to $null.
  $roles = New-Object System.Collections.ArrayList
  $names = New-Object System.Collections.ArrayList
  if ($Deployed) {
    [void]$roles.AddRange(@('Storage Table Data Contributor', 'AcrPull'))
    [void]$names.AddRange(@('NODE_ENV', 'FORM_SECRET', 'SITE_URL', 'WEBSITES_PORT'))
  } else {
    [void]$names.AddRange(@('DOCKER_REGISTRY_SERVER_URL', 'DOCKER_REGISTRY_SERVER_USERNAME', 'DOCKER_REGISTRY_SERVER_PASSWORD', 'WEBSITES_ENABLE_APP_SERVICE_STORAGE'))
  }
  $tags = New-Object System.Collections.ArrayList
  [void]$tags.Add('20261110-123217')
  $calls = New-Object System.Collections.ArrayList
  [ordered]@{
    storageExists   = [bool]$Deployed
    principalId     = $(if ($Deployed) { 'pid-123' } else { $null })
    roles           = $roles
    settingNames    = $names
    acrTags         = $tags
    liveBuild       = $(if ($Deployed) { '20261110-123217' } else { $null })   # what the running container reports
    deployedTag     = $null
    oldPolls        = 2          # /healthz polls answered by the old container after a deploy
    newComesUp      = $true
    calls           = $calls
    settingsWritten = $null
    patchBody       = $null
    genExit         = 0              # node scripts/contracts/generate.mjs --check
    testExit        = 0              # node --test
    npmExit         = 0              # npm ci
    readyStore      = 'azure-table'  # /healthz/ready "store"
    readyStatus     = 'ok'           # /healthz/ready "status"
    readyReportsStore = $true        # images built before the store field existed don't report it
  }
}

function global:node {
  $a = @($args | ForEach-Object { [string]$_ })
  $S = $global:MockState
  [void]$S.calls.Add('node ' + ($a -join ' '))
  if ($a -contains '--check') {
    $global:LASTEXITCODE = $S.genExit
    if ($S.genExit) { return 'Generated contract files are stale' } else { return 'Generated contract files are up to date.' }
  }
  if ($a -contains '--test') {
    $global:LASTEXITCODE = $S.testExit
    return @('# tests 3', ('# pass ' + (3 - $S.testExit)), ('# fail ' + $S.testExit))
  }
  throw "unmocked node call: $($a -join ' ')"
}

function global:npm {
  $a = @($args | ForEach-Object { [string]$_ })
  [void]$global:MockState.calls.Add('npm ' + ($a -join ' '))
  $global:LASTEXITCODE = $global:MockState.npmExit
  return ''
}

function global:az {
  $a = @($args | ForEach-Object { [string]$_ })
  $cmd = ($a | Where-Object { $_ -notlike '-*' } | Select-Object -First 4) -join ' '
  $S = $global:MockState
  [void]$S.calls.Add($a -join ' ')
  $global:LASTEXITCODE = 0
  function arg([string] $name) { $i = [array]::IndexOf($a, $name); if ($i -ge 0) { $a[$i + 1] } else { $null } }
  function fail([string] $msg) { $global:LASTEXITCODE = 3; return "ERROR: $msg" }

  switch -Wildcard ($cmd) {
    'account show*' { return $SUB }
    'account set*' { return '' }
    'webapp show*' {
      $identity = if ($S.principalId) { @{ principalId = $S.principalId; type = 'SystemAssigned' } } else { $null }
      return (@{ location = 'East US 2'; id = $SITE_ID; defaultHostName = 'sidefx.mock.azurewebsites.net'; identity = $identity } | ConvertTo-Json -Depth 5)
    }
    'acr show*' { return (@{ loginServer = 'bpmaiengineacr.azurecr.io'; id = $ACR_ID } | ConvertTo-Json) }
    'acr repository show*' {
      $tag = (arg '--image').Split(':')[1]
      if ($S.acrTags -contains $tag) { return '{"digest":"sha256:abc"}' } else { return (fail 'manifest unknown') }
    }
    'acr build*' {
      $tag = ((arg '--image').Split(':')[1])
      [void]$S.acrTags.Add($tag)
      if (-not (($a -join ' ') -match "BUILD_ID=$tag")) { throw "acr build did not pass --build-arg BUILD_ID=$tag" }
      return "Run ID: mock was successful"
    }
    'storage account show*' { if ($S.storageExists) { return (@{ id = $STORAGE_ID; primaryEndpoints = @{ table = 'https://sfxweb878efc24.table.core.windows.net/' } } | ConvertTo-Json) } else { return (fail 'ResourceNotFound') } }
    'storage account create*' { $S.storageExists = $true; return (@{ id = $STORAGE_ID; primaryEndpoints = @{ table = 'https://sfxweb878efc24.table.core.windows.net/' } } | ConvertTo-Json) }
    'webapp identity assign*' { $S.principalId = 'pid-new'; return 'pid-new' }
    'role assignment list*' { if ($S.roles -contains (arg '--role')) { return '/roleAssignments/x' } else { return '' } }
    'role assignment create*' { [void]$S.roles.Add((arg '--role')); return '' }
    'webapp config appsettings*' {
      $sub = $a[3]
      if ($sub -eq 'list') { return (ConvertTo-Json -InputObject @($S.settingNames)) }
      if ($sub -eq 'set') {
        $file = (arg '--settings').TrimStart('@')
        $S.settingsWritten = Get-Content -Raw $file | ConvertFrom-Json
        foreach ($entry in $S.settingsWritten) { if ($S.settingNames -notcontains $entry.name) { [void]$S.settingNames.Add($entry.name) } }
        return ''
      }
      if ($sub -eq 'delete') {
        $i = [array]::IndexOf($a, '--setting-names')
        for ($j = $i + 1; $j -lt $a.Count -and $a[$j] -notlike '-*'; $j++) { $S.settingNames.Remove($a[$j]) }
        return ''
      }
    }
    'rest*' {
      $method = arg '--method'
      $body = Get-Content -Raw ((arg '--body').TrimStart('@')) | ConvertFrom-Json
      if ($method -eq 'patch') {
        $S.patchBody = $body
        $S.deployedTag = ($body.properties.linuxFxVersion -split ':')[-1]
        if ($S.acrTags -notcontains $S.deployedTag) { throw "deployed tag $($S.deployedTag) does not exist in ACR" }
      }
      return ''
    }
    'webapp restart*' { return '' }
    'resource show*' { return 'InstrumentationKey=mock' }
  }
  throw "unmocked az call: $($a -join ' ')"
}

function global:Invoke-WebRequest {
  param([string] $Uri, [switch] $UseBasicParsing, [int] $TimeoutSec, [int] $MaximumRedirection)
  $S = $global:MockState
  if ($Uri -like '*/healthz/ready') {
    $ready = $global:READY_FIXTURE | ConvertFrom-Json
    $ready.status = $S.readyStatus
    $ready.store = $S.readyStore
    if ($S.readyStatus -ne 'ok') { $ready.checks.storage = 'error' }
    if (-not $S.readyReportsStore) { $ready.PSObject.Properties.Remove('store') }
    $code = if ($S.readyStatus -eq 'ok') { 200 } else { 503 }
    return [pscustomobject]@{ StatusCode = $code; Content = (ConvertTo-Json -InputObject $ready -Depth 5) }
  }
  if ($S.deployedTag -and $S.oldPolls -le 0 -and $S.newComesUp) { $S.liveBuild = $S.deployedTag }
  if ($S.deployedTag) { $S.oldPolls-- }
  $health = $global:HEALTHZ_FIXTURE | ConvertFrom-Json
  if ($S.liveBuild) { $health.build = $S.liveBuild } else { $health.PSObject.Properties.Remove('build') }
  return [pscustomobject]@{ StatusCode = 200; Content = (ConvertTo-Json -InputObject $health -Depth 5) }
}

function global:Start-Sleep { param([int] $Seconds) [System.Threading.Thread]::Sleep(20) }

# ------------------------------------------------------------------ runner
$script:failures = 0
$script:passes = 0
function Check([bool] $condition, [string] $message) {
  if ($condition) { $script:passes++ } else { $script:failures++; Write-Host "      FAIL: $message" -ForegroundColor Red }
}
function Calls([string] $pattern) { ,@($global:MockState.calls | Where-Object { $_ -like $pattern }) }
function AzCalls { ,@($global:MockState.calls | Where-Object { $_ -notlike 'node *' -and $_ -notlike 'npm *' }) }
$MUTATIONS = @('storage account create*', 'webapp identity assign*', 'role assignment create*', 'acr build*', 'webapp config appsettings set*', 'webapp config appsettings delete*', 'rest --method put*', 'rest --method patch*', 'webapp restart*')

function Run([string] $name, [hashtable] $params, [scriptblock] $state, [scriptblock] $assert) {
  Write-Host "  $name"
  $global:MockState = & $state
  $err = $null
  try { & $script @params *>&1 | Out-Null } catch { $err = $_ }
  & $assert $err
}

Write-Host "deploy-container.ps1 offline tests (PowerShell $($PSVersionTable.PSVersion))"

Run 'first deploy: creates storage, identity, roles; generates FORM_SECRET; removes registry creds; verifies new build' @{} { New-State } {
  param($err)
  Check ($null -eq $err) "no error (got: $err) $(if ($err) { $err.ScriptStackTrace })"
  Check ((Calls 'storage account create*').Count -eq 1) 'storage created once'
  Check ((Calls 'webapp identity assign*').Count -eq 1) 'identity enabled'
  Check ((Calls 'role assignment create*').Count -eq 2) 'two role assignments'
  Check ((Calls 'acr build*').Count -eq 1) 'image built'
  Check (@($MockState.settingsWritten | Where-Object { $_ -and $_.name -eq 'FORM_SECRET' }).Count -eq 1) 'FORM_SECRET generated'
  Check ($MockState.settingNames -notcontains 'DOCKER_REGISTRY_SERVER_PASSWORD') 'registry password removed'
  Check ($MockState.patchBody.properties.acrUseManagedIdentityCreds -eq $true) 'pulls via managed identity'
  Check ($MockState.liveBuild -eq $MockState.deployedTag) 'smoke test waited for the new build'
  Check ((Calls 'node scripts/contracts/generate.mjs --check').Count -eq 1) 'release gate checked generated contracts'
  Check ((Calls 'node --test').Count -eq 1) 'release gate ran the test suite'
  # The script looks at the real checkout, and a clean CI runner has no node_modules: expect what this checkout implies.
  $depsInstalled = Test-Path (Join-Path (Split-Path -Parent (Split-Path -Parent $PSScriptRoot)) 'node_modules/ajv/package.json')
  Check ((Calls 'npm ci*').Count -eq $(if ($depsInstalled) { 0 } else { 1 })) "npm ci runs exactly when dev dependencies are missing (installed here: $depsInstalled)"
}

Run 're-deploy (the state that crashed): nothing stale, everything exists' @{} { New-State -Deployed } {
  param($err)
  Check ($null -eq $err) "no error (got: $err) $(if ($err) { $err.ScriptStackTrace })"
  Check ((Calls 'storage account create*').Count -eq 0) 'storage not re-created'
  Check ((Calls 'webapp identity assign*').Count -eq 0) 'identity not re-assigned'
  Check ((Calls 'role assignment create*').Count -eq 0) 'roles not re-created'
  Check ((Calls 'webapp config appsettings delete*').Count -eq 0) 'nothing to delete'
  Check (@($MockState.settingsWritten | Where-Object { $_ -and $_.name -eq 'FORM_SECRET' }).Count -eq 0) 'existing FORM_SECRET preserved'
  Check ($MockState.liveBuild -eq $MockState.deployedTag) 'new build verified'
}

Run '-SkipInfra release: no infrastructure calls' @{ SkipInfra = $true } { New-State -Deployed } {
  param($err)
  Check ($null -eq $err) "no error (got: $err) $(if ($err) { $err.ScriptStackTrace })"
  Check ((Calls 'storage account*').Count -eq 0) 'no storage calls'
  Check ((Calls 'role assignment*').Count -eq 0) 'no role calls'
  Check ((Calls 'acr build*').Count -eq 1) 'image built'
  Check ($MockState.liveBuild -eq $MockState.deployedTag) 'new build verified'
}

Run '-WhatIf: zero mutations' @{ WhatIf = $true } { New-State } {
  param($err)
  Check ($null -eq $err) "no error (got: $err) $(if ($err) { $err.ScriptStackTrace })"
  foreach ($m in $MUTATIONS) { Check ((Calls $m).Count -eq 0) "no '$m' under -WhatIf" }
}

Run '-SkipBuild without -ImageTag: refuses before changing anything' @{ SkipBuild = $true } { New-State -Deployed } {
  param($err)
  Check ($null -ne $err -and "$err" -match 'needs -ImageTag') "throws a clear error (got: $err)"
  foreach ($m in $MUTATIONS) { Check ((Calls $m).Count -eq 0) "no '$m'" }
}

Run '-SkipBuild with a tag missing from ACR: refuses before changing anything' @{ SkipBuild = $true; ImageTag = '20990101-000000' } { New-State -Deployed } {
  param($err)
  Check ($null -ne $err -and "$err" -match 'not found') "throws a clear error (got: $err)"
  foreach ($m in $MUTATIONS) { Check ((Calls $m).Count -eq 0) "no '$m'" }
}

Run '-SkipBuild with an existing tag (rollback to an older image): deploys it without building' @{ SkipInfra = $true; SkipBuild = $true; ImageTag = '20261110-123217'; NoBuildCheck = $true; HealthTimeoutSeconds = 1 } { $s = New-State -Deployed; $s.liveBuild = $null; $s.readyReportsStore = $false; $s } {
  param($err)
  Check ($null -eq $err) "no error (got: $err) $(if ($err) { $err.ScriptStackTrace })"
  Check ((Calls 'acr build*').Count -eq 0) 'no build'
  Check ($MockState.deployedTag -eq '20261110-123217') 'points at the requested tag'
}

Run 'new container never comes up: fails instead of reporting success' @{ SkipInfra = $true; HealthTimeoutSeconds = 1 } { $s = New-State -Deployed; $s.newComesUp = $false; $s } {
  param($err)
  Check ($null -ne $err -and "$err" -match 'did not come up') "fails loudly (got: $err)"
}

Run 'release gate: failing tests stop everything before Azure is touched' @{} { $s = New-State -Deployed; $s.testExit = 1; $s } {
  param($err)
  Check ($null -ne $err -and "$err" -match 'Tests failed') "throws a clear error (got: $err)"
  Check ((AzCalls).Count -eq 0) 'no az calls at all'
}

Run 'release gate: stale generated contracts stop everything before tests or Azure' @{} { $s = New-State -Deployed; $s.genExit = 1; $s } {
  param($err)
  Check ($null -ne $err -and "$err" -match 'stale') "throws a clear error (got: $err)"
  Check ((Calls 'node --test').Count -eq 0) 'tests not run'
  Check ((AzCalls).Count -eq 0) 'no az calls at all'
}

Run '-SkipTests: no gate, deploy proceeds' @{ SkipInfra = $true; SkipTests = $true } { New-State -Deployed } {
  param($err)
  Check ($null -eq $err) "no error (got: $err) $(if ($err) { $err.ScriptStackTrace })"
  Check ((Calls 'node *').Count -eq 0) 'node not invoked'
  Check ($MockState.liveBuild -eq $MockState.deployedTag) 'new build verified'
}

Run 'readiness reports the file store: deploy fails (leads would be lost)' @{ SkipInfra = $true } { $s = New-State -Deployed; $s.readyStore = 'file'; $s } {
  param($err)
  Check ($null -ne $err -and "$err" -match 'not Azure Table') "fails loudly (got: $err)"
}

Run 'readiness degraded on Azure Table (RBAC still propagating): succeeds with a warning' @{ SkipInfra = $true; HealthTimeoutSeconds = 1 } { $s = New-State -Deployed; $s.readyStatus = 'degraded'; $s } {
  param($err)
  Check ($null -eq $err) "no error (got: $err) $(if ($err) { $err.ScriptStackTrace })"
}

Run 'new image that does not report its store: fails without -NoBuildCheck' @{ SkipInfra = $true; HealthTimeoutSeconds = 1 } { $s = New-State -Deployed; $s.readyReportsStore = $false; $s } {
  param($err)
  Check ($null -ne $err -and "$err" -match 'did not report a store') "fails loudly (got: $err)"
}

Write-Host ''
if ($script:failures -gt 0) { Write-Host "$script:failures failed, $script:passes passed" -ForegroundColor Red; exit 1 }
Write-Host "all $script:passes checks passed" -ForegroundColor Green
