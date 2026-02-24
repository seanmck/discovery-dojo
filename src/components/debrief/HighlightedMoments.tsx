"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { HighlightedMoment } from "@/types/scoring";
import { ThumbsUp, AlertTriangle, GraduationCap } from "lucide-react";

interface HighlightedMomentsProps {
  moments: HighlightedMoment[];
}

const momentConfig = {
  STRONG: {
    icon: ThumbsUp,
    label: "Strong Moment",
    variant: "default" as const,
    borderColor: "border-l-green-500",
    iconBg: "bg-emerald-500/15 text-emerald-600",
  },
  MISSED: {
    icon: AlertTriangle,
    label: "Missed Opportunity",
    variant: "destructive" as const,
    borderColor: "border-l-orange-500",
    iconBg: "bg-orange-500/15 text-orange-600",
  },
  COACHING: {
    icon: GraduationCap,
    label: "Coaching Moment",
    variant: "secondary" as const,
    borderColor: "border-l-blue-500",
    iconBg: "bg-blue-500/15 text-blue-600",
  },
};

export function HighlightedMoments({ moments }: HighlightedMomentsProps) {
  if (moments.length === 0) return null;

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold">Key Moments</h3>
      {moments.map((moment, i) => {
        const config = momentConfig[moment.type];
        const Icon = config.icon;

        return (
          <Card
            key={i}
            className={`border-l-4 ${config.borderColor} animate-fade-in-up`}
            style={{ animationDelay: `${i * 100}ms` }}
          >
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <div className={`flex h-7 w-7 items-center justify-center rounded-full ${config.iconBg}`}>
                  <Icon className="h-3.5 w-3.5" />
                </div>
                <Badge variant={config.variant}>{config.label}</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {/* Exchange */}
              <div className="space-y-2 rounded-lg bg-muted/50 p-3">
                <div>
                  <span className="text-xs font-medium text-muted-foreground">
                    You asked:
                  </span>
                  <p className="text-sm">{moment.exchange.userMessage}</p>
                </div>
                <div>
                  <span className="text-xs font-medium text-muted-foreground">
                    They responded:
                  </span>
                  <p className="text-sm">{moment.exchange.assistantResponse}</p>
                </div>
              </div>

              {/* Explanation */}
              <CardDescription>{moment.explanation}</CardDescription>

              {/* Alternative suggestion */}
              {moment.alternative && (
                <div className="rounded-lg border border-dashed p-3">
                  <span className="text-xs font-medium text-muted-foreground">
                    Try instead:
                  </span>
                  <p className="text-sm italic">{moment.alternative}</p>
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
