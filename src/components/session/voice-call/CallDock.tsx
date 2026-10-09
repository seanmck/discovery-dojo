"use client";

import { FileText, Keyboard, MessageSquare, Mic, MicOff } from "lucide-react";
import type { CallLayout } from "./call-state";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--vc-accent)";

interface CallDockProps {
  layout: CallLayout;
  transcriptOpen: boolean;
  captionsOn: boolean;
  composerOpen: boolean;
  isUnmuted: boolean;
  /** Extra box-shadow spread (px) on the mic button while the user talks. */
  micRing: number;
  disabled: boolean;
  onToggleCaptions: () => void;
  onToggleComposer: () => void;
  onToggleMic: () => void;
  onToggleTranscript: () => void;
  briefOpen?: boolean;
  /** Shown only when the call has a brief (escalations). */
  onToggleBrief?: () => void;
  onEnd: () => void;
}

export function CallDock({
  layout,
  transcriptOpen,
  captionsOn,
  composerOpen,
  isUnmuted,
  micRing,
  disabled,
  onToggleCaptions,
  onToggleComposer,
  onToggleMic,
  onToggleTranscript,
  briefOpen = false,
  onToggleBrief,
  onEnd,
}: CallDockProps) {
  const { compact, buttonSize, micSize } = layout;
  const size = { width: buttonSize, height: buttonSize };

  return (
    <div
      className="mt-auto flex flex-none items-center justify-center px-4 pt-2 pb-6"
      style={{ gap: compact ? 10 : 12 }}
    >
      {!transcriptOpen && (
        <>
          <ToggleButton
            on={captionsOn}
            onClick={onToggleCaptions}
            label="Captions (C)"
            style={size}
            className="font-mono text-[13px] font-medium"
          >
            CC
          </ToggleButton>
          <ToggleButton
            on={composerOpen}
            onClick={onToggleComposer}
            label="Type a question (K)"
            style={size}
          >
            <Keyboard className="size-5" />
          </ToggleButton>
        </>
      )}

      <button
        type="button"
        onClick={onToggleMic}
        disabled={disabled}
        aria-pressed={isUnmuted}
        aria-label={isUnmuted ? "Mute (M)" : "Unmute (M)"}
        title={isUnmuted ? "Mute (M)" : "Unmute (M)"}
        className={`flex flex-none cursor-pointer items-center justify-center rounded-full transition-[box-shadow,background-color] duration-100 disabled:cursor-default disabled:opacity-50 ${focusRing} ${
          isUnmuted
            ? "bg-(--vc-mic-bg) text-(--vc-mic-fg)"
            : "bg-(--vc-danger) text-white"
        }`}
        style={{
          width: micSize,
          height: micSize,
          boxShadow: `0 0 0 ${micRing}px var(--vc-accent-soft)`,
        }}
      >
        {isUnmuted ? <Mic className="size-[26px]" /> : <MicOff className="size-[26px]" />}
      </button>

      <ToggleButton
        on={transcriptOpen}
        onClick={onToggleTranscript}
        label="Transcript (T)"
        style={size}
      >
        <MessageSquare className="size-5" />
      </ToggleButton>

      {onToggleBrief && (
        <ToggleButton
          on={briefOpen}
          onClick={onToggleBrief}
          label="Brief (B)"
          style={size}
        >
          <FileText className="size-5" />
        </ToggleButton>
      )}

      <div className="flex-none" style={{ width: compact ? 0 : 8 }} />

      <button
        type="button"
        onClick={onEnd}
        disabled={disabled}
        title="End interview and get scorecard"
        className={`flex flex-none cursor-pointer items-center gap-2 rounded-full bg-(--vc-danger) text-[15px] font-semibold text-white hover:brightness-108 disabled:cursor-default disabled:opacity-50 ${focusRing}`}
        style={{ height: buttonSize, padding: `0 ${compact ? 16 : 22}px` }}
      >
        <span className="size-2.5 rounded-[2px] bg-current" />
        {compact ? "End" : "End interview"}
      </button>
    </div>
  );
}

function ToggleButton({
  on,
  onClick,
  label,
  style,
  className = "",
  children,
}: {
  on: boolean;
  onClick: () => void;
  label: string;
  style: React.CSSProperties;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      aria-label={label}
      title={label}
      className={`flex flex-none cursor-pointer items-center justify-center rounded-full border border-(--vc-border) transition-colors duration-200 ${focusRing} ${
        on
          ? "bg-(--vc-accent) text-(--vc-accent-fg)"
          : "bg-(--vc-surface) text-(--vc-fg) hover:bg-(--vc-surface-2)"
      } ${className}`}
      style={style}
    >
      {children}
    </button>
  );
}
