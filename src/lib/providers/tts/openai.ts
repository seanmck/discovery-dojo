import type { TextToSpeechProvider } from "../types";

export class OpenAITTSProvider implements TextToSpeechProvider {
  private voice: string;
  private audio: HTMLAudioElement | null = null;
  private abortController: AbortController | null = null;
  private objectUrl: string | null = null;
  private degraded = false;
  private pendingResolve: (() => void) | null = null;

  constructor(voice: string = "coral") {
    this.voice = voice;
  }

  isSupported(): boolean {
    return !this.degraded && typeof window !== "undefined";
  }

  async speak(text: string, voice?: string): Promise<void> {
    if (!this.isSupported()) return;

    // Stop any in-progress speech
    this.stop();

    this.abortController = new AbortController();

    let res: Response;
    try {
      res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, voice: voice ?? this.voice }),
        signal: this.abortController.signal,
      });
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      throw err;
    }

    if (res.status === 503) {
      this.degraded = true;
      throw new Error("Voice playback is not configured");
    }

    if (!res.ok) {
      throw new Error(`Voice playback failed (${res.status})`);
    }

    const blob = await res.blob();
    this.objectUrl = URL.createObjectURL(blob);
    this.audio = new Audio(this.objectUrl);

    return new Promise<void>((resolve, reject) => {
      this.pendingResolve = resolve;
      const cleanup = (playbackError?: Error) => {
        this.revokeUrl();
        this.audio = null;
        this.pendingResolve = null;
        if (playbackError) {
          reject(playbackError);
        } else {
          resolve();
        }
      };

      this.audio!.onended = () => cleanup();
      this.audio!.onerror = () =>
        cleanup(new Error("Voice playback failed in this browser"));
      this.audio!.play().catch(() =>
        cleanup(
          new Error(
            "Audio playback was blocked. Interact with the page and try again.",
          ),
        ),
      );
    });
  }

  stop(): void {
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }

    if (this.audio) {
      this.audio.pause();
      this.audio.onended = null;
      this.audio.onerror = null;
      this.audio = null;
    }

    this.revokeUrl();
    this.pendingResolve?.();
    this.pendingResolve = null;
  }

  private revokeUrl(): void {
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }
  }
}
