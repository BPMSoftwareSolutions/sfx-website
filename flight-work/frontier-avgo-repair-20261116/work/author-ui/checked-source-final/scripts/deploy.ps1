<#
.SYNOPSIS
  Provision Azure infrastructure (infra/main.bicep) and deploy the SideFX website to App Service.

.DESCRIPTION
  FRESH, code-based environments only (rg-<EnvironmentName>). Never point this at the existing
  container app `sidefx` (www.sidefx.io): use scripts/deploy-container.ps1 for that. See infra/README.md.

  Uses only the Azure CLI (2.48.1+; works with basic-auth publishing disabled).
  0. Release gate: generated contract files up to date + full test suite (-SkipTests bypasses it).
  1. Verifies you are signed in (az login).
  2. Unless -SkipInfra: deploys infra/main.bicep at subscription scope (creates rg-<EnvironmentName>).
  3. Packages server.js, package.json, src/ and public/ into a zip (forward-slash entry names for Linux).
  4. Deploys the zip with `az webapp deploy` and waits for /healthz to return 200.

.EXAMPLE
  ./scripts/deploy.ps1
.EXAMPLE
  ./scripts/deploy.ps1 -EnvironmentName sidefx-prod -Location eastus2 -AdminPassword (Read-Host -AsSecureString 'Admin password')
.EXAMPLE
  ./scripts/deploy.ps1 -SkipInfra   # code-only redeploy
#>
[CmdletBinding()]
param(
  [ValidatePattern('^[a-zA-Z0-9-]{1,64}$')]
  [string]$EnvironmentName = 'sidefx-prod',

  [string]$Location = 'eastus2',

  [System.Security.SecureString]$AdminPassword,

  [switch]$SkipInfra,

  # Skip the release gate (contracts + tests). Emergencies only.
  [switch]$SkipTests
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$repoRoot = Split-Path -Parent $PSScriptRoot
$resourceGroup = "rg-$EnvironmentName"

function Write-Step([string]$Message) {
  Write-Host ''
  Write-Host "==> $Message" -ForegroundColor Cyan
}

# Run az with the given arguments; return stdout as one string. Throws (without echoing arguments,
# which may contain secrets) when az exits non-zero.
function Invoke-Az {
  param(
    [Parameter(Mandatory = $true)][string[]]$Arguments,
    [Parameter(Mandatory = $true)][string]$Action
  )
  $previous = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'   # az writes warnings to stderr; judge success by exit code only
  try {
    $output = & az @Arguments
    $code = $LASTEXITCODE
  } finally {
    $ErrorActionPreference = $previous
  }
  if ($code -ne 0) {
    throw "Azure CLI failed while trying to $Action (exit code $code). See the az output above."
  }
  return ($output -join "`n")
}

function Get-PlainText([System.Security.SecureString]$Secure) {
  $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Secure)
  try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
}

# ------------------------------------------------------------------ release gate
# Contracts (JSON Schema) and tests must pass before anything in Azure changes.
if (-not $SkipTests) {
  Write-Step 'Release gate: contracts + tests'
  if (-not (Test-Path (Join-Path $repoRoot 'node_modules/ajv/package.json'))) {
    throw 'Dev dependencies are missing. Run npm ci (Node 24 ships a working npm: nvm install 24; nvm use 24). Nothing was deployed.'
  }
  Push-Location $repoRoot
  try {
    $previous = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
      & node scripts/contracts/generate.mjs --check
      $genCode = $LASTEXITCODE
      $testCode = 1
      if ($genCode -eq 0) { & node --test --test-reporter=dot; $testCode = $LASTEXITCODE }
    } finally { $ErrorActionPreference = $previous }
    if ($genCode -ne 0) { throw 'Generated contract files are stale. Run: node scripts/contracts/generate.mjs (then commit). Nothing was deployed.' }
    if ($testCode -ne 0) { throw 'Tests failed. Nothing was deployed.' }
  } finally { Pop-Location }
}

# ------------------------------------------------------------------ prerequisites
if (-not (Get-Command az -ErrorAction SilentlyContinue)) {
  throw 'Azure CLI (az) was not found on PATH. Install it from https://aka.ms/installazurecli and run az login.'
}

Write-Step 'Checking Azure sign-in'
$account = (Invoke-Az -Arguments @('account', 'show', '-o', 'json') -Action 'read the signed-in account (run "az login" first)') | ConvertFrom-Json
Write-Host ("Subscription: {0} ({1})" -f $account.name, $account.id)

# ------------------------------------------------------------------ infrastructure
$webAppName = $null
$webUri = $null

