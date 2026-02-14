import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";

/**
 * POST /api/heygen/token
 *
 * Exchanges the server-side HEYGEN_API_KEY for a short-lived streaming
 * session token.  Returns 503 when the key isn't configured so the
 * client can degrade gracefully to the stub avatar + browser TTS.
 */
export async function POST() {
  // Auth gate — same as other session routes
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const apiKey = process.env.HEYGEN_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "HeyGen API key not configured" },
      { status: 503 }
    );
  }

  try {
    const res = await fetch("https://api.heygen.com/v1/streaming.create_token", {
      method: "POST",
      headers: { "x-api-key": apiKey },
    });

    if (!res.ok) {
      const body = await res.text();
      console.error(`[HeyGen] Token API error ${res.status}: ${body}`);
      return NextResponse.json(
        { error: "Failed to create HeyGen token" },
        { status: 502 }
      );
    }

    const { data } = await res.json();
    return NextResponse.json({ token: data.token });
  } catch (err) {
    console.error("[HeyGen] Token fetch failed:", err);
    return NextResponse.json(
      { error: "HeyGen service unavailable" },
      { status: 502 }
    );
  }
}
