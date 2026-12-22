import Anthropic from "@anthropic-ai/sdk";

/** Haiku is the cheapest current model. Set CLAUDE_MODEL to use another. */
export const MODEL = process.env.CLAUDE_MODEL || "claude-haiku-5-5";

/** One call to Claude. Tests pass their own, so they need no API key. */
export type AskClaude = (params: Anthropic.MessageCreateParamsNonStreaming) => Promise<Anthropic.Message>;

/** Something went wrong that the person using the app can be told about. */
export class UserFacingError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

let client: Anthropic | undefined;

export const askClaude: AskClaude = (params) => {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new UserFacingError("Live answers are off because this copy of the app has no API key.", 503);
  }
  client ??= new Anthropic({ timeout: 45_000, maxRetries: 1 });
  return client.messages.create(params);
};

/** Turns any failure into a message that is safe to show, and logs the rest. */
export function toResponse(error: unknown): Response {
  if (error instanceof UserFacingError) return Response.json({ error: error.message }, { status: error.status });
  console.error(error);
  if (error instanceof Anthropic.RateLimitError) {
    return Response.json({ error: "Claude is busy. Try again in a minute." }, { status: 503 });
  }
  if (error instanceof Anthropic.APIConnectionError) {
    return Response.json({ error: "Couldn't reach Claude. Try again in a minute." }, { status: 503 });
  }
  return Response.json({ error: "Something went wrong. Try again in a minute." }, { status: 500 });
}
