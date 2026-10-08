# AKS prerequisites and cutover

The application manifests in `k8s/` target the existing `aks-playground` cluster, shared `playground-gateway`, and `seanmck-kv-playground` Key Vault.

## 1. Provision identity, registry, and database access

From the repository root:

```bash
./infra/aks/provision.sh
```

This idempotent script:

- Creates the `discovery-dojo-aks` user-assigned managed identity.
- Federates it with the `discovery-dojo` service account in both the
  `discovery-dojo` and `discovery-dojo-staging` namespaces.
- Creates a dedicated `discovery-dojo-staging` frontend on the existing
  `playground-agc` Application Gateway for Containers resource.
- Grants `Key Vault Secrets User` on `seanmck-kv-playground`.
- Attaches `discoverydojoacr` to `aks-playground`.
- Allows the AKS outbound IP to reach Azure PostgreSQL.
- Writes the managed identity client ID to `k8s/base/identity-config.yaml`.

Review and commit the generated client ID before deploying.

## 2. Copy required secrets

```bash
./infra/aks/copy-container-app-secrets.sh
```

The script copies the existing Container Apps values without printing them:

- `database-url` to `discovery-dojo-database-url`
- `auth-secret` to `discovery-dojo-auth-secret`
- `anthropic-api-key` to `discovery-dojo-anthropic-api-key`

Store the portrait-generation credential as
`discovery-dojo-openai-api-key`. If other optional providers are enabled,
create their Key Vault secrets and add the corresponding objects to
`k8s/base/secret-provider-class.yaml` for production and the staging patch for
staging-specific values.

Create separate staging secrets before bootstrapping the staging application:

- `discovery-dojo-staging-database-url`
- `discovery-dojo-staging-auth-secret`
- `discovery-dojo-staging-anthropic-api-key`
- `discovery-dojo-staging-openai-api-key`

The staging database URL must target a separate database and credentials from
production. The staging overlay reads these values from the existing
`seanmck-kv-playground` Key Vault through the shared workload identity.

## 3. Register the private repository with Argo CD

The repository is private. Create a repository-scoped, read-only GitHub deploy
key and store its private half in Argo CD without printing it:

```bash
./infra/aks/register-argocd-repository.sh
```

Rerunning the script rotates the deploy key and replaces the Argo CD repository
Secret.

## 4. Configure GitHub Actions registry access

The Microsoft Entra tenant requires GitHub enterprise claims that are not
present on tokens from this personal repository, so the image workflow uses an
ACR repository-scoped token instead of Azure OIDC.

```bash
./infra/aks/configure-github-actions.sh
```

The script creates or reuses a scope map limited to `discovery-dojo`
`content/read` and `content/write`, rotates the token password, and stores
`ACR_USERNAME` and `ACR_PASSWORD` as GitHub Actions secrets without printing
the password.

The enterprise policy also prevents the workflow-provided `GITHUB_TOKEN` from
creating pull requests. Store a fine-grained token with read/write access to
repository contents and pull requests:

```bash
gh auth token | gh secret set DEPLOY_GITHUB_TOKEN \
  --repo seanmck/discovery-dojo
```

Create `staging` and `production` GitHub environments. This private repository's
current GitHub plan does not support required-reviewer protection rules, so the
production approval gate is an explicit manual workflow dispatch. Optionally
set:

- `STAGING_URL` to `https://dojo-staging.seanmck.dev`
- `PRODUCTION_URL` to `https://dojo.seanmck.dev`

Keep the `NEXT_PUBLIC_*` build variables at repository scope because the same
image is promoted through both environments.

On `main`, the deployment workflow publishes one immutable image, promotes it
through a staging deployment PR, and waits for `/api/health` to report the
matching Git SHA. Each validated image then updates a standing
`deploy/production/next` PR that retargets production at that SHA and lists the
commits it would ship. To approve production, merge that PR: Argo CD rolls out
the new tag and **Validate production rollout** waits for `/api/health` to
report it. Merging it does not rebuild the image or re-promote staging.

To promote a specific SHA instead, run **Promote validated image to
production** from `main` and supply the SHA recorded in the staging workflow
summary. That workflow revalidates the SHA against staging before opening and
merging the production deployment PR.

## 5. Bootstrap Argo CD

