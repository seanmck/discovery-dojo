"use client";

import { useState } from "react";
import type { Scenario } from "@/types/session";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

interface ScoreDataPoint {
  date: string;
  score: number;
  scenario: Scenario;
}

interface ScoreTrendProps {
  /** Oldest first. */
  data: ScoreDataPoint[];
}

// Deep teal matching primary: oklch(0.55 0.14 175)
const BRAND_TEAL = "oklch(0.55 0.14 175)";

const SCENARIO_LABELS: Record<Scenario, string> = {
  DISCOVERY: "Discovery",
  ESCALATION: "Escalation",
  FEATURE_REQUEST: "Feature request",
};

export function ScoreTrend({ data: allData }: ScoreTrendProps) {
  // Scores from different scenarios aren't on the same scale; chart one at a time.
  const available = (Object.keys(SCENARIO_LABELS) as Scenario[]).filter(
    (scenario) => allData.filter((d) => d.scenario === scenario).length >= 2,
  );
  const [selected, setSelected] = useState<Scenario | null>(null);
  const scenario = selected ?? available[0];
  const data = allData
    .filter((d) => d.scenario === scenario)
    .map((d, i) => ({ ...d, label: `#${i + 1}` }));

  if (data.length < 2) {
    return null;
  }

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5">
          <CardTitle className="text-base">Score Trend</CardTitle>
          <CardDescription>
            Your overall scores over your last {data.length}{" "}
            {SCENARIO_LABELS[scenario].toLowerCase()} sessions
          </CardDescription>
        </div>
        {available.length > 1 && (
          <div role="tablist" aria-label="Scenario" className="flex rounded-lg bg-muted p-[3px]">
            {available.map((value) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={value === scenario}
                onClick={() => setSelected(value)}
                className={`rounded-md px-3 py-1 text-[13px] font-medium transition-colors ${
                  value === scenario
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {SCENARIO_LABELS[value]}
              </button>
            ))}
          </div>
        )}
      </CardHeader>
      <CardContent>
        <div className="h-[280px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis
                dataKey="label"
                className="text-xs"
                tick={{ fontSize: 12 }}
              />
              <YAxis
                domain={[0, 5]}
                ticks={[1, 2, 3, 4, 5]}
                className="text-xs"
                tick={{ fontSize: 12 }}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (active && payload && payload.length) {
                    return (
                      <div className="rounded-lg border bg-background p-2 shadow-sm">
                        <p className="text-sm font-medium">
                          Score: {(payload[0].value as number).toFixed(1)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {payload[0].payload.date}
                        </p>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Line
                type="monotone"
                dataKey="score"
                stroke={BRAND_TEAL}
                strokeWidth={2}
                dot={{ fill: BRAND_TEAL, strokeWidth: 2 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
