/** Who the interviewer is on the call; it sets what their brief lets them offer. */
export type EscalationRole =
  | "PRODUCT_MANAGER"
  | "ENGINEERING_MANAGER"
  | "ACCOUNT_EXECUTIVE";

export const ESCALATION_ROLE_LABELS: Record<EscalationRole, string> = {
  PRODUCT_MANAGER: "Product manager",
  ENGINEERING_MANAGER: "Engineering manager",
  ACCOUNT_EXECUTIVE: "Account executive",
};

/** What the interviewer may say about an RCA finding on the call. */
export type Disclosure = "SHAREABLE" | "UNCONFIRMED" | "INTERNAL";

export interface RcaFinding {
  section: string;
  finding: string;
  disclosure: Disclosure;
}

export interface BriefItem {
  text: string;
  /** Company policy the generator had to invent; the interviewer should check it. */
  assumed: boolean;
}

/**
 * Everything the interviewer sees before and during the call. Generated with
 * the incident and editable until the call starts; scoring checks commitments
 * against canOffer/dont and causal claims against the RCA.
 */
export interface EscalationBrief {
  role: EscalationRole;
  title: string;
  /** Interviewer-facing account of what broke, for whom, and for how long. */
  summary: string;
  /** Times are local to the incident; `when` says which day and zone. */
  timeline: Array<{ time: string; event: string }>;
  when: string;
  /** Why this customer asked for the call: what the interviewer would know going in. */
  customerIntro: string;
  canOffer: BriefItem[];
  dont: BriefItem[];
  rca: RcaFinding[];
}

/** The layers a skilled interviewer draws out, in the order they tend to surface. */
export const ESCALATION_LAYER_KEYS = [
  "businessImpact",
  "trustBreach",
  "contradiction",
  "personalStakes",
  "realAsk",
] as const;
export type EscalationLayerKey = (typeof ESCALATION_LAYER_KEYS)[number];

export const ESCALATION_LAYER_LABELS: Record<EscalationLayerKey, string> = {
  businessImpact: "Business impact",
  trustBreach: "Trust breach",
  contradiction: "A contradiction in their account",
  personalStakes: "Personal stakes",
  realAsk: "The real ask",
};

/** Hidden from the interviewer until the debrief. */
export interface EscalationPersonaDetails {
  /** Only public information and their own telemetry; never the RCA. */
  whatTheyKnow: string;
  /** Their setup, including the configuration behind the contradiction. */
  howTheyRunIt: string;
  /** How technical they are and what they'll probe. */
  technicalDepth: string;
  /** What they demand first, before the real ask emerges. */
  surfaceDemand: string;
  layers: Record<EscalationLayerKey, string>;
  /** What makes them angrier. */
  retriggers: string[];
  /** 1 (calm) to 5 (furious). */
  openingTemperature: number;
  openingLine: string;
}
