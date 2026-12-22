import type Anthropic from "@anthropic-ai/sdk";
import type { AskClaude } from "@/lib/claude";

type Block = { type: "text"; text: string } | { type: "tool_use"; id: string; name: string; input: unknown };

export const says = (text: string, stop_reason = "end_turn") => ({ stop_reason, content: [{ type: "text", text }] as Block[] });
export const uses = (name: string, input: unknown = {}, stop_reason = "tool_use") => ({
  stop_reason,
  content: [{ type: "tool_use", id: "tool-1", name, input }] as Block[],
});

/** Stands in for Claude with a fixed list of replies, and records what it was sent. */
export function scripted(...replies: { stop_reason: string; content: Block[] }[]) {
  const sent: Anthropic.MessageCreateParamsNonStreaming[] = [];
  const ask: AskClaude = async (params) => {
    sent.push(JSON.parse(JSON.stringify(params)));
    const reply = replies.shift();
    if (!reply) throw new Error("Claude was called more often than expected");
    return reply as unknown as Anthropic.Message;
  };
  return { ask, sent };
}
