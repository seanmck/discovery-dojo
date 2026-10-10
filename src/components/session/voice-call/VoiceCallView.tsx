"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Send } from "lucide-react";
import { AppLogo } from "@/components/layout/AppLogo";
import { useElementSize } from "@/hooks/useElementSize";
import { useMicLevel } from "@/hooks/useMicLevel";
import { formatRemaining, useElapsedSeconds } from "../Timer";
import type { SessionMessage } from "@/types/session";
import type { EscalationBrief } from "@/types/escalation";
import { BriefDrawer } from "./BriefDrawer";
import { CallDock } from "./CallDock";
import { CallStage, type Caption } from "./CallStage";
import { EndCallOverlay } from "./EndCallOverlay";
import { TranscriptDrawer } from "./TranscriptDrawer";
import {
  computeCallLayout,
  getCallStatus,
  type CallPhase,
} from "./call-state";

interface VoiceCallViewProps {
  isVideo: boolean;
  difficulty: string;
  startedAt: string;
  durationMinutes: number | null;
  personaName: string;
  personaOccupation: string;
  personaCompany: string;
  personaImageUrl: string | null;
  avatarStream: MediaStream | null;
  phase: CallPhase;
  isUnmuted: boolean;
  /** The sentence the persona is currently saying. */
  personaCaption: string;
  interimTranscript: string;
  messages: SessionMessage[];
  interruptedIds: ReadonlySet<string>;
  analyserNode: AnalyserNode | null;
  error: string | null;
  isEnding: boolean;
  /** ESCALATION: the interviewer's brief, available in a drawer during the call. */
  brief?: EscalationBrief;
  onMicToggle: () => void;
  onSendText: (text: string) => void;
  onEndSession: () => void;
}

