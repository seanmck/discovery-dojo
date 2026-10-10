"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { trackEvent } from "@/lib/analytics/umami";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { Compass, MessageSquarePlus, Smile, User, Shield } from "lucide-react";
import {
  TIMED_DURATION_MINUTES,
  type Difficulty,
  type Mode,
  type Scenario,
} from "@/types/session";
import { SetupLoading } from "./SetupLoading";

const scenarios: {
  value: Scenario;
  label: string;
  icon: React.ReactNode;
  description: string;
  seedLabel: string;
  seedPlaceholder: string;
  seedHelp: string;
}[] = [
  {
    value: "DISCOVERY",
    label: "Open discovery",
    icon: <Compass className="h-5 w-5 text-primary" />,
    description: "Explore a problem space with a potential customer.",
    seedLabel: "Context Seed",
    seedPlaceholder:
      "e.g., We're building a tool to help remote teams run async standups. I want to explore how engineering managers currently handle team updates...",
    seedHelp:
      "Describe the product/problem space. The AI will generate a realistic customer persona based on this context.",
  },
  {
    value: "FEATURE_REQUEST",
    label: "Feature request",
    icon: <MessageSquarePlus className="h-5 w-5 text-primary" />,
    description: "An existing customer asks for a specific feature. Find the need behind it.",
    seedLabel: "Your Product",
    seedPlaceholder:
      "e.g., We're the PM team for a managed Kubernetes service. Our customers are platform teams at mid-size and large companies...",
    seedHelp:
      "Describe your product and who uses it. The more specific you are, the more realistic the customer and their request.",
  },
];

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
  const [scenario, setScenario] = useState<Scenario>("DISCOVERY");
  const [contextSeed, setContextSeed] = useState("");
  const [featureRequest, setFeatureRequest] = useState("");
  const [difficulty, setDifficulty] = useState<Difficulty>("REALISTIC");
  const [mode, setMode] = useState<Mode>("TEXT");
  const [timed, setTimed] = useState(false);
  const [error, setError] = useState("");
  const selectedScenario = scenarios.find((s) => s.value === scenario)!;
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
        body: JSON.stringify({
          scenario,
          contextSeed,
          ...(scenario === "FEATURE_REQUEST" &&
            featureRequest.trim() && { featureRequest: featureRequest.trim() }),
          difficulty,
          mode,
          timed,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to create session");
      }

      const data = await res.json();
      setReady(true);
      trackEvent("session_created", {
        scenario,
        difficulty,
        mode,
        timed,
        ...(scenario === "FEATURE_REQUEST" && {
          requestSupplied: Boolean(featureRequest.trim()),
        }),
      });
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
            scenario={scenario}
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

              {/* Scenario */}
              <div className="space-y-3">
                <Label>Scenario</Label>
                <div className="grid grid-cols-2 gap-3">
                  {scenarios.map((s) => (
                    <button
                      key={s.value}
                      type="button"
                      onClick={() => setScenario(s.value)}
                      aria-pressed={scenario === s.value}
                      className={`flex flex-col items-center gap-2 rounded-lg border-2 p-4 text-center transition-all ${
                        scenario === s.value
                          ? "border-primary bg-primary/5"
                          : "border-border hover:border-primary/50 hover:scale-[1.02]"
                      }`}
                    >
                      {s.icon}
                      <span className="text-sm font-medium">{s.label}</span>
                      <span className="text-xs text-muted-foreground">
                        {s.description}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Context Seed */}
              <div className="space-y-2">
                <Label htmlFor="context">{selectedScenario.seedLabel}</Label>
                <Textarea
                  id="context"
                  placeholder={selectedScenario.seedPlaceholder}
                  value={contextSeed}
                  onChange={(e) => setContextSeed(e.target.value)}
                  rows={4}
                  className="resize-none"
                />
                <p className="text-xs text-muted-foreground">
                  {selectedScenario.seedHelp}
                </p>
              </div>

              {/* Optional request to practice against */}
              {scenario === "FEATURE_REQUEST" && (
                <div className="space-y-2">
                  <Label htmlFor="feature-request">
                    Request you keep hearing{" "}
                    <span className="font-normal text-muted-foreground">(optional)</span>
                  </Label>
                  <Input
                    id="feature-request"
                    placeholder="e.g., Customers keep asking for SSO"
                    value={featureRequest}
                    onChange={(e) => setFeatureRequest(e.target.value)}
                    maxLength={200}
                  />
                  <p className="text-xs text-muted-foreground">
                    Leave blank and the AI will invent a request. Either way, the
                    need behind it stays hidden until your debrief.
                  </p>
                </div>
              )}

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
