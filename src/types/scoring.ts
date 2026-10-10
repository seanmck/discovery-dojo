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
  /** Highest score any technique dimension may receive at this depth. */
  techniqueCeiling: number;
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
