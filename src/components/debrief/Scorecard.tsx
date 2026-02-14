"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DimensionScore } from "./DimensionScore";
import type { ScorecardData } from "@/types/scoring";

interface ScorecardProps {
  scorecard: ScorecardData;
}

const dimensionLabels: Record<string, string> = {
  storyBasedQuestions: "Story-Based Questions",
  resistingSolutioning: "Resisting Solutioning",
  followingEmotionalCues: "Following Emotional Cues",
  uncoveringLatentNeeds: "Uncovering Latent Needs",
  questionNeutrality: "Question Neutrality",
  listeningAndBuilding: "Listening & Building",
};

export function Scorecard({ scorecard }: ScorecardProps) {
  const overallColor =
    scorecard.overallScore >= 4
      ? "text-emerald-600"
      : scorecard.overallScore >= 3
        ? "text-yellow-500"
        : "text-orange-500";

  return (
    <div className="space-y-6">
      {/* Overall Score */}
      <Card>
        <CardHeader className="text-center">
          <CardTitle className="text-sm font-medium uppercase text-muted-foreground">
            Overall Score
          </CardTitle>
          <div className={`text-6xl font-bold ${overallColor}`}>
            {scorecard.overallScore.toFixed(1)}
          </div>
          <p className="text-sm text-muted-foreground">out of 5.0</p>
        </CardHeader>
      </Card>

      {/* Dimension Scores */}
      <div className="space-y-4">
        <h3 className="text-lg font-semibold">Dimension Scores</h3>
        <div className="grid gap-4 md:grid-cols-2">
          {(
            Object.entries(scorecard.dimensions) as [
              keyof typeof scorecard.dimensions,
              (typeof scorecard.dimensions)[keyof typeof scorecard.dimensions],
            ][]
          ).map(([key, value]) => (
            <DimensionScore
              key={key}
              label={dimensionLabels[key] || key}
              data={value}
            />
          ))}
        </div>
      </div>

      {/* Narrative */}
      <Card>
        <CardHeader>
          <CardTitle>Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm leading-relaxed whitespace-pre-wrap">
            {scorecard.narrativeSummary}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
