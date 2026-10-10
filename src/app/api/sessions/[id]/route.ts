import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET(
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
      include: {
        messages: { orderBy: { timestamp: "asc" } },
        scorecard: true,
      },
    });

    if (!interviewSession) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    // Only reveal persona if session is completed
    const responseData = {
      id: interviewSession.id,
      scenario: interviewSession.scenario,
      contextSeed: interviewSession.contextSeed,
      // The interviewer's own brief; unlike the persona, it's never hidden.
      brief: interviewSession.brief,
      difficulty: interviewSession.difficulty,
      mode: interviewSession.mode,
      status: interviewSession.status,
      durationMinutes: interviewSession.durationMinutes,
      messages: interviewSession.messages.map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        timestamp: m.timestamp.toISOString(),
      })),
      scorecard: interviewSession.scorecard,
      persona:
        interviewSession.status === "COMPLETED"
          ? interviewSession.persona
          : null,
      startedAt: interviewSession.startedAt,
      endedAt: interviewSession.endedAt,
      createdAt: interviewSession.createdAt,
    };

    return NextResponse.json(responseData);
  } catch (error) {
    console.error("Session fetch error:", error);
    return NextResponse.json(
      { error: "Failed to fetch session" },
      { status: 500 }
    );
  }
}
