import type { TextToSpeechProvider } from "../types";

export class OpenAITTSProvider implements TextToSpeechProvider {
  private voice: string;
  private audio: HTMLAudioElement | null = null;
  private abortController: AbortController | null = null;
  private objectUrl: string | null = null;
  private degraded = false;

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
      return;
    }

    if (!res.ok) {
      console.error(`[TTS] API returned ${res.status}`);
      return;
    }

    const blob = await res.blob();
    this.objectUrl = URL.createObjectURL(blob);
    this.audio = new Audio(this.objectUrl);

    return new Promise<void>((resolve) => {
      const cleanup = () => {
        this.revokeUrl();
        this.audio = null;
        resolve();
      };

      this.audio!.onended = cleanup;
      this.audio!.onerror = cleanup;
      this.audio!.play().catch(cleanup);
    });
  }

  async speakFromBase64(base64: string): Promise<void> {
    if (!this.isSupported()) return;
    this.stop();

    this.audio = new Audio(`data:audio/mpeg;base64,${base64}`);

    return new Promise<void>((resolve) => {
      const cleanup = () => {
        this.audio = null;
        resolve();
      };

      this.audio!.onended = cleanup;
      this.audio!.onerror = cleanup;
      this.audio!.play().catch(cleanup);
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
  }

  private revokeUrl(): void {
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }
  }
}
