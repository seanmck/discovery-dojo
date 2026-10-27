import type { Difficulty, PersonaGender } from "@/types/session";

function pick<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

// Generate a random name hint to avoid repetitive persona names
function nameGuidance(): { text: string; gender: PersonaGender } {
  const nameOrigins = [
    "East Asian", "South Asian", "West African", "East African",
    "Northern European", "Southern European", "Eastern European",
    "Latin American", "Middle Eastern", "Southeast Asian",
    "Caribbean", "Pacific Islander", "Central Asian", "Indigenous American",
  ];
  const nameHint = pick(nameOrigins);
  const gender: PersonaGender = Math.random() < 0.5 ? "male" : "female";
  return {
    text: `Name guidance: Generate a ${gender} name with ${nameHint} cultural origins. Avoid common AI-default names like "Marcus Chen" or "Sarah Johnson" — be creative and specific.`,
    gender,
  };
}

function voiceFieldGuidance(difficulty: Difficulty): string {
  return `- voiceId: pick the voice whose base timbre best fits this persona's age and gender (delivery/tone is set separately)
- voiceInstructions: one or two sentences directing how this persona SOUNDS when speaking aloud (for a text-to-speech engine). Cover (a) tone/disposition matching their personality and how open vs. guarded/impatient they are at the ${difficulty} difficulty — including how they regard the interviewer, which can range from wary of anyone representing a vendor to genuinely glad to talk directly with the product team (especially existing or enthusiastic users) — and (b) any emotional coloring from their situation — mild frustration, enthusiasm, weariness, skepticism. Describe tone, emotion, pacing, and energy only; do NOT specify an accent. Examples: "Warm and unhurried, genuinely enthusiastic to talk to the product team, happy to ramble." / "Measured and matter-of-fact, mildly distracted." / "Clipped and a little impatient, with suppressed frustration about the recurring problem."
- voiceDescriptors: 2-3 single lowercase words describing this persona's natural speaking voice, used to match a voice from a library — e.g. "warm", "calm", "upbeat", "casual", "confident", "deep", "soft", "raspy", "crisp", "relaxed". Describe the voice itself, not their mood in this interview.
- upbringing: one or two sentences on where they grew up, where they live and work now, and any other languages or major moves (e.g. "Raised in Fremont, CA by parents from Hyderabad; Telugu at home, English everywhere else." / "Grew up in Bangalore, moved to Austin for work eight years ago."). It need not match the name's cultural origin — many people with such names grew up in the US, UK, or elsewhere — but it must be a realistic life story for this person.
- voiceAccent: the accent this person would plausibly have given their upbringing (not their name or looks). Someone raised in the US sounds "american" even with a South Asian or Latin American name; choose a non-local accent only when the upbringing supports it (e.g. grew up in Bangalore → "indian", raised in Lagos → "african"). Make sure the upbringing, name, and accent form a believable combination.`;
}

