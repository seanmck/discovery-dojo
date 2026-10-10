import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import type { Persona } from "@/types/session";

/** Starts an escalation call: the customer says their opening line. */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const interviewSession = await prisma.interviewSession.findUnique({
    where: { id, userId: session.user.id },
    select: { scenario: true, status: true, persona: true },
  });
  if (!interviewSession || interviewSession.scenario !== "ESCALATION") {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  const details = (interviewSession.persona as unknown as Persona).escalation;
  if (!details) {
    return NextResponse.json({ error: "Session has no customer" }, { status: 500 });
  }

  // Conditional on SETUP so a double click can't start the call twice.
  const { count } = await prisma.interviewSession.updateMany({
    where: { id, userId: session.user.id, status: "SETUP" },
    data: { status: "ACTIVE", startedAt: new Date() },
  });
  if (count === 1) {
    await prisma.message.create({
      data: {
        sessionId: id,
        role: "ASSISTANT",
        content: details.openingLine,
        temperature: details.openingTemperature,
      },
    });
  }

  return NextResponse.json({ ok: true });
}
