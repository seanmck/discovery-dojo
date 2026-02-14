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

export interface AvatarProvider {
  initialize(avatarId: string): Promise<void>;
  speak(audioUrl: string): Promise<void>;
  disconnect(): void;
  isSupported(): boolean;
}
