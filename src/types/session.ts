import type { EscalationPersonaDetails } from "./escalation";

/** DISCOVERY: open problem-space interview. ESCALATION: a customer calls after
 *  an incident; the interviewer explains what happened and rebuilds trust. */
export type Scenario = "DISCOVERY" | "ESCALATION";
export type Difficulty = "FRIENDLY" | "REALISTIC" | "TOUGH";
export type Mode = "TEXT" | "AUDIO" | "VIDEO";
export type SessionStatus = "SETUP" | "ACTIVE" | "COMPLETED";
export type MessageRole = "USER" | "ASSISTANT";
export type PersonaGender = "male" | "female";

/** Length of a timed interview. Untimed sessions store null. */
export const TIMED_DURATION_MINUTES = 15;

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
  /** Where they grew up and any other languages/moves that shape how they speak. */
  upbringing?: string;
  /** Accent label (ElevenLabs library vocabulary) consistent with the upbringing. */
  voiceAccent?: string;
  /** ElevenLabs voice chosen for this persona when TTS_PROVIDER=elevenlabs. */
  elevenLabsVoiceId?: string;
  /** Present only on ESCALATION personas. */
  escalation?: EscalationPersonaDetails;
}

export interface SessionMessage {
  id: string;
  role: MessageRole;
  content: string;
  timestamp: string;
}

export interface SessionConfig {
  scenario: Scenario;
  contextSeed: string;
  difficulty: Difficulty;
  mode: Mode;
  /** Null when the interview is untimed. */
  durationMinutes: number | null;
}

export interface InterviewSessionData {
  id: string;
  scenario: Scenario;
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
