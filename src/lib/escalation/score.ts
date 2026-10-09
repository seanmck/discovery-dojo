import { generateStructuredResponse } from "@/lib/claude/client";
import { buildEscalationScoringPrompt } from "@/lib/claude/escalation-scoring-prompt";
import { escalationScorecardSchema } from "@/lib/claude/schemas";
import {
  applyEscalationScores,
  scoreEscalationDepth,
  type RawEscalationDepthJudgement,
} from "@/lib/scoring/escalation";
import type { Mode, Persona } from "@/types/session";
import type { EscalationBrief } from "@/types/escalation";
import type {
  CauseClaim,
  EscalationDimensions,
  EscalationScorecardData,
  HighlightedMoment,
} from "@/types/scoring";

interface RawEscalationScorecard {
  narrativeSummary: string;
  depth: RawEscalationDepthJudgement;
  dimensions: EscalationDimensions;
  claims: CauseClaim[];
  highlightedMoments: HighlightedMoment[];
  personaAnnotations: string[];
}

/**
 * Claude judges technique, depth layers and each causal claim; the depth
 * score, ceilings and overall score are computed here.
 */
export async function scoreEscalationCall(input: {
  persona: Persona;
  brief: EscalationBrief;
  transcript: Array<{
    role: string;
    content: string;
    timestamp: Date;
    temperature: number | null;
  }>;
  startedAt: Date;
  endedAt: Date;
  allottedMinutes: number | null;
  mode: Mode;
}): Promise<Omit<EscalationScorecardData, "id">> {
  const { persona, brief, transcript, startedAt, endedAt, allottedMinutes, mode } =
    input;
  const { system, user } = buildEscalationScoringPrompt(persona, brief, transcript, {
    startedAt,
    allottedMinutes,
    mode,
  });
  const raw = await generateStructuredResponse<RawEscalationScorecard>(
    system,
    user,
    escalationScorecardSchema,
    { workload: "scoring", effort: "medium" },
  );

  const depth = scoreEscalationDepth(
    raw.depth,
    allottedMinutes,
    mode,
    Math.min(
      (endedAt.getTime() - startedAt.getTime()) / 1000,
      allottedMinutes === null ? Infinity : allottedMinutes * 60,
    ),
  );
  const { dimensions, overallScore, explainingCeiling } = applyEscalationScores(
    raw.dimensions,
    depth,
    raw.claims,
  );

  return {
    overallScore,
    narrativeSummary: raw.narrativeSummary,
    depth,
    dimensions,
    assessment: {
      temperatures: transcript
        .filter((m) => m.role === "ASSISTANT" && m.temperature !== null)
        .map((m) => m.temperature as number),
      claims: raw.claims,
      explainingCeiling,
    },
    highlightedMoments: raw.highlightedMoments,
    personaReveal: { persona, annotations: raw.personaAnnotations },
  };
}
