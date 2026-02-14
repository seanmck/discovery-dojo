import type { ScorecardData } from "@/types/scoring";

export function calculateOverallScore(
  dimensions: ScorecardData["dimensions"]
): number {
  const scores = Object.values(dimensions).map((d) => d.score);
  return scores.reduce((a, b) => a + b, 0) / scores.length;
}

export function getScoreLabel(score: number): string {
  if (score >= 4.5) return "Expert";
  if (score >= 3.5) return "Strong";
  if (score >= 2.5) return "Competent";
  if (score >= 1.5) return "Developing";
  return "Needs Work";
}

export function getScoreColor(score: number): string {
  if (score >= 4) return "text-emerald-600";
  if (score >= 3) return "text-yellow-600";
  if (score >= 2) return "text-orange-500";
  return "text-red-500";
}
