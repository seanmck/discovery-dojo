"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DimensionScore } from "./DimensionScore";
import { DepthReached } from "./DepthReached";
import { OverallScore } from "./OverallScore";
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
  const dimensions = Object.entries(scorecard.dimensions) as [
    keyof typeof scorecard.dimensions,
    (typeof scorecard.dimensions)[keyof typeof scorecard.dimensions],
  ][];

  return (
    <div className="space-y-6">
      <OverallScore
        score={scorecard.overallScore}
        caption={`out of 5.0${scorecard.depth ? " · half depth reached, half technique" : ""}`}
      />

      {scorecard.depth && (
        <div className="animate-fade-in-up" style={{ animationDelay: "100ms" }}>
          <DepthReached depth={scorecard.depth} />
        </div>
      )}

      {/* Dimension Scores */}
      <div className="space-y-4">
        <h3 className="text-lg font-semibold">
          {scorecard.depth ? "Interview Technique" : "Dimension Scores"}
        </h3>
        <div className="grid gap-4 md:grid-cols-2">
          {dimensions.map(([key, value], index) => (
            <div
              key={key}
              className="animate-fade-in-up"
              style={{ animationDelay: `${200 + index * 100}ms` }}
            >
              <DimensionScore
                label={dimensionLabels[key] || key}
                data={value}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Narrative */}
      <Card className="animate-fade-in-up" style={{ animationDelay: "900ms" }}>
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
