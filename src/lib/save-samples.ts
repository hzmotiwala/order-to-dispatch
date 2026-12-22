import { readFile } from "node:fs/promises";
import { DELIVERIES } from "@/data/deliveries";
import { SAMPLE_QUESTIONS, SAMPLES } from "@/data/samples";
import type { AskClaude } from "./claude";
import type { OrderDraft } from "./order";
import { readPdf } from "./pdf";
import { readOrder } from "./read-order";
import { answerQuestion, type TrackingAnswer } from "./tracking";

export interface SavedSamples {
  readings: Record<string, { source: string; order: OrderDraft }>;
  /** By customer, then by question. */
  answers: Record<string, Record<string, TrackingAnswer>>;
}

/** Runs every built-in sample once, so the app can show the results without calling Claude. */
export async function buildSavedSamples(ask: AskClaude): Promise<SavedSamples> {
  const saved: SavedSamples = { readings: {}, answers: {} };
  for (const sample of SAMPLES) {
    const source = sample.pdf ? await readPdf(new Blob([await readFile(`public${sample.pdf}`)])) : sample.text;
    saved.readings[sample.id] = { source, order: await readOrder(source, ask) };
  }
  for (const [customerId, questions] of Object.entries(SAMPLE_QUESTIONS)) {
    const answers: Record<string, TrackingAnswer> = {};
    for (const question of questions) {
      answers[question] = await answerQuestion(customerId, [{ role: "user", content: question }], DELIVERIES, ask);
    }
    saved.answers[customerId] = answers;
  }
  return saved;
}
