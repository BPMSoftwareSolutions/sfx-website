<#
.SYNOPSIS
  Build the SideFX website container in ACR and deploy it to the existing App Service (www.sidefx.io).

.DESCRIPTION
  Idempotent. Safe to re-run for every release. Steps:
    0. Release gate: dev dependencies, generated contract files up to date, full test suite.
       Nothing in Azure is touched unless this passes (-SkipTests bypasses it).
    1. Preflight: Azure CLI login, subscription, web app exists.
    2. Storage: storage account (shared keys disabled) + 'leads' table + 'content' blob container (CMS).
    3. Managed identity on the web app + role assignments (Storage Table Data Contributor and
       Storage Blob Data Contributor on the storage account, AcrPull on the registry).
    4. Build the image in ACR (az acr build - no local Docker needed).
    5. App settings (FORM_SECRET is generated once and then preserved).
    6. Site config: container image, managed-identity ACR pull, /healthz health check.
    7. Restart; wait until /healthz reports the new build; require /healthz/ready to report
       Azure Table storage for leads and Azure Blob storage for CMS content (neither may land on the
       container's ephemeral disk).

  Only the production slot is touched; deployment slots (e.g. 'staging') are left alone.
  Use -WhatIf to print what would change without changing anything.

.EXAMPLE
  ./scripts/deploy-container.ps1 -WhatIf
  ./scripts/deploy-container.ps1
  ./scripts/deploy-container.ps1 -AdminPassword (Read-Host -AsSecureString 'Admin password')
  ./scripts/deploy-container.ps1 -SkipInfra          # code-only release: build + deploy
#>
[CmdletBinding(SupportsShouldProcess = $true)]
param(
  [string] $SubscriptionId = '878efc24-f06f-4255-83c0-2d38e71dc51c',
  [string] $ResourceGroup = 'sidefx_group',
  [string] $WebApp = 'sidefx',
  [string] $Registry = 'bpmaiengineacr',
  [string] $ImageRepository = 'sidefx/website',
  [string] $StorageAccount = 'sfxweb878efc24',
  [string] $TableName = 'leads',
  [string] $ContentContainer = 'content',
  [string] $SiteUrl = 'https://www.sidefx.io',
  [string] $CanonicalHost = '',
  [string] $AppInsightsName = '',
  [securestring] $AdminPassword,
  [switch] $SkipInfra,
  [switch] $SkipBuild,
  [string] $ImageTag = '',
  [int] $HealthTimeoutSeconds = 300,
  # For images built before /healthz reported its build: accept any healthy response.
  [switch] $NoBuildCheck,
  # Skip the release gate (contracts + tests). For emergencies and the offline script tests only.
  [switch] $SkipTests
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot

function Invoke-Az {
  # Run az, fail loudly on non-zero exit, return stdout text.
  param([Parameter(Mandatory)] [string[]] $Arguments, [switch] $AllowFailure)
  # PowerShell 5.1 turns native stderr into terminating errors under 'Stop'; rely on the exit code instead.
  $previous = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  try { $out = & az @Arguments 2>&1; $code = $LASTEXITCODE }
  finally { $ErrorActionPreference = $previous }
  if ($code -ne 0 -and -not $AllowFailure) {
    throw "az $($Arguments -join ' ') failed (exit $code):`n$($out | Out-String)"
  }
  if ($code -ne 0) { return $null }
  return (($out | Where-Object { $_ -isnot [System.Management.Automation.ErrorRecord] }) -join "`n")
}

function Write-Step([string] $text) { Write-Host "`n==> $text" -ForegroundColor Cyan }

function Invoke-Native {
  # Run a native command and return @{ code; out } (PowerShell 5.1 would turn stderr into errors).
  param([Parameter(Mandatory)] [string] $Command, [string[]] $Arguments = @())
  $previous = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  try { $out = & $Command @Arguments 2>&1; $code = $LASTEXITCODE }
  finally { $ErrorActionPreference = $previous }
  return @{ code = $code; out = @($out | Where-Object { $null -ne $_ } | ForEach-Object { "$_" }) }
}

function Get-JsonEndpoint([string] $Uri) {
  # GET a JSON endpoint. Returns @{ status; body } for any HTTP status (5.1 throws on 4xx/5xx), $null if unreachable.
  $content = ''
  if ($PSVersionTable.PSVersion.Major -ge 7) {
    # PowerShell 7 (CI on Linux): read any status directly; its error responses have no GetResponseStream().
    try { $r = Invoke-WebRequest -Uri $Uri -TimeoutSec 15 -MaximumRedirection 0 -SkipHttpErrorCheck } catch { return $null }
    $body = $null
    try { $body = [string]$r.Content | ConvertFrom-Json } catch { $body = $null }
    return @{ status = [int]$r.StatusCode; body = $body }
  }
  try {
    $r = Invoke-WebRequest -Uri $Uri -UseBasicParsing -TimeoutSec 15 -MaximumRedirection 0
    $status = [int]$r.StatusCode
    $content = [string]$r.Content
  } catch {
    $resp = $null
    if ($_.Exception.PSObject.Properties.Name -contains 'Response') { $resp = $_.Exception.Response }
    if (-not $resp) { return $null }
    $status = [int]$resp.StatusCode
    $reader = New-Object System.IO.StreamReader($resp.GetResponseStream())
    try { $content = $reader.ReadToEnd() } finally { $reader.Dispose() }
  }
  $body = $null
  try { $body = $content | ConvertFrom-Json } catch { $body = $null }
  return @{ status = $status; body = $body }
}

function Write-JsonTemp([object] $value) {
  $path = Join-Path ([System.IO.Path]::GetTempPath()) ("sfx-" + [guid]::NewGuid().ToString('N') + '.json')
  $json = ConvertTo-Json -InputObject $value -Depth 10
  [System.IO.File]::WriteAllText($path, $json, (New-Object System.Text.UTF8Encoding($false)))
  return $path
}

function Add-RoleAssignmentIfMissing {
  [CmdletBinding(SupportsShouldProcess = $true)]
  param([string] $principalId, [string] $role, [string] $scope)
  # Note: no parentheses in --query values. az is a .cmd on Windows and cmd.exe mis-parses them.
  $existing = Invoke-Az @('role', 'assignment', 'list', '--assignee', $principalId, '--role', $role, '--scope', $scope, '--query', '[].id', '-o', 'tsv')
  if ($existing -and $existing.Trim()) { Write-Host "    $role already assigned"; return }
  if ($PSCmdlet.ShouldProcess($scope, "Assign '$role' to $principalId")) {
    Invoke-Az @('role', 'assignment', 'create', '--assignee-object-id', $principalId, '--assignee-principal-type', 'ServicePrincipal', '--role', $role, '--scope', $scope, '-o', 'none') | Out-Null
    Write-Host "    $role assigned"
  }
}

# ---------------------------------------------------------------- 0. release gate
# Contracts (JSON Schema) and tests must pass before anything in Azure changes.
if (-not $SkipTests) {
  Write-Step 'Release gate: contracts + tests'
  if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw 'Node.js is required for the release gate. Install Node 24.' }
  Push-Location $repoRoot
  try {
    if (-not (Test-Path (Join-Path $repoRoot 'node_modules/ajv/package.json'))) {
      Write-Host '    installing dev dependencies (npm ci)'
      $npmOk = $false
      if (Get-Command npm -ErrorAction SilentlyContinue) {
        $npm = Invoke-Native 'npm' @('ci', '--no-audit', '--no-fund')
        $npmOk = ($npm.code -eq 0)
      }
      if (-not $npmOk) {
        throw 'Dev dependencies are missing and npm ci failed or npm is unavailable. Install Node 24, which ships a working npm (nvm install 24; nvm use 24), then run npm ci. Nothing was deployed.'
      }
    }
    $gen = Invoke-Native 'node' @('scripts/contracts/generate.mjs', '--check')
    if ($gen.code -ne 0) {
      $gen.out | Select-Object -Last 20 | ForEach-Object { Write-Host "    $_" }
      throw 'Generated contract files are stale. Run: node scripts/contracts/generate.mjs (then commit). Nothing was deployed.'
    }
    Write-Host '    contracts: generated files up to date'
    $tests = Invoke-Native 'node' @('--test')
    if ($tests.code -ne 0) {
      $tests.out | Select-Object -Last 40 | ForEach-Object { Write-Host "    $_" }
      throw 'Tests failed. Nothing was deployed.'
    }
    $passLine = @($tests.out | Where-Object { $_ -match '^# pass ' }) | Select-Object -Last 1
    Write-Host "    tests: passed $(if ($passLine) { "($($passLine -replace '^# ', ''))" })"
  } finally { Pop-Location }
}

# ---------------------------------------------------------------- 1. preflight
Write-Step 'Preflight'
$account = Invoke-Az @('account', 'show', '--query', 'id', '-o', 'tsv') -AllowFailure
if (-not $account) { throw 'Not logged in. Run: az login' }
if ($account.Trim() -ne $SubscriptionId) {
  Write-Host "    switching subscription to $SubscriptionId"
  Invoke-Az @('account', 'set', '--subscription', $SubscriptionId) | Out-Null
}
$siteJson = Invoke-Az @('webapp', 'show', '-g', $ResourceGroup, '-n', $WebApp, '-o', 'json') -AllowFailure
if (-not $siteJson) { throw "Web app '$WebApp' not found in resource group '$ResourceGroup'." }
$site = $siteJson | ConvertFrom-Json
$location = $site.location
$siteId = $site.id
Write-Host "    web app: $WebApp ($($site.defaultHostName)) in $location"
$acrJson = Invoke-Az @('acr', 'show', '-n', $Registry, '-o', 'json')
$acr = $acrJson | ConvertFrom-Json
$loginServer = $acr.loginServer
Write-Host "    registry: $loginServer"

if ($SkipBuild -and -not $ImageTag) {
  throw '-SkipBuild needs -ImageTag <existing tag> (list them: az acr repository show-tags -n ' + $Registry + ' --repository ' + $ImageRepository + ')'
}
if (-not $ImageTag) { $ImageTag = (Get-Date).ToUniversalTime().ToString('yyyyMMdd-HHmmss') }
$image = "$loginServer/${ImageRepository}:$ImageTag"
if ($SkipBuild) {
  # Never point production at an image that doesn't exist: App Service would fail to pull and the site goes down.
  $found = Invoke-Az @('acr', 'repository', 'show', '--name', $Registry, '--image', "${ImageRepository}:$ImageTag", '-o', 'json') -AllowFailure
  if (-not $found) { throw "Image ${ImageRepository}:$ImageTag not found in $Registry. Nothing was changed." }
  Write-Host "    image: $image (exists)"
}

# --------------------------------------------------------- 2-3. infrastructure
$tableEndpoint = ''
$blobEndpoint = ''
if (-not $SkipInfra) {
  Write-Step "Lead storage ($StorageAccount / $TableName)"
  $storageJson = Invoke-Az @('storage', 'account', 'show', '-g', $ResourceGroup, '-n', $StorageAccount, '-o', 'json') -AllowFailure
  if (-not $storageJson) {
    if ($PSCmdlet.ShouldProcess($StorageAccount, 'Create storage account (Standard_LRS, shared keys disabled)')) {
      $storageJson = Invoke-Az @('storage', 'account', 'create', '-g', $ResourceGroup, '-n', $StorageAccount, '-l', $location,
        '--sku', 'Standard_LRS', '--kind', 'StorageV2', '--min-tls-version', 'TLS1_2', '--https-only', 'true',
        '--allow-blob-public-access', 'false', '--allow-shared-key-access', 'false', '-o', 'json')
      Write-Host '    created'
    }
  } else { Write-Host '    storage account exists' }

  if ($storageJson) {
    $storage = $storageJson | ConvertFrom-Json
    $tableEndpoint = $storage.primaryEndpoints.table.TrimEnd('/')
    $tableUrl = "https://management.azure.com$($storage.id)/tableServices/default/tables/${TableName}?api-version=2023-05-01"
    if ($PSCmdlet.ShouldProcess($TableName, 'Create table (no-op if it exists)')) {
      $body = Write-JsonTemp @{ properties = @{} }
      try { Invoke-Az @('rest', '--method', 'put', '--url', $tableUrl, '--body', "@$body", '-o', 'none') | Out-Null }
      finally { Remove-Item $body -ErrorAction SilentlyContinue }
      Write-Host "    table '$TableName' ready"
    }
    $blobEndpoint = $storage.primaryEndpoints.blob.TrimEnd('/')
    $containerUrl = "https://management.azure.com$($storage.id)/blobServices/default/containers/${ContentContainer}?api-version=2023-05-01"
    if ($PSCmdlet.ShouldProcess($ContentContainer, 'Create private blob container for CMS content (no-op if it exists)')) {
      $body = Write-JsonTemp @{ properties = @{ publicAccess = 'None' } }
      try { Invoke-Az @('rest', '--method', 'put', '--url', $containerUrl, '--body', "@$body", '-o', 'none') | Out-Null }
      finally { Remove-Item $body -ErrorAction SilentlyContinue }
      Write-Host "    container '$ContentContainer' ready"
    }
  } else {
    $tableEndpoint = "https://$StorageAccount.table.core.windows.net"
    $blobEndpoint = "https://$StorageAccount.blob.core.windows.net"
  }

  Write-Step 'Managed identity + role assignments'
  $principalId = $null
  if (-not $site.identity -or -not $site.identity.principalId) {
    if ($PSCmdlet.ShouldProcess($WebApp, 'Enable system-assigned managed identity')) {
      $principalId = Invoke-Az @('webapp', 'identity', 'assign', '-g', $ResourceGroup, '-n', $WebApp, '--query', 'principalId', '-o', 'tsv')
      $principalId = $principalId.Trim()
      Write-Host "    identity enabled ($principalId)"
    }
  } else {
    $principalId = $site.identity.principalId
    Write-Host "    identity exists ($principalId)"
  }
  if ($principalId) {
    if ($storageJson) {
      $storageId = ($storageJson | ConvertFrom-Json).id
      Add-RoleAssignmentIfMissing $principalId 'Storage Table Data Contributor' $storageId
      Add-RoleAssignmentIfMissing $principalId 'Storage Blob Data Contributor' $storageId
    }
    Add-RoleAssignmentIfMissing $principalId 'AcrPull' $acr.id
  }
} else {
  $tableEndpoint = "https://$StorageAccount.table.core.windows.net"
  $blobEndpoint = "https://$StorageAccount.blob.core.windows.net"
}

# ---------------------------------------------------------------- 4. build
if (-not $SkipBuild) {
  Write-Step "Build $image in ACR"
  if ($PSCmdlet.ShouldProcess($image, 'az acr build')) {
    Push-Location $repoRoot
    try {
      & az acr build --registry $Registry --image "${ImageRepository}:$ImageTag" --image "${ImageRepository}:latest" --platform linux/amd64 --build-arg "BUILD_ID=$ImageTag" .
      if ($LASTEXITCODE -ne 0) { throw "az acr build failed (exit $LASTEXITCODE)" }
    } finally { Pop-Location }
  }
}

# ---------------------------------------------------------------- 5. settings
Write-Step 'App settings'
$currentNames = @((Invoke-Az @('webapp', 'config', 'appsettings', 'list', '-g', $ResourceGroup, '-n', $WebApp, '--query', '[].name', '-o', 'json')) | ConvertFrom-Json | ForEach-Object { $_ })
$settings = [ordered]@{
  NODE_ENV                            = 'production'
  WEBSITES_PORT                       = '8080'
  WEBSITES_ENABLE_APP_SERVICE_STORAGE = 'false'
  DOCKER_REGISTRY_SERVER_URL          = "https://$loginServer"
  SITE_URL                            = $SiteUrl
  AZURE_STORAGE_TABLE_ENDPOINT        = $tableEndpoint
  LEADS_TABLE_NAME                    = $TableName
  AZURE_STORAGE_BLOB_ENDPOINT         = $blobEndpoint
  CONTENT_CONTAINER                   = $ContentContainer
  TRUST_PROXY_HOPS                    = '1'
  LOG_LEVEL                           = 'info'
}
if ($CanonicalHost) { $settings['CANONICAL_HOST'] = $CanonicalHost }
if ($currentNames -notcontains 'FORM_SECRET') {
  $bytes = New-Object byte[] 32
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  $settings['FORM_SECRET'] = ([System.BitConverter]::ToString($bytes) -replace '-', '').ToLowerInvariant()
  Write-Host '    generating FORM_SECRET (first deploy)'
}
if ($AdminPassword) {
  $plain = [System.Runtime.InteropServices.Marshal]::PtrToStringBSTR([System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($AdminPassword))
  $settings['ADMIN_USER'] = 'admin'
  $settings['ADMIN_PASSWORD'] = $plain
}
if ($AppInsightsName) {
  $conn = Invoke-Az @('resource', 'show', '-g', $ResourceGroup, '-n', $AppInsightsName, '--resource-type', 'Microsoft.Insights/components', '--query', 'properties.ConnectionString', '-o', 'tsv')
  $settings['APPLICATIONINSIGHTS_CONNECTION_STRING'] = $conn.Trim()
  $settings['ApplicationInsightsAgent_EXTENSION_VERSION'] = '~3'
}
# @(...) keeps this an array when nothing matches (re-deploys); a bare $null has no .Count under strict mode.
$stale = @(@('DOCKER_REGISTRY_SERVER_USERNAME', 'DOCKER_REGISTRY_SERVER_PASSWORD') | Where-Object { $currentNames -contains $_ })

foreach ($k in $settings.Keys) {
  $shown = if ($k -in @('FORM_SECRET', 'ADMIN_PASSWORD', 'APPLICATIONINSIGHTS_CONNECTION_STRING')) { '********' } else { $settings[$k] }
  Write-Host ("    {0} = {1}" -f $k, $shown)
}
if ($PSCmdlet.ShouldProcess($WebApp, "Set $($settings.Count) app settings")) {
  $list = @($settings.Keys | ForEach-Object { @{ name = $_; value = [string]$settings[$_]; slotSetting = $false } })
  $file = Write-JsonTemp $list
  try { Invoke-Az @('webapp', 'config', 'appsettings', 'set', '-g', $ResourceGroup, '-n', $WebApp, '--settings', "@$file", '-o', 'none') | Out-Null }
  finally { Remove-Item $file -ErrorAction SilentlyContinue }
}
if ($stale.Count -gt 0 -and $PSCmdlet.ShouldProcess($WebApp, "Remove registry credentials ($($stale -join ', ')); pulls use managed identity")) {
  Invoke-Az (@('webapp', 'config', 'appsettings', 'delete', '-g', $ResourceGroup, '-n', $WebApp, '--setting-names') + $stale + @('-o', 'none')) | Out-Null
}

# ---------------------------------------------------------------- 6. site config
Write-Step "Site config -> $image"
$config = @{
  properties = @{
    linuxFxVersion             = "DOCKER|$image"
    acrUseManagedIdentityCreds = $true
    healthCheckPath            = '/healthz'
    alwaysOn                   = $true
    http20Enabled              = $true
    ftpsState                  = 'Disabled'
    minTlsVersion              = '1.2'
  }
}
if ($PSCmdlet.ShouldProcess($WebApp, "Point production slot at $image")) {
  $file = Write-JsonTemp $config
  try { Invoke-Az @('rest', '--method', 'patch', '--url', "https://management.azure.com$siteId/config/web?api-version=2023-12-01", '--body', "@$file", '-o', 'none') | Out-Null }
  finally { Remove-Item $file -ErrorAction SilentlyContinue }
}

# ---------------------------------------------------------------- 7. restart + smoke test
if ($PSCmdlet.ShouldProcess($WebApp, 'Restart and smoke-test')) {
  Write-Step 'Restart + smoke test'
  Invoke-Az @('webapp', 'restart', '-g', $ResourceGroup, '-n', $WebApp) | Out-Null
  $hostUrl = "https://$($site.defaultHostName)"
  # A 200 alone proves nothing: the old container keeps answering until the new one takes over.
  # Wait until /healthz reports the build we just deployed.
  $deadline = (Get-Date).AddSeconds($HealthTimeoutSeconds)
  $healthy = $false
  $lastSeen = 'no response'
  while ((Get-Date) -lt $deadline) {
    try {
      $r = Invoke-WebRequest -Uri "$hostUrl/healthz" -UseBasicParsing -TimeoutSec 15 -MaximumRedirection 0
      $health = $r.Content | ConvertFrom-Json
      $build = if ($health.PSObject.Properties.Name -contains 'build') { [string]$health.build } else { '(not reported)' }
      if ($r.StatusCode -eq 200 -and $health.status -eq 'ok' -and ($NoBuildCheck -or $build -eq $ImageTag)) { $healthy = $true; break }
      if ($build -ne $lastSeen) { Write-Host "    waiting: /healthz reports build $build (expecting $ImageTag)"; $lastSeen = $build }
    } catch {
      if ($lastSeen -ne 'no response') { Write-Host '    waiting: no response (container restarting)'; $lastSeen = 'no response' }
    }
    Start-Sleep -Seconds 10
  }
  if (-not $healthy) {
    throw "Build $ImageTag did not come up within $HealthTimeoutSeconds s (last seen: $lastSeen). Check: az webapp log tail -g $ResourceGroup -n $WebApp"
  }
  Write-Host "    /healthz OK (build $ImageTag is serving)"

  # Leads must go to durable Azure Table storage, never the container's ephemeral disk.
  # The readiness body reports the store kind even when it answers 503 (storage unreachable).
  $readyDeadline = (Get-Date).AddSeconds([Math]::Min(120, $HealthTimeoutSeconds))
  $storeKind = $null
  $contentKind = $null
  $readyStatus = $null
  $readyChecks = $null
  while ($true) {
    $ready = Get-JsonEndpoint "$hostUrl/healthz/ready"
    if ($ready -and $ready.body -and ($ready.body.PSObject.Properties.Name -contains 'store')) {
      $storeKind = [string]$ready.body.store
      $contentKind = if ($ready.body.PSObject.Properties.Name -contains 'content') { [string]$ready.body.content } else { $null }
      $readyStatus = [string]$ready.body.status
      $readyChecks = $ready.body.checks
      if ($storeKind -ne 'azure-table' -or ($contentKind -and $contentKind -ne 'azure-blob') -or $readyStatus -eq 'ok') { break }
    }
    if ((Get-Date) -ge $readyDeadline) { break }
    Start-Sleep -Seconds 10
  }
  if (-not $storeKind) {
    if ($NoBuildCheck) {
      Write-Warning '/healthz/ready does not report its store (image predates it); storage not verified.'
    } else {
      throw "/healthz/ready did not report a store kind for build $ImageTag. Check: az webapp log tail -g $ResourceGroup -n $WebApp"
    }
  } elseif ($storeKind -ne 'azure-table') {
    throw "Leads are going to '$storeKind' storage, not Azure Table: they would be lost on restart. Check AZURE_STORAGE_TABLE_ENDPOINT. Build $ImageTag is live; roll back with -SkipInfra -SkipBuild -ImageTag <previous tag>."
  } elseif (-not $contentKind -and -not $NoBuildCheck) {
    throw "/healthz/ready did not report a content store kind for build $ImageTag. Check: az webapp log tail -g $ResourceGroup -n $WebApp"
  } elseif ($contentKind -and $contentKind -ne 'azure-blob') {
    throw "CMS content is going to '$contentKind' storage, not Azure Blob: it would be lost on restart. Check AZURE_STORAGE_BLOB_ENDPOINT. Build $ImageTag is live; roll back with -SkipInfra -SkipBuild -ImageTag <previous tag>."
  } elseif ($readyStatus -ne 'ok') {
    $failing = if ($readyChecks) { @($readyChecks.PSObject.Properties | Where-Object { $_.Value -ne 'ok' } | ForEach-Object { $_.Name }) -join ', ' } else { 'unknown' }
    Write-Warning "/healthz/ready: storage is configured but not reachable yet (failing: $failing). Role assignments can take a few minutes to propagate; a missing Storage Blob Data Contributor role keeps 'content' failing."
  } else {
    Write-Host "    /healthz/ready OK (store: azure-table, content: $(if ($contentKind) { $contentKind } else { 'not reported' }))"
  }
  Write-Host "`nDeployed $image" -ForegroundColor Green
  Write-Host "  $hostUrl"
  Write-Host "  $SiteUrl"
}
