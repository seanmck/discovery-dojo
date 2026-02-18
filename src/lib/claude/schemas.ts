import type Anthropic from "@anthropic-ai/sdk";

export const personaSchema: Anthropic.Tool["input_schema"] = {
  type: "object" as const,
  properties: {
    name: { type: "string" },
    age: { type: "number" },
    occupation: { type: "string" },
    company: { type: "string" },
    industry: { type: "string" },
    personality: { type: "array", items: { type: "string" } },
    surfaceNeeds: { type: "array", items: { type: "string" } },
    hiddenNeeds: { type: "array", items: { type: "string" } },
    specificStory: { type: "string" },
    contradictions: { type: "array", items: { type: "string" } },
    backgroundDetails: { type: "string" },
    communicationStyle: { type: "string" },
    voiceId: {
      type: "string",
      enum: ["alloy", "ash", "coral", "echo", "fable", "nova", "onyx", "sage", "shimmer"],
    },
  },
  required: [
    "name",
    "age",
    "occupation",
    "company",
    "industry",
    "personality",
    "surfaceNeeds",
    "hiddenNeeds",
    "specificStory",
    "contradictions",
    "backgroundDetails",
    "communicationStyle",
    "voiceId",
  ],
};

const dimensionScoreSchema = {
  type: "object" as const,
  properties: {
    score: { type: "number" },
    evidence: { type: "array", items: { type: "string" } },
    explanation: { type: "string" },
  },
  required: ["score", "evidence", "explanation"],
};

export const scorecardSchema: Anthropic.Tool["input_schema"] = {
  type: "object" as const,
  properties: {
    overallScore: { type: "number" },
    narrativeSummary: { type: "string" },
    dimensions: {
      type: "object" as const,
      properties: {
        storyBasedQuestions: dimensionScoreSchema,
        resistingSolutioning: dimensionScoreSchema,
        followingEmotionalCues: dimensionScoreSchema,
        uncoveringLatentNeeds: dimensionScoreSchema,
        questionNeutrality: dimensionScoreSchema,
        listeningAndBuilding: dimensionScoreSchema,
      },
      required: [
        "storyBasedQuestions",
        "resistingSolutioning",
        "followingEmotionalCues",
        "uncoveringLatentNeeds",
        "questionNeutrality",
        "listeningAndBuilding",
      ],
    },
    highlightedMoments: {
      type: "array",
      items: {
        type: "object" as const,
        properties: {
          type: { type: "string", enum: ["STRONG", "MISSED", "COACHING"] },
          exchange: {
            type: "object" as const,
            properties: {
              userMessage: { type: "string" },
              assistantResponse: { type: "string" },
            },
            required: ["userMessage", "assistantResponse"],
          },
          explanation: { type: "string" },
          alternative: { type: "string" },
        },
        required: ["type", "exchange", "explanation"],
      },
    },
    personaReveal: {
      type: "object" as const,
      properties: {
        persona: personaSchema,
        annotations: { type: "array", items: { type: "string" } },
      },
      required: ["persona", "annotations"],
    },
  },
  required: [
    "overallScore",
    "narrativeSummary",
    "dimensions",
    "highlightedMoments",
    "personaReveal",
  ],
};
