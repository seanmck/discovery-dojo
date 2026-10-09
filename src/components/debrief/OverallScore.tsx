"use client";

import { useEffect, useState } from "react";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";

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

export function OverallScore({ score, caption }: { score: number; caption: string }) {
  const animatedScore = useCountUp(score);

  const gradientClass =
    score >= 4
      ? "from-emerald-500/10 to-emerald-500/5"
      : score >= 3
        ? "from-amber-500/10 to-amber-500/5"
        : "from-orange-500/10 to-orange-500/5";

  const overallColor =
    score >= 4
      ? "text-emerald-600"
      : score >= 3
        ? "text-yellow-500"
        : "text-orange-500";

  return (
    <Card className={`bg-gradient-to-b ${gradientClass} animate-scale-in`}>
      <CardHeader className="text-center">
        <CardTitle className="text-sm font-medium uppercase text-muted-foreground">
          Overall Score
        </CardTitle>
        <div className={`text-6xl font-bold ${overallColor}`}>
          {animatedScore.toFixed(1)}
        </div>
        <p className="text-sm text-muted-foreground">{caption}</p>
      </CardHeader>
    </Card>
  );
}
