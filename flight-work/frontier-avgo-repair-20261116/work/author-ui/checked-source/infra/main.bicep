// SideFX website — Azure infrastructure entry point (subscription scope).
// Creates the resource group rg-<environmentName> and deploys everything into it.
//
//   az deployment sub create --location eastus2 --template-file infra/main.bicep \
//     --parameters environmentName=sidefx-prod location=eastus2
//
// Also used by `azd up` (see azure.yaml and infra/main.parameters.json).
targetScope = 'subscription'

@minLength(1)
@maxLength(64)
@description('Environment name, e.g. sidefx-prod. Used for the resource group name and resource naming.')
param environmentName string

@minLength(1)
@description('Azure region for all resources.')
param location string

@description('Optional object ID of a user or principal to grant Storage Table Data Contributor (for running the site locally against Azure).')
param principalId string = ''

@allowed([
  'User'
  'ServicePrincipal'
  'Group'
])
@description('Principal type of principalId.')
param principalType string = 'User'

@allowed([
  'B1'
  'B2'
  'B3'
  'S1'
  'P0v3'
  'P1v3'
])
@description('App Service plan SKU.')
param appServicePlanSku string = 'B1'

@description('App Service Linux runtime stack.')
param linuxFxVersion string = 'NODE|24-lts'

@description('Optional custom domain (e.g. www.example.com) used for SITE_URL. Bind the domain and certificate separately.')
param customDomain string = ''

@secure()
@description('HMAC secret for anti-bot form tokens. Defaults to a new GUID on every deployment (open forms re-render once after a deploy).')
param formSecret string = newGuid()

@secure()
@description('Password for the /admin lead dashboard. Empty disables the dashboard.')
param adminPassword string = ''

var tags = {
  'azd-env-name': environmentName
}

resource rg 'Microsoft.Resources/resourceGroups@2022-09-01' = {
  name: 'rg-${environmentName}'
  location: location
  tags: tags
}

module resources 'resources.bicep' = {
  name: 'sidefx-resources'
  scope: rg
  params: {
    environmentName: environmentName
    location: location
    tags: tags
    principalId: principalId
    principalType: principalType
    appServicePlanSku: appServicePlanSku
    linuxFxVersion: linuxFxVersion
    customDomain: customDomain
    formSecret: formSecret
    adminPassword: adminPassword
  }
}

output AZURE_LOCATION string = location
output AZURE_RESOURCE_GROUP string = rg.name
output WEB_APP_NAME string = resources.outputs.webAppName
output WEB_URI string = resources.outputs.webUri
output STORAGE_ACCOUNT_NAME string = resources.outputs.storageAccountName
output AZURE_STORAGE_TABLE_ENDPOINT string = resources.outputs.tableEndpoint
