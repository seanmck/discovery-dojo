import type { AvatarProvider } from "../types";

// Static image placeholder stub
export class StubAvatarProvider implements AvatarProvider {
  isSupported(): boolean {
    return true;
  }

  async initialize(_avatarId: string): Promise<void> {
    // No-op for stub
  }

  async speak(_audioUrl: string): Promise<void> {
    // No-op for stub — UI handles animation
  }

  disconnect(): void {
    // No-op for stub
  }
}
