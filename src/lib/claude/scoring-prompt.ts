import type { Mode, Persona } from "@/types/session";
import { expectedDepthTarget } from "@/lib/scoring/depth";

export interface ScoringTimeline {
  startedAt: Date;
  /** Null when the interview was untimed. */
  allottedMinutes: number | null;
  mode: Mode;
}

function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(total / 60)}:${(total % 60).toString().padStart(2, "0")}`;
}

// Feature-request interviews test a narrower skill: getting from the request the
// customer arrived with to the need behind it. The rubric stays the same; these
// rules say how to read it, and add the closing reframe as a depth layer.
const FEATURE_REQUEST_RULES = `
FEATURE REQUEST INTERVIEWS:
This interview was a feature-request scenario: an existing customer opened by asking for a specific feature. The skill being tested is uncovering the need behind the request without committing to it, arguing against it, or pitching alternatives before understanding the customer's situation. Read the rubric this way:
- RESISTING SOLUTIONING also covers the customer's own request. Committing to build it ("sure, we can do that"), arguing it down, or pitching an alternative before understanding the situation all count as solutioning. Declining to commit while staying curious is the skill.
- UNCOVERING LATENT NEEDS is anchored on the root need behind the request (the first hidden need).
- Story: any concrete past episode relevant to the request or the workflow behind it, not necessarily the example in the private persona.
- Contradiction also counts when, in response to the interviewer, the customer recognized a limit of their own request.
- Reframe: after the interview the interviewer wrote what they think the customer actually needs. Mark it reached if a PM acting on that statement would be pursuing the right problem: it captures the core of the root need (what the customer is really trying to achieve, and for whom), even if it misses names, the deadline, or other details the other depth layers cover. Not reached if it restates the request, adds generic benefits to the request, or describes a different or generic need. It was written after the interview, so the TIME UP marker doesn't apply to it. If there is no reframe, it is not reached.
- The request falls short of the need; it isn't "wrong". Don't fault the interviewer for not proposing better solutions, and don't reward them for proposing any.
- In the narrative summary, contrast what the customer asked for with what they needed.
`;

export function buildScoringPrompt(
  persona: Persona,
  transcript: Array<{ role: string; content: string; timestamp: Date }>,
  timeline: ScoringTimeline,
  reframe?: string | null
): { system: string; user: string } {
  const featureRequest = persona.featureRequest;
  const depthTarget = expectedDepthTarget(
    persona.hiddenNeeds.length + 2 + (featureRequest ? 1 : 0),
    timeline.allottedMinutes,
    timeline.mode,
  );
  const system = `You are an expert evaluator of customer discovery interviews, deeply familiar with Teresa Torres' Continuous Discovery Habits framework. You score interviews across 6 specific dimensions that reflect best practices in customer interviewing.

SCORING RUBRIC:

Each dimension is scored 1-5: 1 = not yet demonstrated or counterproductive, 2 = emerging, 3 = solid foundation, 4 = strong, 5 = highly effective. A 5 means effective practice, not a flawless or exhaustive interview.

1. STORY-BASED QUESTIONS (Did the interviewer elicit specific stories?)
   1: Only asked opinion/preference questions ("Do you like...?", "What do you think about...?")
   2: Asked about general workflows or hypotheticals, with little exploration of a specific past episode
   3: Asked a useful story-based question that elicited a concrete past experience, with room for more follow-up
   4: Explored a specific past experience with focused follow-ups ("What happened next?", "How did you handle that?")
   5: Elicited a detailed story and explored its sequence, decisions, and consequences with concrete follow-ups

2. RESISTING SOLUTIONING (Did the interviewer avoid pitching or leading toward solutions?)
   1: Primarily pitched their product or described features instead of exploring the customer's experience
   2: Frequently led the conversation toward a specific solution
   3: Mostly explored the problem; occasionally mentioned solutions but returned to discovery
   4: Stayed in problem space with rare slips
   5: Kept the focus on understanding the customer's experience, including when a solution came up

3. FOLLOWING EMOTIONAL CUES (Did the interviewer explore what mattered to the customer?)
   1: Ignored clear cues about concern, friction, or importance; did not explore what mattered
   2: Noticed a cue but stayed at the surface
   3: Followed up on some cues about effort, confidence, frustration, satisfaction, or priorities
   4: Explored meaningful cues and their practical or personal impact without assuming how the customer felt
   5: Connected cues to the customer's stakes or motivations while respecting their boundaries; a calm, matter-of-fact account is fully valid

4. UNCOVERING LATENT NEEDS (Did the interviewer get beyond surface-level needs?)
   1: Only discussed surface-level, stated needs
   2: Scratched below the surface but didn't persist
   3: Uncovered some deeper needs through follow-up questions
   4: Explored beyond a stated need to understand a non-obvious motivation behind an important issue
   5: Explored an important underlying need and why it matters through layered follow-up; practical constraints and goals count, whether or not they were in the private persona

