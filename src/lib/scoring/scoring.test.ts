import assert from "node:assert/strict";
import { test } from "node:test";
import {
  applyDepthToScores,
  expectedDepthTarget,
  scoreDepth,
  type RawDepthJudgement,
} from "./depth";
import {
  applyEscalationScores,
  scoreEscalationDepth,
  type RawEscalationDepthJudgement,
} from "./escalation";
import type {
  CauseClaim,
  EscalationDimensions,
  ScorecardData,
} from "@/types/scoring";
import type { Mode, Persona } from "@/types/session";
import { buildScoringPrompt } from "@/lib/claude/scoring-prompt";

const notReached = { reached: false, evidence: "Not explored yet." };
const judgement: RawDepthJudgement = {
  story: notReached,
  hiddenNeeds: [
    { ...notReached, need: "Reduce the on-call burden" },
    { ...notReached, need: "Make spending predictable" },
    { ...notReached, need: "Rebuild confidence in the platform" },
  ],
  contradiction: notReached,
  explanation: "The conversation stayed with current workflows.",
};
const demonstrated = {
  score: 4,
  evidence: ["Tell me more about the workflow you just mentioned."],
  explanation: "Followed up on a specific detail from the customer's answer.",
};
const dimensions: ScorecardData["dimensions"] = {
  storyBasedQuestions: { ...demonstrated, score: 2 },
  resistingSolutioning: demonstrated,
  followingEmotionalCues: { ...demonstrated, score: 2 },
  uncoveringLatentNeeds: { ...demonstrated, score: 1 },
  questionNeutrality: demonstrated,
  listeningAndBuilding: demonstrated,
};
const escalationJudgement: RawEscalationDepthJudgement = {
  layers: {
    businessImpact: notReached,
    trustBreach: notReached,
    contradiction: notReached,
    personalStakes: notReached,
    realAsk: notReached,
  },
  explanation: "The call did not explore the hidden layers.",
};
const escalationDimensions: EscalationDimensions = {
  empathyAndOwnership: demonstrated,
  composure: demonstrated,
  commitments: demonstrated,
  listeningAndBuilding: demonstrated,
  explainingTheCause: demonstrated,
};

test("shallow discovery preserves demonstrated technique without rewarding missing depth", () => {
  const depth = scoreDepth(judgement, 3, null, "AUDIO", 120);
  const input = { overallScore: 5, dimensions };
  const result = applyDepthToScores(input, depth);

  assert.equal(depth.score, 1);
  assert.equal(depth.techniqueCeiling, 5);
  assert.deepEqual(result.dimensions, dimensions);
  assert.equal(result.overallScore, 1.9);
  assert.equal(input.overallScore, 5);
  assert.notEqual(result.dimensions, dimensions);
});

test("no demonstrated skills or depth still earns the minimum score", () => {
  const minimumDimensions = Object.fromEntries(
    Object.entries(dimensions).map(([key, value]) => [
      key,
      { ...value, score: 1 },
    ]),
  ) as ScorecardData["dimensions"];
  const depth = scoreDepth(judgement, 3, 15, "TEXT", 30);
  const result = applyDepthToScores(
    { overallScore: 5, dimensions: minimumDimensions },
    depth,
  );

  assert.equal(result.overallScore, 1);
});

test("a concrete story improves depth while leaving technique independently assessed", () => {
  const depth = scoreDepth(
    {
      ...judgement,
      story: {
        reached: true,
        evidence: "The customer described their initial setup and the delays they encountered.",
      },
    },
    3,
    null,
    "AUDIO",
    180,
  );
  const result = applyDepthToScores({ overallScore: 1, dimensions }, depth);

  assert.equal(depth.pointsReached, 1);
  assert.equal(depth.score, 2);
  assert.equal(result.dimensions.questionNeutrality.score, 4);
  assert.equal(result.overallScore, 2.4);
});

