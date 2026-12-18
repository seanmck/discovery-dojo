# Discovery Dojo

Discovery Dojo is a practice space for customer conversations. You interview an
AI-generated customer, then get a scorecard that shows how deep you got and
how well you asked. It is built with Next.js, Prisma, PostgreSQL, Auth.js and
Claude.

## Scenarios

- **Discovery**: an open problem-space interview, scored against Teresa
  Torres' Continuous Discovery techniques. Each persona has a concrete story,
  hidden needs and a contradiction to uncover.
- **Feature request**: an existing customer opens by asking for a specific
  feature. You uncover the need behind the request, then write a closing
  reframe of that need before the debrief.
- **Escalation**: a customer calls after an incident. You play the PM, EM or
  AE. Before the call you review and edit a generated brief and preliminary
  root-cause analysis. On the call you explain what happened and rebuild trust
  while the customer's temperature rises or falls.

Each session also sets:

- **Difficulty**: Friendly, Realistic or Tough. This controls how openly the
  customer shares and how hard they push back.
- **Mode**: text, audio (browser speech recognition plus a generated voice per
  persona) or video (a streaming avatar). Audio and video are behind feature
  flags.
- **Timing**: untimed by default. You can choose a timed 15-minute interview,
  and the depth target scales to the time allowed.

## Scoring

Claude judges the transcript, and code in `src/lib/scoring/` does the
arithmetic. The overall score is half depth and half technique:

- **Depth** counts the layers you drew out (a concrete story, the persona's
  needs, a contradiction, and for feature requests the reframe) against a
  target set by the persona and the time allowed.
- **Technique** scores six discovery dimensions: story-based questions,
  resisting solutioning, following emotional cues, uncovering latent needs,
  question neutrality, and listening and building. Escalations use five
  dimensions of their own and also check each claim you made about the cause
  against the RCA.

The debrief shows the scores with evidence from the transcript, reveals the
persona, and suggests one or two concrete next steps.

## Development

```bash
cp .env.example .env
npm run dev:full   # starts PostgreSQL in Docker, runs migrations, starts Next.js on :3000
```

The local PostgreSQL container listens on port `5433`, not `5432`.

`DATABASE_URL` and `AUTH_SECRET` are required. Claude features need
`ANTHROPIC_API_KEY`. The voice, avatar and portrait providers are optional and
fall back to stubs. `.env.example` lists every setting:

| Setting | Purpose |
| --- | --- |
| `CLAUDE_MODEL`, `CLAUDE_*_MODEL` | Default model, with optional overrides for conversation, persona and scoring |
| `TTS_PROVIDER` | Voice: `stub` (browser speech), `openai` or `elevenlabs` |
| `ELEVENLABS_TTS_STREAMING` | Streams each audio reply over the ElevenLabs WebSocket as Claude writes it |
| `NEXT_PUBLIC_AVATAR_PROVIDER` | `liveavatar` turns on the streaming avatar in video mode |
| `OPENAI_API_KEY` | Persona portraits, and OpenAI voices when that provider is selected |
| `ENABLE_AUDIO_MODE`, `ENABLE_VIDEO_MODE` | Runtime feature flags for the voice and video modes |
| `UMAMI_*` | Optional analytics. Leave `UMAMI_WEBSITE_ID` empty to turn it off |

Other scripts: `npm run lint`, `npm run build`, `npm run db:migrate`,
`npm run db:studio`.

`CLAUDE.md` describes the architecture, the prompt chains and the scoring
rules in more detail.

## Staging and production deployment

The application is packaged once by `Dockerfile`, deployed to staging in the
`aks-playground` cluster, validated, and then promoted to production:

- `.github/workflows/deploy.yml` builds and pushes an image tagged with the
  Git SHA on every push to `main`, then deploys it to staging and validates it.
  It also keeps a standing PR open that promotes the latest validated image to
  production.
- `.github/workflows/validate-production.yml` validates the production
  rollout when that PR is merged. `.github/workflows/promote-production.yml`
  promotes a chosen SHA by hand.
- `k8s/base/` contains shared resources.
- `k8s/overlays/staging/` deploys to `discovery-dojo-staging`.
- `k8s/overlays/production/` deploys to `discovery-dojo`.
- `argocd/` contains the Argo CD applications for staging, production and
  Umami.
- `umami/` is the self-hosted Umami analytics instance; see
  `umami/README.md`.
- `infra/aks/README.md` documents the Azure prerequisites, private repository
  registration, GitHub environments, Gateway TLS and environment secrets.

Azure Container Registry and Azure Database for PostgreSQL are still managed by
`infra/main.bicep`. The retired Container Apps module is off by default. If
needed, you can turn it back on temporarily with `deployContainerApp=true`.
