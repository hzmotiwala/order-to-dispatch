import { z } from "zod";
import { DELIVERIES } from "@/data/deliveries";
import { askClaude, toResponse, UserFacingError } from "@/lib/claude";
import { ApprovedJobs } from "@/lib/jobs";
import { limits, visitorOf } from "@/lib/limits";
import { answerQuestion, MAX_QUESTION_LENGTH } from "@/lib/tracking";

export const maxDuration = 60;

const Body = z.object({
  customerId: z.string(),
  turns: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().trim().min(1).max(2_000) }))
    .min(1)
    .max(9)
    .refine((turns) => turns[0]?.role === "user" && turns.at(-1)?.role === "user")
    .refine((turns) => (turns.at(-1)?.content.length ?? 0) <= MAX_QUESTION_LENGTH),
  jobs: ApprovedJobs,
});

export async function POST(request: Request) {
  try {
    const body = Body.safeParse(await request.json().catch(() => null));
    if (!body.success) throw new UserFacingError("That question couldn't be read. Keep it under 500 characters.", 400);
    limits.count(visitorOf(request));
    const { customerId, turns, jobs } = body.data;
    return Response.json(await answerQuestion(customerId, turns, [...DELIVERIES, ...jobs], askClaude));
  } catch (error) {
    return toResponse(error);
  }
}