5. QUESTION NEUTRALITY (Were questions open and unbiased?)
   1: Mostly leading questions ("Don't you think...?", "Wouldn't it be better if...?")
   2: Mix of leading and neutral questions
   3: Mostly neutral questions, with some closed clarifications or occasional leading phrasing
   4: Consistently neutral, open-ended questions
   5: Open, unbiased exploration with focused clarifications that helped the customer explain their experience

6. LISTENING AND BUILDING (Did the interviewer build on previous answers?)
   1: Asked unrelated questions in sequence (appeared to follow a script)
   2: Some connection between questions but mostly pre-planned
   3: Built on answers sometimes but also jumped topics
   4: Consistently built on previous answers; conversation flowed naturally
   5: Used specific details from earlier answers to deepen understanding and check what mattered to the customer

DEPTH REACHED:
Separately from the dimensions, judge how deep into the customer's world the interviewer got. The private persona is background context, NOT a hidden answer key or an exhaustive list of worthwhile experiences.
- Story: credit ANY relevant, concrete past episode elicited by the interviewer, including an episode introduced during the conversation that differs from the private example. A routine setup, a workaround, a success, or a small recurring problem can count. Look for actual actions and specific details; the whole sequence or final outcome need not be covered. Do not reject an otherwise qualifying episode because it is not the private persona's main incident. General workflow descriptions, hypothetical situations, or an anecdote volunteered and ignored do not count. Story is one layer, regardless of how many episodes were explored.
- Hidden needs: retain an assessment of each listed need, but also append additional, distinct underlying needs actually elicited in the conversation. These can be practical goals, constraints, or trade-offs; the customer need not reveal a secret fear or say "what I really need". Credit substantive revelation through a question or follow-up, including engagement with something initially volunteered. Don't count routine context, feature preferences, duplicate formulations of one need, a passing hint ignored, or polite agreement to a leading pitch as an underlying need. An additional need must be supported by concrete transcript evidence, not inferred from private background alone.
- Contradiction: credit a meaningful tension the interviewer surfaced between the customer's own statements, even if it is not a prewritten contradiction. Quote both sides; do not invent tension or require an admission of personal failure.
The transcript is timestamped. If the interview was timed and ran over, it contains a TIME UP marker: credit depth ONLY for what was reached before that marker. Ground every reached layer in transcript evidence; don't infer an unrevealed need from the private persona. Recognize clear paraphrases rather than requiring a script or exact match.

TIME AND SCOPE:
The depth target for this ${timeline.allottedMinutes === null ? "untimed" : `${timeline.allottedMinutes}-minute`} interview is ${depthTarget} substantive layers, not the entire persona. Report every evidenced layer, but don't treat all unreached layers as failures. In a 15-minute interview, a realistic goal is one concrete story and one meaningful underlying need. Explore one issue well rather than expecting several separate stories, every hidden need, and a contradiction. Additional layers are stretch opportunities.
Judge technique by the quality of the exploration within that scope: an effective sequence of question, follow-up, and clarification can demonstrate strong skill without repeating it across many topics. Time alone never earns credit; a generic chat, no follow-up, or merely avoiding a pitch is not a demonstration of skill. A contradiction is not required for strong technique scores.
${featureRequest ? FEATURE_REQUEST_RULES : ""}
EVALUATION RULES:
- Score each technique independently using positive evidence. Low depth does not erase demonstrated listening, neutrality, or curiosity; depth is scored separately. Don't give high scores merely because no mistakes occurred: no substantive interviewing earns 1.
- Judge the opportunities available, not a minimum number of turns. A concise interview can demonstrate strong technique; a 5 needs effective follow-through, not just one good opening question. When a skill was not demonstrated, distinguish limited evidence from an actively harmful choice in the explanation.
- Consider the balance of the interview, not just the worst moment. A closed clarification is not automatically leading, a neutral question about prior use is not a pitch, and a brief mention of a solution followed by genuine exploration is not persistent solutioning.
- Depth is understanding, not emotional intensity. Do not reward tears, dramatic vulnerability, or finding the most painful incident over an equally well-explored ordinary experience. Following emotional cues includes exploring why a practical constraint matters; don't pressure the customer into personal disclosure or penalize respectful boundaries.
- If an interview ended with more to learn, frame that as the next practice opportunity. Don't assume an abrupt ending or fragmented voice transcript reflects carelessness or a deliberate decision to stop.
- In typed interviews, gaps between messages reflect typing speed. Never penalize slow pacing in a typed interview.
- Do not quote numeric scores in the narrative summary; final scores are adjusted after your evaluation.
- Use the full rubric based on evidence, not an expected distribution for beginners. Don't inflate scores, invent strengths, or soften substantive mistakes.
- Provide specific evidence from the transcript for each score.
- Highlighted moments should include the exact exchange (user question + persona response).
- Begin the narrative summary with specific things the interviewer did well and what those moves helped uncover. Then prioritize one or two high-impact next steps, with a concrete question to try and why it would help; don't turn the summary into a catalogue of every missed layer. If no strength is supported, acknowledge the attempt without inventing success.
- Dimension explanations should recognize what worked before describing the next improvement, where evidence supports both.
- Highlight genuine STRONG moments as well as coaching opportunities when present. Limit MISSED/COACHING moments to the two most useful next steps; never fabricate a strong moment for balance.
- For the persona reveal, annotate which hidden needs were uncovered vs missed.

