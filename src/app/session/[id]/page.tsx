import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { InterviewView } from "@/components/session/InterviewView";
import type { Mode, Persona } from "@/types/session";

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
      difficulty: true,
      contextSeed: true,
      mode: true,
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

  const persona = interviewSession.persona as unknown as Persona;
  const personaImageUrl = interviewSession.personaImage
    ? `/api/sessions/${id}/persona-image`
    : null;

  return (
    <InterviewView
      sessionId={interviewSession.id}
      difficulty={interviewSession.difficulty}
      contextSeed={interviewSession.contextSeed}
      startedAt={
        interviewSession.startedAt?.toISOString() ??
        interviewSession.createdAt.toISOString()
      }
      mode={interviewSession.mode as Mode}
      personaImageUrl={personaImageUrl}
      personaName={persona.name}
      personaOccupation={persona.occupation}
      personaCompany={persona.company}
      personaVoiceId={persona.voiceId}
      ttsProvider={process.env.TTS_PROVIDER}
      ttsVoice={process.env.TTS_VOICE}
      voiceInstructions={persona.voiceInstructions}
      initialMessages={interviewSession.messages.map((message) => ({
        id: message.id,
        role: message.role as "USER" | "ASSISTANT",
        content: message.content,
        timestamp: message.timestamp.toISOString(),
      }))}
    />
  );
}
