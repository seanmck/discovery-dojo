"use client";

import { useState, useCallback, useRef } from "react";
import { trackEvent } from "@/lib/analytics/umami";
import type { VoiceStreamEvent } from "@/lib/voice-stream";
import type { SessionMessage } from "@/types/session";

interface UseInterviewOptions {
  sessionId: string;
  initialMessages: SessionMessage[];
  /** Receives a reply's streamed voice, when the server sends one. */
  onVoiceStreamEvent?: (event: VoiceStreamEvent) => void;
}

interface UseInterviewReturn {
  messages: SessionMessage[];
  isLoading: boolean;
  error: string | null;
  sendMessage: (content: string) => Promise<void>;
  interruptResponse: () => void;
  /** `reframe` is the PM's closing statement of the need (feature-request interviews). */
  endSession: (reframe?: string) => Promise<void>;
  isEnding: boolean;
}

type StreamEvent =
  | { type: "user"; message: SessionMessage }
  | { type: "assistant_start"; message: SessionMessage }
  | { type: "assistant_delta"; id: string; delta: string }
  | { type: "assistant_done"; message: SessionMessage }
  | VoiceStreamEvent
  | { type: "error"; error: string };

export function useInterview({
  sessionId,
  initialMessages,
  onVoiceStreamEvent,
}: UseInterviewOptions): UseInterviewReturn {
  const [messages, setMessages] = useState<SessionMessage[]>(initialMessages);
  const [isLoading, setIsLoading] = useState(false);
  const [isEnding, setIsEnding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const isLoadingRef = useRef(false);
  const messageCountRef = useRef(initialMessages.length);
  messageCountRef.current = messages.length;
  const onVoiceStreamEventRef = useRef(onVoiceStreamEvent);
  onVoiceStreamEventRef.current = onVoiceStreamEvent;

  const interruptResponse = useCallback(() => {
    abortControllerRef.current?.abort();
  }, []);

  const sendMessage = useCallback(
    async (content: string) => {
      const trimmed = content.trim();
      if (!trimmed || isLoadingRef.current) return;

      isLoadingRef.current = true;
      setIsLoading(true);
      setError(null);

      const tempUserId = `temp-user-${crypto.randomUUID()}`;
      const tempUserMessage: SessionMessage = {
        id: tempUserId,
        role: "USER",
        content: trimmed,
        timestamp: new Date().toISOString(),
      };
      setMessages((current) => [...current, tempUserMessage]);

      const abortController = new AbortController();
      abortControllerRef.current = abortController;

      try {
        const response = await fetch(`/api/sessions/${sessionId}/message`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: trimmed }),
          signal: abortController.signal,
        });

        if (!response.ok || !response.body) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data.error || "Failed to send message");
        }

        trackEvent("message_sent");

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffered = "";

        const handleEvent = (event: StreamEvent) => {
          switch (event.type) {
            case "user":
              setMessages((current) => [
                ...current.filter((message) => message.id !== tempUserId),
                event.message,
              ]);
              break;
            case "assistant_start":
              setMessages((current) => [...current, event.message]);
              break;
            case "assistant_delta":
              setMessages((current) =>
                current.map((message) =>
                  message.id === event.id
                    ? { ...message, content: message.content + event.delta }
                    : message,
                ),
              );
              break;
            case "assistant_done":
              setMessages((current) =>
                current.map((message) =>
                  message.id === event.message.id ? event.message : message,
                ),
              );
              break;
            case "assistant_audio_start":
            case "assistant_audio":
            case "assistant_audio_done":
            case "assistant_audio_error":
              onVoiceStreamEventRef.current?.(event);
              break;
            case "error":
              throw new Error(event.error);
          }
        };

        while (true) {
          const { value, done } = await reader.read();
          buffered += decoder.decode(value, { stream: !done });

          const lines = buffered.split("\n");
          buffered = lines.pop() ?? "";
          for (const line of lines) {
            if (line.trim()) handleEvent(JSON.parse(line) as StreamEvent);
          }

          if (done) {
            if (buffered.trim()) {
              handleEvent(JSON.parse(buffered) as StreamEvent);
            }
            break;
          }
        }
      } catch (caughtError) {
        if (
          caughtError instanceof DOMException &&
          caughtError.name === "AbortError"
        ) {
          return;
        }

        trackEvent("interview_error", { source: "message" });
        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "Something went wrong",
        );
        setMessages((current) =>
          current.filter((message) => message.id !== tempUserId),
        );
      } finally {
        if (abortControllerRef.current === abortController) {
          abortControllerRef.current = null;
        }
        isLoadingRef.current = false;
        setIsLoading(false);
      }
    },
    [sessionId],
  );

  const endSession = useCallback(async (reframe?: string) => {
    interruptResponse();
    setIsEnding(true);
    setError(null);

    try {
      const response = await fetch(`/api/sessions/${sessionId}/debrief`, {
        method: "POST",
        ...(reframe !== undefined && {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reframe }),
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to generate debrief");
      }

      trackEvent("debrief_generated", {
        messageCount: messageCountRef.current,
        ...(reframe !== undefined && { reframe: reframe ? "written" : "skipped" }),
      });
      window.location.href = `/session/${sessionId}/debrief`;
    } catch (caughtError) {
      trackEvent("interview_error", { source: "debrief" });
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Failed to end session",
      );
      setIsEnding(false);
    }
  }, [interruptResponse, sessionId]);

  return {
    messages,
    isLoading,
    error,
    sendMessage,
    interruptResponse,
    endSession,
    isEnding,
  };
}
