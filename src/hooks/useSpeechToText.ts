"use client";

import { useState, useCallback, useRef } from "react";
import { getSTTProvider } from "@/lib/providers/stt";

interface UseSpeechToTextReturn {
  isListening: boolean;
  startListening: () => Promise<void>;
  stopListening: () => void;
  transcript: string | null;
  error: string | null;
  isSupported: boolean;
}

export function useSpeechToText(): UseSpeechToTextReturn {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const providerRef = useRef(getSTTProvider());

  const isSupported = providerRef.current.isSupported();

  const startListening = useCallback(async () => {
    if (!isSupported) {
      setError("Speech recognition not supported in this browser");
      return;
    }

    setError(null);
    setTranscript(null);
    setIsListening(true);

    try {
      await providerRef.current.startListening((text) => {
        setTranscript(text);
        setIsListening(false);
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Recognition failed");
      setIsListening(false);
    }
  }, [isSupported]);

  const stopListening = useCallback(() => {
    providerRef.current.stopListening();
    setIsListening(false);
  }, []);

  return {
    isListening,
    startListening,
    stopListening,
    transcript,
    error,
    isSupported,
  };
}
