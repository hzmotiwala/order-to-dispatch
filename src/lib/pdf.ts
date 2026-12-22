import { extractText, getDocumentProxy } from "unpdf";
import { UserFacingError } from "./claude";

export const MAX_PDF_BYTES = 2_000_000;
const MAX_PAGES = 5;

/** Pulls the text out of a PDF. Sending text to Claude costs far less than sending pages. */
export async function readPdf(file: Blob): Promise<string> {
  if (file.size > MAX_PDF_BYTES) throw new UserFacingError("That PDF is too big. The limit is 2 MB.", 413);
  let pages: string[];
  try {
    const pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()));
    if (pdf.numPages > MAX_PAGES) throw new UserFacingError(`That PDF is too long. The limit is ${MAX_PAGES} pages.`, 413);
    ({ text: pages } = await extractText(pdf, { mergePages: false }));
  } catch (error) {
    if (error instanceof UserFacingError) throw error;
    throw new UserFacingError("That file couldn't be opened as a PDF.", 422);
  }
  const text = pages.join("\n\n").trim();
  if (!text) throw new UserFacingError("That PDF has no text in it. It may be a scan, which isn't supported.", 422);
  return text;
}
