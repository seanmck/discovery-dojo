"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getTTSProvider } from "@/lib/providers/tts";
import type { AvatarProvider } from "@/lib/providers/types";
import type { SessionMessage } from "@/types/session";

interface UseVoicePlaybackOptions {
  enabled: boolean;
  messages: SessionMessage[];
  isGenerating: boolean;
  personaVoiceId?: string;
  /** TTS provider + default voice, resolved at runtime on the server. */
  ttsProvider?: string;
  ttsVoice?: string;
  /** Per-persona delivery direction, layered over the server-side base. */
  ttsInstructions?: string;
  avatarProvider: AvatarProvider | null;
  avatarInitialized: boolean;
  avatarReady: boolean;
  playInitialMessage: boolean;
}

function takeCompleteSentence(buffer: string): [string | null, string] {
  const match = buffer.match(
    /^([\s\S]*?[.!?](?:["')\]]*)?)(?=\s|$)(?:\s+|$)/,
  );
  if (!match) return [null, buffer];
  return [match[1].trim(), buffer.slice(match[0].length)];
}

export function useVoicePlayback({
  enabled,
  messages,
  isGenerating,
  personaVoiceId,
  ttsProvider,
  ttsVoice,
  ttsInstructions,
  avatarProvider,
  avatarInitialized,
  avatarReady,
  playInitialMessage,
}: UseVoicePlaybackOptions) {
  const [isSpeaking, setIsSpeaking] = useState(false);
  /** The sentence currently being played, for live captions. */
  const [caption, setCaption] = useState("");
  const [error, setError] = useState<string | null>(null);
  const messageIdRef = useRef<string | null>(null);
  const processedLengthRef = useRef(0);
  const pendingTextRef = useRef("");
  const queueRef = useRef(Promise.resolve());
  const queuedItemsRef = useRef(0);
  const generationRef = useRef(0);
  const initializedRef = useRef(false);
  const avatarSpokenMessageRef = useRef<string | null>(null);

  const stop = useCallback(() => {
    generationRef.current += 1;
    pendingTextRef.current = "";
    queuedItemsRef.current = 0;
    getTTSProvider(ttsProvider, ttsVoice).stop();
    avatarProvider?.stop();
    setIsSpeaking(false);
    setCaption("");
  }, [avatarProvider, ttsProvider, ttsVoice]);

  const enqueue = useCallback(
    (text: string) => {
      const chunk = text.trim();
      if (!chunk) return;

      const provider = getTTSProvider(ttsProvider, ttsVoice);
      if (!provider.isSupported()) return;

      const generation = generationRef.current;
      queuedItemsRef.current += 1;
      setIsSpeaking(true);

      // Start synthesizing this sentence NOW, in parallel with whatever is
      // currently playing, so its audio is ready the moment its turn comes up —
      // this removes the dead air between sentences. Wrapped so a synthesis
      // failure never becomes an unhandled rejection; it's re-thrown at playback
      // time and handled by the .catch below.
      const preparation =
        provider.prepare && provider.playPrepared
          ? provider.prepare(chunk, personaVoiceId, ttsInstructions).then(
              (prepared) => ({ ok: true as const, prepared }),
              (error) => ({ ok: false as const, error }),
            )
          : null;

      queueRef.current = queueRef.current
        .then(async () => {
          if (generation !== generationRef.current) return;
          if (preparation) {
            const result = await preparation;
            if (generation !== generationRef.current) return;
            if (!result.ok) throw result.error;
            setCaption(chunk);
            await provider.playPrepared!(result.prepared);
          } else {
            setCaption(chunk);
            await provider.speak(chunk, personaVoiceId, ttsInstructions);
          }
        })
        .catch((caughtError) => {
          setError(
            caughtError instanceof Error
              ? caughtError.message
              : "Voice playback failed",
          );
        })
        .finally(() => {
          queuedItemsRef.current = Math.max(0, queuedItemsRef.current - 1);
          if (
            queuedItemsRef.current === 0 &&
            generation === generationRef.current
          ) {
            setIsSpeaking(false);
            setCaption("");
          }
        });
    },
    [personaVoiceId, ttsProvider, ttsVoice, ttsInstructions],
  );

  useEffect(() => {
    if (!enabled) return;
    const latestAssistant = messages.findLast(
      (message) => message.role === "ASSISTANT",
    );
    if (!latestAssistant) return;

    if (!initializedRef.current) {
      initializedRef.current = true;
      messageIdRef.current = latestAssistant.id;
      if (!playInitialMessage) {
        processedLengthRef.current = latestAssistant.content.length;
        return;
      }
    }

    if (messageIdRef.current !== latestAssistant.id) {
      messageIdRef.current = latestAssistant.id;
      processedLengthRef.current = 0;
      pendingTextRef.current = "";
      avatarSpokenMessageRef.current = null;
    }

    if (avatarProvider && !avatarInitialized) return;

    if (avatarReady && avatarProvider) {
      if (
        !isGenerating &&
        latestAssistant.content &&
        avatarSpokenMessageRef.current !== latestAssistant.id
      ) {
        avatarSpokenMessageRef.current = latestAssistant.id;
        void avatarProvider.speak(latestAssistant.content);
      }
      return;
    }

    const delta = latestAssistant.content.slice(processedLengthRef.current);
    processedLengthRef.current = latestAssistant.content.length;
    pendingTextRef.current += delta;

    let sentence: string | null;
    do {
      [sentence, pendingTextRef.current] = takeCompleteSentence(
        pendingTextRef.current,
      );
      if (sentence) enqueue(sentence);
    } while (sentence);

    if (!isGenerating && pendingTextRef.current.trim()) {
      enqueue(pendingTextRef.current);
      pendingTextRef.current = "";
    }
  }, [
    avatarProvider,
    avatarInitialized,
    avatarReady,
    enabled,
    enqueue,
    isGenerating,
    messages,
    playInitialMessage,
  ]);

  useEffect(() => stop, [stop]);

  return { isSpeaking, caption, error, stop };
}
