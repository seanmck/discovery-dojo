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
 * Practice target, not a checklist of the entire persona. Budget roughly six
 * minutes per spoken layer and 7.5 per typed layer: a 15-minute interview aims
 * for two substantive findings. Ending early does not lower the allotted target.
 */
export function expectedDepthTarget(
  pointsMax: number,
  allottedMinutes: number | null,
  mode: Mode,
): number {
  const fullTarget = Math.max(1, Math.round(pointsMax * 0.8));
  if (allottedMinutes === null) return fullTarget;

  const minutesPerLayer = mode === "TEXT" ? 7.5 : 6;
  const timedTarget = Math.max(1, Math.floor(allottedMinutes / minutesPerLayer));
  return Math.min(fullTarget, timedTarget);
}

function clampScore(score: number): number {
  return Math.min(Math.max(score, 1), 5);
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/**
 * Converts the layers reached into a 1-5 depth score.
 * Points: a relevant concrete story, each distinct underlying need, a contradiction, and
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
  // Unplanned needs count, but duplicates cannot expand the persona-sized budget.
  const hiddenNeedsReached = Math.min(
    new Set(
      judgement.hiddenNeeds
        .filter((n) => n.reached && n.need.trim().length > 0)
        .map((n) => n.need.trim().toLowerCase())
    ).size,
    personaHiddenNeedCount
  );
  const pointsReached =
    (judgement.story.reached ? 1 : 0) +
    hiddenNeedsReached +
    (judgement.contradiction.reached ? 1 : 0) +
    (judgement.reframe?.reached ? 1 : 0);
  const pointsMax = personaHiddenNeedCount + 2 + (judgement.reframe ? 1 : 0);
  const pointsTarget = expectedDepthTarget(pointsMax, allottedMinutes, mode);
  const score = round1(1 + 4 * Math.min(1, pointsReached / pointsTarget));

  return {
    ...judgement,
    score,
    pointsReached,
    pointsTarget,
    pointsMax,
    allottedMinutes,
    secondsUsed: Math.max(0, Math.round(secondsUsed)),
    techniqueCeiling: 5,
  };
}

/**
 * Scores technique independently of depth, then derives the overall score as
 * half depth, half technique. Depth already contributes directly to the overall
 * score; capping technique too would penalize the same missed layers twice.
 */
export function applyDepthToScores<
  T extends { overallScore: number; dimensions: Dimensions },
>(result: T, depth: DepthAssessment): T {
  const dimensions = { ...result.dimensions };
  for (const key of Object.keys(dimensions) as Array<keyof Dimensions>) {
    const dim = dimensions[key];
    dimensions[key] = { ...dim, score: clampScore(dim.score) };
  }

  const scores = Object.values(dimensions).map((d) => d.score);
  const techniqueMean = scores.reduce((a, b) => a + b, 0) / scores.length;
  return {
    ...result,
    dimensions,
    overallScore: round1((depth.score + techniqueMean) / 2),
  };
}
