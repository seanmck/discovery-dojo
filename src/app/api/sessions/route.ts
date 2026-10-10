import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { generateStructuredResponse } from "@/lib/claude/client";
import {
  buildFeatureRequestPersonaPrompt,
  buildPersonaGenerationPrompt,
} from "@/lib/claude/persona-prompt";
import { personaSchema } from "@/lib/claude/schemas";
import { generateFeatureRequestPersona } from "@/lib/claude/feature-request";
import { generateEscalation } from "@/lib/escalation/generate";
import { savePortraitInBackground, withMatchedVoice } from "@/lib/session-setup";
import { z } from "zod";
import {
  TIMED_DURATION_MINUTES,
  type Persona,
  type Difficulty,
} from "@/types/session";

const createSessionSchema = z
  .object({
    scenario: z
      .enum(["DISCOVERY", "ESCALATION", "FEATURE_REQUEST"])
      .default("DISCOVERY"),
    contextSeed: z.string().trim(),
    difficulty: z.enum(["FRIENDLY", "REALISTIC", "TOUGH"]),
    mode: z.enum(["TEXT", "AUDIO", "VIDEO"]),
    timed: z.boolean().default(false),
    /** ESCALATION only: who the interviewer is on the call. */
    role: z
      .enum(["PRODUCT_MANAGER", "ENGINEERING_MANAGER", "ACCOUNT_EXECUTIVE"])
      .default("PRODUCT_MANAGER"),
    /** FEATURE_REQUEST only: a request the PM keeps hearing, to practice against. */
    featureRequest: z.string().trim().max(200).optional(),
  })
  .superRefine((value, ctx) => {
    // An escalation seed can be just a product name ("Azure VM Scale Sets").
    const min = value.scenario === "ESCALATION" ? 3 : 10;
    if (value.contextSeed.length < min) {
      ctx.addIssue({
        code: "custom",
        path: ["contextSeed"],
        message:
          value.scenario === "ESCALATION"
            ? "Name a product or describe the incident"
            : "Context seed must be at least 10 characters",
      });
    }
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

    const { scenario, contextSeed, difficulty, mode, timed, role, featureRequest } =
      parsed.data;

    // Reject disabled modes
    if (mode === "AUDIO" && process.env.ENABLE_AUDIO_MODE !== "true") {
      return NextResponse.json({ error: "Audio mode is not enabled" }, { status: 400 });
    }
    if (mode === "VIDEO" && process.env.ENABLE_VIDEO_MODE !== "true") {
      return NextResponse.json({ error: "Video mode is not enabled" }, { status: 400 });
    }

    if (scenario === "ESCALATION") {
      const generated = await generateEscalation(contextSeed, role, difficulty);
      const persona = await withMatchedVoice(generated.persona, mode);

      // The call starts from the brief page, once the interviewer has read
      // (and possibly edited) the brief.
      const interviewSession = await prisma.interviewSession.create({
        data: {
          userId: session.user.id,
          scenario,
          contextSeed,
          difficulty,
          mode,
          durationMinutes: timed ? TIMED_DURATION_MINUTES : null,
          status: "SETUP",
          persona: JSON.parse(JSON.stringify(persona)),
          brief: JSON.parse(JSON.stringify(generated.brief)),
        },
      });
      savePortraitInBackground(interviewSession.id, persona);
      return NextResponse.json({ id: interviewSession.id }, { status: 201 });
    }

    // Generate persona via Claude
    const isFeatureRequest = scenario === "FEATURE_REQUEST";
    const { system, user, gender } = isFeatureRequest
      ? buildFeatureRequestPersonaPrompt(
          contextSeed,
          difficulty as Difficulty,
          featureRequest || undefined
        )
      : buildPersonaGenerationPrompt(contextSeed, difficulty as Difficulty);
    const generated = isFeatureRequest
      ? (await generateFeatureRequestPersona(system, user)).persona
      : await generateStructuredResponse<Persona>(system, user, personaSchema, {
          maxTokens: 4096,
          workload: "persona",
          effort: "medium",
        });
    const persona = await withMatchedVoice({ ...generated, gender }, mode);

    // A feature-request customer opens by asking for their feature.
    const greeting =
      persona.featureRequest?.openingLine ??
      `Hi, I'm ${persona.name}. I'm ${persona.occupation} at ${persona.company}. What did you want to chat about?`;

    // Create the session with a persisted greeting so voice interviews begin
    // like a conversation instead of waiting for the interviewer to speak first.
    const interviewSession = await prisma.interviewSession.create({
      data: {
        userId: session.user.id,
        scenario,
        contextSeed,
        difficulty,
        mode,
        durationMinutes: timed ? TIMED_DURATION_MINUTES : null,
        status: "ACTIVE",
        persona: JSON.parse(JSON.stringify(persona)),
        startedAt: new Date(),
        messages: {
          create: {
            role: "ASSISTANT",
            content: greeting,
          },
        },
      },
    });

    savePortraitInBackground(interviewSession.id, persona);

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
        scenario: s.scenario,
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
