"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Send, Square, Loader2, Mic, MicOff } from "lucide-react";

interface InterviewControlsProps {
  onSendMessage: (content: string) => Promise<void>;
  onEndSession: () => Promise<void>;
  isLoading: boolean;
  isEnding: boolean;
  disabled?: boolean;
  isAudioMode?: boolean;
  isUnmuted?: boolean;
  isSpeaking?: boolean;
  voiceStatus?: string;
  onMicToggle?: () => void;
}

export function InterviewControls({
  onSendMessage,
  onEndSession,
  isLoading,
  isEnding,
  disabled,
  isAudioMode,
  isUnmuted,
  isSpeaking,
  voiceStatus,
  onMicToggle,
}: InterviewControlsProps) {
  const [input, setInput] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;
    setInput("");
    await onSendMessage(trimmed);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  }

  return (
    <div className="border-t bg-background p-4">
      {isAudioMode && voiceStatus && (
        <div
          className="mb-2 flex items-center gap-2 text-xs text-muted-foreground"
          role="status"
          aria-live="polite"
        >
          <span
            className={`h-2 w-2 rounded-full ${
              isSpeaking
                ? "animate-pulse bg-primary"
                : isUnmuted
                  ? "bg-emerald-500"
                  : "bg-muted-foreground/40"
            }`}
          />
          {voiceStatus}
          {isSpeaking && isUnmuted && (
            <span className="ml-auto">Start speaking to interrupt</span>
          )}
        </div>
      )}
      <form onSubmit={handleSubmit} className="flex gap-2">
        {/* Mic button for audio mode */}
        {isAudioMode && onMicToggle && (
          <Button
            type="button"
            size="icon"
            variant={isUnmuted ? "destructive" : "secondary"}
            onClick={onMicToggle}
            disabled={isEnding}
            title={isUnmuted ? "Mute microphone" : "Unmute microphone"}
            className={`shrink-0 ${
              isUnmuted ? "ring-2 ring-destructive/30" : ""
            }`}
          >
            {isUnmuted ? (
              <Mic className="h-4 w-4" />
            ) : (
              <MicOff className="h-4 w-4" />
            )}
          </Button>
        )}

        {/* Text input (always available even in audio mode) */}
        <Textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={
            isAudioMode
              ? "Or type a question..."
              : "Ask a question..."
          }
          rows={1}
          className="min-h-[44px] max-h-[120px] resize-none"
          disabled={disabled || isLoading || isEnding}
        />
        <div className="flex flex-col gap-2">
          <Button
            type="submit"
            size="icon"
            disabled={!input.trim() || isLoading || disabled || isEnding}
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
          <Button
            type="button"
            size="icon"
            variant="destructive"
            onClick={onEndSession}
            disabled={isEnding || isLoading}
            title="End session and get scorecard"
          >
            {isEnding ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Square className="h-4 w-4" />
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
