import type { TextToSpeechProvider } from "../types";

// Browser SpeechSynthesis stub implementation
export class StubTTSProvider implements TextToSpeechProvider {
  private pendingResolve: (() => void) | null = null;

  isSupported(): boolean {
    return typeof window !== "undefined" && "speechSynthesis" in window;
  }

  async speak(text: string): Promise<void> {
    if (!this.isSupported()) return;

    // Cancel any ongoing speech
    this.stop();

    return new Promise((resolve, reject) => {
      this.pendingResolve = resolve;
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.0;
      utterance.pitch = 1.0;
      const complete = () => {
        this.pendingResolve = null;
        resolve();
      };
      utterance.onend = complete;
      utterance.onerror = () => {
        this.pendingResolve = null;
        reject(new Error("Browser speech playback failed"));
      };
      window.speechSynthesis.speak(utterance);
    });
  }

  stop(): void {
    if (this.isSupported()) {
      window.speechSynthesis.cancel();
    }
    this.pendingResolve?.();
    this.pendingResolve = null;
  }
}
