import type { Difficulty } from "@/types/session";

export function buildPersonaGenerationPrompt(
  contextSeed: string,
  difficulty: Difficulty
): { system: string; user: string } {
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
  const genderHint = Math.random() < 0.5 ? "male" : "female";

  const user = `Create a detailed customer persona for a discovery interview practice session.

Context: "${contextSeed}"
Difficulty: ${difficulty}

Name guidance: Generate a ${genderHint} name with ${nameHint} cultural origins. Avoid common AI-default names like "Marcus Chen" or "Sarah Johnson" — be creative and specific.

Generate a JSON object with these exact fields:
{
  "name": "Full name",
  "age": number,
  "occupation": "Job title",
  "company": "Company name (fictional but realistic)",
  "industry": "Industry",
  "personality": ["trait1", "trait2", "trait3"],
  "surfaceNeeds": ["what they'd say they need if asked directly"],
  "hiddenNeeds": ["deeper motivations they may not articulate well"],
  "specificStory": "A detailed, specific story about their recent experience (2-3 paragraphs with concrete details)",
  "contradictions": ["subtle inconsistencies in their viewpoint"],
  "backgroundDetails": "Additional context about their work environment, team, recent changes",
  "communicationStyle": "How they talk: formal/casual, verbose/terse, emotional/analytical",
  "voiceId": "One of: alloy, ash, coral, echo, fable, nova, onyx, sage, shimmer — pick the voice that best fits this persona's age, personality, and communication style"
}`;

  return { system, user };
}
