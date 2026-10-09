import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { CauseClaim, ClaimVerdict } from "@/types/scoring";

const VERDICT: Record<ClaimVerdict, { label: string; className: string }> = {
  MATCHES: { label: "Matches", className: "bg-emerald-500/12 text-emerald-700" },
  BEYOND: { label: "Beyond the RCA", className: "bg-amber-500/15 text-amber-800" },
  CONTRADICTS: { label: "Contradicts", className: "bg-red-500/12 text-red-700" },
  DISCLOSES_INTERNAL: {
    label: "Shared internal",
    className: "bg-red-500/12 text-red-700",
  },
};

/** Every claim the interviewer made about the cause, checked against the RCA. */
export function ClaimsCheck({
  claims,
  ceiling,
}: {
  claims: CauseClaim[];
  ceiling: number;
}) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">What you said about the cause</CardTitle>
        <CardDescription>
          {claims.length === 0
            ? "You didn't explain the cause, so there was nothing to check against the RCA."
            : ceiling < 5
              ? `Each claim checked against the RCA. Explaining the cause is capped at ${ceiling}: clarity can't make up for saying something the RCA doesn't support.`
              : "Each claim checked against the RCA. Everything you said held up."}
        </CardDescription>
      </CardHeader>
      {claims.length > 0 && (
        <CardContent>
          <ul className="flex flex-col divide-y">
            {claims.map((claim, i) => {
              const verdict = VERDICT[claim.verdict];
              return (
                <li key={i} className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <blockquote className="min-w-0 flex-1 text-sm italic">
                      “{claim.quote}”
                    </blockquote>
                    <span
                      className={`flex-none rounded px-1.5 py-px font-mono text-[11px] font-medium ${verdict.className}`}
                    >
                      {verdict.label}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    <span className="font-medium text-foreground">{claim.rcaSection}.</span>{" "}
                    {claim.explanation}
                  </p>
                </li>
              );
            })}
          </ul>
        </CardContent>
      )}
    </Card>
  );
}
