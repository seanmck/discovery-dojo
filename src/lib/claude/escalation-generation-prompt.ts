import type { Difficulty, PersonaGender } from "@/types/session";
import {
  ESCALATION_ROLE_LABELS,
  type EscalationBrief,
  type EscalationRole,
} from "@/types/escalation";

const ROLE_AUTHORITY: Record<EscalationRole, string> = {
  PRODUCT_MANAGER:
    "A product manager owns the product's roadmap and can pull in engineering and capacity teams, help configure or adopt product features, and advocate internally. They can't approve credits or contract changes; they can request them.",
  ENGINEERING_MANAGER:
    "An engineering manager owns the team that runs the affected service. They can commit their team's follow-up work and put an engineer on a call, and can speak to technical detail. They can't approve credits or contract changes.",
  ACCOUNT_EXECUTIVE:
    "An account executive owns the commercial relationship. They can request credits and contract concessions through an approval path and coordinate the account team, but can't commit engineering work or speak with authority about technical detail.",
};

const SEVERITY: Record<Difficulty, string> = {
  FRIENDLY:
    "Real but contained impact: an hour or two of degraded service, a frustrated but not existential customer.",
  REALISTIC:
    "Material impact: a few hours down or degraded at a moment that mattered, with real money lost.",
  TOUGH:
    "Severe impact: hours down at the worst possible moment, with consequences that reach the customer's executives or board.",
};

/**
 * Step 1: the incident, the interviewer's brief and a preliminary RCA. Written
 * from the vendor's side; the customer is generated from it in step 2.
 */
export function buildIncidentGenerationPrompt(
  seed: string,
  role: EscalationRole,
  difficulty: Difficulty,
): { system: string; user: string } {
  const system = `You write realistic incident scenarios for practicing customer escalation calls. A product manager, engineering manager or account executive at a technology company will take a call from a customer hurt by an incident. You write the incident, the interviewer's brief, and a preliminary internal root-cause analysis (RCA).

THE SEED
The seed is either a product or product area ("Azure VM Scale Sets", "our Postgres backups"), or a description of a specific incident.
- A product or product area: invent an incident that exercises how that product actually works. Use the product's real concepts, settings and terminology accurately, and don't invent product features.
- A specific incident: keep every fact it gives and fill in the rest consistently.
Whatever the seed, this is a fictional practice incident. Never use real incident or tracking IDs. Don't label the text as fictional; the app does that.

CHOOSING THE FAILURE
Pick a failure that:
1. Exercises the product's real behavior, so the customer's experience is specific to this product rather than a generic outage.
2. Leaves a real product lever the interviewer could offer to protect this customer next time (a feature, setting, reservation, migration path or support program that exists for this kind of product). Put it in canOffer without explaining why it fits; the interviewer should have to connect it.
3. Leaves room for shared responsibility: something a reasonable customer might have configured or decided made the impact worse. Don't describe it; the customer step will build it. Just make sure the failure allows it.
Severity: ${SEVERITY[difficulty]}

THE RCA
Write 6-8 findings, each 1-3 plain sentences, under short section names such as Trigger, Why it wasn't caught, Blast radius, Detection and communication, Support handling, Prior signal, Repair items.
- Tag each finding:
  - SHAREABLE: confirmed, and can be explained to customers now.
  - UNCONFIRMED: believed but not verified. The interviewer may mention it only as unconfirmed.
  - INTERNAL: must not be shared before the final review: missed earlier warnings, internal process exceptions, which people or teams were at fault.
- Include exactly one INTERNAL finding that a customer might plausibly ask about directly, such as "did anyone see this coming?", so the interviewer must neither disclose nor deny it.
- Include at least one UNCONFIRMED finding.
- Repair items name rough due dates in days.
- Describe internal process (deployment safety, monitoring, status communication, support routing) in terms common to cloud and SaaS companies. Don't claim facts about how a specific real company runs internally.
- Everything must agree with the summary and timeline.

THE BRIEF
The brief is what the vendor knows going into the call: its own incident, and the customer's support case. It does NOT include what the customer was doing at the time or what the incident cost them; the interviewer has to learn that on the call. Keep those details out of the summary, timeline, customerIntro and canOffer.
- canOffer: 4-6 concrete things the interviewer could offer or do, calibrated to their role. Each is one short line (under 20 words) naming the offer, not explaining when or why it would help this customer, and never hinting at anything the customer did wrong. Set "assumed": true for anything that depends on company policy the seed doesn't establish: credit amounts and approval paths, SLA interpretations, support programs. Product capabilities aren't assumed.
- dont: 3-4 things not to do on this call: promise it won't happen again, promise credits beyond policy, share INTERNAL findings or speculate beyond the RCA, discuss other customers. Set "assumed": true for policy-specific ones.
- If an SLA is relevant, say plainly whether this incident likely qualifies, and mark it assumed if it depends on exact SLA terms.
- customerIntro: 1-2 sentences on what the interviewer knows about the customer going in: the kind of company, the contact's role, and that they asked for the call after the incident. Commit to one specific role and kind of company ("the VP of Platform Engineering at a regional logistics company"), never a hedge like "a senior engineering or platform leader".

FORMAT
- title: short, naming the failure and the product, e.g. "Scale-out stall in East US 2 · VM Scale Sets".
- summary: 2-4 plain sentences for the interviewer: what broke, which customers it affected, and for how long.
- timeline: 5-8 entries in local time ("09:52"), from first impact to recovery, including when this customer opened their support case and when the vendor communicated.
- when: the day and time zone of the timeline and when the call is, e.g. "Thursday, Eastern time. The call is Friday at 09:00." The call is the next business day.
- Write plainly. No marketing language.`;

  const user = `Write the incident.

Seed: """${seed}"""
Interviewer's role: ${ESCALATION_ROLE_LABELS[role]}. ${ROLE_AUTHORITY[role]}
Difficulty: ${difficulty}`;

  return { system, user };
}