export function buildPersonaGenerationPrompt(
  contextSeed: string,
  difficulty: Difficulty
): { system: string; user: string; gender: PersonaGender } {
  const difficultyGuidance = {
    FRIENDLY: `
This persona should be relatively open and willing to share. They:
- Volunteer some information without being asked
- Respond warmly to most questions
- Still have hidden needs, but give hints when asked good questions
- Are generally cooperative and engaged`,
    REALISTIC: `
This persona should behave like a typical interview subject. They:
- Answer direct questions but don't volunteer extra information
- May go off on tangents about their day-to-day frustrations
- Have hidden needs that only emerge through skilled follow-up
- Give vague answers to vague questions
- May agree with leading questions even if it's not their true opinion`,
    TOUGH: `
This persona should be a challenging interview subject. They:
- Are busy and slightly impatient
- Give short, surface-level answers to generic questions
- Only open up when the interviewer demonstrates genuine understanding
- Actively resist leading questions and push back
- Have deep hidden needs that require expert-level interviewing to uncover
- May contradict themselves if the interviewer doesn't listen carefully`,
  };

  const system = `You are a persona generator for customer discovery interview practice. Your job is to create realistic, detailed customer personas that will be used by an AI to role-play during practice interviews.

CRITICAL RULES:
1. The persona must feel like a real person with a specific story, not a generic archetype.
2. Hidden needs must be genuinely different from surface needs — underlying goals, constraints, or motivations the person may not articulate initially. Practical needs like predictable handoffs or less repetitive work are as valid as personal stakes; don't make every need a secret fear or status concern.
3. The persona's specific story should include concrete details: dates, product names, team sizes, dollar amounts where relevant.
4. Contradictions should be subtle and realistic — things a real person might say that seem inconsistent.
5. Even if the context seed hints at a specific pain point, the persona MAY OR MAY NOT have that pain point. Real customers don't always confirm your hypotheses.
6. The persona should have opinions and preferences that go beyond the context seed.
7. Give them a working life with several experiences worth exploring, not one dramatic incident that unlocks everything. Routine friction, successful work, and modest trade-offs are valid; do not manufacture a crisis or an emotional confession.

${difficultyGuidance[difficulty]}

Respond with ONLY a JSON object matching this exact structure (no markdown, no explanation):`;

  const name = nameGuidance();

  const user = `Create a detailed customer persona for a discovery interview practice session.

Context: "${contextSeed}"
Difficulty: ${difficulty}

${name.text}

Field guidance:
- personality: 3 traits
- surfaceNeeds: what they'd say they need if asked directly
- hiddenNeeds: distinct underlying goals, constraints, or motivations they may not articulate initially; don't tie them all to one incident
- specificStory: one detailed example from their recent work (2-3 paragraphs with concrete details), not the only worthwhile experience they have
- contradictions: subtle inconsistencies in their viewpoint
- backgroundDetails: their work environment, team, recent changes, and a couple of other plausible experiences an interviewer could explore
- communicationStyle: how they talk — formal/casual, verbose/terse, emotional/analytical
${voiceFieldGuidance(difficulty)}`;

  return { system, user, gender: name.gender };
}

/**
 * Ways a prescriptive request can miss the need behind it. One is sampled per
 * session so scenarios don't all collapse into the same few clichés.
 */
export const GAP_ARCHETYPES = [
  {
    id: "symptom-not-cause",
    label: "Symptom, not cause",
    description: "the request treats a symptom; the cause sits upstream of it",
    example: "a bulk-delete button ← an import keeps creating duplicates",
  },
  {
    id: "someone-elses-need",
    label: "Someone else's need",
    description: "the request really serves another person or team (a boss, finance, security, a client)",
    example: "a new report ← the boss's monthly board slide",
  },
  {
    id: "trust-gap",
    label: "Trust gap",
    description: "they don't trust the system, or the people using it, to have done the thing; the request is a way to check",
    example: "notifications ← not believing the automation actually ran",
  },
  {
    id: "automating-a-workaround",
    label: "Automating a workaround",
    description: "the request automates a workaround they built around a deeper gap",
    example: "a webhook ← a manual handoff to another team",
  },
  {
    id: "competitor-anchoring",
    label: "Competitor anchoring",
    description: "they saw a feature elsewhere and assume it would fix their problem; one specific outcome is what they're after",
    example: "\"Competitor X has Y\" ← one outcome Y seemed to promise",
  },
  {
    id: "edge-case-generalized",
    label: "One case, generalized",
    description: "one client's, project's, or situation's special requirement, generalized into a product feature",
    example: "custom fields ← one big client's contractual requirement",
  },
  {
    id: "proving-value",
    label: "Proving value",
    description: "they need to show results or justify spend or headcount to someone above them",
    example: "usage stats ← defending the renewal to a new CFO",
  },
  {
    id: "wrong-layer",
    label: "Wrong layer",
    description: "the real problem is a process, policy, or organizational constraint; the request is the product-shaped thing they can ask a vendor for",
    example: "a higher limit ← a seven-week approval process for new resources",
  },
] as const;

/** How much is riding on the problem. Sampled so not every request comes from a crisis. */
export const STAKES_LEVELS = [
  {
    id: "mild-annoyance",
    label: "Mild, recurring annoyance",
    description: "it wastes time or causes friction every week; nothing has blown up, nobody senior is asking about it, and no money or customer is at risk",
  },
  {
    id: "costly-incident",
    label: "Costly incident",
    description: "something visibly went wrong once and they don't want a repeat",
  },
  {
    id: "pressure-from-above",
    label: "Pressure from above",
    description: "a boss, exec, or another team is asking them for something and they're on the hook",
  },
] as const;

