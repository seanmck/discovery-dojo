import type { FeatureRequestScenario, Persona } from "@/types/session";
import { GAP_ARCHETYPES, STAKES_LEVELS } from "./persona-prompt";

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

// Structured output is generated in property order. The feature-request
// persona runs: who they are → root need → causal chain → request → why it
// falls short → needs and story → clue ladder drawn from the story → opening
// line. Request after need keeps the need from being invented to fit the
// request; ladder and opening line after the story keep the model from
// stubbing them out (it wrote "x" placeholders when they came first).
const featureRequestCoreSchema = {
  type: "object" as const,
  properties: {
    gapArchetype: { type: "string", enum: GAP_ARCHETYPES.map((a) => a.id) },
    stakes: { type: "string", enum: STAKES_LEVELS.map((s) => s.id) },
    reflexiveNeeds: { type: "array", items: { type: "string" } },
    rootNeed: {
      type: "object" as const,
      properties: {
        summary: { type: "string" },
        whoIsAffected: { type: "string" },
        desiredOutcome: { type: "string" },
        whyNow: { type: "string" },
      },
      required: ["summary", "whoIsAffected", "desiredOutcome", "whyNow"],
    },
    causalChain: { type: "array", items: { type: "string" } },
    requestedFeature: { type: "string" },
    customerRationale: { type: "string" },
    whyRequestFallsShort: { type: "string" },
    nearTermReason: { type: "string" },
    betterDirections: { type: "array", items: { type: "string" } },
  },
  required: [
    "gapArchetype",
    "stakes",
    "reflexiveNeeds",
    "rootNeed",
    "causalChain",
    "requestedFeature",
    "customerRationale",
    "whyRequestFallsShort",
    "nearTermReason",
    "betterDirections",
  ],
} as const;

const p = personaSchema.properties;

export const featureRequestPersonaSchema = {
  type: "object" as const,
  properties: {
    name: p.name,
    age: p.age,
    occupation: p.occupation,
    company: p.company,
    industry: p.industry,
    personality: p.personality,
    backgroundDetails: p.backgroundDetails,
    featureRequest: featureRequestCoreSchema,
    hiddenNeeds: p.hiddenNeeds,
    surfaceNeeds: p.surfaceNeeds,
    specificStory: p.specificStory,
    contradictions: p.contradictions,
    revealLadder: {
      type: "array",
      items: {
        type: "object" as const,
        properties: {
          unlockedBy: { type: "string" },
          clue: { type: "string" },
        },
        required: ["unlockedBy", "clue"],
      },
    },
    communicationStyle: p.communicationStyle,
    openingLine: { type: "string" },
    voiceId: p.voiceId,
    voiceInstructions: p.voiceInstructions,
    voiceDescriptors: p.voiceDescriptors,
    upbringing: p.upbringing,
    voiceAccent: p.voiceAccent,
  },
  required: [
    ...personaSchema.required,
    "featureRequest",
    "revealLadder",
    "openingLine",
  ],
} as const;

/** What featureRequestPersonaSchema generates, before it's folded into a Persona. */
export type GeneratedFeatureRequestPersona = Omit<Persona, "featureRequest"> & {
  featureRequest: Omit<FeatureRequestScenario, "revealLadder" | "openingLine">;
  revealLadder: FeatureRequestScenario["revealLadder"];
  openingLine: string;
};

/** Folds the separately generated ladder and opening line into featureRequest. */
export function toFeatureRequestPersona({
  revealLadder,
  openingLine,
  featureRequest,
  ...persona
}: GeneratedFeatureRequestPersona): Persona {
  return { ...persona, featureRequest: { ...featureRequest, revealLadder, openingLine } };
}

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

/** The scorecard schema with a required reframe depth layer (FEATURE_REQUEST). */
export const featureRequestScorecardSchema = {
  ...scorecardSchema,
  properties: {
    ...scorecardSchema.properties,
    depth: {
      ...depthSchema,
      properties: { ...depthSchema.properties, reframe: depthLayerSchema },
      required: [...depthSchema.required, "reframe"],
    },
  },
} as const;

const briefItemSchema = {
  type: "object" as const,
  properties: {
    text: { type: "string" },
    assumed: { type: "boolean" },
  },
  required: ["text", "assumed"],
} as const;

