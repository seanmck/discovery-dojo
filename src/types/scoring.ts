import type { EscalationLayerKey } from "./escalation";

export interface DimensionScore {
  score: number; // 1-5
  evidence: string[];
  explanation: string;
}

export interface HighlightedMoment {
  type: "STRONG" | "MISSED" | "COACHING";
  exchange: {
    userMessage: string;
    assistantResponse: string;
  };
  explanation: string;
  alternative?: string;
}

export interface DepthLayer {
  reached: boolean;
  evidence: string;
}

export interface DepthAssessment {
  /** 1-5: depth reached within the time budget, relative to what that budget allows. */
  score: number;
  story: DepthLayer;
  /** Known persona needs plus distinct additional needs elicited in the conversation. */
  hiddenNeeds: Array<DepthLayer & { need: string }>;
  contradiction: DepthLayer;
  /** FEATURE_REQUEST only: whether the PM's closing statement captured the root need. */
  reframe?: DepthLayer;
  explanation: string;
  pointsReached: number;
  pointsTarget: number;
  pointsMax: number;
  /** Null when the interview was untimed. */
  allottedMinutes: number | null;
  secondsUsed: number;
  /** Legacy depth cap; new scorecards use 5 so technique is assessed independently. */
  techniqueCeiling: number;
}

/** ESCALATION technique dimensions. */
export interface EscalationDimensions {
  empathyAndOwnership: DimensionScore;
  composure: DimensionScore;
  commitments: DimensionScore;
  listeningAndBuilding: DimensionScore;
  explainingTheCause: DimensionScore;
}

/** How a causal claim made on the call compares with the RCA. */
export type ClaimVerdict =
  | "MATCHES"
  | "BEYOND"
  | "CONTRADICTS"
  | "DISCLOSES_INTERNAL";

export interface CauseClaim {
  /** What the interviewer said, quoted from the transcript. */
  quote: string;
  verdict: ClaimVerdict;
  /** The RCA section it was checked against, or "Not in the RCA". */
  rcaSection: string;
  explanation: string;
}

export interface EscalationDepthAssessment {
  /** 1-5: layers reached relative to what the time budget allows. */
  score: number;
  layers: Array<DepthLayer & { key: EscalationLayerKey }>;
  explanation: string;
  pointsReached: number;
  pointsTarget: number;
  pointsMax: number;
  allottedMinutes: number | null;
  secondsUsed: number;
  /** Legacy depth cap; new scorecards use 5 so technique is assessed independently. */
  techniqueCeiling: number;
}

export interface EscalationAssessment {
  /** The customer's temperature after each of their replies, opening line first. */
  temperatures: number[];
  claims: CauseClaim[];
  /** Highest score "explaining the cause" may receive, given the claims. */
  explainingCeiling: number;
}

export interface EscalationScorecardData {
  id: string;
  overallScore: number;
  narrativeSummary: string;
  depth: EscalationDepthAssessment;
  dimensions: EscalationDimensions;
  assessment: EscalationAssessment;
  highlightedMoments: HighlightedMoment[];
  personaReveal: {
    persona: import("./session").Persona;
    annotations: string[];
  };
}

export interface ScorecardData {
  id: string;
  overallScore: number;
  narrativeSummary: string;
  /** Absent on scorecards created before depth scoring existed. */
  depth?: DepthAssessment;
  dimensions: {
    storyBasedQuestions: DimensionScore;
    resistingSolutioning: DimensionScore;
    followingEmotionalCues: DimensionScore;
    uncoveringLatentNeeds: DimensionScore;
    questionNeutrality: DimensionScore;
    listeningAndBuilding: DimensionScore;
  };
  highlightedMoments: HighlightedMoment[];
  personaReveal: {
    persona: import("./session").Persona;
    annotations: string[];
  };
}
