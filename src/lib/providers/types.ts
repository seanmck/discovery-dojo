export interface STTCallbacks {
  onFinalResult: (text: string) => void;
  onInterimResult?: (text: string) => void;
  onSpeechStart?: () => void;
  onUtteranceEnd?: () => void;
  onError?: (error: string) => void;
  onUnexpectedEnd?: () => void;
}

export interface SpeechToTextProvider {
  startListening(callbacks: STTCallbacks): Promise<void>;
  stopListening(): void;
  pauseListening(): void;
  resumeListening(): void;
  isSupported(): boolean;
}

/** Opaque handle to audio that has been synthesized but not yet played. */
export interface PreparedSpeech {
  url: string | null;
}

export interface TextToSpeechProvider {
  /** `previousText` is what was already said in this reply, for continuity. */
  speak(
    text: string,
    voice?: string,
    instructions?: string,
    previousText?: string,
  ): Promise<void>;
  /**
   * Synthesize audio ahead of time without playing it, so the caller can
   * prefetch the next sentence while the current one is still playing and
   * avoid gaps between sentences. Optional — providers that synthesize on
   * playback (e.g. the browser stub) omit it and callers fall back to speak().
   */
  prepare?(
    text: string,
    voice?: string,
    instructions?: string,
    previousText?: string,
  ): Promise<PreparedSpeech>;
  playPrepared?(prepared: PreparedSpeech): Promise<void>;
  stop(): void;
  isSupported(): boolean;
}

export interface AvatarConfig {
  avatarId?: string;
  onStreamReady?: (stream: MediaStream) => void;
  onSpeakingChange?: (speaking: boolean) => void;
}

export interface AvatarProvider {
  initialize(config: AvatarConfig): Promise<void>;
  speak(text: string): Promise<void>;
  stop(): void;
  disconnect(): void;
  isSupported(): boolean;
}
