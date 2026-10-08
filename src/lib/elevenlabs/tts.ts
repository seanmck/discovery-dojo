import { elevenLabsFetch } from "./client";

const SYNTHESIS_TIMEOUT_MS = 30_000;

// A reply's sentences are synthesized in parallel, so the first chunks for a
// persona's voice reach ElevenLabs together. When that voice came from the
// shared library, its first use also adds it to the workspace, and the
// concurrent adds collide: 409 `already_running`, which upstream asks us to
// retry shortly. Replicas race the same way, so backing off is what fixes it
// across pods — in-process coalescing could not.
const CONFLICT_RETRY_DELAYS_MS = [400, 900, 1800];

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

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Rides out the transient conflict a first-use voice add raises. */
async function requestSpeechWithRetry(
  options: SynthesizeOptions,
  includePreviousText: boolean,
): Promise<Response | null> {
  let res = await requestSpeech(options, includePreviousText);

  for (const delay of CONFLICT_RETRY_DELAYS_MS) {
    if (!res || res.status !== 409) return res;
    // Drain the conflict body so the connection can be reused.
    await res.text().catch(() => {});
    await wait(delay);
    res = await requestSpeech(options, includePreviousText);
  }

  return res;
}

/** Returns the upstream MP3 response, or null when no API key is configured. */
export async function synthesizeSpeech(
  options: SynthesizeOptions,
): Promise<Response | null> {
  const withContext = previousTextSupported && Boolean(options.previousText);
  const res = await requestSpeechWithRetry(options, withContext);

  if (withContext && res && (res.status === 400 || res.status === 422)) {
    const retry = await requestSpeechWithRetry(options, false);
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
