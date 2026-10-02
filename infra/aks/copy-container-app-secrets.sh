#!/bin/sh
set -eu

container_app_resource_group="${CONTAINER_APP_RESOURCE_GROUP:-discovery-dojo-rg}"
container_app_name="${CONTAINER_APP_NAME:-discovery-dojo}"
key_vault_name="${KEY_VAULT_NAME:-seanmck-kv-playground}"
temp_file="$(mktemp)"
trap 'rm -f "$temp_file"' EXIT
chmod 600 "$temp_file"

copy_secret() {
  source_name="$1"
  target_name="$2"
  value="$(az containerapp secret list \
    --resource-group "$container_app_resource_group" \
    --name "$container_app_name" \
    --show-values \
    --query "[?name=='${source_name}'].value | [0]" \
    -o tsv)"

  if [ -z "$value" ]; then
    echo "Container App secret ${source_name} was not found" >&2
    exit 1
  fi

  printf '%s' "$value" > "$temp_file"
  az keyvault secret set \
    --vault-name "$key_vault_name" \
    --name "$target_name" \
    --file "$temp_file" \
    --output none
  : > "$temp_file"
  unset value
}

copy_secret database-url discovery-dojo-database-url
copy_secret auth-secret discovery-dojo-auth-secret
copy_secret anthropic-api-key discovery-dojo-anthropic-api-key

echo "Copied required Discovery Dojo secrets into ${key_vault_name}."
