import { prisma } from "@/lib/db";
import type { Persona, PersonaGender } from "@/types/session";
import { elevenLabsFetch, isElevenLabsTTSEnabled } from "./client";

type VoiceAge = "young" | "middle_aged" | "old";

interface SharedVoice {
  voice_id: string;
  descriptive?: string | null;
}

// How many of the most-used matching library voices to pick from. Picking at
// random from a pool (rather than always taking the top hit) keeps personas
// with similar profiles from all sharing one voice.
const CANDIDATE_POOL_SIZE = 20;
const SEARCH_TIMEOUT_MS = 5_000;
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

const candidateCache = new Map<
  string,
  { voices: SharedVoice[]; expiresAt: number }
>();

// Personas created before `gender` was stored only have an OpenAI voice; infer
// gender from it so they can still be matched to a library voice.
const OPENAI_VOICE_GENDERS: Record<string, PersonaGender> = {
  ash: "male",
  ballad: "male",
  cedar: "male",
  echo: "male",
  fable: "male",
  onyx: "male",
  verse: "male",
  coral: "female",
  marin: "female",
  nova: "female",
  sage: "female",
  shimmer: "female",
};

function voiceAgeFor(age: number): VoiceAge {
  if (age < 35) return "young";
  if (age < 60) return "middle_aged";
  return "old";
}

async function searchSharedVoices(
  filters: Record<string, string | undefined>,
): Promise<SharedVoice[]> {
  const params = new URLSearchParams({
    language: "en",
    sort: "usage_character_count_1y",
    page_size: String(CANDIDATE_POOL_SIZE),
    include_custom_rates: "false",
  });
  for (const [key, value] of Object.entries(filters)) {
    if (value) params.append(key, value);
  }

  try {
    const res = await elevenLabsFetch(`/v1/shared-voices?${params}`, {
      timeoutMs: SEARCH_TIMEOUT_MS,
    });
    if (!res) return [];
    if (!res.ok) {
      console.error(`[ElevenLabs] Voice search failed (${res.status})`);
      return [];
    }
    const body = (await res.json()) as { voices?: SharedVoice[] };
    return body.voices?.filter((voice) => voice.voice_id) ?? [];
  } catch (err) {
    console.error("[ElevenLabs] Voice search failed:", err);
    return [];
  }
}

/** Library voices matching gender + age, relaxing filters until something matches. */
async function findCandidates(
  gender: PersonaGender | undefined,
  age: VoiceAge,
): Promise<SharedVoice[]> {
  const cacheKey = `${gender ?? "any"}:${age}`;
  const cached = candidateCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.voices;

  const attempts = [
    { gender, age, use_cases: "conversational" },
    { gender, age },
    { gender },
  ];
  for (const filters of attempts) {
    const voices = await searchSharedVoices(filters);
    if (voices.length > 0) {
      candidateCache.set(cacheKey, {
        voices,
        expiresAt: Date.now() + CACHE_TTL_MS,
      });
      return voices;
    }
  }
  return [];
}

/**
 * Picks an ElevenLabs library voice for a persona: filtered by gender and age,
 * preferring voices whose descriptive label matches the persona's voice
 * descriptors. Returns the configured default (or null) if nothing matches.
 */
export async function selectElevenLabsVoice(
  persona: Persona,
): Promise<string | null> {
  const gender = persona.gender ?? OPENAI_VOICE_GENDERS[persona.voiceId];
  const candidates = await findCandidates(gender, voiceAgeFor(persona.age));
  if (candidates.length === 0) {
    return process.env.ELEVENLABS_DEFAULT_VOICE_ID || null;
  }

  const descriptors = new Set(
    (persona.voiceDescriptors ?? []).map((d) => d.toLowerCase()),
  );
  const preferred = candidates.filter(
    (voice) => voice.descriptive && descriptors.has(voice.descriptive.toLowerCase()),
  );
  const pool = preferred.length > 0 ? preferred : candidates;
  return pool[Math.floor(Math.random() * pool.length)].voice_id;
}

/**
 * Ensures a session's persona has an ElevenLabs voice when that provider is
 * active, persisting it so every reply in the session uses the same voice.
 * Covers sessions created before the switch (or whose lookup failed).
 */
export async function ensurePersonaVoice(
  sessionId: string,
  persona: Persona,
): Promise<Persona> {
  if (!isElevenLabsTTSEnabled() || persona.elevenLabsVoiceId) return persona;

  const elevenLabsVoiceId = await selectElevenLabsVoice(persona);
  if (!elevenLabsVoiceId) return persona;

  const updated = { ...persona, elevenLabsVoiceId };
  await prisma.interviewSession.update({
    where: { id: sessionId },
    data: { persona: JSON.parse(JSON.stringify(updated)) },
  });
  return updated;
}
