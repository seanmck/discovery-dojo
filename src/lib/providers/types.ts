export interface SpeechToTextProvider {
  startListening(onResult: (text: string) => void): Promise<void>;
  stopListening(): void;
  isSupported(): boolean;
}

export interface TextToSpeechProvider {
  speak(text: string, voice?: string): Promise<void>;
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
