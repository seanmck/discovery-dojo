"use client";

import { useEffect, useRef } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { MessageSquare } from "lucide-react";
import type { SessionMessage } from "@/types/session";
import { displayContent } from "@/lib/audio-tags";

interface TranscriptPanelProps {
  messages: SessionMessage[];
  isLoading: boolean;
  personaImageUrl: string | null;
  personaName: string;
  onSendMessage?: (message: string) => void;
}

const starterSuggestions = [
  "Tell me about a recent time you dealt with this problem.",
  "Walk me through your typical workflow for this.",
  "What\u2019s been the most frustrating part of your experience?",
];

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function TranscriptPanel({
  messages,
  isLoading,
  personaImageUrl,
  personaName,
  onSendMessage,
}: TranscriptPanelProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  if (messages.length === 0 && !isLoading) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-6 px-4 animate-fade-in">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-primary/15">
            <MessageSquare className="h-7 w-7 text-primary" />
          </div>
          <h3 className="text-lg font-semibold">Start Your Discovery</h3>
          <p className="max-w-sm text-sm text-muted-foreground">
            Begin the conversation by typing a message below, or try one of
            these starters:
          </p>
        </div>
        <div className="flex flex-col gap-2 w-full max-w-md">
          {starterSuggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => onSendMessage?.(suggestion)}
              className="rounded-lg border bg-card px-4 py-3 text-left text-sm transition-all hover:border-primary/50 hover:bg-accent hover:scale-[1.01]"
            >
              &ldquo;{suggestion}&rdquo;
            </button>
          ))}
        </div>
      </div>
    );
  }

  const initials = getInitials(personaName);

  return (
    <ScrollArea className="h-full">
      <div className="space-y-4 p-4">
        {messages.map((message, index) => (
          <div
            key={message.id}
            className="flex animate-fade-in-up"
            style={{
              animationDelay: `${Math.min(index * 50, 300)}ms`,
              justifyContent: message.role === "USER" ? "flex-end" : "flex-start",
            }}
          >
            {message.role === "ASSISTANT" && (
              <Avatar className="mr-2 mt-1 shrink-0">
                {personaImageUrl && (
                  <AvatarImage src={personaImageUrl} alt={personaName} />
                )}
                <AvatarFallback>{initials}</AvatarFallback>
              </Avatar>
            )}
            <div
              className={`max-w-[85%] rounded-lg px-4 py-3 sm:max-w-2xl ${
                message.role === "USER"
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted"
              }`}
            >
              {displayContent(message) ? (
                <p className="text-sm whitespace-pre-wrap">
                  {displayContent(message)}
                </p>
              ) : (
                <div className="flex gap-1 py-1" aria-label="Thinking">
                  <div className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground/40 [animation-delay:0ms]" />
                  <div className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground/40 [animation-delay:150ms]" />
                  <div className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground/40 [animation-delay:300ms]" />
                </div>
              )}
              <p
                className={`mt-1 text-xs ${
                  message.role === "USER"
                    ? "text-primary-foreground/70"
                    : "text-muted-foreground"
                }`}
              >
                {new Date(message.timestamp).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </p>
            </div>
          </div>
        ))}

        {isLoading && messages.at(-1)?.role !== "ASSISTANT" && (
          <div className="flex justify-start animate-fade-in">
            <Avatar className="mr-2 mt-1 shrink-0">
              {personaImageUrl && (
                <AvatarImage src={personaImageUrl} alt={personaName} />
              )}
              <AvatarFallback>{initials}</AvatarFallback>
            </Avatar>
            <div className="max-w-[85%] rounded-lg bg-muted px-4 py-3 shadow-sm sm:max-w-2xl">
              <div className="flex gap-1">
                <div className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground/40 [animation-delay:0ms]" />
                <div className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground/40 [animation-delay:150ms]" />
                <div className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground/40 [animation-delay:300ms]" />
              </div>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>
    </ScrollArea>
  );
}
