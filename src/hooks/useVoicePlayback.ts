"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getTTSProvider } from "@/lib/providers/tts";
import type { AvatarProvider } from "@/lib/providers/types";
import type { SessionMessage } from "@/types/session";
import { stripAudioTags } from "@/lib/audio-tags";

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

// Each chunk is synthesized as its own TTS request, and the voice model sets
// pacing and intonation per request — so every chunk boundary is an audible
// prosody reset. Keep the first chunk short enough to start speaking quickly,
// then send the rest in larger pieces so a fragment like "Ha, so, honestly?"
// is never voiced on its own.
const FIRST_CHUNK_MIN_CHARS = 60;
const CHUNK_MIN_CHARS = 250;
// How much already-spoken text to send as context with each later chunk.
const PREVIOUS_TEXT_MAX_CHARS = 1000;

function takeCompleteSentence(buffer: string): [string | null, string] {
  // The lookbehind keeps a "..." trail-off from counting as a sentence end.
  // Requiring whitespace after the punctuation stops a still-streaming "..."
  // from being cut at its first "."; the final sentence is flushed when the
  // response finishes instead.
  const match = buffer.match(
    /^([\s\S]*?(?<!\.)[.!?](?:["')\]]*)?)\s+/,
  );
  if (!match) return [null, buffer];
  return [match[1].trim(), buffer.slice(match[0].length)];
}

function joinText(...parts: string[]): string {
  return parts.filter(Boolean).join(" ");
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
  // Complete sentences waiting to reach the minimum chunk size.
  const chunkTextRef = useRef("");
  // Everything already queued for the current message.
  const spokenTextRef = useRef("");
  const queueRef = useRef(Promise.resolve());
  const queuedItemsRef = useRef(0);
  const generationRef = useRef(0);
  const initializedRef = useRef(false);
  const avatarSpokenMessageRef = useRef<string | null>(null);

  const stop = useCallback(() => {
    generationRef.current += 1;
    pendingTextRef.current = "";
    chunkTextRef.current = "";
    spokenTextRef.current = "";
    queuedItemsRef.current = 0;
    getTTSProvider(ttsProvider, ttsVoice).stop();
    avatarProvider?.stop();
    setIsSpeaking(false);
    setCaption("");
  }, [avatarProvider, ttsProvider, ttsVoice]);

  const enqueue = useCallback(
    (text: string) => {
      const chunk = text.trim();
      // Nothing speakable (e.g. stray punctuation) — don't spend a request on it.
      if (!/[\p{L}\p{N}]/u.test(chunk)) return;

      const provider = getTTSProvider(ttsProvider, ttsVoice);
      if (!provider.isSupported()) return;

      const previousText =
        spokenTextRef.current.slice(-PREVIOUS_TEXT_MAX_CHARS) || undefined;
      spokenTextRef.current = joinText(spokenTextRef.current, chunk);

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
          ? provider
              .prepare(chunk, personaVoiceId, ttsInstructions, previousText)
              .then(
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
            await provider.speak(
              chunk,
              personaVoiceId,
              ttsInstructions,
              previousText,
            );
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
      chunkTextRef.current = "";
      spokenTextRef.current = "";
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
        // The avatar voices text itself and would read ElevenLabs tags aloud.
        void avatarProvider.speak(stripAudioTags(latestAssistant.content));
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
      if (sentence) {
        chunkTextRef.current = joinText(chunkTextRef.current, sentence);
        const minChars = spokenTextRef.current
          ? CHUNK_MIN_CHARS
          : FIRST_CHUNK_MIN_CHARS;
        if (chunkTextRef.current.length >= minChars) {
          enqueue(chunkTextRef.current);
          chunkTextRef.current = "";
        }
      }
    } while (sentence);

    if (!isGenerating) {
      const remainder = joinText(
        chunkTextRef.current,
        pendingTextRef.current.trim(),
      );
      chunkTextRef.current = "";
      pendingTextRef.current = "";
      if (remainder) enqueue(remainder);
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
