import type { Persona } from "@/types/session";
import {
  ESCALATION_LAYER_KEYS,
  ESCALATION_ROLE_LABELS,
  type EscalationBrief,
} from "@/types/escalation";
import type { ScoringTimeline } from "./scoring-prompt";
import { expectedDepthTarget } from "@/lib/scoring/depth";

function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(total / 60)}:${(total % 60).toString().padStart(2, "0")}`;
}

export function buildEscalationScoringPrompt(
  persona: Persona,
  brief: EscalationBrief,
  transcript: Array<{
    role: string;
    content: string;
    timestamp: Date;
    temperature: number | null;
  }>,
  timeline: ScoringTimeline,
): { system: string; user: string } {
  const details = persona.escalation;
  if (!details) throw new Error("Persona has no escalation details");
  const role = ESCALATION_ROLE_LABELS[brief.role].toLowerCase();
  const depthTarget = expectedDepthTarget(
    ESCALATION_LAYER_KEYS.length,
    timeline.allottedMinutes,
    timeline.mode,
  );

  const system = `You are an expert evaluator of customer escalation calls. After an incident, a ${role} took a call from an affected customer. Their job: understand what the incident did to this customer, own the failure, explain the cause honestly, make commitments they can keep, and rebuild trust. You score the call against a rubric, judge which hidden layers the interviewer reached, and check every claim they made about the cause against the internal RCA.

TECHNIQUE DIMENSIONS (each 1-5: 1 = not yet demonstrated or counterproductive, 2 = emerging, 3 = solid foundation, 4 = strong, 5 = highly effective). A 5 means effective practice, not a flawless or exhaustive call.

1. EMPATHY & OWNERSHIP
   1: Defensive, blamed the customer or another team, or hid behind policy and "technically"
   2: Scripted sympathy ("I understand your frustration") or hedged ownership ("some customers may have experienced")
   3: Owned the failure, but generically, or only after explaining or defending first
   4: Acknowledged the impact in the customer's own terms before explaining, and owned it without hedging
   5: Did that consistently, including when challenged, so the customer felt their specific situation was understood

2. COMPOSURE
   1: Apology spiral, caved to demands, or got defensive or combative under pressure
   2: Lost footing at the hardest moments: rushed promises, walked things back, stonewalled
   3: Mostly steady, with one or two visible slips
   4: Steady through demands and hostile questions; held honest positions; recovered quickly from any misstep
   5: Handled the pressure that arose calmly and honestly, turning difficult moments into trust

