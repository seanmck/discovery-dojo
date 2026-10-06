import type { PreparedSpeech, TextToSpeechProvider } from "../types";

// Synthesizes speech through our /api/tts route, which calls whichever backend
// TTS_PROVIDER selects (OpenAI or ElevenLabs) and streams back an MP3.
export class ServerTTSProvider implements TextToSpeechProvider {
  private voice: string | undefined;
  private audio: HTMLAudioElement | null = null;
  private degraded = false;
  private pendingResolve: (() => void) | null = null;
  // Multiple syntheses can be in flight at once (we prefetch upcoming
  // sentences while the current one plays), so track them as sets.
  private inflight = new Set<AbortController>();
  private urls = new Set<string>();

  /** Default voice when a request names none; the route has its own fallback. */
  constructor(voice?: string) {
    this.voice = voice;
  }

  isSupported(): boolean {
    return !this.degraded && typeof window !== "undefined";
  }

  /** Fetch + decode the audio without playing it. Safe to call concurrently. */
  async prepare(
    text: string,
    voice?: string,
    instructions?: string,
    previousText?: string,
  ): Promise<PreparedSpeech> {
    if (!this.isSupported()) return { url: null };

    const controller = new AbortController();
    this.inflight.add(controller);

    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          voice: voice ?? this.voice,
          ...(instructions ? { instructions } : {}),
          ...(previousText ? { previousText } : {}),
        }),
        signal: controller.signal,
      });

      if (res.status === 503) {
        this.degraded = true;
        throw new Error("Voice playback is not configured");
      }
      if (!res.ok) {
        throw new Error(`Voice playback failed (${res.status})`);
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      this.urls.add(url);
      return { url };
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return { url: null };
      }
      throw err;
    } finally {
      this.inflight.delete(controller);
    }
  }

  playPrepared(prepared: PreparedSpeech): Promise<void> {
    if (!prepared?.url) return Promise.resolve();
    const url = prepared.url;
    const audio = new Audio(url);
    this.audio = audio;

    return new Promise<void>((resolve, reject) => {
      this.pendingResolve = resolve;
      const cleanup = (playbackError?: Error) => {
        this.revokeUrl(url);
        if (this.audio === audio) this.audio = null;
        this.pendingResolve = null;
        if (playbackError) {
          reject(playbackError);
        } else {
          resolve();
        }
      };

      audio.onended = () => cleanup();
      audio.onerror = () =>
        cleanup(new Error("Voice playback failed in this browser"));
      audio.play().catch(() =>
        cleanup(
          new Error(
            "Audio playback was blocked. Interact with the page and try again.",
          ),
        ),
      );
    });
  }

  async speak(
    text: string,
    voice?: string,
    instructions?: string,
    previousText?: string,
  ): Promise<void> {
    if (!this.isSupported()) return;
    const prepared = await this.prepare(text, voice, instructions, previousText);
    await this.playPrepared(prepared);
  }

  stop(): void {
    for (const controller of this.inflight) controller.abort();
    this.inflight.clear();

    if (this.audio) {
      this.audio.pause();
      this.audio.onended = null;
      this.audio.onerror = null;
      this.audio = null;
    }

    for (const url of this.urls) URL.revokeObjectURL(url);
    this.urls.clear();

    this.pendingResolve?.();
    this.pendingResolve = null;
  }

  private revokeUrl(url: string): void {
    if (this.urls.has(url)) {
      URL.revokeObjectURL(url);
      this.urls.delete(url);
    }
  }
}
