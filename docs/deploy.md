# Deploying SideFX to Azure

> **SideFX is moving to Google Cloud** (decided 2026-11-30; [the plan](../designs/gcp-cluster/index.html)). This
> guide describes production as it runs until the cutover, and is rewritten then. Until the cutover, anything set up
> in Azure for a feature is added to the plan's inventory (its section 7) the same day, so that it moves with the
> rest. After the cutover, one-time setup is done in Google Cloud. No new environment is stood up on Azure.

The site is a zero-runtime-dependency Node.js app: `server.js`, `package.json`, `src/` and `public/`. The production image has no `node_modules`.

**Every push to `main` deploys.** A change that shows in the app is proven locally first, by the owner, with `node scripts/proof/local.mjs`, and then pushed once ([sdlc.md](sdlc.md)).

Development does need dev dependencies (Ajv, the JSON Schema validator behind the contracts): run `npm ci` once. The release gate and CI require it. npm works on this machine. A shell that finds the nvm Node 20.19 install first finds a Node with no npm of its own (npm fails looking for `npm-cli.js`): run npm from the system Node install, which has it, or use Node 24, which matches production: `nvm install 24; nvm use 24; npm ci`.

## Configuration contract

Every environment variable the app reads is defined in [`contracts/env.schema.json`](../contracts/env.schema.json):

