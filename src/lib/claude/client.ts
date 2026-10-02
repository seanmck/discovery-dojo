import Anthropic from "@anthropic-ai/sdk";

type ClaudeWorkload = "conversation" | "persona" | "scoring";

const DEFAULT_MODEL = "claude-sonnet-5-5";

function getModel(workload: ClaudeWorkload): string {
  const workloadVariable = {
    conversation: process.env.CLAUDE_CONVERSATION_MODEL,
    persona: process.env.CLAUDE_PERSONA_MODEL,
    scoring: process.env.CLAUDE_SCORING_MODEL,
  }[workload];

  return workloadVariable ?? process.env.CLAUDE_MODEL ?? DEFAULT_MODEL;
}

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
  options?: {
    maxTokens?: number;
    workload?: Exclude<ClaudeWorkload, "conversation">;
    effort?: "low" | "medium" | "high";
  }
): Promise<T> {
  const response = await claude.messages.create({
    model: getModel(options?.workload ?? "persona"),
    max_tokens: options?.maxTokens ?? 16384,
    system: [
      {
        type: "text",
        text: systemPrompt,
        cache_control: { type: "ephemeral" },
      },
    ],
    messages: [{ role: "user", content: userMessage }],
    output_config: { effort: options?.effort ?? "medium" },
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

export function streamConversationResponse(
  systemPrompt: string,
  messages: Array<{ role: "user" | "assistant"; content: string }>,
  signal?: AbortSignal,
) {
  return claude.messages.stream(
    {
    model: getModel("conversation"),
    max_tokens: 1024,
    system: [
      {
        type: "text",
        text: systemPrompt,
        cache_control: { type: "ephemeral" },
      },
    ],
    messages,
    output_config: { effort: "low" },
    },
    { signal },
  );
}
