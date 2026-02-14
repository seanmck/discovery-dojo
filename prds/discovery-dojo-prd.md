# 🥋 Discovery Dojo — Product Requirements Document

**A flight simulator for product managers.** Practice customer discovery interviews with AI-powered simulated customers who score your technique afterward.

| Field | Detail |
|-------|--------|
| Version | 1.0 — Draft |
| Date | February 13, 2026 |
| Author | [Your Name] |
| Status | Proposal |
| Audience | Product, Engineering, Design |

---

## 1. Overview

### 1.1 Problem Statement

Customer interviewing is the most important skill a product manager can have, yet there is almost no way to practice it. Most PMs conduct only 2–4 interviews per month, and there is no feedback mechanism to improve their technique. Bad interviews lead to bad product decisions, but the cost of a poorly-run interview is invisible — you never know what you failed to learn.

Teresa Torres' Continuous Discovery framework identifies specific, teachable interviewing techniques (story-based questioning, resisting solutioning, following emotional cues) that dramatically improve interview quality. But reading about these techniques is not the same as internalizing them. PMs need reps.

### 1.2 Solution

Discovery Dojo is a web application that lets product managers practice customer discovery interviews against AI-simulated customers. Each session features a randomized customer persona with hidden needs, delivered through real-time voice conversation (with an optional photorealistic video avatar). After the interview, the PM receives a detailed scorecard with dimension-by-dimension ratings, a reveal of the customer's hidden needs, and specific moment-by-moment coaching feedback.

### 1.3 Key Differentiators

- **Blind practice:** The PM does not see the customer's persona, hidden needs, or difficulty profile. Everything must be uncovered through good questions.
- **Structured scoring rubric:** Six dimensions mapped to established discovery best practices, scored 1–5 with specific evidence from the conversation.
- **Audio or video mode:** Users choose per-session whether they want audio-only (phone call feel) or a photorealistic video avatar (video call feel).
- **Randomized personas:** Every session is a different customer with different needs, personality traits, and difficulty level. No two sessions are alike.
- **Moment-level coaching:** The debrief doesn't just give scores — it cites specific exchanges, explains what worked and what didn't, and suggests better alternatives.

---

## 2. Target Users

### 2.1 Primary: Product Managers

Individual contributors and senior PMs who conduct (or should be conducting) regular customer discovery interviews. They know they should be better at this but have no safe way to practice. Includes PMs at companies adopting continuous discovery practices.

### 2.2 Secondary: PM Enablement & L&D Teams

Heads of Product, Directors of PM Practice, and L&D teams responsible for onboarding and upskilling PMs. They need scalable training that goes beyond workshops and slide decks. They care about measurable improvement over time across a team.

### 2.3 Tertiary: UX Researchers & Designers

Practitioners who also conduct discovery interviews but may have different baseline skill levels. The rubric and coaching apply equally to their work.

> **PERSONA SNAPSHOT**
>
> Jamie is a PM at a mid-stage SaaS company. They read Continuous Discovery Habits six months ago and started doing weekly customer interviews. But they suspect they're leading the witness and jumping to solutions too fast. They have no one to tell them. Their manager gives feedback on strategy, not interview mechanics. Jamie wants to get better but doesn't know how.

---

## 3. User Experience

### 3.1 Session Flow

A single practice session follows a three-phase structure:

#### Phase 1: Setup (30–60 seconds)

The PM opens the app and configures three parameters before starting:

- **Context seed (free-form text):** An open text field where the PM describes the product, domain, or scenario they want to practice against. This can be as brief as "B2B project management tool" or as detailed as "We're building a compliance automation platform for mid-market fintech companies. Our users are typically risk and compliance officers who currently manage audits in spreadsheets. We're exploring whether document version control is a real pain point." The system uses whatever is provided to ground the persona generation — more detail produces a more targeted customer, while less detail gives Claude more creative latitude. A few starter prompts are shown as clickable examples for first-time users, but there is no dropdown or constrained selection.
- **Difficulty:** Friendly (open and specific), Realistic (polite but guarded), or Tough (vague, gives socially desirable answers, agrees with leading questions).
- **Interview mode:** Audio Only or Video Avatar. This choice is made per session and affects cost, latency, and visual experience. Audio-only is the default.

The PM clicks "Start Interview." The system generates a randomized persona (invisible to the PM), selects a random avatar (if video mode), and initializes the session.

#### Phase 2: Live Interview (10–30 minutes)

The PM conducts the interview using their voice. The simulated customer responds conversationally in character, following the persona's traits and rules. Key behaviors:

- The customer answers naturally, not helpfully. Vague questions get vague answers.
- Leading questions receive easy agreement (mimicking real customer behavior).
- Story-based questions about specific past experiences unlock rich, detailed responses.
- Hidden needs are only surfaced if the PM asks genuinely good follow-up questions.
- The customer may contradict themselves slightly, go on tangents, or say "I don't know."

