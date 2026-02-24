"use client";

import { Progress } from "@/components/ui/progress";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { DimensionScore as DimensionScoreType } from "@/types/scoring";

interface DimensionScoreProps {
  label: string;
  data: DimensionScoreType;
}

const scoreLabels: Record<number, string> = {
  1: "Needs Work",
  2: "Developing",
  3: "Competent",
  4: "Strong",
  5: "Expert",
};

const scoreColors: Record<number, string> = {
  1: "text-red-500",
  2: "text-orange-500",
  3: "text-yellow-500",
  4: "text-green-500",
  5: "text-emerald-600",
};

const progressIndicatorColors: Record<number, string> = {
  1: "[&_[data-slot=progress-indicator]]:bg-red-500",
  2: "[&_[data-slot=progress-indicator]]:bg-orange-500",
  3: "[&_[data-slot=progress-indicator]]:bg-amber-500",
  4: "[&_[data-slot=progress-indicator]]:bg-emerald-500",
  5: "[&_[data-slot=progress-indicator]]:bg-emerald-600",
};

export function DimensionScore({ label, data }: DimensionScoreProps) {
  const roundedScore = Math.round(data.score);

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">{label}</CardTitle>
          <div className="flex items-center gap-2">
            <span className={`text-lg font-bold ${scoreColors[roundedScore]}`}>
              {data.score.toFixed(1)}
            </span>
            <span className="text-xs text-muted-foreground">
              {scoreLabels[roundedScore]}
            </span>
          </div>
        </div>
        <Progress
          value={(data.score / 5) * 100}
          className={`h-2 ${progressIndicatorColors[roundedScore] || ""}`}
        />
      </CardHeader>
      <CardContent className="space-y-3">
        <CardDescription>{data.explanation}</CardDescription>
        {data.evidence.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground uppercase">
              Evidence
            </p>
            {data.evidence.map((e, i) => (
              <blockquote
                key={i}
                className="border-l-2 border-muted-foreground/20 pl-3 text-sm italic text-muted-foreground"
              >
                {e}
              </blockquote>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
