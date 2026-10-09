import { DepthReached } from "@/components/debrief/DepthReached";
import { MomentCard } from "@/components/debrief/HighlightedMoments";
import type { DepthAssessment, HighlightedMoment } from "@/types/scoring";

// Sample debrief for the interview shown in VoiceCallPreview, rendered with the
// real debrief components so the landing page stays in step with the app.
// Numbers follow scoreDepth(): 3 of 5 layers, target 4 for a timed voice call.

const depth: DepthAssessment = {
  score: 4,
  story: {
    reached: true,
    evidence:
      "Walked through Saturday's 2:40am checkout latency page, minute by minute.",
  },
  hiddenNeeds: [
    {
      need: "Not looking lost in front of the incident channel",
      reached: true,
      evidence:
        "“Forty people watching me type, and I'm supposed to be the one who knows.”",
    },
    {
      need: "Knowing what changed, and who changed it",
      reached: true,
      evidence:
        "Spent forty minutes in dashboards before finding another team's config push.",
    },
    {
      need: "Keeping the on-call rotation sustainable",
      reached: false,
      evidence:
        "Came up once, when two engineers left the rotation, and the interview moved on.",
    },
  ],
  contradiction: {
    reached: false,
    evidence:
      "Not surfaced. Calls the alerts too noisy, but pushed back on removing any of them.",
  },
  explanation:
    "You got the story and two of three hidden needs by asking how the page felt, not just what broke.",
  pointsReached: 3,
  pointsTarget: 4,
  pointsMax: 5,
  allottedMinutes: 15,
  secondsUsed: 852,
  techniqueCeiling: 5,
};

const missedMoment: HighlightedMoment = {
  type: "MISSED",
  exchange: {
    userMessage: "How many people are on the on-call rotation?",
    assistantResponse:
      "Six. Well, four since Sam and Priya moved to the platform team. We manage.",
  },
  explanation:
    "“We manage” right after losing a third of the rotation is a cue. Asking what changed would likely have surfaced how stretched the team is.",
  alternative:
    "You said you manage. What changed when the rotation went from six to four?",
};

// Lifted off the page a little so they read as product shots, not page cards.
const lift = "rounded-xl shadow-xl shadow-primary/10";

export function SampleDepthReached() {
  return (
    <div className={lift}>
      <DepthReached depth={depth} />
    </div>
  );
}

export function SampleMissedMoment() {
  return (
    <div className={lift}>
      <MomentCard moment={missedMoment} />
    </div>
  );
}
