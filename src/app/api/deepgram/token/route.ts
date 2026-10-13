import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";

const DEEPGRAM_GRANT_URL = "https://api.deepgram.com/v1/auth/grant";

/**
 * POST /api/deepgram/token
 *
 * Exchanges the server-side DEEPGRAM_API_KEY for a short-lived (30s) JWT
 * that the browser can use to authenticate directly with Deepgram's
 * WebSocket streaming endpoint via Sec-WebSocket-Protocol: ["token", jwt].
 *
 * Returns 503 when the key is not configured so the client can degrade
 * gracefully to the browser speech recognition stub.
 */
export async function POST() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const apiKey = process.env.DEEPGRAM_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Deepgram API key not configured" },
      { status: 503 },
    );
  }

  try {
    const res = await fetch(DEEPGRAM_GRANT_URL, {
      method: "POST",
      headers: {
        Authorization: `Token ${apiKey}`,
        "Content-Type": "application/json",
      },
    });

    if (!res.ok) {
      const body = await res.text();
      console.error(`[Deepgram] Auth grant error ${res.status}: ${body}`);
      return NextResponse.json(
        { error: "Failed to generate Deepgram token" },
        { status: 502 },
      );
    }

    const data = await res.json();
    const token: string | undefined = data.access_token ?? data.token;
    if (!token) {
      console.error("[Deepgram] No token in response:", data);
      return NextResponse.json(
        { error: "Unexpected token response from Deepgram" },
        { status: 502 },
      );
    }

    return NextResponse.json({ token });
  } catch (err) {
    console.error("[Deepgram] Token request failed:", err);
    return NextResponse.json(
      { error: "Deepgram service unavailable" },
      { status: 502 },
    );
  }
}