- **At startup:** the app validates its environment against it and refuses to start on any violation.
- **In production** (`NODE_ENV=production`), four settings are required, so neither leads nor CMS content can fall back to the container's ephemeral disk:
  - `FORM_SECRET`, 32 or more characters
  - `SITE_URL`
  - `AZURE_STORAGE_TABLE_ENDPOINT`
  - `AZURE_STORAGE_BLOB_ENDPOINT` (CMS content, a one-time setup: see [cms.md](cms.md#content-storage-one-time-setup))
- **In CI:** the same schema validates the settings in `.env.example`, the `Dockerfile`, `scripts/deploy-container.ps1` and `infra/resources.bicep`. A misspelled, stale or invalid setting fails CI. The container port must also agree: `Dockerfile` `PORT` and `EXPOSE` must equal `WEBSITES_PORT`, per `contracts/env-ports.schema.json`.
- **Adding or renaming a setting:** edit the schema first, then the files that set it.

## What changes the deployment

The deployment runs on every release: the CI workflow, `scripts/deploy-container.ps1` and its tests, `scripts/deploy.ps1`, `infra/*.bicep` and the `Dockerfile`. It changes only when how the site is built, shipped or verified changes.

A feature that needs infrastructure once (a role, a storage container, an app setting) gets it once, directly in Azure, until the cutover (the note at the top). The feature's doc records what was set up and how to repeat it for a new environment. The deployment gains no step and no check for it. Example: CMS content storage ([cms.md](cms.md#content-storage-one-time-setup)).

## Production: www.sidefx.io (existing App Service)

| | |
| --- | --- |
| Subscription | BPM Software Solutions (`878efc24-f06f-4255-83c0-2d38e71dc51c`) |
| Resource group | `sidefx_group` (East US 2) |
| Web app | `sidefx` (production slot only; the `staging` slot is separate and untouched) |
| Plan | `ASP-sidefxgroup-ad2e` (P0v3, Linux) |
| Hostnames | `www.sidefx.io` (managed certificate), `sidefx-g7hac9eqb0frhubx.eastus2-01.azurewebsites.net` |
| Hosting | Web App for Containers. The image is built in ACR `bpmaiengineacr` as `sidefx/website:<tag>` |

```text
Browser ──HTTPS──▶ www.sidefx.io ─▶ App Service "sidefx" (container: node:24-alpine + app)
                                      │ system-assigned managed identity
                                      ├─ AcrPull ─────────────▶ bpmaiengineacr (image pulls, no registry password)
                                      ├─ Table Data Contributor ▶ storage "sfxweb878efc24", table "leads" (no keys)
                                      └─ Blob Data Contributor ─▶ storage "sfxweb878efc24", container "content" (CMS, no keys)
```

Deploy (and later redeploy) with one idempotent script. Preview the changes first:

```powershell
./scripts/deploy-container.ps1 -WhatIf
./scripts/deploy-container.ps1 -AdminPassword (Read-Host -AsSecureString 'Admin password')
./scripts/deploy-container.ps1 -SkipInfra    # later releases: build image + deploy only

# Roll back to an image already in ACR (the tag is checked before anything changes)
az acr repository show-tags -n bpmaiengineacr --repository sidefx/website -o tsv
./scripts/deploy-container.ps1 -SkipInfra -SkipBuild -ImageTag <tag>   # add -NoBuildCheck for tags older than 20261110-13
```

**Release gate.** Before anything in Azure changes, the script runs `node scripts/contracts/generate.mjs --check` and the full test suite (`node --test`). It runs `npm ci` first if dev dependencies are missing. If any step fails, nothing is deployed. `-SkipTests` bypasses the gate; use it only in an emergency.

**Build identity.** Each image has its tag baked in as `BUILD_ID`, and `/healthz` reports it as `build`. The script only reports success once `/healthz` returns the build it just deployed. A plain 200 doesn't count, because the old container keeps answering while the new one starts. The Node base image is pinned by digest in the `Dockerfile`, so the same commit always builds the same image.

**Durable storage.** After the new build is serving, `/healthz/ready` must report `"store": "azure-table"`; any other store fails the deploy. A `degraded` status on Azure Table only produces a warning, because new role assignments can take minutes to propagate. Images built before readiness reported its store need `-NoBuildCheck` to roll back to.

**Before changing the script,** run its offline tests. They mock `az`, `node` and `npm` and cover:
- first deploy, re-deploy, `-SkipInfra` and `-WhatIf`
- rollback, a bad tag, and a container that never starts
- the release gate: failing tests, stale contracts, `-SkipTests`
- the readiness store check

The mocked health bodies come from `test/fixtures/*.json`, which CI validates against the health contracts. CI runs these tests on Windows PowerShell 5.1:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/tests/deploy-container.tests.ps1
```

On the first run the script:
1. Creates the storage account and the `leads` table.
2. Enables the app's managed identity and assigns the two roles.
3. Builds the image with `az acr build` (no local Docker).
4. Sets app settings: `FORM_SECRET` is generated once and kept, `SITE_URL=https://www.sidefx.io`, `WEBSITES_PORT=8080`.
5. Removes the old registry username/password settings and switches pulls to managed identity.
6. Sets the health check to `/healthz` and points the production slot at the new image.
7. Restarts the app, waits for the new build, and checks that leads go to Azure Table storage.

Optional parameters:
- `-AppInsightsName <component>` wires in Application Insights.
- `-CanonicalHost www.sidefx.io` 301-redirects the `azurewebsites.net` hostname. Health probes are exempt.

CI/CD for this app: see Path C below. It uses the same container flow (`az acr build --build-arg BUILD_ID=<sha>`, then `az webapp config set`), with the same smoke test: the new `build` must be serving and readiness must report `azure-table`.

---

The rest of this guide covers a **fresh environment** built from the Bicep templates. That's useful for a separate test or production environment, but it's not needed for www.sidefx.io.

## Architecture (fresh environment)

```text
Browser ──HTTPS──▶ App Service (Linux, Node 24 LTS, B1)          rg-<environment>
                     │  system-assigned managed identity
                     │  Entra ID token — no storage keys anywhere
                     ▼
                   Storage account ── Table "leads"   (shared-key access disabled)

App Service ──▶ Application Insights (agent, ~3) ──▶ Log Analytics workspace
            └─▶ Diagnostic settings: HTTP, console and platform logs, metrics
```

| Resource | Name |
| --- | --- |
| Resource group | `rg-<environmentName>` |
| App Service plan | `plan-sidefx-<token>` |
| Web app | `app-sidefx-<token>`, health check `/healthz` |
| Storage account | `stsfx<token>` with table `leads` |
| Application Insights / Log Analytics | `appi-sidefx-<token>` / `log-sidefx-<token>` |

`<token>` is a stable hash of the subscription, environment name and region, so re-running a deployment updates the same resources.

The web app's identity is granted **Storage Table Data Contributor** on the storage account. Basic-auth publishing (FTP/SCM) is disabled, so every deployment path below signs in with Microsoft Entra ID.

## 0. Check the template compiles

```powershell
az bicep build --file infra/main.bicep --stdout > $null
```

The Azure CLI installs Bicep the first time you run this.

## Path A: `scripts/deploy.ps1` (recommended)

You only need the Azure CLI (2.48.1 or newer) and a signed-in account (`az login`).

```powershell
# First deployment: provision infrastructure + deploy code
./scripts/deploy.ps1 -EnvironmentName sidefx-prod -Location eastus2 `
  -AdminPassword (Read-Host -AsSecureString 'Admin dashboard password')

# Code-only redeploy
./scripts/deploy.ps1 -EnvironmentName sidefx-prod -SkipInfra
```

The script:
1. Deploys `infra/main.bicep` at subscription scope.
2. Zips the runtime files with Linux-safe paths.
3. Runs `az webapp deploy`.
4. Waits for `/healthz` to return 200.

## Path B: Azure Developer CLI

```powershell
winget install microsoft.azd
azd auth login
azd env new sidefx-prod
azd env set ADMIN_PASSWORD '<strong password>'   # optional; omit to disable /admin
azd up
```

`azure.yaml` deploys this folder to the app tagged `azd-service-name: web`. Files listed in `.webappignore` are left out of the package. `azd` also grants your own user the table role (`AZURE_PRINCIPAL_ID`), so you can run the site locally against the Azure table.

## Path C: GitHub Actions (CI/CD)

`.github/workflows/ci-cd.yml` runs on every push to `main` and every pull request that changes something the image or a check reads:
- **On Ubuntu:** `npm ci`, `node scripts/contracts/generate.mjs --check`, `npm run typecheck`, the schema version gate (`scripts/contracts/compat.mjs` against the PR base or the previous push) and `npm test` (contracts plus behavior tests).
- **On Windows PowerShell 5.1:** the offline deploy-script tests.

### What runs CI

A push or pull request runs the workflow when it changes a file CI reads, and never otherwise. The workflow's path lists are that set, computed by `scripts/contracts/ci-inputs.mjs` and written by the contract generator between the `@generated ci-inputs` markers; the "Contracts are up to date" step fails when they differ. The set is:

1. The folders CI reads whole: those `.dockerignore` lets into the image (`src/`, `public/`), `test/` and `contracts/`.
2. The files its own tools read: the workflow, `package.json`, `package-lock.json`, `tsconfig.json`, the `Dockerfile`, `.dockerignore` and the files `.dockerignore` allows.
3. Every script a `run:` command names, and every module it, the whole folders and the manifest's modules import.
4. What `contracts/manifest.json` names: source files, `<folder>/*.json` for every source folder and closed folder, the folders enums, dispatches, fieldsets and bundles read, bundle outputs, and the design tokens and templates.
5. The files the generator's sources open by name, the one hand-kept list (`READS` in `ci-inputs.mjs`).

So documents, designs, flight working files and tools no step runs (`scripts/learning/`, for one) run nothing. When a check starts reading a new file, the generator puts it in the list through 3 or 4; a generator source that opens a file by name adds it to `READS`. The owner, 2026-11-20: "We need to ensure that document changes, design changes, and changes that are not relevant to CI/CD do not trigger git workflows." And: "The logic needs deterministic and not fuzzy." `workflow_dispatch` still runs everything on demand.

On pushes to `main`, once both pass, it builds the container image in ACR with `--build-arg BUILD_ID=<sha>` and points the web app at it. It then waits until `/healthz` reports that build, and requires `/healthz/ready` to report `"store": "azure-table"`.

Run `scripts/deploy-container.ps1` once first, for the identity, storage and app settings. Then set up OIDC.

The workflow's identity needs **AcrPush** on the registry and **Website Contributor** on the web app. For www.sidefx.io, use `$rg = 'sidefx_group'` and also run:

```powershell
az role assignment create --assignee $appId --role AcrPush --scope (az acr show -n bpmaiengineacr --query id -o tsv)
```

Repository variables for www.sidefx.io: `ACR_NAME=bpmaiengineacr`, `AZURE_RESOURCE_GROUP=sidefx_group`, `AZURE_WEBAPP_NAME=sidefx`, `SITE_URL=https://www.sidefx.io`.

```powershell
$sub    = az account show --query id -o tsv
$tenant = az account show --query tenantId -o tsv
$rg     = 'rg-sidefx-prod'
$repo   = '<github-org>/<repo>'

$appId = az ad app create --display-name 'sidefx-website-deploy' --query appId -o tsv
az ad sp create --id $appId | Out-Null
az ad app federated-credential create --id $appId --parameters (@{
  name = 'github-main'; issuer = 'https://token.actions.githubusercontent.com'
  subject = "repo:${repo}:environment:production"; audiences = @('api://AzureADTokenExchange')
} | ConvertTo-Json -Compress)

# Least privilege: deploy rights on the resource group only
az role assignment create --assignee $appId --role 'Website Contributor' `
  --scope "/subscriptions/$sub/resourceGroups/$rg"
```

Then, in the GitHub repo:

| Kind | Name | Value |
| --- | --- | --- |
| Secret | `AZURE_CLIENT_ID` | `$appId` |
| Secret | `AZURE_TENANT_ID` | `$tenant` |
| Secret | `AZURE_SUBSCRIPTION_ID` | `$sub` |
| Variable | `AZURE_WEBAPP_NAME` | the `WEB_APP_NAME` output, e.g. `app-sidefx-abc123` |
| Variable | `SITE_URL` *(optional)* | public URL to smoke-test, e.g. `https://www.example.com` |

Create a GitHub environment named `production`. The federated credential subject above is scoped to that environment. You can also add required reviewers to it.

## App settings

`infra/resources.bicep` sets these app settings:

| Setting | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `SITE_URL` | `https://<default host>`, or `https://<customDomain>` when that parameter is set |
| `FORM_SECRET` | secure parameter; a new GUID on each provision by default |
| `AZURE_STORAGE_TABLE_ENDPOINT` | `https://stsfx<token>.table.core.windows.net` |
| `LEADS_TABLE_NAME` | `leads` |
| `ADMIN_USER` / `ADMIN_PASSWORD` | `admin` / secure parameter (omitted when empty, which disables `/admin`) |
| `TRUST_PROXY_HOPS` | `1` (App Service front end) |
| `LOG_LEVEL` | `info` |
| `SCM_DO_BUILD_DURING_DEPLOYMENT`, `ENABLE_ORYX_BUILD` | `false` (nothing to build) |
| `APPLICATIONINSIGHTS_CONNECTION_STRING`, `ApplicationInsightsAgent_EXTENSION_VERSION` | Application Insights auto-instrumentation (`~3` on Linux) |

**Template-owned settings:** each provision replaces the whole set of app settings. Pass the admin password as a deployment parameter (`-AdminPassword` or `azd env set ADMIN_PASSWORD`) so it survives a re-provision.

Rotating `FORM_SECRET`, which happens on every provision, only means a form opened before the deploy shows "please submit again" once.

To set or rotate the admin password without re-provisioning:

```powershell
az webapp config appsettings set -g rg-sidefx-prod -n <web-app-name> --settings ADMIN_PASSWORD='<new password>'
```

## Custom domain

1. Add the domain and a managed certificate to the web app in the portal, or with `az webapp config hostname add` and `az webapp config ssl create`.
2. Re-provision with `customDomain=www.example.com` (for `deploy.ps1`, add it to the template parameters) so `SITE_URL` produces canonical URLs, the sitemap and feed links on the custom domain.
3. Optionally, set `CANONICAL_HOST=www.example.com` so requests to `*.azurewebsites.net` redirect with a 301.

## Cost

The B1 App Service plan is the only meaningful cost; it is billed hourly while it exists. At website volumes, Table Storage, Application Insights and Log Analytics cost cents per month. Delete everything with:

```powershell
az group delete -n rg-sidefx-prod
```

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Deploy succeeded but the site 503s | Stream the logs with `az webapp log tail -g rg-<env> -n <web-app-name>`, or query `AppServiceConsoleLogs` in Log Analytics |
| `/healthz/ready` returns 503 right after the first provision | Azure RBAC role assignments can take several minutes to propagate to the managed identity. Wait, then retry. |
| Form submissions show "couldn't save your request" | Same RBAC delay, or `AZURE_STORAGE_TABLE_ENDPOINT` is wrong. Check the console logs for the storage error. |
| `az webapp deploy` returns 401 or 403 | Update the Azure CLI to 2.48.1 or newer. Basic-auth publishing is disabled, so deploys need Entra ID. |
| Health check keeps restarting an instance | `/healthz` must return 200 within the timeout. It has no dependencies, so check the startup errors in the console logs. |
