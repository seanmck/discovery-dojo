import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { InterviewView } from "@/components/session/InterviewView";
import { isElevenLabsTTSEnabled } from "@/lib/elevenlabs/client";
import { isElevenLabsStreamingEnabled } from "@/lib/elevenlabs/speech-stream";
import { ensurePersonaVoice } from "@/lib/elevenlabs/voices";
import { BriefReview } from "@/components/escalation/BriefReview";
import type { Difficulty, Mode, Persona, Scenario } from "@/types/session";
import type { EscalationBrief } from "@/types/escalation";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function SessionPage({ params }: Props) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const { id } = await params;

  const interviewSession = await prisma.interviewSession.findUnique({
    where: { id, userId: session.user.id },
    select: {
      id: true,
      scenario: true,
      brief: true,
      updatedAt: true,
      difficulty: true,
      contextSeed: true,
      mode: true,
      durationMinutes: true,
      status: true,
      persona: true,
      personaImage: true,
      startedAt: true,
      createdAt: true,
      messages: {
        orderBy: { timestamp: "asc" },
        select: {
          id: true,
          role: true,
          content: true,
          timestamp: true,
        },
      },
    },
  });

  if (!interviewSession) {
    redirect("/dashboard");
  }

  if (interviewSession.status === "COMPLETED") {
    redirect(`/session/${id}/debrief`);
  }

  const storedPersona = interviewSession.persona as unknown as Persona;
  const brief =
    interviewSession.scenario === "ESCALATION"
      ? (interviewSession.brief as unknown as EscalationBrief)
      : undefined;

  // Escalations start on the brief; the call begins when the interviewer joins.
  if (brief && interviewSession.status === "SETUP") {
    return (
      <BriefReview
        // Remount after a regenerate so local state picks up the new brief.
        key={interviewSession.updatedAt.toISOString()}
        sessionId={interviewSession.id}
        contextSeed={interviewSession.contextSeed}
        difficulty={interviewSession.difficulty as Difficulty}
        mode={interviewSession.mode as Mode}
        durationMinutes={interviewSession.durationMinutes}
        brief={brief}
        customer={{
          name: storedPersona.name,
          occupation: storedPersona.occupation,
          company: storedPersona.company,
          imageUrl: interviewSession.personaImage
            ? `/api/sessions/${id}/persona-image`
            : null,
        }}
      />
    );
  }

  const persona =
    interviewSession.mode === "TEXT"
      ? storedPersona
      : await ensurePersonaVoice(interviewSession.id, storedPersona).catch(
          (err) => {
            console.error("Persona voice selection failed:", err);
            return storedPersona;
          },
        );
  const useElevenLabs = isElevenLabsTTSEnabled();
  const personaImageUrl = interviewSession.personaImage
    ? `/api/sessions/${id}/persona-image`
    : null;

  return (
    <InterviewView
      sessionId={interviewSession.id}
      scenario={interviewSession.scenario as Scenario}
      brief={brief}
      difficulty={interviewSession.difficulty}
      contextSeed={interviewSession.contextSeed}
      startedAt={
        interviewSession.startedAt?.toISOString() ??
        interviewSession.createdAt.toISOString()
      }
      durationMinutes={interviewSession.durationMinutes}
      mode={interviewSession.mode as Mode}
      personaImageUrl={personaImageUrl}
      personaName={persona.name}
      personaOccupation={persona.occupation}
      personaCompany={persona.company}
      personaVoiceId={
        useElevenLabs ? persona.elevenLabsVoiceId : persona.voiceId
      }
      sttProvider={process.env.STT_PROVIDER}
      ttsProvider={process.env.TTS_PROVIDER}
      // TTS_VOICE and voiceInstructions are OpenAI-specific; ElevenLabs falls
      // back to ELEVENLABS_DEFAULT_VOICE_ID server-side.
      ttsVoice={useElevenLabs ? undefined : process.env.TTS_VOICE}
      // Must match the message route, which streams voice for AUDIO only.
      ttsStreaming={
        interviewSession.mode === "AUDIO" && isElevenLabsStreamingEnabled()
      }
      voiceInstructions={useElevenLabs ? undefined : persona.voiceInstructions}
      initialMessages={interviewSession.messages.map((message) => ({
        id: message.id,
        role: message.role as "USER" | "ASSISTANT",
        content: message.content,
        timestamp: message.timestamp.toISOString(),
      }))}
    />
  );
}
