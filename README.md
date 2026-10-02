# Discovery Dojo

Discovery Dojo is an AI-powered customer discovery interview simulator built
with Next.js, Prisma, PostgreSQL, Auth.js, and Claude.

## Development

```bash
cp .env.example .env
npm run dev:full
```

The local PostgreSQL container listens on port `5433`.

## Staging and production deployment

The application is packaged once by `Dockerfile`, deployed to staging in the
`aks-playground` cluster, validated, and then promoted to production:

- `.github/workflows/deploy.yml` builds and pushes immutable Git SHA images.
- `k8s/base/` contains shared resources.
- `k8s/overlays/staging/` deploys to `discovery-dojo-staging`.
- `k8s/overlays/production/` deploys to `discovery-dojo`.
- `argocd/` contains the staging and production Argo CD applications.
- `infra/aks/README.md` documents Azure prerequisites, private repository
  registration, GitHub environments, Gateway TLS, and environment secrets.

Azure Container Registry and Azure Database for PostgreSQL remain managed by
`infra/main.bicep`; the retired Container Apps module is disabled by default
and can be restored temporarily with `deployContainerApp=true` if needed.
