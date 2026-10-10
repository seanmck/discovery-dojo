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
import { generatePersonaPortrait } from "@/lib/openai/portrait";
import { isElevenLabsTTSEnabled } from "@/lib/elevenlabs/client";
import { selectElevenLabsVoice } from "@/lib/elevenlabs/voices";
import { z } from "zod";
import {
  TIMED_DURATION_MINUTES,
  type Persona,
  type Difficulty,
} from "@/types/session";

const createSessionSchema = z.object({
  scenario: z.enum(["DISCOVERY", "FEATURE_REQUEST"]).default("DISCOVERY"),
  contextSeed: z.string().min(10, "Context seed must be at least 10 characters"),
  // FEATURE_REQUEST only: a request the PM keeps hearing, to practice against.
  featureRequest: z.string().trim().max(200).optional(),
  difficulty: z.enum(["FRIENDLY", "REALISTIC", "TOUGH"]),
  mode: z.enum(["TEXT", "AUDIO", "VIDEO"]),
  timed: z.boolean().default(false),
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

    const { scenario, contextSeed, featureRequest, difficulty, mode, timed } =
      parsed.data;

    // Reject disabled modes
    if (mode === "AUDIO" && process.env.ENABLE_AUDIO_MODE !== "true") {
      return NextResponse.json({ error: "Audio mode is not enabled" }, { status: 400 });
    }
    if (mode === "VIDEO" && process.env.ENABLE_VIDEO_MODE !== "true") {
      return NextResponse.json({ error: "Video mode is not enabled" }, { status: 400 });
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
    const persona: Persona = { ...generated, gender };

    // Voice sessions on ElevenLabs need a library voice matched to the persona.
    // Best effort: if the lookup fails, the session page retries on load.
    if (mode !== "TEXT" && isElevenLabsTTSEnabled()) {
      const elevenLabsVoiceId = await selectElevenLabsVoice(persona);
      if (elevenLabsVoiceId) persona.elevenLabsVoiceId = elevenLabsVoiceId;
    }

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

    // Generate portrait in the background — updates the row when done
    generatePersonaPortrait(persona)
      .then(async (portrait) => {
        if (portrait) {
          await prisma.interviewSession.update({
            where: { id: interviewSession.id },
            data: {
              personaImage: portrait.imageBytes as Uint8Array<ArrayBuffer>,
              personaImageType: portrait.mimeType,
            },
          });
        }
      })
      .catch((err) => console.error("Background portrait generation failed:", err));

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
