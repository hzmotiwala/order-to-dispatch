import type { OrderDraft } from "@/lib/order";
import { findQuote } from "@/lib/quotes";

/** The customer's words, with every part Claude used marked. */
export function Source({ text, order }: { text: string; order: OrderDraft }) {
  const quotes = [...Object.values(order.quotes), ...order.lines.map((line) => line.quote)];
  const ranges = quotes
    .flatMap((quote) => (quote ? [findQuote(text, quote)] : []))
    .filter((range) => range !== null)
    .sort((a, b) => a[0] - b[0]);

  const parts: React.ReactNode[] = [];
  let at = 0;
  for (const [start, end] of ranges) {
    if (end <= at) continue;
    const from = Math.max(start, at);
    parts.push(text.slice(at, from), <mark key={from}>{text.slice(from, end)}</mark>);
    at = end;
  }
  parts.push(text.slice(at));

  return (
    <>
      <div className="paper">{parts}</div>
      <p className="aside">
        <mark>Marked</mark> words are what each value on the job came from.
      </p>
    </>
  );
}
