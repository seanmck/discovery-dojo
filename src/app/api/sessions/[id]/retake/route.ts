import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

/**
 * Starts a new escalation session with the same incident, brief and customer,
 * so the interviewer can take the same call again.
 */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const original = await prisma.interviewSession.findUnique({
    where: { id, userId: session.user.id },
  });
  if (!original || original.scenario !== "ESCALATION" || !original.brief) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  const retake = await prisma.interviewSession.create({
    data: {
      userId: session.user.id,
      scenario: original.scenario,
      contextSeed: original.contextSeed,
      difficulty: original.difficulty,
      mode: original.mode,
      durationMinutes: original.durationMinutes,
      status: "SETUP",
      persona: JSON.parse(JSON.stringify(original.persona)),
      brief: JSON.parse(JSON.stringify(original.brief)),
      personaImage: original.personaImage,
      personaImageType: original.personaImageType,
    },
  });

  return NextResponse.json({ id: retake.id }, { status: 201 });
}
