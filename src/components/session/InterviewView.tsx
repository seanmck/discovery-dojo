"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useInterview } from "@/hooks/useInterview";
import { useAudioRecorder } from "@/hooks/useAudioRecorder";
import { useSpeechToText } from "@/hooks/useSpeechToText";
import { useVoicePlayback } from "@/hooks/useVoicePlayback";
import { TranscriptPanel } from "./TranscriptPanel";
import { InterviewControls } from "./InterviewControls";
import { Timer } from "./Timer";
import { AudioVisualizer } from "./AudioVisualizer";
import { AvatarView } from "./AvatarView";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { getAvatarProvider } from "@/lib/providers/avatar";
import type { AvatarProvider } from "@/lib/providers/types";
import type { Mode, SessionMessage } from "@/types/session";

interface InterviewViewProps {
  sessionId: string;
  difficulty: string;
  contextSeed: string;
  startedAt: string;
  mode: Mode;
  personaImageUrl: string | null;
  personaName: string;
  personaOccupation: string;
  personaCompany: string;
  personaVoiceId?: string;
  ttsProvider?: string;
  ttsVoice?: string;
  voiceInstructions?: string;
  initialMessages: SessionMessage[];
}

export function InterviewView({
  sessionId,
  difficulty,
  startedAt,
  mode,
  personaImageUrl: initialPersonaImageUrl,
  personaName,
  personaOccupation,
  personaCompany,
  personaVoiceId,
  ttsProvider,
  ttsVoice,
  voiceInstructions,
  initialMessages,
}: InterviewViewProps) {
  const {
    messages,
    isLoading,
    error,
    sendMessage,
    interruptResponse,
    endSession,
    isEnding,
  } = useInterview({ sessionId, initialMessages });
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
  const pendingUtteranceRef = useRef("");
  const interruptTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isAudioMode = mode === "AUDIO" || mode === "VIDEO";
  const isVideoMode = mode === "VIDEO";

  const {
    isSpeaking: ttsSpeaking,
    error: playbackError,
    stop: stopVoicePlayback,
  } = useVoicePlayback({
    enabled: isAudioMode,
    messages,
    isGenerating: isLoading,
    personaVoiceId,
    ttsProvider,
    ttsVoice,
    ttsInstructions: voiceInstructions,
    avatarProvider,
    avatarInitialized,
    avatarReady,
    playInitialMessage: initialMessages.length === 1,
  });
  const isSpeaking = avatarSpeaking || ttsSpeaking;

  const handleInterruption = useCallback(() => {
    if (!isSpeaking && !isLoading) return;

    stopVoicePlayback();
    interruptResponse();
    setWasInterrupted(true);
    if (interruptTimerRef.current) clearTimeout(interruptTimerRef.current);
    interruptTimerRef.current = setTimeout(() => {
      setWasInterrupted(false);
    }, 1200);
  }, [
    interruptResponse,
    isLoading,
    isSpeaking,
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
  });

  const {
    isRecording,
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
      if (!microphoneReady) return;
    } else {
      stopRecording();
    }
    await toggleMute();
  }, [isUnmuted, startRecording, stopRecording, toggleMute]);

  const voiceStatus = wasInterrupted
    ? "Interrupted"
    : isSpeaking
      ? "Speaking"
      : interimTranscript
        ? "Listening to you"
        : isLoading
          ? "Thinking"
          : isUnmuted
            ? "Listening"
            : "Microphone off";

  const visibleError =
    error || sttError || microphoneError || playbackError;

  return (
    <div className="h-[calc(100vh-4rem)] bg-muted/20 sm:px-4 lg:px-6">
      <div className="relative mx-auto flex h-full w-full max-w-5xl flex-col bg-background sm:border-x">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <div className="flex items-center gap-3">
          {!isAudioMode && (
            <>
              <Avatar className="h-9 w-9 border">
                {personaImageUrl && (
                  <AvatarImage src={personaImageUrl} alt={personaName} />
                )}
                <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                  {personaName
                    .split(" ")
                    .map((word) => word[0])
                    .join("")
                    .toUpperCase()
                    .slice(0, 2)}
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
            </>
          )}
          <Badge variant="outline">{difficulty}</Badge>
          <Badge variant="secondary">{mode}</Badge>
        </div>
        <Timer startedAt={startedAt} />
      </div>

      {visibleError && (
        <div className="px-4 pt-2">
          <Alert variant="destructive">
            <AlertDescription>{visibleError}</AlertDescription>
          </Alert>
        </div>
      )}

      {isAudioMode && (
        <div className="flex items-center justify-center gap-6 border-b px-4 py-4">
          <AvatarView
            isSpeaking={isSpeaking}
            imageUrl={personaImageUrl}
            name={personaName}
            occupation={personaOccupation}
            company={personaCompany}
            mediaStream={avatarStream}
          />
          <AudioVisualizer
            analyserNode={analyserNode}
            isActive={isRecording}
          />
        </div>
      )}

      {isAudioMode && interimTranscript && (
        <div className="border-b bg-muted/30 px-4 py-1.5 text-xs italic text-muted-foreground">
          {interimTranscript}...
        </div>
      )}

      {isEnding && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-background/80 backdrop-blur-sm animate-fade-in">
          <div className="mb-4 h-12 w-12 animate-spin rounded-full border-4 border-primary/20 border-t-primary" />
          <p className="text-lg font-medium">Analyzing your interview...</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Scoring across 6 dimensions — this may take a moment
          </p>
        </div>
      )}

      <div className="flex-1 overflow-hidden">
        <TranscriptPanel
          messages={messages}
          isLoading={isLoading}
          personaImageUrl={personaImageUrl}
          personaName={personaName}
          onSendMessage={sendMessage}
        />
      </div>

      <InterviewControls
        onSendMessage={sendMessage}
        onEndSession={endSession}
        isLoading={isLoading}
        isEnding={isEnding}
        isAudioMode={isAudioMode}
        isUnmuted={isUnmuted}
        isSpeaking={isSpeaking}
        voiceStatus={voiceStatus}
        onMicToggle={handleMicToggle}
      />
      </div>
    </div>
  );
}
