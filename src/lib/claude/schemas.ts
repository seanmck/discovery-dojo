export const personaSchema = {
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
      // Full OpenAI voice set (13) — the base timbre. Delivery/tone (how warm or
      // matter-of-fact it sounds) is steered via instructions on gpt-4o-mini-tts,
      // so personas can use any voice for variety. marin/cedar are OpenAI's
      // recommended highest-quality voices for this model.
      enum: ["alloy", "ash", "ballad", "coral", "echo", "fable", "nova", "onyx", "sage", "shimmer", "verse", "marin", "cedar"],
    },
    // Per-persona delivery direction for gpt-4o-mini-tts: disposition + emotional
    // coloring. Layered over the global base framing/pacing in TTS_INSTRUCTIONS.
    voiceInstructions: {
      type: "string",
    },
    // Matched against ElevenLabs library voices' descriptive labels.
    voiceDescriptors: { type: "array", items: { type: "string" } },
    upbringing: { type: "string" },
    voiceAccent: {
      type: "string",
      enum: ["american", "british", "australian", "irish", "indian", "african", "south african", "jamaican", "canadian", "italian", "french", "german", "spanish", "russian", "swedish"],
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
    "voiceInstructions",
    "voiceDescriptors",
    "upbringing",
    "voiceAccent",
  ],
} as const;

const dimensionScoreSchema = {
  type: "object" as const,
  properties: {
    score: { type: "number" },
    evidence: { type: "array", items: { type: "string" } },
    explanation: { type: "string" },
  },
  required: ["score", "evidence", "explanation"],
} as const;

const depthLayerSchema = {
  type: "object" as const,
  properties: {
    reached: { type: "boolean" },
    evidence: { type: "string" },
  },
  required: ["reached", "evidence"],
} as const;

const depthSchema = {
  type: "object" as const,
  properties: {
    story: depthLayerSchema,
    hiddenNeeds: {
      type: "array",
      items: {
        type: "object" as const,
        properties: {
          need: { type: "string" },
          reached: { type: "boolean" },
          evidence: { type: "string" },
        },
        required: ["need", "reached", "evidence"],
      },
    },
    contradiction: depthLayerSchema,
    explanation: { type: "string" },
  },
  required: ["story", "hiddenNeeds", "contradiction", "explanation"],
} as const;

export const scorecardSchema = {
  type: "object" as const,
  properties: {
    overallScore: { type: "number" },
    narrativeSummary: { type: "string" },
    depth: depthSchema,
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
    // The persona itself is attached server-side; echoing it blows the
    // structured-output grammar size limit.
    personaAnnotations: { type: "array", items: { type: "string" } },
  },
  required: [
    "overallScore",
    "narrativeSummary",
    "depth",
    "dimensions",
    "highlightedMoments",
    "personaAnnotations",
  ],
} as const;
