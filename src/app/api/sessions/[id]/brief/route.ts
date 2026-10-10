import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { briefEditSchema } from "@/lib/escalation/brief-edit";
import type { EscalationBrief } from "@/types/escalation";

/** Saves the interviewer's edits to the brief. Only before the call starts. */
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const parsed = briefEditSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid brief", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const interviewSession = await prisma.interviewSession.findUnique({
    where: { id, userId: session.user.id },
    select: { scenario: true, status: true, brief: true },
  });
  if (!interviewSession || interviewSession.scenario !== "ESCALATION") {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }
  if (interviewSession.status !== "SETUP") {
    return NextResponse.json(
      { error: "The brief can't change once the call has started" },
      { status: 400 },
    );
  }

  const brief: EscalationBrief = {
    ...(interviewSession.brief as unknown as EscalationBrief),
    ...parsed.data,
  };
  await prisma.interviewSession.update({
    where: { id },
    data: { brief: JSON.parse(JSON.stringify(brief)) },
  });

  return NextResponse.json({ brief });
}
