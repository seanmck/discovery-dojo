import type { DepthAssessment, DepthLayer, ScorecardData } from "@/types/scoring";
import type { Mode } from "@/types/session";

type Dimensions = ScorecardData["dimensions"];

/** Depth layers as judged by the scoring model, before any arithmetic. */
export interface RawDepthJudgement {
  story: DepthLayer;
  hiddenNeeds: Array<DepthLayer & { need: string }>;
  contradiction: DepthLayer;
  /** FEATURE_REQUEST only: whether the PM's closing statement captured the root need. */
  reframe?: DepthLayer;
  explanation: string;
}

/**
 * Share of the persona's full depth a skilled interviewer should reach. A timed
 * interview only credits depth reached before the deadline; typing is slower
 * than speaking, so timed text interviews are held to a lower bar.
 */
export function expectedShareOfDepth(timed: boolean, mode: Mode): number {
  return timed && mode === "TEXT" ? 0.6 : 0.8;
}

function clampScore(score: number): number {
  return Math.min(Math.max(score, 1), 5);
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/**
 * Converts the layers reached into a 1-5 depth score.
 * Points: the specific story, each hidden need, surfacing a contradiction, and
 * (feature-request interviews) a closing reframe that captured the root need.
 * Stated (surface) needs earn nothing — the persona volunteers those unprompted.
 */
export function scoreDepth(
  judgement: RawDepthJudgement,
  personaHiddenNeedCount: number,
  allottedMinutes: number | null,
  mode: Mode,
  secondsUsed: number
): DepthAssessment {
  // The model is asked for one entry per hidden need; never trust it for more.
  const hiddenNeedsReached = Math.min(
    judgement.hiddenNeeds.filter((n) => n.reached).length,
    personaHiddenNeedCount
  );
  const pointsReached =
    (judgement.story.reached ? 1 : 0) +
    hiddenNeedsReached +
    (judgement.contradiction.reached ? 1 : 0) +
    (judgement.reframe?.reached ? 1 : 0);
  const pointsMax = personaHiddenNeedCount + 2 + (judgement.reframe ? 1 : 0);
  const pointsTarget = Math.max(
    1,
    Math.round(pointsMax * expectedShareOfDepth(allottedMinutes !== null, mode))
  );
  const score = round1(1 + 4 * Math.min(1, pointsReached / pointsTarget));

  return {
    ...judgement,
    score,
    pointsReached,
    pointsTarget,
    pointsMax,
    allottedMinutes,
    secondsUsed: Math.max(0, Math.round(secondsUsed)),
    techniqueCeiling: Math.min(5, Math.floor(score) + 1),
  };
}

/**
 * Caps each technique dimension at the depth ceiling — good technique can only
 * be shown in a conversation that went somewhere — and derives the overall
 * score as half depth, half technique.
 */
export function applyDepthToScores<
  T extends { overallScore: number; dimensions: Dimensions },
>(result: T, depth: DepthAssessment): T {
  const dimensions = { ...result.dimensions };
  for (const key of Object.keys(dimensions) as Array<keyof Dimensions>) {
    const dim = dimensions[key];
    const score = clampScore(dim.score);
    dimensions[key] =
      score > depth.techniqueCeiling
        ? {
            ...dim,
            score: depth.techniqueCeiling,
            explanation: `${dim.explanation} (Capped at ${depth.techniqueCeiling}: the interview didn't get deep enough to fully demonstrate this skill.)`,
          }
        : { ...dim, score };
  }

  const scores = Object.values(dimensions).map((d) => d.score);
  const techniqueMean = scores.reduce((a, b) => a + b, 0) / scores.length;
  return {
    ...result,
    dimensions,
    overallScore: round1((depth.score + techniqueMean) / 2),
  };
}