A live transcript scrolls in a sidebar panel. An optional coaching hint can be toggled on/off, providing lightweight real-time suggestions (e.g., "She mentioned her director's reaction. That thread might be worth pulling on.").

#### Phase 3: Debrief (generated in ~10 seconds)

The PM clicks "End & Debrief." The system sends the full transcript plus the hidden persona to Claude for analysis. The debrief screen shows:

1. Overall score (1–5 average) with a narrative summary.
2. Six dimension scores with evidence-based explanations (see Scoring Rubric below).
3. Persona reveal — the full customer profile including the hidden needs the PM was trying to uncover.
4. Highlighted moments — 2–3 specific exchanges called out as Good Question, Missed Opportunity, or Leading/Flawed Question, each with an explanation and a suggested better alternative.
5. Optionally: an opportunity solution tree extraction showing what opportunities a PM could map from this interview.

---

## 4. Audio vs. Video Mode

Users choose their interview mode on a per-session basis. Both modes use the same persona generation, conversation engine, and scoring. The difference is the presentation layer.

| Dimension | Audio Only | Video Avatar |
|-----------|-----------|-------------|
| Experience | Phone call feel. PM hears a voice responding. | Video call feel. PM sees a photorealistic talking head with lip sync and facial expressions. |
| Latency | Faster. Fewer hops in the pipeline (no video rendering). | Slightly slower. Adds HeyGen avatar rendering step. |
| Cost per 30 min | ~$0.55 | ~$3.55 |
| Infrastructure | Browser mic → ASR → Claude → TTS → browser speaker | Browser mic → ASR → Claude → TTS → HeyGen avatar → video stream to browser |
| Best for | Daily practice reps, mobile use, low-bandwidth environments | Demos, onboarding, immersive practice, presentation settings |
| Dependencies | ASR provider, Claude API, TTS provider | All of the above + HeyGen LiveAvatar API (Custom mode) |

> **DESIGN PRINCIPLE**
>
> Audio-only should feel like a first-class experience, not a degraded version of video mode. The UI should adapt: in audio mode, the avatar area is replaced with an ambient waveform visualization and the customer's name/role. The interaction quality is identical.

---

## 5. Scoring Rubric

Each interview is scored across six dimensions on a 1–5 scale. These dimensions are derived from Teresa Torres' Continuous Discovery framework and established qualitative research interviewing best practices.

| Dimension | What 5/5 Looks Like | Common Failure Mode |
|-----------|-------------------|-------------------|
| Story-Based Questions | Consistently asks about specific past experiences ("Tell me about the last time…") rather than hypotheticals or opinions. | Asking "Would you use a feature that…" or "What do you think about…" |
| Resisting Solutioning | Explores the problem space fully without jumping to features, fixes, or ideas. Stays in the "why" and "what happened." | Suggesting solutions mid-interview. "What if we built a dashboard that…" |
| Following Emotional Cues | Notices frustration, excitement, hesitation, or sarcasm and digs in with follow-ups. | Ignoring emotional language and moving to the next scripted question. |
| Uncovering Latent Needs | Gets past surface complaints to the deeper underlying need, desire, or fear. | Accepting the presenting problem at face value without exploring why it matters. |
| Question Neutrality | Asks open-ended questions that don't telegraph a "right" answer. | Leading questions: "Don't you think it would be better if…" |
| Listening & Building | Follow-up questions reference what the customer actually said and build on it organically. | Marching through a pre-planned script regardless of what the customer reveals. |

The overall score is the average of the six dimensions. Scores are stored per session and displayed as a trend line in the PM's history view.

---

## 6. Persona Generation

Each session begins with Claude generating a randomized customer persona. The persona is grounded in the PM's free-form context seed and shaped by the selected difficulty level, but is otherwise unpredictable. The PM never sees the persona until the debrief.

### 6.1 Context Seed

The PM's free-form text input is passed directly into the persona generation prompt as grounding context. Claude uses it to determine the product domain, customer type, and problem space, then invents a specific person within that space. The seed can range from a single phrase to multiple paragraphs:

- **Minimal seed:** "B2B HR software." Claude has wide latitude to invent the customer role, company context, and pain points.
- **Moderate seed:** "We're building a developer API for payment processing. Our users are engineers at e-commerce startups integrating payments for the first time." Claude constrains the customer to this world but still randomizes the specific person and hidden needs.
- **Detailed seed:** "Our product is an AI-powered legal document review tool for in-house counsel at mid-market companies. We've heard complaints about slow turnaround but we suspect the real issue is confidence in the AI's accuracy. Our users are typically 5–15 years into their legal career." Claude uses all of this to create a highly specific, realistic persona — but still does not simply parrot the PM's hypothesis back to them.

