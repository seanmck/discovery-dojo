import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { generateStructuredResponse } from "@/lib/claude/client";
import { buildPersonaGenerationPrompt } from "@/lib/claude/persona-prompt";
import { personaSchema } from "@/lib/claude/schemas";
import { generatePersonaPortrait } from "@/lib/openai/portrait";
import { z } from "zod";
import type { Persona, Difficulty } from "@/types/session";

const createSessionSchema = z.object({
  contextSeed: z.string().min(10, "Context seed must be at least 10 characters"),
  difficulty: z.enum(["FRIENDLY", "REALISTIC", "TOUGH"]),
  mode: z.enum(["TEXT", "AUDIO", "VIDEO"]),
});

export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = createSessionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { contextSeed, difficulty, mode } = parsed.data;

    // Generate persona via Claude
    const { system, user } = buildPersonaGenerationPrompt(
      contextSeed,
      difficulty as Difficulty
    );
    const persona = await generateStructuredResponse<Persona>(system, user, personaSchema);

    // Generate portrait (non-blocking on failure)
    const portrait = await generatePersonaPortrait(persona);

    // Create interview session
    const interviewSession = await prisma.interviewSession.create({
      data: {
        userId: session.user.id,
        contextSeed,
        difficulty,
        mode,
        status: "ACTIVE",
        persona: JSON.parse(JSON.stringify(persona)),
        personaImage: (portrait?.imageBytes as Uint8Array<ArrayBuffer>) ?? null,
        personaImageType: portrait?.mimeType ?? null,
        startedAt: new Date(),
      },
    });

    return NextResponse.json(
      { id: interviewSession.id },
      { status: 201 }
    );
  } catch (error) {
    console.error("Session creation error:", error);
    return NextResponse.json(
      { error: "Failed to create session" },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const sessions = await prisma.interviewSession.findMany({
      where: { userId: session.user.id },
      include: {
        scorecard: {
          select: {
            overallScore: true,
          },
        },
        _count: {
          select: { messages: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(
      sessions.map((s) => ({
        id: s.id,
        contextSeed: s.contextSeed,
        difficulty: s.difficulty,
        mode: s.mode,
        status: s.status,
        overallScore: s.scorecard?.overallScore ?? null,
        messageCount: s._count.messages,
        startedAt: s.startedAt,
        endedAt: s.endedAt,
        createdAt: s.createdAt,
      }))
    );
  } catch (error) {
    console.error("Session list error:", error);
    return NextResponse.json(
      { error: "Failed to list sessions" },
      { status: 500 }
    );
  }
}
