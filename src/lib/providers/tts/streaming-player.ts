import { VOICE_STREAM_SAMPLE_RATE, type VoiceAlignment } from "@/lib/voice-stream";

// Plays a reply's voice as it streams in from the message route: each PCM
// chunk is scheduled back-to-back on a Web Audio clock, so there are no gaps
// between chunks and nothing to decode. Character timings that arrive with
// the audio drive sentence-by-sentence captions.

// The first chunks are only tens of ms long; a small lead keeps the next one
// from arriving after the previous one has finished playing.
const START_LEAD_S = 0.12;
const RESCHEDULE_LEAD_S = 0.03;
/** How long audio may stay blocked by autoplay policy before we say so. */
const BLOCKED_AFTER_MS = 1500;

interface PlayerCallbacks {
  onSpeakingChange: (speaking: boolean) => void;
  /** The browser won't start audio until the user interacts with the page. */
  onBlocked: () => void;
}

export class StreamingSpeechPlayer {
  private callbacks: PlayerCallbacks;
  private context: AudioContext | null = null;
  private sources = new Set<AudioBufferSourceNode>();
  private nextStart = 0;
  private ended = true;
  private speaking = false;
  /** A trailing odd byte if a chunk ever splits a 16-bit sample. */
  private carry: Uint8Array | null = null;
  /** Voiced text so far, with each character's start on the audio clock. */
  private spoken = "";
  private spokenAt: number[] = [];

  constructor(callbacks: PlayerCallbacks) {
    this.callbacks = callbacks;
  }

  /** Starts a new reply, replacing anything still playing. */
  begin(): void {
    this.stop();
    this.ended = false;
    const context = this.unlock();
    if (context?.state === "suspended") {
      setTimeout(() => {
        if (context.state === "suspended") this.callbacks.onBlocked();
      }, BLOCKED_AFTER_MS);
    }
  }

  /**
   * Creates or resumes the audio context. Call from a user gesture (click,
   * key press) so autoplay policy lets it run.
   */
  unlock(): AudioContext | null {
    const context = this.ensureContext();
    if (context?.state === "suspended") void context.resume().catch(() => {});
    return context;
  }

  push(base64Audio: string, alignment?: VoiceAlignment): void {
    const context = this.context;
    if (this.ended || !context) return;

    const samples = this.decode(base64Audio);
    if (samples.length === 0) return;

    const buffer = context.createBuffer(
      1,
      samples.length,
      VOICE_STREAM_SAMPLE_RATE,
    );
    buffer.getChannelData(0).set(samples);

    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);

    // After an underrun (or for the first chunk), restart slightly ahead of now.
    const lead = this.sources.size === 0 ? START_LEAD_S : RESCHEDULE_LEAD_S;
    const startAt = Math.max(this.nextStart, context.currentTime + lead);
    source.start(startAt);
    this.nextStart = startAt + buffer.duration;

    this.sources.add(source);
    source.onended = () => {
      this.sources.delete(source);
      this.settle();
    };

    if (alignment) {
      alignment.chars.forEach((char, index) => {
        this.spoken += char;
        this.spokenAt.push(startAt + (alignment.startMs[index] ?? 0) / 1000);
      });
    }

    if (!this.speaking) {
      this.speaking = true;
      this.callbacks.onSpeakingChange(true);
    }
  }

  /** No more audio is coming for this reply; finish what's scheduled. */
  end(): void {
    this.ended = true;
    this.settle();
  }

  stop(): void {
    for (const source of this.sources) {
      source.onended = null;
      try {
        source.stop();
      } catch {
        // Already stopped.
      }
    }
    this.sources.clear();
    this.ended = true;
    this.nextStart = 0;
    this.carry = null;
    this.spoken = "";
    this.spokenAt = [];
    this.setIdle();
  }

  /** The sentence being spoken right now, for captions. */
  caption(): string {
    const context = this.context;
    if (!context || !this.speaking || this.spokenAt.length === 0) return "";

    const now = context.currentTime;
    let index = -1;
    for (let i = 0; i < this.spokenAt.length && this.spokenAt[i] <= now; i++) {
      index = i;
    }
    if (index < 0) return "";

    const text = this.spoken;
    let start = index;
    while (start > 0 && !isSentenceEnd(text, start - 1)) start--;
    let end = index;
    while (end < text.length - 1 && !isSentenceEnd(text, end)) end++;
    let sentence = text.slice(start, end + 1);
    // Timings can arrive mid-word; hold back a half-received last word.
    if (end === text.length - 1 && !/[\s.!?,;:…—]$/.test(sentence)) {
      sentence = sentence.slice(0, sentence.search(/\S+$/));
    }
    return sentence.trim();
  }

  dispose(): void {
    this.stop();
    void this.context?.close();
    this.context = null;
  }

  private ensureContext(): AudioContext | null {
    if (this.context) return this.context;
    if (typeof window === "undefined" || !("AudioContext" in window)) {
      return null;
    }
    this.context = new AudioContext();
    return this.context;
  }

  private decode(base64Audio: string): Float32Array {
    const binary = atob(base64Audio);
    let bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

    if (this.carry) {
      const joined = new Uint8Array(this.carry.length + bytes.length);
      joined.set(this.carry);
      joined.set(bytes, this.carry.length);
      bytes = joined;
      this.carry = null;
    }
    if (bytes.length % 2 === 1) {
      this.carry = bytes.slice(-1);
      bytes = bytes.slice(0, -1);
    }

    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const samples = new Float32Array(bytes.length / 2);
    for (let i = 0; i < samples.length; i++) {
      samples[i] = view.getInt16(i * 2, true) / 0x8000;
    }
    return samples;
  }

  private settle(): void {
    if (this.ended && this.sources.size === 0) this.setIdle();
  }

  private setIdle(): void {
    if (!this.speaking) return;
    this.speaking = false;
    this.callbacks.onSpeakingChange(false);
  }
}

/** A sentence ends at . ! or ? followed by whitespace. */
function isSentenceEnd(text: string, index: number): boolean {
  if (!/[.!?]/.test(text[index]) || !/\s/.test(text[index + 1] ?? "")) {
    return false;
  }
  // A "..." trails off mid-thought rather than ending the sentence.
  return !(text[index] === "." && text[index - 1] === ".");
}
