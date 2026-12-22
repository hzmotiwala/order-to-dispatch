const NUMBER_WORDS: Record<string, number> = {
  a: 1, an: 1, one: 1, two: 2, couple: 2, pair: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8,
  nine: 9, ten: 10, eleven: 11, twelve: 12, dozen: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50,
};

/** Finds a quote in the order, ignoring case, spacing and line breaks. Returns start and end, or null. */
export function findQuote(source: string, quote: string): [start: number, end: number] | null {
  const words = quote.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return null;
  const pattern = words.map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("\\s+");
  const match = new RegExp(pattern, "i").exec(source);
  return match && [match.index, match.index + match[0].length];
}

export const containsQuote = (source: string, quote: string) => findQuote(source, quote) !== null;

/** True if the source has these digits in this order, however they are punctuated. */
export const containsDigits = (source: string, value: string) =>
  source.replace(/[\s().+-]/g, "").includes(value.replace(/\D/g, ""));

/** True if the quote says this quantity, in digits or as a word such as "two" or "dozen". */
export function quantityIsInQuote(quantity: number, quote: string): boolean {
  const digits = quote.replace(/(\d),(?=\d{3}\b)/g, "$1").match(/\d+/g) ?? [];
  if (digits.some((d) => Number(d) === quantity)) return true;
  const words = quote.toLowerCase().match(/[a-z]+/g) ?? [];
  if (words.some((word) => NUMBER_WORDS[word] === quantity)) return true;
  // "two dozen", "3 dozen"
  const before = /(\w+) dozen/i.exec(quote)?.[1]?.toLowerCase();
  return before !== undefined && (NUMBER_WORDS[before] ?? Number(before)) * 12 === quantity;
}
