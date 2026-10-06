import { elevenLabsFetch } from "./client";

const SYNTHESIS_TIMEOUT_MS = 30_000;

// Not every ElevenLabs model accepts previous_text. If the API rejects it, stop
// sending it for the life of the process rather than failing every chunk.
let previousTextSupported = true;

interface SynthesizeOptions {
  text: string;
  voiceId: string;
  /** Text already spoken in this reply, so the chunk continues its delivery. */
  previousText?: string;
}

function requestSpeech(
  { text, voiceId, previousText }: SynthesizeOptions,
  includePreviousText: boolean,
): Promise<Response | null> {
  return elevenLabsFetch(
    `/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "audio/mpeg" },
      body: JSON.stringify({
        text,
        model_id: process.env.ELEVENLABS_MODEL || "eleven_v4_turbo",
        ...(includePreviousText && previousText
          ? { previous_text: previousText }
          : {}),
      }),
      timeoutMs: SYNTHESIS_TIMEOUT_MS,
    },
  );
}

/** Returns the upstream MP3 response, or null when no API key is configured. */
export async function synthesizeSpeech(
  options: SynthesizeOptions,
): Promise<Response | null> {
  const withContext = previousTextSupported && Boolean(options.previousText);
  const res = await requestSpeech(options, withContext);

  if (withContext && res && (res.status === 400 || res.status === 422)) {
    const retry = await requestSpeech(options, false);
    // Only blame previous_text if dropping it is what fixed the request.
    if (retry?.ok) {
      console.warn(
        `[ElevenLabs] previous_text rejected (${res.status}); no longer sending it`,
      );
      previousTextSupported = false;
    }
    return retry;
  }
  return res;
}
