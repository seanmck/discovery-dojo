import type { AvatarProvider, AvatarConfig } from "../types";

type StreamingAvatarInstance = {
  createStartAvatar: (opts: {
    quality: string;
    avatarName: string;
  }) => Promise<unknown>;
  speak: (opts: { text: string; taskType: string }) => Promise<void>;
  interrupt: () => Promise<void>;
  stopAvatar: () => Promise<void>;
  on: (event: string, cb: (ev: unknown) => void) => void;
};

type StreamingAvatarModule = {
  default: new (opts: { token: string }) => StreamingAvatarInstance;
  AvatarQuality: { Medium: string };
  StreamingEvents: {
    STREAM_READY: string;
    AVATAR_START_TALKING: string;
    AVATAR_STOP_TALKING: string;
  };
  TaskType: { REPEAT: string };
};

const DEFAULT_AVATAR_ID = "default";

/**
 * HeyGen Streaming Avatar provider.
 *
 * Degradation strategy (three layers):
 *  1. Factory layer  – if NEXT_PUBLIC_AVATAR_PROVIDER !== "heygen" the factory
 *     never instantiates this class (returns StubAvatarProvider instead).
 *  2. Token layer    – initialize() fetches a session token from /api/heygen/token.
 *     If the server has no HEYGEN_API_KEY the endpoint returns 503 and initialize()
 *     marks the provider as degraded.
 *  3. Runtime layer  – if the SDK dynamic import fails or createStartAvatar()
 *     throws, the provider marks itself degraded. All subsequent speak() calls
 *     become no-ops so the UI can fall back to browser TTS + static avatar.
 */
export class HeyGenAvatarProvider implements AvatarProvider {
  private avatar: StreamingAvatarInstance | null = null;
  private sdk: StreamingAvatarModule | null = null;
  private degraded = false;
  private onSpeakingChange: ((speaking: boolean) => void) | null = null;

  isSupported(): boolean {
    if (this.degraded) return false;
    if (typeof window === "undefined") return false;
    return typeof RTCPeerConnection !== "undefined";
  }

  async initialize(config: AvatarConfig): Promise<void> {
    this.onSpeakingChange = config.onSpeakingChange ?? null;

    // 1. Check browser support
    if (!this.isSupported()) {
      console.warn("[HeyGen] WebRTC not supported — falling back to stub");
      this.degraded = true;
      return;
    }

    // 2. Fetch session token from our server
    let token: string;
    try {
      const res = await fetch("/api/heygen/token", { method: "POST" });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        console.warn(
          `[HeyGen] Token endpoint returned ${res.status}: ${body.error ?? "unknown error"} — falling back to stub`
        );
        this.degraded = true;
        return;
      }
      ({ token } = await res.json());
    } catch (err) {
      console.warn("[HeyGen] Failed to fetch token — falling back to stub", err);
      this.degraded = true;
      return;
    }

    // 3. Dynamic-import the SDK (tree-shakes when not used)
    try {
      this.sdk = (await import(
        "@heygen/streaming-avatar"
      )) as unknown as StreamingAvatarModule;
    } catch {
      console.warn(
        "[HeyGen] @heygen/streaming-avatar not installed — falling back to stub"
      );
      this.degraded = true;
      return;
    }

    // 4. Create streaming avatar session
    try {
      const StreamingAvatar = this.sdk.default;
      const { AvatarQuality, StreamingEvents } = this.sdk;

      this.avatar = new StreamingAvatar({ token });

      this.avatar.on(StreamingEvents.STREAM_READY, (ev: unknown) => {
        const stream = (ev as { detail: MediaStream }).detail;
        config.onStreamReady?.(stream);
      });

      this.avatar.on(StreamingEvents.AVATAR_START_TALKING, () => {
        this.onSpeakingChange?.(true);
      });

      this.avatar.on(StreamingEvents.AVATAR_STOP_TALKING, () => {
        this.onSpeakingChange?.(false);
      });

      await this.avatar.createStartAvatar({
        quality: AvatarQuality.Medium,
        avatarName: config.avatarId ?? DEFAULT_AVATAR_ID,
      });
    } catch (err) {
      console.warn(
        "[HeyGen] Failed to start avatar session — falling back to stub",
        err
      );
      this.avatar = null;
      this.degraded = true;
    }
  }

  async speak(text: string): Promise<void> {
    if (this.degraded || !this.avatar || !this.sdk) return;

    try {
      await this.avatar.speak({
        text,
        taskType: this.sdk.TaskType.REPEAT,
      });
    } catch (err) {
      console.warn("[HeyGen] speak() failed — falling back to stub", err);
      this.degraded = true;
    }
  }

  stop(): void {
    if (this.degraded || !this.avatar) return;
    this.avatar.interrupt().catch(() => {});
  }

  disconnect(): void {
    if (this.avatar) {
      this.avatar.stopAvatar().catch(() => {});
      this.avatar = null;
    }
    this.degraded = false;
    this.sdk = null;
  }
}
