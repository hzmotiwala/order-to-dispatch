import { expect, it } from "vitest";
import { findQuote, quantityIsInQuote } from "@/lib/quotes";

it("finds a quote across line breaks, spacing and case", () => {
  expect(findQuote("Lot 22, Heron Loop\n  Millrace", "lot 22, heron loop millrace")).toEqual([0, 29]);
  expect(findQuote("a (b) c", "(b)")).toEqual([2, 5]);
  expect(findQuote("abc", "")).toBeNull();
  expect(findQuote("abc", "d")).toBeNull();
});

it.each([
  [60, "60 sheets of 7/16 OSB", true],
  [2, "two lifts of studs", true],
  [24, "two dozen 4x4 posts", true],
  [36, "3 dozen bags", true],
  [1200, "1,200 studs", true],
  [6, "60 sheets", false],
])("%i in %j is %s", (quantity, quote, expected) => {
  expect(quantityIsInQuote(quantity, quote)).toBe(expected);
});