test("feature-request reframes and timed-text depth targets retain their credit", () => {
  const withReframe = {
    ...judgement,
    reframe: { reached: true, evidence: "Captured the customer's root need." },
  };
  const untimed = scoreDepth(withReframe, 3, null, "TEXT", 180);
  const timed = scoreDepth(withReframe, 3, 15, "TEXT", 180);

  assert.equal(untimed.pointsMax, 6);
  assert.equal(untimed.pointsReached, 1);
  assert.equal(untimed.pointsTarget, 5);
  assert.equal(timed.pointsTarget, 2);
  assert.equal(timed.score, 3);
});

test("15-minute sessions target two findings regardless of mode or persona complexity", () => {
  for (const mode of ["TEXT", "AUDIO", "VIDEO"] satisfies Mode[]) {
    for (const hiddenNeedCount of [2, 4, 8]) {
      const depth = scoreDepth(judgement, hiddenNeedCount, 15, mode, 900);
      assert.equal(depth.pointsTarget, 2);
      assert.equal(depth.score, 1);
    }
    assert.equal(
      scoreEscalationDepth(escalationJudgement, 15, mode, 900).pointsTarget,
      2,
    );
  }
});

test("one story is solid progress and a story plus a need meets the 15-minute depth goal", () => {
  const story = {
    ...judgement,
    story: { reached: true, evidence: "Elicited a concrete past episode." },
  };
  const storyAndNeed = {
    ...story,
    hiddenNeeds: [
      {
        need: judgement.hiddenNeeds[0].need,
        reached: true,
        evidence: "Followed up to understand the customer's underlying need.",
      },
      ...judgement.hiddenNeeds.slice(1),
    ],
  };
  const solidDimensions = Object.fromEntries(
    Object.entries(dimensions).map(([key, value]) => [
      key,
      { ...value, score: 3 },
    ]),
  ) as ScorecardData["dimensions"];

  for (const [assessment, expectedDepth, expectedOverall] of [
    [story, 3, 3],
    [storyAndNeed, 5, 4],
  ] as const) {
    const depth = scoreDepth(assessment, 3, 15, "TEXT", 900);
    const result = applyDepthToScores(
      { overallScore: 0, dimensions: solidDimensions },
      depth,
    );
    assert.equal(depth.score, expectedDepth);
    assert.equal(result.overallScore, expectedOverall);
  }
});

test("an earned practical need outside the private profile contributes to depth", () => {
  const depth = scoreDepth(
    {
      ...judgement,
      story: {
        reached: true,
        evidence: "Walked through a routine setup, not the profile's main incident.",
      },
      hiddenNeeds: [
        ...judgement.hiddenNeeds,
        {
          need: "Predictable approval lead times to book a partner's maintenance window",
          reached: true,
          evidence: "A follow-up established that missed approvals force another week's wait.",
        },
      ],
    },
    3,
    15,
    "TEXT",
    900,
  );
  assert.equal(depth.pointsReached, 2);
  assert.equal(depth.pointsMax, 5);
  assert.equal(depth.score, 5);
  assert.equal(depth.hiddenNeeds.at(-1)?.reached, true);
});

test("duplicate or empty need labels cannot manufacture depth", () => {
  const depth = scoreDepth(
    {
      ...judgement,
      hiddenNeeds: [
        { need: "Predictable approvals", reached: true, evidence: "One earned insight." },
        { need: " predictable APPROVALS ", reached: true, evidence: "The same insight again." },
        { need: " ", reached: true, evidence: "No actual need identified." },
        { need: "Another possible need", reached: false, evidence: "Not explored." },
      ],
    },
    3,
    15,
    "TEXT",
    900,
  );
  assert.equal(depth.pointsReached, 1);
  assert.equal(depth.score, 3);
});

test("additional discoveries cannot inflate the persona's original need budget", () => {
  const depth = scoreDepth(
    {
      ...judgement,
      hiddenNeeds: [
        { need: "Predictable approvals", reached: true, evidence: "First insight." },
        { need: "A reliable handoff", reached: true, evidence: "Second insight." },
      ],
    },
    1,
    15,
    "TEXT",
    900,
  );
  assert.equal(depth.pointsReached, 1);
  assert.equal(depth.pointsMax, 3);
  assert.equal(depth.pointsTarget, 2);
});

