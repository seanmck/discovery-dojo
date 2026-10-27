"use client";

import { Check, Minus } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatElapsed } from "@/components/session/Timer";
import type {
  DepthAssessment,
  DepthLayer,
  EscalationDepthAssessment,
} from "@/types/scoring";
import { ESCALATION_LAYER_LABELS } from "@/types/escalation";

interface DepthReachedProps {
  depth: DepthAssessment | EscalationDepthAssessment;
}

function scoreColor(score: number): string {
  if (score >= 4) return "text-emerald-600";
  if (score >= 3) return "text-yellow-500";
  if (score >= 2) return "text-orange-500";
  return "text-red-500";
}

function barColor(score: number): string {
  if (score >= 4) return "[&_[data-slot=progress-indicator]]:bg-emerald-500";
  if (score >= 3) return "[&_[data-slot=progress-indicator]]:bg-amber-500";
  if (score >= 2) return "[&_[data-slot=progress-indicator]]:bg-orange-500";
  return "[&_[data-slot=progress-indicator]]:bg-red-500";
}

function Layer({ label, layer }: { label: string; layer: DepthLayer }) {
  return (
    <li className="flex gap-3">
      <span
        className={`mt-0.5 flex size-5 flex-none items-center justify-center rounded-full ${
          layer.reached
            ? "bg-emerald-500/15 text-emerald-600"
            : "bg-muted text-muted-foreground"
        }`}
        aria-label={layer.reached ? "Reached" : "Not reached"}
      >
        {layer.reached ? <Check className="size-3.5" /> : <Minus className="size-3.5" />}
      </span>
      <div className="min-w-0 space-y-0.5">
        <p className={`text-sm font-medium ${layer.reached ? "" : "text-muted-foreground"}`}>
          {label}
        </p>
        <p className="text-sm text-muted-foreground">{layer.evidence}</p>
      </div>
    </li>
  );
}

export function DepthReached({ depth }: DepthReachedProps) {
  const unusedSeconds =
    depth.allottedMinutes === null
      ? 0
      : depth.allottedMinutes * 60 - depth.secondsUsed;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-4">
          <div>
            <CardTitle className="text-base">Depth Reached</CardTitle>
            <CardDescription>
              {depth.pointsReached} layers reached · target {depth.pointsTarget}
              {depth.allottedMinutes === null
                ? ` · untimed, took ${formatElapsed(depth.secondsUsed)}`
                : ` in ${depth.allottedMinutes} minutes · used ${formatElapsed(depth.secondsUsed)}`}
              {unusedSeconds >= 60 && (
                <span className="text-orange-500">
                  {" "}
                  ({formatElapsed(unusedSeconds)} remaining)
                </span>
              )}
            </CardDescription>
          </div>
          <span className={`text-3xl font-bold ${scoreColor(depth.score)}`}>
            {depth.score.toFixed(1)}
          </span>
        </div>
        <Progress
          value={(depth.score / 5) * 100}
          className={`h-2 ${barColor(depth.score)}`}
        />
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm">{depth.explanation}</p>
        {depth.allottedMinutes !== null && (
          <p className="text-sm text-muted-foreground">
            Your target reflects the time allotted, not every layer in the
            customer&apos;s backstory. Further layers are opportunities for
            practice, not a checklist you had to finish.
          </p>
        )}
        <ol className="space-y-3">
          {"layers" in depth ? (
            depth.layers.map((layer) => (
              <Layer
                key={layer.key}
                label={ESCALATION_LAYER_LABELS[layer.key]}
                layer={layer}
              />
            ))
          ) : (
            <>
              <Layer label="Their specific story" layer={depth.story} />
              {depth.hiddenNeeds.map((n, i) => (
                <Layer key={i} label={`Underlying need: ${n.need}`} layer={n} />
              ))}
              <Layer label="A contradiction in their view" layer={depth.contradiction} />
              {depth.reframe && (
                <Layer label="Your reframe of their need" layer={depth.reframe} />
              )}
            </>
          )}
        </ol>
        {depth.techniqueCeiling < 5 && (
          <p className="text-xs text-muted-foreground">
            Technique scores are capped at {depth.techniqueCeiling} at this
            depth. Good technique shows in where it gets you.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
