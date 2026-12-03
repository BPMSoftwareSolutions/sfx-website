# infra/: the Azure templates, removed in the migration's last step

> **SideFX is moving off Azure** (decided 2026-11-30, [the decision](../docs/gcp-integration/README.md#the-decision-sidefx-fully-migrates-from-azure-to-google-cloud)). No new
> environment is stood up from these templates. They are removed in the migration's last step. A new environment is
> an OpenTofu revision in [gcp-integration/](gcp-integration/).

These Bicep templates provision a **new, code-based** App Service environment (`rg-<environmentName>`):

- Linux App Service plan and web app running `NODE|24-lts` with `node server.js`
- managed identity
- Storage account with the `leads` table
- Application Insights and Log Analytics

Deploy them with `scripts/deploy.ps1` or `azd up`.

## Never run them against the production app `sidefx` (www.sidefx.io)

Production is a **container** app (`DOCKER|bpmaiengineacr.azurecr.io/sidefx/website:<tag>`) in `sidefx_group`, deployed with `scripts/deploy-container.ps1`. Running these templates against it would:

- **Replace every app setting.** `resources.bicep` owns the full `appsettings` set, so `WEBSITES_PORT`, `DOCKER_REGISTRY_SERVER_URL` and `CANONICAL_HOST` would disappear.
- **Switch it to code-based hosting.** `linuxFxVersion` becomes `NODE|24-lts`, so the container image would stop running.
- **Rotate `FORM_SECRET`.** It gets a new GUID on every provision.

## Settings contract

App setting names and literal values in `resources.bicep` are validated in CI against [`contracts/env.schema.json`](../contracts/env.schema.json), through [`contracts/env-settings.schema.json`](../contracts/env-settings.schema.json). Renaming or adding a setting means changing the contract first. The parser that reads this file is `scripts/contracts/sources/env.mjs`. It expects the `var baseAppSettings = { ... }` block and the `union(baseAppSettings, ...)` merge, and fails loudly if they move.

## Validate before use

```powershell
az bicep build --file infra/main.bicep --stdout > $null   # installs Bicep on first use
```
