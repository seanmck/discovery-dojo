"use client";

import { useEffect, useRef } from "react";
import { Send, X } from "lucide-react";
import { formatElapsed } from "../Timer";
import type { SessionMessage } from "@/types/session";
import { displayContent } from "@/lib/audio-tags";
import type { CallLayout } from "./call-state";
import type { Caption } from "./CallStage";

interface TranscriptDrawerProps {
  open: boolean;
  layout: CallLayout;
  messages: SessionMessage[];
  interruptedIds: ReadonlySet<string>;
  personaFirstName: string;
  startedAt: string;
  /** The user's in-progress speech, not yet committed to the transcript. */
  liveEntry: Caption | null;
  draft: string;
  inputRef: React.RefObject<HTMLInputElement | null>;
  onDraftChange: (value: string) => void;
  onSend: () => void;
  onClose: () => void;
}

export function TranscriptDrawer({
  open,
  layout,
  messages,
  interruptedIds,
  personaFirstName,
  startedAt,
  liveEntry,
  draft,
  inputRef,
  onDraftChange,
  onSend,
  onClose,
}: TranscriptDrawerProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const start = new Date(startedAt).getTime();
  // Assistant messages are created empty and stream in; skip until they have text.
  const visible = messages
    .map((message) => ({ ...message, content: displayContent(message) }))
    .filter((message) => message.content);
  const lastContent = visible.at(-1)?.content;

  useEffect(() => {
    const el = scrollRef.current;
    if (el && open) el.scrollTop = el.scrollHeight;
  }, [open, visible.length, lastContent, liveEntry?.text]);

  const position: React.CSSProperties = layout.narrow
    ? {
        left: 0,
        right: 0,
        top: "30%",
        bottom: layout.micSize + 32,
        borderRadius: "16px 16px 0 0",
        transform: open ? "translateY(0)" : "translateY(110%)",
      }
    : {
        top: 0,
        bottom: 8,
        right: 0,
        width: layout.drawerWidth,
        borderRadius: "14px 0 0 14px",
        transform: open ? "translateX(0)" : "translateX(110%)",
      };

  return (
    <aside
      aria-label="Transcript"
      className="absolute z-[4] flex flex-col overflow-hidden bg-(--vc-panel) text-(--vc-panel-fg) shadow-[0_10px_40px_rgba(0,0,0,.25)] transition-[transform,visibility] duration-[320ms] ease-[cubic-bezier(.2,.8,.2,1)]"
      style={{ ...position, visibility: open ? "visible" : "hidden" }}
    >
      <div className="flex flex-none items-center justify-between border-b border-(--vc-panel-border) py-3.5 pr-4 pl-5">
        <span className="text-[15px] font-semibold">Transcript</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close transcript (T)"
          title="Close (T)"
          className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-(--vc-panel-muted) hover:bg-(--vc-panel-soft) focus-visible:outline-2 focus-visible:outline-(--vc-panel-accent)"
        >
          <X className="size-[18px]" />
        </button>
      </div>

      <div
        ref={scrollRef}
        className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto px-5 py-4"
      >
        <div className="flex-1" />
        {visible.map((message) => {
          const isUser = message.role === "USER";
          const offset =
            (new Date(message.timestamp).getTime() - start) / 1000;
          return (
            <div key={message.id} className="flex flex-col gap-0.5">
              <div
                className="text-xs font-semibold"
                style={{
                  color: isUser
                    ? "var(--vc-panel-accent)"
                    : "var(--vc-panel-fg)",
                }}
              >
                {isUser ? "You" : personaFirstName}{" "}
                <span className="font-normal text-(--vc-panel-muted)">
                  · {formatElapsed(offset)}
                </span>
                {interruptedIds.has(message.id) && (
                  <span className="ml-1.5 rounded border border-(--vc-panel-border) px-1.5 py-px text-[11px] font-medium text-(--vc-panel-muted)">
                    interrupted
                  </span>
                )}
              </div>
              <div className="text-sm leading-normal whitespace-pre-wrap">
                {message.content}
              </div>
            </div>
          );
        })}
        {liveEntry && (
          <div className="flex flex-col gap-0.5">
            <div className="text-xs font-semibold text-(--vc-panel-accent)">
              {liveEntry.who} · speaking
            </div>
            <div className="text-sm leading-normal text-(--vc-panel-muted)">
              {liveEntry.text}
            </div>
          </div>
        )}
      </div>

      <div className="flex-none border-t border-(--vc-panel-border) px-4 pt-3 pb-4">
        <div className="flex items-center gap-2 rounded-[10px] border border-(--vc-panel-border) bg-(--vc-panel-input) py-[5px] pr-[5px] pl-3.5 focus-within:border-(--vc-panel-accent)">
          <input
            ref={inputRef}
            value={draft}
            onChange={(event) => onDraftChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                onSend();
              }
            }}
            placeholder="Or type a question…"
            aria-label="Type a question"
            className="h-8 min-w-0 flex-1 border-none bg-transparent text-sm text-(--vc-panel-fg) outline-none placeholder:text-(--vc-panel-muted)"
          />
          <button
            type="button"
            onClick={onSend}
            disabled={!draft.trim()}
            aria-label="Send (Enter)"
            title="Send (Enter)"
            className="flex size-[34px] flex-none cursor-pointer items-center justify-center rounded-lg bg-(--vc-panel-accent) text-white disabled:cursor-default disabled:opacity-50"
          >
            <Send className="size-[15px]" />
          </button>
        </div>
      </div>
    </aside>
  );
}
