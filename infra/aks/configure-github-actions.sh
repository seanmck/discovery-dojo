#!/bin/sh
set -eu

repository="${GITHUB_REPOSITORY:-seanmck/discovery-dojo}"
registry="${ACR_NAME:-discoverydojoacr}"
scope_map="${ACR_SCOPE_MAP:-discovery-dojo-push}"
token_name="${ACR_TOKEN_NAME:-github-actions-discovery-dojo}"

if ! az acr scope-map show \
  --registry "$registry" \
  --name "$scope_map" \
  --output none 2>/dev/null; then
  az acr scope-map create \
    --registry "$registry" \
    --name "$scope_map" \
    --description "GitHub Actions push access for Discovery Dojo" \
    --repository discovery-dojo content/read content/write \
    --output none
fi

if ! az acr token show \
  --registry "$registry" \
  --name "$token_name" \
  --output none 2>/dev/null; then
  az acr token create \
    --registry "$registry" \
    --name "$token_name" \
    --scope-map "$scope_map" \
    --no-passwords \
    --output none
fi

password="$(az acr token credential generate \
  --registry "$registry" \
  --name "$token_name" \
  --password1 \
  --query 'passwords[0].value' \
  -o tsv)"

printf '%s' "$token_name" | gh secret set ACR_USERNAME --repo "$repository"
printf '%s' "$password" | gh secret set ACR_PASSWORD --repo "$repository"
unset password

echo "Configured repository-scoped ACR credentials for ${repository}."
