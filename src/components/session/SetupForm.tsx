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
import { MessageSquarePlus, Search, Siren, Smile, User, Shield } from "lucide-react";
import {
  TIMED_DURATION_MINUTES,
  type Difficulty,
  type Mode,
  type Scenario,
} from "@/types/session";
import {
  ESCALATION_ROLE_LABELS,
  type EscalationRole,
} from "@/types/escalation";
import { SetupLoading } from "./SetupLoading";

const scenarios: { value: Scenario; label: string; icon: React.ReactNode; description: string }[] = [
  {
    value: "DISCOVERY",
    label: "Discovery interview",
    icon: <Search className="h-5 w-5 text-primary" />,
    description: "Uncover a customer's needs. Scored on Continuous Discovery technique.",
  },
  {
    value: "ESCALATION",
    label: "Incident escalation",
    icon: <Siren className="h-5 w-5 text-orange-600" />,
    description: "Take the call after an incident. Scored on understanding the impact, ownership and composure.",
  },
  {
    value: "FEATURE_REQUEST",
    label: "Feature request",
    icon: <MessageSquarePlus className="h-5 w-5 text-sky-600" />,
    description: "A customer asks for a specific feature. Scored on finding the need behind it.",
  },
];

const difficultyMeta: { value: Difficulty; label: string; icon: React.ReactNode; color: string }[] = [
  {
    value: "FRIENDLY",
    label: "Friendly",
    icon: <Smile className="h-5 w-5 text-emerald-500" />,
    color: "border-emerald-500 bg-emerald-500/5",
  },
  {
    value: "REALISTIC",
    label: "Realistic",
    icon: <User className="h-5 w-5 text-amber-500" />,
    color: "border-amber-500 bg-amber-500/5",
  },
  {
    value: "TOUGH",
    label: "Tough",
    icon: <Shield className="h-5 w-5 text-red-500" />,
    color: "border-red-500 bg-red-500/5",
  },
];

const difficultyDescriptions: Record<Scenario, Record<Difficulty, string>> = {
  DISCOVERY: {
    FRIENDLY: "Open, talkative persona. Great for beginners.",
    REALISTIC: "Typical interviewee. Vague questions get vague answers.",
    TOUGH: "Busy, impatient. Only opens up to skilled questioning.",
  },
  ESCALATION: {
    FRIENDLY: "Upset but reasonable. Calms down once heard.",
    REALISTIC: "Angry. Needs ownership and a concrete plan.",
    TOUGH: "Furious, with executives watching. Re-escalates at any hedge.",
  },
  FEATURE_REQUEST: {
    FRIENDLY: "Holds the request loosely. Opens up once heard.",
    REALISTIC: "Steers back to the request. Clues need story questions.",
    TOUGH: "Wants a yes or a date. Pushes back on pitches.",
  },
};

const baseModes: { value: Mode; label: string; description: string }[] = [
  { value: "TEXT", label: "Text Chat", description: "Type your questions" },
  { value: "AUDIO", label: "Voice", description: "Speak your questions" },
  { value: "VIDEO", label: "Video Avatar", description: "Live video conversation" },
];

const timingDescriptions: Record<Scenario, { untimed: string; timed: string }> = {
  DISCOVERY: {
    untimed: "Take your time. Scored on how deep you get.",
    timed: "Aim for one concrete story and one underlying need, not the whole backstory.",
  },
  ESCALATION: {
    untimed: "Take the call at your own pace.",
    timed: "Explore two meaningful layers of the customer's situation in fifteen minutes.",
  },
  FEATURE_REQUEST: {
    untimed: "Take your time. Scored on how deep you get.",
    timed: "Explore a concrete story and the need behind the request, not the whole backstory.",
  },
};

/** One-click starters that fill the incident box. */
const incidentExamples: { label: string; seed: string }[] = [
  { label: "Azure VM Scale Sets", seed: "Azure VM Scale Sets" },
  { label: "Managed Kubernetes upgrades", seed: "Managed Kubernetes cluster upgrades" },
  {
    label: "Duplicate charges",
    seed: "A retry bug in our payments API double-charged 3% of a marketplace's buyers over a weekend.",
  },
  {
    label: "Stale analytics data",
    seed: "Our analytics warehouse sync silently stalled, and customers' dashboards showed two-day-old data before anyone noticed.",
  },
];

const roles = Object.keys(ESCALATION_ROLE_LABELS) as EscalationRole[];

interface SetupFormProps {
  /** Mode availability resolved at runtime on the server and passed down. */
  audioEnabled?: boolean;
  videoEnabled?: boolean;
  /** Prefill, e.g. when editing the description from an escalation's brief. */
  initialScenario?: Scenario;
  initialSeed?: string;
}

