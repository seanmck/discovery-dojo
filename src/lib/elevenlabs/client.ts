const API_BASE_URL = "https://api.elevenlabs.io";

export function isElevenLabsTTSEnabled(): boolean {
  return process.env.TTS_PROVIDER === "elevenlabs";
}

/**
 * Calls the ElevenLabs REST API. Returns null when no API key is configured so
 * callers can degrade (no voice) instead of failing the request outright.
 */
export async function elevenLabsFetch(
  path: string,
  init: RequestInit & { timeoutMs?: number } = {},
): Promise<Response | null> {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) return null;

  const { timeoutMs = 15_000, headers, ...rest } = init;
  return fetch(`${API_BASE_URL}${path}`, {
    ...rest,
    headers: { ...headers, "xi-api-key": apiKey },
    signal: AbortSignal.timeout(timeoutMs),
  });
}
