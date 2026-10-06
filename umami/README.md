# Umami analytics

Self-hosted [Umami](https://umami.is) on `aks-playground`, served at
`https://analytics.seanmck.dev` through its own `umami` Gateway and ALB frontend
(the shared `playground-gateway` https listener is capped at 2 certificates).
Deployed by the `umami` Argo CD application (`argocd/umami-application.yaml`).

One instance serves every app; each app/environment is its own Umami
"website". Discovery Dojo uses `discovery-dojo-prod` and
`discovery-dojo-staging` (IDs in `k8s/overlays/*/configmap-patch.yaml`).

## One-time setup

1. `./infra/aks/provision.sh` — federates the `umami` service account with the
   shared managed identity and creates the `umami` ALB frontend.
2. Create the database on the existing PostgreSQL server (Umami runs its own
   migrations on start):
   `az postgres flexible-server db create -g discovery-dojo-rg -s discovery-dojo-pg -d umami`
2b. Allow-list `pgcrypto` in the server's `azure.extensions` parameter (Umami's
   first migration needs it).
3. Add Key Vault secrets in `seanmck-kv-playground`:
   - `umami-database-url` — `postgresql://USER:PASSWORD@discovery-dojo-pg.postgres.database.azure.com:5432/umami?sslmode=require`
   - `umami-app-secret` — `openssl rand -base64 32`
4. Point the `analytics` CNAME at the `umami` ALB frontend FQDN (`az network alb frontend show`), then apply
   `argocd/umami-application.yaml`.
5. Log in (`admin` / `umami`), **change the password immediately**, then run
   `node scripts/umami-bootstrap-websites.mjs` to register the two websites.

## Access

Umami OSS has no SSO; dashboards use its built-in login and teams. The tracker
(`/script.js`, `/api/send`) must stay publicly reachable. Website IDs are
public by design, so the app sets `data-domains` to the environment's hostname.

## App wiring

The app reads `UMAMI_SCRIPT_URL`, `UMAMI_WEBSITE_ID` and `UMAMI_DOMAINS` at
runtime (`src/components/analytics/UmamiScript.tsx`), so the same image works in
both environments. Unset `UMAMI_WEBSITE_ID` disables tracking. Custom events
(`session_created`, `message_sent`, `debrief_generated`) go through
`trackEvent` in `src/lib/analytics/umami.ts`; never include transcript content
or PII in event data.
