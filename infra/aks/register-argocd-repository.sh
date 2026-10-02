#!/bin/sh
set -eu

repository="${GITHUB_REPOSITORY:-seanmck/discovery-dojo}"
repository_url="${REPOSITORY_URL:-git@github.com:seanmck/discovery-dojo.git}"
deploy_key_title="${DEPLOY_KEY_TITLE:-Argo CD aks-playground}"
argocd_namespace="${ARGOCD_NAMESPACE:-argocd}"
target_secret="${ARGO_REPOSITORY_SECRET_NAME:-discovery-dojo-repo}"
temp_dir="$(mktemp -d)"
private_key="${temp_dir}/id_ed25519"
public_key="${private_key}.pub"

cleanup() {
  rm -f "$private_key" "$public_key"
  rmdir "$temp_dir"
}
trap cleanup EXIT

existing_key_ids="$(gh repo deploy-key list \
  --repo "$repository" \
  --json id,title \
  --jq ".[] | select(.title == \"${deploy_key_title}\") | .id")"
for key_id in $existing_key_ids; do
  gh repo deploy-key delete "$key_id" --repo "$repository"
done

ssh-keygen \
  -q \
  -t ed25519 \
  -C "$deploy_key_title" \
  -N "" \
  -f "$private_key"
gh repo deploy-key add \
  "$public_key" \
  --repo "$repository" \
  --title "$deploy_key_title"

kubectl create secret generic "$target_secret" \
  --namespace "$argocd_namespace" \
  --from-literal=type=git \
  --from-literal=url="$repository_url" \
  --from-file=sshPrivateKey="$private_key" \
  --dry-run=client \
  -o json |
  jq '.metadata.labels["argocd.argoproj.io/secret-type"] = "repository"' |
  kubectl apply -f - >/dev/null

echo "Registered ${repository_url} with Argo CD using a read-only deploy key."
