export type Difficulty = "FRIENDLY" | "REALISTIC" | "TOUGH";
export type Mode = "TEXT" | "AUDIO" | "VIDEO";
export type SessionStatus = "SETUP" | "ACTIVE" | "COMPLETED";
export type MessageRole = "USER" | "ASSISTANT";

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
}

export interface InterviewSessionData {
  id: string;
  contextSeed: string;
  difficulty: Difficulty;
  mode: Mode;
  status: SessionStatus;
  messages: SessionMessage[];
  startedAt: string | null;
  endedAt: string | null;
  createdAt: string;
}
