import type { ScorecardData } from "@/types/scoring";

type Dimensions = ScorecardData["dimensions"];

// Pure pleasantries carry no interviewing signal, so they don't count as turns.
const PLEASANTRY =
  /^(hi|hello|hey|hiya|thanks|thank you|cheers|bye|goodbye|ok|okay|great|cool|nice to meet you)(\s+(there|so much|again|for your time))?[\s!.,]*$/i;

export interface InterviewDepth {
  interviewerTurns: number;
  /** Highest score any dimension can receive given how much interviewing happened. */
  maxDimensionScore: number;
}

/**
 * Upper bound on each dimension by number of substantive interviewer turns.
 * Skills like neutrality or not pitching can only be demonstrated across a real
 * conversation; a near-empty interview must not score well by default.
 */
function capForTurns(turns: number): number {
  if (turns <= 1) return 1;
  if (turns <= 3) return 2;
  if (turns <= 5) return 3;
  if (turns <= 7) return 4;
  return 5;
}

export function measureInterviewDepth(
  transcript: Array<{ role: string; content: string }>
): InterviewDepth {
  const interviewerTurns = transcript.filter(
    (m) => m.role === "USER" && m.content.trim() && !PLEASANTRY.test(m.content.trim())
  ).length;
  return { interviewerTurns, maxDimensionScore: capForTurns(interviewerTurns) };
}

/**
 * Clamps each dimension to the depth cap and recomputes the overall score as
 * the mean of the dimensions, rather than trusting the model's arithmetic.
 */
export function applyDepthGuardrail<
  T extends { overallScore: number; dimensions: Dimensions },
>(result: T, depth: InterviewDepth): T {
  const dimensions = { ...result.dimensions };
  for (const key of Object.keys(dimensions) as Array<keyof Dimensions>) {
    const dim = dimensions[key];
    const clamped = Math.min(Math.max(dim.score, 1), 5);
    if (clamped > depth.maxDimensionScore) {
      dimensions[key] = {
        ...dim,
        score: depth.maxDimensionScore,
        explanation: `${dim.explanation} (Capped at ${depth.maxDimensionScore}: only ${depth.interviewerTurns} substantive interviewer turn${depth.interviewerTurns === 1 ? "" : "s"}, too little conversation to demonstrate this skill.)`,
      };
    } else if (clamped !== dim.score) {
      dimensions[key] = { ...dim, score: clamped };
    }
  }

  const scores = Object.values(dimensions).map((d) => d.score);
  const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
  return {
    ...result,
    dimensions,
    overallScore: Math.round(mean * 10) / 10,
  };
}
