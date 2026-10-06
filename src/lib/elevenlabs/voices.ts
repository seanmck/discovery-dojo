import { prisma } from "@/lib/db";
import type { Persona, PersonaGender } from "@/types/session";
import { elevenLabsFetch, isElevenLabsTTSEnabled } from "./client";

type VoiceAge = "young" | "middle_aged" | "old";

interface SharedVoice {
  voice_id: string;
  descriptive?: string | null;
  accent?: string | null;
}

// A wider pool gives the selector more accents and voices to vary between.
const CANDIDATE_POOL_SIZE = 50;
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

function preferredVoiceAge(age: number): VoiceAge {
  const personaAge = voiceAgeFor(age);
  const roll = Math.random();
  if (personaAge === "young") return roll < 0.8 ? "young" : "middle_aged";
  if (personaAge === "old") return roll < 0.8 ? "old" : "middle_aged";
  if (roll < 0.2) return "young";
  return roll < 0.8 ? "middle_aged" : "old";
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

/** Library voices matching gender + a preferred age band, relaxing filters as needed. */
async function findCandidates(
  gender: PersonaGender | undefined,
  age: VoiceAge,
  accent?: string,
): Promise<SharedVoice[]> {
  const cacheKey = `${gender ?? "any"}:${age}:${accent ?? "any"}`;
  const cached = candidateCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.voices;

  // Keep the accent through the age relaxation; only drop it as a last resort.
  const attempts = [
    ...(accent
      ? [
          { gender, age, accent, use_cases: "conversational" },
          { gender, age, accent },
          { gender, accent },
        ]
      : []),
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

function pickVoiceWithAccentVariation(
  voices: SharedVoice[],
  accent?: string,
): SharedVoice {
  // The persona's upbringing already decided the accent; just vary the voice.
  const matching = accent
    ? voices.filter((v) => v.accent?.trim().toLowerCase() === accent)
    : [];
  if (matching.length > 0) {
    return matching[Math.floor(Math.random() * matching.length)];
  }

  const byAccent = new Map<string, SharedVoice[]>();
  for (const voice of voices) {
    const accent = voice.accent?.trim().toLowerCase();
    if (!accent) continue;
    const group = byAccent.get(accent) ?? [];
    group.push(voice);
    byAccent.set(accent, group);
  }

  // Choose between accents evenly, then between voices within that accent.
  const accents = [...byAccent.values()];
  const pool =
    accents.length > 1
      ? accents[Math.floor(Math.random() * accents.length)]
      : voices;
  return pool[Math.floor(Math.random() * pool.length)];
}

/**
 * Picks an ElevenLabs library voice for a persona: filtered by gender and age,
 * with some age-band variation and even sampling across available accents.
 * Matching descriptive labels are preferred. Returns the configured default
 * (or null) if nothing matches.
 */
export async function selectElevenLabsVoice(
  persona: Persona,
): Promise<string | null> {
  const gender = persona.gender ?? OPENAI_VOICE_GENDERS[persona.voiceId];
  const accent = persona.voiceAccent?.trim().toLowerCase();
  const candidates = await findCandidates(
    gender,
    preferredVoiceAge(persona.age),
    accent,
  );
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
  return pickVoiceWithAccentVariation(pool, accent).voice_id;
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
