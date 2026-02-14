import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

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
