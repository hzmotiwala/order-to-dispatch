import { askClaude, toResponse, UserFacingError } from "@/lib/claude";
import { limits, visitorOf } from "@/lib/limits";
import { readPdf } from "@/lib/pdf";
import { MAX_ORDER_LENGTH, readOrder } from "@/lib/read-order";

export const maxDuration = 60;

/** Takes a form with either `text` or a PDF `file`, and returns the order as read. */
export async function POST(request: Request) {
  try {
    const form = await request.formData().catch(() => {
      throw new UserFacingError("Send the order as text or a PDF.", 400);
    });
    const file = form.get("file");
    const typed = form.get("text");
    const source = (file instanceof File ? await readPdf(file) : typeof typed === "string" ? typed : "")
      .replace(/\r\n/g, "\n")
      .trim();
    if (!source) throw new UserFacingError("The order is empty.", 400);
    if (source.length > MAX_ORDER_LENGTH) {
      throw new UserFacingError(`That order is too long. The limit is ${MAX_ORDER_LENGTH.toLocaleString("en-US")} characters.`, 413);
    }
    limits.count(visitorOf(request));
    return Response.json({ source, order: await readOrder(source, askClaude) });
  } catch (error) {
    return toResponse(error);
  }
}
