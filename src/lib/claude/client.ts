import Anthropic from "@anthropic-ai/sdk";

const globalForClaude = globalThis as unknown as {
  claude: Anthropic | undefined;
};

export const claude =
  globalForClaude.claude ??
  new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

if (process.env.NODE_ENV !== "production") globalForClaude.claude = claude;

export async function generateStructuredResponse<T>(
  systemPrompt: string,
  userMessage: string
): Promise<T> {
  const response = await claude.messages.create({
    model: "claude-sonnet-4-5-20250929",
    max_tokens: 4096,
    system: systemPrompt,
    messages: [{ role: "user", content: userMessage }],
  });

  const text =
    response.content[0].type === "text" ? response.content[0].text : "";

  // Extract JSON object from response, stripping any markdown/prose wrapping
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    throw new Error(`No JSON object found in response: ${text.slice(0, 200)}`);
  }
  const jsonStr = text.slice(start, end + 1);

  return JSON.parse(jsonStr) as T;
}

export async function generateConversationResponse(
  systemPrompt: string,
  messages: Array<{ role: "user" | "assistant"; content: string }>
): Promise<string> {
  const response = await claude.messages.create({
    model: "claude-sonnet-4-5-20250929",
    max_tokens: 1024,
    system: systemPrompt,
    messages,
  });

  return response.content[0].type === "text" ? response.content[0].text : "";
}