After the branch is merged to `main` and Argo CD can read the repository:

```bash
kubectl apply -f argocd/application.yaml
kubectl apply -f argocd/staging-application.yaml
```

Wait for both applications' migration hooks, Deployments, Certificates, and
HTTPRoutes to become healthy.

The root `k8s/kustomization.yaml` remains as a production compatibility shim,
so the already-installed production Argo application continues rendering
valid manifests during the path transition.

## 6. Configure staging DNS

Production continues using the shared `playground-gateway`. Staging owns a
namespace-scoped Gateway and dedicated frontend on the same Application
Gateway for Containers resource so its certificate does not consume a slot on
the shared listener.

Create a DNS record for staging that points to the dedicated frontend:

```bash
az network dns record-set cname set-record \
  --resource-group seanmckdnsrg \
  --zone-name seanmck.dev \
  --record-set-name dojo-staging \
  --cname cegtebakbtgtarhe.fz63.alb.azure.com
```

Validate staging directly:

```bash
curl https://dojo-staging.seanmck.dev/api/health
```

## 7. Validate before DNS cutover

Create the temporary validation record:

```bash
az network dns record-set cname set-record \
  --resource-group seanmckdnsrg \
  --zone-name seanmck.dev \
  --record-set-name dojo-aks \
  --cname hjaxdrgphxfchhbq.fz89.alb.azure.com
```

Then validate the AKS-only hostname:

```bash
curl https://dojo-aks.seanmck.dev/api/health
```

Exercise registration, login, session creation, messaging, and debrief generation against the Gateway endpoint.

## 8. Cut over DNS

The active Container Apps custom-domain binding wins for
`dojo.seanmck.dev` even when a client connects directly to the Gateway IP.
The cutover therefore includes both DNS and hostname unbinding.

First capture the rollback certificate ID and lower the existing DNS TTL:

```bash
az containerapp hostname list \
  --resource-group discovery-dojo-rg \
  --name discovery-dojo \
  --query "[?name=='dojo.seanmck.dev'].certificateId | [0]" \
  -o tsv

az network dns record-set cname update \
  --resource-group seanmckdnsrg \
  --zone-name seanmck.dev \
  --name dojo \
  --set TTL=300
```

Wait at least the previous TTL of 3600 seconds before proceeding so clients do
not retain the old Container Apps destination.

Change `dojo.seanmck.dev` to the Gateway:

```bash
az network dns record-set cname set-record \
  --resource-group seanmckdnsrg \
  --zone-name seanmck.dev \
  --record-set-name dojo \
  --cname hjaxdrgphxfchhbq.fz89.alb.azure.com \
  --ttl 300
```

Then remove the hostname from Container Apps so Azure routes that SNI hostname
to Application Gateway for Containers:

```bash
az containerapp hostname delete \
  --resource-group discovery-dojo-rg \
  --name discovery-dojo \
  --hostname dojo.seanmck.dev \
  --yes
```

The target Gateway hostname is:

```text
hjaxdrgphxfchhbq.fz89.alb.azure.com
```

Retain Container Apps during the validation window. To roll back, restore the
CNAME and rebind the saved managed certificate:

```bash
az network dns record-set cname set-record \
  --resource-group seanmckdnsrg \
  --zone-name seanmck.dev \
  --record-set-name dojo \
  --cname discovery-dojo.bravegrass-95b72740.swedencentral.azurecontainerapps.io \
  --ttl 300

az containerapp hostname bind \
  --resource-group discovery-dojo-rg \
  --name discovery-dojo \
  --hostname dojo.seanmck.dev \
  --certificate '<SAVED_CERTIFICATE_ID>'
```

The rollback Container Apps hostname is:

```text
discovery-dojo.bravegrass-95b72740.swedencentral.azurecontainerapps.io
```

## 9. Retire Container Apps

After acceptance:

1. Deploy `infra/main.bicep`; `deployContainerApp` defaults to `false`.
2. Delete the legacy Container App and managed environment.
3. Remove the ACA-only ACR pull identity if unused.
4. Remove PostgreSQL's broad `AllowAzureServices` rule after confirming the explicit AKS rule works and no other consumers depend on it.
5. Delete the temporary `dojo-aks` CNAME.
6. Restore the desired DNS TTL.
