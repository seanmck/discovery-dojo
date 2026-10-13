"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { getSTTProvider } from "@/lib/providers/stt";
import type { SpeechToTextProvider } from "@/lib/providers/types";

const DEFAULT_SILENCE_TIMEOUT_MS = 1000;

interface UseSpeechToTextOptions {
  /** Called once per complete utterance (after silence gap). */
  onUtterance: (text: string) => void;
  /** How long to wait after the last final result before flushing (ms). */
  silenceTimeoutMs?: number;
  onSpeechStart?: () => void;
  sttProvider?: string;
}

interface UseSpeechToTextReturn {
  isUnmuted: boolean;
  toggleMute: () => Promise<void>;
  pause: () => void;
  resume: () => void;
  interimTranscript: string;
  error: string | null;
  isSupported: boolean;
}

export function useSpeechToText({
  onUtterance,
  silenceTimeoutMs = DEFAULT_SILENCE_TIMEOUT_MS,
  onSpeechStart,
  sttProvider,
}: UseSpeechToTextOptions): UseSpeechToTextReturn {
  const [isUnmuted, setIsUnmuted] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState("");
  const [error, setError] = useState<string | null>(null);

  const providerRef = useRef<SpeechToTextProvider | null>(null);
  const bufferRef = useRef<string[]>([]);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTogglingRef = useRef(false);
  const isPausedRef = useRef(false);

  // Keep a stable ref to onUtterance so provider callbacks don't go stale
  const onUtteranceRef = useRef(onUtterance);
  const onSpeechStartRef = useRef(onSpeechStart);
  useEffect(() => {
    onUtteranceRef.current = onUtterance;
    onSpeechStartRef.current = onSpeechStart;
  }, [onSpeechStart, onUtterance]);

  // Lazy-init provider
  if (!providerRef.current) {
    providerRef.current = getSTTProvider(sttProvider);
  }
  const isSupported = providerRef.current.isSupported();

  const clearSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  const flushBuffer = useCallback(() => {
    clearSilenceTimer();
    const segments = bufferRef.current;
    if (segments.length === 0) return;
    bufferRef.current = [];
    setInterimTranscript("");
    const text = segments.join(" ").trim();
    if (text) {
      onUtteranceRef.current(text);
    }
  }, [clearSilenceTimer]);

  const resetSilenceTimer = useCallback(() => {
    clearSilenceTimer();
    if (isPausedRef.current) return;
    silenceTimerRef.current = setTimeout(flushBuffer, silenceTimeoutMs);
  }, [clearSilenceTimer, flushBuffer, silenceTimeoutMs]);

  const toggleMute = useCallback(async () => {
    if (isTogglingRef.current) return;
    isTogglingRef.current = true;

    try {
      if (isUnmuted) {
        // Muting: flush any pending speech, then stop
        flushBuffer();
        providerRef.current?.stopListening();
        setIsUnmuted(false);
        setInterimTranscript("");
        isPausedRef.current = false;
      } else {
        // Unmuting: start continuous listening
        if (!isSupported) {
          setError("Speech recognition not supported in this browser");
          return;
        }
        setError(null);
        bufferRef.current = [];
        isPausedRef.current = false;

        await providerRef.current?.startListening({
          onSpeechStart: () => onSpeechStartRef.current?.(),
          onFinalResult: (text: string) => {
            bufferRef.current.push(text);
            setInterimTranscript("");
            resetSilenceTimer();
          },
          onInterimResult: (text: string) => {
            setInterimTranscript(text);
          },
          onUtteranceEnd: () => {
            flushBuffer();
          },
          onError: (err: string) => {
            setError(err);
            // Fatal errors (network, permission) kill the provider —
            // reset UI state so the button reflects mic-off.
            setIsUnmuted(false);
            setInterimTranscript("");
            clearSilenceTimer();
            bufferRef.current = [];
            isPausedRef.current = false;
          },
          onUnexpectedEnd: () => {
            // Chrome auto-stopped — provider will auto-restart.
            // No user-facing action needed.
          },
        });

        setIsUnmuted(true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Recognition failed");
      setIsUnmuted(false);
    } finally {
      isTogglingRef.current = false;
    }
  }, [isUnmuted, isSupported, flushBuffer, resetSilenceTimer, clearSilenceTimer]);

  const pause = useCallback(() => {
    if (!isUnmuted || isPausedRef.current) return;
    isPausedRef.current = true;
    clearSilenceTimer();
    providerRef.current?.pauseListening();
  }, [isUnmuted, clearSilenceTimer]);

  const resume = useCallback(() => {
    if (!isUnmuted || !isPausedRef.current) return;
    isPausedRef.current = false;
    providerRef.current?.resumeListening();
    // If there are buffered segments from before the pause, restart the timer
    if (bufferRef.current.length > 0) {
      resetSilenceTimer();
    }
  }, [isUnmuted, resetSilenceTimer]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      clearSilenceTimer();
      providerRef.current?.stopListening();
    };
  }, [clearSilenceTimer]);

  return {
    isUnmuted,
    toggleMute,
    pause,
    resume,
    interimTranscript,
    error,
    isSupported,
  };
}