A key prompt engineering constraint: even when the PM's seed describes a suspected pain point, the generated persona should not automatically confirm it. The persona may or may not share that pain point — the PM must still discover what's true through good questions.

### 6.2 Persona Components

- **Demographics & context:** Name, role, company type, tenure, team size, day-to-day responsibilities.
- **Surface needs (2–3):** Complaints and requests the customer will readily volunteer. These are the "presenting problems."
- **Hidden needs (1–2):** Deeper underlying desires, fears, or motivations the customer will not mention unless the PM asks genuinely good questions. This is the opportunity space.
- **A specific story:** A concrete recent experience with details (names, dates, what happened, how they felt) that the customer can tell if prompted with story-based questions.
- **Interview personality:** Behavioral traits that affect the conversation — chatty vs. terse, abstract vs. specific, tendency to give socially desirable answers, level of trust with interviewer.
- **Contradictions & texture:** Small realistic inconsistencies, opinions, things they're slightly embarrassed about. Makes the persona feel human rather than archetypal.

### 6.3 Difficulty Modifiers

- **Friendly:** Customer is forthcoming, gives specific answers, and will hint at deeper needs with moderate prompting.
- **Realistic:** Customer is polite but guarded. Gives the job-description version of themselves. Requires story-based questions to open up. Agrees with leading questions.
- **Tough:** Customer speaks in abstractions, gives socially desirable answers, avoids specifics, and is skeptical of the interviewer's intent. Hidden needs require sustained, skilled questioning to surface.

---

## 7. Technical Architecture

### 7.1 System Components

| Component | Technology | Role |
|-----------|-----------|------|
| Frontend | Next.js / React web app | Session UI, avatar video stream, transcript display, scorecard rendering. Connects to HeyGen SDK for video mode. |
| Orchestrator | Node.js or Python backend | Session lifecycle management. Routes messages between ASR, Claude, TTS, and HeyGen. Stores transcripts. |
| LLM | Claude API (Sonnet 4.5) | Three jobs: (1) generate persona at session start, (2) play the customer in-character, (3) score and critique the interview at debrief. |
| Avatar (video mode) | HeyGen LiveAvatar API, Custom mode | Photorealistic talking head with lip sync. Receives TTS audio, renders animated video, streams to frontend via WebRTC. |
| Speech-to-Text | Deepgram Nova-2 or similar | Converts PM's spoken questions into text for Claude. Needs low latency and conversational accuracy. |
| Text-to-Speech | ElevenLabs or Azure TTS | Converts Claude's text responses into natural speech. Voice selection should match avatar appearance (video) or be plausibly human (audio). |
| Storage | PostgreSQL + object storage | Session metadata, transcripts, scores, persona records. Object storage for audio recordings if saved. |

### 7.2 Session Sequence

The end-to-end latency target from PM finishing a question to avatar beginning to respond is under 2 seconds for audio mode and under 3 seconds for video mode.

1. PM speaks into browser microphone.
2. Audio chunk is streamed to ASR provider for real-time transcription.
3. Transcribed text is appended to conversation history and sent to Claude API with the persona system prompt.
4. Claude's response text is streamed to TTS provider for audio synthesis.
5. **Audio mode:** synthesized audio plays directly in browser. **Video mode:** audio is sent to HeyGen, which renders the avatar speaking and streams video back to the browser.
6. Exchange is appended to the stored transcript.
7. Loop repeats until PM ends the session.
8. On debrief: full transcript + persona sent to Claude with the scoring system prompt. Scorecard is rendered in the frontend.

---

## 8. Cost Model

### 8.1 Per-Session Cost (30 Minutes)

| Component | Audio Only | Video Avatar | Notes |
|-----------|-----------|-------------|-------|
| HeyGen LiveAvatar | $0.00 | $3.00 | Custom mode: 1 credit/min at $0.10/credit |
| Claude API (Sonnet) | $0.30 | $0.30 | Persona gen + ~50 exchanges + critique |
| Speech-to-Text | $0.10 | $0.10 | ~15 min of PM speech at ~$0.007/min |
| Text-to-Speech | $0.15 | $0.15 | ~15 min of avatar speech |
| **Total** | **$0.55** | **$3.55** | |

### 8.2 Monthly Cost at Scale

| Scenario | Audio Only | Video Avatar |
|----------|-----------|-------------|
| 1 PM, 2 sessions/week (15 min each) | ~$4/mo | ~$28/mo |
| 1 PM, 2 sessions/week (30 min each) | ~$5/mo | ~$32/mo |
| Team of 10, weekly 15-min sessions | ~$22/mo | ~$142/mo |
| Team of 10, weekly 30-min sessions | ~$22/mo | ~$142/mo |
| L&D program, 50 PMs, monthly session | ~$28/mo | ~$178/mo |

