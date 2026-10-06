import type { Difficulty, PersonaGender } from "@/types/session";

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
2. Hidden needs must be genuinely different from surface needs — they represent deeper motivations the person may not be fully aware of.
3. The persona's specific story should include concrete details: dates, product names, team sizes, dollar amounts where relevant.
4. Contradictions should be subtle and realistic — things a real person might say that seem inconsistent.
5. Even if the context seed hints at a specific pain point, the persona MAY OR MAY NOT have that pain point. Real customers don't always confirm your hypotheses.
6. The persona should have opinions and preferences that go beyond the context seed.

${difficultyGuidance[difficulty]}

Respond with ONLY a JSON object matching this exact structure (no markdown, no explanation):`;

  // Generate a random name hint to avoid repetitive persona names
  const nameOrigins = [
    "East Asian", "South Asian", "West African", "East African",
    "Northern European", "Southern European", "Eastern European",
    "Latin American", "Middle Eastern", "Southeast Asian",
    "Caribbean", "Pacific Islander", "Central Asian", "Indigenous American",
  ];
  const nameHint = nameOrigins[Math.floor(Math.random() * nameOrigins.length)];
  const genderHint: PersonaGender = Math.random() < 0.5 ? "male" : "female";

  const user = `Create a detailed customer persona for a discovery interview practice session.

Context: "${contextSeed}"
Difficulty: ${difficulty}

Name guidance: Generate a ${genderHint} name with ${nameHint} cultural origins. Avoid common AI-default names like "Marcus Chen" or "Sarah Johnson" — be creative and specific.

Field guidance:
- personality: 3 traits
- surfaceNeeds: what they'd say they need if asked directly
- hiddenNeeds: deeper motivations they may not articulate well
- specificStory: a detailed, specific story about their recent experience (2-3 paragraphs with concrete details)
- contradictions: subtle inconsistencies in their viewpoint
- backgroundDetails: additional context about their work environment, team, recent changes
- communicationStyle: how they talk — formal/casual, verbose/terse, emotional/analytical
- voiceId: pick the voice whose base timbre best fits this persona's age and gender (delivery/tone is set separately)
- voiceInstructions: one or two sentences directing how this persona SOUNDS when speaking aloud (for a text-to-speech engine). Cover (a) tone/disposition matching their personality and how open vs. guarded/impatient they are at the ${difficulty} difficulty — including how they regard the interviewer, which can range from wary of anyone representing a vendor to genuinely glad to talk directly with the product team (especially existing or enthusiastic users) — and (b) any emotional coloring from their situation — mild frustration, enthusiasm, weariness, skepticism. Describe tone, emotion, pacing, and energy only; do NOT specify an accent. Examples: "Warm and unhurried, genuinely enthusiastic to talk to the product team, happy to ramble." / "Measured and matter-of-fact, mildly distracted." / "Clipped and a little impatient, with suppressed frustration about the recurring problem."
- voiceDescriptors: 2-3 single lowercase words describing this persona's natural speaking voice, used to match a voice from a library — e.g. "warm", "calm", "upbeat", "casual", "confident", "deep", "soft", "raspy", "crisp", "relaxed". Describe the voice itself, not their mood in this interview.
- upbringing: one or two sentences on where they grew up, where they live and work now, and any other languages or major moves (e.g. "Raised in Fremont, CA by parents from Hyderabad; Telugu at home, English everywhere else." / "Grew up in Bangalore, moved to Austin for work eight years ago."). It need not match the name's cultural origin — many people with such names grew up in the US, UK, or elsewhere — but it must be a realistic life story for this person.
- voiceAccent: the accent this person would plausibly have given their upbringing (not their name or looks). Someone raised in the US sounds "american" even with a South Asian or Latin American name; choose a non-local accent only when the upbringing supports it (e.g. grew up in Bangalore → "indian", raised in Lagos → "african"). Make sure the upbringing, name, and accent form a believable combination.`;

  return { system, user, gender: genderHint };
}