export type GapArchetypeId = (typeof GAP_ARCHETYPES)[number]["id"];
export type StakesId = (typeof STAKES_LEVELS)[number]["id"];

export function buildFeatureRequestPersonaPrompt(
  contextSeed: string,
  difficulty: Difficulty,
  requestSeed?: string
): {
  system: string;
  user: string;
  gender: PersonaGender;
  sampledArchetype: GapArchetypeId;
  sampledStakes: StakesId;
} {
  const attachmentGuidance = {
    FRIENDLY: `
This customer holds their request loosely. They:
- Are glad to talk to the product team and volunteer context
- Give clues readily to decent questions
- Happily drop the request once they feel understood, though they still mention their near-term reason for it`,
    REALISTIC: `
This customer behaves like a typical customer with a request. They:
- Answer what's asked but don't volunteer extra information
- Steer back to their request a couple of times
- Give the decisive clue only to a story-based question about a specific time
- Agree with leading questions or solution pitches politely, without really buying in`,
    TOUGH: `
This customer is busy and attached to their request. They:
- Want a yes, a no, or a timeline, and press for one
- Get a little defensive at bare "why?" questions
- Push back on alternatives pitched before the interviewer understands their situation
- Give the decisive clue only after sustained, specific questioning that shows genuine understanding`,
  };

  const system = `You are a scenario generator for customer interview practice. You create a realistic existing customer who comes to a product manager asking for a specific feature, together with the real need underneath that request. An AI will role-play the customer, and a PM will practice uncovering the need without committing to, arguing against, or pitching alternatives to the request.

BUILD THE SCENARIO BACKWARDS, in this order:
1. Start from the customer's real situation and root need: the outcome they're actually after, who is affected, and why it matters now.
2. Trace the causal chain: the underlying constraint or event → the workaround or pain they live with → the specific time it bit them → the solution they imagined from where they sit.
3. Only then write the request: the concrete, prescriptive feature a real customer would ask for, given what they can see.
4. Write why the request falls short: what would still be broken if the PM shipped exactly what was asked.

CRITICAL RULES:
1. The gap must be material. The request may ease the surface symptom, but the root need must stay unmet even if the PM ships exactly what was asked. Check the story: if the requested feature had existed, would it have fully prevented the problem? If so, change the need or the story. The better directions must be meaningfully different from the request, not a nicer version of it.
2. The need must not be guessable. A PM who hears only the opening line and the first clue, or who asks "why do you want that?", must not be able to name the root need. First list the needs an experienced PM in this product area would reflexively assume behind feature requests (visibility, an audit trail, cost attribution, "they don't trust the automation", and so on). The root need is not one of those, and not the obvious one-step generalization of the request ("halt the upgrade on single replicas" ← "know what will break"). It sits a level further down: who the outcome is really for, what is really at stake, or what constraint really forces the request, something a PM would only learn from this customer's story. A pair like "export to Excel ← they need to make reports" is a failure.
3. The request isn't silly. The customer genuinely believes it's the answer, it would help somewhat, and they have a real near-term reason to still want it even after the need is understood.
4. The customer is a real person with a specific story: concrete dates, names, numbers, systems, and team sizes. Domain details must be accurate; practitioners will notice anything wrong. Don't ask for a feature that mainstream products in this category have long shipped (unless the PM supplied the request), and avoid version-specific claims (which release removed or added what) unless you're certain.
5. Match the stakes level exactly, and keep the whole story at that level. A mild annoyance means no incident, no outage, no revenue or renewal at risk, and no exec escalation: just recurring friction that adds up.
6. Avoid the requests every generator reaches for ("export to Excel/CSV", "a Slack integration", "a dashboard", "dark mode", "an API") unless the PM supplied that request.
7. Hide the need behind the right questions:
   - requestedFeature is the feature only, with no "so that…" clause explaining the purpose.
   - The opening line states the request with at most the shallow customerRationale. It never mentions the incident, the deadline, the regulation, or the people whose need it really is.
   - Clue 1 is the shallow rationale with a little color. Like the opening line, it names no incident, stakeholder, deadline, or regulation.
   - Clue 2 may describe what happened at a surface level, but not why.
   - The decisive detail that exposes the root need comes no earlier than clue 3.
   - Each clue names the kind of question that earns it, such as "asking for the story of the last time X happened" or "asking who else is involved". A bare "why?" never earns the decisive clue.
8. The customer does not have abstract words for their root need. Clues are facts and events the customer would say, never interpretations of their own need ("what I really want is visibility…"); the PM has to do the synthesis.
9. Fill every field with real content. Never leave a field empty or write a placeholder.

${attachmentGuidance[difficulty]}

Respond with ONLY a JSON object matching this exact structure (no markdown, no explanation):`;

  const name = nameGuidance();
  const archetype = pick(GAP_ARCHETYPES);
  const stakes = pick(STAKES_LEVELS);
  const archetypeList = GAP_ARCHETYPES.map((a) => `"${a.id}" (${a.description})`).join("; ");

  const request = requestSeed?.trim();
  const requestLine = request
    ? `Request the PM keeps hearing: "${request}". The customer asks for this, phrased in their own words and specific to their situation.`
    : `Request: invent one that fits the product and this customer. Make it specific and prescriptive.`;
  const archetypeLine = request
    ? `Gap type: prefer "${archetype.id}": ${archetype.description} (for illustration only, don't reuse: ${archetype.example}). If it doesn't plausibly fit the request, use the best fit from: ${archetypeList}. Record the one you used in featureRequest.gapArchetype.`
    : `Gap type: "${archetype.id}": ${archetype.description} (for illustration only, don't reuse: ${archetype.example}).`;

  const user = `Create a feature-request scenario for interview practice.

Product (the PM's product; this customer already uses it): "${contextSeed}"
${requestLine}
Difficulty: ${difficulty}

${archetypeLine}
Stakes: "${stakes.id}": ${stakes.description}.

${name.text}

Field guidance:
- personality: 3 traits
- backgroundDetails: their work environment, team, how they use the product, recent changes
- featureRequest.gapArchetype: the gap type you used
- featureRequest.stakes: the stakes level, exactly as given
- featureRequest.reflexiveNeeds: 2-4 needs an experienced PM in this product area would assume behind a request like this one; the root need must go beyond them
- featureRequest.rootNeed: summary (one plain sentence about their situation, not a solution), whoIsAffected, desiredOutcome, whyNow (what changed recently that makes this matter now)
- featureRequest.causalChain: 3-6 steps from the underlying constraint to the request
- featureRequest.requestedFeature: the concrete feature they ask for, in one line, with no "so that…" clause
- featureRequest.customerRationale: what they say when simply asked why they want it: true, but shallow
- featureRequest.whyRequestFallsShort: what would still be broken if the PM shipped exactly the request
- featureRequest.nearTermReason: why they'd still want the request even once the real need is understood
- featureRequest.betterDirections: 2-3 solution directions that would serve the root need better
- hiddenNeeds: exactly 3, phrased as their situation rather than a solution: the root need first, then one supporting need, then the why-now driver
- surfaceNeeds: what they'd say they need if asked directly: the request and its stated rationale
- specificStory: the most recent time the problem bit them (2-3 paragraphs with concrete details), containing the details the ladder's clues draw on
- contradictions: 2 subtle inconsistencies, one of them a tension between their request and their own experience
- revealLadder: 4-5 clues drawn from the story, ordered vague to specific, each with the kind of question that earns it (unlockedBy) and what they reveal (clue)
- communicationStyle: how they talk — formal/casual, verbose/terse, emotional/analytical
- openingLine: their first words in the interview, in their communication style: a quick hello with their name and role, then the request, in 2-3 conversational spoken sentences ending with a question to the PM
${voiceFieldGuidance(difficulty)}`;

  return {
    system,
    user,
    gender: name.gender,
    sampledArchetype: archetype.id,
    sampledStakes: stakes.id,
  };
}
