#!/bin/sh
set -eu

subscription_id="${AZURE_SUBSCRIPTION_ID:-$(az account show --query id -o tsv)}"
tenant_id="${AZURE_TENANT_ID:-$(az account show --query tenantId -o tsv)}"
aks_resource_group="${AKS_RESOURCE_GROUP:-rg-playground}"
aks_name="${AKS_NAME:-aks-playground}"
alb_resource_group="${ALB_RESOURCE_GROUP:-rg-playground}"
alb_name="${ALB_NAME:-playground-agc}"
staging_frontend_name="${STAGING_FRONTEND_NAME:-discovery-dojo-staging}"
acr_name="${ACR_NAME:-discoverydojoacr}"
identity_name="${IDENTITY_NAME:-discovery-dojo-aks}"
identity_resource_group="${IDENTITY_RESOURCE_GROUP:-rg-playground}"
identity_location="${IDENTITY_LOCATION:-westus2}"
key_vault_name="${KEY_VAULT_NAME:-seanmck-kv-playground}"
postgres_resource_group="${POSTGRES_RESOURCE_GROUP:-discovery-dojo-rg}"
postgres_name="${POSTGRES_NAME:-discovery-dojo-pg}"
aks_outbound_ip="${AKS_OUTBOUND_IP:-4.246.13.203}"
service_account="${KUBERNETES_SERVICE_ACCOUNT:-discovery-dojo}"
namespaces="${KUBERNETES_NAMESPACES:-discovery-dojo discovery-dojo-staging}"

az account set --subscription "$subscription_id"

if ! az identity show \
  --resource-group "$identity_resource_group" \
  --name "$identity_name" \
  --output none 2>/dev/null; then
  az identity create \
    --resource-group "$identity_resource_group" \
    --name "$identity_name" \
    --location "$identity_location" \
    --output none
fi

client_id="$(az identity show \
  --resource-group "$identity_resource_group" \
  --name "$identity_name" \
  --query clientId -o tsv)"
principal_id="$(az identity show \
  --resource-group "$identity_resource_group" \
  --name "$identity_name" \
  --query principalId -o tsv)"
issuer="$(az aks show \
  --resource-group "$aks_resource_group" \
  --name "$aks_name" \
  --query oidcIssuerProfile.issuerUrl -o tsv)"

for namespace in $namespaces; do
  if [ "$namespace" = "discovery-dojo" ]; then
    credential_name="$service_account"
  else
    credential_name="${service_account}-staging"
  fi

  if ! az identity federated-credential show \
    --resource-group "$identity_resource_group" \
    --identity-name "$identity_name" \
    --name "$credential_name" \
    --output none 2>/dev/null; then
    az identity federated-credential create \
      --resource-group "$identity_resource_group" \
      --identity-name "$identity_name" \
      --name "$credential_name" \
      --issuer "$issuer" \
      --subject "system:serviceaccount:${namespace}:${service_account}" \
      --audiences api://AzureADTokenExchange \
      --output none
  fi
done

# Umami reuses this identity for Key Vault access from the umami namespace.
umami_credential_name="${UMAMI_CREDENTIAL_NAME:-umami}"
if ! az identity federated-credential show \
  --resource-group "$identity_resource_group" \
  --identity-name "$identity_name" \
  --name "$umami_credential_name" \
  --output none 2>/dev/null; then
  az identity federated-credential create \
    --resource-group "$identity_resource_group" \
    --identity-name "$identity_name" \
    --name "$umami_credential_name" \
    --issuer "$issuer" \
    --subject "system:serviceaccount:umami:umami" \
    --audiences api://AzureADTokenExchange \
    --output none
fi

key_vault_id="$(az keyvault show --name "$key_vault_name" --query id -o tsv)"
key_vault_role_count="$(az role assignment list \
  --assignee "$principal_id" \
  --scope "$key_vault_id" \
  --query "[?roleDefinitionName=='Key Vault Secrets User'] | length(@)" \
  -o tsv)"
if [ "$key_vault_role_count" = "0" ]; then
  az role assignment create \
    --assignee-object-id "$principal_id" \
    --assignee-principal-type ServicePrincipal \
    --role "Key Vault Secrets User" \
    --scope "$key_vault_id" \
    --output none
fi

az aks update \
  --resource-group "$aks_resource_group" \
  --name "$aks_name" \
  --attach-acr "$acr_name" \
  --output none

if ! az network alb frontend show \
  --resource-group "$alb_resource_group" \
  --alb-name "$alb_name" \
  --name "$staging_frontend_name" \
  --output none 2>/dev/null; then
  az network alb frontend create \
    --resource-group "$alb_resource_group" \
    --alb-name "$alb_name" \
    --name "$staging_frontend_name" \
    --output none
fi

umami_frontend_name="${UMAMI_FRONTEND_NAME:-umami}"
if ! az network alb frontend show \
  --resource-group "$alb_resource_group" \
  --alb-name "$alb_name" \
  --name "$umami_frontend_name" \
  --output none 2>/dev/null; then
  az network alb frontend create \
    --resource-group "$alb_resource_group" \
    --alb-name "$alb_name" \
    --name "$umami_frontend_name" \
    --output none
fi

if az postgres flexible-server firewall-rule show \
  --resource-group "$postgres_resource_group" \
  --name "$postgres_name" \
  --rule-name AllowAksPlayground \
  --output none 2>/dev/null; then
  az postgres flexible-server firewall-rule update \
    --resource-group "$postgres_resource_group" \
    --name "$postgres_name" \
    --rule-name AllowAksPlayground \
    --start-ip-address "$aks_outbound_ip" \
    --end-ip-address "$aks_outbound_ip" \
    --output none
else
  az postgres flexible-server firewall-rule create \
    --resource-group "$postgres_resource_group" \
    --name "$postgres_name" \
    --rule-name AllowAksPlayground \
    --start-ip-address "$aks_outbound_ip" \
    --end-ip-address "$aks_outbound_ip" \
    --output none
fi

node scripts/set-workload-identity.mjs "$client_id"

printf 'Configured workload identity client ID %s for tenant %s.\n' "$client_id" "$tenant_id"
printf 'Review and commit the updated k8s/base/identity-config.yaml before deploying.\n'
