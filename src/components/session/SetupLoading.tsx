"use client";

import { useEffect, useState } from "react";
import { Check, User } from "lucide-react";
import {
  TIMED_DURATION_MINUTES,
  type Difficulty,
  type Mode,
  type Scenario,
} from "@/types/session";

const STEPS: Record<Scenario, string[]> = {
  DISCOVERY: [
    "Crafting personality",
    "Building backstory",
    "Setting the scene",
    "Preparing interview",
  ],
  ESCALATION: [
    "Writing the incident",
    "Drafting your brief and RCA",
    "Creating the customer",
    "Preparing the call",
  ],
  FEATURE_REQUEST: [
    "Finding the real need",
    "Shaping their request",
    "Building backstory",
    "Preparing interview",
  ],
};

const COPY: Record<Scenario, { working: string; ready: string; next: string; seconds: number }> = {
  DISCOVERY: {
    working: "Setting up your interview",
    ready: "Your interviewee is ready",
    next: "Starting interview…",
    seconds: 10,
  },
  // Two generation steps: the incident, then the customer built from it.
  ESCALATION: {
    working: "Setting up your escalation",
    ready: "Your brief is ready",
    next: "Opening your brief…",
    seconds: 55,
  },
  // The scenario (request, need, clue ladder) roughly doubles the persona.
  FEATURE_REQUEST: {
    working: "Setting up your interview",
    ready: "Your customer is ready",
    next: "Starting interview…",
    seconds: 30,
  },
};

const DIFFICULTY: Record<Difficulty, { label: string; dot: string }> = {
  FRIENDLY: { label: "Friendly", dot: "bg-emerald-500" },
  REALISTIC: { label: "Realistic", dot: "bg-amber-500" },
  TOUGH: { label: "Tough", dot: "bg-red-500" },
};

const MODE_LABEL: Record<Mode, string> = {
  TEXT: "Text Chat",
  AUDIO: "Voice",
  VIDEO: "Video Avatar",
};

const TICK_MS = 100;
const RING_RADIUS = 62;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

interface SetupLoadingProps {
  scenario?: Scenario;
  contextSeed: string;
  difficulty: Difficulty;
  mode: Mode;
  timed: boolean;
  /** Set true once POST /api/sessions resolves; shows the "ready" beat. */
  done?: boolean;
  /** Typical setup time; progress eases toward 95% over this window. */
  expectedSeconds?: number;
}

export function SetupLoading({
  scenario = "DISCOVERY",
  contextSeed,
  difficulty,
  mode,
  timed,
  done = false,
  expectedSeconds = COPY[scenario].seconds,
}: SetupLoadingProps) {
  const [elapsed, setElapsed] = useState(0);
  const steps = STEPS[scenario];
  const copy = COPY[scenario];

  useEffect(() => {
    if (done) return;
    const start = performance.now();
    const id = setInterval(
      () => setElapsed((performance.now() - start) / 1000),
      TICK_MS
    );
    return () => clearInterval(id);
  }, [done]);

  // The API is a single request, so progress is a time-based estimate: it
  // eases toward 95% over expectedSeconds and holds there until done.
  const k = 1 - Math.exp(-3);
  const progress = done
    ? 1
    : 0.95 * Math.min(1, (1 - Math.exp((-3 * elapsed) / expectedSeconds)) / k);
  const stepIdx = done
    ? steps.length
    : Math.min(steps.length - 1, Math.floor(elapsed / (expectedSeconds / steps.length)));
  const diff = DIFFICULTY[difficulty];

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center gap-7 px-8 pt-12 pb-8 animate-fade-in-up"
    >
      {/* Portrait with progress ring */}
      <div className="relative size-32">
        <div className="absolute inset-0 motion-safe:animate-[spin_4s_linear_infinite]">
          <svg viewBox="0 0 128 128" className="size-full -rotate-90" aria-hidden>
            <circle cx="64" cy="64" r={RING_RADIUS} fill="none" strokeWidth="4" className="stroke-muted" />
            <circle
              cx="64"
              cy="64"
              r={RING_RADIUS}
              fill="none"
              strokeWidth="4"
              className="stroke-primary"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={RING_CIRCUMFERENCE * (1 - progress)}
              style={{ transition: `stroke-dashoffset ${done ? 300 : TICK_MS}ms linear` }}
            />
          </svg>
        </div>
        <div
          className={`absolute inset-3 flex items-center justify-center rounded-full ${
            done ? "bg-primary/10 animate-scale-in" : "bg-muted motion-safe:animate-breathe"
          }`}
        >
          {done ? (
            <Check className="size-11 text-primary" strokeWidth={2.5} />
          ) : (
            <User className="size-11 text-muted-foreground" strokeWidth={1.5} />
          )}
        </div>
      </div>

      {/* Headline */}
      <div className="flex flex-col items-center gap-1.5 text-center">
        <span className="font-mono text-[11px] uppercase tracking-widest text-primary">
          {done ? "Ready" : copy.working}
        </span>
        <h2 key={stepIdx} className="text-2xl font-semibold tracking-tight animate-fade-in">
          {done ? copy.ready : `${steps[stepIdx]}…`}
        </h2>
        <p className="text-sm text-muted-foreground">
          {done ? copy.next : `Usually takes about ${expectedSeconds} seconds`}
        </p>
      </div>

      {/* Steps */}
      <ol className="flex w-full max-w-[300px] flex-col gap-3">
        {steps.map((label, i) => {
          const complete = i < stepIdx;
          const active = i === stepIdx;
          return (
            <li
              key={label}
              className={`flex items-center gap-3 text-sm transition-colors ${
                complete || active ? "text-foreground" : "text-muted-foreground"
              } ${active ? "font-semibold" : ""}`}
            >
              <span
                className={`flex size-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                  complete ? "border-primary bg-primary" : active ? "border-primary" : "border-border"
                }`}
              >
                {complete && <Check className="size-3 text-primary-foreground" strokeWidth={3.5} />}
                {active && <span className="size-2 rounded-full bg-primary motion-safe:animate-pulse" />}
              </span>
              {label}
            </li>
          );
        })}
      </ol>

      {/* Context recap */}
      <div className="flex w-full flex-col gap-2.5 rounded-lg bg-muted p-4">
        <span className="text-xs font-medium text-muted-foreground">Based on your context</span>
        <p className="line-clamp-2 text-sm leading-relaxed text-pretty">{contextSeed}</p>
        <div className="flex flex-wrap gap-1.5">
          {scenario === "FEATURE_REQUEST" && (
            <Chip dot="bg-primary">Feature request</Chip>
          )}
          <Chip dot={diff.dot}>{diff.label}</Chip>
          <Chip dot="bg-muted-foreground">
            {timed ? `Timed · ${TIMED_DURATION_MINUTES} min` : "Untimed"}
          </Chip>
          <Chip dot="bg-primary">{MODE_LABEL[mode]}</Chip>
        </div>
      </div>
    </div>
  );
}

function Chip({ dot, children }: { dot: string; children: React.ReactNode }) {
  return (
    <span className="flex items-center gap-1.5 rounded-full border bg-card px-2.5 py-0.5 text-xs font-medium">
      <span className={`size-1.5 rounded-full ${dot}`} />
      {children}
    </span>
  );
}
