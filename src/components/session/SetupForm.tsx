"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { trackEvent } from "@/lib/analytics/umami";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Smile, User, Shield } from "lucide-react";
import {
  TIMED_DURATION_MINUTES,
  type Difficulty,
  type Mode,
} from "@/types/session";
import { SetupLoading } from "./SetupLoading";

const difficulties: { value: Difficulty; label: string; icon: React.ReactNode; description: string; color: string }[] = [
  {
    value: "FRIENDLY",
    label: "Friendly",
    icon: <Smile className="h-5 w-5 text-emerald-500" />,
    description: "Open, talkative persona. Great for beginners.",
    color: "border-emerald-500 bg-emerald-500/5",
  },
  {
    value: "REALISTIC",
    label: "Realistic",
    icon: <User className="h-5 w-5 text-amber-500" />,
    description: "Typical interviewee. Vague questions get vague answers.",
    color: "border-amber-500 bg-amber-500/5",
  },
  {
    value: "TOUGH",
    label: "Tough",
    icon: <Shield className="h-5 w-5 text-red-500" />,
    description: "Busy, impatient. Only opens up to skilled questioning.",
    color: "border-red-500 bg-red-500/5",
  },
];

const baseModes: { value: Mode; label: string; description: string }[] = [
  { value: "TEXT", label: "Text Chat", description: "Type your questions" },
  { value: "AUDIO", label: "Voice", description: "Speak your questions" },
  { value: "VIDEO", label: "Video Avatar", description: "Live video conversation" },
];

const timingOptions: { timed: boolean; label: string; description: string }[] = [
  {
    timed: false,
    label: "Untimed",
    description: "Take your time. Scored on how deep you get.",
  },
  {
    timed: true,
    label: `Timed (${TIMED_DURATION_MINUTES} min)`,
    description: "A real-world challenge. Only depth reached in time counts.",
  },
];

interface SetupFormProps {
  /** Mode availability resolved at runtime on the server and passed down. */
  audioEnabled?: boolean;
  videoEnabled?: boolean;
}

export function SetupForm({ audioEnabled = false, videoEnabled = false }: SetupFormProps) {
  const router = useRouter();
  const modes = baseModes.map((m) => ({
    ...m,
    enabled: m.value === "AUDIO" ? audioEnabled : m.value === "VIDEO" ? videoEnabled : true,
  }));
  const [contextSeed, setContextSeed] = useState("");
  const [difficulty, setDifficulty] = useState<Difficulty>("REALISTIC");
  const [mode, setMode] = useState<Mode>("TEXT");
  const [timed, setTimed] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (contextSeed.trim().length < 10) {
      setError("Please provide more context (at least 10 characters)");
      return;
    }

    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contextSeed, difficulty, mode, timed }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to create session");
      }

      const data = await res.json();
      setReady(true);
      trackEvent("session_created", { difficulty, mode, timed });
      // Brief "ready" beat so the loading screen can show completion.
      setTimeout(() => router.push(`/session/${data.id}`), 600);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <Card className={`mx-auto max-w-2xl animate-fade-in-up ${loading ? "py-0" : ""}`}>
        {loading ? (
          <SetupLoading
            contextSeed={contextSeed}
            difficulty={difficulty}
            mode={mode}
            timed={timed}
            done={ready}
          />
        ) : (
          <>
            <CardHeader>
              <CardTitle>New Interview Session</CardTitle>
              <CardDescription>
                Set up your practice discovery interview. Describe the product or
                problem space you want to explore.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              {/* Context Seed */}
              <div className="space-y-2">
                <Label htmlFor="context">Context Seed</Label>
                <Textarea
                  id="context"
                  placeholder="e.g., We're building a tool to help remote teams run async standups. I want to explore how engineering managers currently handle team updates..."
                  value={contextSeed}
                  onChange={(e) => setContextSeed(e.target.value)}
                  rows={4}
                  className="resize-none"
                />
                <p className="text-xs text-muted-foreground">
                  Describe the product/problem space. The AI will generate a
                  realistic customer persona based on this context.
                </p>
              </div>

              {/* Difficulty */}
              <div className="space-y-3">
                <Label>Difficulty</Label>
                <div className="grid grid-cols-3 gap-3">
                  {difficulties.map((d) => (
                    <button
                      key={d.value}
                      type="button"
                      onClick={() => setDifficulty(d.value)}
                      className={`flex flex-col items-center gap-2 rounded-lg border-2 p-4 text-center transition-all ${
                        difficulty === d.value
                          ? d.color
                          : "border-border hover:border-primary/50 hover:scale-[1.02]"
                      }`}
                    >
                      {d.icon}
                      <span className="text-sm font-medium">{d.label}</span>
                      <span className="text-xs text-muted-foreground">
                        {d.description}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Timing */}
              <div className="space-y-3">
                <Label>Timing</Label>
                <div className="grid grid-cols-2 gap-3">
                  {timingOptions.map((t) => (
                    <button
                      key={t.label}
                      type="button"
                      onClick={() => setTimed(t.timed)}
                      className={`flex flex-col items-center gap-1 rounded-lg border-2 p-4 text-center transition-all ${
                        timed === t.timed
                          ? "border-primary bg-primary/5"
                          : "border-border hover:border-primary/50 hover:scale-[1.02]"
                      }`}
                    >
                      <span className="text-sm font-medium">{t.label}</span>
                      <span className="text-xs text-muted-foreground">
                        {t.description}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Mode */}
              <div className="space-y-3">
                <Label>Mode</Label>
                <div className="grid grid-cols-3 gap-3">
                  {modes.map((m) => (
                    <button
                      key={m.value}
                      type="button"
                      onClick={() => m.enabled && setMode(m.value)}
                      disabled={!m.enabled}
                      className={`flex flex-col items-center gap-1 rounded-lg border-2 p-4 text-center transition-all ${
                        !m.enabled
                          ? "border-border opacity-40 cursor-not-allowed"
                          : mode === m.value
                            ? "border-primary bg-primary/5"
                            : "border-border hover:border-primary/50 hover:scale-[1.02]"
                      }`}
                    >
                      <span className="text-sm font-medium">{m.label}</span>
                      <span className="text-xs text-muted-foreground">
                        {m.enabled ? m.description : "Coming soon"}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </CardContent>
            <CardFooter>
              <Button type="submit" className="w-full">
                Start Interview
              </Button>
            </CardFooter>
          </>
        )}
      </Card>
    </form>
  );
}
