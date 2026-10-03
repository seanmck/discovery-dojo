import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { generatePersonaPortrait } from "@/lib/openai/portrait";
import type { Persona } from "@/types/session";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  const result = await prisma.interviewSession.findUnique({
    where: { id, userId: session.user.id },
    select: { personaImage: true, personaImageType: true },
  });

  if (!result?.personaImage) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return new Response(result.personaImage, {
    headers: {
      "Content-Type": result.personaImageType || "image/png",
      "Cache-Control": "private, immutable, max-age=31536000",
    },
  });
}

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const result = await prisma.interviewSession.findUnique({
    where: { id, userId: session.user.id },
    select: { persona: true, personaImage: true },
  });

  if (!result) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (result.personaImage) {
    return new Response(null, { status: 204 });
  }

  const portrait = await generatePersonaPortrait(
    result.persona as unknown as Persona
  );
  if (!portrait) {
    return NextResponse.json(
      { error: "Portrait generation unavailable" },
      { status: 503 }
    );
  }

  await prisma.interviewSession.update({
    where: { id },
    data: {
      personaImage: portrait.imageBytes as Uint8Array<ArrayBuffer>,
      personaImageType: portrait.mimeType,
    },
  });

  return new Response(null, { status: 201 });
}