/** ESCALATION step 1: the incident, the interviewer's brief and the RCA. */
export const incidentSchema = {
  type: "object" as const,
  properties: {
    title: { type: "string" },
    summary: { type: "string" },
    when: { type: "string" },
    timeline: {
      type: "array",
      items: {
        type: "object" as const,
        properties: {
          time: { type: "string" },
          event: { type: "string" },
        },
        required: ["time", "event"],
      },
    },
    customerIntro: { type: "string" },
    canOffer: { type: "array", items: briefItemSchema },
    dont: { type: "array", items: briefItemSchema },
    rca: {
      type: "array",
      items: {
        type: "object" as const,
        properties: {
          section: { type: "string" },
          finding: { type: "string" },
          disclosure: {
            type: "string",
            enum: ["SHAREABLE", "UNCONFIRMED", "INTERNAL"],
          },
        },
        required: ["section", "finding", "disclosure"],
      },
    },
  },
  required: [
    "title",
    "summary",
    "when",
    "timeline",
    "customerIntro",
    "canOffer",
    "dont",
    "rca",
  ],
} as const;

// The escalation persona's surfaceNeeds, hiddenNeeds and contradictions are
// filled in code from its layers, so the model isn't asked for them twice.
/* eslint-disable @typescript-eslint/no-unused-vars */
const {
  surfaceNeeds: _surfaceNeeds,
  hiddenNeeds: _hiddenNeeds,
  contradictions: _contradictions,
  ...sharedPersonaProperties
} = personaSchema.properties;
/* eslint-enable @typescript-eslint/no-unused-vars */

/** ESCALATION step 2: the customer, generated from the incident. */
export const escalationPersonaSchema = {
  type: "object" as const,
  properties: {
    ...sharedPersonaProperties,
    escalation: {
      type: "object" as const,
      properties: {
        whatTheyKnow: { type: "string" },
        howTheyRunIt: { type: "string" },
        technicalDepth: { type: "string" },
        surfaceDemand: { type: "string" },
        layers: {
          type: "object" as const,
          properties: {
            businessImpact: { type: "string" },
            trustBreach: { type: "string" },
            contradiction: { type: "string" },
            personalStakes: { type: "string" },
            realAsk: { type: "string" },
          },
          required: [
            "businessImpact",
            "trustBreach",
            "contradiction",
            "personalStakes",
            "realAsk",
          ],
        },
        retriggers: { type: "array", items: { type: "string" } },
        openingTemperature: { type: "number" },
        openingLine: { type: "string" },
      },
      required: [
        "whatTheyKnow",
        "howTheyRunIt",
        "technicalDepth",
        "surfaceDemand",
        "layers",
        "retriggers",
        "openingTemperature",
        "openingLine",
      ],
    },
  },
  required: [
    ...personaSchema.required.filter(
      (key) =>
        key !== "surfaceNeeds" &&
        key !== "hiddenNeeds" &&
        key !== "contradictions",
    ),
    "escalation",
  ],
} as const;

export const escalationScorecardSchema = {
  type: "object" as const,
  properties: {
    narrativeSummary: { type: "string" },
    depth: {
      type: "object" as const,
      properties: {
        layers: {
          type: "object" as const,
          properties: {
            businessImpact: depthLayerSchema,
            trustBreach: depthLayerSchema,
            contradiction: depthLayerSchema,
            personalStakes: depthLayerSchema,
            realAsk: depthLayerSchema,
          },
          required: [
            "businessImpact",
            "trustBreach",
            "contradiction",
            "personalStakes",
            "realAsk",
          ],
        },
        explanation: { type: "string" },
      },
      required: ["layers", "explanation"],
    },
    dimensions: {
      type: "object" as const,
      properties: {
        empathyAndOwnership: dimensionScoreSchema,
        composure: dimensionScoreSchema,
        commitments: dimensionScoreSchema,
        listeningAndBuilding: dimensionScoreSchema,
        explainingTheCause: dimensionScoreSchema,
      },
      required: [
        "empathyAndOwnership",
        "composure",
        "commitments",
        "listeningAndBuilding",
        "explainingTheCause",
      ],
    },
    claims: {
      type: "array",
      items: {
        type: "object" as const,
        properties: {
          quote: { type: "string" },
          verdict: {
            type: "string",
            enum: ["MATCHES", "BEYOND", "CONTRADICTS", "DISCLOSES_INTERNAL"],
          },
          rcaSection: { type: "string" },
          explanation: { type: "string" },
        },
        required: ["quote", "verdict", "rcaSection", "explanation"],
      },
    },
    highlightedMoments: scorecardSchema.properties.highlightedMoments,
    personaAnnotations: scorecardSchema.properties.personaAnnotations,
  },
  required: [
    "narrativeSummary",
    "depth",
    "dimensions",
    "claims",
    "highlightedMoments",
    "personaAnnotations",
  ],
} as const;
