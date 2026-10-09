// Shared by the message route (which streams a reply's voice alongside its
// text) and the browser player that schedules it. See
// src/lib/elevenlabs/speech-stream.ts for why replies are voiced this way.

/** Audio is 16-bit little-endian mono PCM at this rate. */
export const VOICE_STREAM_SAMPLE_RATE = 24_000;

export interface VoiceAlignment {
  /** Characters voiced in this chunk, including audio tags like "[sighs] ". */
  chars: string[];
  /** When each character starts, in ms from the start of this chunk's audio. */
  startMs: number[];
}

export type VoiceStreamEvent =
  /** This reply will be voiced by the stream rather than by /api/tts. */
  | { type: "assistant_audio_start"; id: string }
  | {
      type: "assistant_audio";
      id: string;
      /** Base64 PCM. */
      audio: string;
      alignment?: VoiceAlignment;
    }
  | { type: "assistant_audio_done"; id: string }
  /** The stream failed; the client falls back to voicing the text itself. */
  | { type: "assistant_audio_error"; id: string };
