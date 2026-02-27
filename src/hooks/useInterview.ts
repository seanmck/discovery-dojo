"use client";

import { useState, useCallback, useRef } from "react";
import type { SessionMessage } from "@/types/session";

interface UseInterviewOptions {
  sessionId: string;
}

interface UseInterviewReturn {
  messages: SessionMessage[];
  isLoading: boolean;
  error: string | null;
  sendMessage: (content: string) => Promise<void>;
  endSession: () => Promise<void>;
  isEnding: boolean;
  lastTtsAudio: string | null;
}

export function useInterview({
  sessionId,
}: UseInterviewOptions): UseInterviewReturn {
  const [messages, setMessages] = useState<SessionMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isEnding, setIsEnding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastTtsAudio, setLastTtsAudio] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const sendMessage = useCallback(
    async (content: string) => {
      if (isLoading) return;
      setIsLoading(true);
      setError(null);

      // Optimistically add user message
      const tempUserMsg: SessionMessage = {
        id: `temp-${Date.now()}`,
        role: "USER",
        content,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, tempUserMsg]);

      try {
        abortControllerRef.current = new AbortController();
        const res = await fetch(`/api/sessions/${sessionId}/message`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content }),
          signal: abortControllerRef.current.signal,
        });

        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error || "Failed to send message");
        }

        const data = await res.json();

        // Replace temp message with real one and add assistant response
        setMessages((prev) => [
          ...prev.filter((m) => m.id !== tempUserMsg.id),
          data.userMessage,
          data.assistantMessage,
        ]);
        setLastTtsAudio(data.ttsAudio ?? null);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Something went wrong");
        // Remove optimistic message on error
        setMessages((prev) => prev.filter((m) => m.id !== tempUserMsg.id));
      } finally {
        setIsLoading(false);
      }
    },
    [sessionId, isLoading]
  );

  const endSession = useCallback(async () => {
    setIsEnding(true);
    setError(null);

    try {
      const res = await fetch(`/api/sessions/${sessionId}/debrief`, {
        method: "POST",
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to generate debrief");
      }

      // Redirect to debrief page
      window.location.href = `/session/${sessionId}/debrief`;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to end session");
      setIsEnding(false);
    }
  }, [sessionId]);

  return { messages, isLoading, error, sendMessage, endSession, isEnding, lastTtsAudio };
}
