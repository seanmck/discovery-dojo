export interface STTCallbacks {
  onFinalResult: (text: string) => void;
  onInterimResult?: (text: string) => void;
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

export interface TextToSpeechProvider {
  speak(text: string, voice?: string): Promise<void>;
  /** Play audio from a base64-encoded string (e.g. server-prefetched TTS). */
  speakFromBase64?(base64: string): Promise<void>;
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
