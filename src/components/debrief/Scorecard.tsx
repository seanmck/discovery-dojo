"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DimensionScore } from "./DimensionScore";
import { DepthReached } from "./DepthReached";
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

function useCountUp(target: number, duration = 1200) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    const start = performance.now();
    function tick(now: number) {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      // ease-out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(eased * target);
      if (progress < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }, [target, duration]);
  return value;
}

export function Scorecard({ scorecard }: ScorecardProps) {
  const animatedScore = useCountUp(scorecard.overallScore);

  const gradientClass =
    scorecard.overallScore >= 4
      ? "from-emerald-500/10 to-emerald-500/5"
      : scorecard.overallScore >= 3
        ? "from-amber-500/10 to-amber-500/5"
        : "from-orange-500/10 to-orange-500/5";

  const overallColor =
    scorecard.overallScore >= 4
      ? "text-emerald-600"
      : scorecard.overallScore >= 3
        ? "text-yellow-500"
        : "text-orange-500";

  const dimensions = Object.entries(scorecard.dimensions) as [
    keyof typeof scorecard.dimensions,
    (typeof scorecard.dimensions)[keyof typeof scorecard.dimensions],
  ][];

  return (
    <div className="space-y-6">
      {/* Overall Score */}
      <Card className={`bg-gradient-to-b ${gradientClass} animate-scale-in`}>
        <CardHeader className="text-center">
          <CardTitle className="text-sm font-medium uppercase text-muted-foreground">
            Overall Score
          </CardTitle>
          <div className={`text-6xl font-bold ${overallColor}`}>
            {animatedScore.toFixed(1)}
          </div>
          <p className="text-sm text-muted-foreground">
            out of 5.0
            {scorecard.depth && " · half depth reached, half technique"}
          </p>
        </CardHeader>
      </Card>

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
