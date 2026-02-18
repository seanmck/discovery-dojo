import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";

const LIVEAVATAR_BASE = "https://api.liveavatar.com/v1";

interface Avatar {
  id: string;
  status: string;
}

/**
 * POST /api/liveavatar/token
 *
 * 1. Fetches the public avatar pool and picks a random ACTIVE avatar
 * 2. Exchanges the server-side LIVEAVATAR_API_KEY for a session token
 *
 * The client-side SDK handles calling /sessions/start and connecting
 * to LiveKit + WebSocket, so we only return the session_token here.
 *
 * Returns 503 when the key isn't configured so the client can degrade
 * gracefully to the stub avatar + browser TTS.
 */
export async function POST() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const apiKey = process.env.LIVEAVATAR_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "LiveAvatar API key not configured" },
      { status: 503 }
    );
  }

  try {
    // 1. Fetch available avatars and pick one at random
    const avatarsRes = await fetch(`${LIVEAVATAR_BASE}/avatars/public`);
    if (!avatarsRes.ok) {
      const body = await avatarsRes.text();
      console.error(`[LiveAvatar] Avatars API error ${avatarsRes.status}: ${body}`);
      return NextResponse.json(
        { error: "Failed to fetch avatars" },
        { status: 502 }
      );
    }

    const avatarsData = await avatarsRes.json();
    const results: Avatar[] = avatarsData.data?.results ?? avatarsData.data ?? [];
    const activeAvatars = results.filter((a) => a.status === "ACTIVE");

    if (activeAvatars.length === 0) {
      console.error("[LiveAvatar] No active avatars available");
      return NextResponse.json(
        { error: "No active avatars available" },
        { status: 502 }
      );
    }

    const avatar = activeAvatars[Math.floor(Math.random() * activeAvatars.length)];

    // 2. Get a session token
    const tokenRes = await fetch(`${LIVEAVATAR_BASE}/sessions/token`, {
      method: "POST",
      headers: {
        "X-API-KEY": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ mode: "FULL", avatar_id: avatar.id }),
    });

    if (!tokenRes.ok) {
      const body = await tokenRes.text();
      console.error(`[LiveAvatar] Token API error ${tokenRes.status}: ${body}`);
      return NextResponse.json(
        { error: "Failed to create LiveAvatar token" },
        { status: 502 }
      );
    }

    const tokenData = await tokenRes.json();
    const sessionToken: string =
      tokenData.data?.session_token ?? tokenData.session_token;

    if (!sessionToken) {
      console.error("[LiveAvatar] No session_token in response:", tokenData);
      return NextResponse.json(
        { error: "Unexpected token response" },
        { status: 502 }
      );
    }

    return NextResponse.json({ token: sessionToken });
  } catch (err) {
    console.error("[LiveAvatar] Token setup failed:", err);
    return NextResponse.json(
      { error: "LiveAvatar service unavailable" },
      { status: 502 }
    );
  }
}
