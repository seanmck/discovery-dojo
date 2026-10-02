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
  /** Set on fatal errors (not-allowed) to prevent restart loops. */
  private hasFatalError = false;
  /** Consecutive network errors — retry silently until threshold. */
  private networkRetryCount = 0;
  private retryTimeoutId: ReturnType<typeof setTimeout> | null = null;

  private static readonly MAX_NETWORK_RETRIES = 3;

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
    this.networkRetryCount = 0;
    this.clearRetryTimeout();
    this.createAndStart();
  }

  stopListening(): void {
    this.shouldBeListening = false;
    this.isPaused = false;
    this.clearRetryTimeout();
    if (this.recognition) {
      this.recognition.abort();
      this.recognition = null;
    }
  }

  pauseListening(): void {
    if (!this.shouldBeListening || this.isPaused) return;
    this.isPaused = true;
    this.clearRetryTimeout();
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

  private clearRetryTimeout(): void {
    if (this.retryTimeoutId) {
      clearTimeout(this.retryTimeoutId);
      this.retryTimeoutId = null;
    }
  }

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
    rec.lang = navigator.language || "en-US";

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onresult = (event: any) => {
      this.networkRetryCount = 0;
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          this.callbacks?.onSpeechStart?.();
          this.callbacks?.onFinalResult(result[0].transcript);
        } else {
          interim += result[0].transcript;
        }
      }
      if (interim) {
        this.callbacks?.onSpeechStart?.();
        this.callbacks?.onInterimResult?.(interim);
      }
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onerror = (event: any) => {
      // In continuous mode, "no-speech" and "aborted" fire frequently and are
      // expected (silence periods, pause/resume cycles). Don't propagate them.
      if (event.error === "no-speech" || event.error === "aborted") return;

      // Network errors are often transient — retry silently before giving up.
      if (event.error === "network") {
        this.networkRetryCount++;
        if (this.networkRetryCount > StubSTTProvider.MAX_NETWORK_RETRIES) {
          this.hasFatalError = true;
          this.shouldBeListening = false;
          this.callbacks?.onError?.(
            "Speech recognition unavailable — check your network connection",
          );
        }
        // Transient: onend will restart with backoff delay
        return;
      }

      // Permission errors are always fatal.
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        this.hasFatalError = true;
        this.shouldBeListening = false;
      }

      const msg =
        event.error === "not-allowed"
          ? "Microphone access denied — check browser permissions"
          : `Speech recognition error: ${event.error}`;
      console.error("Speech recognition error:", event.error);
      this.callbacks?.onError?.(msg);
    };

    rec.onend = () => {
      this.recognition = null;
      // Chrome auto-stops continuous recognition after ~60s of silence.
      // If the user still wants the mic open and we're not paused, restart.
      // Don't restart after fatal errors (permission) to avoid loops.
      if (this.shouldBeListening && !this.isPaused && !this.hasFatalError) {
        if (this.networkRetryCount > 0) {
          // Backoff: 1s, 2s, 4s
          const delay = Math.min(1000 * 2 ** (this.networkRetryCount - 1), 4000);
          this.retryTimeoutId = setTimeout(() => {
            this.retryTimeoutId = null;
            if (this.shouldBeListening && !this.isPaused && !this.hasFatalError) {
              this.createAndStart();
            }
          }, delay);
        } else {
          this.callbacks?.onUnexpectedEnd?.();
          this.createAndStart();
        }
      }
    };

    this.recognition = rec;
    rec.start();
  }
}
