# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What This Is

Discovery Dojo is an AI-powered customer discovery interview simulator. Users practice interviewing AI-generated customer personas and get scored on Teresa Torres' Continuous Discovery framework across 6 dimensions.

## Commands

```bash
# Full dev setup (Docker + DB + migrations + dev server)
npm run dev:full

# Individual commands
npm run dev              # Next.js dev server on :3000
npm run build            # Production build
npm run lint             # ESLint
npm run db:up            # Start PostgreSQL (Docker, port 5433)
npm run db:migrate       # Run Prisma migrations
npm run db:generate      # Regenerate Prisma client
npm run db:studio        # Prisma Studio GUI
```

No test framework is configured yet.

## Architecture

**Stack**: Next.js 16 (App Router) + TypeScript + Tailwind CSS 4 + shadcn/ui + Prisma 7 + PostgreSQL + NextAuth v5 + Claude API

### Core Flow

1. User creates session with scenario + context seed + difficulty → API generates AI persona via Claude
2. User conducts text interview → each message round-trips through Claude conversation prompt
3. User ends session → Claude scores transcript across 6 technique dimensions plus depth → scorecard saved

Three scenarios (`InterviewSession.scenario`): `DISCOVERY` (open problem-space interview), `ESCALATION` (a customer calls after an incident) and `FEATURE_REQUEST` (an existing customer opens by asking for a specific feature; the PM uncovers the need behind it, then writes a closing "reframe" of that need before the debrief).

### Key Directories

- `src/lib/claude/` — Three prompt chains: `persona-prompt.ts` (generation), `conversation-prompt.ts` (roleplay), `scoring-prompt.ts` (evaluation), plus `escalation-*.ts` equivalents for the escalation scenario
- `src/lib/escalation/` — Escalation generation, scoring orchestration, and the temperature marker filter
- `src/components/escalation/` — Brief review page and the brief/RCA panel used during calls
- `src/lib/providers/` — Pluggable STT/TTS/Avatar with factory pattern + stub defaults
- `src/components/session/` — Interview UI (InterviewView, TranscriptPanel, Controls)
- `src/components/debrief/` — Scorecard display (DimensionScore, PersonaReveal, HighlightedMoments)
- `src/types/` — Shared types for sessions (`session.ts`) and scoring (`scoring.ts`)

### API Routes

```
POST   /api/auth/register           # User registration
POST   /api/sessions                # Create session + generate persona
GET    /api/sessions                # List user's sessions
GET    /api/sessions/[id]           # Get session details
POST   /api/sessions/[id]/message   # Send message, get AI response
POST   /api/sessions/[id]/debrief   # Generate scorecard
PUT    /api/sessions/[id]/brief     # ESCALATION: save edits to the brief (SETUP only)
POST   /api/sessions/[id]/regenerate # ESCALATION: new incident + customer from the same seed
POST   /api/sessions/[id]/start     # ESCALATION: start the call (customer's opening line)
POST   /api/sessions/[id]/retake    # ESCALATION: same incident/brief/customer, new session
```

All session routes require auth. Validation uses Zod schemas.

### Database

PostgreSQL 16 via Docker on **port 5433** (not 5432). Prisma schema has 7 models: User, Account, AuthSession, VerificationToken, InterviewSession, Message, Scorecard.

Session status flow: `SETUP` → `ACTIVE` → `COMPLETED`. Discovery sessions are created `ACTIVE`; escalations sit in `SETUP` while the interviewer reviews the brief.

## Critical Patterns

### Prisma 7 (differs from Prisma 5/6)

- Client requires adapter: `new PrismaClient({ adapter: new PrismaPg({...}) })` — never use zero-arg constructor
- Import from `@/generated/prisma/client` — there is no `@prisma/client` barrel export
- Json fields need `JSON.parse(JSON.stringify(obj))` for strict typing when saving

### Middleware

`src/middleware.ts` uses a simple cookie check (`authjs.session-token`), NOT the `auth()` function. This avoids Prisma edge runtime issues. Full auth validation happens in API routes/pages via `auth()`.

### Claude Integration

- Model: `claude-sonnet-4-5-20250514`
- `client.ts` exports `generateStructuredResponse<T>()` (JSON extraction) and `generateConversationResponse()` (multi-turn)
- Persona JSON has 10 fields including `hiddenNeeds`, `contradictions`, `specificStory`
- Difficulty levels (FRIENDLY/REALISTIC/TOUGH) modulate persona openness/resistance

### Scoring

