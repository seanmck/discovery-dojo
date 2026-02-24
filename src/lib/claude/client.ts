import Anthropic from "@anthropic-ai/sdk";

const CLAUDE_MODEL =
  process.env.CLAUDE_MODEL ?? "claude-sonnet-4-5-20250929";

const globalForClaude = globalThis as unknown as {
  claude: Anthropic | undefined;
};

export const claude =
  globalForClaude.claude ??
  new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

if (process.env.NODE_ENV !== "production") globalForClaude.claude = claude;

export async function generateStructuredResponse<T>(
  systemPrompt: string,
  userMessage: string,
  schema: Anthropic.Tool["input_schema"],
  options?: { maxTokens?: number }
): Promise<T> {
  const response = await claude.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: options?.maxTokens ?? 16384,
    system: systemPrompt,
    messages: [{ role: "user", content: userMessage }],
    tools: [
      {
        name: "structured_output",
        description: "Return the structured result",
        input_schema: schema,
      },
    ],
    tool_choice: { type: "tool", name: "structured_output" },
  });

  const toolBlock = response.content.find((b) => b.type === "tool_use");
  if (!toolBlock || toolBlock.type !== "tool_use") {
    throw new Error("No tool use block in response");
  }

  return toolBlock.input as T;
}

export async function generateConversationResponse(
  systemPrompt: string,
  messages: Array<{ role: "user" | "assistant"; content: string }>
): Promise<string> {
  const response = await claude.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: 1024,
    system: systemPrompt,
    messages,
  });

  return response.content[0].type === "text" ? response.content[0].text : "";
}
