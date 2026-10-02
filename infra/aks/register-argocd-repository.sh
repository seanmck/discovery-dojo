#!/bin/sh
set -eu

source_secret="${ARGO_REPOSITORY_SECRET_SOURCE:-pm-academy-repo}"
source_namespace="${ARGOCD_NAMESPACE:-argocd}"
target_secret="${ARGO_REPOSITORY_SECRET_NAME:-discovery-dojo-repo}"
repository_url="${REPOSITORY_URL:-https://github.com/seanmck/discovery-dojo}"
encoded_url="$(printf '%s' "$repository_url" | base64 | tr -d '\n')"

kubectl get secret "$source_secret" \
  --namespace "$source_namespace" \
  -o json |
  jq \
    --arg name "$target_secret" \
    --arg url "$encoded_url" \
    '
      del(
        .metadata.annotations,
        .metadata.creationTimestamp,
        .metadata.managedFields,
        .metadata.resourceVersion,
        .metadata.uid
      )
      | .metadata.name = $name
      | .metadata.namespace = "argocd"
      | .metadata.labels["argocd.argoproj.io/secret-type"] = "repository"
      | .data.url = $url
    ' |
  kubectl apply -f - >/dev/null

echo "Registered ${repository_url} with Argo CD using the existing repository credential."