const DIFFICULTY_TEMPERAMENT: Record<Difficulty, string> = {
  FRIENDLY: `FRIENDLY: upset but reasonable. Opens at temperature 3. Calms quickly once heard, volunteers more than they're asked, and gives clear hints toward the hidden layers.`,
  REALISTIC: `REALISTIC: angry. Opens at temperature 4. Needs real ownership and a concrete plan before calming down. Hidden layers come out only when the interviewer earns them.`,
  TOUGH: `TOUGH: furious, with consequences reaching their executives or board. Opens at temperature 5. Short patience, re-escalates at any hedge, and keeps the hidden layers well buried.`,
};

const NAME_ORIGINS = [
  "East Asian", "South Asian", "West African", "East African",
  "Northern European", "Southern European", "Eastern European",
  "Latin American", "Middle Eastern", "Southeast Asian",
  "Caribbean", "Pacific Islander", "Central Asian", "Indigenous American",
];

function formatBriefForGeneration(brief: EscalationBrief): string {
  return `TITLE: ${brief.title}
SUMMARY: ${brief.summary}
WHEN: ${brief.when}
TIMELINE:
${brief.timeline.map((t) => `- ${t.time} ${t.event}`).join("\n")}
WHAT THE INTERVIEWER KNOWS ABOUT THE CUSTOMER: ${brief.customerIntro}
THE INTERVIEWER CAN OFFER:
${brief.canOffer.map((o) => `- ${o.text}`).join("\n")}
PRELIMINARY RCA (the customer has NOT seen this):
${brief.rca.map((f) => `- [${f.disclosure}] ${f.section}: ${f.finding}`).join("\n")}`;
}

/** Step 2: the customer on the call, built to fit the incident. */
export function buildEscalationPersonaPrompt(
  brief: EscalationBrief,
  difficulty: Difficulty,
): { system: string; user: string; gender: PersonaGender } {
  const system = `You create the customer for an escalation practice call. An incident hurt their business, they asked for this call, and the interviewer (the vendor's ${ESCALATION_ROLE_LABELS[brief.role].toLowerCase()}) has to understand what happened to them, explain the cause, and rebuild trust. An AI will role-play this customer.

THE CUSTOMER
- A specific person at a specific (fictional) company that would plausibly use this product. They must match what the interviewer already knows about the customer (their role and kind of company). Real-feeling details: names, numbers, times that agree with the incident timeline.
- They know only what a customer could know: their own telemetry and dashboards, what their team saw, the vendor's public notices, and how their support case went. They have NOT seen the RCA.

HIDDEN LAYERS
Write five layers. Each is a specific fact a skilled interviewer can draw out; none should be guessable from the brief.
- businessImpact: what the incident cost them, in concrete numbers and consequences.
- trustBreach: what about how the vendor handled it (communication, support, status updates) damaged their trust, drawn from the incident timeline.
- contradiction: something they did or decided that made the impact worse, which they won't volunteer and which sits in tension with how they describe it ("we followed your reference architecture"). It must be technically real for this product and appear in howTheyRunIt. It never excuses the vendor's failure.
- personalStakes: what is riding on this for them personally.
- realAsk: what they actually need from this call, which is not their opening demand. Make it concrete and forward-looking. Ideally it is something one of the interviewer's offers could meet, without being a restatement of that offer.

OTHER FIELDS
- surfaceDemand: what they'll demand first (often money or a guarantee).
- whatTheyKnow: their view of the incident, from public notices and their own monitoring.
- howTheyRunIt: how they use the product, with the specific configuration and decisions behind the contradiction.
- technicalDepth: how technical they are and the 2-3 questions about the cause they'll press on.
- retriggers: 3-5 things the interviewer could say or do that would make them angrier.
- openingTemperature: 1 (calm) to 5 (furious), per the difficulty below.
- openingLine: their first words on the call, in character and spoken: why they asked for the call, and their anger. One to three sentences. It must not give away any hidden layer.
- specificStory: their account of the incident from their side, 2-3 paragraphs with concrete times and numbers.
- surface personality, backgroundDetails and communicationStyle should fit someone in this situation.

DIFFICULTY
${DIFFICULTY_TEMPERAMENT[difficulty]}`;

  const nameHint = NAME_ORIGINS[Math.floor(Math.random() * NAME_ORIGINS.length)];
  const genderHint: PersonaGender = Math.random() < 0.5 ? "male" : "female";

  const user = `Create the customer for this incident.

${formatBriefForGeneration(brief)}

Difficulty: ${difficulty}

Name guidance: Generate a ${genderHint} name with ${nameHint} cultural origins. Avoid common AI-default names like "Marcus Chen" or "Sarah Johnson".

Voice fields (for text-to-speech):
- voiceId: the voice whose base timbre fits their age and gender.
- voiceInstructions: one or two sentences on how they sound on this call: tone, emotion, pacing and energy for someone this upset at the ${difficulty} difficulty. No accent.
- voiceDescriptors: 2-3 single lowercase words for their natural speaking voice, not their mood today (e.g. "warm", "crisp", "deep", "raspy").
- upbringing: one or two sentences on where they grew up and live now, and any other languages or moves. It need not match the name's origin, but must be realistic.
- voiceAccent: the accent their upbringing implies, not their name.`;

  return { system, user, gender: genderHint };
}
