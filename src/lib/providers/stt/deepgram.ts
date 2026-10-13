import type { SpeechToTextProvider, STTCallbacks } from "../types";
import { StubSTTProvider } from "./stub";

const KEEP_ALIVE_INTERVAL_MS = 5000;
const DEEPGRAM_WS_URL = "https://api.deepgram.com/v1/listen".replace(
  /^http/,
  "ws",
);

interface DeepgramAlternative {
  transcript: string;
  confidence: number;
}

interface DeepgramChannel {
  alternatives: DeepgramAlternative[];
}

interface DeepgramMessage {
  type?: string;
  channel?: DeepgramChannel;
  is_final?: boolean;
  speech_final?: boolean;
}

/**
 * Real-time Speech-to-Text provider backed by Deepgram's streaming WebSocket API.
 * Uses MediaRecorder with Opus encoding, streaming chunks directly to Deepgram.
 * Employs neural endpointing and VAD events for ultra-low latency turn-taking.
 * Falls back to StubSTTProvider (Web Speech API) if token retrieval or connection fails.
 */
export class DeepgramSTTProvider implements SpeechToTextProvider {
  private socket: WebSocket | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private mediaStream: MediaStream | null = null;
  private keepAliveTimer: ReturnType<typeof setInterval> | null = null;
  private fallbackProvider: StubSTTProvider | null = null;
  private callbacks: STTCallbacks | null = null;

  private isListening = false;
  private isPaused = false;

  isSupported(): boolean {
    if (typeof window === "undefined") return false;
    const hasMedia =
      Boolean(navigator.mediaDevices?.getUserMedia) &&
      typeof MediaRecorder !== "undefined";
    const hasWs = typeof WebSocket !== "undefined";
    return hasMedia && hasWs;
  }

  async startListening(callbacks: STTCallbacks): Promise<void> {
    this.callbacks = callbacks;
    this.isListening = true;
    this.isPaused = false;

    if (!this.isSupported()) {
      return this.useFallback("Browser does not support streaming microphone input");
    }

    try {
      // 1. Fetch short-lived token from backend
      const tokenRes = await fetch("/api/deepgram/token", { method: "POST" });
      if (!tokenRes.ok) {
        return this.useFallback("Deepgram token unavailable, falling back to browser speech recognition");
      }
      const tokenData = await tokenRes.json();
      const token: string | undefined = tokenData.token;
      if (!token) {
        return this.useFallback("No Deepgram token returned");
      }

      // 2. Obtain user media stream
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      this.mediaStream = stream;

      // 3. Connect WebSocket to Deepgram
      const params = new URLSearchParams({
        model: "nova-3",
        smart_format: "true",
        interim_results: "true",
        endpointing: "300",
        utterance_end_ms: "1000",
        vad_events: "true",
      });

      const ws = new WebSocket(`${DEEPGRAM_WS_URL}?${params.toString()}`, [
        "token",
        token,
      ]);
      this.socket = ws;

      ws.onopen = () => {
        if (!this.isListening) {
          this.cleanup();
          return;
        }

        // Start KeepAlive heartbeat
        this.keepAliveTimer = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: "KeepAlive" }));
          }
        }, KEEP_ALIVE_INTERVAL_MS);

        // Start audio recorder streaming
        this.startMediaRecorder(stream, ws);
      };

      ws.onmessage = (event) => {
        if (!this.isListening) return;
        try {
          const data: DeepgramMessage = JSON.parse(event.data as string);

          if (data.type === "SpeechStarted") {
            this.callbacks?.onSpeechStart?.();
            return;
          }

          if (data.type === "UtteranceEnd") {
            this.callbacks?.onUtteranceEnd?.();
            return;
          }

          const alt = data.channel?.alternatives?.[0];
          const transcript = alt?.transcript?.trim();

          if (transcript) {
            this.callbacks?.onSpeechStart?.();
            if (data.is_final) {
              this.callbacks?.onFinalResult(transcript);
              if (data.speech_final) {
                this.callbacks?.onUtteranceEnd?.();
              }
            } else {
              this.callbacks?.onInterimResult?.(transcript);
            }
          }
        } catch (err) {
          console.error("[Deepgram] Error parsing WebSocket message:", err);
        }
      };

      ws.onerror = (err) => {
        console.error("[Deepgram] WebSocket error:", err);
      };

      ws.onclose = () => {
        if (this.keepAliveTimer) {
          clearInterval(this.keepAliveTimer);
          this.keepAliveTimer = null;
        }
        if (this.isListening && !this.isPaused) {
          this.callbacks?.onUnexpectedEnd?.();
        }
      };
    } catch (err) {
      console.warn("[Deepgram] Connection initialization failed, falling back:", err);
      return this.useFallback("Failed to initialize Deepgram connection");
    }
  }

  stopListening(): void {
    this.isListening = false;
    this.isPaused = false;
    this.cleanup();
    if (this.fallbackProvider) {
      this.fallbackProvider.stopListening();
      this.fallbackProvider = null;
    }
  }

  pauseListening(): void {
    if (!this.isListening || this.isPaused) return;
    this.isPaused = true;
    if (this.fallbackProvider) {
      this.fallbackProvider.pauseListening();
    }
  }

  resumeListening(): void {
    if (!this.isListening || !this.isPaused) return;
    this.isPaused = false;
    if (this.fallbackProvider) {
      this.fallbackProvider.resumeListening();
    }
  }

  private startMediaRecorder(stream: MediaStream, ws: WebSocket): void {
    const mimeType = this.getPreferredMimeType();
    const recorder = mimeType
      ? new MediaRecorder(stream, { mimeType })
      : new MediaRecorder(stream);
    this.mediaRecorder = recorder;

    recorder.ondataavailable = async (event) => {
      if (
        this.isListening &&
        !this.isPaused &&
        event.data.size > 0 &&
        ws.readyState === WebSocket.OPEN
      ) {
        try {
          const buffer = await event.data.arrayBuffer();
          ws.send(buffer);
        } catch (err) {
          console.error("[Deepgram] Failed to send audio buffer:", err);
        }
      }
    };

    // 100ms timeslices for low-latency streaming
    recorder.start(100);
  }

  private getPreferredMimeType(): string | undefined {
    const candidates = [
      "audio/webm;codecs=opus",
      "audio/webm",
      "audio/ogg;codecs=opus",
      "audio/mp4",
    ];
    for (const type of candidates) {
      if (MediaRecorder.isTypeSupported(type)) {
        return type;
      }
    }
    return undefined;
  }

  private cleanup(): void {
    if (this.keepAliveTimer) {
      clearInterval(this.keepAliveTimer);
      this.keepAliveTimer = null;
    }

    if (this.mediaRecorder && this.mediaRecorder.state !== "inactive") {
      try {
        this.mediaRecorder.stop();
      } catch {
        // ignore
      }
      this.mediaRecorder = null;
    }

    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((track) => track.stop());
      this.mediaStream = null;
    }

    if (this.socket) {
      if (this.socket.readyState === WebSocket.OPEN) {
        try {
          this.socket.send(JSON.stringify({ type: "CloseStream" }));
          this.socket.close();
        } catch {
          // ignore
        }
      }
      this.socket = null;
    }
  }

  private useFallback(reason: string): void {
    console.info(`[DeepgramSTTProvider] ${reason}. Using browser STT stub.`);
    this.cleanup();
    this.fallbackProvider = new StubSTTProvider();
    if (this.callbacks) {
      void this.fallbackProvider.startListening(this.callbacks);
    }
  }
}