> **PRICING IMPLICATION**
>
> At these COGS, audio-only sessions could be offered as part of a $20–$30/month individual subscription with healthy margins. Video sessions could be a premium tier or charged per-session as an add-on. The ~6x cost difference between modes justifies the per-session mode selection rather than a blanket account-level setting.

---

## 9. MVP Scope

### 9.1 In Scope (V1)

- Single-player practice sessions with randomized AI personas.
- Audio-only mode as the default experience.
- Video avatar mode as an opt-in per-session upgrade.
- Per-session configuration: context seed (free-form text), difficulty (3 levels), duration (10/15/30 min), and mode (audio/video).
- Real-time voice conversation with live transcript sidebar.
- Post-interview debrief: 6-dimension scorecard, persona reveal, 2–3 highlighted moments with coaching.
- Session history with score trend over time.
- User accounts with email/password or SSO.

### 9.2 Out of Scope (Future)

- Team dashboards and manager views (V2).
- Real-time coaching hints during the interview (V2 — toggleable, off by default).
- Opportunity solution tree extraction from interview (V2).
- Custom persona upload (let PMs define specific customer profiles to practice against).
- Pair/observer mode (one PM interviews, another watches and compares notes).
- Integration with note-taking tools (Dovetail, EnjoyHQ, Notion).
- Mobile app (web-first, mobile-responsive as V1).
- Multiplayer/facilitated workshop mode.
- Voice cloning for more diverse avatar voices.
- Assumption testing mode ("Based on my questions, what assumptions was I operating under?").

---

## 10. Success Metrics

### 10.1 Engagement

- **Sessions per user per week:** Target ≥ 1. Indicates the product is forming a practice habit.
- **Session completion rate:** Target ≥ 80%. PMs who start an interview should finish and view the debrief.
- **Return rate:** Target ≥ 60% of users complete a second session within 14 days of their first.

### 10.2 Learning Outcomes

- **Score improvement:** Average score should increase over a user's first 5 sessions. If scores are flat, the coaching feedback isn't landing.
- **Dimension-specific improvement:** Users should show measurable improvement in their weakest dimensions over time.
- **Hidden need discovery rate:** Percentage of sessions where the PM successfully uncovers at least one hidden need. Target ≥ 40% by session 5.

### 10.3 Business

- **Mode split:** Track audio vs. video usage to inform pricing tiers and infrastructure investment.
- **Team adoption:** Number of organizations with 3+ active users (signals team/L&D use case).
- **NPS:** Target ≥ 50. This is a product people should actively recommend to PM peers.

---

## 11. Risks & Mitigations

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| LLM breaks character or becomes too helpful | High | High | Extensive prompt engineering with guardrails. Automated testing of persona fidelity across difficulty levels. Fallback detection if responses are out of character. |
| Latency too high for natural conversation | Medium | High | Audio-only mode as default reduces hops. Streaming ASR and TTS. Measure and optimize each segment. Set user expectation with brief loading indicator. |
| HeyGen API instability during live sessions | Medium | Medium | Graceful fallback to audio-only if video stream fails. Session state preserved so no data is lost. Pre-session connection test. |
| Scoring feels arbitrary or unfair | Medium | High | Ground every score in specific transcript evidence. Allow users to view the full scoring rationale. Iterate on rubric based on user feedback. |
| PMs don't return after first session | Medium | High | Optimize first-session experience. Show clear improvement trajectory. Weekly email/notification nudges. Team accountability features in V2. |
| Cost of video mode limits adoption | Low | Medium | Audio-only as the default and primary experience. Video mode positioned as premium/optional. Monitor mode split data to inform pricing. |

---

## 12. Open Questions

- **Should the coaching hints during the interview be in V1 or V2?** They add value for beginners but might feel like training wheels for experienced PMs. Could default to off with a toggle.
- **What LLM for video mode?** HeyGen's built-in Full mode uses GPT-4o mini. Custom mode lets us use Claude but requires more infrastructure. Recommendation: Custom mode for consistency across both modes, but validate latency.
- **How to handle the "introduce yourself" moment?** Testing shows LLMs tend to volunteer their challenges too early in conversation. Prompt engineering has improved this but may need ongoing tuning per model version.
- **Session recording and playback?** Valuable for self-review and team coaching, but adds storage costs and privacy considerations. Leaning toward V2.
- **Context seed length and guidance?** The free-form seed field has no hard limit, but very long inputs increase persona generation token cost and latency. Should we set a soft character limit with guidance (e.g., "1–3 sentences is ideal, but you can add more detail if you want a more specific customer")? Or let the field be unbounded and handle it in prompt engineering?
- **Pricing model?** Flat monthly subscription with unlimited audio sessions + N video sessions per month? Or usage-based? The cost model above informs this but the pricing strategy needs market testing.

---

*End of Document*
