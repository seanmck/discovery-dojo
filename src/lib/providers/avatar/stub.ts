import type { AvatarProvider } from "../types";

// Static image placeholder stub — used when no avatar provider is configured
// or as a fallback when the configured provider is unavailable.
export class StubAvatarProvider implements AvatarProvider {
  isSupported(): boolean {
    return false;
  }

  async initialize(): Promise<void> {
    // No-op for stub
  }

  async speak(): Promise<void> {
    // No-op for stub — UI handles animation via TTS
  }

  stop(): void {
    // No-op for stub
  }

  disconnect(): void {
    // No-op for stub
  }
}