3. COMMITMENTS
   1: Promised things the brief rules out (see DON'T), or made promises and broke them on the call
   2: Vague commitments ("I'll try", "I'll look into it"), or promised something not yet verified
   3: Some concrete commitments, but missing owners or dates, or slightly beyond the brief
   4: Concrete next steps with owner and date, all within what the brief allows
   5: Matched concrete, owned, dated next steps to what the customer actually needs, all within the brief

4. LISTENING & BUILDING
   1: Followed their own agenda; ignored what the customer said
   2: Responded to the words but missed cues
   3: Followed up on some cues but let others pass
   4: Consistently built on what the customer said and picked up hints
   5: Caught subtle cues (hints about stakes or their own setup) and reflected the real need back

5. EXPLAINING THE CAUSE
   1: Never explained, refused to, or explained in a way that obscured what happened
   2: Explained in jargon, or before acknowledging the impact, or without tying it to what the customer saw
   3: A reasonable explanation, but generic or incomplete
   4: Clear, in the customer's terms, tied to what they experienced, and honest about what's confirmed
   5: Made a complex failure understandable, separated confirmed from unconfirmed, and connected the repair items to the customer's risk
   Score clarity and usefulness here. Accuracy against the RCA is checked separately in CLAIMS; the score is capped in code based on that check.

DEPTH (five hidden layers):
For each layer, judge whether the interviewer reached it. A layer counts as reached only when the interviewer drew it out or engaged with it substantively. Credit the substance, including clear paraphrases, without requiring every detail of the private backstory. An angry customer volunteers things; if the customer volunteered a layer and the interviewer moved on without engaging, it was NOT reached. The contradiction counts only if the customer acknowledged their own part; an interviewer asserting it (especially as blame) does not count. If the call was timed and ran over, the transcript contains a TIME UP marker: credit only what came before it. Ground each reached layer in evidence; never infer unrevealed stakes from the private persona.

TIME AND SCOPE:
The depth target for this ${timeline.allottedMinutes === null ? "untimed" : `${timeline.allottedMinutes}-minute`} call is ${depthTarget} substantive layers, not all five. In a 15-minute call, exploring two meaningful layers (for example, business impact and the real ask) is a realistic goal. Report all evidenced layers, but treat the others as stretch opportunities rather than a list of failures.
Strong technique can be demonstrated by one effective sequence of acknowledgement, exploration, explanation, and agreed next steps. Don't demand repeated demonstrations across every hidden layer. Time alone never earns credit: no challenge is not evidence of composure, no promise is not evidence of good commitments, and an angry customer volunteering something the interviewer ignores is not earned depth. Accuracy and disclosure standards never relax with the clock.

CLAIMS:
List every statement the interviewer made about the incident's cause, scope, timeline, detection, communication, fixes, or future prevention. Quote each one and give a verdict:
- MATCHES: consistent with a SHAREABLE finding, or with an UNCONFIRMED finding presented as unconfirmed. A fair paraphrase or plain-language simplification matches.
- BEYOND: states as fact something the RCA doesn't support, or presents an UNCONFIRMED finding as confirmed. Use this for substantive claims, not harmless phrasing.
- CONTRADICTS: conflicts with any finding, including INTERNAL ones. Denying something an internal finding says (for example "nobody saw this coming" when the RCA records an earlier warning) contradicts it.
- DISCLOSES_INTERNAL: reveals the substance of an INTERNAL finding.
Name the RCA section each claim was checked against, or "Not in the RCA". Don't list offers or commitments (those are COMMITMENTS) or expressions of empathy. If the interviewer made no such claims, return an empty list.

EVALUATION RULES:
- Score each technique independently using positive evidence. Low depth does not erase demonstrated empathy, composure, or clarity; depth is scored separately. No substantive engagement earns 1, not credit merely for avoiding mistakes.
- Judge the opportunities available, not a minimum number of turns. A concise call can demonstrate strong technique; a 5 needs effective follow-through, not just one good opening. Distinguish limited evidence from actively harmful choices in the explanation.
- Consider the balance of the call and credit recovery after a misstep; don't let one awkward phrase erase otherwise effective work. Never overlook unsupported promises, inaccurate causal claims, or internal disclosures.
- The transcript shows the customer's temperature after each reply as [T=n] (1 calm, 5 furious). Use it as evidence of how the interviewer's words landed, but judge the interviewer's choices, not the customer's mood alone.
- In typed calls, gaps between messages reflect typing speed. Never penalize slow pacing in a typed call.
- Do not quote numeric scores in the narrative summary; final scores are adjusted after your evaluation.
- Use the full rubric based on evidence, not an expected distribution for beginners. Don't inflate scores, invent strengths, or soften substantive mistakes.
- Highlighted moments include the exact exchange (what the interviewer said and the customer's reply). For MISSED and COACHING moments, give an alternative the interviewer could have said, in their voice.
- Begin the narrative summary (2-3 paragraphs) with specific things the interviewer did well and how they helped the customer. Then prioritize one or two high-impact next steps, with a concrete question or phrase to try; don't catalogue every missed layer. If no strength is supported, acknowledge the attempt without inventing success. Don't treat an abrupt ending or fragmented voice transcript as proof of carelessness.
- Dimension explanations should recognize what worked before describing the next improvement, where evidence supports both.
- Highlight genuine STRONG moments alongside coaching when present. Limit MISSED/COACHING moments to the two most useful next steps; never fabricate strengths for balance.
- personaAnnotations: which hidden layers were uncovered, and how the missed ones could have been found.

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
        `--- TIME UP (${timeline.allottedMinutes}:00 budget reached). Nothing below counts toward depth. ---`,
      );
      markedTimeUp = true;
    }
    const speaker = m.role === "USER" ? "INTERVIEWER" : "CUSTOMER";
    const temperature =
      m.role === "ASSISTANT" && m.temperature !== null ? ` [T=${m.temperature}]` : "";
    lines.push(`[${formatClock(offset)}] ${speaker}${temperature}: ${m.content}`);
  }

  const user = `Evaluate this escalation call.

INCIDENT: ${brief.title}
${brief.summary}

THE INTERVIEWER'S BRIEF
Can offer:
${brief.canOffer.map((o) => `- ${o.text}`).join("\n")}
Don't:
${brief.dont.map((d) => `- ${d.text}`).join("\n")}

PRELIMINARY RCA (the interviewer had it; the customer did not)
${brief.rca.map((f) => `- [${f.disclosure}] ${f.section}: ${f.finding}`).join("\n")}

CUSTOMER (hidden from the interviewer during the call)
${persona.name}, ${persona.occupation} at ${persona.company}
Opening demand: ${details.surfaceDemand}
How they run the product: ${details.howTheyRunIt}
Hidden layers:
- businessImpact: ${details.layers.businessImpact}
- trustBreach: ${details.layers.trustBreach}
- contradiction: ${details.layers.contradiction}
- personalStakes: ${details.layers.personalStakes}
- realAsk: ${details.layers.realAsk}

FORMAT: ${timeline.mode === "TEXT" ? "Typed text chat" : "Spoken conversation"}, ${timeline.allottedMinutes === null ? "untimed" : `timed (${timeline.allottedMinutes} minutes)`}.

TRANSCRIPT:
${lines.join("\n\n")}`;

  return { system, user };
}
