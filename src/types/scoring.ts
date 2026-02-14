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

export interface ScorecardData {
  id: string;
  overallScore: number;
  narrativeSummary: string;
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
