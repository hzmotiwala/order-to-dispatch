import { readFile } from "node:fs/promises";
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as askRoute } from "@/app/api/ask/route";
import { POST as intakeRoute } from "@/app/api/intake/route";
import { SAMPLE_QUESTIONS, SAMPLES } from "@/data/samples";
import savedJson from "@/data/saved.json";
import { checkOrder } from "@/lib/check";
import { ApprovedJobs, toDelivery } from "@/lib/jobs";
import { UsageLimits } from "@/lib/limits";
import { readPdf } from "@/lib/pdf";
import type { SavedSamples } from "@/lib/save-samples";

const saved = savedJson as unknown as SavedSamples;

describe("saved samples", () => {
  it.each([
    ["ridgeline-email", "box", []],
    ["kestrel-phone", "boom", []],
    ["tidewell-pdf", undefined, ["line-4"]],
    ["ridgeline-vague", undefined, ["po", "address", "address", "date", "line-0"]],
    ["oakmont-trick", "box", ["customer"]],
  ])("%s gets the right truck and stops", (id, truck, stops) => {
    const { source, order } = saved.readings[id]!;
    const result = checkOrder(order, source);
    expect(result.truck?.id).toBe(truck);
    expect(result.issues.filter((i) => i.level === "stop").map((i) => i.field)).toEqual(stops);
  });

  it("match the samples and questions in the app", () => {
    for (const sample of SAMPLES.filter((s) => !s.pdf)) expect(saved.readings[sample.id]?.source).toBe(sample.text);
    for (const [customer, questions] of Object.entries(SAMPLE_QUESTIONS)) {
      expect(Object.keys(saved.answers[customer] ?? {})).toEqual(questions);
    }
  });

  it("become deliveries the tracking assistant accepts", () => {
    const { source, order } = saved.readings["ridgeline-email"]!;
    const job = toDelivery("D-1053", order, checkOrder(order, source));
    expect(ApprovedJobs.parse([job])).toEqual([job]);
    expect(job.items[0]).toBe("416 x 2x4x8 SPF stud");
  });
});

it("reads text out of a PDF and rejects other files", async () => {
  const pdf = await readFile("public/samples/tidewell-po-0431.pdf");
  expect(await readPdf(new Blob([pdf]))).toBe(saved.readings["tidewell-pdf"]?.source);
  await expect(readPdf(new Blob(["hello"]))).rejects.toMatchObject({ status: 422 });
});

describe("routes", () => {
  afterEach(() => vi.unstubAllEnvs());

  const intake = (fields: Record<string, string>) => {
    const body = new FormData();
    for (const [key, value] of Object.entries(fields)) body.set(key, value);
    return intakeRoute(new Request("http://test/api/intake", { method: "POST", body }));
  };
  const question = (body: unknown) =>
    askRoute(new Request("http://test/api/ask", { method: "POST", body: JSON.stringify(body) }));

  it("reject bad input before calling Claude", async () => {
    expect((await intake({ text: "  " })).status).toBe(400);
    expect((await intake({ text: "x".repeat(6_001) })).status).toBe(413);
    expect((await question({})).status).toBe(400);
    expect((await question({ customerId: "ridgeline", jobs: [], turns: [{ role: "assistant", content: "Hi" }] })).status).toBe(400);
  });

  it("say so when there is no API key", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    const response = await intake({ text: "40 sheets of OSB" });
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: expect.stringContaining("no API key") });
  });
});

it("limits each visitor by the hour and everyone by the day", () => {
  const limits = new UsageLimits(2, 3);
  const noon = Date.UTC(2027, 2, 9, 12);
  limits.count("a", noon);
  limits.count("a", noon);
  expect(() => limits.count("a", noon)).toThrow("hourly");
  limits.count("b", noon);
  expect(() => limits.count("c", noon)).toThrow("today");
  limits.count("a", noon + 24 * 60 * 60 * 1000);
});
