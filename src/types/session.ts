export type Difficulty = "FRIENDLY" | "REALISTIC" | "TOUGH";
export type Mode = "TEXT" | "AUDIO" | "VIDEO";
export type SessionStatus = "SETUP" | "ACTIVE" | "COMPLETED";
export type MessageRole = "USER" | "ASSISTANT";
export type PersonaGender = "male" | "female";

export const DURATION_OPTIONS = [10, 15, 20] as const;
export type DurationMinutes = (typeof DURATION_OPTIONS)[number];
/** Budget assumed for sessions created before durations were chosen at setup. */
export const DEFAULT_DURATION_MINUTES: DurationMinutes = 15;

export interface Persona {
  name: string;
  age: number;
  occupation: string;
  company: string;
  industry: string;
  personality: string[];
  surfaceNeeds: string[];
  hiddenNeeds: string[];
  specificStory: string;
  contradictions: string[];
  backgroundDetails: string;
  communicationStyle: string;
  voiceId: string;
  /** Per-persona TTS delivery direction (disposition + emotion). Optional:
   *  personas created before this field exists won't have it. */
  voiceInstructions?: string;
  /** Set in code from the name-generation hint; absent on older personas. */
  gender?: PersonaGender;
  /** Single-word voice adjectives used to match an ElevenLabs library voice. */
  voiceDescriptors?: string[];
  /** ElevenLabs voice chosen for this persona when TTS_PROVIDER=elevenlabs. */
  elevenLabsVoiceId?: string;
}

export interface SessionMessage {
  id: string;
  role: MessageRole;
  content: string;
  timestamp: string;
}

export interface SessionConfig {
  contextSeed: string;
  difficulty: Difficulty;
  mode: Mode;
  durationMinutes: DurationMinutes;
}

export interface InterviewSessionData {
  id: string;
  contextSeed: string;
  difficulty: Difficulty;
  mode: Mode;
  status: SessionStatus;
  durationMinutes: number | null;
  messages: SessionMessage[];
  startedAt: string | null;
  endedAt: string | null;
  createdAt: string;
}
