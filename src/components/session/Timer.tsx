"use client";

import { useState, useEffect } from "react";
import { Clock } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

export function formatElapsed(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  return `${Math.floor(safe / 60)}:${(safe % 60).toString().padStart(2, "0")}`;
}

export function useElapsedSeconds(startedAt: string): number {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const start = new Date(startedAt).getTime();
    const interval = setInterval(() => {
      setElapsed(Math.floor((Date.now() - start) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, [startedAt]);

  return elapsed;
}

/** Countdown label for a time budget: "12:34 left", then "+0:42 over". */
export function formatRemaining(
  elapsedSeconds: number,
  durationMinutes: number,
): { label: string; overtime: boolean } {
  const remaining = durationMinutes * 60 - elapsedSeconds;
  return remaining >= 0
    ? { label: `${formatElapsed(remaining)} left`, overtime: false }
    : { label: `+${formatElapsed(-remaining)} over`, overtime: true };
}

interface TimerProps {
  startedAt: string;
  durationMinutes: number;
}

export function Timer({ startedAt, durationMinutes }: TimerProps) {
  const elapsed = useElapsedSeconds(startedAt);
  const { label, overtime } = formatRemaining(elapsed, durationMinutes);

  return (
    <div
      className={`flex items-center gap-1.5 text-sm tabular-nums ${
        overtime ? "font-medium text-red-500" : "text-muted-foreground"
      }`}
      aria-label={`Interview time, ${durationMinutes} minute budget`}
    >
      <Clock className="h-4 w-4" />
      <span>{label}</span>
    </div>
  );
}

/** Shown once the budget runs out. Owns its ticking so the parent doesn't re-render. */
export function TimeUpNotice({ startedAt, durationMinutes }: TimerProps) {
  const elapsed = useElapsedSeconds(startedAt);
  if (elapsed < durationMinutes * 60) return null;

  return (
    <div className="px-4 pt-2">
      <Alert>
        <AlertDescription>
          Time&apos;s up. Wrap up the conversation. Anything learned from here
          on won&apos;t count toward depth reached.
        </AlertDescription>
      </Alert>
    </div>
  );
}
