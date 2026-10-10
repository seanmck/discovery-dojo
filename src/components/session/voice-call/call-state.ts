import type { CSSProperties } from "react";

export type CallPhase =
  | "connecting"
  | "speaking"
  | "listening"
  | "userTalking"
  | "thinking"
  | "interrupted"
  | "idle";

export interface CallStatus {
  text: string;
  hint: string;
  /** Neutral (not accent) colour for states where nothing is happening. */
  muted: boolean;
}

export function getCallStatus(
  phase: CallPhase,
  personaFirstName: string,
  isUnmuted: boolean,
): CallStatus {
  const text = {
    connecting: "Connecting…",
    speaking: `${personaFirstName} is speaking`,
    listening: "Listening",
    userTalking: "Hearing you…",
    thinking: `${personaFirstName} is thinking…`,
    interrupted: "Interrupted",
    idle: "Microphone off",
  }[phase];

  const hint = !isUnmuted
    ? "Unmute to talk, or type a question"
    : phase === "speaking"
      ? "Start talking to interrupt"
      : phase === "listening"
        ? "Ask your next question"
        : "";

  return { text, hint, muted: phase === "idle" || phase === "interrupted" };
}

export interface CallLayout {
  /** Below this width the transcript becomes a bottom sheet. */
  narrow: boolean;
  compact: boolean;
  short: boolean;
  /** Narrow viewport with the transcript sheet open: the stage shrinks. */
  narrowOpen: boolean;
  buttonSize: number;
  micSize: number;
  portraitSize: number;
  drawerWidth: number;
}

export function computeCallLayout(
  width: number,
  height: number,
  transcriptOpen: boolean,
): CallLayout {
  const narrow = width < 760;
  const compact = width < 480;
  const narrowOpen = narrow && transcriptOpen;
  return {
    narrow,
    compact,
    short: height < 680,
    narrowOpen,
    buttonSize: compact ? 48 : narrow ? 52 : 56,
    micSize: compact ? 64 : narrow ? 68 : 72,
    portraitSize: narrowOpen
      ? 84
      : Math.max(
          96,
          Math.min(
            compact ? 150 : narrow ? 180 : 220,
            Math.round(height * 0.24),
          ),
        ),
    drawerWidth: Math.min(400, Math.round(width * 0.42)),
  };
}

/** Where a side drawer (transcript or brief) sits: a right panel, or a bottom sheet when narrow. */
export function drawerPosition(
  layout: CallLayout,
  open: boolean,
): CSSProperties {
  return layout.narrow
    ? {
        left: 0,
        right: 0,
        top: "30%",
        bottom: layout.micSize + 32,
        borderRadius: "16px 16px 0 0",
        transform: open ? "translateY(0)" : "translateY(110%)",
      }
    : {
        top: 0,
        bottom: 8,
        right: 0,
        width: layout.drawerWidth,
        borderRadius: "14px 0 0 14px",
        transform: open ? "translateX(0)" : "translateX(110%)",
      };
}

export function getInitials(name: string): string {
  return name
    .split(" ")
    .map((word) => word[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}
