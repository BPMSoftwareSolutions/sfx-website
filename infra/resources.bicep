// SideFX website — resource-group scoped resources.
//
//   Browser ──HTTPS──▶ App Service (Linux, Node 24, system-assigned identity)
//                         │  Entra ID token (no keys)
//                         ▼
//                      Storage account ─ Table "leads", Blob container "content" (CMS)
//   App Service ──▶ Application Insights (agent) + Log Analytics (diagnostic logs)

@description('Environment name; part of the resource token.')
param environmentName string

@description('Azure region.')
param location string = resourceGroup().location

@description('Tags applied to every resource.')
param tags object = {}

@description('Optional principal to grant Storage Table Data Contributor and Storage Blob Data Contributor (local development).')
param principalId string = ''

@allowed([
  'User'
  'ServicePrincipal'
  'Group'
])
param principalType string = 'User'

@allowed([
  'B1'
  'B2'
  'B3'
  'S1'
  'P0v3'
  'P1v3'
])
param appServicePlanSku string = 'B1'

param linuxFxVersion string = 'NODE|24-lts'

@description('Optional custom domain used for SITE_URL.')
param customDomain string = ''

@secure()
param formSecret string

@secure()
param adminPassword string = ''

var resourceToken = toLower(uniqueString(subscription().id, environmentName, location))
var leadsTableName = 'leads'
var contentContainerName = 'content'
// Built-in role: Storage Blob Data Contributor
var storageBlobDataContributorRoleId = 'ba92f5b4-2d11-453d-a403-e96b0029c9fe'
// Built-in role: Storage Table Data Contributor
var storageTableDataContributorRoleId = '0a9a7e1f-b9d0-4cc4-a60d-0319b160aaa3'

/* ----------------------------------------------------------- monitoring */

resource logAnalytics 'Microsoft.OperationalInsights/workspaces@2023-09-01' = {
  name: 'log-sidefx-${resourceToken}'
  location: location
  tags: tags
  properties: {
    sku: {
      name: 'PerGB2018'
    }
    retentionInDays: 30
    features: {
      enableLogAccessUsingOnlyResourcePermissions: true
    }
  }
}

resource appInsights 'Microsoft.Insights/components@2020-02-02' = {
  name: 'appi-sidefx-${resourceToken}'
  location: location
  tags: tags
  kind: 'web'
  properties: {
    Application_Type: 'web'
    WorkspaceResourceId: logAnalytics.id
    IngestionMode: 'LogAnalytics'
    publicNetworkAccessForIngestion: 'Enabled'
    publicNetworkAccessForQuery: 'Enabled'
  }
}

/* -------------------------------------------------------------- storage */

resource storage 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: 'stsfx${resourceToken}'
  location: location
  tags: tags
  kind: 'StorageV2'
  sku: {
    name: 'Standard_LRS'
  }
  properties: {
    accessTier: 'Hot'
    minimumTlsVersion: 'TLS1_2'
    supportsHttpsTrafficOnly: true
    allowBlobPublicAccess: false
    allowSharedKeyAccess: false
    defaultToOAuthAuthentication: true
    publicNetworkAccess: 'Enabled'
  }
}

resource tableService 'Microsoft.Storage/storageAccounts/tableServices@2023-05-01' = {
  parent: storage
  name: 'default'
  properties: {
    cors: {
      corsRules: []
    }
  }
}

resource leadsTable 'Microsoft.Storage/storageAccounts/tableServices/tables@2023-05-01' = {
  parent: tableService
  name: leadsTableName
}

// Environment-agnostic Table endpoint (no trailing slash), e.g. https://stsfxabc.table.core.windows.net
var tableEndpoint = 'https://${storage.name}.table.${environment().suffixes.storage}'

resource blobService 'Microsoft.Storage/storageAccounts/blobServices@2023-05-01' = {
  parent: storage
  name: 'default'
}

// CMS content: articles, revisions, authors, categories, videos, media and settings (private).
resource contentContainer 'Microsoft.Storage/storageAccounts/blobServices/containers@2023-05-01' = {
  parent: blobService
  name: contentContainerName
  properties: {
    publicAccess: 'None'
  }
}

// Environment-agnostic Blob endpoint (no trailing slash), e.g. https://stsfxabc.blob.core.windows.net
var blobEndpoint = 'https://${storage.name}.blob.${environment().suffixes.storage}'

/* ----------------------------------------------------------- app service */

resource plan 'Microsoft.Web/serverfarms@2023-12-01' = {
  name: 'plan-sidefx-${resourceToken}'
  location: location
  tags: tags
  kind: 'linux'
  sku: {
    name: appServicePlanSku
  }
  properties: {
    reserved: true
  }
}

resource web 'Microsoft.Web/sites@2023-12-01' = {
  name: 'app-sidefx-${resourceToken}'
  location: location
  tags: union(tags, {
    'azd-service-name': 'web'
  })
  kind: 'app,linux'
  identity: {
    type: 'SystemAssigned'
  }
  properties: {
    serverFarmId: plan.id
    httpsOnly: true
    clientAffinityEnabled: false
    siteConfig: {
      linuxFxVersion: linuxFxVersion
      appCommandLine: 'node server.js'
      alwaysOn: true
      ftpsState: 'Disabled'
      minTlsVersion: '1.2'
      scmMinTlsVersion: '1.2'
      http20Enabled: true
      healthCheckPath: '/healthz'
    }
  }
}

