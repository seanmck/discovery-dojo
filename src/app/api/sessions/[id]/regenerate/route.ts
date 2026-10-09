import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { generateEscalation } from "@/lib/escalation/generate";
import { savePortraitInBackground, withMatchedVoice } from "@/lib/session-setup";
import type { Difficulty, Mode } from "@/types/session";
import type { EscalationBrief } from "@/types/escalation";

/** Generates a new incident, brief and customer from the same seed. */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const interviewSession = await prisma.interviewSession.findUnique({
      where: { id, userId: session.user.id },
      select: {
        scenario: true,
        status: true,
        contextSeed: true,
        difficulty: true,
        mode: true,
        brief: true,
      },
    });
    if (!interviewSession || interviewSession.scenario !== "ESCALATION") {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }
    if (interviewSession.status !== "SETUP") {
      return NextResponse.json(
        { error: "The call has already started" },
        { status: 400 },
      );
    }

    const { role } = interviewSession.brief as unknown as EscalationBrief;
    const generated = await generateEscalation(
      interviewSession.contextSeed,
      role,
      interviewSession.difficulty as Difficulty,
    );
    const persona = await withMatchedVoice(
      generated.persona,
      interviewSession.mode as Mode,
    );

    await prisma.interviewSession.update({
      where: { id },
      data: {
        persona: JSON.parse(JSON.stringify(persona)),
        brief: JSON.parse(JSON.stringify(generated.brief)),
        personaImage: null,
        personaImageType: null,
      },
    });
    savePortraitInBackground(id, persona);

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Regenerate error:", error);
    return NextResponse.json(
      { error: "Failed to regenerate the incident" },
      { status: 500 },
    );
  }
}