export function VoiceCallView({
  isVideo,
  difficulty,
  startedAt,
  durationMinutes,
  personaName,
  personaOccupation,
  personaCompany,
  personaImageUrl,
  avatarStream,
  phase,
  isUnmuted,
  personaCaption,
  interimTranscript,
  messages,
  interruptedIds,
  analyserNode,
  error,
  isEnding,
  brief,
  onMicToggle,
  onSendText,
  onEndSession,
}: VoiceCallViewProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const floatInputRef = useRef<HTMLInputElement>(null);
  const drawerInputRef = useRef<HTMLInputElement>(null);

  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const [briefOpen, setBriefOpen] = useState(false);
  const [captionsOn, setCaptionsOn] = useState(true);
  const [composerOpen, setComposerOpen] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [draft, setDraft] = useState("");

  // The transcript and the brief share the drawer slot; one opens at a time.
  const drawerOpen = transcriptOpen || briefOpen;
  const { width, height } = useElementSize(rootRef);
  const layout = computeCallLayout(width, height, drawerOpen);
  const elapsed = useElapsedSeconds(startedAt);
  const remaining = formatRemaining(elapsed, durationMinutes);
  const mic = useMicLevel(analyserNode);

  const personaFirstName = personaName.split(" ")[0] || personaName;
  const status = getCallStatus(phase, personaFirstName, isUnmuted);
  const isSpeaking = phase === "speaking";

  const liveCaption: Caption | null =
    isSpeaking && personaCaption
      ? { who: personaFirstName, text: personaCaption }
      : interimTranscript
        ? { who: "You", text: interimTranscript }
        : null;

  // The call takes over the whole viewport; stop the page behind it scrolling.
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  useEffect(() => {
    if (!composerOpen) return;
    const timer = setTimeout(() => floatInputRef.current?.focus(), 30);
    return () => clearTimeout(timer);
  }, [composerOpen]);

  const send = useCallback(() => {
    const text = draft.trim();
    if (!text) return;
    setDraft("");
    setComposerOpen(false);
    onSendText(text);
  }, [draft, onSendText]);

  const toggleTranscript = useCallback(() => {
    setTranscriptOpen((open) => !open);
    setBriefOpen(false);
    setComposerOpen(false);
  }, []);

  const toggleBrief = useCallback(() => {
    if (!brief) return;
    setBriefOpen((open) => !open);
    setTranscriptOpen(false);
  }, [brief]);

  const toggleComposer = useCallback(() => {
    if (transcriptOpen) {
      drawerInputRef.current?.focus();
      return;
    }
    setComposerOpen((open) => !open);
  }, [transcriptOpen]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.tagName === "INPUT" || target?.tagName === "TEXTAREA") {
        if (event.key === "Escape") {
          setComposerOpen(false);
          target.blur();
        }
        return;
      }
      if (event.key === "Escape") {
        setComposerOpen(false);
        setConfirmEnd(false);
        return;
      }
      if (isEnding || confirmEnd) return;
      switch (event.key.toLowerCase()) {
        case "m":
          onMicToggle();
          break;
        case "t":
          toggleTranscript();
          break;
        case "b":
          toggleBrief();
          break;
        case "c":
          setCaptionsOn((on) => !on);
          break;
        case "k":
          event.preventDefault();
          toggleComposer();
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirmEnd, isEnding, onMicToggle, toggleBrief, toggleComposer, toggleTranscript]);

  const micRing =
    isUnmuted && !isSpeaking && mic.level > 0.08 ? 4 + mic.level * 10 : 0;

  return (
    <div
      ref={rootRef}
      className="voice-call fixed inset-0 z-[60] flex flex-col overflow-hidden"
    >
      <div className="flex min-w-0 flex-none items-center gap-3 px-5 py-4">
        <Link
          href="/dashboard"
          title="Back to dashboard"
          className="flex items-center gap-3 rounded-md text-(--vc-fg) no-underline focus-visible:outline-2 focus-visible:outline-(--vc-accent)"
        >
          <AppLogo size={22} />
          {!layout.compact && (
            <span className="text-sm font-semibold whitespace-nowrap">
              Discovery Dojo
            </span>
          )}
        </Link>
        <span className="rounded-md border border-(--vc-border) px-2 py-0.5 text-xs font-medium text-(--vc-muted) capitalize">
          {difficulty.toLowerCase()}
        </span>
        <div
          className={`ml-auto flex items-center gap-2 font-mono text-sm ${
            remaining.overtime ? "font-semibold text-(--vc-danger)" : "text-(--vc-muted)"
          }`}
          aria-label={
            durationMinutes === null
              ? "Call duration"
              : `Call time, ${durationMinutes} minute budget`
          }
          title={
            remaining.overtime
              ? "Time's up. Anything learned now won't count toward depth."
              : undefined
          }
        >
          <span className="size-2 rounded-full bg-(--vc-danger)" />
          {remaining.label}
        </div>
      </div>

      <div className="relative min-h-0 flex-1">
        {error && (
          <div
            role="alert"
            className="absolute top-1 right-4 left-4 z-[3] flex justify-center"
          >
            <div className="max-w-[560px] rounded-lg border border-(--vc-danger) bg-(--vc-surface) px-3 py-1.5 text-[13px] text-(--vc-fg)">
              {error}
            </div>
          </div>
        )}

        <div
          className="absolute inset-0 flex flex-col transition-[padding-right] duration-[320ms] ease-[cubic-bezier(.2,.8,.2,1)]"
          style={{
            paddingRight:
              !layout.narrow && drawerOpen ? layout.drawerWidth + 16 : 0,
          }}
        >
          <CallStage
            isVideo={isVideo}
            layout={layout}
            persona={{
              name: personaName,
              role: `${personaOccupation} · ${personaCompany}`,
              imageUrl: personaImageUrl,
            }}
            status={status}
            isSpeaking={isSpeaking}
            captionsOn={captionsOn && !transcriptOpen}
            caption={liveCaption}
            avatarStream={avatarStream}
            isUnmuted={isUnmuted}
            micBars={mic.bars}
          />

          {composerOpen && !transcriptOpen && (
            <div className="flex flex-none justify-center px-4 pt-1 pb-3">
              <div className="flex w-full max-w-[560px] items-center gap-2 rounded-[28px] border border-(--vc-border) bg-(--vc-surface) py-1.5 pr-1.5 pl-[18px] shadow-[0_8px_28px_rgba(0,0,0,.2)] animate-fade-in-up">
                <input
                  ref={floatInputRef}
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      send();
                    }
                  }}
                  placeholder="Type a question…"
                  aria-label="Type a question"
                  className="h-9 min-w-0 flex-1 border-none bg-transparent text-[15px] text-(--vc-fg) outline-none placeholder:text-(--vc-muted)"
                />
                <button
                  type="button"
                  onClick={send}
                  disabled={!draft.trim()}
                  aria-label="Send (Enter)"
                  title="Send (Enter)"
                  className="flex size-[38px] flex-none cursor-pointer items-center justify-center rounded-full bg-(--vc-accent) text-(--vc-accent-fg) disabled:cursor-default disabled:opacity-50"
                >
                  <Send className="size-4" />
                </button>
              </div>
            </div>
          )}

          <CallDock
            layout={layout}
            transcriptOpen={transcriptOpen}
            captionsOn={captionsOn}
            composerOpen={composerOpen}
            isUnmuted={isUnmuted}
            micRing={micRing}
            disabled={isEnding}
            onToggleCaptions={() => setCaptionsOn((on) => !on)}
            onToggleComposer={toggleComposer}
            onToggleMic={onMicToggle}
            onToggleTranscript={toggleTranscript}
            briefOpen={briefOpen}
            onToggleBrief={brief ? toggleBrief : undefined}
            onEnd={() => setConfirmEnd(true)}
          />
        </div>

        {brief && (
          <BriefDrawer
            open={briefOpen}
            layout={layout}
            brief={brief}
            onClose={toggleBrief}
          />
        )}

        <TranscriptDrawer
          open={transcriptOpen}
          layout={layout}
          messages={messages}
          interruptedIds={interruptedIds}
          personaFirstName={personaFirstName}
          startedAt={startedAt}
          liveEntry={liveCaption?.who === "You" ? liveCaption : null}
          draft={draft}
          inputRef={drawerInputRef}
          onDraftChange={setDraft}
          onSend={send}
          onClose={toggleTranscript}
        />
      </div>

      {(confirmEnd || isEnding) && (
        <EndCallOverlay
          state={isEnding ? "ending" : "confirm"}
          onCancel={() => setConfirmEnd(false)}
          onConfirm={() => {
            setConfirmEnd(false);
            onEndSession();
          }}
        />
      )}
    </div>
  );
}
