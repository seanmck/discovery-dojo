import type { SpeechToTextProvider, STTCallbacks } from "../types";

// Browser Web Speech API provider — continuous listening mode.
// Keeps the microphone open and dispatches individual finalized segments
// via onFinalResult plus interim partials via onInterimResult.
export class StubSTTProvider implements SpeechToTextProvider {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private recognition: any = null;
  private callbacks: STTCallbacks | null = null;

  /** User wants the mic open (unmuted). */
  private shouldBeListening = false;
  /** Temporarily suppressed for echo avoidance during TTS. */
  private isPaused = false;
  /** Set on fatal errors (network, not-allowed) to prevent restart loops. */
  private hasFatalError = false;

  isSupported(): boolean {
    if (typeof window === "undefined") return false;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return "SpeechRecognition" in window || "webkitSpeechRecognition" in (window as any);
  }

  async startListening(callbacks: STTCallbacks): Promise<void> {
    if (!this.isSupported()) {
      throw new Error("Speech recognition is not supported in this browser");
    }

    this.callbacks = callbacks;
    this.shouldBeListening = true;
    this.isPaused = false;
    this.hasFatalError = false;
    this.createAndStart();
  }

  stopListening(): void {
    this.shouldBeListening = false;
    this.isPaused = false;
    if (this.recognition) {
      this.recognition.abort();
      this.recognition = null;
    }
  }

  pauseListening(): void {
    if (!this.shouldBeListening || this.isPaused) return;
    this.isPaused = true;
    // abort() avoids firing a final result from buffered audio
    if (this.recognition) {
      this.recognition.abort();
      this.recognition = null;
    }
  }

  resumeListening(): void {
    if (!this.shouldBeListening || !this.isPaused) return;
    this.isPaused = false;
    this.createAndStart();
  }

  // ---- internals ----

  private createAndStart(): void {
    if (this.recognition) {
      this.recognition.abort();
      this.recognition = null;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const w = window as any;
    const SpeechRecognitionCtor = w.SpeechRecognition || w.webkitSpeechRecognition;
    const rec = new SpeechRecognitionCtor();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = "en-US";

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onresult = (event: any) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          this.callbacks?.onFinalResult(result[0].transcript);
        } else {
          interim += result[0].transcript;
        }
      }
      if (interim) {
        this.callbacks?.onInterimResult?.(interim);
      }
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onerror = (event: any) => {
      // In continuous mode, "no-speech" and "aborted" fire frequently and are
      // expected (silence periods, pause/resume cycles). Don't propagate them.
      if (event.error === "no-speech" || event.error === "aborted") return;

      // Fatal errors that won't resolve by restarting — prevent restart loop.
      if (event.error === "network" || event.error === "not-allowed" || event.error === "service-not-allowed") {
        this.hasFatalError = true;
        this.shouldBeListening = false;
      }

      const msg =
        event.error === "not-allowed"
          ? "Microphone access denied — check browser permissions"
          : event.error === "network"
            ? "Speech recognition unavailable — check your network connection"
            : `Speech recognition error: ${event.error}`;
      console.error("Speech recognition error:", event.error);
      this.callbacks?.onError?.(msg);
    };

    rec.onend = () => {
      this.recognition = null;
      // Chrome auto-stops continuous recognition after ~60s of silence.
      // If the user still wants the mic open and we're not paused, restart.
      // Don't restart after fatal errors (network, permission) to avoid loops.
      if (this.shouldBeListening && !this.isPaused && !this.hasFatalError) {
        this.callbacks?.onUnexpectedEnd?.();
        this.createAndStart();
      }
    };

    this.recognition = rec;
    rec.start();
  }
}
