import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import type { FeatureRequestScenario } from "@/types/session";
import { MessageSquarePlus, Target } from "lucide-react";

interface RequestVsNeedProps {
  scenario: FeatureRequestScenario;
  personaFirstName: string;
  /** The PM's closing statement of the need; null if skipped. */
  reframe: string | null;
}

/** The feature-request debrief's headline: what they asked for vs. what they needed. */
export function RequestVsNeed({
  scenario,
  personaFirstName,
  reframe,
}: RequestVsNeedProps) {
  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold">The Request vs. the Need</h3>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="gap-3 border-t-4 border-t-muted-foreground/40">
          <CardHeader>
            <div className="flex items-center gap-2 text-xs font-medium uppercase text-muted-foreground">
              <MessageSquarePlus className="h-4 w-4" />
              They asked for
            </div>
            <CardTitle className="text-base leading-snug">
              {scenario.requestedFeature}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              &ldquo;{scenario.customerRationale}&rdquo;
            </p>
          </CardContent>
        </Card>

        <Card className="gap-3 border-t-4 border-t-emerald-500">
          <CardHeader>
            <div className="flex items-center gap-2 text-xs font-medium uppercase text-emerald-600">
              <Target className="h-4 w-4" />
              They needed
            </div>
            <CardTitle className="text-base leading-snug">
              {scenario.rootNeed.summary}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm text-muted-foreground">
            <p>
              <span className="font-medium text-foreground">Outcome they&apos;re after:</span>{" "}
              {scenario.rootNeed.desiredOutcome}
            </p>
            <p>
              <span className="font-medium text-foreground">Why now:</span>{" "}
              {scenario.rootNeed.whyNow}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="space-y-4">
          <div>
            <p className="mb-1 text-xs font-medium uppercase text-muted-foreground">
              Your reframe
            </p>
            {reframe ? (
              <p className="text-sm">&ldquo;{reframe}&rdquo;</p>
            ) : (
              <p className="text-sm text-muted-foreground">
                Skipped. Next time, try putting {personaFirstName}&apos;s need into
                words before you see it here.
              </p>
            )}
          </div>

          <Separator />

          <div>
            <p className="mb-1 text-xs font-medium uppercase text-muted-foreground">
              Why the request falls short
            </p>
            <p className="text-sm">{scenario.whyRequestFallsShort}</p>
            <p className="mt-2 text-sm text-muted-foreground">
              <span className="font-medium text-foreground">Why they&apos;d still want it:</span>{" "}
              {scenario.nearTermReason}
            </p>
          </div>

          <div>
            <p className="mb-1 text-xs font-medium uppercase text-muted-foreground">
              Directions that would serve the need better
            </p>
            <ul className="list-inside list-disc space-y-1 text-sm">
              {scenario.betterDirections.map((d, i) => (
                <li key={i}>{d}</li>
              ))}
            </ul>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">How the need could be uncovered</CardTitle>
          <CardDescription>
            {personaFirstName} gave up each clue only to the right kind of question.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ol className="space-y-3">
            {scenario.revealLadder.map((c, i) => (
              <li key={i} className="flex gap-3">
                <span className="flex size-6 flex-none items-center justify-center rounded-full border text-xs font-semibold">
                  {i + 1}
                </span>
                <div className="min-w-0 space-y-0.5">
                  <p className="text-sm">{c.clue}</p>
                  <p className="text-xs text-muted-foreground">
                    Earned by {c.unlockedBy.charAt(0).toLowerCase()}
                    {c.unlockedBy.slice(1)}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}
