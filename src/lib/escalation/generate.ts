import { generateStructuredResponse } from "@/lib/claude/client";
import {
  buildEscalationPersonaPrompt,
  buildIncidentGenerationPrompt,
} from "@/lib/claude/escalation-generation-prompt";
import { escalationPersonaSchema, incidentSchema } from "@/lib/claude/schemas";
import { clampTemperature } from "./temperature";
import type { Difficulty, Persona } from "@/types/session";
import type {
  EscalationBrief,
  EscalationPersonaDetails,
  EscalationRole,
} from "@/types/escalation";

type GeneratedPersona = Omit<
  Persona,
  "surfaceNeeds" | "hiddenNeeds" | "contradictions" | "gender" | "escalation"
> & { escalation: EscalationPersonaDetails };

/**
 * Generates an escalation in two steps: the incident, brief and RCA from the
 * seed, then the customer from the incident. The customer is generated second
 * so their hidden layers fit the failure (and its RCA) rather than the reverse.
 */
export async function generateEscalation(
  seed: string,
  role: EscalationRole,
  difficulty: Difficulty,
): Promise<{ brief: EscalationBrief; persona: Persona }> {
  const incidentPrompt = buildIncidentGenerationPrompt(seed, role, difficulty);
  const incident = await generateStructuredResponse<
    Omit<EscalationBrief, "role">
  >(incidentPrompt.system, incidentPrompt.user, incidentSchema, {
    maxTokens: 8192,
    workload: "persona",
    effort: "medium",
  });
  const brief: EscalationBrief = { role, ...incident };

  const personaPrompt = buildEscalationPersonaPrompt(brief, difficulty);
  const generated = await generateStructuredResponse<GeneratedPersona>(
    personaPrompt.system,
    personaPrompt.user,
    escalationPersonaSchema,
    { maxTokens: 8192, workload: "persona", effort: "medium" },
  );
  const { layers } = generated.escalation;
  const persona: Persona = {
    ...generated,
    gender: personaPrompt.gender,
    // The shared persona fields, so the reveal and voice code work unchanged.
    surfaceNeeds: [generated.escalation.surfaceDemand],
    hiddenNeeds: [layers.personalStakes, layers.realAsk],
    contradictions: [layers.contradiction],
    escalation: {
      ...generated.escalation,
      openingTemperature: clampTemperature(
        generated.escalation.openingTemperature,
      ),
    },
  };

  return { brief, persona };
}
