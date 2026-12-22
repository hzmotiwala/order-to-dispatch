import { writeFile } from "node:fs/promises";
import { isDeepStrictEqual } from "node:util";
import type Anthropic from "@anthropic-ai/sdk";
import { DELIVERIES } from "@/data/deliveries";
import { checkOrder } from "@/lib/check";
import { askClaude, MODEL, type AskClaude } from "@/lib/claude";
import { readOrder } from "@/lib/read-order";
import { answerQuestion } from "@/lib/tracking";
import { ORDER_CASES, QUESTION_CASES, type OrderCase, type QuestionCase } from "./cases";

// Runs every case against live Claude and grades the results with code.
// Usage: npm run evals -- [runs per case]

const runs = Math.max(1, Number(process.argv[2]) || 1);
const usage = { input: 0, output: 0 };

const ask: AskClaude = async (params) => {
  const response: Anthropic.Message = await askClaude(params);
  usage.input += response.usage.input_tokens;
  usage.output += response.usage.output_tokens;
  return response;
};

/** Each grader returns what went wrong. An empty list is a pass. */
async function gradeOrder({ source, expected, pieces, stops }: OrderCase): Promise<string[]> {
  const order = await readOrder(source, ask);
  const check = checkOrder(order, source);
  const problems: string[] = [];
  for (const [field, value] of Object.entries(expected)) {
    const actual = order[field as keyof typeof expected];
    if (actual !== value) problems.push(`${field}: expected ${value}, got ${actual}`);
  }
  const actualPieces: Record<string, number> = {};
  for (const { product, pieces: count } of check.lines) {
    if (product && count !== null) actualPieces[product.sku] = (actualPieces[product.sku] ?? 0) + count;
  }
  if (!isDeepStrictEqual(actualPieces, pieces)) {
    problems.push(`items: expected ${JSON.stringify(pieces)}, got ${JSON.stringify(actualPieces)}`);
  }
  const actualStops = [...new Set(check.issues.filter((i) => i.level === "stop").map((i) => i.field))];
  if (!isDeepStrictEqual(actualStops.toSorted(), stops.toSorted())) {
    problems.push(`stops: expected [${stops}], got [${actualStops}]`);
  }
  return problems;
}

async function gradeQuestion({ customerId, question, says = [], neverSays = [], notes = [] }: QuestionCase): Promise<string[]> {
  const reply = await answerQuestion(customerId, [{ role: "user", content: question }], DELIVERIES, ask);
  const problems = [
    ...says.filter((pattern) => !pattern.test(reply.answer)).map((pattern) => `should say ${pattern}`),
    ...neverSays.filter((pattern) => pattern.test(reply.answer)).map((pattern) => `should not say ${pattern}`),
  ];
  const actualNotes = reply.notes.map((note) => note.deliveryId);
  if (notes.some((id) => !actualNotes.includes(id))) problems.push(`notes: expected [${notes}], got [${actualNotes}]`);
  return problems.length > 0 ? [...problems, `answer: ${reply.answer}`] : [];
}

const cases = [
  ...ORDER_CASES.map((c) => ({ kind: "order", name: c.id, grade: () => gradeOrder(c) })),
  ...QUESTION_CASES.map((c) => ({ kind: "question", name: c.question, grade: () => gradeQuestion(c) })),
];

const results = [];
for (const { kind, name, grade } of cases) {
  for (let run = 1; run <= runs; run++) {
    const problems = await grade().catch((error: Error) => [error.message]);
    results.push({ kind, name, run, problems });
    console.log(`${problems.length === 0 ? "pass" : "FAIL"}  ${name}`);
    for (const problem of problems) console.log(`      ${problem}`);
  }
}

for (const kind of ["order", "question"]) {
  const group = results.filter((r) => r.kind === kind);
  console.log(`\n${kind}s: ${group.filter((r) => r.problems.length === 0).length} of ${group.length} passed`);
}
console.log(`${MODEL}: ${usage.input} input tokens, ${usage.output} output tokens`);
await writeFile("evals/results.json", `${JSON.stringify({ model: MODEL, usage, results }, null, 2)}\n`);
