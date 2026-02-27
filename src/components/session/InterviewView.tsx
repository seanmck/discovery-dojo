"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useInterview } from "@/hooks/useInterview";
import { useAudioRecorder } from "@/hooks/useAudioRecorder";
import { useSpeechToText } from "@/hooks/useSpeechToText";
import { TranscriptPanel } from "./TranscriptPanel";
import { InterviewControls } from "./InterviewControls";
import { Timer } from "./Timer";
import { AudioVisualizer } from "./AudioVisualizer";
import { AvatarView } from "./AvatarView";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { getTTSProvider } from "@/lib/providers/tts";
import { getAvatarProvider } from "@/lib/providers/avatar";
import type { AvatarProvider } from "@/lib/providers/types";
import type { Mode } from "@/types/session";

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
}

export function InterviewView({
  sessionId,
  difficulty,
  contextSeed,
  startedAt,
  mode,
  personaImageUrl: initialPersonaImageUrl,
  personaName,
  personaOccupation,
  personaCompany,
  personaVoiceId,
}: InterviewViewProps) {
  const { messages, isLoading, error, sendMessage, endSession, isEnding, lastTtsAudio } =
    useInterview({ sessionId });
  const [personaImageUrl, setPersonaImageUrl] = useState(initialPersonaImageUrl);
  const { isRecording, analyserNode, startRecording, stopRecording } =
    useAudioRecorder();
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [avatarStream, setAvatarStream] = useState<MediaStream | null>(null);
  const avatarRef = useRef<AvatarProvider | null>(null);
  const avatarReadyRef = useRef(false);

  // Message queue: holds utterances that arrive while isLoading is true
  const messageQueueRef = useRef<string[]>([]);

  const handleUtterance = useCallback(
    (text: string) => {
      if (isLoading) {
        messageQueueRef.current.push(text);
      } else {
        sendMessage(text);
      }
    },
    [isLoading, sendMessage],
  );

  const {
    isUnmuted,
    toggleMute,
    pause,
    resume,
    interimTranscript,
    error: sttError,
  } = useSpeechToText({ onUtterance: handleUtterance });

  // Drain the message queue when isLoading becomes false
  useEffect(() => {
    if (!isLoading && messageQueueRef.current.length > 0) {
      const next = messageQueueRef.current.shift()!;
      sendMessage(next);
    }
  }, [isLoading, sendMessage]);

  // Poll for portrait if it wasn't ready at page load
  useEffect(() => {
    if (personaImageUrl) return;
    const url = `/api/sessions/${sessionId}/persona-image`;
    let cancelled = false;
    const poll = async () => {
      for (let i = 0; i < 15 && !cancelled; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        if (cancelled) break;
        const res = await fetch(url, { method: "HEAD" });
        if (res.ok) {
          setPersonaImageUrl(url);
          return;
        }
      }
    };
    poll();
    return () => { cancelled = true; };
  }, [personaImageUrl, sessionId]);

  const isAudioMode = mode === "AUDIO" || mode === "VIDEO";
  const isVideoMode = mode === "VIDEO";

  // Initialize LiveAvatar for VIDEO mode.
  // If initialization fails the provider degrades silently — avatarReadyRef
  // stays false and we fall back to browser TTS + static image.
  useEffect(() => {
    if (!isVideoMode) return;

    const avatar = getAvatarProvider();
    avatarRef.current = avatar;

    avatar
      .initialize({
        onStreamReady: (stream) => setAvatarStream(stream),
        onSpeakingChange: setIsSpeaking,
      })
      .then(() => {
        avatarReadyRef.current = avatar.isSupported();
      })
      .catch(() => {
        avatarReadyRef.current = false;
      });

    return () => {
      avatar.disconnect();
      avatarRef.current = null;
      avatarReadyRef.current = false;
      setAvatarStream(null);
    };
  }, [isVideoMode]);

  // Echo suppression: pause listening while AI speaks, resume when done
  useEffect(() => {
    if (!isAudioMode || !isUnmuted) return;
    if (isSpeaking) {
      pause();
    } else {
      resume();
    }
  }, [isSpeaking, isAudioMode, isUnmuted, pause, resume]);

  // Speak the latest assistant message.
  // VIDEO mode with live avatar: send text to LiveAvatar (it handles voice + lip sync).
  // AUDIO mode or degraded VIDEO: fall back to browser TTS.
  //
  // Depend on the last assistant message ID — not the messages array — so
  // the effect only re-fires when a genuinely new message arrives instead
  // of on every array-reference change (which would stop + restart audio).
  const lastAssistantMsg = messages.findLast((m) => m.role === "ASSISTANT");
  const lastAssistantMsgId = lastAssistantMsg?.id ?? null;

  useEffect(() => {
    if (!isAudioMode || !lastAssistantMsg) return;

    if (avatarReadyRef.current && avatarRef.current) {
      avatarRef.current.speak(lastAssistantMsg.content);
      return;
    }

    const tts = getTTSProvider();
    if (!tts.isSupported()) return;

    setIsSpeaking(true);

    if (lastTtsAudio && tts.speakFromBase64) {
      // Play server-prefetched audio — no network round-trip
      tts.speakFromBase64(lastTtsAudio).then(() => setIsSpeaking(false));
    } else {
      // Fallback: fetch TTS on demand
      tts.speak(lastAssistantMsg.content, personaVoiceId).then(() => setIsSpeaking(false));
    }

    return () => {
      tts.stop();
      setIsSpeaking(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastAssistantMsgId, isAudioMode]);

  const handleMicToggle = useCallback(async () => {
    if (!isUnmuted) {
      // About to unmute — start audio recorder for visualization
      await startRecording();
    } else {
      // About to mute — stop recorder
      stopRecording();
    }
    await toggleMute();
  }, [isUnmuted, toggleMute, startRecording, stopRecording]);

  return (
    <div className="relative flex h-[calc(100vh-4rem)] flex-col">
      {/* Header bar */}
      <div className="flex items-center justify-between border-b px-4 py-3">
        <div className="flex items-center gap-3">
          {!isAudioMode && (
            <>
              <Avatar className="h-9 w-9 border">
                {personaImageUrl && (
                  <AvatarImage src={personaImageUrl} alt={personaName} />
                )}
                <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                  {personaName.split(" ").map((w) => w[0]).join("").toUpperCase().slice(0, 2)}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="text-sm font-medium leading-tight">{personaName}</p>
                <p className="text-xs text-muted-foreground truncate">{personaOccupation} at {personaCompany}</p>
              </div>
            </>
          )}
          <Badge variant="outline">{difficulty}</Badge>
          <Badge variant="secondary">{mode}</Badge>
        </div>
        <Timer startedAt={startedAt} />
      </div>

      {/* Error display */}
      {(error || sttError) && (
        <div className="px-4 pt-2">
          <Alert variant="destructive">
            <AlertDescription>{error || sttError}</AlertDescription>
          </Alert>
        </div>
      )}

      {/* Avatar + Audio visualizer for voice modes */}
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

      {/* Interim transcript indicator */}
      {isAudioMode && interimTranscript && (
        <div className="px-4 py-1.5 text-xs text-muted-foreground italic border-b bg-muted/30">
          {interimTranscript}...
        </div>
      )}

      {/* Scoring overlay */}
      {isEnding && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-background/80 backdrop-blur-sm animate-fade-in">
          <div className="mb-4 h-12 w-12 animate-spin rounded-full border-4 border-primary/20 border-t-primary" />
          <p className="text-lg font-medium">Analyzing your interview...</p>
          <p className="text-sm text-muted-foreground mt-1">
            Scoring across 6 dimensions — this may take a moment
          </p>
        </div>
      )}

      {/* Transcript area */}
      <div className="flex-1 overflow-hidden">
        <TranscriptPanel messages={messages} isLoading={isLoading} personaImageUrl={personaImageUrl} personaName={personaName} onSendMessage={sendMessage} />
      </div>

      {/* Controls */}
      <InterviewControls
        onSendMessage={sendMessage}
        onEndSession={endSession}
        isLoading={isLoading}
        isEnding={isEnding}
        isAudioMode={isAudioMode}
        isUnmuted={isUnmuted}
        isSpeaking={isSpeaking}
        onMicToggle={handleMicToggle}
      />
    </div>
  );
}
