"use client";

import { useEffect, useRef } from "react";
import { getInitials, type CallLayout, type CallStatus } from "./call-state";

export interface Caption {
  who: string;
  text: string;
}

interface PersonaProps {
  name: string;
  role: string;
  imageUrl: string | null;
}

interface CallStageProps {
  isVideo: boolean;
  layout: CallLayout;
  persona: PersonaProps;
  status: CallStatus;
  isSpeaking: boolean;
  /** Off when toggled off by the user or while the transcript is open. */
  captionsOn: boolean;
  caption: Caption | null;
  avatarStream: MediaStream | null;
  isUnmuted: boolean;
  micBars: number[];
}

export function CallStage(props: CallStageProps) {
  const { isVideo, layout } = props;
  const { narrow, narrowOpen, short } = layout;

  return (
    <div
      className="flex min-h-0 items-center justify-[safe_center] overflow-hidden transition-[height] duration-300"
      style={{
        flex: narrowOpen ? "none" : "1",
        height: narrowOpen ? "30%" : "auto",
        flexDirection: narrowOpen && !isVideo ? "row" : "column",
        gap: narrowOpen ? 16 : isVideo ? 12 : short ? 14 : 24,
        padding: isVideo
          ? narrow
            ? "36px 12px 8px"
            : "40px 24px 8px"
          : "36px 20px 8px",
      }}
    >
      {isVideo ? <VideoStage {...props} /> : <AudioStage {...props} />}
    </div>
  );
}

function AudioStage({
  layout,
  persona,
  status,
  isSpeaking,
  captionsOn,
  caption,
}: CallStageProps) {
  const { portraitSize, narrowOpen, compact, short } = layout;

  return (
    <>
      <div
        className="relative flex-none transition-[width,height] duration-300"
        style={{ width: portraitSize, height: portraitSize }}
      >
        <SpeakingRing
          active={isSpeaking}
          animationClass="motion-safe:animate-[vc-ring-outer_0.9s_ease-in-out_infinite_alternate]"
          restScale={1.16}
        />
        <SpeakingRing
          active={isSpeaking}
          animationClass="motion-safe:animate-[vc-ring-inner_0.7s_ease-in-out_infinite_alternate]"
          restScale={1.08}
        />
        <Portrait
          {...persona}
          className="relative size-full rounded-full"
          fontSize={Math.round(portraitSize * 0.29)}
        />
      </div>

      <div className="flex max-w-full flex-col gap-1 text-center">
        <div
          className="font-semibold"
          style={{ fontSize: narrowOpen ? 18 : compact ? 22 : 28 }}
        >
          {persona.name}
        </div>
        {!narrowOpen && !compact && (
          <div className="text-[15px] text-(--vc-muted)">{persona.role}</div>
        )}
        <div
          role="status"
          aria-live="polite"
          className="mt-1.5 text-sm font-medium"
          style={{
            color: status.muted ? "var(--vc-muted)" : "var(--vc-accent)",
          }}
        >
          {status.text}
        </div>
        {status.hint && !narrowOpen && (
          <div className="text-[13px] text-(--vc-muted)">{status.hint}</div>
        )}
      </div>

      {captionsOn && (
        <div
          className="flex w-full flex-none items-start justify-center"
          style={{ minHeight: short ? 0 : 80 }}
        >
          {caption && (
            <CaptionBubble
              caption={caption}
              compact={compact}
              className="max-w-[680px] rounded-xl bg-(--vc-caption) px-[18px] py-3 text-(--vc-caption-fg)"
            />
          )}
        </div>
      )}
    </>
  );
}

