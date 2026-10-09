"use client";

import { useRef } from "react";
import { AppLogo } from "@/components/layout/AppLogo";
import { CallDock } from "@/components/session/voice-call/CallDock";
import { CallStage } from "@/components/session/voice-call/CallStage";
import {
  computeCallLayout,
  getCallStatus,
} from "@/components/session/voice-call/call-state";
import { useElementSize } from "@/hooks/useElementSize";

// A frozen moment from a voice interview, rendered with the real call stage and
// dock so the landing page matches the app. The top bar mirrors VoiceCallView.

const persona = {
  name: "Nadia Okafor",
  role: "Staff Site Reliability Engineer · Kestrel Pay",
  imageUrl: "/landing/nadia-okafor.jpg",
};

const caption = {
  who: "Nadia",
  text: "Lonely, honestly. Forty people in the incident channel watching me type, and I'm supposed to be the one who knows.",
};

const noop = () => {};

export function VoiceCallPreview() {
  const rootRef = useRef<HTMLDivElement>(null);
  const { width, height } = useElementSize(rootRef, { width: 600, height: 600 });
  const layout = computeCallLayout(width, height, false);

  return (
    <figure className="voice-call overflow-hidden rounded-2xl shadow-2xl shadow-primary/20">
      <figcaption className="sr-only">
        A voice interview in progress with Nadia Okafor, an AI customer who is a
        staff site reliability engineer. She is saying: {caption.text}
      </figcaption>
      <div ref={rootRef} inert className="flex h-[580px] flex-col sm:h-[600px]">
        <div className="flex min-w-0 flex-none items-center gap-3 px-5 py-4">
          <AppLogo size={22} />
          {!layout.compact && (
            <span className="text-sm font-semibold whitespace-nowrap">
              Discovery Dojo
            </span>
          )}
          <span className="rounded-md border border-(--vc-border) px-2 py-0.5 text-xs font-medium text-(--vc-muted)">
            realistic
          </span>
          <div className="ml-auto flex items-center gap-2 font-mono text-sm text-(--vc-muted)">
            <span className="size-2 rounded-full bg-(--vc-danger)" />
            8:18 left
          </div>
        </div>

        <div className="flex min-h-0 flex-1 flex-col">
          <CallStage
            isVideo={false}
            layout={layout}
            persona={persona}
            status={getCallStatus("speaking", "Nadia", true)}
            isSpeaking
            captionsOn
            caption={caption}
            avatarStream={null}
            isUnmuted
            micBars={[]}
          />
          <CallDock
            layout={layout}
            transcriptOpen={false}
            captionsOn
            composerOpen={false}
            isUnmuted
            micRing={0}
            disabled={false}
            onToggleCaptions={noop}
            onToggleComposer={noop}
            onToggleMic={noop}
            onToggleTranscript={noop}
            onEnd={noop}
          />
        </div>
      </div>
    </figure>
  );
}
