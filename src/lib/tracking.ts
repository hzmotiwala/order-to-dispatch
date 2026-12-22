import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { customerById, NOW_LABEL } from "@/data/company";
import { type Delivery } from "@/data/deliveries";
import { MODEL, UserFacingError, type AskClaude } from "./claude";
import { formatDate } from "./format";

const MAX_STEPS = 5;
export const MAX_QUESTION_LENGTH = 500;

export interface Turn {
  role: "user" | "assistant";
  content: string;
}

export interface DispatcherNote {
  deliveryId: string;
  message: string;
}

export interface Lookup {
  tool: string;
  input: unknown;
  result: string;
}

export interface TrackingAnswer {
  answer: string;
  lookups: Lookup[];
  /** Requests passed to a person. The assistant can't change a delivery itself. */
  notes: DispatcherNote[];
}

const NoInput = z.object({});
const NoteInput = z.object({ delivery_id: z.string(), message: z.string().min(1).max(400) });

const TOOLS: Anthropic.Tool[] = [
  {
    name: "list_deliveries",
    description: "Lists all of this customer's deliveries, with status, latest update, address, items and PO.",
    strict: true,
    input_schema: { type: "object", properties: {}, required: [], additionalProperties: false },
  },
  {
    name: "leave_note",
    description:
      "Passes a request about one delivery to a human dispatcher, such as a new time, a changed address or a problem. It doesn't change the delivery.",
    strict: true,
    input_schema: {
      type: "object",
      properties: {
        delivery_id: { type: "string", description: "Such as D-1041" },
        message: { type: "string", description: "What the customer wants, in one or two sentences." },
      },
      required: ["delivery_id", "message"],
      additionalProperties: false,
    },
  },
];

const systemFor = (customer: string) => `You answer delivery questions for ${customer}, a customer of Foxglove Building Supply. It is now ${NOW_LABEL}.

- Look up deliveries before you answer. Say only what the lookup shows. If it doesn't have the answer, say so.
- You can see this customer's deliveries only. If they ask about anything else, say you can't see it, and don't list their own deliveries instead.
- You can't change, cancel or promise anything. For a change or a problem, use leave_note, then say a dispatcher will confirm it. Never say the change is made.
- Answer in one to three short, plain sentences, starting with the answer. No markdown.`;

/**
 * Answers one question. The customer comes from who is signed in, never from the
 * question, and the tools are only ever given that customer's deliveries.
 */
export async function answerQuestion(
  customerId: string,
  turns: Turn[],
  allDeliveries: Delivery[],
  ask: AskClaude,
): Promise<TrackingAnswer> {
  const customer = customerById.get(customerId);
  if (!customer) throw new UserFacingError("Pick a customer first.", 400);
  const deliveries = allDeliveries.filter((d) => d.customerId === customerId);

  const lookups: Lookup[] = [];
  const notes: DispatcherNote[] = [];
  const messages: Anthropic.MessageParam[] = turns.map(({ role, content }) => ({ role, content }));

  for (let step = 0; step < MAX_STEPS; step++) {
    const response = await ask({
      model: MODEL,
      max_tokens: 3_000,
      system: systemFor(customer.name),
      tools: TOOLS,
      output_config: { effort: "low" },
      messages,
    });

    if (response.stop_reason === "end_turn") {
      const answer = response.content.flatMap((block) => (block.type === "text" ? [block.text] : [])).join("\n").trim();
      if (!answer) break;
      return { answer, lookups, notes };
    }
    // Any other reason can leave a tool call half-written, so nothing from it is run.
    if (response.stop_reason !== "tool_use") break;

    messages.push({ role: "assistant", content: response.content });
    const results: Anthropic.ToolResultBlockParam[] = [];
    for (const block of response.content) {
      if (block.type !== "tool_use") continue;
      const { result, failed } = runTool(block.name, block.input, customer.name, deliveries, notes);
      lookups.push({ tool: block.name, input: block.input, result });
      results.push({ type: "tool_result", tool_use_id: block.id, content: result, is_error: failed });
    }
    messages.push({ role: "user", content: results });
  }
  throw new UserFacingError("Claude couldn't answer that. Try asking another way.", 502);
}

function runTool(
  name: string,
  input: unknown,
  customer: string,
  deliveries: Delivery[],
  notes: DispatcherNote[],
): { result: string; failed: boolean } {
  if (name === "list_deliveries" && NoInput.safeParse(input).success) {
    const list = deliveries.length ? deliveries.map(describe).join("\n\n") : "None.";
    return { result: `Every delivery for ${customer}, and no one else:\n\n${list}`, failed: false };
  }
  if (name === "leave_note") {
    const note = NoteInput.safeParse(input);
    if (!note.success) return { result: "The note needs a delivery ID and a message.", failed: true };
    // Another customer's delivery gets the same reply as one that doesn't exist.
    if (!deliveries.some((d) => d.id === note.data.delivery_id)) return { result: "No such delivery.", failed: true };
    notes.push({ deliveryId: note.data.delivery_id, message: note.data.message });
    return { result: "Note left for the dispatcher. The delivery has not changed.", failed: false };
  }
  return { result: "Unknown tool or input.", failed: true };
}

const describe = (d: Delivery) =>
  `${d.id} | PO ${d.po ?? "none"} | ${d.status}
${formatDate(d.date)}, ${d.window}
${d.address}
${d.items.join("; ")}
${d.truck}
Latest: ${d.update}`;
