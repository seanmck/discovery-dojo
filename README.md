# Discovery Dojo

Discovery Dojo is an AI-powered customer discovery interview simulator built
with Next.js, Prisma, PostgreSQL, Auth.js, and Claude.

## Development

```bash
cp .env.example .env
npm run dev:full
```

The local PostgreSQL container listens on port `5433`.

## Production deployment

The production application is packaged by `Dockerfile` and deployed to the
`aks-playground` cluster through GitHub Actions and Argo CD:

- `.github/workflows/deploy.yml` builds and pushes immutable Git SHA images.
- `k8s/` contains the Kustomize deployment package.
- `argocd/application.yaml` bootstraps the Argo CD application.
- `infra/aks/README.md` documents Azure prerequisites, private repository
  registration, Gateway TLS, DNS cutover, rollback, and Container Apps
  retirement.

Azure Container Registry and Azure Database for PostgreSQL remain managed by
`infra/main.bicep`; the retired Container Apps module is disabled by default
and can be restored temporarily with `deployContainerApp=true` if needed.
