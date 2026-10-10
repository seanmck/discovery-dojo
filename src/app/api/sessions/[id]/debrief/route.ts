import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { generateStructuredResponse } from "@/lib/claude/client";
import { buildScoringPrompt } from "@/lib/claude/scoring-prompt";
import { displayContent } from "@/lib/audio-tags";
import {
  featureRequestScorecardSchema,
  scorecardSchema,
} from "@/lib/claude/schemas";
import {
  applyDepthToScores,
  scoreDepth,
  type RawDepthJudgement,
} from "@/lib/scoring/depth";
import { scoreEscalationCall } from "@/lib/escalation/score";
import type { Mode, Persona } from "@/types/session";
import type { EscalationBrief } from "@/types/escalation";
import type { ScorecardData } from "@/types/scoring";
import { z } from "zod";

// Only feature-request interviews send a body: the PM's closing statement of
// what the customer actually needs.
const debriefSchema = z.object({
  reframe: z.string().trim().max(2000).optional(),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    const parsed = debriefSchema.safeParse(
      await request.json().catch(() => ({}))
    );
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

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
    const reframe = persona.featureRequest ? parsed.data.reframe || null : null;
    const transcript = interviewSession.messages.map((m) => ({
      role: m.role,
      // Tags are voice cues; keep them out of the scorer's evidence quotes.
      content: displayContent(m),
      timestamp: m.timestamp,
      temperature: m.temperature,
    }));
    const endedAt = new Date();
    const startedAt = interviewSession.startedAt ?? interviewSession.createdAt;
    // Null means untimed (also true of sessions created before timing existed).
    const allottedMinutes = interviewSession.durationMinutes;
    const mode = interviewSession.mode as Mode;

    if (interviewSession.scenario === "ESCALATION") {
      const result = await scoreEscalationCall({
        persona,
        brief: interviewSession.brief as unknown as EscalationBrief,
        transcript,
        startedAt,
        endedAt,
        allottedMinutes,
        mode,
      });
      const scorecard = await prisma.scorecard.create({
        data: {
          sessionId: id,
          overallScore: result.overallScore,
          narrativeSummary: result.narrativeSummary,
          dimensionEvidence: JSON.parse(JSON.stringify(result.dimensions)),
          highlightedMoments: JSON.parse(JSON.stringify(result.highlightedMoments)),
          personaReveal: JSON.parse(JSON.stringify(result.personaReveal)),
          depthAssessment: JSON.parse(JSON.stringify(result.depth)),
          scenarioAssessment: JSON.parse(JSON.stringify(result.assessment)),
        },
      });
      await prisma.interviewSession.update({
        where: { id },
        data: { status: "COMPLETED", endedAt },
      });
      return NextResponse.json({ scorecard: { id: scorecard.id, ...result } });
    }

    // Claude judges technique and which depth layers were reached; the depth
    // score, technique ceiling and overall score are computed here.
    const { system, user } = buildScoringPrompt(
      persona,
      transcript,
      { startedAt, allottedMinutes, mode },
      reframe
    );
    const {
      depth: depthJudgement,
      personaAnnotations,
      ...rawResult
    } =
      await generateStructuredResponse<
        Omit<ScorecardData, "id" | "depth" | "personaReveal"> & {
          depth: RawDepthJudgement;
          personaAnnotations: string[];
        }
      >(
        system,
        user,
        persona.featureRequest ? featureRequestScorecardSchema : scorecardSchema,
        { workload: "scoring", effort: "medium" }
      );
    const depth = scoreDepth(
      depthJudgement,
      persona.hiddenNeeds.length,
      allottedMinutes,
      mode,
      Math.min(
        (endedAt.getTime() - startedAt.getTime()) / 1000,
        allottedMinutes === null ? Infinity : allottedMinutes * 60
      )
    );
    const scoringResult = {
      ...applyDepthToScores(rawResult, depth),
      depth,
      personaReveal: { persona, annotations: personaAnnotations },
    };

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
        depthAssessment: JSON.parse(JSON.stringify(depth)),
      },
    });

    // Update session status
    await prisma.interviewSession.update({
      where: { id },
      data: {
        status: "COMPLETED",
        endedAt,
        reframe,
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
