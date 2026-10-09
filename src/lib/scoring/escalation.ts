import type { Mode } from "@/types/session";
import {
  ESCALATION_LAYER_KEYS,
  type EscalationLayerKey,
} from "@/types/escalation";
import type {
  CauseClaim,
  DepthLayer,
  EscalationDepthAssessment,
  EscalationDimensions,
} from "@/types/scoring";
import { expectedShareOfDepth } from "./depth";

/** Layers as judged by the scoring model, before any arithmetic. */
export interface RawEscalationDepthJudgement {
  layers: Record<EscalationLayerKey, DepthLayer>;
  explanation: string;
}

function clampScore(score: number): number {
  return Math.min(Math.max(score, 1), 5);
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/**
 * Converts the layers reached into a 1-5 depth score, with the same target
 * share as discovery: reaching 4 of the 5 layers in an untimed call is a 5.
 */
export function scoreEscalationDepth(
  judgement: RawEscalationDepthJudgement,
  allottedMinutes: number | null,
  mode: Mode,
  secondsUsed: number,
): EscalationDepthAssessment {
  const layers = ESCALATION_LAYER_KEYS.map((key) => ({
    key,
    ...judgement.layers[key],
  }));
  const pointsReached = layers.filter((layer) => layer.reached).length;
  const pointsMax = layers.length;
  const pointsTarget = Math.max(
    1,
    Math.round(pointsMax * expectedShareOfDepth(allottedMinutes !== null, mode)),
  );
  const score = round1(1 + 4 * Math.min(1, pointsReached / pointsTarget));

  return {
    score,
    layers,
    explanation: judgement.explanation,
    pointsReached,
    pointsTarget,
    pointsMax,
    allottedMinutes,
    secondsUsed: Math.max(0, Math.round(secondsUsed)),
    techniqueCeiling: Math.min(5, Math.floor(score) + 1),
  };
}

/**
 * Highest score "explaining the cause" can get. A claim that contradicts the
 * RCA or states more than it supports caps it at 2; sharing an internal-only
 * finding caps it at 3. Clarity can't make up for being wrong.
 */
export function explainingCeiling(claims: CauseClaim[]): number {
  if (claims.some((c) => c.verdict === "CONTRADICTS" || c.verdict === "BEYOND")) {
    return 2;
  }
  if (claims.some((c) => c.verdict === "DISCLOSES_INTERNAL")) return 3;
  return 5;
}

function describeCap(claims: CauseClaim[], ceiling: number): string {
  const count = (verdict: CauseClaim["verdict"]) =>
    claims.filter((c) => c.verdict === verdict).length;
  const parts: string[] = [];
  const contradicts = count("CONTRADICTS");
  const beyond = count("BEYOND");
  const internal = count("DISCLOSES_INTERNAL");
  if (contradicts) {
    parts.push(`${contradicts} claim${contradicts > 1 ? "s" : ""} contradicted the RCA`);
  }
  if (beyond) {
    parts.push(`${beyond} went beyond what the RCA supports`);
  }
  if (internal && ceiling === 3) {
    parts.push(`${internal} shared an internal-only finding`);
  }
  return parts.join(" and ");
}

/**
 * Applies the depth ceiling to every dimension and the RCA ceiling to
 * explaining the cause, then derives the overall score as half depth, half
 * technique.
 */
export function applyEscalationScores(
  dimensions: EscalationDimensions,
  depth: EscalationDepthAssessment,
  claims: CauseClaim[],
): { dimensions: EscalationDimensions; overallScore: number; explainingCeiling: number } {
  const rcaCeiling = explainingCeiling(claims);
  const result = { ...dimensions };
  for (const key of Object.keys(result) as Array<keyof EscalationDimensions>) {
    const dim = result[key];
    let score = clampScore(dim.score);
    let explanation = dim.explanation;
    if (key === "explainingTheCause" && score > rcaCeiling) {
      score = rcaCeiling;
      explanation += ` (Capped at ${rcaCeiling}: ${describeCap(claims, rcaCeiling)}.)`;
    }
    if (score > depth.techniqueCeiling) {
      score = depth.techniqueCeiling;
      explanation += ` (Capped at ${depth.techniqueCeiling}: the call didn't get deep enough to fully demonstrate this skill.)`;
    }
    result[key] = { ...dim, score, explanation };
  }

  const scores = Object.values(result).map((d) => d.score);
  const techniqueMean = scores.reduce((a, b) => a + b, 0) / scores.length;
  return {
    dimensions: result,
    overallScore: round1((depth.score + techniqueMean) / 2),
    explainingCeiling: rcaCeiling,
  };
}
