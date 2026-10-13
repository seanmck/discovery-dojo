"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useInterview } from "@/hooks/useInterview";
import { trackEvent } from "@/lib/analytics/umami";
import { useAudioRecorder } from "@/hooks/useAudioRecorder";
import { useSpeechToText } from "@/hooks/useSpeechToText";
import { useVoicePlayback } from "@/hooks/useVoicePlayback";
import { TranscriptPanel } from "./TranscriptPanel";
import { InterviewControls } from "./InterviewControls";
import { TimeUpNotice, Timer } from "./Timer";
import { ReframeDialog } from "./ReframeDialog";
import { VoiceCallView } from "./voice-call/VoiceCallView";
import type { CallPhase } from "./voice-call/call-state";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { getAvatarProvider } from "@/lib/providers/avatar";
import type { AvatarProvider } from "@/lib/providers/types";
import type { Mode, Scenario, SessionMessage } from "@/types/session";
import type { EscalationBrief } from "@/types/escalation";
import { BriefPanel } from "@/components/escalation/BriefPanel";
import { Button } from "@/components/ui/button";
import { FileText, X } from "lucide-react";
import type { VoiceStreamEvent } from "@/lib/voice-stream";
import { getInitials } from "./voice-call/call-state";
import { stripAudioTags } from "@/lib/audio-tags";

interface InterviewViewProps {
  sessionId: string;
  scenario: Scenario;
  /** ESCALATION: the interviewer's brief, available throughout the call. */
  brief?: EscalationBrief;
  difficulty: string;
  contextSeed: string;
  startedAt: string;
  durationMinutes: number | null;
  mode: Mode;
  personaImageUrl: string | null;
  personaName: string;
  personaOccupation: string;
  personaCompany: string;
  personaVoiceId?: string;
  sttProvider?: string;
  ttsProvider?: string;
  ttsVoice?: string;
  /** Replies' voice streams in with their text (ElevenLabs, audio mode). */
  ttsStreaming?: boolean;
  voiceInstructions?: string;
  initialMessages: SessionMessage[];
}

