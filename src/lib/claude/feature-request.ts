import type { Persona } from "@/types/session";
import { generateStructuredResponse } from "./client";
import {
  featureRequestPersonaSchema,
  toFeatureRequestPersona,
  type GeneratedFeatureRequestPersona,
} from "./schemas";

const MAX_ATTEMPTS = 3;

function filled(text: string | undefined): boolean {
  return (text?.trim().length ?? 0) >= 15;
}

/**
 * Structured output guarantees the shape, not the content: now and then the
 * model returns the root need and then empty strings for everything after it.
 * Those personas can't be interviewed, so they're regenerated.
 */
export function isCompleteFeatureRequestPersona(persona: Persona): boolean {
  const fr = persona.featureRequest;
  return (
    !!fr &&
    [
      fr.rootNeed.summary,
      fr.requestedFeature,
      fr.customerRationale,
      fr.whyRequestFallsShort,
      fr.openingLine,
      persona.specificStory,
    ].every(filled) &&
    fr.revealLadder.length >= 3 &&
    fr.revealLadder.every((c) => filled(c.clue) && filled(c.unlockedBy)) &&
    persona.hiddenNeeds.length > 0 &&
    persona.hiddenNeeds.every(filled)
  );
}

/** Generates a FEATURE_REQUEST persona, retrying incomplete generations. */
export async function generateFeatureRequestPersona(
  system: string,
  user: string
): Promise<{ persona: Persona; attempts: number }> {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const persona = toFeatureRequestPersona(
      await generateStructuredResponse<GeneratedFeatureRequestPersona>(
        system,
        user,
        featureRequestPersonaSchema,
        // The feature-request scenario roughly doubles the persona's size.
        { maxTokens: 8192, workload: "persona", effort: "medium" }
      )
    );
    if (isCompleteFeatureRequestPersona(persona)) return { persona, attempts: attempt };
    console.warn(`Incomplete feature-request persona (attempt ${attempt}); regenerating`);
  }
  throw new Error(`No complete feature-request persona after ${MAX_ATTEMPTS} attempts`);
}
