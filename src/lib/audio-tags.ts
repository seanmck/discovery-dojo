// ElevenLabs audio tags ([sighs], [laughs softly], ...) are delivery cues for
// the voice, not words. Stored messages keep them so TTS can use them; strip
// them anywhere the text is shown or quoted.
const COMPLETE_TAG = /[ \t]*\[[^\[\]\n]{1,60}\][ \t]*/g;
// While a reply is streaming, a tag can arrive half-written ("[sig").
const TRAILING_PARTIAL_TAG = /[ \t]*\[[^\[\]\n]{0,60}$/;

export function stripAudioTags(text: string): string {
  return text
    .replace(COMPLETE_TAG, " ")
    .replace(TRAILING_PARTIAL_TAG, "")
    .replace(/ +([,.!?;:…])/g, "$1")
    .replace(/^ +| +$/gm, "");
}

/** Display text for a transcript message; only persona replies carry tags. */
export function displayContent(message: {
  role: string;
  content: string;
}): string {
  return message.role === "ASSISTANT"
    ? stripAudioTags(message.content)
    : message.content;
}
