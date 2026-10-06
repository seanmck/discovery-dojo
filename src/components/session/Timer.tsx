"use client";

import { useState, useEffect } from "react";
import { Clock } from "lucide-react";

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

interface TimerProps {
  startedAt: string;
}

export function Timer({ startedAt }: TimerProps) {
  const elapsed = useElapsedSeconds(startedAt);

  return (
    <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
      <Clock className="h-4 w-4" />
      <span>{formatElapsed(elapsed)}</span>
    </div>
  );
}
