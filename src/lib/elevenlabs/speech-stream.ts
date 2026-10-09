import { VOICE_STREAM_SAMPLE_RATE, type VoiceAlignment } from "@/lib/voice-stream";
import { isElevenLabsTTSEnabled } from "./client";

// Voices a reply as ONE generation over ElevenLabs' Text to Dialogue
// WebSocket, fed with the reply's text while Claude is still writing it.
//
// The per-sentence /v1/text-to-speech path starts every chunk cold: the model
// only has the voice sample to imitate, not the audio it just produced, so an
// accent can drift at chunk boundaries (heard as a German voice turning British
// mid-reply). One continuous generation keeps the delivery consistent, and
// because text streams in and audio streams out, speech starts after a few
// words instead of after a whole synthesized sentence.

const SOCKET_URL = "wss://api.elevenlabs.io/v1/text-to-dialogue/stream-input";
// ElevenLabs closes a socket that receives nothing for 20s. Claude can think
// for a few seconds before its first words, so keep the socket alive.
const KEEP_ALIVE_MS = 10_000;
/** Upper bound on waiting for the last audio once all text has been sent. */
const FINISH_TIMEOUT_MS = 30_000;

export function isElevenLabsStreamingEnabled(): boolean {
  return (
    isElevenLabsTTSEnabled() &&
    process.env.ELEVENLABS_TTS_STREAMING === "true" &&
    Boolean(process.env.ELEVENLABS_API_KEY)
  );
}

export interface SpeechChunk {
  /** Base64 PCM; the browser plays it through Web Audio without decoding. */
  audio: string;
  alignment?: VoiceAlignment;
}

interface ServerMessage {
  audio?: string;
  alignment?: {
    chars: string[];
    char_start_times_ms: number[];
  } | null;
  is_final?: boolean;
  error?: string;
  message?: string;
}

export class SpeechStream {
  private voiceId: string;
  private onChunk: (chunk: SpeechChunk) => void;
  private socket: WebSocket;
  private pending: string[] = [];
  private keepAlive: ReturnType<typeof setInterval> | null = null;
  private closed: Promise<void>;
  private failure: string | null = null;
  /** All audio arrived, or we closed the socket on purpose. */
  private finished = false;

  constructor(voiceId: string, onChunk: (chunk: SpeechChunk) => void) {
    this.voiceId = voiceId;
    this.onChunk = onChunk;
    const params = new URLSearchParams({
      model_id: process.env.ELEVENLABS_MODEL || "eleven_v4_turbo",
      output_format: `pcm_${VOICE_STREAM_SAMPLE_RATE}`,
      sync_alignment: "true",
    });
    this.socket = new WebSocket(`${SOCKET_URL}?${params}`);

    // Node's WebSocket can't set headers, so the key rides in the first message.
    this.pending.push(
      JSON.stringify({
        voices: [voiceId],
        xi_api_key: process.env.ELEVENLABS_API_KEY,
      }),
    );

    this.socket.addEventListener("open", () => {
      for (const message of this.pending) this.socket.send(message);
      this.pending = [];
      this.keepAlive = setInterval(
        () => this.send({ keep_alive: true }),
        KEEP_ALIVE_MS,
      );
    });
    this.socket.addEventListener("message", (event) =>
      this.handleMessage(String(event.data)),
    );

    this.closed = new Promise((resolve) => {
      this.socket.addEventListener("error", () => {
        if (!this.finished) this.failure ??= "connection error";
      });
      this.socket.addEventListener("close", (event) => {
        if (this.keepAlive) clearInterval(this.keepAlive);
        if (!this.finished && event.code !== 1000) {
          this.failure ??= `closed ${event.code} ${event.reason}`.trim();
        }
        resolve();
      });
    });
  }

  /** Feed the next piece of the reply, exactly as Claude streamed it. */
  sendText(text: string): void {
    if (text) this.send({ inputs: [{ text, voice_id: this.voiceId }] });
  }

  /**
   * Flushes the remaining text and resolves once the last audio has arrived.
   * Throws if the stream failed at any point.
   */
  async finish(): Promise<void> {
    this.send({ close_socket: true });
    const timeout = setTimeout(() => {
      this.failure ??= "timed out waiting for audio";
      this.close();
    }, FINISH_TIMEOUT_MS);
    await this.closed;
    clearTimeout(timeout);
    if (this.failure) throw new Error(`ElevenLabs speech stream ${this.failure}`);
  }

  /** Stops generation, e.g. when the interviewer interrupts. */
  close(): void {
    // Closing on purpose isn't a failure (a timeout records its own first).
    this.finished = true;
    if (this.socket.readyState === WebSocket.CONNECTING) {
      this.pending = [];
      this.socket.addEventListener("open", () => this.socket.close());
    } else if (this.socket.readyState === WebSocket.OPEN) {
      this.socket.close();
    }
  }

  private send(message: object): void {
    const encoded = JSON.stringify(message);
    if (this.socket.readyState === WebSocket.CONNECTING) {
      this.pending.push(encoded);
    } else if (this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(encoded);
    }
  }

  private handleMessage(data: string): void {
    let message: ServerMessage;
    try {
      message = JSON.parse(data) as ServerMessage;
    } catch {
      return;
    }

    if (message.error) {
      this.failure ??= `${message.error}: ${message.message ?? ""}`.trim();
      console.error(`[ElevenLabs] Speech stream error: ${this.failure}`);
      return;
    }
    if (message.is_final) this.finished = true;
    if (!message.audio) return;

    const alignment = message.alignment;
    this.onChunk({
      audio: message.audio,
      ...(alignment?.chars.length
        ? {
            alignment: {
              chars: alignment.chars,
              startMs: alignment.char_start_times_ms,
            },
          }
        : {}),
    });
  }
}
