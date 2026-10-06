import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { generateStructuredResponse } from "@/lib/claude/client";
import { buildScoringPrompt } from "@/lib/claude/scoring-prompt";
import { scorecardSchema } from "@/lib/claude/schemas";
import {
  applyDepthGuardrail,
  measureInterviewDepth,
} from "@/lib/scoring/interview-depth";
import type { Persona } from "@/types/session";
import type { ScorecardData } from "@/types/scoring";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    const interviewSession = await prisma.interviewSession.findUnique({
      where: { id, userId: session.user.id },
      include: { messages: { orderBy: { timestamp: "asc" } } },
    });

    if (!interviewSession) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    if (interviewSession.status === "COMPLETED") {
      return NextResponse.json(
        { error: "Session already debriefed" },
        { status: 400 }
      );
    }

    if (interviewSession.messages.length < 2) {
      return NextResponse.json(
        { error: "Need at least one exchange before debriefing" },
        { status: 400 }
      );
    }

    const persona = interviewSession.persona as unknown as Persona;
    const transcript = interviewSession.messages.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    // Generate scoring via Claude, then enforce the depth cap deterministically
    const depth = measureInterviewDepth(transcript);
    const { system, user } = buildScoringPrompt(persona, transcript, depth);
    const rawResult = await generateStructuredResponse<
      Omit<ScorecardData, "id">
    >(system, user, scorecardSchema, {
      workload: "scoring",
      effort: "medium",
    });
    const scoringResult = applyDepthGuardrail(rawResult, depth);

    // Save scorecard
    const scorecard = await prisma.scorecard.create({
      data: {
        sessionId: id,
        overallScore: scoringResult.overallScore,
        narrativeSummary: scoringResult.narrativeSummary,
        storyBasedQuestions: scoringResult.dimensions.storyBasedQuestions.score,
        resistingSolutioning:
          scoringResult.dimensions.resistingSolutioning.score,
        followingEmotionalCues:
          scoringResult.dimensions.followingEmotionalCues.score,
        uncoveringLatentNeeds:
          scoringResult.dimensions.uncoveringLatentNeeds.score,
        questionNeutrality: scoringResult.dimensions.questionNeutrality.score,
        listeningAndBuilding:
          scoringResult.dimensions.listeningAndBuilding.score,
        dimensionEvidence: JSON.parse(JSON.stringify(scoringResult.dimensions)),
        highlightedMoments: JSON.parse(JSON.stringify(scoringResult.highlightedMoments)),
        personaReveal: JSON.parse(JSON.stringify(scoringResult.personaReveal)),
      },
    });

    // Update session status
    await prisma.interviewSession.update({
      where: { id },
      data: {
        status: "COMPLETED",
        endedAt: new Date(),
      },
    });

    return NextResponse.json({
      scorecard: {
        id: scorecard.id,
        ...scoringResult,
      },
    });
  } catch (error) {
    console.error("Debrief error:", error);
    return NextResponse.json(
      { error: "Failed to generate debrief" },
      { status: 500 }
    );
  }
}