export function SetupForm({
  audioEnabled = false,
  videoEnabled = false,
  initialScenario = "DISCOVERY",
  initialSeed = "",
}: SetupFormProps) {
  const router = useRouter();
  const modes = baseModes.map((m) => ({
    ...m,
    enabled: m.value === "AUDIO" ? audioEnabled : m.value === "VIDEO" ? videoEnabled : true,
  }));
  const [scenario, setScenario] = useState<Scenario>(initialScenario);
  const [contextSeed, setContextSeed] = useState(initialSeed);
  const [featureRequest, setFeatureRequest] = useState("");
  const [role, setRole] = useState<EscalationRole>("PRODUCT_MANAGER");
  const [difficulty, setDifficulty] = useState<Difficulty>("REALISTIC");
  const [mode, setMode] = useState<Mode>("TEXT");
  const [timed, setTimed] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);

  const isEscalation = scenario === "ESCALATION";
  const isFeatureRequest = scenario === "FEATURE_REQUEST";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const seed = contextSeed.trim();
    if (isEscalation ? seed.length < 3 : seed.length < 10) {
      setError(
        isEscalation
          ? "Name a product or product area, or describe the incident"
          : "Please provide more context (at least 10 characters)"
      );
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
          contextSeed: seed,
          difficulty,
          mode,
          timed,
          role,
          ...(isFeatureRequest &&
            featureRequest.trim() && { featureRequest: featureRequest.trim() }),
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
        ...(isFeatureRequest && { requestSupplied: Boolean(featureRequest.trim()) }),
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
              <CardTitle>New Session</CardTitle>
              <CardDescription>
                Pick what you want to practice, then set up the customer.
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
                <div className="grid gap-3 sm:grid-cols-3">
                  {scenarios.map((s) => (
                    <button
                      key={s.value}
                      type="button"
                      aria-pressed={scenario === s.value}
                      onClick={() => setScenario(s.value)}
                      className={`flex flex-col items-start gap-1.5 rounded-lg border-2 p-4 text-left transition-all ${
                        scenario === s.value
                          ? "border-primary bg-primary/5"
                          : "border-border hover:border-primary/50 hover:scale-[1.02]"
                      }`}
                    >
                      {s.icon}
                      <span className="text-sm font-medium">{s.label}</span>
                      <span className="text-xs text-muted-foreground">{s.description}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Context seed / incident */}
              {isEscalation ? (
                <div className="space-y-2">
                  <Label htmlFor="context">Incident</Label>
                  <Textarea
                    id="context"
                    placeholder="A product or product area, like “Azure VM Scale Sets”, or a description of a specific incident."
                    value={contextSeed}
                    onChange={(e) => setContextSeed(e.target.value)}
                    rows={4}
                    className="resize-none"
                  />
                  <p className="text-xs text-muted-foreground">
                    We&apos;ll generate an incident, your brief and the customer
                    from this. You can review and edit the brief before the call.
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="text-xs text-muted-foreground">Or start from an example:</span>
                    {incidentExamples.map((example) => (
                      <button
                        key={example.label}
                        type="button"
                        onClick={() => setContextSeed(example.seed)}
                        className="rounded-full border px-3 py-1 text-xs font-medium transition-colors hover:border-primary hover:text-primary"
                      >
                        {example.label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : isFeatureRequest ? (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="context">Your Product</Label>
                    <Textarea
                      id="context"
                      placeholder="e.g., We're the PM team for a managed Kubernetes service. Our customers are platform teams at mid-size and large companies..."
                      value={contextSeed}
                      onChange={(e) => setContextSeed(e.target.value)}
                      rows={4}
                      className="resize-none"
                    />
                    <p className="text-xs text-muted-foreground">
                      Describe your product and who uses it. The more specific
                      you are, the more realistic the customer and their request.
                    </p>
                  </div>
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
                      Leave blank and the AI will invent a request. Either way,
                      the need behind it stays hidden until your debrief.
                    </p>
                  </div>
                </>
              ) : (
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
              )}

              {/* Role */}
              {isEscalation && (
                <div className="space-y-3">
                  <Label>Your role on the call</Label>
                  <div className="grid grid-cols-3 gap-3">
                    {roles.map((r) => (
                      <button
                        key={r}
                        type="button"
                        aria-pressed={role === r}
                        onClick={() => setRole(r)}
                        className={`rounded-lg border-2 p-3 text-center text-sm font-medium transition-all ${
                          role === r
                            ? "border-primary bg-primary/5"
                            : "border-border hover:border-primary/50"
                        }`}
                      >
                        {ESCALATION_ROLE_LABELS[r]}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Sets what your brief lets you offer: credits, engineering time, product help.
                  </p>
                </div>
              )}

              {/* Difficulty */}
              <div className="space-y-3">
                <Label>Difficulty</Label>
                <div className="grid grid-cols-3 gap-3">
                  {difficultyMeta.map((d) => (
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
                        {difficultyDescriptions[scenario][d.value]}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Timing */}
              <div className="space-y-3">
                <Label>Timing</Label>
                <div className="grid grid-cols-2 gap-3">
                  {[false, true].map((isTimed) => (
                    <button
                      key={String(isTimed)}
                      type="button"
                      onClick={() => setTimed(isTimed)}
                      className={`flex flex-col items-center gap-1 rounded-lg border-2 p-4 text-center transition-all ${
                        timed === isTimed
                          ? "border-primary bg-primary/5"
                          : "border-border hover:border-primary/50 hover:scale-[1.02]"
                      }`}
                    >
                      <span className="text-sm font-medium">
                        {isTimed ? `Timed (${TIMED_DURATION_MINUTES} min)` : "Untimed"}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {isTimed
                          ? timingDescriptions[scenario].timed
                          : timingDescriptions[scenario].untimed}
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
                {isEscalation ? "Continue to briefing" : "Start Interview"}
              </Button>
            </CardFooter>
          </>
        )}
      </Card>
    </form>
  );
}
