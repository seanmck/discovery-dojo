import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Scorecard } from "@/components/debrief/Scorecard";
import { HighlightedMoments } from "@/components/debrief/HighlightedMoments";
import { PersonaReveal } from "@/components/debrief/PersonaReveal";
import { RequestVsNeed } from "@/components/debrief/RequestVsNeed";
import { Button } from "@/components/ui/button";
import { EscalationScorecard } from "@/components/debrief/EscalationScorecard";
import { RetakeButton } from "@/components/debrief/RetakeButton";
import type {
  ScorecardData,
  DepthAssessment,
  DimensionScore,
  EscalationAssessment,
  EscalationDepthAssessment,
  EscalationDimensions,
  EscalationScorecardData,
  HighlightedMoment,
} from "@/types/scoring";
import type { Persona } from "@/types/session";
import type { EscalationBrief } from "@/types/escalation";
import { ArrowLeft, Plus } from "lucide-react";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function DebriefPage({ params }: Props) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const { id } = await params;

  const interviewSession = await prisma.interviewSession.findUnique({
    where: { id, userId: session.user.id },
    include: { scorecard: true },
    // Note: personaImage (Bytes) is included by default but only used to check existence
  });

  if (!interviewSession || !interviewSession.scorecard) {
    redirect("/dashboard");
  }

  const personaImageUrl = interviewSession.personaImage
    ? `/api/sessions/${id}/persona-image`
    : null;

  const sc = interviewSession.scorecard;
  const dimensionEvidence = sc.dimensionEvidence as unknown as Record<
    string,
    DimensionScore
  >;
  const highlightedMoments = sc.highlightedMoments as unknown as HighlightedMoment[];
  const personaRevealRaw = sc.personaReveal as unknown as {
    persona?: Persona;
    annotations: string[];
  };
  // Use the original persona from the session — Claude's scored copy may be incomplete
  const personaRevealData = {
    persona: interviewSession.persona as unknown as Persona,
    annotations: personaRevealRaw?.annotations || [],
  };

  if (interviewSession.scenario === "ESCALATION") {
    const escalation: EscalationScorecardData = {
      id: sc.id,
      overallScore: sc.overallScore,
      narrativeSummary: sc.narrativeSummary,
      depth: sc.depthAssessment as unknown as EscalationDepthAssessment,
      dimensions: sc.dimensionEvidence as unknown as EscalationDimensions,
      assessment: sc.scenarioAssessment as unknown as EscalationAssessment,
      highlightedMoments: highlightedMoments || [],
      personaReveal: personaRevealData,
    };
    const brief = interviewSession.brief as unknown as EscalationBrief | null;

    return (
      <div className="container mx-auto max-w-4xl px-4 py-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
          <Link href="/dashboard">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Dashboard
            </Button>
          </Link>
          <div className="flex gap-2">
            <Link href="/session/new">
              <Button size="sm" variant="outline">
                <Plus className="mr-2 h-4 w-4" />
                New Session
              </Button>
            </Link>
            <RetakeButton sessionId={id} />
          </div>
        </div>

        <h1 className="text-3xl font-bold">Call Debrief</h1>
        {brief && (
          <p className="mt-1 mb-8 text-muted-foreground">
            {brief.title} · fictional incident
          </p>
        )}

        <div className="space-y-8">
          <EscalationScorecard scorecard={escalation} />
          <HighlightedMoments moments={escalation.highlightedMoments} />
          <PersonaReveal
            persona={escalation.personaReveal.persona}
            annotations={escalation.personaReveal.annotations}
            imageUrl={personaImageUrl}
          />
        </div>
      </div>
    );
  }

  const scorecardData: ScorecardData = {
    id: sc.id,
    overallScore: sc.overallScore,
    narrativeSummary: sc.narrativeSummary,
    depth: (sc.depthAssessment as unknown as DepthAssessment | null) ?? undefined,
    dimensions: {
      storyBasedQuestions: dimensionEvidence.storyBasedQuestions || {
        score: sc.storyBasedQuestions,
        evidence: [],
        explanation: "",
      },
      resistingSolutioning: dimensionEvidence.resistingSolutioning || {
        score: sc.resistingSolutioning,
        evidence: [],
        explanation: "",
      },
      followingEmotionalCues: dimensionEvidence.followingEmotionalCues || {
        score: sc.followingEmotionalCues,
        evidence: [],
        explanation: "",
      },
      uncoveringLatentNeeds: dimensionEvidence.uncoveringLatentNeeds || {
        score: sc.uncoveringLatentNeeds,
        evidence: [],
        explanation: "",
      },
      questionNeutrality: dimensionEvidence.questionNeutrality || {
        score: sc.questionNeutrality,
        evidence: [],
        explanation: "",
      },
      listeningAndBuilding: dimensionEvidence.listeningAndBuilding || {
        score: sc.listeningAndBuilding,
        evidence: [],
        explanation: "",
      },
    },
    highlightedMoments: highlightedMoments || [],
    personaReveal: personaRevealData || {
      persona: interviewSession.persona as unknown as Persona,
      annotations: [],
    },
  };

  return (
    <div className="container mx-auto max-w-4xl px-4 py-8">
      {/* Navigation */}
      <div className="mb-6 flex items-center justify-between">
        <Link href="/dashboard">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Dashboard
          </Button>
        </Link>
        <Link href="/session/new">
          <Button size="sm">
            <Plus className="mr-2 h-4 w-4" />
            New Session
          </Button>
        </Link>
      </div>

      <h1 className="mb-8 text-3xl font-bold">Interview Debrief</h1>

      <div className="space-y-8">
        <Scorecard scorecard={scorecardData} />
        {personaRevealData.persona.featureRequest && (
          <RequestVsNeed
            scenario={personaRevealData.persona.featureRequest}
            personaFirstName={personaRevealData.persona.name.split(" ")[0]}
            reframe={interviewSession.reframe}
          />
        )}
        <HighlightedMoments moments={scorecardData.highlightedMoments} />
        <PersonaReveal
          persona={scorecardData.personaReveal.persona}
          annotations={scorecardData.personaReveal.annotations}
          imageUrl={personaImageUrl}
        />
      </div>
    </div>
  );
}