test("the allotted budget, not an early finish, determines the target", () => {
  const early = scoreDepth(judgement, 3, 15, "TEXT", 30);
  const full = scoreDepth(judgement, 3, 15, "TEXT", 900);
  assert.equal(early.pointsTarget, full.pointsTarget);
  assert.equal(early.score, full.score);

  assert.equal(expectedDepthTarget(6, 30, "TEXT"), 4);
  assert.equal(expectedDepthTarget(6, 30, "AUDIO"), 5);
  assert.equal(expectedDepthTarget(6, 60, "TEXT"), 5);
  assert.equal(expectedDepthTarget(6, 5, "TEXT"), 1);
  assert.equal(expectedDepthTarget(6, null, "TEXT"), 5);
});

test("two substantively explored escalation layers meet the short-call depth target", () => {
  const depth = scoreEscalationDepth(
    {
      ...escalationJudgement,
      layers: {
        ...escalationJudgement.layers,
        businessImpact: {
          reached: true,
          evidence: "Explored the customer's operational impact.",
        },
        realAsk: {
          reached: true,
          evidence: "Asked what the customer needed next and clarified it.",
        },
      },
    },
    15,
    "AUDIO",
    900,
  );
  assert.equal(depth.pointsReached, 2);
  assert.equal(depth.score, 5);
});

test("the scoring prompt keeps on-deadline evidence before the time-up boundary", () => {
  const persona: Persona = {
    name: "Sample customer",
    age: 40,
    occupation: "Engineer",
    company: "Example",
    industry: "Software",
    personality: [],
    surfaceNeeds: [],
    hiddenNeeds: judgement.hiddenNeeds.map((need) => need.need),
    specificStory: "A recent deployment went wrong.",
    contradictions: [],
    backgroundDetails: "",
    communicationStyle: "Direct",
    voiceId: "",
  };
  const startedAt = new Date("2026-01-01T00:00:00Z");
  const { user } = buildScoringPrompt(
    persona,
    [
      {
        role: "ASSISTANT",
        content: "On-deadline evidence",
        timestamp: new Date(startedAt.getTime() + 900_000),
      },
      {
        role: "ASSISTANT",
        content: "Over-budget evidence",
        timestamp: new Date(startedAt.getTime() + 901_000),
      },
    ],
    { startedAt, allottedMinutes: 15, mode: "TEXT" },
  );
  assert.ok(user.indexOf("On-deadline evidence") < user.indexOf("--- TIME UP"));
  assert.ok(user.indexOf("--- TIME UP") < user.indexOf("Over-budget evidence"));
});

test("shallow escalation preserves empathy and composure independently of depth", () => {
  const depth = scoreEscalationDepth(escalationJudgement, null, "AUDIO", 120);
  const result = applyEscalationScores(escalationDimensions, depth, []);

  assert.equal(depth.score, 1);
  assert.equal(depth.techniqueCeiling, 5);
  assert.deepEqual(result.dimensions, escalationDimensions);
  assert.equal(result.overallScore, 2.5);
});

test("escalation accuracy safeguards still cap causal explanations, not other skills", () => {
  const depth = scoreEscalationDepth(escalationJudgement, null, "AUDIO", 120);
  const cases = [
    ["BEYOND", 2],
    ["CONTRADICTS", 2],
    ["DISCLOSES_INTERNAL", 3],
  ] as const;
  for (const [verdict, ceiling] of cases) {
    const claim: CauseClaim = {
      quote: "A synthetic causal claim",
      verdict,
      rcaSection: "Detection",
      explanation: "The claim exceeded what could be shared.",
    };
    const result = applyEscalationScores(escalationDimensions, depth, [claim]);

    assert.equal(result.explainingCeiling, ceiling);
    assert.equal(result.dimensions.explainingTheCause.score, ceiling);
    assert.match(result.dimensions.explainingTheCause.explanation, /Capped at/);
    assert.equal(result.dimensions.empathyAndOwnership.score, 4);
    assert.equal(escalationDimensions.explainingTheCause.score, 4);
  }
});
