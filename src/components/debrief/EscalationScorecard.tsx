import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DimensionScore } from "./DimensionScore";
import { DepthReached } from "./DepthReached";
import { TemperatureTrace } from "./TemperatureTrace";
import { ClaimsCheck } from "./ClaimsCheck";
import { OverallScore } from "./OverallScore";
import type {
  EscalationDimensions,
  EscalationScorecardData,
} from "@/types/scoring";

const dimensionLabels: Record<keyof EscalationDimensions, string> = {
  empathyAndOwnership: "Empathy & Ownership",
  composure: "Composure",
  commitments: "Commitments",
  listeningAndBuilding: "Listening & Building",
  explainingTheCause: "Explaining the Cause",
};

export function EscalationScorecard({
  scorecard,
}: {
  scorecard: EscalationScorecardData;
}) {
  // Rubric order, not whatever order the scorer returned them in.
  const dimensions = (
    Object.keys(dimensionLabels) as Array<keyof EscalationDimensions>
  ).map((key) => [key, scorecard.dimensions[key]] as const);

  return (
    <div className="space-y-6">
      <OverallScore
        score={scorecard.overallScore}
        caption="out of 5.0 · half issue depth, half call technique"
      />

      <div className="animate-fade-in-up" style={{ animationDelay: "100ms" }}>
        <TemperatureTrace temperatures={scorecard.assessment.temperatures} />
      </div>

      <div className="animate-fade-in-up" style={{ animationDelay: "150ms" }}>
        <DepthReached depth={scorecard.depth} />
      </div>

      <div className="space-y-4">
        <h3 className="text-lg font-semibold">Call Technique</h3>
        <div className="grid gap-4 md:grid-cols-2">
          {dimensions.map(([key, value], index) => (
            <div
              key={key}
              className="animate-fade-in-up"
              style={{ animationDelay: `${200 + index * 100}ms` }}
            >
              <DimensionScore label={dimensionLabels[key]} data={value} />
            </div>
          ))}
        </div>
      </div>

      <div className="animate-fade-in-up" style={{ animationDelay: "700ms" }}>
        <ClaimsCheck
          claims={scorecard.assessment.claims}
          ceiling={scorecard.assessment.explainingCeiling}
        />
      </div>

      <Card className="animate-fade-in-up" style={{ animationDelay: "800ms" }}>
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
