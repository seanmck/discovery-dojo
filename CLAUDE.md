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

Two scenarios (`InterviewSession.scenario`): `DISCOVERY` (open problem-space interview) and `FEATURE_REQUEST` (an existing customer opens by asking for a specific feature; the PM uncovers the need behind it, then writes a closing "reframe" of that need before the debrief).

### Key Directories

- `src/lib/claude/` — Three prompt chains: `persona-prompt.ts` (generation), `conversation-prompt.ts` (roleplay), `scoring-prompt.ts` (evaluation)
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
```

All session routes require auth. Validation uses Zod schemas.

### Database

PostgreSQL 16 via Docker on **port 5433** (not 5432). Prisma schema has 7 models: User, Account, AuthSession, VerificationToken, InterviewSession, Message, Scorecard.

Session status flow: `SETUP` → `ACTIVE` → `COMPLETED`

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

Interviews are untimed by default; users can opt into a timed 15-minute interview (`durationMinutes` = 15, null = untimed). Claude judges the 6 technique dimensions plus which depth layers were reached (specific story, each hidden need, a contradiction); in timed interviews, only layers reached before time ran out count. The arithmetic lives in `src/lib/scoring/depth.ts`, not the prompt: depth score = layers reached vs. layers expected (80% of the persona's layers; 60% for timed text, since typing is slower); each technique dimension is capped at `floor(depth) + 1`; overall = half depth, half technique mean.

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
