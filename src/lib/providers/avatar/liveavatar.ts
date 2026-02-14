import type { AvatarProvider, AvatarConfig } from "../types";

type LiveAvatarSDK = typeof import("@heygen/liveavatar-web-sdk");
type Session = InstanceType<LiveAvatarSDK["LiveAvatarSession"]>;

/**
 * LiveAvatar provider — uses the official @heygen/liveavatar-web-sdk.
 *
 * The SDK handles LiveKit room connection, WebSocket (when available),
 * and command routing (LiveKit data channel fallback for LITE mode).
 *
 * Degradation strategy (three layers):
 *  1. Factory layer  – if NEXT_PUBLIC_AVATAR_PROVIDER !== "liveavatar" the factory
 *     never instantiates this class (returns StubAvatarProvider instead).
 *  2. Token layer    – initialize() fetches a session token from /api/liveavatar/token.
 *     If the server has no LIVEAVATAR_API_KEY the endpoint returns 503 and initialize()
 *     marks the provider as degraded.
 *  3. Runtime layer  – if the SDK import fails or session.start() throws, the provider
 *     marks itself degraded. All subsequent speak() calls become no-ops so the UI can
 *     fall back to browser TTS + static avatar.
 */
export class LiveAvatarProvider implements AvatarProvider {
  private session: Session | null = null;
  private degraded = false;
  private onSpeakingChange: ((speaking: boolean) => void) | null = null;

  isSupported(): boolean {
    if (this.degraded) return false;
    if (typeof window === "undefined") return false;
    return typeof RTCPeerConnection !== "undefined";
  }

  async initialize(config: AvatarConfig): Promise<void> {
    this.onSpeakingChange = config.onSpeakingChange ?? null;

    if (!this.isSupported()) {
      console.warn("[LiveAvatar] WebRTC not supported — falling back to stub");
      this.degraded = true;
      return;
    }

    // 1. Fetch session token from our API
    let token: string;
    try {
      const res = await fetch("/api/liveavatar/token", { method: "POST" });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        console.warn(
          `[LiveAvatar] Token endpoint returned ${res.status}: ${body.error ?? "unknown error"} — falling back to stub`
        );
        this.degraded = true;
        return;
      }
      const data = await res.json();
      token = data.token;
      console.log("[LiveAvatar] Got session token");
    } catch (err) {
      console.warn("[LiveAvatar] Failed to fetch token — falling back to stub", err);
      this.degraded = true;
      return;
    }

    // 2. Dynamic-import the SDK
    let sdk: LiveAvatarSDK;
    try {
      sdk = await import("@heygen/liveavatar-web-sdk");
      console.log("[LiveAvatar] SDK loaded");
    } catch {
      console.warn(
        "[LiveAvatar] @heygen/liveavatar-web-sdk not installed — falling back to stub"
      );
      this.degraded = true;
      return;
    }

    // 3. Create and start the session
    try {
      this.session = new sdk.LiveAvatarSession(token);

      // Stream ready — both video + audio tracks subscribed
      this.session.on(sdk.SessionEvent.SESSION_STREAM_READY, () => {
        console.log("[LiveAvatar] Stream ready");
        const stream = this.extractMediaStream();
        if (stream) {
          console.log(
            "[LiveAvatar] MediaStream extracted:",
            stream.getTracks().map((t) => `${t.kind}:${t.readyState}`)
          );
          config.onStreamReady?.(stream);
        } else {
          console.warn("[LiveAvatar] Could not extract MediaStream from session");
        }
      });

      // State changes for debugging
      this.session.on(sdk.SessionEvent.SESSION_STATE_CHANGED, (state: string) => {
        console.log("[LiveAvatar] State changed:", state);
      });

      this.session.on(sdk.SessionEvent.SESSION_DISCONNECTED, (reason: string) => {
        console.warn("[LiveAvatar] Disconnected:", reason);
      });

      // Speaking state events (from LiveKit data channel or WebSocket)
      this.session.on(sdk.AgentEventsEnum.AVATAR_SPEAK_STARTED, () => {
        this.onSpeakingChange?.(true);
      });

      this.session.on(sdk.AgentEventsEnum.AVATAR_SPEAK_ENDED, () => {
        this.onSpeakingChange?.(false);
      });

      console.log("[LiveAvatar] Starting session...");
      await this.session.start();
      console.log("[LiveAvatar] Session started successfully");
    } catch (err) {
      console.warn(
        "[LiveAvatar] Failed to start session — falling back to stub",
        err
      );
      this.session = null;
      this.degraded = true;
    }
  }

  async speak(text: string): Promise<void> {
    if (this.degraded || !this.session) return;

    try {
      this.session.repeat(text);
    } catch (err) {
      console.warn("[LiveAvatar] speak() failed — falling back to stub", err);
      this.degraded = true;
    }
  }

  stop(): void {
    if (this.degraded || !this.session) return;

    try {
      this.session.interrupt();
    } catch {
      // best-effort
    }
  }

  disconnect(): void {
    if (this.session) {
      this.session.stop().catch(() => {});
      this.session = null;
    }
    this.degraded = false;
  }

  /**
   * Extract a combined MediaStream from the SDK's internal tracks.
   *
   * When SESSION_STREAM_READY fires, the SDK has set _remoteVideoTrack
   * and _remoteAudioTrack. We also try the room's remote participants
   * as a fallback.
   */
  private extractMediaStream(): MediaStream | null {
    if (!this.session) return null;

    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const s = this.session as any;
      const stream = new MediaStream();

      // Primary: use the SDK's stored tracks (set before SESSION_STREAM_READY)
      if (s._remoteVideoTrack?.mediaStreamTrack) {
        stream.addTrack(s._remoteVideoTrack.mediaStreamTrack);
      }
      if (s._remoteAudioTrack?.mediaStreamTrack) {
        stream.addTrack(s._remoteAudioTrack.mediaStreamTrack);
      }

      if (stream.getTracks().length > 0) {
        return stream;
      }

      // Fallback: iterate room's remote participants
      const room = s.room;
      if (room?.remoteParticipants) {
        for (const [, participant] of room.remoteParticipants) {
          for (const [, pub] of participant.trackPublications) {
            if (pub.track?.mediaStreamTrack) {
              stream.addTrack(pub.track.mediaStreamTrack);
            }
          }
        }
      }

      return stream.getTracks().length > 0 ? stream : null;
    } catch (err) {
      console.warn("[LiveAvatar] extractMediaStream error:", err);
      return null;
    }
  }
}