var siteUrl = empty(customDomain) ? 'https://${web.properties.defaultHostName}' : 'https://${customDomain}'

// App settings are owned by this template: re-provisioning replaces the whole set.
// Pass adminPassword as a deployment parameter to keep the admin dashboard enabled.
var baseAppSettings = {
  NODE_ENV: 'production'
  SITE_URL: siteUrl
  FORM_SECRET: formSecret
  AZURE_STORAGE_TABLE_ENDPOINT: tableEndpoint
  LEADS_TABLE_NAME: leadsTableName
  AZURE_STORAGE_BLOB_ENDPOINT: blobEndpoint
  CONTENT_CONTAINER: contentContainerName
  ADMIN_USER: 'admin'
  TRUST_PROXY_HOPS: '1'
  LOG_LEVEL: 'info'
  SCM_DO_BUILD_DURING_DEPLOYMENT: 'false'
  ENABLE_ORYX_BUILD: 'false'
  APPLICATIONINSIGHTS_CONNECTION_STRING: appInsights.properties.ConnectionString
  ApplicationInsightsAgent_EXTENSION_VERSION: '~3'
  WEBSITE_HEALTHCHECK_MAXPINGFAILURES: '10'
}

resource webAppSettings 'Microsoft.Web/sites/config@2023-12-01' = {
  parent: web
  name: 'appsettings'
  properties: union(baseAppSettings, empty(adminPassword) ? {} : {
    ADMIN_PASSWORD: adminPassword
  })
}

// Filesystem logging so `az webapp log tail` / Log stream show container stdout.
resource webLogs 'Microsoft.Web/sites/config@2023-12-01' = {
  parent: web
  name: 'logs'
  properties: {
    applicationLogs: {
      fileSystem: {
        level: 'Information'
      }
    }
    httpLogs: {
      fileSystem: {
        enabled: true
        retentionInDays: 3
        retentionInMb: 35
      }
    }
    detailedErrorMessages: {
      enabled: false
    }
    failedRequestsTracing: {
      enabled: false
    }
  }
  dependsOn: [
    webAppSettings
  ]
}

// Deployments use Microsoft Entra ID (az webapp deploy, azd, GitHub OIDC) — no basic-auth publishing credentials.
resource ftpPolicy 'Microsoft.Web/sites/basicPublishingCredentialsPolicies@2023-12-01' = {
  parent: web
  name: 'ftp'
  properties: {
    allow: false
  }
}

resource scmPolicy 'Microsoft.Web/sites/basicPublishingCredentialsPolicies@2023-12-01' = {
  parent: web
  name: 'scm'
  properties: {
    allow: false
  }
}

/* ------------------------------------------------------------------ RBAC */

resource webTableRole 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(storage.id, web.id, storageTableDataContributorRoleId)
  scope: storage
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', storageTableDataContributorRoleId)
    principalId: web.identity.principalId
    principalType: 'ServicePrincipal'
  }
}

resource principalTableRole 'Microsoft.Authorization/roleAssignments@2022-04-01' = if (!empty(principalId)) {
  name: guid(storage.id, principalId, storageTableDataContributorRoleId)
  scope: storage
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', storageTableDataContributorRoleId)
    principalId: principalId
    principalType: principalType
  }
}

resource webBlobRole 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(storage.id, web.id, storageBlobDataContributorRoleId)
  scope: storage
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', storageBlobDataContributorRoleId)
    principalId: web.identity.principalId
    principalType: 'ServicePrincipal'
  }
}

resource principalBlobRole 'Microsoft.Authorization/roleAssignments@2022-04-01' = if (!empty(principalId)) {
  name: guid(storage.id, principalId, storageBlobDataContributorRoleId)
  scope: storage
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', storageBlobDataContributorRoleId)
    principalId: principalId
    principalType: principalType
  }
}

/* ----------------------------------------------------------- diagnostics */

resource webDiagnostics 'Microsoft.Insights/diagnosticSettings@2021-05-01-preview' = {
  name: 'sidefx-web-to-log-analytics'
  scope: web
  properties: {
    workspaceId: logAnalytics.id
    logs: [
      {
        category: 'AppServiceHTTPLogs'
        enabled: true
      }
      {
        category: 'AppServiceConsoleLogs'
        enabled: true
      }
      {
        category: 'AppServicePlatformLogs'
        enabled: true
      }
    ]
    metrics: [
      {
        category: 'AllMetrics'
        enabled: true
      }
    ]
  }
}

output webAppName string = web.name
output webUri string = 'https://${web.properties.defaultHostName}'
output storageAccountName string = storage.name
output tableEndpoint string = tableEndpoint
output blobEndpoint string = blobEndpoint
output contentContainer string = contentContainer.name
