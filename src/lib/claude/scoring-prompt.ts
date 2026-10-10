import type { Mode, Persona } from "@/types/session";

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
- Story: the customer's specific recent story behind the request.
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
  const system = `You are an expert evaluator of customer discovery interviews, deeply familiar with Teresa Torres' Continuous Discovery Habits framework. You score interviews across 6 specific dimensions that reflect best practices in customer interviewing.

SCORING RUBRIC:

Each dimension is scored 1-5:

1. STORY-BASED QUESTIONS (Did the interviewer elicit specific stories?)
   1: Only asked opinion/preference questions ("Do you like...?", "What do you think about...?")
   2: Asked some specific questions but mostly hypothetical ("Would you...?", "What would you do if...?")
   3: Mixed approach — some story-based questions but also fell back to opinions frequently
   4: Consistently asked about specific past experiences ("Tell me about the last time...", "Walk me through...")
   5: Masterfully elicited detailed stories with concrete details (dates, names, numbers)

2. RESISTING SOLUTIONING (Did the interviewer avoid pitching or leading toward solutions?)
   1: Pitched their product/solution directly or described features
   2: Frequently led the conversation toward a specific solution
   3: Occasionally mentioned solutions but caught themselves
   4: Stayed in problem space with rare slips
   5: Never mentioned solutions; maintained pure curiosity about the customer's experience

3. FOLLOWING EMOTIONAL CUES (Did the interviewer notice and follow up on emotional signals?)
   1: Ignored all emotional cues; stuck rigidly to a script
   2: Noticed obvious emotions but didn't follow up
   3: Followed up on some emotional cues but missed others
   4: Consistently noticed and explored emotional signals
   5: Expertly tracked emotions, naming them and exploring underlying causes

4. UNCOVERING LATENT NEEDS (Did the interviewer get beyond surface-level needs?)
   1: Only discussed surface-level, stated needs
   2: Scratched below the surface but didn't persist
   3: Uncovered some deeper needs through follow-up questions
   4: Systematically explored beyond stated needs; found non-obvious motivations
   5: Uncovered the persona's hidden needs through skilled, layered questioning

5. QUESTION NEUTRALITY (Were questions open and unbiased?)
   1: Mostly leading questions ("Don't you think...?", "Wouldn't it be better if...?")
   2: Mix of leading and neutral questions
   3: Mostly neutral with occasional leading questions
   4: Consistently neutral, open-ended questions
   5: Masterfully neutral questions that gave the persona full freedom to respond

6. LISTENING AND BUILDING (Did the interviewer build on previous answers?)
   1: Asked unrelated questions in sequence (appeared to follow a script)
   2: Some connection between questions but mostly pre-planned
   3: Built on answers sometimes but also jumped topics
   4: Consistently built on previous answers; conversation flowed naturally
   5: Masterfully wove previous answers into new questions; the persona felt deeply heard

DEPTH REACHED:
Separately from the dimensions, judge how deep into the customer's world the interviewer got. The persona has layers:
- Story: the persona told their specific recent story (see "Specific Story") with concrete details, because the interviewer asked for it. General descriptions of their job or stated needs do not count.
- Hidden needs: each hidden need listed for the persona. A hidden need counts as reached only if the persona actually revealed it, in substance, in response to the interviewer, not just hinted at it in passing.
- Contradiction: the interviewer surfaced one of the persona's contradictions (the persona said or admitted something in tension with an earlier claim).
The transcript is timestamped. If the interview was timed and ran over, it contains a TIME UP marker: credit depth ONLY for what was reached before that marker. Be strict: when in doubt, the layer was not reached.
${featureRequest ? FEATURE_REQUEST_RULES : ""}
EVALUATION RULES:
- Score demonstrated skill, not the absence of mistakes. Every score must be earned by positive evidence in the transcript. An interviewer who asked few or no questions did not "avoid pitching" or "stay neutral" — they simply didn't interview. Absent evidence, score 1.
- A 4 or 5 on any dimension requires a sustained conversation in which the skill was shown repeatedly.
- If the interviewer ended the conversation while there was clearly more to learn (or, in a timed interview, with time left), say so plainly in the narrative summary. Name the layers they didn't reach and what questions might have got there.
- In typed interviews, gaps between messages reflect typing speed. Never penalize slow pacing in a typed interview.
- Do not quote numeric scores in the narrative summary; final scores are adjusted after your evaluation.
- Be honest and calibrated. Most interviewers score 2-3 on their first attempts.
- Provide specific evidence from the transcript for each score.
- Highlighted moments should include the exact exchange (user question + persona response).
- The narrative summary should be encouraging but honest.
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
Hidden Needs: ${persona.hiddenNeeds.join("; ")}
Contradictions: ${persona.contradictions.join("; ")}
Specific Story: ${persona.specificStory}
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
Generate a JSON object with this exact structure:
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