export function InterviewView({
  sessionId,
  scenario,
  brief,
  difficulty,
  startedAt,
  durationMinutes,
  mode,
  personaImageUrl: initialPersonaImageUrl,
  personaName,
  personaOccupation,
  personaCompany,
  personaVoiceId,
  sttProvider,
  ttsProvider,
  ttsVoice,
  ttsStreaming,
  voiceInstructions,
  initialMessages,
}: InterviewViewProps) {
  // Streamed voice arrives with the message stream (useInterview) but plays
  // through useVoicePlayback, which needs the messages; bridge with a ref.
  const voiceStreamHandlerRef = useRef<
    ((event: VoiceStreamEvent) => void) | null
  >(null);
  const {
    messages,
    isLoading,
    error,
    sendMessage,
    interruptResponse,
    endSession,
    isEnding,
  } = useInterview({
    sessionId,
    initialMessages,
    onVoiceStreamEvent: (event) => voiceStreamHandlerRef.current?.(event),
  });
  const [personaImageUrl, setPersonaImageUrl] = useState(
    initialPersonaImageUrl,
  );
  const [avatarStream, setAvatarStream] = useState<MediaStream | null>(null);
  const [avatarProvider] = useState<AvatarProvider | null>(() =>
    mode === "VIDEO" ? getAvatarProvider() : null,
  );
  const [avatarInitialized, setAvatarInitialized] = useState(false);
  const [avatarReady, setAvatarReady] = useState(false);
  const [avatarSpeaking, setAvatarSpeaking] = useState(false);
  const [wasInterrupted, setWasInterrupted] = useState(false);
  const [briefOpen, setBriefOpen] = useState(false);
  const [interruptedIds, setInterruptedIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const pendingUtteranceRef = useRef("");
  const interruptTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isAudioMode = mode === "AUDIO" || mode === "VIDEO";
  const isVideoMode = mode === "VIDEO";

  useEffect(() => {
    trackEvent("interview_started", {
      scenario,
      mode,
      difficulty,
      timed: durationMinutes !== null,
      resumed: initialMessages.length > 1,
    });
    // Once per mount; props are stable for a session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Best-effort: fires when the tab is closed or navigated away mid-interview.
  const messageCountRef = useRef(initialMessages.length);
  const endingRef = useRef(false);
  messageCountRef.current = messages.length;
  endingRef.current = isEnding;
  useEffect(() => {
    const onPageHide = () => {
      if (endingRef.current) return;
      trackEvent("interview_abandoned", {
        mode,
        messageCount: messageCountRef.current,
        elapsedSeconds: Math.floor(
          (Date.now() - new Date(startedAt).getTime()) / 1000,
        ),
      });
    };
    window.addEventListener("pagehide", onPageHide);
    return () => window.removeEventListener("pagehide", onPageHide);
  }, [mode, startedAt]);

  const latestAssistant = messages.findLast(
    (message) => message.role === "ASSISTANT",
  );

  const {
    isSpeaking: ttsSpeaking,
    caption: ttsCaption,
    error: playbackError,
    stop: stopVoicePlayback,
    handleVoiceStreamEvent,
  } = useVoicePlayback({
    enabled: isAudioMode,
    messages,
    isGenerating: isLoading,
    personaVoiceId,
    ttsProvider,
    ttsVoice,
    streaming: ttsStreaming,
    ttsInstructions: voiceInstructions,
    avatarProvider,
    avatarInitialized,
    avatarReady,
    playInitialMessage: initialMessages.length === 1,
  });
  useEffect(() => {
    voiceStreamHandlerRef.current = handleVoiceStreamEvent;
  }, [handleVoiceStreamEvent]);
  const isSpeaking = avatarSpeaking || ttsSpeaking;

  const handleInterruption = useCallback(() => {
    if (!isSpeaking && !isLoading) return;
    trackEvent("persona_interrupted", { mode });

    stopVoicePlayback();
    interruptResponse();
    setWasInterrupted(true);
    // Only the persona's reply can be cut off; if it hasn't started yet,
    // the last message is still the user's question.
    const lastMessage = messages.at(-1);
    const cutOffId =
      lastMessage?.role === "ASSISTANT" ? lastMessage.id : undefined;
    if (cutOffId) {
      setInterruptedIds((current) => new Set(current).add(cutOffId));
    }
    if (interruptTimerRef.current) clearTimeout(interruptTimerRef.current);
    interruptTimerRef.current = setTimeout(() => {
      setWasInterrupted(false);
    }, 1200);
  }, [
    mode,
    interruptResponse,
    isLoading,
    isSpeaking,
    messages,
    stopVoicePlayback,
  ]);

  const handleUtterance = useCallback(
    (text: string) => {
      if (isLoading) {
        pendingUtteranceRef.current = [pendingUtteranceRef.current, text]
          .filter(Boolean)
          .join(" ");
        handleInterruption();
        return;
      }
      void sendMessage(text);
    },
    [handleInterruption, isLoading, sendMessage],
  );

  const {
    isUnmuted,
    toggleMute,
    pause,
    resume,
    interimTranscript,
    error: sttError,
  } = useSpeechToText({
    onUtterance: handleUtterance,
    onSpeechStart: handleInterruption,
    sttProvider,
  });

  const {
    analyserNode,
    startRecording,
    stopRecording,
    error: microphoneError,
  } = useAudioRecorder({
    detectVoiceActivity: isSpeaking && isUnmuted,
    onVoiceActivity: handleInterruption,
  });

  useEffect(() => {
    if (isLoading || !pendingUtteranceRef.current) return;
    const pendingUtterance = pendingUtteranceRef.current;
    pendingUtteranceRef.current = "";
    void sendMessage(pendingUtterance);
  }, [isLoading, sendMessage]);

  useEffect(() => {
    if (personaImageUrl) return;
    const url = `/api/sessions/${sessionId}/persona-image`;
    let cancelled = false;
    const poll = async () => {
      for (let attempt = 0; attempt < 60 && !cancelled; attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
        if (cancelled) break;
        const response = await fetch(url, {
          method: "HEAD",
          cache: "no-store",
        });
        if (response.ok) {
          setPersonaImageUrl(`${url}?v=${Date.now()}`);
          return;
        }
        if (attempt === 14) {
          const generationResponse = await fetch(url, { method: "POST" });
          if (generationResponse.ok) {
            setPersonaImageUrl(`${url}?v=${Date.now()}`);
            return;
          }
        }
      }
    };
    void poll();
    return () => {
      cancelled = true;
    };
  }, [personaImageUrl, sessionId]);

  useEffect(() => {
    if (!isVideoMode) return;

    if (!avatarProvider) return;

    const provider = avatarProvider;
    provider
      .initialize({
        onStreamReady: setAvatarStream,
        onSpeakingChange: setAvatarSpeaking,
      })
      .then(() => {
        setAvatarReady(provider.isSupported());
        setAvatarInitialized(true);
      })
      .catch(() => {
        trackEvent("interview_error", { source: "avatar" });
        setAvatarReady(false);
        setAvatarInitialized(true);
      });

    return () => {
      provider.disconnect();
      setAvatarInitialized(false);
      setAvatarReady(false);
      setAvatarSpeaking(false);
      setAvatarStream(null);
    };
  }, [avatarProvider, isVideoMode]);

  useEffect(() => {
    if (!isAudioMode || !isUnmuted) return;
    if (isSpeaking) {
      pause();
    } else {
      resume();
    }
  }, [isAudioMode, isSpeaking, isUnmuted, pause, resume]);

  useEffect(
    () => () => {
      if (interruptTimerRef.current) clearTimeout(interruptTimerRef.current);
    },
    [],
  );

  const handleMicToggle = useCallback(async () => {
    if (!isUnmuted) {
      const microphoneReady = await startRecording();
      trackEvent(microphoneReady ? "mic_enabled" : "mic_denied", { mode });
      if (!microphoneReady) return;
    } else {
      stopRecording();
    }
    await toggleMute();
  }, [isUnmuted, mode, startRecording, stopRecording, toggleMute]);

  // Feature-request interviews end with the PM's reframe of the customer's
  // need, which the scorer grades; stop listening while they write it.
  const isFeatureRequest = scenario === "FEATURE_REQUEST";
  const [reframeOpen, setReframeOpen] = useState(false);
  const requestEnd = useCallback(async () => {
    if (!isFeatureRequest) return endSession();
    interruptResponse();
    if (isUnmuted) await handleMicToggle();
    setReframeOpen(true);
  }, [endSession, handleMicToggle, interruptResponse, isFeatureRequest, isUnmuted]);
  const reframeDialog = isFeatureRequest && (
    <ReframeDialog
      open={reframeOpen}
      personaFirstName={personaName.split(" ")[0]}
      onCancel={() => setReframeOpen(false)}
      onSubmit={(reframe) => {
        setReframeOpen(false);
        void endSession(reframe);
      }}
    />
  );

  // Typed questions barge in just like spoken ones.
  const handleSendText = useCallback(
    (text: string) => {
      handleInterruption();
      handleUtterance(text);
    },
    [handleInterruption, handleUtterance],
  );

  useEffect(() => {
    if (sttError) trackEvent("interview_error", { source: "speech_to_text" });
  }, [sttError]);
  useEffect(() => {
    if (microphoneError) trackEvent("interview_error", { source: "microphone" });
  }, [microphoneError]);
  useEffect(() => {
    if (playbackError) trackEvent("interview_error", { source: "voice_playback" });
  }, [playbackError]);

  const visibleError =
    error || sttError || microphoneError || playbackError;

  if (isAudioMode) {
    const phase: CallPhase =
      isVideoMode && !avatarInitialized
        ? "connecting"
        : wasInterrupted
          ? "interrupted"
          : isSpeaking
            ? "speaking"
            : interimTranscript
              ? "userTalking"
              : isLoading
                ? "thinking"
                : isUnmuted
                  ? "listening"
                  : "idle";

    return (
      <>
        <VoiceCallView
          isVideo={isVideoMode}
          difficulty={difficulty}
          startedAt={startedAt}
          durationMinutes={durationMinutes}
          personaName={personaName}
          personaOccupation={personaOccupation}
          personaCompany={personaCompany}
          personaImageUrl={personaImageUrl}
          avatarStream={avatarStream}
          phase={phase}
          isUnmuted={isUnmuted}
          // The avatar speaks whole messages, so caption with the full text.
          personaCaption={stripAudioTags(
            ttsCaption || (avatarSpeaking ? (latestAssistant?.content ?? "") : ""),
          )}
          interimTranscript={interimTranscript}
          messages={messages}
          interruptedIds={interruptedIds}
          analyserNode={analyserNode}
          error={visibleError}
          isEnding={isEnding}
          brief={brief}
          onMicToggle={handleMicToggle}
          onSendText={handleSendText}
          onEndSession={requestEnd}
        />
        {reframeDialog}
      </>
    );
  }

  return (
    <div className="h-[calc(100vh-4rem)] bg-muted/20 sm:px-4 lg:px-6">
      <div className="relative mx-auto flex h-full w-full max-w-5xl flex-col bg-background sm:border-x">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <div className="flex items-center gap-3">
          <Avatar className="h-9 w-9 border">
            {personaImageUrl && (
              <AvatarImage src={personaImageUrl} alt={personaName} />
            )}
            <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
              {getInitials(personaName)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="text-sm font-medium leading-tight">
              {personaName}
            </p>
            <p className="text-xs text-muted-foreground truncate">
              {personaOccupation} at {personaCompany}
            </p>
          </div>
          {isFeatureRequest && <Badge>Feature request</Badge>}
          <Badge variant="outline">{difficulty}</Badge>
          <Badge variant="secondary">{mode}</Badge>
        </div>
        <div className="flex items-center gap-3">
          {brief && (
            <Button
              variant={briefOpen ? "secondary" : "outline"}
              size="sm"
              aria-pressed={briefOpen}
              onClick={() => setBriefOpen((open) => !open)}
            >
              <FileText className="size-4" />
              Brief
            </Button>
          )}
          <Timer startedAt={startedAt} durationMinutes={durationMinutes} />
        </div>
      </div>

      {visibleError && (
        <div className="px-4 pt-2">
          <Alert variant="destructive">
            <AlertDescription>{visibleError}</AlertDescription>
          </Alert>
        </div>
      )}

      {!isEnding && (
        <TimeUpNotice startedAt={startedAt} durationMinutes={durationMinutes} />
      )}

      {isEnding && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-background/80 backdrop-blur-sm animate-fade-in">
          <div className="mb-4 h-12 w-12 animate-spin rounded-full border-4 border-primary/20 border-t-primary" />
          <p className="text-lg font-medium">
            {brief ? "Analyzing your call..." : "Analyzing your interview..."}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {brief
              ? "Checking what you said against the brief and RCA — this may take a moment"
              : "Scoring across 7 dimensions — this may take a moment"}
          </p>
        </div>
      )}

      <div className="relative flex-1 overflow-hidden">
        <TranscriptPanel
          messages={messages}
          isLoading={isLoading}
          personaImageUrl={personaImageUrl}
          personaName={personaName}
          onSendMessage={sendMessage}
        />
        {brief && briefOpen && (
          <aside
            aria-label="Brief"
            className="absolute inset-y-0 right-0 z-[5] flex w-full max-w-[380px] flex-col border-l bg-background shadow-xl animate-fade-in"
          >
            <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
              <span className="min-w-0 truncate text-sm font-semibold">{brief.title}</span>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Close brief"
                onClick={() => setBriefOpen(false)}
              >
                <X className="size-4" />
              </Button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
              <BriefPanel brief={brief} />
            </div>
          </aside>
        )}
      </div>

      <InterviewControls
        onSendMessage={sendMessage}
        onEndSession={requestEnd}
        isLoading={isLoading}
        isEnding={isEnding}
      />
      </div>
      {reframeDialog}
    </div>
  );
}