if (-not $SkipInfra) {
  Write-Step "Provisioning infrastructure into $resourceGroup ($Location)"

  $parameters = @{
    environmentName = @{ value = $EnvironmentName }
    location        = @{ value = $Location }
  }
  if ($AdminPassword -and $AdminPassword.Length -gt 0) {
    $parameters.adminPassword = @{ value = (Get-PlainText $AdminPassword) }
  } else {
    Write-Warning 'No -AdminPassword given: the /admin dashboard will be disabled (re-run with -AdminPassword to enable it).'
  }

  # Parameters go through a temp file so special characters in the password survive az.cmd quoting.
  $paramFile = Join-Path ([IO.Path]::GetTempPath()) ("sidefx-params-{0}.json" -f [guid]::NewGuid())
  $paramJson = @{
    '$schema'      = 'https://schema.management.azure.com/schemas/2019-04-01/deploymentParameters.json#'
    contentVersion = '1.0.0.0'
    parameters     = $parameters
  } | ConvertTo-Json -Depth 5
  [IO.File]::WriteAllText($paramFile, $paramJson, (New-Object System.Text.UTF8Encoding($false)))

  try {
    $deploymentName = "sidefx-$EnvironmentName-$(Get-Date -Format 'yyyyMMddHHmmss')"
    $outputsJson = Invoke-Az -Action 'deploy infra/main.bicep' -Arguments @(
      'deployment', 'sub', 'create',
      '--name', $deploymentName,
      '--location', $Location,
      '--template-file', (Join-Path $repoRoot 'infra\main.bicep'),
      '--parameters', "@$paramFile",
      '--query', 'properties.outputs',
      '-o', 'json'
    )
  } finally {
    Remove-Item -LiteralPath $paramFile -Force -ErrorAction SilentlyContinue
  }

  $outputs = $outputsJson | ConvertFrom-Json
  $webAppName = $outputs.WEB_APP_NAME.value
  $webUri = $outputs.WEB_URI.value
  Write-Host "Web app: $webAppName"
} else {
  Write-Step "Skipping infrastructure; locating the web app in $resourceGroup"
  $apps = @((Invoke-Az -Arguments @('webapp', 'list', '--resource-group', $resourceGroup, '-o', 'json') -Action "list web apps in $resourceGroup") | ConvertFrom-Json)
  $match = @($apps | Where-Object {
      ($_.tags -and $_.tags.PSObject.Properties['azd-service-name'] -and $_.tags.'azd-service-name' -eq 'web') -or
      ($_.name -like 'app-sidefx-*')
    })
  if ($match.Count -ne 1) {
    throw "Expected exactly one SideFX web app in $resourceGroup but found $($match.Count). Run without -SkipInfra first."
  }
  $webAppName = $match[0].name
  $webUri = "https://$($match[0].defaultHostName)"
  Write-Host "Web app: $webAppName"
}

# ------------------------------------------------------------------ package
Write-Step 'Packaging the app'
$runtimeItems = @('server.js', 'package.json', 'src', 'public')
foreach ($item in $runtimeItems) {
  if (-not (Test-Path -LiteralPath (Join-Path $repoRoot $item))) {
    throw "Missing $item in $repoRoot - is the app complete?"
  }
}

$zipPath = Join-Path ([IO.Path]::GetTempPath()) ("sidefx-app-{0}.zip" -f [guid]::NewGuid())
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

# Build the zip by hand: Windows PowerShell's Compress-Archive writes backslash entry names,
# which extract as literal "src\app.js" file names on Linux App Service.
$zipStream = [IO.File]::Open($zipPath, [IO.FileMode]::Create)
$archive = New-Object System.IO.Compression.ZipArchive($zipStream, [System.IO.Compression.ZipArchiveMode]::Create)
$fileCount = 0
try {
  foreach ($item in $runtimeItems) {
    $full = Join-Path $repoRoot $item
    $files = if (Test-Path -LiteralPath $full -PathType Container) { Get-ChildItem -LiteralPath $full -Recurse -File } else { Get-Item -LiteralPath $full }
    foreach ($file in $files) {
      $entryName = $file.FullName.Substring($repoRoot.Length).TrimStart('\', '/').Replace('\', '/')
      [void][System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive, $file.FullName, $entryName, [System.IO.Compression.CompressionLevel]::Optimal)
      $fileCount++
    }
  }
} finally {
  $archive.Dispose()
  $zipStream.Dispose()
}
Write-Host ("Packaged {0} files ({1:N0} KB)" -f $fileCount, ((Get-Item -LiteralPath $zipPath).Length / 1KB))

# ------------------------------------------------------------------ deploy
Write-Step "Deploying to $webAppName"
try {
  [void](Invoke-Az -Action 'deploy the zip package' -Arguments @(
      'webapp', 'deploy',
      '--resource-group', $resourceGroup,
      '--name', $webAppName,
      '--src-path', $zipPath,
      '--type', 'zip',
      '--restart', 'true'
    ))
} finally {
  Remove-Item -LiteralPath $zipPath -Force -ErrorAction SilentlyContinue
}

# ------------------------------------------------------------------ health check
Write-Step 'Waiting for /healthz'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
$healthUrl = "$($webUri.TrimEnd('/'))/healthz"
$deadline = (Get-Date).AddMinutes(3)
$healthy = $false
while ((Get-Date) -lt $deadline) {
  try {
    $response = Invoke-WebRequest -Uri $healthUrl -UseBasicParsing -TimeoutSec 10
    if ($response.StatusCode -eq 200) { $healthy = $true; break }
  } catch {
    Write-Host "  not ready yet ($($_.Exception.Message))"
  }
  Start-Sleep -Seconds 10
}

if (-not $healthy) {
  throw "The app did not report healthy at $healthUrl within 3 minutes. Check logs: az webapp log tail -g $resourceGroup -n $webAppName"
}

Write-Host ''
Write-Host "Deployed and healthy: $webUri" -ForegroundColor Green
Write-Host "Storage readiness:    $($webUri.TrimEnd('/'))/healthz/ready (can return 503 for a few minutes while RBAC propagates)"