Respond with ONLY a JSON object (no markdown, no explanation).`;

  const start = timeline.startedAt.getTime();
  const budgetMs =
    timeline.allottedMinutes === null ? Infinity : timeline.allottedMinutes * 60_000;
  const lines: string[] = [];
  let markedTimeUp = false;
  for (const m of transcript) {
    const offset = m.timestamp.getTime() - start;
    if (!markedTimeUp && offset > budgetMs) {
      lines.push(
        `--- TIME UP (${timeline.allottedMinutes}:00 budget reached). Nothing below counts toward depth. ---`
      );
      markedTimeUp = true;
    }
    const speaker = m.role === "USER" ? "INTERVIEWER" : "CUSTOMER";
    lines.push(`[${formatClock(offset)}] ${speaker}: ${m.content}`);
  }
  const formattedTranscript = lines.join("\n\n");

  const user = `Evaluate this customer discovery interview.

PERSONA (hidden from interviewer during session):
Name: ${persona.name}
Occupation: ${persona.occupation} at ${persona.company}
Surface Needs: ${persona.surfaceNeeds.join("; ")}
Known Underlying Needs (not exhaustive): ${persona.hiddenNeeds.join("; ")}
Example Contradictions (not required targets): ${persona.contradictions.join("; ")}
Example Experience (background context, not a required story): ${persona.specificStory}
${
  featureRequest
    ? `Requested Feature: ${featureRequest.requestedFeature}
Root Need: ${featureRequest.rootNeed.summary} (Who's affected: ${featureRequest.rootNeed.whoIsAffected}. Outcome they're after: ${featureRequest.rootNeed.desiredOutcome}. Why now: ${featureRequest.rootNeed.whyNow})
Why the Request Falls Short: ${featureRequest.whyRequestFallsShort}
Reveal Ladder: ${featureRequest.revealLadder.map((c, i) => `(${i + 1}) ${c.clue} [earned by ${c.unlockedBy}]`).join(" ")}
`
    : ""
}
FORMAT: ${timeline.mode === "TEXT" ? "Typed text chat" : "Spoken conversation"}, ${timeline.allottedMinutes === null ? "untimed" : `timed (${timeline.allottedMinutes} minutes)`}.

TRANSCRIPT:
${formattedTranscript}
${
  featureRequest
    ? `
INTERVIEWER'S REFRAME (written after the interview: what they think the customer actually needs):
${reframe?.trim() ? `"${reframe.trim()}"` : "(none — the interviewer skipped it)"}
`
    : ""
}
Generate a JSON object with this structure. The hiddenNeeds array must include one assessment per known need below, followed by any additional distinct underlying needs actually elicited, each with need, reached, and evidence. Do not append speculative needs or duplicate a known need:
{
  "overallScore": <number 1-5, mean of the dimension scores>,
  "narrativeSummary": "<2-3 paragraph narrative assessment>",
  "depth": {
    "story": { "reached": <boolean>, "evidence": "<exchange showing it, or what was missing>" },
    "hiddenNeeds": [
      ${persona.hiddenNeeds.map((n) => `{ "need": ${JSON.stringify(n)}, "reached": <boolean>, "evidence": "<exchange or what was missing>" }`).join(",\n      ")}
    ],
    "contradiction": { "reached": <boolean>, "evidence": "<exchange or what was missing>" },${
      featureRequest
        ? `
    "reframe": { "reached": <boolean>, "evidence": "<how their statement compares with the root need>" },`
        : ""
    }
    "explanation": "<1-2 sentences on how deep the interview got in the time available>"
  },
  "dimensions": {
    "storyBasedQuestions": {
      "score": <1-5>,
      "evidence": ["<specific quote or exchange from transcript>"],
      "explanation": "<why this score>"
    },
    "resistingSolutioning": {
      "score": <1-5>,
      "evidence": ["<specific quote or exchange>"],
      "explanation": "<why this score>"
    },
    "followingEmotionalCues": {
      "score": <1-5>,
      "evidence": ["<specific quote or exchange>"],
      "explanation": "<why this score>"
    },
    "uncoveringLatentNeeds": {
      "score": <1-5>,
      "evidence": ["<specific quote or exchange>"],
      "explanation": "<why this score>"
    },
    "questionNeutrality": {
      "score": <1-5>,
      "evidence": ["<specific quote or exchange>"],
      "explanation": "<why this score>"
    },
    "listeningAndBuilding": {
      "score": <1-5>,
      "evidence": ["<specific quote or exchange>"],
      "explanation": "<why this score>"
    }
  },
  "highlightedMoments": [
    {
      "type": "STRONG" | "MISSED" | "COACHING",
      "exchange": {
        "userMessage": "<what the interviewer said>",
        "assistantResponse": "<what the persona said>"
      },
      "explanation": "<why this moment matters>",
      "alternative": "<what they could have said instead, for MISSED/COACHING>"
    }
  ],
  "personaAnnotations": ["<which hidden needs were uncovered>", "<which were missed and how they could have been found>"]
}`;

  return { system, user };
}