Interviews are untimed by default; users can opt into a timed 15-minute interview (`durationMinutes` = 15, null = untimed). Claude judges the 6 technique dimensions plus which depth layers were reached (specific story, each hidden need, a contradiction); in timed interviews, only layers reached before time ran out count. The arithmetic lives in `src/lib/scoring/depth.ts`, not the prompt: depth score = layers reached vs. `expectedDepthTarget` (80% of the persona's layers when untimed; timed targets also cap at one layer per 7.5 typed or 6 spoken minutes, rounded down, minimum 1). A 15-minute simulation targets two substantive findings, typically a concrete story and an underlying need, not the full backstory. The target uses allotted time, never an early finish. Technique is assessed independently of depth to avoid penalizing missed layers twice; overall = half depth, half technique mean. The legacy `techniqueCeiling` field is 5 on new scorecards; historical scorecards retain their saved caps. Feedback recognizes evidenced strengths and prioritizes one or two concrete next steps.

The private persona is context, not an answer key. Story depth credits any relevant concrete episode elicited by the interviewer, not just `specificStory`. `depth.hiddenNeeds` retains assessments of known needs and may append distinct, evidenced needs discovered outside the profile; their credited count stays capped at the original persona's need count, with exact duplicate names ignored. Practical goals and constraints count without dramatic emotional disclosure. Feature-request interviews still assess the root need and closing reframe.

### Escalation Scenario

`InterviewSession.scenario` is `DISCOVERY` (default), `ESCALATION`, or `FEATURE_REQUEST` (below). In `ESCALATION`, a customer calls after an incident, and the interviewer (PM, EM or AE) explains it and rebuilds trust.

- **Generation** (`src/lib/escalation/generate.ts`): two structured calls. First the incident, brief and a preliminary RCA from the seed (a product area like "Azure VM Scale Sets", or a specific incident) and role, stored in `InterviewSession.brief` (`EscalationBrief`). Then the customer, built from the incident, stored in `persona.escalation`: what they know (never the RCA), five hidden layers (business impact, trust breach, contradiction, personal stakes, real ask), and an opening line.
- **Brief review**: the session page shows `BriefReview` while `SETUP`. The interviewer can edit the offers, don'ts and RCA findings (tagged `SHAREABLE`/`UNCONFIRMED`/`INTERNAL`), regenerate, or join. The brief stays available in the call (`BriefDrawer` in voice, a side panel in text).
- **Temperature**: the persona opens every reply with `{T:n}` (1 calm to 5 furious). `TemperatureMarkerFilter` strips it from the stream before it's shown or voiced, and `Message.temperature` stores it. It's re-added to the conversation history so the persona keeps emitting it.
- **Scoring** (`src/lib/scoring/escalation.ts`, same split as depth.ts: Claude judges, code does arithmetic): depth = the five layers, counted only when the interviewer drew them out (volunteered-and-ignored doesn't count). Five technique dimensions live in `dimensionEvidence` (the six discovery score columns are null). Claude also labels every claim about the cause against the RCA (`MATCHES`/`BEYOND`/`CONTRADICTS`/`DISCLOSES_INTERNAL`); a contradiction or overreach caps "explaining the cause" at 2, an internal disclosure at 3. Temperatures and claims are saved in `Scorecard.scenarioAssessment`.

### Feature Request scenario

- Persona carries `featureRequest` (`src/types/session.ts`): root need, causal chain, the request, why it falls short, a reveal ladder of clues, and the opening line (used as the greeting). Conversation and scoring prompts switch on `persona.featureRequest`, so DISCOVERY prompts are unchanged.
- Generation (`buildFeatureRequestPersonaPrompt`) samples a gap archetype and stakes level in code to avoid clichés. `featureRequestPersonaSchema` property order is deliberate: structured output is generated in order, so need → request keeps the need from being invented to fit the request, and the ladder/opening line come after the story (placed earlier, the model stubbed them with "x"). `toFeatureRequestPersona` folds them back into `featureRequest`.
- Structured output can't enforce non-empty strings; `generateFeatureRequestPersona` (`src/lib/claude/feature-request.ts`) regenerates incomplete personas (up to 3 attempts).
- Scoring adds a `reframe` depth layer (the PM's closing statement, `InterviewSession.reframe`), counted in `scoreDepth` only when present.

### Provider Pattern

STT, TTS, and Avatar providers use a factory that reads `STT_PROVIDER`, `TTS_PROVIDER`, `AVATAR_PROVIDER` env vars. Default is `stub` (no-op). Each provider directory has `index.ts` (factory) and `stub.ts`.

TTS: `TTS_PROVIDER=openai|elevenlabs` both use the browser-side `ServerTTSProvider`, which calls `/api/tts`; the route picks the backend. ElevenLabs voices are matched per persona (gender + age) from the ElevenLabs voice library in `src/lib/elevenlabs/voices.ts` and stored as `persona.elevenLabsVoiceId`.

With `ELEVENLABS_TTS_STREAMING=true`, AUDIO-mode replies skip `/api/tts`: the message route feeds Claude's text into one ElevenLabs WebSocket per reply (`src/lib/elevenlabs/speech-stream.ts`) and streams PCM audio back as extra NDJSON events, played by `StreamingSpeechPlayer` (Web Audio). One generation per reply keeps the accent from drifting between separately synthesized chunks. Replies without a stream (the greeting, or a failed stream) are voiced whole through `/api/tts`.

## Environment

Copy `.env.example` to `.env`. Required vars: `DATABASE_URL`, `AUTH_SECRET`. `ANTHROPIC_API_KEY` needed for Claude features. Provider keys optional (stubs used by default).