function VideoStage({
  layout,
  persona,
  status,
  isSpeaking,
  captionsOn,
  caption,
  avatarStream,
  isUnmuted,
  micBars,
}: CallStageProps) {
  const { compact, narrowOpen } = layout;
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = avatarStream;
  }, [avatarStream]);

  return (
    <>
      <div className="relative flex min-h-0 w-full max-w-[1120px] flex-1 items-center justify-center overflow-hidden rounded-2xl bg-(--vc-surface-2)">
        {avatarStream ? (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            className="size-full object-cover"
          />
        ) : (
          <Portrait
            {...persona}
            className="size-40 rounded-full bg-(--vc-surface)"
            fontSize={46}
          />
        )}

        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-2xl shadow-[inset_0_0_0_3px_var(--vc-accent)] transition-opacity duration-250"
          style={{ opacity: isSpeaking ? 1 : 0 }}
        />

        <div className="absolute top-3.5 left-3.5 flex max-w-[calc(100%-140px)] flex-col gap-0.5 rounded-[10px] bg-[rgba(8,16,18,.6)] px-3 py-2 text-white backdrop-blur-md">
          <div className="text-sm font-semibold">{persona.name}</div>
          {!narrowOpen && !compact && (
            <div className="text-xs opacity-85">{persona.role}</div>
          )}
          <div
            role="status"
            aria-live="polite"
            className="text-xs font-medium text-[oklch(0.80_0.12_175)]"
          >
            {status.text}
          </div>
        </div>

        <div
          className="absolute top-3.5 right-3.5 box-border flex flex-col justify-end gap-1 rounded-[10px] border border-(--vc-border) bg-(--vc-surface) p-2"
          style={{ width: compact ? 96 : 160, height: compact ? 64 : 100 }}
        >
          <div aria-hidden className="flex h-[18px] items-end gap-0.5">
            {micBars.map((value, index) => (
              <div
                key={index}
                className="flex-1 rounded-[1px] bg-(--vc-accent) transition-[height] duration-100"
                style={{ height: `${isUnmuted ? 6 + value * 94 : 6}%` }}
              />
            ))}
          </div>
          <div className="flex justify-between text-[11px] text-(--vc-fg)">
            <span>You</span>
            <span className="text-(--vc-danger)">
              {isUnmuted ? "" : "muted"}
            </span>
          </div>
        </div>

        {captionsOn && caption && (
          <CaptionBubble
            caption={caption}
            compact={compact}
            className="absolute bottom-5 left-1/2 box-border w-max max-w-[min(680px,calc(100%-32px))] -translate-x-1/2 rounded-[10px] bg-black/66 px-4 py-2.5 text-white"
          />
        )}
      </div>

      {status.hint && !narrowOpen && (
        <div className="flex-none text-center text-[13px] text-(--vc-muted)">
          {status.hint}
        </div>
      )}
    </>
  );
}

function SpeakingRing({
  active,
  animationClass,
  restScale,
}: {
  active: boolean;
  /** Full literal class so Tailwind can see it. */
  animationClass: string;
  restScale: number;
}) {
  return (
    <div
      aria-hidden
      className={`absolute inset-0 rounded-full bg-(--vc-accent-soft) transition-opacity duration-300 ${
        active ? animationClass : ""
      }`}
      style={{ opacity: active ? 1 : 0, transform: `scale(${restScale})` }}
    />
  );
}

function Portrait({
  name,
  imageUrl,
  className,
  fontSize,
}: PersonaProps & { className: string; fontSize: number }) {
  return (
    <div
      className={`flex items-center justify-center overflow-hidden bg-(--vc-surface-2) font-semibold text-(--vc-muted) ${className}`}
      style={{ fontSize }}
    >
      {imageUrl ? (
        <img src={imageUrl} alt={name} className="size-full object-cover" />
      ) : (
        getInitials(name)
      )}
    </div>
  );
}

function CaptionBubble({
  caption,
  compact,
  className,
}: {
  caption: Caption;
  compact: boolean;
  className: string;
}) {
  return (
    <div
      className={`text-center leading-[1.45] text-pretty ${className}`}
      style={{ fontSize: compact ? 16 : 19 }}
    >
      <span className="mr-2 font-semibold opacity-65">{caption.who}</span>
      {caption.text}
    </div>
  );
}
