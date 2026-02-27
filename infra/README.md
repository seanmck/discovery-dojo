# Azure Deployment Infrastructure

## Prerequisites

1. Azure CLI installed (`az --version`)
2. An Azure subscription
3. GitHub repo with Actions enabled

## First-Time Setup

### 1. Create the resource group

```bash
az group create --name discovery-dojo-rg --location eastus
```

### 2. Deploy infrastructure with Bicep

```bash
az deployment group create \
  --resource-group discovery-dojo-rg \
  --template-file infra/main.bicep \
  --parameters \
    postgresAdminPassword='<STRONG_PASSWORD>' \
    authSecret='<RUN: openssl rand -base64 32>' \
    anthropicApiKey='<YOUR_ANTHROPIC_KEY>'
```

### 3. Set up GitHub OIDC federation

Create a service principal and federate it with GitHub Actions:

```bash
# Create app registration
az ad app create --display-name "discovery-dojo-deploy"

# Note the appId from output, then:
APP_ID=<appId>
az ad sp create --id $APP_ID

# Create federated credential for GitHub Actions
az ad app federated-credential create --id $APP_ID --parameters '{
  "name": "github-deploy",
  "issuer": "https://token.actions.githubusercontent.com",
  "subject": "repo:<OWNER>/discovery-dojo-deploy-to-cloud:ref:refs/heads/main",
  "audiences": ["api://AzureADTokenExchange"]
}'

# Grant Contributor role on the resource group
SUBSCRIPTION_ID=$(az account show --query id -o tsv)
az role assignment create \
  --assignee $APP_ID \
  --role Contributor \
  --scope /subscriptions/$SUBSCRIPTION_ID/resourceGroups/discovery-dojo-rg
```

### 4. Add GitHub Secrets

In your repo Settings → Secrets and variables → Actions, add:

| Secret | Value |
|---|---|
| `AZURE_CLIENT_ID` | The `appId` from step 3 |
| `AZURE_TENANT_ID` | `az account show --query tenantId -o tsv` |
| `AZURE_SUBSCRIPTION_ID` | `az account show --query id -o tsv` |

### 5. Push initial image

The first deploy needs an image in ACR. Push to `main` to trigger the workflow, or manually:

```bash
az acr login --name discoverydojoacr
docker build -t discoverydojoacr.azurecr.io/discovery-dojo:latest .
docker push discoverydojoacr.azurecr.io/discovery-dojo:latest
```

### 6. Run initial database migration

```bash
az containerapp exec \
  --name discovery-dojo \
  --resource-group discovery-dojo-rg \
  --command "npx prisma migrate deploy"
```

## Ongoing Deployment

Push to `main` → GitHub Actions automatically builds, pushes, migrates, and deploys.

## Estimated Costs (USD/month)

| Resource | Idle | Light Use |
|---|---|---|
| Container Apps (Consumption) | ~$0 | ~$5-15 |
| PostgreSQL Flexible (B1ms) | ~$13 | ~$13 |
| Container Registry (Basic) | ~$5 | ~$5 |
| **Total** | **~$18** | **~$23-33** |
