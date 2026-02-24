import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { generateConversationResponse } from "@/lib/claude/client";
import { buildConversationSystemPrompt } from "@/lib/claude/conversation-prompt";
import { getOpenAIClient } from "@/lib/openai/client";
import type { Persona, Difficulty } from "@/types/session";
import { z } from "zod";

const TTS_VOICES = new Set([
  "alloy", "ash", "coral", "echo", "fable", "nova", "onyx", "sage", "shimmer",
]);

async function generateTtsAudio(
  text: string,
  voice: string | undefined,
): Promise<string | null> {
  try {
    const openai = getOpenAIClient();
    if (!openai) return null;

    const resolvedVoice = voice && TTS_VOICES.has(voice) ? voice : "coral";
    const response = await openai.audio.speech.create({
      model: "tts-1",
      voice: resolvedVoice as "coral",
      input: text,
      response_format: "mp3",
    });

    const arrayBuffer = await response.arrayBuffer();
    return Buffer.from(arrayBuffer).toString("base64");
  } catch (err) {
    console.error("[TTS prefetch] failed:", err);
    return null;
  }
}

const messageSchema = z.object({
  content: z.string().min(1, "Message cannot be empty"),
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
    const body = await request.json();
    const parsed = messageSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    // Get session with existing messages
    const interviewSession = await prisma.interviewSession.findUnique({
      where: { id, userId: session.user.id },
      include: { messages: { orderBy: { timestamp: "asc" } } },
    });

    if (!interviewSession) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    if (interviewSession.status !== "ACTIVE") {
      return NextResponse.json(
        { error: "Session is not active" },
        { status: 400 }
      );
    }

    const persona = interviewSession.persona as unknown as Persona;
    const difficulty = interviewSession.difficulty as Difficulty;

    // Save user message
    const userMessage = await prisma.message.create({
      data: {
        sessionId: id,
        role: "USER",
        content: parsed.data.content,
      },
    });

    // Build conversation history for Claude
    const conversationHistory = [
      ...interviewSession.messages.map((m) => ({
        role: m.role === "USER" ? ("user" as const) : ("assistant" as const),
        content: m.content,
      })),
      { role: "user" as const, content: parsed.data.content },
    ];

    // Get Claude's in-character response
    const systemPrompt = buildConversationSystemPrompt(persona, difficulty);
    const aiResponseText = await generateConversationResponse(
      systemPrompt,
      conversationHistory
    );

    // Save assistant message and pre-generate TTS audio in parallel.
    // This eliminates the gap between transcript display and audio playback:
    // the client receives ready-to-play audio alongside the message text.
    const wantsTts =
      (interviewSession.mode === "AUDIO" || interviewSession.mode === "VIDEO") &&
      !!getOpenAIClient();

    const [assistantMessage, ttsAudio] = await Promise.all([
      prisma.message.create({
        data: {
          sessionId: id,
          role: "ASSISTANT",
          content: aiResponseText,
        },
      }),
      wantsTts ? generateTtsAudio(aiResponseText, persona.voiceId) : null,
    ]);

    return NextResponse.json({
      userMessage: {
        id: userMessage.id,
        role: userMessage.role,
        content: userMessage.content,
        timestamp: userMessage.timestamp.toISOString(),
      },
      assistantMessage: {
        id: assistantMessage.id,
        role: assistantMessage.role,
        content: assistantMessage.content,
        timestamp: assistantMessage.timestamp.toISOString(),
      },
      ...(ttsAudio && { ttsAudio }),
    });
  } catch (error) {
    console.error("Message error:", error);
    return NextResponse.json(
      { error: "Failed to process message" },
      { status: 500 }
    );
  }
}
