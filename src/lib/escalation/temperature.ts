export function clampTemperature(value: number): number {
  return Math.min(5, Math.max(1, Math.round(value)));
}

// The persona opens each reply with "{T:n}", its temperature after hearing the
// interviewer. The marker is stripped before the text is shown or voiced.
const MARKER = /^\s*\{T:\s*([1-5])\s*\}\s*/;
const MAX_MARKER_LENGTH = 12;

/**
 * Strips the temperature marker from a streamed reply. Text is held back only
 * until it's clear whether the reply starts with a marker.
 */
export class TemperatureMarkerFilter {
  temperature: number | null = null;
  private pending = "";
  private resolved = false;

  /** Returns the text that can be emitted now. */
  push(delta: string): string {
    if (this.resolved) return delta;
    this.pending += delta;
    const match = this.pending.match(MARKER);
    // A marker followed by text is complete; whitespace alone may precede more.
    if (match && match[0].length < this.pending.length) {
      return this.resolve(match);
    }
    const trimmed = this.pending.trimStart();
    const couldBeMarker =
      trimmed === "" ||
      ("{T:".startsWith(trimmed.slice(0, 3)) &&
        trimmed.length <= MAX_MARKER_LENGTH);
    if (!couldBeMarker) return this.resolve(null);
    return "";
  }

  /** Call when the reply ends; returns anything still held back. */
  flush(): string {
    if (this.resolved) return "";
    return this.resolve(this.pending.match(MARKER));
  }

  private resolve(match: RegExpMatchArray | null): string {
    this.resolved = true;
    const text = match ? this.pending.slice(match[0].length) : this.pending;
    if (match) this.temperature = Number(match[1]);
    this.pending = "";
    return text;
  }
}

/** Removes a marker from a complete reply. */
export function stripTemperatureMarker(text: string): {
  text: string;
  temperature: number | null;
} {
  const filter = new TemperatureMarkerFilter();
  const out = filter.push(text) + filter.flush();
  return { text: out, temperature: filter.temperature };
}
