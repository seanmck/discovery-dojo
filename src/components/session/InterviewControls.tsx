"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Send, Square, Loader2 } from "lucide-react";

interface InterviewControlsProps {
  onSendMessage: (content: string) => Promise<void>;
  onEndSession: () => Promise<void>;
  isLoading: boolean;
  isEnding: boolean;
  disabled?: boolean;
}

export function InterviewControls({
  onSendMessage,
  onEndSession,
  isLoading,
  isEnding,
  disabled,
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
      <form onSubmit={handleSubmit} className="flex gap-2">
        <Textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask a question..."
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
