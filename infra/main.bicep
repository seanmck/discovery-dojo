targetScope = 'resourceGroup'

@description('Application name (used as prefix for all resources)')
param appName string = 'discovery-dojo'

@description('Azure region for all resources')
param location string = resourceGroup().location

@secure()
@description('PostgreSQL administrator password')
param postgresAdminPassword string

@secure()
@description('NextAuth secret (generate with: openssl rand -base64 32)')
param authSecret string

@secure()
@description('Anthropic API key for Claude')
param anthropicApiKey string

@description('Docker image tag (defaults to latest)')
param imageTag string = 'latest'

@description('Claude model ID')
param claudeModel string = 'claude-sonnet-4-5-20250929'

@description('Whether to deploy the legacy Azure Container Apps compute resources')
param deployContainerApp bool = false

// ---- Container Registry ----
module acr 'modules/container-registry.bicep' = {
  name: 'acr-deployment'
  params: {
    name: replace('${appName}acr', '-', '')  // ACR names must be alphanumeric
    location: location
  }
}

// ---- PostgreSQL ----
module postgres 'modules/postgres.bicep' = {
  name: 'postgres-deployment'
  params: {
    name: '${appName}-pg'
    location: location
    adminPassword: postgresAdminPassword
  }
}

// ---- Container Apps ----
module containerApps 'modules/container-apps.bicep' = if (deployContainerApp) {
  name: 'container-apps-deployment'
  params: {
    appName: appName
    location: location
    acrLoginServer: acr.outputs.acrLoginServer
    imageTag: imageTag
    identityId: acr.outputs.identityId
    databaseUrl: 'postgresql://${postgres.outputs.adminLogin}:${postgresAdminPassword}@${postgres.outputs.serverFqdn}:5432/${postgres.outputs.databaseName}?sslmode=require'
    authSecret: authSecret
    anthropicApiKey: anthropicApiKey
    claudeModel: claudeModel
  }
}

// ---- Outputs ----
output appUrl string = deployContainerApp ? containerApps!.outputs.appUrl : ''
output acrLoginServer string = acr.outputs.acrLoginServer
output acrName string = acr.outputs.acrName
output postgresServerFqdn string = postgres.outputs.serverFqdn
