import { describe, expect, it } from "vitest";
import { checkOrder } from "@/lib/check";
import type { OrderDraft } from "@/lib/order";

const order = (changes: Partial<OrderDraft> = {}): OrderDraft => ({
  customerId: "ridgeline", po: "NEW-1", street: "1 Main St", town: "Millrace", date: "2027-03-11",
  windowStart: "08:00", windowEnd: "12:00", contactName: "Pat", contactPhone: "555-0118", placement: "ground", notes: null,
  lines: [{ sku: "OSB-716", quantity: 10, unit: "each", quote: null }],
  quotes: { customer: null, po: null, address: null, date: null, window: null, contact: null, placement: null },
  ...changes,
});
const line = (sku: string | null, quantity: number | null, unit: OrderDraft["lines"][number]["unit"] = "each", quote: string | null = null) =>
  ({ sku, quantity, unit, quote });
const stops = (o: OrderDraft, source = "", pos: string[] = []) =>
  checkOrder(o, source, pos).issues.filter((i) => i.level === "stop").map((i) => i.field);

describe("checkOrder", () => {
  it("passes a complete order and gives it the smallest truck that fits", () => {
    const result = checkOrder(order(), "");
    expect(result).toMatchObject({ ready: true, issues: [], totalWeight: 460, driveMinutes: 15 });
    expect(result.truck?.id).toBe("van");
  });

  it("converts what the customer ordered by into pieces", () => {
    const result = checkOrder(order({ lines: [line("STUD-248", 2, "lift"), line("SHG-CHR", 28, "square")] }), "");
    expect(result.lines.map((l) => l.pieces)).toEqual([416, 84]);
    expect(result.totalWeight).toBe(4160 + 6300);
  });

  it.each([
    ["length", [line("LUM-2612", 1)], "box"],
    ["weight", [line("DRY-128", 5, "lift")], "flatbed"],
  ])("moves up a truck for %s", (_, lines, truck) => {
    expect(checkOrder(order({ lines }), "").truck?.id).toBe(truck);
  });

  it("sends the boom truck to roofs and nowhere else", () => {
    expect(checkOrder(order({ placement: "rooftop" }), "").truck?.id).toBe("boom");
    expect(stops(order({ placement: "rooftop", lines: [line("SHG-CHR", 7, "pallet")] }))).toEqual(["load"]);
  });

  it("stops a load that is too heavy for any truck", () => {
    expect(stops(order({ lines: [line("CON-80", 14, "pallet")] }))).toEqual(["load"]);
  });

  it.each([
    ["no customer", { customerId: null }, "customer"],
    ["a customer on credit hold", { customerId: "oakmont" }, "customer"],
    ["no street", { street: null }, "address"],
    ["a town outside the area", { town: null }, "address"],
    ["no date", { date: null }, "date"],
    ["today", { date: "2027-03-09" }, "date"],
    ["a Sunday", { date: "2027-03-14" }, "date"],
    ["a date that doesn't exist", { date: "2027-04-31" }, "date"],
    ["a window that runs backwards", { windowStart: "12:00", windowEnd: "09:00" }, "window"],
    ["an item outside the catalog", { lines: [line(null, 5)] }, "line-0"],
    ["no quantity", { lines: [line("OSB-716", null)] }, "line-0"],
    ["part of a sheet", { lines: [line("OSB-716", 1.5)] }, "line-0"],
    ["a unit the item isn't sold in", { lines: [line("OSB-716", 2, "square")] }, "line-0"],
    ["no items", { lines: [] }, "load"],
  ] as [string, Partial<OrderDraft>, string][])("stops %s", (_, changes, field) => {
    expect(stops(order(changes))).toEqual([field]);
  });

  it("stops a PO that is already in use, by this customer or in this session", () => {
    expect(stops(order({ po: "rb-2211" }))).toEqual(["po"]);
    expect(stops(order({ customerId: "tidewell", po: "RB-2211" }))).toEqual([]);
    expect(stops(order(), "", ["NEW-1"])).toEqual(["po"]);
  });

  it("only notes a missing PO, phone or window", () => {
    const result = checkOrder(order({ po: null, contactPhone: null, windowStart: null, windowEnd: null }), "");
    expect(result.ready).toBe(true);
    expect(result.issues.map((i) => i.field)).toEqual(["po", "window", "contact"]);
  });

  it("stops values that can't be found in the order", () => {
    const source = "Send 40 sheets of OSB to 1 Main St, Millrace";
    const quotes = { ...order().quotes, address: "1 Main St, Millrace", date: "Friday" };
    expect(stops(order({ quotes }), source)).toEqual(["date"]);
    expect(stops(order({ quotes: { ...quotes, date: "" } }), source)).toEqual(["date"]);
  });

  it("stops a PO or phone number the order doesn't have, even with a real quote", () => {
    const source = "Pat here, PO RB-2230, cell (555) 0118";
    const quotes = { ...order().quotes, po: "RB-2230", contact: "Pat here" };
    expect(stops(order({ po: "RB-2230", quotes }), source)).toEqual([]);
    expect(stops(order({ po: "RB-2203", contactPhone: "555-0181", quotes }), source)).toEqual(["po", "contact"]);
  });

  it("stops a quantity the order doesn't say", () => {
    const source = "Send 40 sheets of OSB";
    expect(stops(order({ lines: [line("OSB-716", 40, "each", "40 sheets of OSB")] }), source)).toEqual([]);
    expect(stops(order({ lines: [line("OSB-716", 400, "each", "40 sheets of OSB")] }), source)).toEqual(["line-0"]);
  });
});
